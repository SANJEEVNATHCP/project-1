import { useEffect, useMemo, useRef, useState } from 'react';
import { api, post } from '../api';
import './workflowbuilder.css';
import { emitScenarioProgress, type ScenarioContext } from '../scenario-contract';

type NodeType = 'trigger' | 'agent' | 'tool' | 'condition' | 'output';
type WNode = { id: string; type: NodeType; label: string; x: number; y: number; config: string };
type WEdge = { id: string; from: string; to: string; label?: string };
type WS = { name: string; active: boolean; nodes: WNode[]; edges: WEdge[] };
type Task = { id: number; title: string; xp: number; brief: string; pass_score: number; status?: string };

const META: Record<NodeType, { icon: string; color: string; defLabel: string; defConfig: string }> = {
  trigger: { icon: '⚡', color: '#ff6d5a', defLabel: 'Webhook Trigger', defConfig: 'POST /webhook · receives form data' },
  agent: { icon: '🤖', color: '#7c5cff', defLabel: 'AI Agent', defConfig: 'Analyse input, score intent, no invented facts' },
  tool: { icon: '🛠', color: '#2f9e6e', defLabel: 'CRM Tool', defConfig: 'Create record, assign owner, retry on error' },
  condition: { icon: '🔀', color: '#e8a13a', defLabel: 'IF Condition', defConfig: 'score >= 70 → true branch, else false' },
  output: { icon: '📤', color: '#2b7de9', defLabel: 'Email Output', defConfig: 'Send approved template, opt-in checked' },
};
const STARTER: WS = { name: 'New Lead → CRM + WhatsApp Welcome', active: true,
  nodes: [
    { id: 'n1', type: 'trigger', label: 'Webhook — New Lead Form', x: 30, y: 170, config: 'POST /lead-form · name, phone, course, city' },
    { id: 'n2', type: 'agent', label: 'AI Agent — Qualify Lead', x: 270, y: 170, config: 'Score intent 0-100, detect course, summarise need. No invented facts.' },
    { id: 'n3', type: 'condition', label: 'IF score ≥ 70 (Hot)', x: 510, y: 170, config: 'score >= 70 → hot branch, else nurture branch' },
    { id: 'n4', type: 'tool', label: 'CRM — Create Hot Lead', x: 750, y: 60, config: 'Create lead, assign counsellor, SLA 30 min' },
    { id: 'n5', type: 'output', label: 'WhatsApp Welcome (opt-in)', x: 750, y: 290, config: 'Approved template only, opt-in checked, STOP honoured' }],
  edges: [{ id: 'e1', from: 'n1', to: 'n2' }, { id: 'e2', from: 'n2', to: 'n3' },
    { id: 'e3', from: 'n3', to: 'n4', label: 'true' }, { id: 'e4', from: 'n3', to: 'n5', label: 'false' }] };
const EMPTY: WS = { name: 'My automation workflow', active: false, nodes: [], edges: [] };
const LOCAL_TASKS: Task[] = [
  { id: 1, title: 'Lead capture workflow', xp: 50, brief: 'Trigger → agent/tool → output, 4+ connected nodes.', pass_score: 60 },
  { id: 2, title: 'Condition routing', xp: 70, brief: 'Condition node with 2 outgoing branches.', pass_score: 70 },
  { id: 3, title: 'AI content automation', xp: 80, brief: 'Trigger + AI agent + content tool + output.', pass_score: 70 },
  { id: 4, title: 'Error handling & alerts', xp: 90, brief: 'Retry/error config + alert output + condition, 6+ nodes.', pass_score: 75 },
  { id: 5, title: 'Capstone automation system', xp: 140, brief: '8+ nodes, all 5 types, connected, 85+, active.', pass_score: 85 }];
let seq = 100;
const nid = () => 'n' + (++seq) + Date.now().toString(36).slice(-3);

function localScore(ws: WS) {
  const types = ws.nodes.map(n => n.type);
  const reach = new Set(ws.nodes.filter(n => n.type === 'trigger').map(n => n.id));
  let grew = true;
  while (grew) { grew = false; ws.edges.forEach(e => { if (reach.has(e.from) && !reach.has(e.to)) { reach.add(e.to); grew = true; } }); }
  const parts = {
    trigger: types.includes('trigger') ? 15 : 0,
    connectivity: ws.nodes.length && reach.size === ws.nodes.length ? 25 : ws.edges.length ? Math.round(25 * reach.size / Math.max(1, ws.nodes.length)) : 0,
    agent_tool: types.includes('agent') && types.includes('tool') ? 20 : types.includes('agent') || types.includes('tool') ? 10 : 0,
    condition: types.includes('condition') ? 15 : 0,
    output: types.includes('output') ? 15 : 0,
    config: ws.nodes.length && ws.nodes.every(n => n.label.length >= 8 && n.config.length >= 15) ? 10 : ws.nodes.length ? 5 : 0 };
  const crit: string[] = [];
  if (!types.includes('trigger')) crit.push('No trigger node');
  if (!types.includes('output')) crit.push('No output node');
  if (ws.nodes.some(n => n.type === 'output' && !reach.has(n.id))) crit.push('Output disconnected from trigger');
  return { score: Object.values(parts).reduce((a, b) => a + b, 0), parts, crit, reach };
}

export default function WorkflowBuilder({ scenario }: { scenario?: ScenarioContext } = {}) {
  const actual = scenario?.mode === 'actual';
  const draftKey = scenario ? scenario.storageKey('draft') : null;
  const guideKey = scenario?.mode === 'guided' ? scenario.storageKey('guide') : null;
  const fresh: WS = actual ? { name: `${scenario!.business.name} workflow`, active: false, nodes: [], edges: [] } : { name: '', active: false, nodes: [], edges: [] };
  const [mode, setMode] = useState<'guided' | 'independent'>(actual ? 'independent' : 'guided');
  const [ws, setWs] = useState<WS>(() => { try { const d = JSON.parse(localStorage.getItem(draftKey || 'workflowbuilder-guided') || ''); if (!actual && d && JSON.stringify(d) === JSON.stringify(STARTER)) return fresh; return d || fresh; } catch { return fresh; } });
  const [view, setView] = useState<'canvas' | 'executions' | 'tasks'>('canvas');
  const [selected, setSelected] = useState<string | null>(null);
  const [connectFrom, setConnectFrom] = useState<string | null>(null);
  const [exec, setExec] = useState<any>(null);
  const [running, setRunning] = useState(false);
  const [tasks, setTasks] = useState<Task[]>(LOCAL_TASKS);
  const [grade, setGrade] = useState<any>(null);
  const [msg, setMsg] = useState('');
  // Auto-guide: actions the student has really performed this attempt
  // (starter graph is complete, so state alone would tick every step).
  const [touched, setTouched] = useState<Record<string, boolean>>(() => { try { return JSON.parse(localStorage.getItem(guideKey || '') || '{}'); } catch { return {}; } });
  const mark = (...ks: string[]) => setTouched(t => ks.every(k => t[k]) ? t : { ...t, ...Object.fromEntries(ks.map(k => [k, true])) });
  const drag = useRef<{ id: string; dx: number; dy: number } | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const sc = useMemo(() => localScore(ws), [ws]);
  const sel = ws.nodes.find(n => n.id === selected) || null;

  useEffect(() => { localStorage.setItem(draftKey || `workflowbuilder-${mode}`, JSON.stringify(ws)); }, [ws, mode, draftKey]);
  useEffect(() => { scenario?.report({ workspace: ws, score: !actual && ws.nodes.length === 0 ? null : sc.score }); }, [ws, sc.score, actual]);
  useEffect(() => { if (guideKey) localStorage.setItem(guideKey, JSON.stringify(touched)); }, [touched, guideKey]);
  // Auto-detect guide progress from real actions + valid state; no manual ticking.
  useEffect(() => { if (scenario?.mode !== 'guided') return;
    const has = (t: NodeType) => ws.nodes.some(n => n.type === t);
    const reachType = (t: NodeType) => ws.nodes.some(n => n.type === t && sc.reach.has(n.id));
    const branches = Math.max(0, ...ws.nodes.filter(n => n.type === 'condition')
      .map(n => ws.edges.filter(ed => ed.from === n.id).length));
    const raw = [(touched.add_trigger || touched.edit_trigger) && has('trigger'),
      touched.connected && reachType('agent') && reachType('tool'),
      (touched.add_condition || touched.edit_condition) && branches >= 2,
      (touched.add_output || touched.edit_output || touched.active) && reachType('output') && ws.active,
      !!touched.executed];
    const done = raw.map((d, i) => d && raw.slice(0, i).every(Boolean));
    emitScenarioProgress({ toolId: 'workflowbuilder', stepsDone: done.map(Boolean),
      detail: `${ws.nodes.length} nodes, ${ws.edges.length} connections · trigger ${has('trigger') ? 'present' : 'missing'} · agent ${reachType('agent') ? 'reachable' : 'not reachable'}, tool ${reachType('tool') ? 'reachable' : 'not reachable'} · condition branches ${branches} · output ${reachType('output') ? 'connected' : 'not connected'}, workflow ${ws.active ? 'active' : 'inactive'} · execution ${exec?.logs?.length ? exec.logs.length + ' log lines' : touched.executed ? 'done' : 'not run yet'}` });
  }, [ws, touched, exec, scenario?.mode]);
  useEffect(() => { if (actual) return; api('/simulators/workflowbuilder/tasks/').then(d => setTasks(d.tasks)).catch(() => {}); }, []);

  const switchMode = (m: 'guided' | 'independent') => { if (scenario) return; setMode(m); setGrade(null); setExec(null); setSelected(null);
    try { const d = JSON.parse(localStorage.getItem(`workflowbuilder-${m}`) || '');
      setWs(!d || JSON.stringify(d) === JSON.stringify(STARTER) ? { name: '', active: false, nodes: [], edges: [] } : d); }
    catch { setWs({ name: '', active: false, nodes: [], edges: [] }); } };
  const addNode = (type: NodeType) => { const id = nid();
    const node: WNode = { id, type, label: META[type].defLabel, config: '',
      x: 60 + (ws.nodes.length % 4) * 230, y: 60 + Math.floor(ws.nodes.length / 4) * 170 };
    mark('add_' + type); setWs({ ...ws, nodes: [...ws.nodes, node] }); setSelected(id); setMsg(`Added ${type} node — drag to place, click ○ port then target node to connect`); };
  const updateNode = (id: string, patch: Partial<WNode>) => {
    // Label/config edits count as configuring that node; drags (x/y) do not.
    if ('label' in patch || 'config' in patch) { const n = ws.nodes.find(x => x.id === id); if (n) mark('edit_' + n.type); }
    setWs({ ...ws, nodes: ws.nodes.map(n => n.id === id ? { ...n, ...patch } : n) }); };
  const deleteNode = (id: string) => { setWs({ ...ws, nodes: ws.nodes.filter(n => n.id !== id),
    edges: ws.edges.filter(e => e.from !== id && e.to !== id) }); setSelected(null); };
  const clickNode = (id: string) => {
    if (connectFrom && connectFrom !== id) {
      if (!ws.edges.some(e => e.from === connectFrom && e.to === id)) {
        mark('connected');
        setWs({ ...ws, edges: [...ws.edges, { id: 'e' + nid(), from: connectFrom, to: id }] }); }
      setMsg('Connected ✓'); setConnectFrom(null); setSelected(id); return;
    }
    setSelected(id);
  };
  const onPointerDown = (e: React.PointerEvent, n: WNode) => {
    const rect = canvasRef.current?.getBoundingClientRect(); if (!rect) return;
    drag.current = { id: n.id, dx: e.clientX - rect.left - n.x, dy: e.clientY - rect.top - n.y };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    updateNode(drag.current.id, { x: Math.max(0, e.clientX - rect.left - drag.current.dx),
      y: Math.max(0, e.clientY - rect.top - drag.current.dy) });
  };
  const execute = async () => {
    setRunning(true); setView('executions');
    try { const d = await post('/simulators/workflowbuilder/execute/', { workspace: ws }); setExec(d); if (d.logs?.length) mark('executed');
      setMsg(d.success ? `Execution ${d.execution_id} succeeded · ${d.total_duration_ms}ms` : 'Execution finished with critical failures'); }
    catch { // local mirror
      const order = ws.nodes.filter(n => sc.reach.has(n.id));
      setExec({ success: !sc.crit.length && order.length > 0, execution_id: 'exec-local', score: sc.score,
        critical_failures: sc.crit, total_duration_ms: order.length * 300,
        logs: order.map((n, i) => ({ step: i + 1, node: n.label, type: n.type, status: 'success',
          duration_ms: 300, message: 'Node executed (local simulation)' })) });
      if (order.length) mark('executed');
      setMsg('Ran local simulation (backend not wired yet)');
    } finally { setRunning(false); }
  };
  const gradeTask = async (t: Task) => {
    try { const d = await post('/simulators/workflowbuilder/tasks/grade/', { task_id: t.id, workspace: ws });
      setGrade(d); if (d.passed) api('/simulators/workflowbuilder/tasks/').then(x => setTasks(x.tasks)).catch(() => {}); }
    catch (e: any) { setGrade({ passed: false, score: sc.score, criteria: [], critical_failures: sc.crit,
      note: e?.message || 'Backend not wired — local score only' }); }
  };
  const nodeById = (id: string) => ws.nodes.find(n => n.id === id);

  return (
    <div className="wfb">
      <header className="wfb-top">
        <div className="wfb-brand"><span className="wfb-logo">⬡</span>
          <input className="wfb-name" value={ws.name} placeholder="Name your workflow" onChange={e => setWs({ ...ws, name: e.target.value })} />
          {scenario && <span className="wfb-sim">{scenario.business.name} · {scenario.business.city} · {scenario.business.category}</span>}<span className="wfb-sim">SIMULATED</span><span className="wfb-mod">Module 13 · Tool 23</span></div>
        <div className="wfb-top-actions">
          <label className="wfb-active"><input type="checkbox" checked={ws.active}
            onChange={e => { mark('active'); setWs({ ...ws, active: e.target.checked }); }} /> Active</label>
          <button className="wfb-execute" onClick={execute} disabled={running}>{running ? 'Executing…' : '▶ Execute workflow'}</button>
        </div>
      </header>
      <div className="wfb-layout">
        <main className="wfb-main">
          {view === 'canvas' && <>
            <div className="wfb-palette">
              <span>Add node:</span>
              {(Object.keys(META) as NodeType[]).map(t =>
                <button key={t} onClick={() => addNode(t)} style={{ borderColor: META[t].color }}>
                  {META[t].icon} {t}</button>)}
              {!actual && <span className="wfb-hint">Drag nodes · click ○ output port, then click target node to connect · click edge × to delete</span>}
            </div>
            <div className="wfb-canvas" ref={canvasRef} onPointerMove={onPointerMove}
              onPointerUp={() => { drag.current = null; }} onClick={() => setSelected(null)}>
              <svg className="wfb-edges">
                {ws.edges.map(e => { const a = nodeById(e.from), b = nodeById(e.to); if (!a || !b) return null;
                  const x1 = a.x + 190, y1 = a.y + 42, x2 = b.x, y2 = b.y + 42, mx = (x1 + x2) / 2;
                  return <g key={e.id}>
                    <path d={`M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`} className="wfb-edge" />
                    {e.label && <text x={mx} y={(y1 + y2) / 2 - 6} className="wfb-edge-label">{e.label}</text>}
                  </g>; })}
              </svg>
              {ws.edges.map(e => { const a = nodeById(e.from), b = nodeById(e.to); if (!a || !b) return null;
                return <button key={'x' + e.id} className="wfb-edge-x" title="Delete connection"
                  style={{ left: (a.x + 190 + b.x) / 2 - 9, top: (a.y + b.y) / 2 + 33 }}
                  onClick={ev => { ev.stopPropagation(); setWs({ ...ws, edges: ws.edges.filter(x => x.id !== e.id) }); }}>×</button>; })}
              {ws.nodes.map(n => (
                <div key={n.id} className={'wfb-node' + (selected === n.id ? ' sel' : '') + (connectFrom === n.id ? ' connecting' : '')}
                  style={{ left: n.x, top: n.y, borderTopColor: META[n.type].color }}
                  onPointerDown={e => onPointerDown(e, n)}
                  onClick={e => { e.stopPropagation(); clickNode(n.id); }}>
                  <div className="wfb-node-head"><span className="wfb-node-icon" style={{ background: META[n.type].color }}>{META[n.type].icon}</span>
                    <div><div className="wfb-node-label">{n.label}</div><div className="wfb-node-type">{n.type}</div></div></div>
                  <div className="wfb-node-config">{n.config}</div>
                  <button className="wfb-port" title="Connect from here"
                    onClick={e => { e.stopPropagation(); setConnectFrom(n.id); setMsg(`Connecting from “${n.label}” — now click the target node`); }}>○</button>
                </div>))}
              {ws.nodes.length === 0 && <div className="wfb-empty">{actual ? 'Empty canvas.' : 'Empty canvas — add a ⚡ trigger node first, then agent → condition → tool → output.'}</div>}
            </div>
            {sel && <div className="wfb-editor">
              <strong>{META[sel.type].icon} Edit {sel.type} node</strong>
              <input value={sel.label} onChange={e => updateNode(sel.id, { label: e.target.value })} placeholder="Node name" />
              <textarea rows={2} value={sel.config} onChange={e => updateNode(sel.id, { config: e.target.value })}
                placeholder="Config: what does this node do? (retry, opt-in, thresholds…)" />
              <button className="wfb-danger" onClick={() => deleteNode(sel.id)}>Delete node</button>
            </div>}
          </>}
          {view === 'executions' && <div className="wfb-panel">
            <h3>Execution logs</h3>
            {!exec && <p>No execution yet — press ▶ Execute workflow.</p>}
            {exec && <>
              <p className={exec.success ? 'wfb-ok' : 'wfb-bad'}>
                {exec.success ? '✅ Success' : '⚠️ Finished with issues'} · {exec.execution_id} · score {exec.score}/100 · {exec.total_duration_ms}ms</p>
              {(exec.critical_failures || []).map((c: string, i: number) => <p key={i} className="wfb-bad">⛔ {c}</p>)}
              <table className="wfb-table"><thead><tr><th>#</th><th>Node</th><th>Type</th><th>Status</th><th>Time</th><th>Log</th></tr></thead>
                <tbody>{(exec.logs || []).map((l: any) => <tr key={l.step}><td>{l.step}</td><td>{l.node}</td>
                  <td>{l.type}</td><td>✅ {l.status}</td><td>{l.duration_ms}ms</td><td>{l.message}</td></tr>)}</tbody></table>
            </>}
          </div>}
          {!actual && view === 'tasks' && <div className="wfb-panel">
            <h3>Student tasks — build on the canvas, then grade</h3>
            {tasks.map(t => <div key={t.id} className="wfb-task">
              <div><strong>{t.id}. {t.title}</strong> <span className="wfb-xp">{t.xp} XP</span>
                {t.status && <span className={'wfb-status ' + t.status}>{t.status}</span>}
                <p>{t.brief} Pass score {t.pass_score}+.</p></div>
              <button onClick={() => gradeTask(t)} disabled={t.status === 'locked'}>Grade my workflow</button>
            </div>)}
            {grade && <div className="wfb-grade">
              <p className={grade.passed ? 'wfb-ok' : 'wfb-bad'}>
                {grade.passed ? `✅ Passed! +${grade.xp_awarded} XP` : 'Not yet'} · score {grade.score}/100
                {grade.note ? ' · ' + grade.note : ''}</p>
              {(grade.criteria || []).map((c: any, i: number) =>
                <p key={i}>{c.met ? '✅' : '⬜'} {c.label} — target {String(c.target)}, achieved {String(c.achieved)}</p>)}
              {(grade.critical_failures || []).map((c: string, i: number) => <p key={'c' + i} className="wfb-bad">⛔ {c}</p>)}
              {(grade.feedback || []).map((f: string, i: number) => <p key={'f' + i}>💡 {f}</p>)}
            </div>}
          </div>}
          {msg && <p className="wfb-msg">{msg}</p>}
        </main>
        <aside className="wfb-rail">
          <h4>NAVIGATE</h4>
          <div className="wfb-menu-label">Menu</div>
          <nav className="wfb-menu" aria-label="Workflow Builder sections">
            {([['canvas','⬡ Workflow Canvas'],['executions','▶ Execution Logs'],['tasks','🎓 Student Tasks (5)']] as [string,string][]).filter(([v]) => !actual || v !== 'tasks').map(([v,l]) => <button key={v} className={view===v?'active':''} aria-current={view===v?'page':undefined} onClick={() => setView(v as any)}>{l}</button>)}
          </nav>
          {!scenario && <><label>Mode</label>
          <select value={mode} onChange={e => switchMode(e.target.value as any)}>
            <option value="guided">Guided (empty)</option>
            <option value="independent">Independent clean</option>
          </select></>}
          <div className="wfb-score"><span>Workflow score</span><strong>{actual || ws.nodes.length ? `${sc.score}/100` : '—'}</strong>
            <div className="wfb-meter"><div style={{ width: (actual || ws.nodes.length ? sc.score : 0) + '%' }} /></div>
            {!actual && ws.nodes.length > 0 && Object.entries(sc.parts).map(([k, v]) => <p key={k}>{k.replace('_', ' ')}: {v}</p>)}
            {!actual && !ws.nodes.length && <p>Empty canvas — no score yet.</p>}
          </div>
          <p>{ws.nodes.length} nodes · {ws.edges.length} connections · {sc.reach.size} reachable</p>
          {!actual && sc.crit.map((c, i) => <p key={i} className="wfb-bad">⛔ {c}</p>)}
          <button className="wfb-execute" onClick={execute} disabled={running}>▶ Execute</button>
          <p className="wfb-note">Simulated automation — no real API, email or WhatsApp is sent. Never hardcode secrets or customer data.</p>
        </aside>
      </div>
    </div>
  );
}
