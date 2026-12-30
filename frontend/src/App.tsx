import { useEffect, useState } from 'react';
import { api, post, patch, ApiError, clearTokens, setTokens, getToken, API, type User, type ModuleSummary } from './api';

type Page = 'dashboard' | 'module' | 'assessment' | 'simulator' | 'leaderboard' | 'staff';

function errMsg(e: unknown) { return e instanceof Error ? e.message : 'Something went wrong'; }

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  const [page, setPage] = useState<Page>('dashboard');
  const [moduleNo, setModuleNo] = useState(1);
  const [health, setHealth] = useState('');

  useEffect(() => {
    fetch(`${API}/health/`).then(r => r.json()).then(d => setHealth(d.status)).catch(() => setHealth('down'));
    if (!getToken()) { setChecking(false); return; }
    api<User>('/auth/me/').then(setUser).catch(() => clearTokens()).finally(() => setChecking(false));
  }, []);

  if (checking) return <div className="center"><p>Loading LASAK EDU…</p></div>;
  if (!user) return <AuthPage health={health} onLogin={setUser} />;

  const goModule = (n: number) => { setModuleNo(n); setPage('module'); };
  const isStaff = ['staff', 'faculty', 'college_admin', 'admin'].includes(user.role);

  return (
    <div className="layout">
      <aside>
        <h1>LASAK EDU</h1>
        <p className="sub">Digital Marketing<br />with AI Agents</p>
        <nav>
          <button className={page === 'dashboard' ? 'active' : ''} onClick={() => setPage('dashboard')}>Dashboard</button>
          <button className={page === 'simulator' ? 'active' : ''} onClick={() => setPage('simulator')}>Google Ads Simulator</button>
          <button className={page === 'leaderboard' ? 'active' : ''} onClick={() => setPage('leaderboard')}>Leaderboard</button>
          {isStaff && <button className={page === 'staff' ? 'active' : ''} onClick={() => setPage('staff')}>Staff Review Queue</button>}
        </nav>
        <div className="userbox">
          <strong>{user.email}</strong><span>{user.role}</span>
          <span className={health === 'ok' ? 'ok' : 'bad'}>Backend: {health || '…'}</span>
          <button onClick={() => { clearTokens(); setUser(null); }}>Logout</button>
        </div>
      </aside>
      <main>
        {page === 'dashboard' && <Dashboard onOpen={goModule} />}
        {page === 'module' && <ModulePage n={moduleNo} onAssess={() => setPage('assessment')} onBack={() => setPage('dashboard')} />}
        {page === 'assessment' && <AssessmentPage n={moduleNo} onBack={() => setPage('dashboard')} />}
        {page === 'simulator' && <SimulatorPage />}
        {page === 'leaderboard' && <LeaderboardPage user={user} setUser={setUser} />}
        {page === 'staff' && <StaffPage />}
      </main>
    </div>
  );
}

function AuthPage({ health, onLogin }: { health: string; onLogin: (u: User) => void }) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('demo@lasak.local');
  const [password, setPassword] = useState('DemoPass1234');
  const [college, setCollege] = useState('');
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      if (mode === 'register') await post('/auth/register/', { email, password, college_name: college });
      const tokens = await post('/auth/login/', { email, password });
      setTokens(tokens.access, tokens.refresh);
      onLogin(await api<User>('/auth/me/'));
    } catch (ex) { setErr(errMsg(ex)); } finally { setBusy(false); }
  }
  return (
    <div className="center">
      <form className="card auth" onSubmit={submit}>
        <h1>LASAK EDU</h1><p>Digital Marketing with AI Agents — 18 modules, simulated practice.</p>
        <p className={health === 'ok' ? 'ok' : 'bad'}>Backend {health === 'ok' ? 'connected ✓' : health === 'down' ? 'not reachable — start Django on port 8000' : 'checking…'}</p>
        <label>Email<input value={email} onChange={e => setEmail(e.target.value)} required type="email" /></label>
        <label>Password<input value={password} onChange={e => setPassword(e.target.value)} required type="password" /></label>
        {mode === 'register' && <label>College<input value={college} onChange={e => setCollege(e.target.value)} /></label>}
        {err && <p className="error">{err}</p>}
        <button className="primary" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Login' : 'Register & Login'}</button>
        <button type="button" className="link" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
          {mode === 'login' ? 'New student? Register' : 'Already registered? Login'}</button>
        <p className="hint">Demo student: demo@lasak.local / DemoPass1234<br />Demo staff: staff@lasak.local / StaffPass1234</p>
      </form>
    </div>
  );
}

function Dashboard({ onOpen }: { onOpen: (n: number) => void }) {
  const [mods, setMods] = useState<ModuleSummary[] | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => { api<ModuleSummary[]>('/curriculum/modules/').then(setMods).catch(e => setErr(errMsg(e))); }, []);
  if (err) return <p className="error">{err}</p>;
  if (!mods) return <p>Loading course map…</p>;
  const mastered = mods.filter(m => m.status === 'mastered').length;
  return (<>
    <h2>Course Map — {mastered}/18 mastered</h2>
    <div className="progress"><div style={{ width: `${(mastered / 18) * 100}%` }} /></div>
    <p className="hint">Master a module (boss score ≥70) to unlock the next. Lesson content is DRAFT placeholder pending trainer verification.</p>
    {[1, 2, 3, 4].map(phase => (
      <section key={phase}><h3>Phase {phase}</h3><div className="grid">
        {mods.filter(m => m.phase === phase).map(m => (
          <button key={m.number} className={`mod ${m.status}`} disabled={m.status === 'locked'} onClick={() => onOpen(m.number)}>
            <strong>Module {String(m.number).padStart(2, '0')}</strong><span>{m.title}</span>
            <em>{m.status === 'locked' ? '🔒 Locked' : m.status === 'mastered' ? `✓ Mastered (${m.best_score})` : '▶ Active'}</em>
          </button>))}
      </div></section>))}
  </>);
}

function ModulePage({ n, onAssess, onBack }: { n: number; onAssess: () => void; onBack: () => void }) {
  const [data, setData] = useState<any>(null); const [err, setErr] = useState(''); const [msg, setMsg] = useState('');
  useEffect(() => { setData(null); api(`/curriculum/modules/${n}/`).then(setData).catch(e => setErr(
    e instanceof ApiError && e.status === 403 ? '🔒 This module is locked. Master the previous module first.' : errMsg(e))); }, [n]);
  async function complete(topicId: number) {
    try { const r = await post('/progress/steps/complete/', { topic_id: topicId, step: 'learn' });
      setMsg(`Step completed ✓ Total XP: ${r.xp_total}${r.new ? '' : ' (already counted)'}`); }
    catch (e) { setErr(errMsg(e)); }
  }
  if (err) return <><button onClick={onBack}>← Dashboard</button><p className="error">{err}</p></>;
  if (!data) return <p>Loading module…</p>;
  return (<>
    <button onClick={onBack}>← Dashboard</button>
    <h2>Module {data.number}: {data.title}</h2>{msg && <p className="ok">{msg}</p>}
    {data.topics.map((t: any) => (
      <div className="card" key={t.id}><h3>{t.title}</h3>
        {t.lessons.map((l: any) => <div key={l.id}><strong>{l.title}</strong>{l.is_draft && <span className="badge">DRAFT</span>}<p>{l.body}</p></div>)}
        {t.activities.map((a: any) => <p key={a.id}>Activity: {a.title} (+{a.xp} XP)</p>)}
        <button className="primary" onClick={() => complete(t.id)}>Complete step (+10 XP)</button>
      </div>))}
    <button className="primary big" onClick={onAssess}>Take Boss Assessment (pass ≥70)</button>
  </>);
}

function AssessmentPage({ n, onBack }: { n: number; onBack: () => void }) {
  const [qs, setQs] = useState<any[] | null>(null); const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<any>(null); const [err, setErr] = useState('');
  useEffect(() => { api(`/assessments/modules/${n}/questions/`).then(setQs).catch(e => setErr(errMsg(e))); }, [n]);
  async function submit() {
    try { setResult(await post(`/assessments/modules/${n}/submit/`,
      { answers, idempotency_key: `web:${n}:${Date.now()}` })); }
    catch (e) { setErr(errMsg(e)); }
  }
  if (err) return <><button onClick={onBack}>← Dashboard</button><p className="error">{err}</p></>;
  if (!qs) return <p>Loading questions…</p>;
  return (<>
    <button onClick={onBack}>← Dashboard</button><h2>Module {n} Boss Assessment</h2>
    <p className="hint">Scored on the server — correct answers are never sent to your browser.</p>
    {qs.map((q, i) => (
      <div className="card" key={q.id}><strong>{i + 1}. {q.text}</strong>
        {q.choices.map((c: string, ci: number) => (
          <label className="choice" key={ci}><input type="radio" name={`q${q.id}`}
            checked={answers[String(q.id)] === ci}
            onChange={() => setAnswers({ ...answers, [String(q.id)]: ci })} /> {c}</label>))}
      </div>))}
    {!result && <button className="primary big" onClick={submit}>Submit assessment</button>}
    {result && <div className="card"><h3>{result.passed ? '🎉 Passed!' : 'Not yet — try again'}</h3>
      <p>Score: <strong>{result.score}/100</strong> (pass ≥{result.pass_score})</p>
      {result.passed && <p>Next module unlocked on the dashboard.</p>}</div>}
  </>);
}

function SimulatorPage() {
  const [scenario, setScenario] = useState<any>(null); const [result, setResult] = useState<any>(null);
  const [err, setErr] = useState(''); const [budget, setBudget] = useState(650);
  const [keywords, setKeywords] = useState('buy kurtis online|exact\ncotton kurtis|phrase\nwomen ethnic wear|broad');
  const [headlines, setHeadlines] = useState('Cotton Kurtis Sale\nFree Shipping India\nNew Festive Collection\nEasy 7-Day Returns\nShop Kurtis Online');
  const [negatives, setNegatives] = useState('free, jobs, wholesale');
  useEffect(() => { api('/simulators/google-ads/scenario/').then(setScenario).catch(e => setErr(errMsg(e))); }, []);
  async function run() {
    setErr('');
    const inputs = {
      daily_budget_inr: budget,
      keywords: keywords.split('\n').filter(Boolean).map(line => {
        const [text, mt] = line.split('|'); return { text: (text || '').trim(), match_type: (mt || 'broad').trim() }; }),
      headlines: headlines.split('\n').filter(Boolean),
      negatives: negatives.split(',').map(s => s.trim()).filter(Boolean),
    };
    try { const r = await post('/simulators/google-ads/submit/',
      { inputs, idempotency_key: `web-sim:${JSON.stringify(inputs)}` }); setResult(r.result); }
    catch (e) { setErr(errMsg(e)); }
  }
  return (<>
    <h2>Google Ads Simulator — Module 06</h2>
    {scenario && <p className="badge-row"><span className="badge">{scenario.label}</span>
      {scenario.business} · Budget ₹{scenario.budget_inr_30d}/30 days · {scenario.conversion} · AOV ₹{scenario.aov_inr}</p>}
    <div className="card">
      <label>Daily budget (₹)<input type="number" value={budget} onChange={e => setBudget(Number(e.target.value))} /></label>
      <label>Keywords (one per line: text|exact/phrase/broad)<textarea rows={4} value={keywords} onChange={e => setKeywords(e.target.value)} /></label>
      <label>Headlines (one per line, aim 5+)<textarea rows={5} value={headlines} onChange={e => setHeadlines(e.target.value)} /></label>
      <label>Negative keywords (comma separated)<input value={negatives} onChange={e => setNegatives(e.target.value)} /></label>
      {err && <p className="error">{err}</p>}
      <button className="primary big" onClick={run}>Run simulation</button>
    </div>
    {result && <div className="card"><h3>Simulated Results</h3>
      <div className="stats">
        <div><span>Quality</span><strong>{result.quality_score}/100</strong></div>
        <div><span>Spend 30d</span><strong>₹{result.spend_30d_inr}</strong></div>
        <div><span>CPC</span><strong>₹{result.cpc_inr}</strong></div>
        <div><span>Clicks</span><strong>{result.clicks}</strong></div>
        <div><span>Orders</span><strong>{result.orders}</strong></div>
        <div><span>Revenue</span><strong>₹{result.revenue_inr}</strong></div>
        <div><span>CPA</span><strong>{result.cpa_inr ? `₹${result.cpa_inr}` : '—'}</strong></div>
        <div><span>Mastery eligible</span><strong>{result.mastery_eligible ? 'Yes ✓' : 'No'}</strong></div>
      </div>
      {result.critical_failures?.length > 0 && <p className="error">Critical failures: {result.critical_failures.join(', ')}</p>}
      <p className="hint">{result.label}. Same inputs always give the same result.</p></div>}
  </>);
}

function LeaderboardPage({ user, setUser }: { user: User; setUser: (u: User) => void }) {
  const [rows, setRows] = useState<any[] | null>(null); const [err, setErr] = useState('');
  const load = () => api('/progress/leaderboard/').then(setRows).catch(e => setErr(errMsg(e)));
  useEffect(() => { load(); }, []);
  async function toggle() {
    try { setUser(await patch('/auth/me/', { leaderboard_opt_in: !user.leaderboard_opt_in })); load(); }
    catch (e) { setErr(errMsg(e)); }
  }
  return (<><h2>Leaderboard (opt-in only)</h2>
    <label className="choice"><input type="checkbox" checked={user.leaderboard_opt_in} onChange={toggle} />
      Show me on the leaderboard</label>
    {err && <p className="error">{err}</p>}
    {!rows ? <p>Loading…</p> : rows.length === 0 ? <p>No students opted in yet.</p> :
      <table><thead><tr><th>#</th><th>Student</th><th>XP</th></tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}><td>{i + 1}</td><td>{r.username}</td><td>{r.xp}</td></tr>)}</tbody></table>}
  </>);
}

function StaffPage() {
  const [rows, setRows] = useState<any[] | null>(null); const [err, setErr] = useState(''); const [msg, setMsg] = useState('');
  const load = () => api('/submissions/staff/queue/').then((d: any) => setRows(d.results ?? d)).catch(e => setErr(errMsg(e)));
  useEffect(() => { load(); }, []);
  async function review(id: number, status: string) {
    try { await post(`/submissions/${id}/review/`, { status, feedback: 'Reviewed via web UI' });
      setMsg(`Submission ${id} → ${status}`); load(); } catch (e) { setErr(errMsg(e)); }
  }
  return (<><h2>Staff Review Queue</h2><p className="hint">You see only submissions from students assigned to you (admin sees all).</p>
    {msg && <p className="ok">{msg}</p>}{err && <p className="error">{err}</p>}
    {!rows ? <p>Loading…</p> : rows.length === 0 ? <p>No pending submissions.</p> :
      rows.map((s: any) => <div className="card" key={s.id}>
        <strong>#{s.id}</strong> {s.student} — assignment {s.assignment_id} — {s.status}
        <p>{s.text}</p>
        <button className="primary" onClick={() => review(s.id, 'approved')}>Approve</button>{' '}
        <button onClick={() => review(s.id, 'revision_requested')}>Request revision</button></div>)}
  </>);
}
