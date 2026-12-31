import { useEffect, useState } from 'react';
import { api, post, patch, ApiError, clearTokens, setTokens, getToken, API, type User, type ModuleSummary } from './api';
import AdLab from './AdLab';
import TagLab from './TagLab';
import Ga4Lab from './Ga4Lab';
import MailLab from './MailLab';
import PosterTeach from './PosterTeach';
import WhatsLab from './WhatsLab';
import CrmLab from './CrmLab';
import SocialLab from './SocialLab';
import AiChatAssistant from './tools/AiChatAssistant';
import AiImageWorkspace from './tools/AiImageWorkspace';
import AiToolCompare from './tools/AiToolCompare';
import PromptStudio from './tools/PromptStudio';
import PromptEval from './tools/PromptEval';
import PromptCatalogue from './tools/PromptCatalogue';
import PromptLibrary from './tools/PromptLibrary';
import AgentBuilder from './tools/AgentBuilder';
import ModelConfig from './tools/ModelConfig';
import WorkflowBuilder from './tools/WorkflowBuilder';
import ApiTester from './tools/ApiTester';
import AiAnalytics from './tools/AiAnalytics';
import CrmAgent from './tools/CrmAgent';
import AgentMonitor from './tools/AgentMonitor';
import AgentSecurity from './tools/AgentSecurity';
import CertPath from './tools/CertPath';
import CertExam from './tools/CertExam';
import BrandLab from './tools/BrandLab';
import SiteLab from './tools/SiteLab';
import SeoLab from './tools/SeoLab';
import MetaLab from './tools/MetaLab';
import CapstoneLab from './tools/CapstoneLab';
import ScenarioFlow, { SIMULATORS } from './ScenarioFlow';

type Page = 'dashboard' | 'module' | 'assessment' | 'simulator' | 'taglab' | 'ga4lab' | 'maillab' | 'posterteach' | 'whatslab' | 'crmlab' | 'sociallab' | 'aichat' | 'aiimage' | 'aicompare' | 'promptstudio' | 'prompteval' | 'promptcatalogue' | 'promptlibrary' | 'agentbuilder' | 'modelconfig' | 'workflowbuilder' | 'apitester' | 'aianalytics' | 'crmagent' | 'agentmonitor' | 'agentsecurity' | 'certpath' | 'certexam' | 'brandlab' | 'sitelab' | 'seolab' | 'metalab' | 'capstonelab' | 'leaderboard' | 'staff';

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
  const fullBleed = !['dashboard','module','assessment','leaderboard','staff'].includes(page);
  const isStaff = ['staff', 'faculty', 'college_admin', 'admin'].includes(user.role);

  return (
    <div className="layout">
      <aside>
        <h1>LASAK EDU</h1>
        <p className="sub">Digital Marketing<br />with AI Agents</p>
        <nav>
          <button className={page === 'dashboard' ? 'active' : ''} onClick={() => setPage('dashboard')}>Dashboard</button>
          <button className={page === 'brandlab' ? 'active' : ''} onClick={() => setPage('brandlab')}>M01 · BrandLab Simulator</button>
          <button className={page === 'sitelab' ? 'active' : ''} onClick={() => setPage('sitelab')}>M02 · SiteLab Simulator</button>
          <button className={page === 'seolab' ? 'active' : ''} onClick={() => setPage('seolab')}>M03 · SeoLab Simulator</button>
          <button className={page === 'simulator' ? 'active' : ''} onClick={() => setPage('simulator')}>AdLab Simulator</button>
          <button className={page === 'taglab' ? 'active' : ''} onClick={() => setPage('taglab')}>TagLab Simulator</button>
          <button className={page === 'ga4lab' ? 'active' : ''} onClick={() => setPage('ga4lab')}>GA4 Lab Simulator</button>
          <button className={page === 'maillab' ? 'active' : ''} onClick={() => setPage('maillab')}>MailLab Simulator</button>
          <button className={page === 'posterteach' ? 'active' : ''} onClick={() => setPage('posterteach')}>Poster Design Teaching</button>
          <button className={page === 'whatslab' ? 'active' : ''} onClick={() => setPage('whatslab')}>WhatsLab Simulator</button>
          <button className={page === 'crmlab' ? 'active' : ''} onClick={() => setPage('crmlab')}>CrmLab Simulator</button>
          <button className={page === 'sociallab' ? 'active' : ''} onClick={() => setPage('sociallab')}>SocialLab Simulator</button>
          <button className={page === 'metalab' ? 'active' : ''} onClick={() => setPage('metalab')}>M07 · MetaLab Simulator</button>
          <button className={page === 'aichat' ? 'active' : ''} onClick={() => setPage('aichat')}>M10 · AI Chat Assistant</button>
          <button className={page === 'aiimage' ? 'active' : ''} onClick={() => setPage('aiimage')}>M10 · AI Image Workspace</button>
          <button className={page === 'aicompare' ? 'active' : ''} onClick={() => setPage('aicompare')}>M10 · AI Tool Comparison</button>
          <button className={page === 'promptstudio' ? 'active' : ''} onClick={() => setPage('promptstudio')}>M11 · Prompt Studio</button>
          <button className={page === 'prompteval' ? 'active' : ''} onClick={() => setPage('prompteval')}>M11 · Prompt Testing & Eval</button>
          <button className={page === 'promptcatalogue' ? 'active' : ''} onClick={() => setPage('promptcatalogue')}>M11 · Prompt Catalogue</button>
          <button className={page === 'promptlibrary' ? 'active' : ''} onClick={() => setPage('promptlibrary')}>M11 · My Prompt Library</button>
          <button className={page === 'agentbuilder' ? 'active' : ''} onClick={() => setPage('agentbuilder')}>M12 · AI Agent Builder</button>
          <button className={page === 'modelconfig' ? 'active' : ''} onClick={() => setPage('modelconfig')}>M12 · Model Configuration</button>
          <button className={page === 'workflowbuilder' ? 'active' : ''} onClick={() => setPage('workflowbuilder')}>M13 · Workflow Automation Builder</button>
          <button className={page === 'apitester' ? 'active' : ''} onClick={() => setPage('apitester')}>M13 · API & Webhook Tester</button>
          <button className={page === 'aianalytics' ? 'active' : ''} onClick={() => setPage('aianalytics')}>M14A · AI Analytics & Reporting</button>
          <button className={page === 'crmagent' ? 'active' : ''} onClick={() => setPage('crmagent')}>M14B · AI CRM Agent</button>
          <button className={page === 'agentmonitor' ? 'active' : ''} onClick={() => setPage('agentmonitor')}>M14C · Agent Monitoring & Logs</button>
          <button className={page === 'agentsecurity' ? 'active' : ''} onClick={() => setPage('agentsecurity')}>M14C · Agent Security & Approvals</button>
          <button className={page === 'capstonelab' ? 'active' : ''} onClick={() => setPage('capstonelab')}>M15 · Capstone Workspace</button>
          <div className="nav-section">CERTIFICATION</div>
          <button className={page === 'certpath' ? 'active' : ''} onClick={() => setPage('certpath')}>Certification Path & Badges</button>
          <button className={page === 'certexam' ? 'active' : ''} onClick={() => setPage('certexam')}>Certification Practice Exam</button>
          <button className={page === 'leaderboard' ? 'active' : ''} onClick={() => setPage('leaderboard')}>Leaderboard</button>
          {isStaff && <button className={page === 'staff' ? 'active' : ''} onClick={() => setPage('staff')}>Staff Review Queue</button>}
        </nav>
        <div className="userbox">
          <strong>{user.email}</strong><span>{user.role}</span>
          <span className={health === 'ok' ? 'ok' : 'bad'}>Backend: {health || '…'}</span>
          <button onClick={() => { clearTokens(); setUser(null); }}>Logout</button>
        </div>
      </aside>
      <main className={fullBleed ? 'fullbleed' : ''}>
        {page === 'dashboard' && <Dashboard onOpen={goModule} onOpenSim={(p: string) => setPage(p as Page)} />}
        {page === 'module' && <ModulePage n={moduleNo} onAssess={() => setPage('assessment')} onBack={() => setPage('dashboard')} />}
        {page === 'assessment' && <AssessmentPage n={moduleNo} onBack={() => setPage('dashboard')} />}
        {page === 'simulator' && <ScenarioFlow id="simulator" userId={user.id} onHome={() => setPage('dashboard')}><AdLab /></ScenarioFlow>}
        {page === 'taglab' && <ScenarioFlow id="taglab" userId={user.id} onHome={() => setPage('dashboard')}><TagLab /></ScenarioFlow>}
        {page === 'ga4lab' && <ScenarioFlow id="ga4lab" userId={user.id} onHome={() => setPage('dashboard')}><Ga4Lab /></ScenarioFlow>}
        {page === 'maillab' && <ScenarioFlow id="maillab" userId={user.id} onHome={() => setPage('dashboard')}><MailLab /></ScenarioFlow>}
        {page === 'posterteach' && <ScenarioFlow id="posterteach" userId={user.id} onHome={() => setPage('dashboard')}><PosterTeach /></ScenarioFlow>}
        {page === 'whatslab' && <ScenarioFlow id="whatslab" userId={user.id} onHome={() => setPage('dashboard')}><WhatsLab /></ScenarioFlow>}
        {page === 'crmlab' && <ScenarioFlow id="crmlab" userId={user.id} onHome={() => setPage('dashboard')}><CrmLab /></ScenarioFlow>}
        {page === 'sociallab' && <ScenarioFlow id="sociallab" userId={user.id} onHome={() => setPage('dashboard')}><SocialLab /></ScenarioFlow>}
        {page === 'aichat' && <ScenarioFlow id="aichat" userId={user.id} onHome={() => setPage('dashboard')}><AiChatAssistant /></ScenarioFlow>}
        {page === 'aiimage' && <ScenarioFlow id="aiimage" userId={user.id} onHome={() => setPage('dashboard')}><AiImageWorkspace /></ScenarioFlow>}
        {page === 'aicompare' && <ScenarioFlow id="aicompare" userId={user.id} onHome={() => setPage('dashboard')}><AiToolCompare /></ScenarioFlow>}
        {page === 'promptstudio' && <ScenarioFlow id="promptstudio" userId={user.id} onHome={() => setPage('dashboard')}><PromptStudio /></ScenarioFlow>}
        {page === 'prompteval' && <ScenarioFlow id="prompteval" userId={user.id} onHome={() => setPage('dashboard')}><PromptEval /></ScenarioFlow>}
        {page === 'promptcatalogue' && <ScenarioFlow id="promptcatalogue" userId={user.id} onHome={() => setPage('dashboard')}><PromptCatalogue /></ScenarioFlow>}
        {page === 'promptlibrary' && <ScenarioFlow id="promptlibrary" userId={user.id} onHome={() => setPage('dashboard')}><PromptLibrary /></ScenarioFlow>}
        {page === 'agentbuilder' && <ScenarioFlow id="agentbuilder" userId={user.id} onHome={() => setPage('dashboard')}><AgentBuilder /></ScenarioFlow>}
        {page === 'modelconfig' && <ScenarioFlow id="modelconfig" userId={user.id} onHome={() => setPage('dashboard')}><ModelConfig /></ScenarioFlow>}
        {page === 'workflowbuilder' && <ScenarioFlow id="workflowbuilder" userId={user.id} onHome={() => setPage('dashboard')}><WorkflowBuilder /></ScenarioFlow>}
        {page === 'apitester' && <ScenarioFlow id="apitester" userId={user.id} onHome={() => setPage('dashboard')}><ApiTester /></ScenarioFlow>}
        {page === 'aianalytics' && <ScenarioFlow id="aianalytics" userId={user.id} onHome={() => setPage('dashboard')}><AiAnalytics /></ScenarioFlow>}
        {page === 'crmagent' && <ScenarioFlow id="crmagent" userId={user.id} onHome={() => setPage('dashboard')}><CrmAgent /></ScenarioFlow>}
        {page === 'agentmonitor' && <ScenarioFlow id="agentmonitor" userId={user.id} onHome={() => setPage('dashboard')}><AgentMonitor /></ScenarioFlow>}
        {page === 'agentsecurity' && <ScenarioFlow id="agentsecurity" userId={user.id} onHome={() => setPage('dashboard')}><AgentSecurity /></ScenarioFlow>}
        {page === 'certpath' && <ScenarioFlow id="certpath" userId={user.id} onHome={() => setPage('dashboard')}><CertPath /></ScenarioFlow>}
        {page === 'certexam' && <ScenarioFlow id="certexam" userId={user.id} onHome={() => setPage('dashboard')}><CertExam /></ScenarioFlow>}
        {page === 'brandlab' && <ScenarioFlow id="brandlab" userId={user.id} onHome={() => setPage('dashboard')}><BrandLab /></ScenarioFlow>}
        {page === 'sitelab' && <ScenarioFlow id="sitelab" userId={user.id} onHome={() => setPage('dashboard')}><SiteLab /></ScenarioFlow>}
        {page === 'seolab' && <ScenarioFlow id="seolab" userId={user.id} onHome={() => setPage('dashboard')}><SeoLab /></ScenarioFlow>}
        {page === 'metalab' && <ScenarioFlow id="metalab" userId={user.id} onHome={() => setPage('dashboard')}><MetaLab /></ScenarioFlow>}
        {page === 'capstonelab' && <ScenarioFlow id="capstonelab" userId={user.id} onHome={() => setPage('dashboard')}><CapstoneLab /></ScenarioFlow>}
        {page === 'leaderboard' && <LeaderboardPage user={user} setUser={setUser} />}
        {page === 'staff' && <StaffPage />}
      </main>
    </div>
  );
}

function AuthPage({ health, onLogin }: { health: string; onLogin: (u: User) => void }) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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
        <h1>LASAK EDU</h1><p>Digital Marketing with AI Agents — 15 modules, simulated practice.</p>
        <p className={health === 'ok' ? 'ok' : 'bad'}>Backend {health === 'ok' ? 'connected ✓' : health === 'down' ? 'not reachable — start Django on port 8000' : 'checking…'}</p>
        <label>Email<input value={email} onChange={e => setEmail(e.target.value)} required type="email" /></label>
        <label>Password<input value={password} onChange={e => setPassword(e.target.value)} required type="password" /></label>
        {mode === 'register' && <label>College<input value={college} onChange={e => setCollege(e.target.value)} /></label>}
        {err && <p className="error">{err}</p>}
        <button className="primary" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Login' : 'Register & Login'}</button>
        <button type="button" className="link" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
          {mode === 'login' ? 'New student? Register' : 'Already registered? Login'}</button>
      </form>
    </div>
  );
}

function Dashboard({ onOpen, onOpenSim }: { onOpen: (n: number) => void; onOpenSim: (p: string) => void }) {
  const [mods, setMods] = useState<ModuleSummary[] | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => { api<ModuleSummary[]>('/curriculum/modules/').then(setMods).catch(e => setErr(errMsg(e))); }, []);
  if (err) return <p className="error">{err}</p>;
  if (!mods) return <p>Loading course map…</p>;
  const mastered = mods.filter(m => m.status === 'mastered').length;
  const total = mods.length;
  const phaseLabels: Record<number, string> = {
    1: 'Digital Marketing Execution', 2: 'AI-Powered Marketing',
    3: 'AI Agent Development & Automation', 4: 'Final Practical Capstone',
  };
  const phases = [...new Set(mods.map(m => m.phase))].sort((a, b) => a - b);
  return (<>
    <h2>Course Map — {mastered}/{total} mastered</h2>
    <div className="progress"><div style={{ width: `${total ? (mastered / total) * 100 : 0}%` }} /></div>
    <p className="hint">Master a module (boss score ≥70) to unlock the next. Work through the lessons, then take the boss assessment.</p>
    <h3>Simulators — Practice Scenario → Guided Tool → Actual Scenario (No Guide)</h3>
    <div className="sim-cards">
      {SIMULATORS.map(sim => (
        <button key={sim.id} className="sim-card" onClick={() => onOpenSim(sim.id)}>
          <em>{sim.module}</em><strong>{sim.label}</strong>
          <span>{sim.practice}</span><em>▶ Start Practice Scenario</em>
        </button>))}
    </div>
    {phases.map(phase => (
      <section key={phase}><h3>Phase {phase}{phaseLabels[phase] ? ` — ${phaseLabels[phase]}` : ''}</h3><div className="grid">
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
    <h2>Module {data.number}: {data.title}</h2>
    <p className="hint">Phase {data.phase} · Boss pass score ≥{data.boss_pass_score ?? 70}</p>
    {msg && <p className="ok">{msg}</p>}
    {data.topics.map((t: any) => (
      <div className="card" key={t.id}><h3>{t.title}</h3>
        {t.lessons.map((l: any) => <div key={l.id}><strong>{l.title}</strong><p>{l.body}</p></div>)}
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
