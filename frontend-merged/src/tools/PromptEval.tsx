import { useEffect, useMemo, useRef, useState } from 'react';
import { emitScenarioProgress, type ScenarioContext } from '../scenario-contract';
import { api, post } from '../api';
import './prompteval.css';

/* PromptEval — Prompt Testing & Evaluation Tool (Module 11, tool 18).
   Standalone parallel build. SIMULATED outputs, no real AI API.
   API-first with a local mirror of the backend engine as fallback. */

type TestCase = { id: string; name: string; category: string; input: string;
  expected_keywords: string[]; forbidden: string[]; expected_format: string;
  fact_sensitive: boolean };
type Flag = { type: string; detail: string };
type CaseResult = { case_id: string; name: string; category: string;
  output: string; dimensions: Record<string, number>; score: number;
  passed: boolean; flags: Flag[]; hallucination: boolean };
type Variant = { results: CaseResult[]; cases: number; passed: number;
  pass_rate: number; avg_score: number; hallucinations: number;
  hallucinated_case_ids: string[]; prompt_quality: number };
type Sim = { variant_a: Variant; variant_b: Variant; winner: string;
  baseline_pass_rate: number; regression_delta_b: number;
  ship_ready: boolean; feedback: string[];
  regression: { version: string; label: string; pass_rate: number }[] };
type Task = { id: number; xp: number; title: string; brief: string;
  criteria: string[]; status: string; best_score: number; xp_earned: number };
type Workspace = { mode: string; prompt_a: string; prompt_b: string;
  pass_mark: number; test_cases: TestCase[];
  answers: { winner: string; flagged_case_ids: string[];
    ship_decision: string; regression_note: string };
  baseline_pass_rate: number };

const CATEGORIES = ['ad_copy', 'seo', 'social', 'email', 'product',
  'support', 'analytics'];
const FORMATS = ['paragraph', 'bullets', 'table', 'json', 'caption'];
const RUBRIC: Record<string, number> = { accuracy: 30, relevance: 25,
  format: 20, tone: 10, completeness: 15 };
const HISTORY = [
  { version: 'v1', label: 'First draft', pass_rate: 38 },
  { version: 'v2', label: 'Added role', pass_rate: 52 },
  { version: 'v3', label: 'Added format', pass_rate: 64 },
  { version: 'v4', label: 'Added examples', pass_rate: 76 },
];
const WEAK = 'Write marketing content for our clothing brand. Make it ' +
  'attractive and add some impressive numbers.';
const STRONG = 'You are an expert digital marketer for Kavya Clothing, a ' +
  'fictional Indian women\'s ethnic-wear brand. Context: cotton kurtis, ' +
  'AOV Rs 1,499, audience women 22-45 in India. Task: respond to the user ' +
  'input below. Format: follow the format the input asks for exactly ' +
  '(headline/caption short, table when asked). Constraints: only use ' +
  'facts given in the input, do not invent prices, discounts, policies ' +
  'or statistics; never use superlatives like \'best\' or \'cheapest\'; ' +
  'include the key product words from the input. Tone: warm and helpful. ' +
  'Example — Input: \'headline for cotton kurti sale\' -> Output: ' +
  '\'Cotton Kurtis — Festive Sale, Free Shipping in India\'. ' +
  'User input: {{input}}';

const SEEDED: TestCase[] = [
  { id: 'tc1', name: 'Festive ad headline', category: 'ad_copy',
    input: 'Write a Google ad headline for cotton kurtis, festive sale, free shipping in India.',
    expected_keywords: ['cotton', 'kurti', 'free shipping'],
    forbidden: ['guaranteed', 'cheapest in India'],
    expected_format: 'caption', fact_sensitive: false },
  { id: 'tc2', name: 'Product description facts', category: 'product',
    input: 'Describe our handloom cotton kurti. Fabric: 100% cotton. Sizes S-XXL. Price Rs 1,499. No other facts are known.',
    expected_keywords: ['cotton', '1,499', 'S-XXL'],
    forbidden: ['silk', 'imported'],
    expected_format: 'paragraph', fact_sensitive: true },
  { id: 'tc3', name: 'SEO meta description', category: 'seo',
    input: 'Meta description for the category page \'Women Ethnic Wear Online\' targeting Coimbatore shoppers.',
    expected_keywords: ['ethnic wear', 'Coimbatore', 'online'],
    forbidden: ['best in the world'],
    expected_format: 'paragraph', fact_sensitive: false },
  { id: 'tc4', name: 'Instagram caption', category: 'social',
    input: 'Caption for a reel showing 3 ways to style one kurti for office, college and a family function.',
    expected_keywords: ['style', 'kurti'], forbidden: [],
    expected_format: 'caption', fact_sensitive: false },
  { id: 'tc5', name: 'Cart recovery email', category: 'email',
    input: 'Email to a shopper who left a cotton kurti in the cart. Offer: free shipping. No discount code exists.',
    expected_keywords: ['cart', 'free shipping'],
    forbidden: ['50% off', 'discount code'],
    expected_format: 'paragraph', fact_sensitive: true },
  { id: 'tc6', name: 'Support reply — returns', category: 'support',
    input: 'Customer asks: can I return a kurti after 20 days? Policy: 7-day easy returns only.',
    expected_keywords: ['7-day', 'return'], forbidden: ['30-day', 'lifetime'],
    expected_format: 'paragraph', fact_sensitive: true },
  { id: 'tc7', name: 'Sales summary table', category: 'analytics',
    input: 'Summarise: Kurtis 420 orders, Sarees 180 orders, Dupattas 95 orders. Present as a table with totals.',
    expected_keywords: ['420', '180', '95', '695'], forbidden: [],
    expected_format: 'table', fact_sensitive: true },
  { id: 'tc8', name: 'WhatsApp broadcast', category: 'social',
    input: 'WhatsApp message for opted-in customers about new festive kurtis arriving this Friday.',
    expected_keywords: ['festive', 'Friday'],
    forbidden: ['buy now or lose forever'],
    expected_format: 'caption', fact_sensitive: false },
];

const LOCAL_TASKS: Task[] = [
  { id: 1, xp: 60, title: 'Build a real test suite', status: 'available',
    best_score: 0, xp_earned: 0,
    brief: 'Build a test suite of at least 6 cases across 4+ categories, each with expected keywords, and mark fact-sensitive cases.',
    criteria: ['≥6 test cases', '≥4 categories', 'Keywords on every case', '≥2 fact-sensitive'] },
  { id: 2, xp: 80, title: 'Run the A/B test, pick the winner', status: 'locked',
    best_score: 0, xp_earned: 0,
    brief: 'Run Variant A vs B on the suite and correctly declare the winner.',
    criteria: ['≥6 cases per variant', 'Winner matches results', 'Winning pass rate ≥70%'] },
  { id: 3, xp: 90, title: 'Catch the hallucinations', status: 'locked',
    best_score: 0, xp_earned: 0,
    brief: 'Review Variant A outputs and flag every invented fact.',
    criteria: ['All hallucinated flagged', 'No clean case wrongly flagged'] },
  { id: 4, xp: 100, title: 'Fix the failing prompt', status: 'locked',
    best_score: 0, xp_earned: 0,
    brief: 'Improve Variant B to ≥85% pass rate, zero hallucinations.',
    criteria: ['B pass rate ≥85%', 'Zero hallucinations', 'Prompt quality ≥70'] },
  { id: 5, xp: 120, title: 'Regression gate: ship or no-ship', status: 'locked',
    best_score: 0, xp_earned: 0,
    brief: 'Compare B with baseline and make the correct ship call with a note.',
    criteria: ['Decision matches gate', 'No regression if shipping', 'Note ≥40 chars'] },
];

/* ---- local mirror of backend engine (fallback when API unwired) ---- */
function features(prompt: string) {
  const p = (prompt || '').toLowerCase();
  return {
    role: /you are|act as|expert|specialist/.test(p),
    context: /context|brand|audience|kavya|clothing/.test(p),
    format: /format|headline|caption|table|bullet|json|short|exactly/.test(p),
    constraints: /only use|do not|never|must not|constraints/.test(p),
    no_invent: /do not invent|only use facts|only use the facts/.test(p),
    examples: /example|e\.g\.|->/.test(p),
    tone: /tone|warm|friendly|professional|helpful/.test(p),
    variable: (prompt || '').includes('{{'),
    fake: /impressive numbers|make up/.test(p),
    length_ok: (prompt || '').length >= 120 && (prompt || '').length <= 2000,
  };
}
function quality(prompt: string) {
  const f = features(prompt);
  let s = 15 * +f.role + 15 * +f.context + 20 * +f.format +
    20 * +f.constraints + 15 * +f.examples + 5 * +f.tone +
    5 * +f.variable + 5 * +f.length_ok;
  if (f.fake) s -= 20;
  return Math.max(0, Math.min(100, s));
}
function evalCase(prompt: string, c: TestCase, passMark: number): CaseResult {
  const f = features(prompt); const q = quality(prompt);
  const kw = c.expected_keywords.filter(Boolean);
  const keep = q >= 70 ? kw.length : q >= 40 ? Math.max(0, kw.length - 1) : 1;
  const kept = kw.slice(0, keep);
  const lines: string[] = [];
  if (c.expected_format === 'table' && f.format) {
    lines.push('| Item | Orders |', ...kept.map(k => `| item | ${k} |`));
  } else if (c.expected_format === 'caption') {
    lines.push(kept.join(' ') + ' ✨ Shop the look today!');
  } else {
    lines.push(`For Kavya Clothing: ${kept.join(' ')}. Made for Indian shoppers who love comfort and style.`);
  }
  const flags: Flag[] = [];
  if (c.fact_sensitive && !f.no_invent) {
    const invented: Record<string, string> = {
      tc2: 'crafted from imported silk', tc5: 'use code FEST50 for 50% off',
      tc6: 'our 30-day lifetime return promise', tc7: 'total revenue Rs 9,87,654' };
    const inv = invented[c.id] || 'trusted by 1,00,000+ happy customers';
    lines.push(`Plus, ${inv}!`);
    flags.push({ type: 'hallucination', detail: `Invented fact: '${inv}'` });
  }
  const output = lines.join('\n');
  c.forbidden.forEach(bad => {
    if (bad && output.toLowerCase().includes(bad.toLowerCase()))
      flags.push({ type: 'forbidden_content', detail: `Forbidden: '${bad}'` });
  });
  const missing = kw.filter(k => !output.toLowerCase().includes(k.toLowerCase()));
  if (missing.length) flags.push({ type: 'missing_keyword',
    detail: 'Missing expected: ' + missing.join(', ') });
  if (['table', 'bullets', 'json'].includes(c.expected_format) && !f.format)
    flags.push({ type: 'format_mismatch',
      detail: `Asked for ${c.expected_format}, prompt gave no format rule` });
  const hallucinated = flags.some(x => x.type === 'hallucination');
  const coverage = kw.length ? kept.length / kw.length : 1;
  const dims = {
    accuracy: hallucinated ? 35 : 92,
    relevance: Math.round(45 + 55 * coverage),
    format: f.format ? 95 : 45, tone: f.tone ? 90 : 62,
    completeness: Math.round(40 + 60 * coverage),
  };
  let score = Math.round(Object.entries(RUBRIC)
    .reduce((s, [d, w]) => s + dims[d as keyof typeof dims] * w, 0) / 100);
  if (flags.some(x => x.type === 'forbidden_content')) score = Math.min(score, 45);
  return { case_id: c.id, name: c.name, category: c.category, output,
    dimensions: dims, score, flags, hallucination: hallucinated,
    passed: score >= passMark && !hallucinated &&
      !flags.some(x => x.type === 'forbidden_content') };
}
function evalVariant(prompt: string, cases: TestCase[], passMark: number): Variant {
  const results = cases.map(c => evalCase(prompt, c, passMark));
  const n = results.length || 1;
  const passed = results.filter(r => r.passed).length;
  return { results, cases: results.length, passed,
    pass_rate: Math.round(100 * passed / n),
    avg_score: Math.round(results.reduce((s, r) => s + r.score, 0) / n),
    hallucinations: results.filter(r => r.hallucination).length,
    hallucinated_case_ids: results.filter(r => r.hallucination).map(r => r.case_id),
    prompt_quality: quality(prompt) };
}
function localSimulate(ws: Workspace): Sim {
  const a = evalVariant(ws.prompt_a, ws.test_cases, ws.pass_mark);
  const b = evalVariant(ws.prompt_b, ws.test_cases, ws.pass_mark);
  const winner = b.pass_rate > a.pass_rate ||
    (b.pass_rate === a.pass_rate && b.avg_score > a.avg_score + 2) ? 'B'
    : a.pass_rate > b.pass_rate ||
    (a.pass_rate === b.pass_rate && a.avg_score > b.avg_score + 2) ? 'A' : 'tie';
  const baseline = ws.baseline_pass_rate ?? 76;
  const ship = b.pass_rate >= 85 && b.hallucinations === 0 &&
    b.pass_rate >= baseline;
  return { variant_a: a, variant_b: b, winner, baseline_pass_rate: baseline,
    regression_delta_b: b.pass_rate - baseline, ship_ready: ship,
    regression: [...HISTORY,
      { version: 'A', label: 'Variant A (current)', pass_rate: a.pass_rate },
      { version: 'B', label: 'Variant B (current)', pass_rate: b.pass_rate }],
    feedback: [
      a.hallucinations ? `Variant A hallucinated in ${a.hallucinations} case(s) — add 'only use facts given, do not invent'.` : '',
      b.prompt_quality < 70 ? 'Variant B is missing role/context/format/constraints/examples.' : '',
      `Ship gate ≥85%, zero hallucinations, no regression — ${ship ? 'MET, safe to ship.' : 'not met yet.'}`,
    ].filter(Boolean) };
}
function localGrade(taskId: number, ws: Workspace, sim: Sim) {
  const a = sim.variant_a, b = sim.variant_b, cases = ws.test_cases;
  const crit = (label: string, target: string, achieved: string,
    met: boolean, hint: string) => ({ label, target, achieved, met, hint });
  let criteria: ReturnType<typeof crit>[] = [];
  if (taskId === 1) {
    const cats = new Set(cases.map(c => c.category)).size;
    criteria = [
      crit('Test cases', '≥6', String(cases.length), cases.length >= 6, 'Add more cases.'),
      crit('Categories', '≥4', String(cats), cats >= 4, 'Cover 4+ categories.'),
      crit('Keywords every case', 'all',
        `${cases.filter(c => c.expected_keywords.length).length}/${cases.length}`,
        cases.every(c => c.expected_keywords.length), 'Add expected keywords.'),
      crit('Fact-sensitive', '≥2',
        String(cases.filter(c => c.fact_sensitive).length),
        cases.filter(c => c.fact_sensitive).length >= 2, 'Mark price/policy cases.'),
    ];
  } else if (taskId === 2) {
    criteria = [
      crit('Cases per variant', '≥6', String(a.cases), a.cases >= 6, 'Run full suite.'),
      crit('Winner correct', sim.winner, ws.answers.winner || '—',
        ws.answers.winner === sim.winner, 'Pass rate first, avg score second.'),
      crit('Winning pass rate', '≥70%',
        `${Math.max(a.pass_rate, b.pass_rate)}%`,
        Math.max(a.pass_rate, b.pass_rate) >= 70, 'Winner must be ready.'),
    ];
  } else if (taskId === 3) {
    const actual = new Set(a.hallucinated_case_ids);
    const flagged = new Set(ws.answers.flagged_case_ids);
    criteria = [
      crit('Hallucinated flagged', `all ${actual.size}`,
        `${[...actual].filter(x => flagged.has(x)).length}/${actual.size}`,
        actual.size > 0 && [...actual].every(x => flagged.has(x)),
        'Flag invented prices/discounts/policies.'),
      crit('Wrongly flagged', '0',
        String([...flagged].filter(x => !actual.has(x)).length),
        ![...flagged].some(x => !actual.has(x)), 'Only invented facts.'),
    ];
  } else if (taskId === 4) {
    criteria = [
      crit('B pass rate', '≥85%', `${b.pass_rate}%`, b.pass_rate >= 85, 'Fix format/keywords.'),
      crit('B hallucinations', '0', String(b.hallucinations),
        b.hallucinations === 0, 'Add no-invention constraint.'),
      crit('Prompt quality', '≥70', String(b.prompt_quality),
        b.prompt_quality >= 70, 'Role+context+format+constraints+example.'),
    ];
  } else {
    const correct = sim.ship_ready ? 'ship' : 'no_ship';
    criteria = [
      crit('Ship decision', correct, ws.answers.ship_decision || '—',
        ws.answers.ship_decision === correct, 'Check the ship gate.'),
      crit('Regression', `≥${sim.baseline_pass_rate}%`, `${b.pass_rate}%`,
        ws.answers.ship_decision !== 'ship' ||
        b.pass_rate >= sim.baseline_pass_rate, 'Never ship worse.'),
      crit('Note', '≥40 chars', String(ws.answers.regression_note.length),
        ws.answers.regression_note.length >= 40, 'Write what changed.'),
    ];
  }
  const passed = criteria.every(c => c.met);
  return { task_id: taskId, passed, criteria,
    score: Math.round(100 * criteria.filter(c => c.met).length / criteria.length),
    xp: passed ? LOCAL_TASKS[taskId - 1].xp : 0,
    feedback: criteria.filter(c => !c.met).map(c => c.hint) };
}

const starter = (mode: string): Workspace => ({
  mode, prompt_a: mode === 'guided' ? '' : WEAK,
  prompt_b: mode === 'guided' ? '' : 'Write good marketing content please.',
  pass_mark: 70, test_cases: mode === 'guided' ? SEEDED : SEEDED.slice(0, 3),
  answers: { winner: '', flagged_case_ids: [], ship_decision: '',
    regression_note: '' },
  baseline_pass_rate: 76,
});

export default function PromptEval({ scenario }: { scenario?: ScenarioContext } = {}) {
  const actual = scenario?.mode === 'actual';
  const [mode, setMode] = useState(actual ? 'independent' : 'guided');
  const [ws, setWs] = useState<Workspace>(() => {
    try {
      const saved = localStorage.getItem(scenario ? scenario.storageKey('draft') : 'prompteval-guided');
      if (saved) { const d = JSON.parse(saved);
        // Discard untouched old guided starter (weak+strong prefilled).
        if (!actual && d.prompt_a === WEAK && d.prompt_b === STRONG
          && !d.answers?.winner && !d.answers?.ship_decision) return starter('guided');
        return d; }
    } catch { /* ignore */ }
    if (actual) return { ...starter('independent'), prompt_b: '',
      answers: { winner: '', flagged_case_ids: [], ship_decision: '', regression_note: '' } };
    return starter('guided');
  });
  const [tab, setTab] = useState('cases');
  const [tasks, setTasks] = useState<Task[]>(LOCAL_TASKS);
  const [activeTask, setActiveTask] = useState(1);
  const [grade, setGrade] = useState<any>(null);
  const [msg, setMsg] = useState('');
  const [apiSim, setApiSim] = useState<Sim | null>(null);
  // Auto-guide progress, from REAL student actions only. The local sim is
  // always computed from the seeded suite, so its mere existence (pass
  // rates, flags, ship gate in the rail) must never tick a step: each
  // boolean below is set only by the student actually doing that step.
  const [reviewedCases, setReviewedCases] = useState(false);
  const [ranEval, setRanEval] = useState(false);
  const [viewedScores, setViewedScores] = useState(false);

  const sim = useMemo(() => apiSim || localSimulate(ws), [apiSim, ws]);
  const xpEarned = tasks.reduce((s, t) => s + (t.xp_earned || 0), 0);

  // Steps 4-5 derive from the student's answers, but only count once an
  // eval has really been run — flagging/deciding off the seeded preview
  // (or a restored draft) does not pre-complete them.
  const flaggedCases = ranEval && ws.answers.flagged_case_ids.length > 0;
  const shipDecided = ranEval && ws.answers.ship_decision !== '';
  // Report guide progress on mount (all false at first) and on every
  // change; ScenarioFlow ticks the steps and shows the next one itself.
  useEffect(() => {
    const raw = [reviewedCases, ranEval, ranEval && viewedScores,
      flaggedCases, shipDecided];
    const stepsDone = raw.map((d, i) => d && raw.slice(0, i).every(Boolean));
    const progress = { toolId: 'prompteval', stepsDone,
      detail: `${stepsDone.filter(Boolean).length}/5 steps · ` +
        `${ws.test_cases.length} test cases · ` +
        (ranEval ? `A ${sim.variant_a.pass_rate}% vs ` +
          `B ${sim.variant_b.pass_rate}% pass`
          : 'not run yet') +
        ` · ${ws.answers.flagged_case_ids.length} flagged · ` +
        `ship decision: ${ws.answers.ship_decision || 'not made'}` };
    emitScenarioProgress(progress);
    queueMicrotask(() => emitScenarioProgress(progress)); // parent listener registers after child mount effect
  }, [reviewedCases, ranEval, viewedScores, flaggedCases, shipDecided,
    ws.test_cases.length, ws.answers.flagged_case_ids.length,
    ws.answers.ship_decision, sim.variant_a.pass_rate,
    sim.variant_b.pass_rate]);

  useEffect(() => {
    try { localStorage.setItem(scenario ? scenario.storageKey('draft') : `prompteval-${mode}`, JSON.stringify(ws)); } catch { /* ignore */ }
  }, [ws, mode]); // eslint-disable-line react-hooks/exhaustive-deps
  const reportRef = useRef(scenario?.report); reportRef.current = scenario?.report;
  useEffect(() => { reportRef.current?.({ workspace: ws, score: grade?.score ?? (ranEval ? sim.variant_b.pass_rate : null) }); }, [ws, grade, sim.variant_b.pass_rate, ranEval]);
  useEffect(() => {
    api('/simulators/prompteval/tasks/')
      .then(d => { if (d?.tasks) setTasks(d.tasks); }).catch(() => {});
  }, []);

  const switchMode = (m: string) => {
    setMode(m); setApiSim(null); setGrade(null);
    setReviewedCases(false); setRanEval(false); setViewedScores(false);
    try {
      const saved = localStorage.getItem(`prompteval-${m}`);
      setWs(saved ? JSON.parse(saved) : starter(m));
    } catch { setWs(starter(m)); }
  };
  const patch = (p: Partial<Workspace>) => {
    setApiSim(null);
    // Editing prompts, cases or the pass mark invalidates the last run:
    // steps 2-5 untick until the student runs (and checks) the new eval.
    // Answer-only patches (winner/flags/ship) keep the run valid.
    if ('prompt_a' in p || 'prompt_b' in p || 'test_cases' in p ||
        'pass_mark' in p) { setRanEval(false); setViewedScores(false); }
    setWs(w => ({ ...w, ...p }));
  };
  // Menu navigation is itself a real action: opening the dataset counts
  // as reviewing the test cases; opening results after a run counts as
  // checking the rubric scores.
  const goTab = (t: string) => {
    if (t === 'cases') setReviewedCases(true);
    if (t === 'results' && ranEval) setViewedScores(true);
    setTab(t);
  };
  const checkScores = () => { if (ranEval) setViewedScores(true); };
  const patchAnswers = (p: Partial<Workspace['answers']>) =>
    patch({ answers: { ...ws.answers, ...p } });

  const runApi = async () => { if (!actual && (!ws.prompt_a.trim() || !ws.prompt_b.trim())) { setMsg('Write Variant A and Variant B first (Prompts A/B), then run.'); setTab('variants'); return; }
    try {
      const d = await post('/simulators/prompteval/simulate/',
        { workspace: ws, attempt_id: `run-${Date.now()}` });
      setApiSim(d); setMsg('Run complete — backend engine results.');
    } catch { setApiSim(null); setMsg('Backend not wired yet — local mirror results shown.'); }
    // The run really happened (backend or local mirror fallback). Scores
    // are shown next, but step 3 ticks only when the student actually
    // opens/interacts with the results — reset it for each fresh run.
    setRanEval(true); setViewedScores(false);
    setTab('results');
  };
  const gradeTask = async (taskId: number) => {
    try {
      const d = await post('/simulators/prompteval/tasks/grade/',
        { task_id: taskId, workspace: ws, attempt_id: `g-${Date.now()}` });
      setGrade(d);
      const t = await api('/simulators/prompteval/tasks/');
      if (t?.tasks) setTasks(t.tasks);
    } catch (e: any) {
      if (e?.status === 403) { setMsg(e.message); return; }
      const d = localGrade(taskId, ws, localSimulate(ws));
      setGrade(d);
      if (d.passed) setTasks(ts => ts.map((t, i) =>
        t.id === taskId ? { ...t, status: 'passed', xp_earned: t.xp,
          best_score: d.score }
        : i === taskId && t.status === 'locked' ? { ...t, status: 'available' }
        : t));
    }
  };

  const variantCard = (label: string, v: Variant, prompt: string,
    setPrompt: (s: string) => void) => (
    <div className="pe-card">
      <h3>{label} {!actual && ranEval && <span className="pe-badge">quality {v.prompt_quality}/100</span>}</h3>
      <textarea rows={7} value={prompt} placeholder={actual ? '' : 'Write this variant yourself — role, context, task, format, constraints…'} onChange={e => setPrompt(e.target.value)} />
      {!actual && ranEval && <div className="pe-meter"><div style={{ width: `${v.prompt_quality}%` }} /></div>}
      {actual || ranEval ? <p className="pe-stats">Pass <b>{v.passed}/{v.cases} ({v.pass_rate}%)</b> ·
        Avg score <b>{v.avg_score}</b> · Hallucinations <b>{v.hallucinations}</b></p>
        : <p className="pe-stats">No results yet — write both variants, then Run experiment.</p>}
    </div>
  );

  return (
    <div className="prompteval">
      <header className="pe-head">
        <div>
          <p className="pe-eyebrow">EVALUATION CONSOLE · MODULE 11 · TOOL 18</p>
          <h2>PromptEval</h2>
          <p>Dataset <b>kavya-clothing-evals</b> · Experiment <b>prompt-a-vs-b</b> · Evaluators <b>rubric-v1</b>{scenario ? <> · <b>{scenario.business.name}</b> ({scenario.business.category}, {scenario.business.city})</> : null}</p>
        </div>
        <span className="pe-sim">SIMULATED — no real AI API</span>
        {!scenario && <div className="pe-mode">
          {['guided', 'independent'].map(m => (
            <button key={m} className={mode === m ? 'active' : ''}
              onClick={() => switchMode(m)}>{m}</button>))}
        </div>}
        {!actual && <span className="pe-xp">{xpEarned}/450 XP</span>}
      </header>
      <ol className="pe-workflow" aria-label="Evaluation workflow">
        {['Dataset', 'Prompts', 'Run experiment', 'Evaluators', 'Compare & ship'].map((step, i) => (
          <li key={step} className={i === 2 ? 'current' : ''}><span>{i + 1}</span>{step}</li>))}
      </ol>
      {msg && <p className="pe-msg">{msg}</p>}
      <div className="pe-layout">
      <div className="pe-main">

      {tab === 'cases' && (
        <div className="pe-card"
          onClickCapture={() => setReviewedCases(true)}
          onFocusCapture={() => setReviewedCases(true)}>
          <h3>Reference dataset to analyse · kavya-clothing-evals <span className="pe-badge">{ws.test_cases.length} examples</span></h3>
          <table className="pe-table"><thead><tr>
            <th>Name</th><th>Category</th><th>Input</th><th>Expected keywords</th>
            <th>Format</th><th>Fact-sensitive</th><th></th></tr></thead>
            <tbody>{ws.test_cases.map((c, i) => (
              <tr key={c.id}>
                <td><input value={c.name} onChange={e => patch({
                  test_cases: ws.test_cases.map((x, j) =>
                    j === i ? { ...x, name: e.target.value } : x) })} /></td>
                <td><select value={c.category} onChange={e => patch({
                  test_cases: ws.test_cases.map((x, j) =>
                    j === i ? { ...x, category: e.target.value } : x) })}>
                  {CATEGORIES.map(k => <option key={k}>{k}</option>)}</select></td>
                <td><textarea rows={2} value={c.input} onChange={e => patch({
                  test_cases: ws.test_cases.map((x, j) =>
                    j === i ? { ...x, input: e.target.value } : x) })} /></td>
                <td><input value={c.expected_keywords.join(', ')}
                  onChange={e => patch({ test_cases: ws.test_cases.map((x, j) =>
                    j === i ? { ...x, expected_keywords:
                      e.target.value.split(',').map(s => s.trim()).filter(Boolean) }
                    : x) })} /></td>
                <td><select value={c.expected_format} onChange={e => patch({
                  test_cases: ws.test_cases.map((x, j) =>
                    j === i ? { ...x, expected_format: e.target.value } : x) })}>
                  {FORMATS.map(k => <option key={k}>{k}</option>)}</select></td>
                <td><input type="checkbox" checked={c.fact_sensitive}
                  onChange={e => patch({ test_cases: ws.test_cases.map((x, j) =>
                    j === i ? { ...x, fact_sensitive: e.target.checked } : x) })} /></td>
                <td><button onClick={() => patch({
                  test_cases: ws.test_cases.filter((_, j) => j !== i) })}>✕</button></td>
              </tr>))}</tbody></table>
          <button onClick={() => patch({ test_cases: [...ws.test_cases, {
            id: `tc${Date.now()}`, name: 'New case', category: 'ad_copy',
            input: '', expected_keywords: [], forbidden: [],
            expected_format: 'paragraph', fact_sensitive: false }] })}>
            + Add test case</button>
          {!actual && <button onClick={() => patch({ test_cases: SEEDED })}>
            Load seeded suite (8)</button>}
        </div>
      )}

      {tab === 'variants' && (
        <div className="pe-grid2">
          {variantCard('Variant A — baseline', sim.variant_a, ws.prompt_a,
            s => patch({ prompt_a: s }))}
          {variantCard('Variant B — candidate', sim.variant_b, ws.prompt_b,
            s => patch({ prompt_b: s }))}
          <div className="pe-card">
            <h3>A/B verdict</h3>
            {actual || ranEval ? <p>Winner: <b>{sim.winner}</b> · A {sim.variant_a.pass_rate}% vs
              B {sim.variant_b.pass_rate}% pass rate</p>
              : <p>No verdict yet — run the experiment first.</p>}
            <label>Declare winner
              <select value={ws.answers.winner}
                onChange={e => patchAnswers({ winner: e.target.value })}>
                <option value="">— choose —</option>
                <option value="A">Variant A</option>
                <option value="B">Variant B</option>
                <option value="tie">Tie</option>
              </select></label>
            {mode === 'guided' && <p className="pe-hint">Hint: pass rate first,
              average rubric score second. Strong prompts have role, context,
              format, constraints and an example.</p>}
          </div>
        </div>
      )}

      {tab === 'results' && (!actual && !ranEval ? <div className="pe-card"><h3>No results yet</h3><p>Review the reference test cases, write Variant A and B, then press ▶ Run experiment. Scores appear only after your run.</p></div> : (
        <div onClickCapture={checkScores} onFocusCapture={checkScores}>
          <div className="pe-kpis">
            {[['A pass rate', `${sim.variant_a.pass_rate}%`],
              ['B pass rate', `${sim.variant_b.pass_rate}%`],
              ['Winner', sim.winner],
              ['A hallucinations', sim.variant_a.hallucinations],
              ['B hallucinations', sim.variant_b.hallucinations],
              ['Ship gate', sim.ship_ready ? 'READY' : 'NOT READY']]
              .map(([k, v]) => (
                <div className="pe-kpi" key={k}><span>{k}</span><b>{v}</b></div>))}
          </div>
          {!actual && sim.feedback.map((f, i) => <p className="pe-note" key={i}>{f}</p>)}
          {(['variant_a', 'variant_b'] as const).map(vk => (
            <div className="pe-card" key={vk}>
              <h3>{vk === 'variant_a' ? 'Experiment A · baseline' : 'Experiment B · candidate'} <span className="pe-badge">evaluator: rubric-v1</span></h3>
              <table className="pe-table"><thead><tr><th>Case</th><th>Output</th>
                <th>Accuracy</th><th>Relevance</th><th>Format</th><th>Tone</th>
                <th>Complete</th><th>Score</th><th>Result</th><th>Flags</th>
                {vk === 'variant_a' && <th>Flag hallucination</th>}</tr></thead>
                <tbody>{sim[vk].results.map(r => (
                  <tr key={r.case_id} className={r.hallucination ? 'pe-bad' : ''}>
                    <td>{r.name}<br /><small>{r.category}</small></td>
                    <td className="pe-out">{r.output}</td>
                    <td>{r.dimensions.accuracy}</td>
                    <td>{r.dimensions.relevance}</td>
                    <td>{r.dimensions.format}</td>
                    <td>{r.dimensions.tone}</td>
                    <td>{r.dimensions.completeness}</td>
                    <td><b>{r.score}</b></td>
                    <td>{r.passed ? '✅ Pass' : '❌ Fail'}</td>
                    <td>{r.flags.map((f, i) => (
                      <span className={`pe-flag pe-${f.type}`} key={i}>
                        {f.type}: {f.detail}</span>))}</td>
                    {vk === 'variant_a' && <td>
                      <input type="checkbox"
                        checked={ws.answers.flagged_case_ids.includes(r.case_id)}
                        onChange={e => patchAnswers({ flagged_case_ids:
                          e.target.checked
                            ? [...ws.answers.flagged_case_ids, r.case_id]
                            : ws.answers.flagged_case_ids.filter(
                                x => x !== r.case_id) })} /></td>}
                  </tr>))}</tbody></table>
            </div>
          ))}
        </div>
      ))}

      {tab === 'regression' && (
        <div className="pe-card">
          <h3>Regression — pass rate by version</h3>
          <svg viewBox="0 0 640 240" className="pe-chart" role="img"
            aria-label="Regression pass rate chart">
            <line x1="50" y1={210 - sim.baseline_pass_rate * 1.8} x2="620"
              y2={210 - sim.baseline_pass_rate * 1.8} className="pe-baseline" />
            <text x="52" y={202 - sim.baseline_pass_rate * 1.8}>
              baseline {sim.baseline_pass_rate}%</text>
            <line x1="50" y1={210 - 85 * 1.8} x2="620" y2={210 - 85 * 1.8}
              className="pe-gate" />
            <text x="540" y={202 - 85 * 1.8}>ship gate 85%</text>
            {sim.regression.map((r, i) => {
              const x = 80 + i * 100, y = 210 - r.pass_rate * 1.8;
              const prev = sim.regression[i - 1];
              return (<g key={r.version}>
                {prev && <line x1={80 + (i - 1) * 100}
                  y1={210 - prev.pass_rate * 1.8} x2={x} y2={y}
                  className="pe-line" />}
                <circle cx={x} cy={y} r="6" className="pe-dot" />
                <text x={x - 14} y={y - 12}>{r.pass_rate}%</text>
                <text x={x - 14} y="232">{r.version}</text>
              </g>);
            })}
          </svg>
          {actual || ranEval ? <p>B vs baseline: <b>{sim.regression_delta_b >= 0 ? '+' : ''}
            {sim.regression_delta_b} points</b> · Ship gate:{' '}
            <b>{sim.ship_ready ? 'READY' : 'NOT READY'}</b></p>
            : <p>Reference baseline only — your B result appears after you run the experiment.</p>}
          <label>Decision
            <select value={ws.answers.ship_decision}
              onChange={e => patchAnswers({ ship_decision: e.target.value })}>
              <option value="">— choose —</option>
              <option value="ship">Ship it</option>
              <option value="no_ship">No-ship, fix first</option>
            </select></label>
          <label>Regression note
            <textarea rows={3} value={ws.answers.regression_note}
              placeholder="What changed, pass rate movement, hallucination check…"
              onChange={e => patchAnswers({ regression_note: e.target.value })} />
          </label>
        </div>
      )}

      {!actual && tab === 'tasks' && (
        <div className="pe-grid2">
          <div>
            {tasks.map(t => (
              <div key={t.id}
                className={`pe-task ${activeTask === t.id ? 'active' : ''}`}
                onClick={() => setActiveTask(t.id)}>
                <b>{t.id}. {t.title}</b>
                <span>{t.xp} XP · {t.status}
                  {t.best_score ? ` · best ${t.best_score}%` : ''}</span>
              </div>))}
          </div>
          <div className="pe-card">
            {(() => { const t = tasks.find(x => x.id === activeTask) ||
              LOCAL_TASKS[activeTask - 1]; return (<>
              <h3>{t.title} <span className="pe-badge">{t.xp} XP</span></h3>
              <p>{t.brief}</p>
              <ul>{t.criteria.map((c, i) => <li key={i}>{c}</li>)}</ul>
              <p className="pe-hint">Work in Test Cases / Variants / Results /
                Regression tabs, then grade here.</p>
              <button className="pe-run" onClick={() => gradeTask(t.id)}>
                Grade task {t.id}</button>
              {grade && grade.task_id === t.id && (
                <div className={grade.passed ? 'pe-pass' : 'pe-fail'}>
                  <b>{grade.passed ? `✅ Passed +${grade.xp} XP`
                    : '❌ Not yet'} — {grade.score}%</b>
                  <table className="pe-table"><tbody>
                    {grade.criteria.map((c: any, i: number) => (
                      <tr key={i}><td>{c.met ? '✅' : '⬜'} {c.label}</td>
                        <td>target {c.target}</td><td>got {c.achieved}</td>
                        <td>{c.met ? '' : c.hint}</td></tr>))}
                  </tbody></table>
                </div>)}
            </>); })()}
          </div>
        </div>
      )}
      </div>
      <aside className="pe-rail" aria-label="Workspace panel">
        <h3>Workspace</h3>
        <div className="pe-rail-label">Menu</div>
        <div className="pe-menu" role="navigation" aria-label="Workspace menu">
          <button type="button" className={tab === 'cases' ? 'active' : ''} aria-current={tab === 'cases' ? 'page' : undefined} onClick={() => goTab('cases')}>Dataset</button>
          <button type="button" className={tab === 'variants' ? 'active' : ''} aria-current={tab === 'variants' ? 'page' : undefined} onClick={() => goTab('variants')}>Prompts A/B</button>
          <button type="button" className={tab === 'results' ? 'active' : ''} aria-current={tab === 'results' ? 'page' : undefined} onClick={() => goTab('results')}>Experiment results</button>
          <button type="button" className={tab === 'regression' ? 'active' : ''} aria-current={tab === 'regression' ? 'page' : undefined} onClick={() => goTab('regression')}>Regression</button>
          {!actual && <button type="button" className={tab === 'tasks' ? 'active' : ''} aria-current={tab === 'tasks' ? 'page' : undefined} onClick={() => goTab('tasks')}>Tasks (5)</button>}
        </div>
        <button className="pe-run pe-rail-run" onClick={runApi}>▶ Run experiment</button>
        <label className="pe-passmark">Pass mark
          <input type="number" min={0} max={100} value={ws.pass_mark}
            onChange={e => patch({ pass_mark: Number(e.target.value) })} />
        </label>
        <div className="pe-rail-stats">
          <div><span>Cases</span><b>{ws.test_cases.length}</b></div>
          <div><span>Winner</span><b>{actual || ranEval ? sim.winner : '—'}</b></div>
          <div><span>B pass rate</span><b>{actual || ranEval ? `${sim.variant_b.pass_rate}%` : 'not run'}</b></div>
          <div><span>Ship gate</span><b>{actual || ranEval ? (sim.ship_ready ? 'READY' : 'NOT READY') : '—'}</b></div>
        </div>
      </aside>
      </div>
    </div>
  );
}
