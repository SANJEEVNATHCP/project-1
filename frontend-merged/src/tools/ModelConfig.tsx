import { useEffect, useMemo, useState } from 'react';
import { api, post } from '../api';
import './modelconfig.css';
import { emitScenarioProgress, type ScenarioContext } from '../scenario-contract';

type Model = { id: string; name: string; provider: string; tier: string; context_tokens: number;
  input_inr_per_1k: number; output_inr_per_1k: number; base_latency_ms: number; quality: number;
  supports: { json: boolean; tools: boolean; vision: boolean; streaming: boolean }; best_for: string };
type WS = { use_case: string; model: string; temperature: number; top_p: number; max_tokens: number;
  response_format: string; streaming: boolean; timeout_ms: number; retries: number;
  fallback_enabled: boolean; fallback_model: string; routing_strategy: string;
  daily_requests: number; avg_input_tokens: number; monthly_budget_inr: number;
  cache_enabled: boolean; pii_filter: boolean; moderation: boolean };
type Task = { id: number; title: string; xp: number; brief: string; pass_score: number; status?: string };

const MODELS: Model[] = [
  { id: 'swift-mini', name: 'Swift Mini', provider: 'Provider A', tier: 'Fast / cheap', context_tokens: 32000, input_inr_per_1k: 0.08, output_inr_per_1k: 0.24, base_latency_ms: 650, quality: 72, supports: { json: true, tools: true, vision: false, streaming: true }, best_for: 'Classification, support replies, tagging' },
  { id: 'balanced-pro', name: 'Balanced Pro', provider: 'Provider A', tier: 'Balanced', context_tokens: 128000, input_inr_per_1k: 0.42, output_inr_per_1k: 1.25, base_latency_ms: 1400, quality: 88, supports: { json: true, tools: true, vision: true, streaming: true }, best_for: 'Marketing agents, content, CRM summaries' },
  { id: 'reasoning-max', name: 'Reasoning Max', provider: 'Provider B', tier: 'Reasoning', context_tokens: 200000, input_inr_per_1k: 1.8, output_inr_per_1k: 5.4, base_latency_ms: 4200, quality: 96, supports: { json: true, tools: true, vision: true, streaming: false }, best_for: 'Analytics, planning, hard decisions' },
  { id: 'creative-xl', name: 'Creative XL', provider: 'Provider B', tier: 'Creative', context_tokens: 64000, input_inr_per_1k: 0.65, output_inr_per_1k: 1.95, base_latency_ms: 1900, quality: 90, supports: { json: false, tools: false, vision: true, streaming: true }, best_for: 'Ad copy, captions, campaign ideas' },
  { id: 'local-small', name: 'Local Small', provider: 'Self-hosted', tier: 'Private / offline', context_tokens: 16000, input_inr_per_1k: 0.02, output_inr_per_1k: 0.02, base_latency_ms: 2400, quality: 64, supports: { json: true, tools: false, vision: false, streaming: true }, best_for: 'Private drafts, low-volume internal tasks' },
];
const STARTER: WS = { use_case: 'crm_agent', model: 'balanced-pro', temperature: 0.4, top_p: 0.9, max_tokens: 800,
  response_format: 'text', streaming: true, timeout_ms: 8000, retries: 2, fallback_enabled: true,
  fallback_model: 'swift-mini', routing_strategy: 'balanced', daily_requests: 500, avg_input_tokens: 900,
  monthly_budget_inr: 15000, cache_enabled: true, pii_filter: true, moderation: true };
const EMPTY: WS = { ...STARTER, use_case: 'content', temperature: 0.7, fallback_enabled: false, retries: 0,
  cache_enabled: false, pii_filter: false, moderation: false };
// Actual scenario: unconfigured high-volume setup on a small budget — scores low until fixed.
const ACTUAL: WS = { use_case: 'crm_agent', model: 'balanced-pro', temperature: 0.7, top_p: 0.9, max_tokens: 800,
  response_format: 'text', streaming: false, timeout_ms: 2000, retries: 0, fallback_enabled: false,
  fallback_model: 'balanced-pro', routing_strategy: 'balanced', daily_requests: 500, avg_input_tokens: 900,
  monthly_budget_inr: 5000, cache_enabled: false, pii_filter: false, moderation: false };
const PRESETS: Record<number, Partial<WS>> = {
  1: { use_case: 'customer_support', model: 'swift-mini', temperature: 0.2, max_tokens: 400, fallback_model: 'balanced-pro', streaming: true },
  2: { use_case: 'ad_copy', model: 'creative-xl', temperature: 0.85, max_tokens: 700, fallback_model: 'balanced-pro', streaming: true },
  3: { use_case: 'json_extraction', model: 'swift-mini', temperature: 0.1, response_format: 'json', fallback_model: 'balanced-pro', pii_filter: true },
  4: { fallback_enabled: true, fallback_model: 'reasoning-max', retries: 2, timeout_ms: 8000, routing_strategy: 'balanced' },
  5: { ...STARTER },
};
const TASKS: Task[] = [
  { id: 1, title: 'Fast, cheap support model', xp: 50, brief: 'Support: p50 ≤ 1,200 ms, temp ≤ 0.3, ≤ ₹150/day, streaming on.', pass_score: 70 },
  { id: 2, title: 'Creative ad-copy setup', xp: 60, brief: 'Ad copy: quality ≥ 85, temp 0.7–1.0, max tokens ≥ 500, streaming.', pass_score: 70 },
  { id: 3, title: 'Structured JSON extraction', xp: 70, brief: 'JSON format + JSON-capable model, temp ≤ 0.2, PII filter on.', pass_score: 70 },
  { id: 4, title: 'Production fallback & routing', xp: 80, brief: 'Different-provider fallback, retries ≥ 2, timeout ≥ 6,000 ms, routing set.', pass_score: 70 },
  { id: 5, title: 'Capstone production config', xp: 120, brief: 'Score 85+, within budget, fallback + guardrails, zero criticals.', pass_score: 85 },
];
const USE_CASES: [string, string][] = [['customer_support', '💬 Customer support'], ['ad_copy', '📣 Ad copy'],
  ['json_extraction', '🧾 JSON extraction'], ['analytics', '📊 Analytics'], ['crm_agent', '🤝 CRM agent'], ['content', '✍️ Content']];

function estimate(ws: WS) {
  const m = MODELS.find(x => x.id === ws.model) || MODELS[1];
  const avgOut = Math.min(ws.max_tokens, ws.max_tokens * 0.55 + 120);
  const per = ((ws.avg_input_tokens / 1000) * m.input_inr_per_1k + (avgOut / 1000) * m.output_inr_per_1k) * (ws.cache_enabled ? 0.82 : 1);
  const daily = per * ws.daily_requests, monthly = daily * 30;
  const latency = Math.round(m.base_latency_ms * (1 + avgOut / 4000) * (ws.streaming ? 0.92 : 1));
  let quality = m.quality;
  if (['customer_support', 'json_extraction', 'analytics'].includes(ws.use_case) && ws.temperature > 0.6) quality -= Math.round((ws.temperature - 0.6) * 22);
  if (['ad_copy', 'content'].includes(ws.use_case) && ws.temperature < 0.5) quality -= Math.round((0.5 - ws.temperature) * 16);
  if (ws.use_case === 'json_extraction' && !m.supports.json) quality -= 25;
  return { m, per, daily, monthly, latency, p95: Math.round(latency * 1.65), quality: Math.max(5, Math.min(99, quality)),
    budgetPct: Math.round(monthly / Math.max(1, ws.monthly_budget_inr) * 1000) / 10 };
}
function localScore(ws: WS) {
  const e = estimate(ws); const crit: string[] = [];
  if (ws.response_format === 'json' && !e.m.supports.json) crit.push(`${e.m.name} does not support JSON mode`);
  if (['json_extraction', 'analytics', 'customer_support'].includes(ws.use_case) && ws.temperature > 1) crit.push('Temperature > 1.0 on factual task');
  if (e.monthly > 2 * ws.monthly_budget_inr) crit.push('Monthly cost > 2× budget');
  if (['crm_agent', 'customer_support', 'json_extraction'].includes(ws.use_case) && !ws.pii_filter) crit.push('PII filter off with customer data');
  if (ws.fallback_enabled && ws.fallback_model === ws.model) crit.push('Fallback is same model');
  let s = 100 - crit.length * 12;
  if (!ws.fallback_enabled) s -= 8; if (ws.retries < 2) s -= 5; if (!ws.moderation) s -= 5;
  if (e.budgetPct > 100) s -= 10;
  return { score: Math.max(0, Math.min(100, s)), crit, e };
}
const SAMPLES: Record<string, string> = {
  customer_support: 'Namaste! Your kurti order is out for delivery, reaching Coimbatore by tomorrow evening. Reply TRACK for live status.',
  ad_copy: 'Festive cotton, zero fuss ✨ Kavya Kurtis from ₹999 — free shipping, easy 7-day returns. Shop now!',
  json_extraction: '{"name":"Priya","city":"Coimbatore","interest":"cotton kurtis","budget_inr":1500,"lead_score":"hot"}',
  analytics: 'Paid search CPA rose 46%; mobile conversion fell. Shift budget to high-intent keywords, fix mobile checkout first.',
  crm_agent: 'Lead qualified: Priya, Coimbatore, budget ₹1,500. Next: WhatsApp catalogue + Tamil-speaking rep.',
  content: 'How to choose breathable cotton kurtis for Tamil Nadu weather: fabric, sleeves, colourfastness, care.',
};
const inr = (n: number) => '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: n < 10 ? 2 : 0 });

export default function ModelConfig({ scenario }: { scenario?: ScenarioContext } = {}) {
  const actual = scenario?.mode === 'actual';
  const draftKey = scenario ? scenario.storageKey('draft') : null;
  const guideKey = scenario?.mode === 'guided' ? scenario.storageKey('guide') : null;
  const [mode, setMode] = useState<'guided' | 'independent'>(actual ? 'independent' : 'guided');
  const [view, setView] = useState<'configure' | 'compare' | 'tasks'>('configure');
  const [ws, setWs] = useState<WS>(() => { const base = actual ? ACTUAL : { ...EMPTY, model: '', use_case: '', fallback_model: '', routing_strategy: '', monthly_budget_inr: 0 }; try { const d = JSON.parse(localStorage.getItem(draftKey || 'modelconfig-guided') || '{}'); if (!actual && JSON.stringify({ ...STARTER, ...d }) === JSON.stringify(STARTER)) return base; return { ...base, ...d }; } catch { return base; } });
  const [tasks, setTasks] = useState<Task[]>(TASKS);
  const [passedLocal] = useState<number[]>(() => { if (scenario) return []; try { return JSON.parse(localStorage.getItem('modelconfig-passed') || '[]'); } catch { return []; } });
  const [grade, setGrade] = useState<any>(null);
  const [output, setOutput] = useState('');
  const [msg, setMsg] = useState('');
  // Auto-guide: fields the student has really changed this attempt (starter
  // is prefilled, so state alone would tick every step instantly).
  const [touched, setTouched] = useState<Record<string, boolean>>(() => { try { return JSON.parse(localStorage.getItem(guideKey || '') || '{}'); } catch { return {}; } });
  const mark = (...ks: string[]) => setTouched(t => ks.every(k => t[k]) ? t : { ...t, ...Object.fromEntries(ks.map(k => [k, true])) });
  const sc = useMemo(() => localScore(ws), [ws]);
  const e = sc.e;
  useEffect(() => { localStorage.setItem(draftKey || `modelconfig-${mode}`, JSON.stringify(ws)); }, [ws, mode, draftKey]);
  const startedWork = Object.keys(touched).length > 0;
  useEffect(() => { scenario?.report({ workspace: ws, score: !actual && !startedWork ? null : sc.score }); }, [ws, sc.score, actual, startedWork]);
  useEffect(() => { if (guideKey) localStorage.setItem(guideKey, JSON.stringify(touched)); }, [touched, guideKey]);
  // Auto-detect guide progress from real actions + valid state; no manual ticking.
  useEffect(() => { if (scenario?.mode !== 'guided') return;
    const raw = [!!touched.model && !!ws.model,
      touched.temperature && touched.max_tokens,
      touched.routing_strategy && (touched.fallback_enabled || touched.fallback_model) && ws.fallback_enabled && ws.fallback_model !== ws.model,
      touched.monthly_budget_inr && (touched.pii_filter || touched.moderation) && ws.pii_filter,
      touched.compare && touched.copied];
    const done = raw.map((d, i) => d && raw.slice(0, i).every(Boolean));
    const fb = MODELS.find(m => m.id === ws.fallback_model);
    emitScenarioProgress({ toolId: 'modelconfig', stepsDone: done.map(Boolean),
      detail: `${e.m.name} (${e.m.provider}) · temp ${ws.temperature}, max tokens ${ws.max_tokens} · routing ${ws.routing_strategy}, fallback ${ws.fallback_enabled ? (fb?.name || ws.fallback_model) : 'OFF'} · budget ${inr(ws.monthly_budget_inr)}/mo, PII filter ${ws.pii_filter ? 'ON' : 'OFF'} · compare ${touched.compare ? 'viewed' : 'not viewed'}, JSON ${touched.copied ? 'copied' : 'not copied'}` });
  }, [ws, touched, scenario?.mode]);
  useEffect(() => { if (actual) return; api('/simulators/modelconfig/tasks/').then(d => setTasks(d.tasks)).catch(() => {}); }, []);
  const set = (patch: Partial<WS>, track = true) => { if (track) mark(...Object.keys(patch)); setWs(w => ({ ...w, ...patch })); };
  const switchMode = (m: 'guided' | 'independent') => {
    if (scenario) return;
    setMode(m);
    try { const d = { ...EMPTY, ...JSON.parse(localStorage.getItem(`modelconfig-${m}`) || '{}') };
      setWs(JSON.stringify(d) === JSON.stringify(STARTER) ? { ...EMPTY, model: '', use_case: '', fallback_model: '', routing_strategy: '', monthly_budget_inr: 0 } : d); }
    catch { setWs({ ...EMPTY, model: '', use_case: '', fallback_model: '', routing_strategy: '', monthly_budget_inr: 0 }); }
    setGrade(null); setOutput('');
  };
  const statusOf = (t: Task) => t.status || (passedLocal.includes(t.id) ? 'passed'
    : t.id === 1 || passedLocal.includes(t.id - 1) ? 'available' : 'locked');
  const runTest = async () => {
    try { const d = await post('/simulators/modelconfig/simulate/', { workspace: ws });
      setOutput(d.sample_output); setMsg(`${d.routing_note} · score ${d.score}/100`); }
    catch { setOutput(SAMPLES[ws.use_case] || SAMPLES.crm_agent); setMsg('Local simulation (backend not wired yet)'); }
  };
  const gradeTask = async (t: Task) => {
    try { const d = await post('/simulators/modelconfig/tasks/grade/', { task_id: t.id, workspace: ws });
      setGrade(d); if (d.passed) api('/simulators/modelconfig/tasks/').then(x => setTasks(x.tasks)).catch(() => {}); }
    catch (err: any) {
      if (err?.status === 403) { setGrade({ passed: false, score: sc.score, criteria: [], critical_failures: [], note: 'Previous task not passed yet.' }); return; }
      setGrade({ passed: false, score: sc.score, criteria: [], critical_failures: sc.crit,
        note: 'Backend not wired — local score only. Use the task preset, then grade again after wiring.' });
    }
  };
  const slider = (label: string, key: 'temperature' | 'top_p' | 'max_tokens' | 'timeout_ms' | 'daily_requests',
    min: number, max: number, step: number, fmt: (n: number) => string) => (
    <label className="mc-field"><span>{label} <b>{fmt(ws[key])}</b></span>
      <input type="range" min={min} max={max} step={step} value={ws[key]}
        onChange={ev => set({ [key]: Number(ev.target.value) } as Partial<WS>)} /></label>
  );
  const toggle = (label: string, key: 'streaming' | 'fallback_enabled' | 'cache_enabled' | 'pii_filter' | 'moderation') => (
    <label className="mc-toggle"><input type="checkbox" checked={ws[key]}
      onChange={ev => set({ [key]: ev.target.checked } as Partial<WS>)} /> {label}</label>
  );

  return (
    <div className="mc-root">
      <div className="mc-main">
        <header className="mc-head">
          <div><h2>⚙️ AI Model Configuration Dashboard</h2>
            <p>Module 12 · Tool 22 · pick model, tune parameters, control cost, latency & fallback</p></div>
          {scenario && <span className="mc-sim">{scenario.business.name} · {scenario.business.city} · {scenario.business.category}</span>}<span className="mc-sim">SIMULATED</span>
        </header>

        {actual || startedWork ? <div className="mc-kpis">
          {[['Config score', `${sc.score}/100`], ['Quality est.', `${e.quality}/100`],
            ['Latency p50 / p95', `${e.latency.toLocaleString()} / ${e.p95.toLocaleString()} ms`],
            ['Cost / request', inr(e.per)], ['Cost / day', inr(e.daily)],
            ['Cost / month', `${inr(e.monthly)} (${e.budgetPct}% budget)`]].map(([k, v]) => (
            <div className="mc-kpi" key={k}><span>{k}</span><b>{v}</b></div>))}
        </div> : <p className="mc-note">Empty config — no score or cost estimate yet. Reference models are below; pick one yourself to start.</p>}
        {!actual && sc.crit.length > 0 && <div className="mc-crit">⛔ {sc.crit.join(' · ')}</div>}
        {msg && <div className="mc-msg">{msg}</div>}

        {view === 'configure' && <>
          <h3>1 · Choose model</h3>
          <div className="mc-models">
            {MODELS.map(m => (
              <button key={m.id} className={`mc-model${ws.model === m.id ? ' on' : ''}`} onClick={() => set({ model: m.id })}>
                <b>{m.name}</b><small>{m.provider} · {m.tier}</small>
                <span>Quality {m.quality} · {m.base_latency_ms} ms</span>
                <span>{inr(m.input_inr_per_1k)}/{inr(m.output_inr_per_1k)} per 1k tok</span>
                <span>{(m.context_tokens / 1000)}k context</span>
                <span className="mc-caps">{(['json', 'tools', 'vision', 'streaming'] as const)
                  .map(c => `${m.supports[c] ? '✓' : '✗'} ${c}`).join('  ')}</span>
                <small>{m.best_for}</small>
              </button>))}
          </div>

          <div className="mc-grid">
            <section className="mc-card"><h3>2 · Parameters</h3>
              {slider('🌡 Temperature (creativity)', 'temperature', 0, 2, 0.05, n => n.toFixed(2))}
              {slider('🎲 Top-p (nucleus)', 'top_p', 0, 1, 0.05, n => n.toFixed(2))}
              {slider('📏 Max output tokens', 'max_tokens', 100, 8000, 100, n => `${n}`)}
              <label className="mc-field"><span>Response format</span>
                <select value={ws.response_format} onChange={ev => set({ response_format: ev.target.value })}>
                  <option value="text">Text</option><option value="json">JSON</option><option value="markdown">Markdown</option>
                </select></label>
              {toggle('Streaming response', 'streaming')}
            </section>

            <section className="mc-card"><h3>3 · Routing & reliability</h3>
              <label className="mc-field"><span>Routing strategy</span>
                <select value={ws.routing_strategy} onChange={ev => set({ routing_strategy: ev.target.value })}>
                  {!ws.routing_strategy && <option value="">Select routing…</option>}<option value="balanced">Balanced</option><option value="quality">Quality first</option>
                  <option value="cost">Cost first</option><option value="latency">Latency first</option>
                </select></label>
              {toggle('Fallback enabled', 'fallback_enabled')}
              <label className="mc-field"><span>Fallback model</span>
                <select value={ws.fallback_model} onChange={ev => set({ fallback_model: ev.target.value })}>
                  {!ws.fallback_model && <option value="">Select fallback…</option>}{MODELS.map(m => <option key={m.id} value={m.id}>{m.name} ({m.provider})</option>)}
                </select></label>
              <label className="mc-field"><span>Retries</span>
                <select value={ws.retries} onChange={ev => set({ retries: Number(ev.target.value) })}>
                  {[0, 1, 2, 3].map(n => <option key={n} value={n}>{n}</option>)}
                </select></label>
              {slider('⏱ Timeout', 'timeout_ms', 1000, 30000, 500, n => `${n.toLocaleString()} ms`)}
            </section>

            <section className="mc-card"><h3>4 · Volume, budget & guardrails</h3>
              {slider('📈 Requests / day', 'daily_requests', 10, 5000, 10, n => n.toLocaleString())}
              <label className="mc-field"><span>Avg input tokens</span>
                <input type="number" value={ws.avg_input_tokens} min={50} step={50}
                  onChange={ev => set({ avg_input_tokens: Number(ev.target.value) })} /></label>
              <label className="mc-field"><span>Monthly budget (₹)</span>
                <input type="number" value={ws.monthly_budget_inr} min={500} step={500}
                  onChange={ev => set({ monthly_budget_inr: Number(ev.target.value) })} /></label>
              <div className="mc-budgetbar"><i style={{ width: `${Math.min(100, e.budgetPct)}%` }}
                className={e.budgetPct > 100 ? 'over' : ''} /></div>
              {toggle('Prompt cache (saves cost)', 'cache_enabled')}
              {toggle('PII filter (customer data)', 'pii_filter')}
              {toggle('Moderation guardrail', 'moderation')}
            </section>
          </div>

          <section className="mc-card"><h3>5 · Test run & config</h3>
            <button className="mc-primary" onClick={runTest}>▶ Test run</button>{' '}
            <button onClick={() => { navigator.clipboard?.writeText(JSON.stringify(ws, null, 2)); mark('copied'); setMsg('Config JSON copied'); }}>Copy config JSON</button>
            {output && <pre className="mc-output">{output}</pre>}
            <pre className="mc-json">{JSON.stringify(ws, null, 2)}</pre>
          </section>
        </>}

        {view === 'compare' && <section className="mc-card"><h3>Model comparison at your volume</h3>
          <table className="mc-table"><thead><tr><th>Model</th><th>Provider</th><th>Quality</th>
            <th>Latency</th><th>₹/month</th><th>JSON</th><th>Tools</th><th></th></tr></thead>
            <tbody>{MODELS.map(m => { const x = estimate({ ...ws, model: m.id }); return (
              <tr key={m.id} className={ws.model === m.id ? 'on' : ''}><td><b>{m.name}</b></td><td>{m.provider}</td>
                <td>{m.quality}</td><td>{x.latency.toLocaleString()} ms</td><td>{inr(x.monthly)}</td>
                <td>{m.supports.json ? '✓' : '✗'}</td><td>{m.supports.tools ? '✓' : '✗'}</td>
                <td><button onClick={() => { set({ model: m.id }); setView('configure'); }}>Use</button></td></tr>); })}
            </tbody></table>
          <p className="mc-note">Same temperature, tokens and volume for every row — only the model changes. Prices simulated.</p>
        </section>}

        {!actual && view === 'tasks' && <section>
          <h3>🎓 Mini tasks (5 · {TASKS.reduce((a, t) => a + t.xp, 0)} XP)</h3>
          {tasks.map(t => { const st = statusOf(t); return (
            <div className="mc-task" key={t.id}>
              <div><b>{t.id}. {t.title}</b> <span className={`mc-status ${st}`}>{st}</span>
                <p>{t.brief}</p><small>{t.xp} XP · pass score {t.pass_score}</small></div>
              <div className="mc-taskbtns">
                <button disabled={st === 'locked'} onClick={() => { set(PRESETS[t.id], false); setView('configure'); setMsg(`Preset loaded for task ${t.id} — review, then grade`); }}>Load preset</button>
                <button className="mc-primary" disabled={st === 'locked'} onClick={() => gradeTask(t)}>Grade</button>
              </div>
            </div>); })}
          {grade && <div className={`mc-grade ${grade.passed ? 'pass' : 'fail'}`}>
            <b>{grade.passed ? `✅ Passed +${grade.xp_awarded} XP` : '❌ Not yet'} · score {grade.score}/100</b>
            {grade.note && <p>{grade.note}</p>}
            {(grade.criteria || []).map((c: any, i: number) => (
              <div key={i}>{c.met ? '✓' : '✗'} {c.label} — target {c.target}, got {String(c.achieved)}</div>))}
            {(grade.critical_failures || []).map((c: string, i: number) => <div key={`c${i}`}>⛔ {c}</div>)}
            {(grade.feedback || []).map((f: string, i: number) => <div key={`f${i}`}>💡 {f}</div>)}
          </div>}
        </section>}
      </div>

      <aside className="mc-rail">
        <h4>NAVIGATE</h4>
        <div className="mc-menu-label">Menu</div>
        <nav className="mc-menu" aria-label="Model Configuration sections">
          {([['configure','⚙️ Configure'],['compare','⚖️ Compare models'],['tasks','🎓 Mini tasks (5)']] as const).filter(([v]) => !actual || v !== 'tasks').map(([v,l]) => <button key={v} className={view===v?'active':''} aria-current={view===v?'page':undefined} onClick={() => { if (v === 'compare') mark('compare'); setView(v); }}>{l}</button>)}
        </nav>
        {!scenario && <label className="mc-field"><span>Mode</span>
          <select value={mode} onChange={ev => switchMode(ev.target.value as typeof mode)}>
            <option value="guided">Guided</option><option value="independent">Independent</option>
          </select></label>}
        <label className="mc-field"><span>Use case</span>
          <select value={ws.use_case} onChange={ev => set({ use_case: ev.target.value })}>
            {!ws.use_case && <option value="">Select use case…</option>}{USE_CASES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select></label>
        {!actual && !scenario && <label className="mc-field"><span>Reference task preset (standalone only)</span>
          <select defaultValue="" onChange={ev => { const id = Number(ev.target.value);
            if (id) { set(PRESETS[id], false); setView('configure'); } ev.target.value = ''; }}>
            <option value="">Load preset…</option>
            {TASKS.map(t => <option key={t.id} value={t.id}>{t.id}. {t.title}</option>)}
          </select></label>}
        <div className="mc-railstats">
          <div><span>Primary</span><b>{ws.model ? e.m.name : 'not picked'}</b></div>
          <div><span>Score</span><b>{actual || startedWork ? `${sc.score}/100` : '—'}</b></div>
          <div><span>Monthly</span><b>{actual || startedWork ? inr(e.monthly) : '—'}</b></div>
          <div><span>Budget used</span><b>{actual || startedWork ? `${e.budgetPct}%` : '—'}</b></div>
        </div>
        <p className="mc-note">Fictional providers & prices. In real projects, keys stay in env vars — never in code or chat.</p>
      </aside>
    </div>
  );
}
