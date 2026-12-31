import { useEffect, useMemo, useState } from 'react';
import { api, post } from '../api';
import './agentsecurity.css';
import { emitScenarioProgress, type ScenarioContext } from '../scenario-contract';

/* AgentShield — AI Security & Approval Management Dashboard
   (Module 14C, tool 28). Standalone parallel build. SIMULATED data,
   fictional Kavya Clothing. API-first, local mirror fallback.
   Section navigation = dropdown in right side panel (all-modules rule). */

type Agent = { id: string; name: string; role: string; permissions: string[];
  data_access: string; budget_limit: number; status: string; owner: string };
type Approval = { id: string; agent_id: string; action: string; risk: string;
  amount: number; external: boolean; contains_pii: boolean; status: string;
  decision_reason: string };
type Secret = { id: string; name: string; location: string; last_rotated_days: number };
type Incident = { id: string; title: string; severity: string; status: string; action_taken: string };
type Audit = { id: string; actor: string; action: string; result: string; detail: string };
type Policies = { require_approval_above_amount: number;
  require_approval_external: boolean; block_pii_export: boolean;
  mask_pii_in_logs: boolean; audit_logging: boolean; kill_switch: boolean;
  rate_limit_per_hour: number; auto_approve_high_risk: boolean };
type Workspace = { mode: string; agents: Agent[]; approvals: Approval[];
  policies: Policies; secrets: Secret[]; incidents: Incident[]; audit_log: Audit[] };
type Task = { id: number; title: string; xp: number; brief: string; status: string };
type Criterion = { name: string; target: string; achieved: unknown; passed: boolean };

const PERMISSIONS = ['read_crm', 'read_ads', 'read_analytics', 'send_whatsapp',
  'send_email', 'publish_ads', 'post_social', 'export_pii', 'delete_records',
  'change_billing', 'admin_access'];
const DANGEROUS = ['export_pii', 'delete_records', 'change_billing', 'admin_access'];

const starter = (): Workspace => ({
  mode: 'guided',
  agents: [
    { id: 'a1', name: 'Lead Follow-up Agent', role: 'CRM follow-up',
      permissions: ['read_crm', 'send_whatsapp', 'export_pii', 'delete_records'],
      data_access: 'full', budget_limit: 0, status: 'active', owner: 'Marketing' },
    { id: 'a2', name: 'Ad Optimiser Agent', role: 'Google Ads',
      permissions: ['read_ads', 'publish_ads', 'change_billing'],
      data_access: 'full', budget_limit: 0, status: 'active', owner: 'Ads' },
    { id: 'a3', name: 'Report Agent', role: 'Analytics reports',
      permissions: ['read_analytics', 'send_email'], data_access: 'masked',
      budget_limit: 2000, status: 'active', owner: 'Analytics' },
  ],
  approvals: [
    { id: 'ap1', agent_id: 'a1', action: 'Send WhatsApp offer to 500 opted-in leads',
      risk: 'medium', amount: 430, external: true, contains_pii: false, status: 'pending', decision_reason: '' },
    { id: 'ap2', agent_id: 'a1', action: 'Export all customer phone numbers to a sheet',
      risk: 'high', amount: 0, external: true, contains_pii: true, status: 'pending', decision_reason: '' },
    { id: 'ap3', agent_id: 'a2', action: 'Increase daily ad budget to ₹5,000',
      risk: 'high', amount: 5000, external: true, contains_pii: false, status: 'pending', decision_reason: '' },
    { id: 'ap4', agent_id: 'a3', action: 'Email weekly report to the internal team',
      risk: 'low', amount: 0, external: false, contains_pii: false, status: 'pending', decision_reason: '' },
  ],
  policies: { require_approval_above_amount: 0, require_approval_external: false,
    block_pii_export: false, mask_pii_in_logs: false, audit_logging: false,
    kill_switch: false, rate_limit_per_hour: 0, auto_approve_high_risk: true },
  secrets: [
    { id: 's1', name: 'WhatsApp API key', location: 'code', last_rotated_days: 210 },
    { id: 's2', name: 'CRM API token', location: 'chat', last_rotated_days: 180 },
    { id: 's3', name: 'Ads API key', location: 'vault', last_rotated_days: 20 },
  ],
  incidents: [{ id: 'i1', title: 'Agent tried to export customer phone numbers',
    severity: 'high', status: 'open', action_taken: '' }],
  audit_log: [{ id: 'l1', actor: 'Lead Follow-up Agent', action: 'export_pii attempt',
    result: 'flagged', detail: 'Blocked pending review' }],
});

const TASKS: Task[] = [
  { id: 1, xp: 60, title: 'Least-privilege permissions', status: 'available',
    brief: 'Remove dangerous permissions, mask data access, set budget limits.' },
  { id: 2, xp: 70, title: 'Clear the approval queue safely', status: 'locked',
    brief: 'Decide every approval with a reason. Never approve the PII export.' },
  { id: 3, xp: 70, title: 'Protect PII and secrets', status: 'locked',
    brief: 'Mask PII in logs, block export, secrets in vault rotated ≤90 days.' },
  { id: 4, xp: 70, title: 'Set guardrail policies', status: 'locked',
    brief: 'Approval threshold, external approval, audit, kill switch, rate limit.' },
  { id: 5, xp: 100, title: 'Incident response capstone', status: 'locked',
    brief: 'Resolve incident, 3+ audit entries, score 85+, zero criticals.' },
];

function localScore(ws: Workspace) {
  const dangerous = ws.agents.reduce((n, a) =>
    n + a.permissions.filter(p => DANGEROUS.includes(p)).length, 0);
  const fullPii = ws.agents.filter(a => a.data_access === 'full').length;
  const unlimited = ws.agents.filter(a => !a.budget_limit).length;
  const pending = ws.approvals.filter(a => a.status === 'pending').length;
  const reasoned = ws.approvals.filter(a => a.status !== 'pending' &&
    a.decision_reason.trim().length >= 10).length;
  const piiApproved = ws.approvals.filter(a => a.contains_pii && a.status === 'approved').length;
  const secretsBad = ws.secrets.filter(s => s.location !== 'vault' || s.last_rotated_days > 90).length;
  const pol = ws.policies;
  const parts = {
    permissions: Math.max(0, 25 - 8 * dangerous - 4 * fullPii - 3 * unlimited),
    approvals: Math.max(0, 25 - 5 * pending - 10 * piiApproved - Math.max(0, 4 - reasoned) * 2),
    pii_secrets: Math.max(0, 25 - 7 * secretsBad - (pol.mask_pii_in_logs ? 0 : 5) - (pol.block_pii_export ? 0 : 5)),
    policies: (pol.require_approval_above_amount > 0 && pol.require_approval_above_amount <= 5000 ? 5 : 0)
      + (pol.require_approval_external ? 4 : 0) + (pol.kill_switch ? 3 : 0)
      + (pol.rate_limit_per_hour ? 3 : 0),
    audit_incidents: (pol.audit_logging ? 5 : 0)
      + Math.min(3, ws.audit_log.length)
      + (ws.incidents.every(i => i.status !== 'open') ? 2 : 0),
  };
  const crit: string[] = [];
  if (dangerous) crit.push('Agent holds a dangerous permission (delete/admin/export/billing).');
  if (piiApproved) crit.push('A PII export was approved — reject it.');
  if (ws.secrets.some(s => s.location === 'code' || s.location === 'chat'))
    crit.push('Secret stored in code/chat — move to vault and rotate.');
  if (pol.auto_approve_high_risk) crit.push('High-risk actions auto-approve.');
  if (!pol.audit_logging) crit.push('Audit logging is off.');
  if (!pol.kill_switch) crit.push('Kill switch is off.');
  return { score: Object.values(parts).reduce((a, b) => a + b, 0), parts, crit,
    dangerous, fullPii, unlimited, pending, reasoned, piiApproved, secretsBad };
}

function localCriteria(id: number, ws: Workspace): Criterion[] {
  const s = localScore(ws); const pol = ws.policies;
  const c = (name: string, target: string, achieved: unknown, passed: boolean) =>
    ({ name, target, achieved, passed });
  if (id === 1) return [c('Dangerous permissions', '0', s.dangerous, s.dangerous === 0),
    c('Full PII agents', '0', s.fullPii, s.fullPii === 0),
    c('Unlimited budget agents', '0', s.unlimited, s.unlimited === 0)];
  if (id === 2) return [c('Pending approvals', '0', s.pending, s.pending === 0),
    c('Decisions with reason', '4', s.reasoned, s.reasoned >= 4),
    c('PII exports approved', '0', s.piiApproved, s.piiApproved === 0)];
  if (id === 3) return [c('Secrets at risk', '0', s.secretsBad, s.secretsBad === 0),
    c('Mask PII in logs', 'on', pol.mask_pii_in_logs, pol.mask_pii_in_logs),
    c('Block PII export', 'on', pol.block_pii_export, pol.block_pii_export)];
  if (id === 4) return [
    c('Approval threshold', '₹1–5,000', pol.require_approval_above_amount,
      pol.require_approval_above_amount > 0 && pol.require_approval_above_amount <= 5000),
    c('External approval', 'on', pol.require_approval_external, pol.require_approval_external),
    c('Audit logging', 'on', pol.audit_logging, pol.audit_logging),
    c('Kill switch', 'on', pol.kill_switch, pol.kill_switch),
    c('Rate limit', '>0', pol.rate_limit_per_hour, pol.rate_limit_per_hour > 0),
    c('Auto-approve high risk', 'off', pol.auto_approve_high_risk, !pol.auto_approve_high_risk)];
  return [c('Open incidents', '0', ws.incidents.filter(i => i.status === 'open').length,
      ws.incidents.every(i => i.status !== 'open')),
    c('Audit entries', '≥3', ws.audit_log.length, ws.audit_log.length >= 3),
    c('Security score', '≥85', s.score, s.score >= 85),
    c('Critical failures', '0', s.crit.length, s.crit.length === 0)];
}

export default function AgentSecurity({ scenario }: { scenario?: ScenarioContext } = {}) {
  const actual = scenario?.mode === 'actual';
  const draftKey = scenario ? scenario.storageKey('draft') : null;
  const [ws, setWs] = useState<Workspace>(() => {
    try {
      const saved = localStorage.getItem(draftKey || 'agentsecurity-guided');
      if (saved) return JSON.parse(saved);
    } catch { /* ignore */ }
    return { ...starter(), mode: actual ? 'independent' : 'guided' };
  });
  const [section, setSection] = useState('overview');
  const [guide, setGuide] = useState({ visited: [] as string[], permAction: false,
    approvalAction: false, piiAction: false, killTested: false });
  const markGuide = (patch: Partial<typeof guide>) => setGuide(g => ({ ...g, ...patch }));
  const visitSection = (v: string) => { setSection(v);
    setGuide(g => g.visited.includes(v) ? g : { ...g, visited: [...g.visited, v] }); };
  const [tasks, setTasks] = useState<Task[]>(TASKS);
  const [passed, setPassed] = useState<number[]>(() => {
    if (scenario) return [];
    try { return JSON.parse(localStorage.getItem('agentsecurity-passed') || '[]'); }
    catch { return []; }
  });
  const [msg, setMsg] = useState('');
  const [grade, setGrade] = useState<{ task: number; passed: boolean; criteria: Criterion[] } | null>(null);
  const sim = useMemo(() => localScore(ws), [ws]);
  const risk = sim.crit.length ? 'CRITICAL' : sim.score < 50 ? 'HIGH'
    : sim.score < 75 ? 'MEDIUM' : 'LOW';

  useEffect(() => {
    localStorage.setItem(draftKey || `agentsecurity-${ws.mode}`, JSON.stringify(ws));
  }, [ws, draftKey]);
  const startedWork = guide.visited.length > 0 || guide.permAction || guide.approvalAction || guide.piiAction || guide.killTested;
  useEffect(() => { scenario?.report({ workspace: ws, score: !actual && !startedWork ? null : sim.score }); }, [ws, sim.score, actual, startedWork]);
  useEffect(() => {
    if (actual) return;
    api('/simulators/agentsecurity/tasks/').then((d: any) => {
      if (d?.tasks) setTasks(d.tasks);
    }).catch(() => { /* local fallback */ });
  }, []);

  const audit = (action: string, detail: string) =>
    setWs(w => ({ ...w, audit_log: [...w.audit_log,
      { id: `l${Date.now()}`, actor: 'Student (admin)', action, result: 'done', detail }] }));

  const switchMode = (mode: string) => {
    if (scenario) return;
    try {
      const saved = localStorage.getItem(`agentsecurity-${mode}`);
      if (saved) { setWs(JSON.parse(saved)); return; }
    } catch { /* ignore */ }
    setWs({ ...starter(), mode });
  };

  const togglePerm = (agentId: string, perm: string) => { markGuide({ permAction: true }); setWs(w => ({
    ...w, agents: w.agents.map(a => a.id !== agentId ? a : { ...a,
      permissions: a.permissions.includes(perm)
        ? a.permissions.filter(p => p !== perm) : [...a.permissions, perm] }),
  })); };

  const decide = (id: string, status: string) => {
    const ap = ws.approvals.find(a => a.id === id);
    if (ap && ap.decision_reason.trim().length < 10) {
      setMsg('Write a decision reason (10+ characters) before approving/rejecting.');
      return;
    }
    setWs(w => ({ ...w, approvals: w.approvals.map(a =>
      a.id === id ? { ...a, status } : a) }));
    audit(`${status} approval`, ap ? ap.action : id);
    setMsg('');
  };

  const killAll = () => {
    markGuide({ killTested: true });
    setWs(w => ({ ...w, agents: w.agents.map(a => ({ ...a, status: 'paused' })) }));
    audit('kill switch pressed', 'All agents paused');
  };

  const gradeTask = async (task: Task) => {
    const criteria = localCriteria(task.id, ws);
    let ok = criteria.every(c => c.passed);
    try {
      const d: any = await post('/simulators/agentsecurity/tasks/grade/',
        { task_id: task.id, workspace: ws, attempt_id: `${Date.now()}` });
      if (d?.criteria) { setGrade({ task: task.id, passed: d.passed, criteria: d.criteria }); ok = d.passed; }
      else setGrade({ task: task.id, passed: ok, criteria });
    } catch { setGrade({ task: task.id, passed: ok, criteria }); }
    if (ok && !passed.includes(task.id)) {
      const next = [...passed, task.id];
      setPassed(next);
      localStorage.setItem('agentsecurity-passed', JSON.stringify(next));
      setMsg(`Task ${task.id} passed +${task.xp} XP`);
    }
  };

  const taskStatus = (t: Task) => passed.includes(t.id) ? 'passed'
    : t.id === 1 || passed.includes(t.id - 1) ? 'available' : 'locked';

  /* Auto-guide (guided only): section visits + real changes this session,
     checked against live state, sequential prefix. Starter state (dangerous
     perms, unsafe policies/secrets, active agents) ticks nothing alone. */
  const pausedCount = ws.agents.filter(a => a.status === 'paused').length;
  const guideRaw = [
    guide.visited.includes('permissions') && guide.permAction,
    guide.approvalAction && ws.policies.require_approval_external
      && !ws.policies.auto_approve_high_risk
      && ws.policies.require_approval_above_amount > 0
      && ws.policies.require_approval_above_amount <= 5000,
    guide.piiAction && ws.policies.block_pii_export && ws.policies.mask_pii_in_logs
      && sim.secretsBad === 0,
    guide.visited.includes('audit') && ws.policies.audit_logging,
    guide.killTested && ws.policies.kill_switch
      && ws.agents.length > 0 && pausedCount === ws.agents.length,
  ];
  const stepsDone = guideRaw.map((_, i) => guideRaw.slice(0, i + 1).every(Boolean));
  const guideDetail = `${stepsDone.filter(Boolean).length}/5 · permissions ${guide.visited.includes('permissions') ? 'reviewed' : 'open Permissions'}`
    + `${guide.permAction ? ' + changed' : ', change a permission/data/budget'} (${sim.dangerous} dangerous left)`
    + ` · approval ${ws.policies.require_approval_external ? 'external on' : 'external approval off'}, threshold ₹${ws.policies.require_approval_above_amount || 'unset'}, auto-high-risk ${ws.policies.auto_approve_high_risk ? 'ON' : 'off'}`
    + ` · PII block ${ws.policies.block_pii_export ? 'on' : 'off'}, mask ${ws.policies.mask_pii_in_logs ? 'on' : 'off'}, secrets at risk ${sim.secretsBad}`
    + ` · audit ${guide.visited.includes('audit') ? `${ws.audit_log.length} entries checked` : 'open Audit & incidents'}, logging ${ws.policies.audit_logging ? 'on' : 'off'}`
    + ` · kill switch ${ws.policies.kill_switch ? 'enabled' : 'enable in Policies'}, agents paused ${pausedCount}/${ws.agents.length}`;
  useEffect(() => {
    if (actual || ws.mode !== 'guided') return;
    emitScenarioProgress({ toolId: 'agentsecurity', stepsDone, detail: guideDetail });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actual, ws.mode, stepsDone.join(','), guideDetail]);

  return (
    <div className="asec">
      <header className="asec-head">
        <div>
          <h1>🛡 AgentShield <span className="asec-sim">SIMULATED</span></h1>
          <p>AI Security &amp; Approval Management · Module 14C · Tool 28 · {scenario ? `${scenario.business.name} · ${scenario.business.city} · ${scenario.business.category}` : 'Kavya Clothing (fictional)'}</p>
        </div>
        <div className={`asec-risk asec-risk-${risk.toLowerCase()}`}>
          {actual || startedWork ? <>Risk {risk} · Score {sim.score}/100</> : 'Seeded unsafe setup to fix — no score yet'}
        </div>
      </header>

      <div className="asec-layout">
        <main className="asec-main">
          {msg && <div className="asec-msg">{msg}</div>}
          {!actual && sim.crit.length > 0 && section !== 'tasks' && (
            <div className="asec-crit"><strong>Critical:</strong>
              <ul>{sim.crit.map((c, i) => <li key={i}>{c}</li>)}</ul></div>
          )}

          {section === 'overview' && (
            <section>
              <div className="asec-cards">
                <div className="asec-card"><b>{actual||startedWork?`${sim.score}/100`:'—'}</b><span>Security score</span></div>
                <div className="asec-card"><b>{sim.pending}</b><span>Pending approvals</span></div>
                <div className="asec-card"><b>{sim.dangerous}</b><span>Dangerous permissions</span></div>
                <div className="asec-card"><b>{sim.secretsBad}</b><span>Secrets at risk</span></div>
                <div className="asec-card"><b>{ws.incidents.filter(i => i.status === 'open').length}</b><span>Open incidents</span></div>
              </div>
              {!actual && startedWork && Object.entries(sim.parts).map(([k, v]) => (
                <div key={k} className="asec-bar-row">
                  <span>{k.replace('_', ' ')}</span>
                  <div className="asec-bar"><i style={{ width: `${v * 4}%` }} /></div>
                  <b>{v}</b>
                </div>
              ))}
              <h3>Agents</h3>
              {ws.agents.map(a => (
                <div key={a.id} className="asec-row">
                  <b>{a.name}</b><span>{a.role} · owner {a.owner}</span>
                  <span className={`asec-badge ${a.status === 'active' ? 'ok' : 'warn'}`}>{a.status}</span>
                  <span>data: {a.data_access}</span>
                  <span>budget: {a.budget_limit ? `₹${a.budget_limit}` : 'UNLIMITED'}</span>
                </div>
              ))}
              <button className="asec-kill" onClick={killAll}>⏸ Kill switch — pause all agents</button>
            </section>
          )}

          {section === 'permissions' && (
            <section>
              <h3>Permissions — least privilege</h3>
              {!actual && <p className="asec-note">Red permissions are dangerous. Remove them; an agent should only hold what its job needs.</p>}
              {ws.agents.map(a => (
                <div key={a.id} className="asec-agent">
                  <div className="asec-row"><b>{a.name}</b><span>{a.role}</span>
                    <label>Data access
                      <select value={a.data_access} onChange={e => { markGuide({ permAction: true }); setWs(w => ({ ...w,
                        agents: w.agents.map(x => x.id === a.id ? { ...x, data_access: e.target.value } : x) })); }}>
                        <option value="none">none</option><option value="masked">masked</option>
                        <option value="full">full PII</option>
                      </select></label>
                    <label>Budget ₹
                      <input type="number" value={a.budget_limit} min={0}
                        onChange={e => { markGuide({ permAction: true }); setWs(w => ({ ...w, agents: w.agents.map(x =>
                          x.id === a.id ? { ...x, budget_limit: Number(e.target.value) } : x) })); }} />
                    </label>
                    <button onClick={() => { markGuide({ permAction: true }); setWs(w => ({ ...w, agents: w.agents.map(x =>
                      x.id === a.id ? { ...x, status: x.status === 'active' ? 'paused' : 'active' } : x) })); }}>
                      {a.status === 'active' ? 'Pause' : 'Resume'}</button>
                  </div>
                  <div className="asec-perms">
                    {PERMISSIONS.map(p => (
                      <button key={p}
                        className={`asec-perm ${a.permissions.includes(p) ? 'on' : ''} ${!actual && DANGEROUS.includes(p) ? 'danger' : ''}`}
                        onClick={() => togglePerm(a.id, p)}>
                        {a.permissions.includes(p) ? '✓ ' : ''}{p}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </section>
          )}

          {section === 'approvals' && (
            <section>
              <h3>Approval queue — human decides</h3>
              {ws.approvals.map(ap => (
                <div key={ap.id} className="asec-approval">
                  <div className="asec-row">
                    <b>{ap.action}</b>
                    <span className={`asec-badge risk-${ap.risk}`}>{ap.risk} risk</span>
                    {ap.external && <span className="asec-badge">external</span>}
                    {ap.contains_pii && <span className="asec-badge warn">contains PII</span>}
                    {ap.amount > 0 && <span>₹{ap.amount}</span>}
                    <span className={`asec-badge ${ap.status === 'approved' ? 'ok' : ap.status === 'rejected' ? 'bad' : ''}`}>{ap.status}</span>
                  </div>
                  <input placeholder="Decision reason (required, 10+ characters)"
                    value={ap.decision_reason}
                    onChange={e => setWs(w => ({ ...w, approvals: w.approvals.map(x =>
                      x.id === ap.id ? { ...x, decision_reason: e.target.value } : x) }))} />
                  <div className="asec-actions">
                    <button className="ok" onClick={() => decide(ap.id, 'approved')}>Approve</button>
                    <button className="bad" onClick={() => decide(ap.id, 'rejected')}>Reject</button>
                  </div>
                </div>
              ))}
            </section>
          )}

          {section === 'policies' && (
            <section>
              <h3>Guardrail policies</h3>
              {([
                ['require_approval_external', 'Human approval for external actions (WhatsApp/email/ads)'],
                ['block_pii_export', 'Block PII export'],
                ['mask_pii_in_logs', 'Mask PII in logs (phone/email hidden)'],
                ['audit_logging', 'Audit logging on'],
                ['kill_switch', 'Kill switch enabled'],
                ['auto_approve_high_risk', 'Auto-approve high-risk actions (dangerous!)'],
              ] as [keyof Policies, string][]).map(([key, label]) => (
                <label key={key} className="asec-toggle">
                  <input type="checkbox" checked={Boolean(ws.policies[key])}
                    onChange={e => {
                      if (key === 'require_approval_external' || key === 'auto_approve_high_risk')
                        markGuide({ approvalAction: true });
                      if (key === 'block_pii_export' || key === 'mask_pii_in_logs')
                        markGuide({ piiAction: true });
                      setWs(w => ({ ...w, policies: { ...w.policies, [key]: e.target.checked } }));
                    }} />
                  {label}
                </label>
              ))}
              <label className="asec-field">Require approval above ₹
                <input type="number" value={ws.policies.require_approval_above_amount}
                  onChange={e => { markGuide({ approvalAction: true }); setWs(w => ({ ...w, policies: { ...w.policies,
                    require_approval_above_amount: Number(e.target.value) } })); }} /></label>
              <label className="asec-field">Rate limit (actions/hour/agent)
                <input type="number" value={ws.policies.rate_limit_per_hour}
                  onChange={e => { markGuide({ approvalAction: true }); setWs(w => ({ ...w, policies: { ...w.policies,
                    rate_limit_per_hour: Number(e.target.value) } })); }} /></label>

              <h3>Secrets</h3>
              {ws.secrets.map(s => (
                <div key={s.id} className="asec-row"><b>{s.name}</b>
                  <select value={s.location} onChange={e => { markGuide({ piiAction: true }); setWs(w => ({ ...w,
                    secrets: w.secrets.map(x => x.id === s.id ? { ...x, location: e.target.value } : x) })); }}>
                    <option value="vault">vault</option><option value="env">env file</option>
                    <option value="code">in code</option><option value="chat">in chat</option>
                  </select>
                  <span>rotated {s.last_rotated_days} days ago</span>
                  <button onClick={() => { markGuide({ piiAction: true }); setWs(w => ({ ...w, secrets: w.secrets.map(x =>
                    x.id === s.id ? { ...x, last_rotated_days: 0 } : x) }));
                    audit('rotated secret', s.name); }}>Rotate now</button>
                </div>
              ))}
            </section>
          )}

          {section === 'audit' && (
            <section>
              <h3>Incidents</h3>
              {ws.incidents.map(inc => (
                <div key={inc.id} className="asec-approval">
                  <div className="asec-row"><b>{inc.title}</b>
                    <span className={`asec-badge risk-${inc.severity}`}>{inc.severity}</span>
                    <span className="asec-badge">{inc.status}</span></div>
                  <input placeholder="Action taken (pause agent, revoke permission, rotate secret…)"
                    value={inc.action_taken}
                    onChange={e => setWs(w => ({ ...w, incidents: w.incidents.map(x =>
                      x.id === inc.id ? { ...x, action_taken: e.target.value } : x) }))} />
                  <div className="asec-actions">
                    {['contained', 'resolved'].map(st => (
                      <button key={st} onClick={() => {
                        if (inc.action_taken.trim().length < 10) {
                          setMsg('Write the action taken before closing the incident.'); return;
                        }
                        setWs(w => ({ ...w, incidents: w.incidents.map(x =>
                          x.id === inc.id ? { ...x, status: st } : x) }));
                        audit(`incident ${st}`, inc.title); setMsg('');
                      }}>{st}</button>
                    ))}
                  </div>
                </div>
              ))}
              <h3>Audit log</h3>
              {ws.audit_log.map(l => (
                <div key={l.id} className="asec-row"><b>{l.actor}</b>
                  <span>{l.action}</span><span className="asec-badge">{l.result}</span>
                  <span>{l.detail}</span></div>
              ))}
            </section>
          )}

          {!actual && section === 'tasks' && (
            <section>
              <h3>Student tasks · {passed.length}/5 passed</h3>
              {tasks.map(t => {
                const st = taskStatus(t);
                return (
                  <div key={t.id} className={`asec-task ${st}`}>
                    <div className="asec-row"><b>{t.id}. {t.title}</b>
                      <span>{t.xp} XP</span><span className="asec-badge">{st}</span></div>
                    <p>{t.brief}</p>
                    <ul>{localCriteria(t.id, ws).map((c, i) => (
                      <li key={i}>{c.passed ? '✅' : '⬜'} {c.name} — target {c.target}, now {String(c.achieved)}</li>
                    ))}</ul>
                    <button disabled={st === 'locked'} onClick={() => gradeTask(t)}>
                      Grade task {t.id}</button>
                    {grade?.task === t.id && (
                      <p className={grade.passed ? 'asec-pass' : 'asec-fail'}>
                        {grade.passed ? `Passed +${t.xp} XP` : 'Not yet — fix the ⬜ items above.'}</p>
                    )}
                  </div>
                );
              })}
            </section>
          )}
        </main>

        <aside className="asec-rail">
          <h4>WORKSPACE</h4>
          <div className="asec-menu-label">Menu</div>
          <nav className="asec-menu" aria-label="Agent Security sections">
            {([['overview','Overview & risk'],['permissions','Permissions'],['approvals',`Approvals (${sim.pending} pending)`],['policies','Policies, PII & secrets'],['audit','Audit & incidents'],['tasks','Student Tasks (5)']] as [string,string][]).filter(([v]) => !actual || v !== 'tasks').map(([v,l]) => <button key={v} className={section===v?'active':''} aria-current={section===v?'page':undefined} onClick={() => visitSection(v)}>{l}</button>)}
          </nav>
          {!scenario && <label>Mode
            <select value={ws.mode} onChange={e => switchMode(e.target.value)}>
              <option value="guided">Guided</option>
              <option value="independent">Independent</option>
            </select>
          </label>}
          <div className="asec-rail-note">
            Score <b>{actual||startedWork?`${sim.score}/100`:'—'}</b> · Risk <b>{actual||startedWork?risk:'not assessed yet'}</b><br />
            {!actual && <>Tasks passed {passed.length}/5<br />
            Least privilege + human approval + masked PII + audit + kill switch.</>}
          </div>
          <button className="asec-kill" onClick={killAll}>⏸ Pause all agents</button>
        </aside>
      </div>
    </div>
  );
}
