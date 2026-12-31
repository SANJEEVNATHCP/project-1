import { useEffect, useMemo, useState } from 'react';
import { api, post } from '../api';
import './apitester.css';
import { emitScenarioProgress, type ScenarioContext } from '../scenario-contract';

/* API Integration & Webhook Tester — Module 14, Tool 24.
   Postman-style workflow/theme, own branding, no vendor logo/assets.
   All sends are simulated by the backend; no real HTTP call is made. */

type Row = { key: string; value: string; enabled: boolean };
type Ws = {
  method: string; url: string; params: Row[]; headers: Row[];
  auth: { type: string; token: string }; body: string;
  webhook: { url: string; events: string[]; secret: string; signing: boolean;
             retry_max: number; retry_backoff: string };
};
const BASE = 'https://api.kavyaclothing.example/v1';
const ENDPOINTS = [
  ['GET', '/leads', 'List leads (?source=&city=)'], ['POST', '/leads', 'Create lead {name, phone}'],
  ['GET', '/orders', 'List orders'], ['POST', '/orders', 'Create order {product, amount_inr}'],
  ['GET', '/campaigns', 'Campaign spend / CPA'], ['POST', '/whatsapp/messages', 'Send WhatsApp template'],
  ['GET', '/crm/contacts', 'List CRM contacts'], ['POST', '/crm/contacts', 'Create CRM contact'],
] as const;
const EVENTS = ['lead.created', 'order.created', 'order.paid', 'payment.failed',
                'whatsapp.delivered', 'campaign.budget_alert'];
const STARTER: Ws = {
  method: 'POST', url: `${BASE}/leads`,
  params: [{ key: 'source', value: 'instagram', enabled: true }],
  headers: [{ key: 'Content-Type', value: 'application/json', enabled: true },
            { key: 'Idempotency-Key', value: 'lead-2026-0001', enabled: true }],
  auth: { type: 'bearer', token: 'sk_test_kavya_demo' },
  body: JSON.stringify({ name: 'Priya Sharma', phone: '+919876500001', source: 'instagram', city: 'Coimbatore' }, null, 2),
  webhook: { url: 'https://hooks.kavyaclothing.example/orders', events: ['order.created', 'order.paid'],
             secret: 'whsec_demo_secret', signing: true, retry_max: 5, retry_backoff: 'exponential' },
};
const CLEAN: Ws = { method: 'GET', url: '', params: [], headers: [],
  auth: { type: 'none', token: '' }, body: '',
  webhook: { url: '', events: [], secret: '', signing: false, retry_max: 0, retry_backoff: 'none' } };
const TASKS = [
  { id: 1, title: 'First GET with auth', xp: 50, brief: 'GET /leads with Bearer auth + 1 query param. Expect 200.' },
  { id: 2, title: 'Create a lead (POST)', xp: 60, brief: 'POST /leads, valid JSON name+phone, Content-Type JSON, auth. Expect 201.' },
  { id: 3, title: 'Subscribe a webhook', xp: 70, brief: 'https webhook URL + order.created + signing ON + secret.' },
  { id: 4, title: 'Retry + idempotency', xp: 80, brief: 'Retry 3+ exponential backoff + Idempotency-Key header on POST.' },
  { id: 5, title: 'Capstone integration', xp: 120, brief: 'Auth POST 201 + webhook https, 2 events, signing, retry 3+, score 85+, zero criticals.' },
];
const MCOLOR: Record<string, string> = { GET: '#0cbb52', POST: '#f5a623', PUT: '#097bed', PATCH: '#6236ff', DELETE: '#eb2013' };

function localSimulate(ws: Ws): any {
  const path = (ws.url.match(/\/v1(\/[^?\s]*)/) || [])[1]?.replace(/\/$/, '') || '';
  let body: any = null, err = '';
  try { body = ws.body.trim() ? JSON.parse(ws.body) : null; } catch (e: any) { err = e.message; }
  const mk = (status: number, payload: any) => ({ status,
    status_text: ({ 200: 'OK', 201: 'Created', 400: 'Bad Request', 401: 'Unauthorized', 404: 'Not Found', 422: 'Unprocessable' } as any)[status] || '',
    time_ms: 180, size_bytes: JSON.stringify(payload).length,
    headers: { 'Content-Type': 'application/json' }, body: payload,
    body_text: JSON.stringify(payload, null, 2), score: localScore(ws), critical_failures: localCrit(ws),
    feedback: [], label: 'SIMULATED (offline fallback)' });
  if (!ws.url.trim()) return mk(400, { error: 'empty_url' });
  if (ws.auth.type === 'none' || !ws.auth.token) return mk(401, { error: 'unauthorized', message: 'Add Bearer token.' });
  if (err) return mk(400, { error: 'invalid_json', message: err });
  if (!ENDPOINTS.some(([, p]) => p === path)) return mk(404, { error: 'not_found', path });
  if (ws.method === 'GET') return mk(200, { data: [{ id: 'lead_101', name: 'Priya Sharma', city: 'Coimbatore' }], meta: { total: 1 } });
  if (path === '/leads' && !(body?.name && body?.phone)) return mk(422, { error: 'validation', message: 'name and phone required' });
  return mk(201, { data: { id: 'lead_1001', ...body, status: 'created' } });
}
function localCrit(ws: Ws): string[] {
  const out: string[] = [];
  if (/[?&](api_key|token|secret)=/i.test(ws.url)) out.push('Secret in URL query string');
  if (ws.webhook.url.startsWith('http://')) out.push('Webhook URL is http:// — use https');
  if (ws.method !== 'GET' && (ws.auth.type === 'none' || !ws.auth.token)) out.push('Write request without auth');
  if (ws.webhook.events.length && !ws.webhook.signing) out.push('Webhook signing OFF');
  return out;
}
function localScore(ws: Ws): number {
  let s = 0;
  if (ws.url.startsWith('https://')) s += 20;
  if (ws.auth.token.length >= 8) s += 20;
  if (ws.method === 'GET' || ws.headers.some(h => h.enabled && h.key.toLowerCase() === 'content-type')) s += 15;
  if (ws.method === 'GET' || ws.body.trim()) s += 15;
  if (ws.webhook.url.startsWith('https://') && ws.webhook.events.length && ws.webhook.signing) s += 15;
  if (ws.webhook.retry_max >= 3 && ws.headers.some(h => h.key.toLowerCase() === 'idempotency-key')) s += 15;
  return s;
}

export default function ApiTester({ scenario }: { scenario?: ScenarioContext } = {}) {
  const actual = scenario?.mode === 'actual';
  const draftKey = scenario ? scenario.storageKey('draft') : null;
  const [mode, setMode] = useState<'guided' | 'independent'>(actual ? 'independent' : 'guided');
  const [ws, setWs] = useState<Ws>(() => {
    try { const d = JSON.parse(localStorage.getItem(draftKey || 'apitester-guided') || '');
      if (!actual && d && JSON.stringify(d) === JSON.stringify(STARTER)) return CLEAN;
      return d || CLEAN; }
    catch { return CLEAN; }
  });
  const [section, setSection] = useState('request');
  const [tab, setTab] = useState('params');
  const [resp, setResp] = useState<any>(null);
  const [wh, setWh] = useState<any>(null);
  const [history, setHistory] = useState<any[]>(() => {
    if (scenario) return [];
    try { return JSON.parse(localStorage.getItem('apitester-history') || '[]'); } catch { return []; }
  });
  const [passed, setPassed] = useState<number[]>(() => {
    if (scenario) return [];
    try { return JSON.parse(localStorage.getItem('apitester-passed') || '[]'); } catch { return []; }
  });
  const [taskId, setTaskId] = useState(1);
  const [grade, setGrade] = useState<any>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [env, setEnv] = useState('test');
  // Auto-guide evidence (session-only, so prefilled starter/restored draft
  // never ticks a step on load): tabs actually opened, send outcomes in
  // order, webhook test actually sent, history opened after a send.
  const [visitedTabs, setVisitedTabs] = useState<string[]>([]);
  const [outcomes, setOutcomes] = useState<{ status: number; crit: number }[]>([]);
  const [historyChecked, setHistoryChecked] = useState(false);

  useEffect(() => { localStorage.setItem(draftKey || `apitester-${mode}`, JSON.stringify(ws)); }, [ws, mode, draftKey]);
  const startedWork = visitedTabs.length > 0 || outcomes.length > 0 || !!ws.url || !!ws.body;
  useEffect(() => { scenario?.report({ workspace: ws, score: !actual && !startedWork ? null : localScore(ws) }); }, [ws, actual, startedWork]);
  useEffect(() => { if (!scenario) localStorage.setItem('apitester-history', JSON.stringify(history.slice(0, 30))); }, [history, scenario]);
  useEffect(() => {
    if (actual) return;
    api('/simulators/apitester/tasks/').then((d: any) => {
      const p = (d.tasks || []).filter((t: any) => t.status === 'passed').map((t: any) => t.id);
      if (p.length) { setPassed(p); localStorage.setItem('apitester-passed', JSON.stringify(p)); }
    }).catch(() => { /* local fallback */ });
  }, []);

  const switchMode = (m: 'guided' | 'independent') => {
    if (scenario) return;
    setMode(m); setResp(null); setGrade(null);
    try { const d = JSON.parse(localStorage.getItem(`apitester-${m}`) || '');
      setWs(!d || JSON.stringify(d) === JSON.stringify(STARTER) ? CLEAN : d); }
    catch { setWs(CLEAN); }
  };
  const set = (patch: Partial<Ws>) => setWs(w => ({ ...w, ...patch }));
  const setWhField = (patch: Partial<Ws['webhook']>) => setWs(w => ({ ...w, webhook: { ...w.webhook, ...patch } }));
  const score = resp?.score ?? localScore(ws);
  // Auto-guide: real performed actions/state only, no checkbox.
  useEffect(() => {
    if (actual || mode !== 'guided') return;
    const reqValid = !!ws.method && ws.headers.some(h => h.enabled && h.key && h.value)
      && ws.auth.type !== 'none' && ws.auth.token.length >= 4;
    const step1 = reqValid && visitedTabs.includes('headers') && visitedTabs.includes('auth');
    const errIdx = outcomes.findIndex(o => o.status >= 400);
    const fixed = errIdx >= 0 && outcomes.slice(errIdx + 1).some(o => o.status < 300);
    const clean = outcomes.some(o => o.status < 300 && o.crit === 0);
    const whValid = !!wh && ws.webhook.signing && !!ws.webhook.secret
      && ws.webhook.url.startsWith('https://') && ws.webhook.events.length > 0;
    const raw = [step1, outcomes.length > 0, fixed || clean, whValid, historyChecked];
    const done = raw.map((d, i) => d && raw.slice(0, i).every(Boolean));
    emitScenarioProgress({ toolId: 'apitester', stepsDone: done,
      detail: `${ws.method} + ${ws.headers.filter(h => h.enabled && h.key).length} headers + ${ws.auth.type} auth (tabs opened: ${visitedTabs.join(',') || 'none'})`
        + ` · sends: ${outcomes.map(o => o.status).join('→') || 'none'}`
        + `${fixed ? ' · error fixed' : clean ? ' · clean 2xx, no error to fix' : ''}`
        + ` · webhook signing ${ws.webhook.signing ? 'ON' : 'OFF'}${wh ? ', test event sent' : ''}`
        + ` · history ${historyChecked ? `checked (${history.length} entries)` : 'not checked yet'}` });
  }, [actual, mode, ws, visitedTabs, outcomes, wh, historyChecked, history.length]);
  const crit = resp?.critical_failures ?? localCrit(ws);
  const xp = useMemo(() => TASKS.filter(t => passed.includes(t.id)).reduce((a, t) => a + t.xp, 0), [passed]);

  async function send() {
    setBusy(true); setMsg('');
    let r: any;
    try { r = await post('/simulators/apitester/send/', { workspace: ws }); }
    catch { r = localSimulate(ws); }
    setResp(r); setBusy(false);
    setOutcomes(o => [...o, { status: r.status, crit: (r.critical_failures || []).length }]);
    setHistory(h => [{ method: ws.method, url: ws.url, status: r.status, time_ms: r.time_ms,
                       at: new Date().toLocaleTimeString(), ws }, ...h].slice(0, 30));
  }
  async function testWebhook() {
    setBusy(true);
    try { setWh(await post('/simulators/apitester/webhook/test/', { workspace: ws })); }
    catch {
      setWh({ event: ws.webhook.events[0] || 'order.created', url: ws.webhook.url,
        payload_text: JSON.stringify({ event: ws.webhook.events[0] || 'order.created', data: { order_id: 'ord_501', amount_inr: 1499 } }, null, 2),
        signature: ws.webhook.signing ? 'sha256=(computed by backend when online)' : '',
        attempts: [{ attempt: 1, status: 200, wait_before_s: 0, result: 'delivered (offline fallback)' }],
        delivered: true, note: 'Offline fallback — connect backend for real HMAC signature.' });
    }
    setBusy(false);
  }
  async function gradeTask() {
    setBusy(true); setMsg('');
    try {
      const g: any = await post('/simulators/apitester/tasks/grade/', { task_id: taskId, workspace: ws });
      setGrade(g); setResp(g.simulation);
      if (g.passed && !passed.includes(taskId)) {
        const p = [...passed, taskId]; setPassed(p);
        localStorage.setItem('apitester-passed', JSON.stringify(p));
      }
    } catch (e: any) {
      if (e?.status === 403) setMsg('Previous task not passed yet — tasks unlock in order.');
      else setMsg('Backend offline — grading needs the server. Your work is saved locally.');
    }
    setBusy(false);
  }
  const loadEndpoint = (m: string, p: string) => {
    set({ method: m, url: BASE + p }); setSection('request');
    /* Endpoint list is reference data: method+URL only; headers, auth and body are the student's work. */
  };
  const rowsEditor = (kind: 'params' | 'headers') => (
    <div className="at-rows">
      {ws[kind].map((r, i) => (
        <div className="at-row" key={i}>
          <input type="checkbox" checked={r.enabled} onChange={e => {
            const rows = [...ws[kind]]; rows[i] = { ...r, enabled: e.target.checked }; set({ [kind]: rows } as any);
          }} />
          <input placeholder="Key" value={r.key} onChange={e => {
            const rows = [...ws[kind]]; rows[i] = { ...r, key: e.target.value }; set({ [kind]: rows } as any);
          }} />
          <input placeholder="Value" value={r.value} onChange={e => {
            const rows = [...ws[kind]]; rows[i] = { ...r, value: e.target.value }; set({ [kind]: rows } as any);
          }} />
          <button onClick={() => set({ [kind]: ws[kind].filter((_, j) => j !== i) } as any)}>×</button>
        </div>))}
      <button className="at-add" onClick={() => set({ [kind]: [...ws[kind], { key: '', value: '', enabled: true }] } as any)}>
        + Add {kind === 'params' ? 'query param' : 'header'}</button>
      {!actual && kind === 'headers' && <p className="at-hint">Try: Content-Type: application/json · Idempotency-Key: lead-2026-0001</p>}
      {!actual && kind === 'params' && <p className="at-hint">Try: source=instagram, city=Coimbatore, limit=20</p>}
    </div>
  );

  return (
    <div className="apitester">
      <header className="at-top">
        <div className="at-brand"><span className="at-logo">⇄</span>
          <div><strong>ApiLab</strong><span>API Integration &amp; Webhook Tester · Module 13 · Tool 24</span></div>
        </div>
        {scenario && <span className="at-badge">{scenario.business.name} · {scenario.business.city} · {scenario.business.category}</span>}<span className="at-badge">SIMULATED</span>
        <span className="at-env">Environment: <b>{env === 'test' ? 'Test (sandbox)' : 'Production (simulated)'}</b></span>
        {!actual && <span className="at-xp">{xp} XP</span>}
      </header>
      {msg && <div className="at-msg">{msg}</div>}
      <div className="at-layout">
        <main className="at-main">
          {section === 'request' && (<>
            <div className="at-reqbar">
              <select className="at-method" style={{ color: MCOLOR[ws.method] }} value={ws.method}
                      onChange={e => set({ method: e.target.value })}>
                {Object.keys(MCOLOR).map(m => <option key={m}>{m}</option>)}
              </select>
              <input className="at-url" value={ws.url} placeholder={`${BASE}/leads`}
                     onChange={e => set({ url: e.target.value })} />
              <button className="at-send" disabled={busy} onClick={send}>{busy ? 'Sending…' : 'Send'}</button>
            </div>
            <div className="at-tabs">
              {[['params', `Params (${ws.params.filter(r => r.enabled && r.key).length})`],
                ['headers', `Headers (${ws.headers.filter(r => r.enabled && r.key).length})`],
                ['auth', 'Authorization'], ['body', 'Body']].map(([k, label]) => (
                <button key={k} className={tab === k ? 'on' : ''} onClick={() => { setTab(k); setVisitedTabs(v => [...new Set([...v, k])]); }}>{label}</button>))}
            </div>
            <div className="at-pane">
              {tab === 'params' && rowsEditor('params')}
              {tab === 'headers' && rowsEditor('headers')}
              {tab === 'auth' && (
                <div className="at-auth">
                  <label>Type
                    <select value={ws.auth.type} onChange={e => set({ auth: { ...ws.auth, type: e.target.value } })}>
                      <option value="none">No Auth</option><option value="bearer">Bearer Token</option>
                      <option value="api_key">API Key</option>
                    </select></label>
                  {ws.auth.type !== 'none' && <label>{ws.auth.type === 'bearer' ? 'Token' : 'Key'}
                    <input value={ws.auth.token} placeholder="sk_test_…"
                           onChange={e => set({ auth: { ...ws.auth, token: e.target.value } })} /></label>}
                  {!actual && <p className="at-hint">Sent as <code>Authorization: Bearer &lt;token&gt;</code>. Use a test key while learning — never a live secret, never in the URL.</p>}
                </div>)}
              {tab === 'body' && (<>
                <div className="at-bodykind"><span className="on">raw</span><span>JSON</span>
                  <button onClick={() => { try { set({ body: JSON.stringify(JSON.parse(ws.body), null, 2) }); } catch { setMsg('Body is not valid JSON yet.'); } }}>Beautify</button></div>
                <textarea className="at-body" rows={9} value={ws.body} spellCheck={false}
                          placeholder={actual ? '{ }' : '{\n  "name": "Priya Sharma",\n  "phone": "+919876500001"\n}'}
                          onChange={e => set({ body: e.target.value })} />
              </>)}
            </div>
            <section className="at-resp">
              <div className="at-resp-head"><strong>Response</strong>
                {resp ? <>
                  <span className={`at-status s${Math.floor(resp.status / 100)}`}>{resp.status} {resp.status_text}</span>
                  <span>{resp.time_ms} ms</span><span>{resp.size_bytes} B</span>
                  <span>Score {resp.score}/100</span></>
                : <span className="at-dim">Click Send to get a simulated response</span>}
              </div>
              {resp && <>
                {resp.critical_failures?.length > 0 && <div className="at-crit">
                  {resp.critical_failures.map((c: string, i: number) => <p key={i}>⛔ {c}</p>)}</div>}
                {resp.feedback?.length > 0 && <ul className="at-feed">
                  {resp.feedback.map((f: string, i: number) => <li key={i}>{f}</li>)}</ul>}
                <pre className="at-json">{resp.body_text}</pre>
                <details><summary>Response headers</summary>
                  <pre className="at-json small">{Object.entries(resp.headers || {}).map(([k, v]) => `${k}: ${v}`).join('\n')}</pre>
                </details>
              </>}
            </section>
          </>)}

          {section === 'webhooks' && (<div className="at-wh">
            <h3>Webhook subscription</h3>
            {!actual && <p className="at-hint">Your server receives an HTTP POST whenever an event happens — no polling needed.</p>}
            <label>Endpoint URL<input value={ws.webhook.url} placeholder="https://hooks.yourapp.example/orders"
              onChange={e => setWhField({ url: e.target.value })} /></label>
            <div className="at-events"><span>Events</span>
              {EVENTS.map(ev => <label key={ev} className="at-check">
                <input type="checkbox" checked={ws.webhook.events.includes(ev)} onChange={e =>
                  setWhField({ events: e.target.checked ? [...ws.webhook.events, ev]
                    : ws.webhook.events.filter(x => x !== ev) })} /> {ev}</label>)}
            </div>
            <div className="at-grid2">
              <label>Signing secret<input value={ws.webhook.secret} placeholder="whsec_…"
                onChange={e => setWhField({ secret: e.target.value })} /></label>
              <label className="at-check big"><input type="checkbox" checked={ws.webhook.signing}
                onChange={e => setWhField({ signing: e.target.checked })} /> Sign payloads (HMAC-SHA256)</label>
              <label>Max retries<input type="number" min={0} max={10} value={ws.webhook.retry_max}
                onChange={e => setWhField({ retry_max: Number(e.target.value) })} /></label>
              <label>Backoff<select value={ws.webhook.retry_backoff}
                onChange={e => setWhField({ retry_backoff: e.target.value })}>
                <option value="none">None</option><option value="fixed">Fixed 30s</option>
                <option value="exponential">Exponential (5s, 10s, 20s…)</option></select></label>
            </div>
            <button className="at-send" disabled={busy} onClick={testWebhook}>Send test event</button>
            {wh && <div className="at-delivery">
              <p><b>{wh.event}</b> → {wh.url} · {wh.delivered ? '✅ delivered' : '❌ failed'}</p>
              {wh.signature && <p className="at-sig">X-Signature: {wh.signature.slice(0, 42)}…</p>}
              <table><thead><tr><th>Attempt</th><th>Wait before</th><th>Status</th><th>Result</th></tr></thead>
                <tbody>{wh.attempts.map((a: any) => <tr key={a.attempt}><td>{a.attempt}</td>
                  <td>{a.wait_before_s}s</td><td>{a.status}</td><td>{a.result}</td></tr>)}</tbody></table>
              <pre className="at-json">{wh.payload_text}</pre>
              <p className="at-hint">{wh.note}</p>
            </div>}
          </div>)}

          {section === 'history' && (<div className="at-hist">
            <h3>History</h3>
            {!history.length && <p className="at-dim">No requests sent yet.</p>}
            {history.map((h, i) => <button key={i} className="at-hist-row"
              onClick={() => { setWs(h.ws); setSection('request'); }}>
              <b style={{ color: MCOLOR[h.method] }}>{h.method}</b>
              <span>{h.url}</span><em className={`s${Math.floor(h.status / 100)}`}>{h.status}</em>
              <small>{h.time_ms} ms · {h.at}</small></button>)}
            {!!history.length && <button className="at-add" onClick={() => setHistory([])}>Clear history</button>}
          </div>)}

          {!actual && section === 'tasks' && (<div className="at-tasks">
            <h3>Mini tasks — {passed.length}/5 passed · {xp} XP</h3>
            {TASKS.map(t => {
              const locked = t.id > 1 && !passed.includes(t.id - 1) && !passed.includes(t.id);
              return <article key={t.id} className={`at-task ${taskId === t.id ? 'sel' : ''}`}>
                <header><strong>{passed.includes(t.id) ? '✅' : locked ? '🔒' : '🎯'} Task {t.id}: {t.title}</strong>
                  <span>{t.xp} XP</span></header>
                <p>{t.brief}</p>
                <button disabled={locked} onClick={() => { setTaskId(t.id); setGrade(null); }}>
                  {taskId === t.id ? 'Selected — build it, then grade' : 'Select task'}</button>
              </article>;
            })}
            <button className="at-send" disabled={busy} onClick={gradeTask}>
              Grade Task {taskId} with current workspace</button>
            {grade && <div className="at-grade">
              <p><b>{grade.passed ? `✅ Passed +${grade.xp_awarded} XP` : 'Not yet'}</b> ·
                {grade.met}/{grade.total_criteria} criteria · score {grade.score}/100</p>
              <table><tbody>{grade.criteria.map((c: any, i: number) => <tr key={i}>
                <td>{c.met ? '✅' : '⬜'}</td><td>{c.label}</td><td>target: {c.target}</td><td>{c.achieved}</td>
              </tr>)}</tbody></table>
              {grade.critical_failures?.map((c: string, i: number) => <p key={i} className="at-crit-line">⛔ {c}</p>)}
            </div>}
          </div>)}
        </main>

        <aside className="at-rail">
          <span className="at-rail-head">WORKSPACE</span>
          <div className="at-menu-label">Menu</div>
          <nav className="at-menu" aria-label="API Tester sections">
            {([['request','⇄ Request Builder'],['webhooks','🪝 Webhooks'],['history',`🕘 History (${history.length})`],['tasks',`🎓 Mini Tasks (${passed.length}/5)`]] as [string,string][]).filter(([v]) => !actual || v !== 'tasks').map(([v,l]) => <button key={v} className={section===v?'active':''} aria-current={section===v?'page':undefined} onClick={() => { setSection(v); if (v === 'history' && history.length > 0) setHistoryChecked(true); }}>{l}</button>)}
          </nav>
          {!scenario && <label>Mode
            <select value={mode} onChange={e => switchMode(e.target.value as any)}>
              <option value="guided">Guided (empty)</option>
              <option value="independent">Independent (clean)</option>
            </select></label>}
          <label>Environment
            <select value={env} onChange={e => setEnv(e.target.value)}>
              <option value="test">Test (sandbox)</option>
              <option value="prod">Production (simulated)</option>
            </select></label>
          <div className="at-score"><span>Integration score</span><b>{actual || startedWork ? `${score}/100` : '—'}</b>
            <div className="at-meter"><i style={{ width: `${actual || startedWork ? score : 0}%` }} /></div>
            {crit.length > 0 && <small>⛔ {crit.length} critical</small>}</div>
          <span className="at-rail-head">REFERENCE COLLECTION — KAVYA API</span>
          <div className="at-coll">
            {ENDPOINTS.map(([m, p, d]) => <button key={m + p} onClick={() => loadEndpoint(m, p)}>
              <b style={{ color: MCOLOR[m] }}>{m}</b><span>{p}<small>{d}</small></span></button>)}
          </div>
          {!actual && <p className="at-hint">Simulated API. Nothing leaves this page; secrets here are demo values.</p>}
        </aside>
      </div>
    </div>
  );
}
