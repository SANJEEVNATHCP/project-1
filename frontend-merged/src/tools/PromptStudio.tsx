import { useEffect, useMemo, useRef, useState } from 'react';
import { emitScenarioProgress, type ScenarioContext } from '../scenario-contract';
import { api, post } from '../api';
import './promptstudio.css';

type Var = { name: string; value: string };
type WS = { role: string; context: string; task: string; audience: string; tone: string; format: string; constraints: string; examples: string; variables: Var[] };
type Task = { id: number; title: string; xp: number; brief: string; pass_score: number; status?: string };

const STARTER: WS = {
  role: 'You are a senior digital marketing copywriter for an Indian clothing brand.',
  context: 'Kavya Kurtis sells cotton kurtis online in India, AOV ₹1,499, festive collection launching, free shipping, 7-day returns.',
  task: 'Write 5 Google Ads headlines for {{product}} targeting {{audience}} with a clear call to action.',
  audience: 'Women 25-40 in Tamil Nadu who buy ethnic wear online', tone: 'Warm, confident, simple English',
  format: 'Numbered list, each headline under 30 characters, then one 90-character description.',
  constraints: 'No fake discounts or unverified claims. No excessive capitalisation. Mention free shipping once.',
  examples: 'Example: Cotton Kurtis Sale | Festive Styles from ₹999 | Shop Online Today',
  variables: [{ name: 'product', value: 'cotton kurtis' }, { name: 'audience', value: 'women 25-40' }],
};
const EMPTY: WS = { role: '', context: '', task: '', audience: '', tone: '', format: '', constraints: '', examples: '', variables: [{ name: '', value: '' }] };
const FIELDS: { key: keyof Omit<WS, 'variables'>; label: string; hint: string; rows: number }[] = [
  { key: 'role', label: '🎭 Role', hint: 'You are a senior… expert persona', rows: 2 },
  { key: 'context', label: '🏪 Context', hint: 'Brand, product, price, offer, market', rows: 3 },
  { key: 'task', label: '🎯 Task', hint: 'Action verb + exact deliverable, use {{variables}}', rows: 3 },
  { key: 'audience', label: '👥 Audience', hint: 'Who reads the output?', rows: 2 },
  { key: 'tone', label: '🎨 Tone', hint: 'Warm / professional / playful…', rows: 1 },
  { key: 'format', label: '📐 Format', hint: 'List/table/headings + length limits', rows: 2 },
  { key: 'constraints', label: '🚧 Constraints', hint: 'No fake claims, must-include, maximum…', rows: 2 },
  { key: 'examples', label: '⭐ Examples (few-shot)', hint: 'Show 1-2 good outputs to copy style', rows: 3 },
];
const LOCAL_TASKS: Task[] = [
  { id: 1, title: 'Ad copy prompt', xp: 50, brief: 'Expert role, ad headlines task, audience, character format, {{product}} variable.', pass_score: 70 },
  { id: 2, title: 'SEO blog outline prompt', xp: 60, brief: 'Context, heading format, word constraint, no fake statistics.', pass_score: 70 },
  { id: 3, title: 'Few-shot caption prompt', xp: 70, brief: 'Caption task, 2+ examples, tone, hashtags, {{brand}} variable.', pass_score: 70 },
  { id: 4, title: 'Email campaign prompt', xp: 80, brief: 'Subject format, {{first_name}}, unsubscribe constraint, CTA.', pass_score: 70 },
  { id: 5, title: 'Capstone prompt system', xp: 120, brief: 'Independent complete prompt, score 85+, 2+ variables, example, zero criticals.', pass_score: 85 },
];

function assemble(ws: WS) {
  const lines: string[] = [];
  if (ws.role) lines.push(ws.role);
  if (ws.context) lines.push('\nContext: ' + ws.context);
  if (ws.audience) lines.push('Audience: ' + ws.audience);
  if (ws.task) lines.push('\nTask: ' + ws.task);
  if (ws.tone) lines.push('Tone: ' + ws.tone);
  if (ws.format) lines.push('Format: ' + ws.format);
  if (ws.constraints) lines.push('Constraints: ' + ws.constraints);
  if (ws.examples) lines.push('\nExamples:\n' + ws.examples);
  let text = lines.join('\n');
  ws.variables.forEach(v => { if (v.name.trim()) text = text.split(`{{${v.name.trim()}}}`).join(v.value || `{{${v.name}}}`); });
  return text;
}
function localScore(ws: WS) {
  const has = (s: string, words: string[]) => words.some(w => s.toLowerCase().includes(w));
  const parts = {
    role: ws.role.length >= 30 && has(ws.role, ['you are', 'expert', 'senior', 'copywriter', 'marketer']) ? 15 : ws.role ? 8 : 0,
    context: ws.context.length >= 60 ? 15 : ws.context.length >= 25 ? 9 : ws.context ? 4 : 0,
    task: ws.task.length >= 50 && has(ws.task, ['write', 'create', 'generate', 'draft']) ? 20 : ws.task.length >= 25 ? 12 : ws.task ? 5 : 0,
    audience_tone: ws.audience && ws.tone ? 10 : ws.audience || ws.tone ? 5 : 0,
    format: ws.format.length >= 30 && has(ws.format, ['list', 'table', 'heading', 'character', 'word', 'subject']) ? 15 : ws.format ? 8 : 0,
    constraints: ws.constraints.length >= 30 && has(ws.constraints, ['no ', 'avoid', 'must', 'maximum', 'never']) ? 15 : ws.constraints ? 8 : 0,
    examples_variables: ws.examples && ws.variables.some(v => v.name) ? 10 : ws.examples || ws.variables.some(v => v.name) ? 5 : 0,
  };
  const all = Object.values(ws).flat().join(' ').toLowerCase();
  const criticals: string[] = [];
  if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(all) || /\b[6-9]\d{9}\b/.test(all)) criticals.push('Personal data in prompt — remove email/phone');
  if (all.includes('fake review')) criticals.push('Deceptive content requested');
  return { score: Object.values(parts).reduce((a, b) => a + b, 0), parts, criticals };
}
function localOutput(ws: WS) {
  const t = ws.task.toLowerCase();
  if (t.includes('headline') || t.includes('ad')) return '1. Kavya Kurtis — Festive Sale Live\n2. Cotton Kurtis from ₹999\n3. Free Shipping Across India\n4. New Festive Collection\n5. Easy 7-Day Returns\n\nDescription: Shop breathable cotton kurtis. Free shipping, easy returns. Order today!';
  if (t.includes('blog') || t.includes('seo')) return '# How to Choose Cotton Kurtis for Festive Season\n## Why cotton works in Indian weather\n## 5 styles for office and pooja\n## Size and fabric guide\n## FAQs + CTA';
  if (t.includes('caption') || t.includes('instagram')) return 'Festive mornings feel better in cotton ✨ New collection live — breathable, bright, ready for pooja to office.\nShop link in bio.\n#KavyaKurtis #CottonKurtis #FestiveWear';
  if (t.includes('email')) return 'Subject: {{first_name}}, your festive kurtis are here\nPreheader: Cotton styles from ₹999 + free shipping\n\nHi {{first_name}},\nOur festive collection just dropped.\nCTA: Shop the Collection\nFooter: Unsubscribe';
  return 'Simulated output from your prompt structure. Fact-check every claim before publishing.';
}
function diffLines(a: string, b: string) {
  const A = a.split('\n'), B = b.split('\n');
  return B.map(line => ({ line, kind: A.includes(line) ? 'same' : 'added' }))
    .concat(A.filter(l => !B.includes(l)).map(line => ({ line, kind: 'removed' })));
}

export default function PromptStudio({ scenario }: { scenario?: ScenarioContext } = {}) {
  const actual = scenario?.mode === 'actual';
  const [mode, setMode] = useState<'guided' | 'independent'>(actual ? 'independent' : 'guided');
  const freshWs = (): WS => actual
    ? { ...EMPTY, variables: [{ name: 'brand', value: scenario!.business.name }] }
    : { ...EMPTY, variables: [{ name: '', value: '' }] };
  const [ws, setWs] = useState<WS>(() => {
    try {
      const saved = localStorage.getItem(scenario ? scenario.storageKey('draft') : 'promptstudio-guided');
      if (saved) { const d = JSON.parse(saved);
        if (!actual && JSON.stringify(d) === JSON.stringify(STARTER)) return freshWs();
        return d; }
    } catch { /* fresh */ }
    return freshWs();
  });
  const [output, setOutput] = useState('');
  const [versions, setVersions] = useState<{ name: string; prompt: string; score: number }[]>(() => {
    if (scenario) { try { return JSON.parse(localStorage.getItem(scenario.storageKey('versions')) || '[]'); } catch { return []; } }
    try { return JSON.parse(localStorage.getItem('promptstudio-versions') || '[]'); } catch { return []; }
  });
  const [compare, setCompare] = useState(0);
  const [tasks, setTasks] = useState<Task[]>(LOCAL_TASKS);
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const [grade, setGrade] = useState<any>(null);
  const [msg, setMsg] = useState('');
  const [view, setView] = useState<'workspace' | 'tasks'>('workspace');
  // Auto-guide: which parts the STUDENT has actually edited this session.
  // The guided STARTER is prefilled, so filled fields alone must not tick
  // guide steps; a field also counts if a restored draft differs from STARTER.
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [testedPrompt, setTestedPrompt] = useState<string | null>(null);
  const markTouched = (key: string) => setTouched(t => (t[key] ? t : { ...t, [key]: true }));
  const sc = useMemo(() => localScore(ws), [ws]);
  const prompt = useMemo(() => assemble(ws), [ws]);

  useEffect(() => { try { localStorage.setItem(scenario ? scenario.storageKey('draft') : `promptstudio-${mode}`, JSON.stringify(ws)); } catch { /* ignore */ } }, [ws, mode]); // eslint-disable-line react-hooks/exhaustive-deps
  const reportRef = useRef(scenario?.report); reportRef.current = scenario?.report;
  const startedWork = Object.keys(touched).length > 0 || versions.length > 0;
  useEffect(() => { reportRef.current?.({ workspace: ws, score: !actual && !startedWork ? null : sc.score }); }, [ws, sc.score, actual, startedWork]);
  useEffect(() => { api('/simulators/promptstudio/tasks/').then(d => setTasks(d.tasks)).catch(() => {}); }, []);

  // --- Auto-guide progress (read from real work, never a checkbox/timer) ---
  const credited = (key: keyof Omit<WS, 'variables'>, min: number) =>
    ws[key].trim().length >= min && (!!touched[key] || ws[key] !== STARTER[key]);
  const core = [credited('role', 20), credited('context', 30), credited('task', 25)];
  const style = [credited('audience', 10), credited('tone', 3), credited('format', 15)];
  const fieldText = FIELDS.map(f => ws[f.key]).join('\n');
  const usedVars = ws.variables.filter(v => v.name.trim() && v.value.trim() && fieldText.includes(`{{${v.name.trim()}}}`));
  const varsDone = usedVars.length >= 1 &&
    (!!touched.variables || JSON.stringify(ws.variables) !== JSON.stringify(STARTER.variables));
  const constraintsDone = credited('constraints', 15);
  const tested = !!output && testedPrompt === prompt;
  const savedCurrent = versions.some(v => v.prompt === prompt);
  const rawSteps = [
    core.every(Boolean),                       // 1 role, context, task
    style.every(Boolean),                      // 2 audience, tone, format
    constraintsDone && varsDone,               // 3 constraints + used variable
    tested,                                    // 4 simulated output run on current prompt
    savedCurrent,                              // 5 current prompt saved as a version
  ];
  const stepsDone = rawSteps.map((d, i) => d && rawSteps.slice(0, i).every(Boolean));
  const guideDetail =
    `core ${core.filter(Boolean).length}/3 · audience/tone/format ${style.filter(Boolean).length}/3 · ` +
    `constraints ${constraintsDone ? 'yes' : 'no'} · variables used ${usedVars.length} · ` +
    `output ${tested ? 'tested' : 'not tested'} · versions saved ${versions.length}` +
    (actual || !startedWork ? '' : ` · quality ${sc.score}/100`);
  useEffect(() => {
    const progress = { toolId: 'promptstudio', stepsDone, detail: guideDetail };
    emitScenarioProgress(progress);
    queueMicrotask(() => emitScenarioProgress(progress)); // parent listener registers after child mount effect
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepsDone.join(','), guideDetail]);

  const switchMode = (m: 'guided' | 'independent') => {
    setMode(m);
    try { const d = JSON.parse(localStorage.getItem(`promptstudio-${m}`) || '');
      setWs(!d || JSON.stringify(d) === JSON.stringify(STARTER) ? freshWs() : d); }
    catch { setWs(freshWs()); }
    setGrade(null); setOutput(''); setTouched({}); setTestedPrompt(null);
  };
  const run = async () => {
    try { const d = await post('/simulators/promptstudio/run/', { workspace: ws }); setOutput(d.output); setTestedPrompt(prompt); setMsg(`Ran simulated AI · ~${d.tokens_estimate} tokens · est ₹${d.cost_estimate_inr}`); }
    catch { setOutput(localOutput(ws)); setTestedPrompt(prompt); setMsg('Ran local simulation (backend not wired yet)'); }
  };
  const saveVersion = () => { if (!prompt.trim()) { setMsg('Write your prompt first, then save a version.'); return; }
    const v = [...versions, { name: `v${versions.length + 1}`, prompt, score: sc.score }];
    setVersions(v); try { localStorage.setItem(scenario ? scenario.storageKey('versions') : 'promptstudio-versions', JSON.stringify(v)); } catch { /* ignore */ }
    setMsg(actual ? `Saved version v${v.length}` : `Saved version v${v.length} (score ${sc.score})`);
  };
  const gradeTask = async (t: Task) => {
    setActiveTask(t);
    try { const d = await post('/simulators/promptstudio/tasks/grade/', { task_id: t.id, workspace: ws }); setGrade(d); if (d.passed) api('/simulators/promptstudio/tasks/').then(x => setTasks(x.tasks)).catch(() => {}); }
    catch (e: any) { setGrade({ passed: false, score: sc.score, criteria: [], critical_failures: sc.criticals, note: e?.message || 'Backend not wired — local score only' }); }
  };

  return (
    <div className="promptstudio">
      <header className="ps-topbar">
        <div className="ps-title"><strong>Prompt Studio</strong><span>Module 11 · Tool 17{scenario ? ` · ${scenario.business.name} (${scenario.business.category}, ${scenario.business.city})` : ''}</span></div>
        <span className="ps-badge">SIMULATED</span>
        <button className="ps-submit" onClick={run}>Submit <span>⌘↵</span></button>
      </header>
      {msg && <div className="ps-toast">{msg}</div>}
      <div className="ps-workspace"><div className="ps-main">
      {view === 'workspace' && <div className="ps-layout">
        <aside className="ps-params">
          <div className="ps-param-head">Parameters</div>
          {!actual && !startedWork && <p className="ps-note">Empty workspace — no score yet. Write role, context and task first; hints are beside each field.</p>}
          {!actual && startedWork && <div className="ps-quality">
            <div className="ps-score-row"><span>Quality</span><b>{sc.score}/100</b></div>
            <div className="ps-meter"><i style={{ width: `${sc.score}%` }} /></div>
            <p>{sc.score >= 85 ? 'Excellent — reusable system prompt' : sc.score >= 70 ? 'Good — mastery level' : sc.score >= 50 ? 'Average — add missing sections' : 'Weak — generic output risk'}</p>
            {Object.entries(sc.parts).map(([k, v]) => <div key={k} className="ps-bar"><span>{k.replace('_', ' ')}</span><i style={{ width: `${v * 5}%` }} /><b>{v}</b></div>)}
            {sc.criticals.map(c => <p key={c} className="ps-crit">⛔ {c}</p>)}
          </div>}
          <div className="ps-param-head">Variables</div>
          {ws.variables.map((v, i) => (
            <div className="ps-var" key={i}>
              <input value={v.name} placeholder="name" onChange={e => { markTouched('variables'); const vs = [...ws.variables]; vs[i] = { ...v, name: e.target.value }; setWs({ ...ws, variables: vs }); }} />
              <input value={v.value} placeholder="value" onChange={e => { markTouched('variables'); const vs = [...ws.variables]; vs[i] = { ...v, value: e.target.value }; setWs({ ...ws, variables: vs }); }} />
              <button onClick={() => { markTouched('variables'); setWs({ ...ws, variables: ws.variables.filter((_, j) => j !== i) }); }}>✕</button>
            </div>
          ))}
          <button className="ps-btn ghost" onClick={() => { markTouched('variables'); setWs({ ...ws, variables: [...ws.variables, { name: '', value: '' }] }); }}>+ Add variable</button>
          <div className="ps-param-head">Versions</div>
          <button className="ps-btn ghost" onClick={saveVersion}>Save version</button>
          {versions.length > 0 && <>
            <select value={compare} onChange={e => setCompare(Number(e.target.value))}>
              {versions.map((v, i) => <option key={i} value={i}>{v.name}{actual ? '' : ` · score ${v.score}`}</option>)}
            </select>
            <div className="ps-diff">{diffLines(versions[compare]?.prompt || '', prompt).map((d, i) => <div key={i} className={d.kind}>{d.kind === 'added' ? '+ ' : d.kind === 'removed' ? '− ' : '  '}{d.line || ' '}</div>)}</div>
          </>}
        </aside>

        <main className="ps-center">
          <div className="ps-pane-head"><span>Prompt</span><button className="ps-link" onClick={() => { navigator.clipboard?.writeText(prompt); setMsg('Prompt copied'); }}>Copy</button></div>
          {FIELDS.map(f => (
            <label key={f.key} className="ps-field"><span>{f.label.replace(/^\S+\s/, '')} {!actual && <small>{f.hint}</small>}</span>
              <textarea rows={f.rows} value={ws[f.key]} onChange={e => { markTouched(f.key); setWs({ ...ws, [f.key]: e.target.value }); }} placeholder={actual ? '' : f.hint} /></label>
          ))}
          <div className="ps-pane-head"><span>Assembled prompt</span></div>
          <pre className="ps-preview">{prompt || 'Start typing — your assembled prompt appears here…'}</pre>
        </main>

        <section className="ps-output-pane">
          <div className="ps-pane-head"><span>Output</span><button className="ps-submit small" onClick={run}>Submit</button></div>
          {output ? <><pre className="ps-output">{output}</pre><p className="ps-note">⚠️ Fact-check claims, prices and statistics before publishing.</p></>
            : <div className="ps-empty">Run the prompt to see simulated output here.<br /><small>SIMULATED AI output — no real model call.</small></div>}
        </section>
      </div>}

      {!actual && view === 'tasks' && <section className="ps-tasks-wrap">
        <h3>Mini Tasks — 5 missions · 380 XP</h3>
        <div className="ps-tasks">
          {tasks.map(t => (
            <div key={t.id} className={`ps-task ${t.status || ''}`}>
              <strong>{t.id}. {t.title}</strong><span>+{t.xp} XP · pass {t.pass_score}+ {t.status ? `· ${t.status}` : ''}</span>
              <p>{t.brief}</p>
              <button className="ps-btn" disabled={t.status === 'locked'} onClick={() => gradeTask(t)}>Grade my prompt</button>
            </div>
          ))}
        </div>
        {grade && activeTask && (
          <div className={`ps-grade ${grade.passed ? 'pass' : 'fail'}`}>
            <strong>{grade.passed ? `✅ Task ${activeTask.id} passed +${grade.xp_awarded} XP` : `❌ Task ${activeTask.id} not yet`} · Score {grade.score}/100</strong>
            {grade.note && <p>{grade.note}</p>}
            {(grade.criteria || []).map((c: any, i: number) => <div key={i} className="ps-crit-row"><span>{c.met ? '✅' : '⬜'} {c.label}</span><span>Target: {c.target} · Now: {String(c.achieved)}</span></div>)}
            {(grade.critical_failures || []).map((c: string) => <p key={c} className="ps-crit">⛔ {c}</p>)}
            {(grade.feedback || []).map((f: string) => <p key={f}>💡 {f}</p>)}
          </div>
        )}
      </section>}
      </div>
      <aside className="ps-rightpanel" aria-label="Navigation panel">
        <div className="ps-param-head">Navigate</div>
        <div className="ps-menu-label">Menu</div>
        <div className="ps-menu" role="navigation" aria-label="Workspace menu">
          <button type="button" className={view === 'workspace' ? 'active' : ''} aria-current={view === 'workspace' ? 'page' : undefined} onClick={() => setView('workspace')}>Prompt workspace</button>
          {!actual && <button type="button" className={view === 'tasks' ? 'active' : ''} aria-current={view === 'tasks' ? 'page' : undefined} onClick={() => setView('tasks')}>Mini Tasks (5)</button>}
        </div>
        {!scenario && <label className="ps-navlabel">Mode
          <select value={mode} onChange={e => switchMode(e.target.value as 'guided' | 'independent')}>
            <option value="guided">Guided</option>
            <option value="independent">Independent</option>
          </select></label>}
        {!actual && <p className="ps-navnote">{startedWork ? `Quality ${sc.score}/100` : 'No score yet'} · {tasks.filter(t => t.status === 'passed').length}/5 tasks passed</p>}
      </aside>
      </div>
    </div>
  );
}
