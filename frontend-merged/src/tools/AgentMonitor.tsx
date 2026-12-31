import { useEffect, useMemo, useState } from 'react';
import { api, post } from '../api';
import './agentmonitor.css';
import { emitScenarioProgress, type ScenarioContext } from '../scenario-contract';

/* AgentMonitor — Module 14C, tool 27. LangSmith-style observability:
   runs, traces, latency, cost, errors, retries, alerts. SIMULATED. */
type Run = any; type Task = any;
const AGENTS = [
  { id: 'lead-qualifier', name: 'Lead Qualifier Agent', model: 'balanced-1' },
  { id: 'cart-recovery', name: 'Cart Recovery Agent', model: 'balanced-1' },
  { id: 'seo-writer', name: 'SEO Writer Agent', model: 'creative-xl' },
  { id: 'support-reply', name: 'Support Reply Agent', model: 'swift-1' },
  { id: 'analytics-reporter', name: 'Analytics Reporter Agent', model: 'balanced-1' },
];
function localRuns(business = 'Kavya Clothing'): Run[] {
  const runs: Run[] = [];
  for (let i = 0; i < 60; i++) {
    const a = AGENTS[i % 5], n = Math.floor(i / 5);
    let status = 'success', error = '', retries = 0;
    let latency = 900 + (i * 137) % 1800, tokens = 600 + (i * 211) % 1400;
    if (a.id === 'cart-recovery' && n % 2 === 0) { status = 'error'; error = 'webhook_timeout'; retries = 3; latency = 30000; }
    else if (a.id === 'cart-recovery' && n % 3 === 0) { status = 'retried_success'; retries = 2; latency = 8400; }
    if (a.id === 'analytics-reporter') { latency = 6500 + (i * 311) % 5200; if (n === 4) { status = 'timeout'; error = 'context_too_large'; } }
    if (a.id === 'seo-writer') tokens = 4200 + (i * 733) % 3800;
    if (a.id === 'support-reply' && n === 7) { status = 'error'; error = 'rate_limit_429'; retries = 1; }
    const cost = Math.round(tokens * (a.model === 'creative-xl' ? 0.00045 : 0.00012) * 83 * 100) / 100;
    runs.push({ id: `run_${1000 + i}`, agent_id: a.id, agent: a.name, model: a.model, status, error_type: error,
      latency_ms: latency, tokens, cost_inr: cost, retries, hour: `${String(9 + i % 10).padStart(2, '0')}:${String(i * 7 % 60).padStart(2, '0')}`,
      input: `${a.name} task #${n + 1} for ${business}`,
      output: status === 'error' || status === 'timeout' ? 'FAILED — see trace' : 'Completed marketing task output',
      spans: [
        { name: 'receive_trigger', ms: 120, status: 'ok' },
        { name: 'fetch_context', ms: Math.round(latency * .25), status: 'ok' },
        { name: 'llm_call', ms: Math.round(latency * .55), status: error === 'rate_limit_429' ? 'error' : 'ok' },
        { name: a.id === 'cart-recovery' ? 'tool_call:send_whatsapp' : 'tool_call:save_output', ms: Math.round(latency * .2), status: error === 'webhook_timeout' ? 'error' : 'ok' },
      ] });
  }
  return runs;
}
const LOCAL_TASKS: Task[] = [
  { id: 1, title: 'Find the failing agent', xp: 60, brief: 'Identify highest error-rate agent + main error type.' },
  { id: 2, title: 'Trace the root cause', xp: 80, brief: 'Open a failed trace: failing span + fix action.' },
  { id: 3, title: 'Fix the latency breach', xp: 80, brief: 'Slowest agent by p95 + best fix.' },
  { id: 4, title: 'Control the cost', xp: 90, brief: 'Most expensive agent + best cost action.' },
  { id: 5, title: 'Incident response capstone', xp: 140, brief: 'Alerts, retry policy, escalation, incident note. 85+.' },
];

export default function AgentMonitor({ scenario }: { scenario?: ScenarioContext } = {}) {
  const actual = scenario?.mode === 'actual';
  const draftKey = scenario ? scenario.storageKey('draft') : null;
  const [section, setSection] = useState('overview');
  const [runs, setRuns] = useState<Run[]>(() => localRuns(actual ? scenario!.business.name : undefined));
  const [tasks, setTasks] = useState<Task[]>(LOCAL_TASKS);
  const [passed, setPassed] = useState<number[]>(() => scenario ? [] : JSON.parse(localStorage.getItem('agentmonitor-passed') || '[]'));
  const [taskId, setTaskId] = useState(1);
  const [result, setResult] = useState<any>(null);
  const [msg, setMsg] = useState('');
  const [q, setQ] = useState(''); const [statusF, setStatusF] = useState('all'); const [agentF, setAgentF] = useState('all');
  const [selected, setSelected] = useState<Run | null>(null);
  const [guide, setGuide] = useState({ filtered: false, traceId: '', alertEdited: false, verifiedKey: '' });
  const [verifyMsg, setVerifyMsg] = useState('');
  const markGuide = (patch: Partial<typeof guide>) => setGuide(g => ({ ...g, ...patch }));
  const [ws, setWs] = useState<any>(() => {
    const fresh = { answers: {}, alerts: { error_rate_pct: 0, latency_p95_ms: 0, daily_cost_inr: 0, channel: '' },
          retry: { max_retries: 0, backoff: actual ? 'none' : '' }, incident_note: '' };
    try { const d = JSON.parse(localStorage.getItem(draftKey || 'agentmonitor-ws') || '');
      if (!actual && d && !Object.keys(d.answers || {}).length && d.alerts?.error_rate_pct === 5
        && d.alerts?.latency_p95_ms === 8000 && !d.incident_note) return fresh;
      return d || fresh; }
    catch { return fresh; }
  });
  useEffect(() => { localStorage.setItem(draftKey || 'agentmonitor-ws', JSON.stringify(ws)); }, [ws, draftKey]);
  useEffect(() => { scenario?.report({ workspace: ws, score: result?.score ?? null }); }, [ws, result]);
  useEffect(() => {
    if (!actual) api('/simulators/agentmonitor/scenario/').then((d: any) => { if (d.runs) setRuns(d.runs); }).catch(() => {});
    if (actual) return;
    api('/simulators/agentmonitor/tasks/').then((d: any) => {
      if (d.tasks) { setTasks(d.tasks); setPassed(d.tasks.filter((t: Task) => t.passed).map((t: Task) => t.id)); }
    }).catch(() => {});
  }, []);
  const agg = useMemo(() => AGENTS.map(a => {
    const rs = runs.filter(r => r.agent_id === a.id);
    const errs = rs.filter(r => ['error', 'timeout'].includes(r.status));
    const lat = rs.map(r => r.latency_ms).sort((x, y) => x - y);
    return { ...a, runs: rs.length, errors: errs.length, error_rate: rs.length ? Math.round(1000 * errs.length / rs.length) / 10 : 0,
      p95: lat[Math.min(lat.length - 1, Math.floor(lat.length * .95))] || 0,
      cost: Math.round(rs.reduce((s, r) => s + r.cost_inr, 0) * 100) / 100,
      tokens: rs.reduce((s, r) => s + r.tokens, 0), retries: rs.reduce((s, r) => s + r.retries, 0) };
  }), [runs]);
  const errors = runs.filter(r => ['error', 'timeout'].includes(r.status));
  const totalCost = Math.round(runs.reduce((s, r) => s + r.cost_inr, 0) * 100) / 100;
  const filtered = runs.filter(r => (statusF === 'all' || r.status === statusF) && (agentF === 'all' || r.agent_id === agentF)
    && (!q || `${r.id} ${r.agent} ${r.error_type}`.toLowerCase().includes(q.toLowerCase())));
  const setAns = (k: string, v: string) => setWs({ ...ws, answers: { ...ws.answers, [k]: v } });
  const agentOptions = AGENTS.map(a => <option key={a.id} value={a.id}>{a.name}</option>);
  const setAlert = (k: string, v: any) => { if (k !== 'channel') markGuide({ alertEdited: true });
    setWs((w: any) => ({ ...w, alerts: { ...w.alerts, [k]: v } })); };
  const setRetry = (k: string, v: any) =>
    setWs((w: any) => ({ ...w, retry: { ...w.retry, [k]: v } }));
  const setNote = (v: string) => setWs((w: any) => ({ ...w, incident_note: v }));

  /* Auto-guide (guided only): real actions/state, sequential prefix.
     Starter alerts/retry are pre-filled, so step 4 needs an actual edit
     this session and step 5 an explicit verification of current values. */
  const expectedSpan = selected
    ? (selected.spans?.find((x: any) => x.status === 'error')?.name
       || (selected.error_type === 'context_too_large' ? 'fetch_context' : ''))
    : '';
  const rootCauseDone = !!selected && guide.traceId === selected.id
    && ['error', 'timeout'].includes(selected.status) && !!expectedSpan
    && ws.answers.failing_span === expectedSpan
    && !!ws.answers.root_cause_action && ws.answers.root_cause_action !== 'ignore';
  const alertsValid = ws.alerts.error_rate_pct > 0 && ws.alerts.error_rate_pct <= 100
    && ws.alerts.latency_p95_ms > 0 && ws.alerts.daily_cost_inr > 0;
  const alertDone = guide.alertEdited && alertsValid;
  const triggered = agg.filter(a => a.error_rate > ws.alerts.error_rate_pct
    || a.p95 > ws.alerts.latency_p95_ms);
  const recoveryKey = JSON.stringify({ alerts: ws.alerts, retry: ws.retry,
    note: (ws.incident_note || '').trim() });
  const recoveryReady = alertDone && !!ws.alerts.channel
    && ws.retry.max_retries >= 1 && ws.retry.max_retries <= 5
    && ws.retry.backoff === 'exponential'
    && (ws.incident_note || '').trim().length >= 20 && triggered.length > 0;
  const recoveryDone = recoveryReady && guide.verifiedKey === recoveryKey;
  const guideRaw = [guide.filtered, !!selected && guide.traceId === selected.id,
    rootCauseDone, alertDone, recoveryDone];
  const stepsDone = guideRaw.map((_, i) => guideRaw.slice(0, i + 1).every(Boolean));
  const guideDetail = `${stepsDone.filter(Boolean).length}/5 · filter ${statusF} (${filtered.length} runs)`
    + ` · trace ${selected?.id || 'none opened'}`
    + ` · root cause ${rootCauseDone ? `${expectedSpan} → ${ws.answers.root_cause_action}` : 'open an error run, pick its failing span + fix'}`
    + ` · alerts ${alertDone ? `>${ws.alerts.error_rate_pct}% err, p95 >${ws.alerts.latency_p95_ms}ms, >₹${ws.alerts.daily_cost_inr}/day` : 'edit a threshold in Errors & Alerts'}`
    + ` · recovery ${recoveryDone ? 'verified for current rules' : 'channel + 1-5 exponential retries + incident note (20+ chars), then Verify recovery'}`;
  useEffect(() => {
    if (actual) return;
    emitScenarioProgress({ toolId: 'agentmonitor', stepsDone, detail: guideDetail });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actual, stepsDone.join(','), guideDetail]);
  const verifyRecovery = () => {
    if (!recoveryReady) {
      setVerifyMsg(!alertDone ? 'First edit an alert threshold so the rules are yours.'
        : !ws.alerts.channel ? 'Choose an escalation channel.'
        : !(ws.retry.max_retries >= 1 && ws.retry.max_retries <= 5) ? 'Set max retries between 1 and 5.'
        : ws.retry.backoff !== 'exponential' ? 'Use exponential backoff.'
        : (ws.incident_note || '').trim().length < 20 ? 'Write an incident note (20+ characters: cause + action + owner).'
        : 'No agent triggers these thresholds — lower a threshold so the failing agent would alert.');
      return;
    }
    markGuide({ verifiedKey: recoveryKey });
    setVerifyMsg(`Verified: alerts trigger for ${triggered.map(a => a.name).join(', ')}; `
      + `${ws.retry.max_retries} exponential retries, escalate via ${ws.alerts.channel}.`);
  };

  async function grade() {
    try {
      const d: any = await post('/simulators/agentmonitor/tasks/grade/', { task_id: taskId, workspace: ws, attempt_id: `${Date.now()}` });
      setResult(d);
      if (d.passed) { const p = [...new Set([...passed, taskId])]; setPassed(p); localStorage.setItem('agentmonitor-passed', JSON.stringify(p)); }
      setMsg(d.passed ? `Passed +${d.xp} XP` : `Score ${d.score} — fix checks below`);
    } catch (e: any) { setMsg(e.message || 'Grade failed — backend offline?'); }
  }

  const formFor = (id: number) => (
    <div className="am-form">
      {id === 1 && <>
        <label>Failing agent<select value={ws.answers.failing_agent || ''} onChange={e => setAns('failing_agent', e.target.value)}><option value="">Select…</option>{agentOptions}</select></label>
        <label>Main error type<select value={ws.answers.error_type || ''} onChange={e => setAns('error_type', e.target.value)}><option value="">Select…</option><option value="webhook_timeout">webhook_timeout</option><option value="rate_limit_429">rate_limit_429</option><option value="context_too_large">context_too_large</option></select></label></>}
      {id === 2 && <>
        <label>Failing span<select value={ws.answers.failing_span || ''} onChange={e => setAns('failing_span', e.target.value)}><option value="">Select…</option><option value="llm_call">llm_call</option><option value="tool_call:send_whatsapp">tool_call:send_whatsapp</option><option value="fetch_context">fetch_context</option></select></label>
        <label>Fix action<select value={ws.answers.root_cause_action || ''} onChange={e => setAns('root_cause_action', e.target.value)}><option value="">Select…</option><option value="fix_webhook_endpoint">Fix webhook endpoint + timeout handling</option><option value="bigger_model">Use bigger model</option><option value="ignore">Ignore, retries will fix</option></select></label></>}
      {id === 3 && <>
        <label>Slowest agent (p95)<select value={ws.answers.latency_agent || ''} onChange={e => setAns('latency_agent', e.target.value)}><option value="">Select…</option>{agentOptions}</select></label>
        <label>Latency fix<select value={ws.answers.latency_action || ''} onChange={e => setAns('latency_action', e.target.value)}><option value="">Select…</option><option value="reduce_context_cache">Reduce context + cache repeated data</option><option value="more_retries">Add more retries</option><option value="bigger_model">Bigger model</option></select></label></>}
      {id === 4 && <>
        <label>Most expensive agent<select value={ws.answers.cost_agent || ''} onChange={e => setAns('cost_agent', e.target.value)}><option value="">Select…</option>{agentOptions}</select></label>
        <label>Cost action<select value={ws.answers.cost_action || ''} onChange={e => setAns('cost_action', e.target.value)}><option value="">Select…</option><option value="smaller_model_draft">Smaller model for drafts, big model for final</option><option value="stop_agent">Stop the agent</option><option value="ignore">Ignore cost</option></select></label></>}
      {id === 5 && <>
        <label>Error alert %<input type="number" value={ws.alerts.error_rate_pct} onChange={e => setAlert('error_rate_pct', +e.target.value)} /></label>
        <label>p95 latency alert ms<input type="number" value={ws.alerts.latency_p95_ms} onChange={e => setAlert('latency_p95_ms', +e.target.value)} /></label>
        <label>Daily cost alert ₹<input type="number" value={ws.alerts.daily_cost_inr} onChange={e => setAlert('daily_cost_inr', +e.target.value)} /></label>
        <label>Escalation channel<select value={ws.alerts.channel} onChange={e => setAlert('channel', e.target.value)}><option value="">Select…</option><option value="whatsapp">WhatsApp</option><option value="email">Email</option><option value="slack">Slack</option></select></label>
        <label>Max retries<input type="number" value={ws.retry.max_retries} onChange={e => setRetry('max_retries', +e.target.value)} /></label>
        <label>Backoff<select value={ws.retry.backoff} onChange={e => setRetry('backoff', e.target.value)}>{!ws.retry.backoff&&<option value="">Select…</option>}<option value="exponential">Exponential</option><option value="fixed">Fixed</option><option value="none">None</option></select></label>
        <label className="am-wide">Incident note<textarea value={ws.incident_note} onChange={e => setNote(e.target.value)} placeholder="Cause + action + owner…" /></label></>}
    </div>
  );

  return (
    <div className="am-root">
      <header className="am-head">
        <div><h2>◈ AgentMonitor</h2><p>Module 14C · Tool 27 · AI Agent Monitoring & Execution Logs · {scenario ? `${scenario.business.name} · ${scenario.business.city} · ${scenario.business.category}` : 'Kavya Clothing'}</p></div>
        <span className="am-badge">SIMULATED</span>
      </header>
      <div className="am-layout">
        <main className="am-main">
          {section === 'overview' && <>
            <div className="am-kpis">
              <div><b>{runs.length}</b><span>Total runs</span></div>
              <div className="bad"><b>{errors.length} ({Math.round(1000 * errors.length / runs.length) / 10}%)</b><span>Errors</span></div>
              <div><b>₹{totalCost}</b><span>Total cost</span></div>
              <div><b>{runs.reduce((s, r) => s + r.retries, 0)}</b><span>Retries</span></div>
            </div>
            <p className="am-note">Reference run data to analyse (simulated). Your answers, alert thresholds and recovery plan start empty.</p><h3>Agents — error rate / p95 latency / cost</h3>
            <table className="am-table"><thead><tr><th>Agent</th><th>Model</th><th>Runs</th><th>Error %</th><th>p95</th><th>Tokens</th><th>Cost ₹</th><th>Retries</th></tr></thead>
              <tbody>{agg.map(a => <tr key={a.id} className={a.error_rate > 20 ? 'am-rowbad' : ''}><td>{a.name}</td><td className="am-mono">{a.model}</td><td>{a.runs}</td><td>{a.error_rate}%</td><td>{a.p95}ms</td><td>{a.tokens.toLocaleString()}</td><td>{a.cost}</td><td>{a.retries}</td></tr>)}</tbody></table>
            {agg.map(a => <div key={a.id} className="am-bar"><span>{a.name}</span><div><i style={{ width: `${Math.min(100, a.error_rate * 2)}%` }} /></div><b>{a.error_rate}% err</b></div>)}
          </>}
          {(section === 'runs' || section === 'traces') && <>
            <div className="am-filters">
              <input placeholder="Search run / agent / error…" value={q} onChange={e => setQ(e.target.value)} />
              <select value={agentF} onChange={e => setAgentF(e.target.value)}><option value="all">All agents</option>{agentOptions}</select>
              <select value={statusF} onChange={e => { setStatusF(e.target.value); if (e.target.value !== 'all') markGuide({ filtered: true }); }}><option value="all">All status</option><option>success</option><option>error</option><option>timeout</option><option>retried_success</option></select>
              <span>{filtered.length} runs</span>
            </div>
            <table className="am-table"><thead><tr><th>Run</th><th>Time</th><th>Agent</th><th>Status</th><th>Latency</th><th>Tokens</th><th>Cost ₹</th><th>Retries</th><th>Error</th></tr></thead>
              <tbody>{filtered.slice(0, 30).map(r => <tr key={r.id} onClick={() => { setSelected(r); setSection('traces'); markGuide({ traceId: r.id }); }} className="am-click">
                <td className="am-mono">{r.id}</td><td>{r.hour}</td><td>{r.agent}</td>
                <td><span className={`am-pill ${r.status}`}>{r.status}</span></td><td>{r.latency_ms}ms</td><td>{r.tokens}</td><td>{r.cost_inr}</td><td>{r.retries}</td><td className="am-mono">{r.error_type || '—'}</td></tr>)}</tbody></table>
            {selected && <div className="am-trace"><h3>Trace {selected.id} — {selected.agent}</h3>
              <p className="am-mono">input: {selected.input}<br />output: {selected.output}</p>
              {selected.spans.map((s: any, i: number) => <div key={i} className="am-span"><span>{s.name}</span>
                <div><i className={s.status} style={{ width: `${Math.max(4, Math.min(100, s.ms / Math.max(1, selected.latency_ms) * 100))}%` }} /></div><b>{s.ms}ms {s.status}</b></div>)}
              {['error', 'timeout'].includes(selected.status) && <div className="am-form">
                <label>Failing span (root cause)<select value={ws.answers.failing_span || ''} onChange={e => setAns('failing_span', e.target.value)}><option value="">Select…</option>{selected.spans.map((s: any) => <option key={s.name} value={s.name}>{s.name}</option>)}</select></label>
                <label>Fix action<select value={ws.answers.root_cause_action || ''} onChange={e => setAns('root_cause_action', e.target.value)}><option value="">Select…</option><option value="fix_webhook_endpoint">Fix webhook endpoint + timeout handling</option><option value="bigger_model">Use bigger model</option><option value="ignore">Ignore, retries will fix</option></select></label>
              </div>}
            </div>}
          </>}
          {section === 'alerts' && <>
            <h3>Errors by type</h3>
            {[...new Set(errors.map(r => r.error_type))].map(t => <div key={t} className="am-bar"><span className="am-mono">{t}</span>
              <div><i style={{ width: `${errors.filter(r => r.error_type === t).length / errors.length * 100}%` }} /></div>
              <b>{errors.filter(r => r.error_type === t).length}</b></div>)}
            <h3>{actual ? 'Alert rules' : 'Alert rules (used in Task 5)'}</h3>
            <div className="am-form">
              <label>Error rate &gt; %<input type="number" value={ws.alerts.error_rate_pct} onChange={e => setAlert('error_rate_pct', +e.target.value)} /></label>
              <label>p95 latency &gt; ms<input type="number" value={ws.alerts.latency_p95_ms} onChange={e => setAlert('latency_p95_ms', +e.target.value)} /></label>
              <label>Daily cost &gt; ₹<input type="number" value={ws.alerts.daily_cost_inr} onChange={e => setAlert('daily_cost_inr', +e.target.value)} /></label>
            </div>
            <h3>Triggered now</h3>
            {!actual && !alertsValid && <p className="am-note">Set your three thresholds above first — triggered agents appear after that.</p>}
            {(actual || alertsValid) && agg.filter(a => a.error_rate > ws.alerts.error_rate_pct || a.p95 > ws.alerts.latency_p95_ms)
              .map(a => <p key={a.id} className="am-alert">⚠ {a.name}: {a.error_rate}% errors, p95 {a.p95}ms</p>)}
            {(actual || alertsValid) && totalCost > ws.alerts.daily_cost_inr && <p className="am-alert">⚠ Cost ₹{totalCost} exceeds ₹{ws.alerts.daily_cost_inr}/day</p>}
            <h3>Recovery plan — verify</h3>
            <div className="am-form">
              <label>Escalation channel<select value={ws.alerts.channel} onChange={e => setAlert('channel', e.target.value)}><option value="">Select…</option><option value="whatsapp">WhatsApp</option><option value="email">Email</option><option value="slack">Slack</option></select></label>
              <label>Max retries<input type="number" value={ws.retry.max_retries} onChange={e => setRetry('max_retries', +e.target.value)} /></label>
              <label>Backoff<select value={ws.retry.backoff} onChange={e => setRetry('backoff', e.target.value)}>{!ws.retry.backoff&&<option value="">Select…</option>}<option value="exponential">Exponential</option><option value="fixed">Fixed</option><option value="none">None</option></select></label>
              <label className="am-wide">Incident note<textarea value={ws.incident_note} onChange={e => setNote(e.target.value)} placeholder="Cause + action + owner…" /></label>
            </div>
            <button className="am-primary" onClick={verifyRecovery}>Verify recovery</button>
            {verifyMsg && <p className="am-msg">{verifyMsg}</p>}
          </>}
          {section === 'tasks' && (actual ? <>
            <h3>Incident response</h3>
            {[1, 2, 3, 4, 5].map(id => <div key={id}>{formFor(id)}</div>)}
          </> : <>
            <h3>Mini tasks — {passed.length}/5 passed</h3>
            <div className="am-tasks">{tasks.map(t => {
              const locked = t.id > 1 && !passed.includes(t.id - 1);
              return <button key={t.id} disabled={locked} className={taskId === t.id ? 'on' : ''} onClick={() => { setTaskId(t.id); setResult(null); }}>
                {passed.includes(t.id) ? '✓' : locked ? '🔒' : t.id}. {t.title} · {t.xp} XP</button>;
            })}</div>
            <p>{tasks.find(t => t.id === taskId)?.brief}</p>
            {formFor(taskId)}
            <button className="am-primary" onClick={grade}>Grade task {taskId}</button>
            {msg && <p className="am-msg">{msg}</p>}
            {result?.checks && <ul className="am-checks">{result.checks.map((c: any, i: number) =>
              <li key={i} className={c.passed ? 'ok' : 'no'}>{c.passed ? '✓' : '✗'} {c.label} — target {c.target}, got {String(c.achieved || '—')}</li>)}</ul>}
          </>)}
        </main>
        <aside className="am-rail">
          <h4>WORKSPACE</h4>
          <div className="am-menu-label">Menu</div>
          <nav className="am-menu" aria-label="Agent Monitor sections">
            {([['overview','Overview'],['runs','Runs / Logs'],['traces','Traces'],['alerts','Errors & Alerts'],['tasks', actual ? 'Incident Response' : 'Tasks (5)']] as [string,string][]).map(([v,l]) => <button key={v} className={section===v?'active':''} aria-current={section===v?'page':undefined} onClick={() => setSection(v)}>{l}</button>)}
          </nav>
          <div className="am-stats">
            <p>Runs <b>{runs.length}</b></p><p>Errors <b>{errors.length}</b></p>
            <p>Cost <b>₹{totalCost}</b></p>{!actual && <p>Tasks <b>{passed.length}/5</b></p>}
          </div>
          {!actual && <p className="am-note">Trace first, guess never. Check error rate, p95 latency and cost per agent before changing prompts.</p>}
        </aside>
      </div>
    </div>
  );
}
