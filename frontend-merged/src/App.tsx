import { useEffect, useState } from 'react';
import { api, post, patch, ApiError, clearTokens, setTokens, getToken, API, getCertificate, simulatorBestMap, type User, type ModuleSummary, type Certificate } from './api';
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
import ContentLab from './tools/ContentLab';
import ScenarioFlow, { SIMULATORS } from './ScenarioFlow';

type Page = 'dashboard' | 'map' | 'assignments' | 'simulations' | 'profile' | 'tutor' | 'module' | 'assessment' | 'certificate' | 'simulator' | 'taglab' | 'ga4lab' | 'maillab' | 'posterteach' | 'whatslab' | 'crmlab' | 'sociallab' | 'aichat' | 'aiimage' | 'aicompare' | 'promptstudio' | 'prompteval' | 'promptcatalogue' | 'promptlibrary' | 'agentbuilder' | 'modelconfig' | 'workflowbuilder' | 'apitester' | 'aianalytics' | 'crmagent' | 'agentmonitor' | 'agentsecurity' | 'certpath' | 'certexam' | 'brandlab' | 'sitelab' | 'seolab' | 'metalab' | 'capstonelab' | 'contentlab' | 'leaderboard' | 'staff';

function errMsg(e: unknown) { return e instanceof Error ? e.message : 'Something went wrong'; }

/** First module number a simulator belongs to ("M06/M09" -> 6, "M14B" -> 14).
 *  Certification tools have no module number and stay open. */
function simModuleNo(module: string): number | null {
  const m = module.match(/M(\d+)/i);
  return m ? parseInt(m[1], 10) : null;
}

/** Simulator cards/nav in module order M01..M18, certification last.
 *  Copy only — SIMULATORS itself (ScenarioFlow) is not modified. */
const SORTED_SIMULATORS = [...SIMULATORS].sort((a, b) =>
  (simModuleNo(a.module) ?? 99) - (simModuleNo(b.module) ?? 99));

const pad = (n: number) => String(n).padStart(2, '0');

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  const [page, setPage] = useState<Page>('dashboard');
  const [moduleNo, setModuleNo] = useState(1);
  const [health, setHealth] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [mods, setMods] = useState<ModuleSummary[] | null>(null);
  const [modsErr, setModsErr] = useState('');

  useEffect(() => {
    fetch(`${API}/health/`).then(r => r.json()).then(d => setHealth(d.status)).catch(() => setHealth('down'));
    if (!getToken()) { setChecking(false); return; }
    api<User>('/auth/me/').then(setUser).catch(() => clearTokens()).finally(() => setChecking(false));
  }, []);

  // Module progress drives the Continue CTA, sidebar locks and card states.
  // Refresh whenever the student lands back on a summary page.
  useEffect(() => {
    if (!user || !['dashboard','map','assignments','simulations','profile','tutor','certificate','leaderboard'].includes(page)) return;
    api<ModuleSummary[]>('/curriculum/modules/')
      .then(m => { setMods(m); setModsErr(''); })
      .catch(e => setModsErr(errMsg(e)));
  }, [user, page]);

  if (checking) return <div className="center"><p>Loading LASAK EDU…</p></div>;
  if (!user) return <AuthPage health={health} onLogin={setUser} />;

  const go = (p: Page) => { setPage(p); setMenuOpen(false); };
  const goModule = (n: number) => { setModuleNo(n); go('module'); };
  const fullBleed = !['dashboard','map','assignments','simulations','profile','tutor','module','assessment','certificate','leaderboard','staff'].includes(page);
  const isStaff = ['staff', 'faculty', 'college_admin', 'admin'].includes(user.role);
  const nextMod = mods?.find(m => m.status !== 'mastered' && m.status !== 'locked')
    ?? mods?.find(m => m.status !== 'mastered');
  const allMastered = !!mods && mods.length > 0 && mods.every(m => m.status === 'mastered');
  const simLocked = (module: string) => {
    const n = simModuleNo(module);
    if (n === null || !mods) return false; // certification open; unknown = open
    return mods.find(m => m.number === n)?.status === 'locked';
  };

  return (
    <div className="layout">
      <aside className={menuOpen ? 'open' : ''}>
        <div className="side-head">
          <h1>LASAK EDU</h1>
          <button className="menu-btn" aria-expanded={menuOpen} aria-label="Open menu"
            onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? '✕ Close' : '☰ Menu'}</button>
        </div>
        <div className="side-body">
          <p className="sub">Digital Marketing<br />with AI Agents</p>
          <nav>
            <button className={page === 'dashboard' ? 'active' : ''} onClick={() => go('dashboard')}>🏠 Dashboard</button>
            <button className={page === 'map' ? 'active' : ''} onClick={() => go('map')}>🗺️ World Map</button>
            <button className={page === 'assignments' ? 'active' : ''} onClick={() => go('assignments')}>📝 Assignments</button>
            <button className={page === 'simulations' ? 'active' : ''} onClick={() => go('simulations')}>🎮 Simulations</button>
            <button className={page === 'profile' ? 'active' : ''} onClick={() => go('profile')}>👤 Profile</button>
            <button className={page === 'tutor' ? 'active' : ''} onClick={() => go('tutor')}>🤖 Tutor</button>
            {allMastered
              ? <button className={page === 'certificate' ? 'active' : ''} onClick={() => go('certificate')}>🎓 My Certificate</button>
              : nextMod && <button onClick={() => goModule(nextMod.number)}>▶ Continue: Module {pad(nextMod.number)}</button>}
            <button className={page === 'leaderboard' ? 'active' : ''} onClick={() => go('leaderboard')}>🏆 Leaderboard</button>
            <div className="nav-section">CERTIFICATION</div>
            <button className={page === 'certificate' ? 'active' : ''} onClick={() => go('certificate')}>🎓 Course Certificate</button>
            <button className={page === 'certpath' ? 'active' : ''} onClick={() => go('certpath')}>Certification Path &amp; Badges</button>
            <button className={page === 'certexam' ? 'active' : ''} onClick={() => go('certexam')}>Certification Practice Exam</button>
            {isStaff && <button className={page === 'staff' ? 'active' : ''} onClick={() => go('staff')}>Staff Review Queue</button>}
            <details className="sim-nav">
              <summary>All simulators ({SORTED_SIMULATORS.length})</summary>
              {SORTED_SIMULATORS.map(sim => {
                const locked = simLocked(sim.module);
                return (
                  <button key={sim.id} disabled={locked}
                    className={page === sim.id ? 'active' : ''}
                    title={locked ? `Locked — unlocks with Module ${pad(simModuleNo(sim.module) ?? 0)}` : sim.label}
                    onClick={() => go(sim.id as Page)}>
                    {locked ? '🔒 ' : ''}{sim.module} · {sim.label}
                  </button>);
              })}
            </details>
          </nav>
          <div className="userbox">
            <strong>{user.email}</strong><span>{user.role}</span>
            <button onClick={() => { clearTokens(); setUser(null); setMods(null); }}>Logout</button>
          </div>
        </div>
      </aside>
      <main className={fullBleed ? 'fullbleed' : ''}>
        {page === 'dashboard' && <Dashboard mods={mods} modsErr={modsErr} onOpen={goModule}
          onOpenSim={(p: string) => go(p as Page)} onCertificate={() => go('certificate')} />}
        {page === 'map' && <MapPage mods={mods} onOpen={goModule} onOpenSim={(p:string)=>go(p as Page)} />}
        {page === 'assignments' && <AssignmentsPage mods={mods} onOpen={goModule} onOpenSim={(p:string)=>go(p as Page)} />}
        {page === 'simulations' && <SimulationsPage mods={mods} onOpenSim={(p:string)=>go(p as Page)} />}
        {page === 'profile' && <ProfilePage user={user} mods={mods} onCertificate={()=>go('certificate')} />}
        {page === 'tutor' && <TutorPage onOpenSim={(p:string)=>go(p as Page)} />}
        {page === 'module' && <ModulePage n={moduleNo} onAssess={() => go('assessment')} onBack={() => go('dashboard')} />}
        {page === 'assessment' && <AssessmentPage n={moduleNo} passScore={mods?.find(m => m.number === moduleNo)?.boss_pass_score}
          onBack={() => go('dashboard')} />}
        {page === 'certificate' && <CertificatePage user={user} mods={mods}
          onBack={() => go('dashboard')} onOpen={goModule} onOpenSim={(p: string) => go(p as Page)} />}
        {page === 'simulator' && <ScenarioFlow id="simulator" userId={user.id} onHome={() => go('dashboard')}><AdLab /></ScenarioFlow>}
        {page === 'taglab' && <ScenarioFlow id="taglab" userId={user.id} onHome={() => go('dashboard')}><TagLab /></ScenarioFlow>}
        {page === 'ga4lab' && <ScenarioFlow id="ga4lab" userId={user.id} onHome={() => go('dashboard')}><Ga4Lab /></ScenarioFlow>}
        {page === 'maillab' && <ScenarioFlow id="maillab" userId={user.id} onHome={() => go('dashboard')}><MailLab /></ScenarioFlow>}
        {page === 'posterteach' && <ScenarioFlow id="posterteach" userId={user.id} onHome={() => go('dashboard')}><PosterTeach /></ScenarioFlow>}
        {page === 'whatslab' && <ScenarioFlow id="whatslab" userId={user.id} onHome={() => go('dashboard')}><WhatsLab /></ScenarioFlow>}
        {page === 'crmlab' && <ScenarioFlow id="crmlab" userId={user.id} onHome={() => go('dashboard')}><CrmLab /></ScenarioFlow>}
        {page === 'sociallab' && <ScenarioFlow id="sociallab" userId={user.id} onHome={() => go('dashboard')}><SocialLab /></ScenarioFlow>}
        {page === 'aichat' && <ScenarioFlow id="aichat" userId={user.id} onHome={() => go('dashboard')}><AiChatAssistant /></ScenarioFlow>}
        {page === 'aiimage' && <ScenarioFlow id="aiimage" userId={user.id} onHome={() => go('dashboard')}><AiImageWorkspace /></ScenarioFlow>}
        {page === 'aicompare' && <ScenarioFlow id="aicompare" userId={user.id} onHome={() => go('dashboard')}><AiToolCompare /></ScenarioFlow>}
        {page === 'promptstudio' && <ScenarioFlow id="promptstudio" userId={user.id} onHome={() => go('dashboard')}><PromptStudio /></ScenarioFlow>}
        {page === 'prompteval' && <ScenarioFlow id="prompteval" userId={user.id} onHome={() => go('dashboard')}><PromptEval /></ScenarioFlow>}
        {page === 'promptcatalogue' && <ScenarioFlow id="promptcatalogue" userId={user.id} onHome={() => go('dashboard')}><PromptCatalogue /></ScenarioFlow>}
        {page === 'promptlibrary' && <ScenarioFlow id="promptlibrary" userId={user.id} onHome={() => go('dashboard')}><PromptLibrary /></ScenarioFlow>}
        {page === 'agentbuilder' && <ScenarioFlow id="agentbuilder" userId={user.id} onHome={() => go('dashboard')}><AgentBuilder /></ScenarioFlow>}
        {page === 'modelconfig' && <ScenarioFlow id="modelconfig" userId={user.id} onHome={() => go('dashboard')}><ModelConfig /></ScenarioFlow>}
        {page === 'workflowbuilder' && <ScenarioFlow id="workflowbuilder" userId={user.id} onHome={() => go('dashboard')}><WorkflowBuilder /></ScenarioFlow>}
        {page === 'apitester' && <ScenarioFlow id="apitester" userId={user.id} onHome={() => go('dashboard')}><ApiTester /></ScenarioFlow>}
        {page === 'aianalytics' && <ScenarioFlow id="aianalytics" userId={user.id} onHome={() => go('dashboard')}><AiAnalytics /></ScenarioFlow>}
        {page === 'crmagent' && <ScenarioFlow id="crmagent" userId={user.id} onHome={() => go('dashboard')}><CrmAgent /></ScenarioFlow>}
        {page === 'agentmonitor' && <ScenarioFlow id="agentmonitor" userId={user.id} onHome={() => go('dashboard')}><AgentMonitor /></ScenarioFlow>}
        {page === 'agentsecurity' && <ScenarioFlow id="agentsecurity" userId={user.id} onHome={() => go('dashboard')}><AgentSecurity /></ScenarioFlow>}
        {page === 'certpath' && <ScenarioFlow id="certpath" userId={user.id} onHome={() => go('dashboard')}><CertPath /></ScenarioFlow>}
        {page === 'certexam' && <ScenarioFlow id="certexam" userId={user.id} onHome={() => go('dashboard')}><CertExam /></ScenarioFlow>}
        {page === 'brandlab' && <ScenarioFlow id="brandlab" userId={user.id} onHome={() => go('dashboard')}><BrandLab /></ScenarioFlow>}
        {page === 'sitelab' && <ScenarioFlow id="sitelab" userId={user.id} onHome={() => go('dashboard')}><SiteLab /></ScenarioFlow>}
        {page === 'seolab' && <ScenarioFlow id="seolab" userId={user.id} onHome={() => go('dashboard')}><SeoLab /></ScenarioFlow>}
        {page === 'metalab' && <ScenarioFlow id="metalab" userId={user.id} onHome={() => go('dashboard')}><MetaLab /></ScenarioFlow>}
        {page === 'contentlab' && <ScenarioFlow id="contentlab" userId={user.id} onHome={() => go('dashboard')}><ContentLab /></ScenarioFlow>}
        {page === 'capstonelab' && <ScenarioFlow id="capstonelab" userId={user.id} onHome={() => go('dashboard')}><CapstoneLab /></ScenarioFlow>}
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
      // Register API accepts email, password and college_name only (no name field).
      if (mode === 'register') await post('/auth/register/', { email, password, college_name: college });
      const tokens = await post('/auth/login/', { email, password });
      setTokens(tokens.access, tokens.refresh);
      onLogin(await api<User>('/auth/me/'));
    } catch (ex) { setErr(errMsg(ex)); } finally { setBusy(false); }
  }
  return (
    <div className="center">
      <form className="card auth" onSubmit={submit}>
        <h1>LASAK EDU</h1>
        <p>Digital Marketing with AI Agents — 18 modules, simulated practice.</p>
        <p className="hint">Learn by doing: short lessons, guided practice in simulated tools,
          then the same task on your own. No real accounts or ad spend.</p>
        {health === 'down' && <p className="error">We can't reach the course right now — please try again in a few minutes.</p>}
        <label>Email<input value={email} onChange={e => setEmail(e.target.value)} required type="email" autoComplete="email" placeholder="you@example.com" /></label>
        <label>Password<input value={password} onChange={e => setPassword(e.target.value)} required type="password"
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'} /></label>
        {mode === 'register' && <label>College <span className="hint">(optional)</span>
          <input value={college} onChange={e => setCollege(e.target.value)} placeholder="Your college name (you can skip this)" /></label>}
        {err && <p className="error">{err}</p>}
        <button className="primary big auth-submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Login' : 'Register & Login'}</button>
        <button type="button" className="link" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
          {mode === 'login' ? 'New student? Register' : 'Already registered? Login'}</button>
      </form>
    </div>
  );
}

function useCertificate() {
  const [cert, setCert] = useState<Certificate | null>(null);
  const [certLoaded, setCertLoaded] = useState(false);
  useEffect(() => {
    let live = true;
    getCertificate().then(c => { if (live) { setCert(c); setCertLoaded(true); } });
    return () => { live = false; };
  }, []);
  return { cert, certLoaded };
}


const PDF_MODULES:[number,string,string,string][]=[
[1,'Brand Setup & Market Research','Mini Marketing Strategy','brandlab'],[2,'Website & Landing Page','Audit & Redesign Landing Page','sitelab'],
[3,'SEO','Keyword & On-Page SEO Plan','seolab'],[4,'Content Marketing','Content Plan & Lead Magnet','contentlab'],
[5,'Social Media Marketing','Social Launch Plan','sociallab'],[6,'Google Ads','Search Campaign ₹20,000','simulator'],
[7,'Meta Ads','Lead Campaign ₹15,000','metalab'],[8,'Email, WhatsApp & Leads','Lead Nurturing Journey','maillab'],
[9,'GA4 Analytics','GA4 Demo Analysis','ga4lab'],[10,'AI Fundamentals','AI Tools & Fact-Check','aichat'],
[11,'Prompt Engineering','Marketing Prompt Library','promptlibrary'],[12,'AI Agent Fundamentals','Design First AI Agent','agentbuilder'],
[13,'AI Agents for Marketing','Manual Agent Simulation','workflowbuilder'],[14,'Workflow Automation','Automated Marketing Workflow','workflowbuilder'],
[15,'Analytics Agent','Weekly Report Agent','aianalytics'],[16,'CRM Agent','AI Lead Management','crmagent'],
[17,'Security & Responsible Automation','Security & Risk Plan','agentsecurity'],[18,'Final Capstone','Capstone Submission','capstonelab']];

function Dashboard({ mods, modsErr, onOpen, onOpenSim, onCertificate }: {
  mods: ModuleSummary[] | null; modsErr: string;
  onOpen: (n: number) => void; onOpenSim: (p: string) => void; onCertificate: () => void;
}) {
  const { cert } = useCertificate();
  if (modsErr && !mods) return <p className="error">{modsErr}</p>;
  if (!mods) return <p>Loading your course…</p>;

  const mastered = mods.filter(m => m.status === 'mastered').length;
  const total = mods.length;
  const allDone = total > 0 && mastered === total;
  const nextMod = mods.find(m => m.status !== 'mastered' && m.status !== 'locked')
    ?? mods.find(m => m.status !== 'mastered');
  const best = simulatorBestMap(cert);
  const phaseLabels: Record<number, string> = {
    1: 'Digital Marketing Execution', 2: 'AI-Powered Marketing',
    3: 'AI Agent Development & Automation', 4: 'Final Practical Capstone',
  };
  const phases = [...new Set(mods.map(m => m.phase))].sort((a, b) => a - b);
  // Badges from the certificate service when available; otherwise honest
  // phase-completion badges derived from real module progress.
  const badges = cert?.badges?.length ? cert.badges : phases.map(p => ({
    id: `phase-${p}`, label: `Phase ${p} complete`,
    earned: mods.filter(m => m.phase === p).every(m => m.status === 'mastered'),
  }));
  const earnedBadges = badges.filter(b => b.earned);

  return (<>
    {allDone ? (
      <section className="card hero celebrate">
        <h2>🎉 Course complete — {mastered}/{total} modules mastered!</h2>
        <p>You finished every module of Digital Marketing with AI Agents. Your certificate,
          XP and badges are ready.</p>
        <button className="primary big hero-cta" onClick={onCertificate}>🎓 View my certificate</button>
        <button className="big hero-alt" onClick={() => onOpenSim('certpath')}>Certification Path &amp; Badges</button>
      </section>
    ) : nextMod && (
      <section className="card hero">
        <p className="hero-kicker">{mastered === 0 ? 'Start here — your first mission' : 'Your next mission'}</p>
        <h2>Module {pad(nextMod.number)}: {nextMod.title}</h2>
        <button className="primary big hero-cta" onClick={() => onOpen(nextMod.number)}>
          ▶ Continue: Module {pad(nextMod.number)} — {nextMod.title}
        </button>
        <ol className="order-steps">
          <li><strong>1 · Lessons</strong><span>Learn the idea, answer the check</span></li>
          <li><strong>2 · Practice</strong><span>Guided simulator with Milo</span></li>
          <li><strong>3 · Actual</strong><span>New business, no guide</span></li>
          <li><strong>4 · Boss</strong><span>Score ≥{nextMod.boss_pass_score ?? 70} to unlock next</span></li>
        </ol>
        <p className="hint">Always in this order: lessons first, then guided practice, then the
          actual scenario on your own — finish with the boss assessment.</p>
      </section>
    )}

    <section className="card xp-card" aria-label="Your progress">
      <div className="stats">
        <div><span>⭐ Total XP</span><strong>{cert ? cert.xp : '—'}</strong></div>
        <div><span>Modules mastered</span><strong>{mastered}/{total}</strong></div>
        <div><span>Chapters completed</span><strong>{cert ? cert.chapters_completed : '—'}</strong></div>
        <div><span>🏅 Badges earned</span><strong>{earnedBadges.length}/{badges.length}</strong></div>
      </div>
      <div className="badge-row">
        {badges.map(b => (
          <span key={b.id} className={`badge-chip${b.earned ? ' earned' : ''}`}>
            {b.earned ? '🏅' : '🔒'} {b.label}
          </span>))}
      </div>
      {!cert && <p className="hint">XP and chapter totals appear here once your progress syncs.</p>}
      {cert?.eligible && !allDone && (
        <button className="primary" onClick={onCertificate}>🎓 Your certificate is ready — view it</button>)}
    </section>

    <h2>Course Map — {mastered}/{total} mastered</h2>
    <div className="progress"><div style={{ width: `${total ? (mastered / total) * 100 : 0}%` }} /></div>
    <p className="hint">Master a module (boss score ≥70) to unlock the next one and its simulators.</p>
    {phases.map(phase => (
      <section key={phase}><h3>Phase {phase}{phaseLabels[phase] ? ` — ${phaseLabels[phase]}` : ''}</h3><div className="grid">
        {mods.filter(m => m.phase === phase).map(m => (
          <button key={m.number} className={`mod ${m.status}`} disabled={m.status === 'locked'} onClick={() => onOpen(m.number)}>
            <strong>Module {pad(m.number)}</strong><span>{m.title}</span>
            <em>{m.status === 'locked' ? '🔒 Locked' : m.status === 'mastered' ? `✓ Mastered (${m.best_score})` : '▶ Active — tap to continue'}</em>
          </button>))}
      </div></section>))}

    <h2>Original PDF Course Map — 18 Modules</h2><p className="hint">One practice brand carried M01→M18. Each module task opens its simulator lab.</p><div className="sim-cards">{PDF_MODULES.map(([n,title,task,sim])=><button key={n} className="sim-card" onClick={()=>onOpenSim(sim)}><em>M{pad(n)}</em><strong>{title}</strong><span>{task}</span><em>▶ Open lab</em></button>)}</div>
    <h3>Simulators — Practice Scenario → Guided Tool → Actual Scenario (No Guide)</h3>
    <p className="hint">In module order. A simulator opens when its module unlocks; certification tools are always open.</p>
    <div className="sim-cards">
      {SORTED_SIMULATORS.map(sim => {
        const n = simModuleNo(sim.module);
        const mod = n === null ? undefined : mods.find(m => m.number === n);
        const locked = mod?.status === 'locked';
        const bestScore = best[sim.id];
        const done = bestScore !== undefined || mod?.status === 'mastered';
        return (
          <button key={sim.id} disabled={locked}
            className={`sim-card${locked ? ' locked' : ''}${done && !locked ? ' done' : ''}`}
            onClick={() => onOpenSim(sim.id)}>
            <em>{sim.module}</em><strong>{sim.label}</strong>
            <span>{sim.practice}</span>
            <em>{locked
              ? `🔒 Locked — unlocks with Module ${pad(n ?? 0)}`
              : bestScore !== undefined
                ? `✓ Best score ${bestScore} — Practice again`
                : mod?.status === 'mastered'
                  ? '✓ Module mastered — Practice again'
                  : '▶ Start Practice Scenario'}</em>
          </button>);
      })}
    </div>
  </>);
}


function MapPage({mods,onOpen,onOpenSim}:{mods:ModuleSummary[]|null;onOpen:(n:number)=>void;onOpenSim:(p:string)=>void}){
 const mastered=mods?.filter(m=>m.status==='mastered').length??0;
 return <><h2>🗺️ World Map — 18 Modules</h2><p className="hint">Four phases · one practice brand carried M01→M18 · {mastered}/18 mastered. Locked levels unlock by boss ≥80.</p>
 <div className="world-map">{PDF_MODULES.map(([n,title,task,sim])=>{const m=mods?.find(x=>x.number===n);const locked=m?.status==='locked';return <div key={n} className={`map-node ${m?.status??''}`}>
 <span className="map-dot">{locked?'🔒':m?.status==='mastered'?'✓':n}</span><div><strong>M{pad(n)} · {title}</strong><p>{task}</p>
 <button disabled={locked} onClick={()=>onOpen(n)}>Lessons</button> <button className="primary" disabled={locked} onClick={()=>onOpenSim(sim)}>▶ Lab</button></div></div>})}</div></>;
}
function AssignmentsPage({mods,onOpen,onOpenSim}:{mods:ModuleSummary[]|null;onOpen:(n:number)=>void;onOpenSim:(p:string)=>void}){
 const {cert}=useCertificate(); const best=simulatorBestMap(cert);
 return <><h2>📝 Assignments</h2><p className="hint">Actual Scenario submissions, scores and retry — one route, server graded 80% mastery.</p>
 <div className="sim-cards">{PDF_MODULES.map(([n,title,task,sim])=>{const m=mods?.find(x=>x.number===n);return <button key={n} className="sim-card" disabled={m?.status==='locked'} onClick={()=>onOpenSim(sim)}>
 <em>M{pad(n)} · {m?.status??'active'}</em><strong>{task}</strong><span>{title}</span><em>{best[sim]!==undefined?`Best ${best[sim]} — retry`:'▶ Start assignment lab'}</em></button>})}</div></>;
}
function SimulationsPage({mods,onOpenSim}:{mods:ModuleSummary[]|null;onOpenSim:(p:string)=>void}){
 const {cert}=useCertificate(); const best=simulatorBestMap(cert);
 return <><h2>🎮 Simulations</h2><p className="hint">Practice Scenario with Milo → Actual Scenario fresh, no guide. /simulate placement inside shell.</p>
 <div className="sim-cards">{SORTED_SIMULATORS.map(sim=>{const n=simModuleNo(sim.module);const locked=n!==null&&mods?.find(m=>m.number===n)?.status==='locked';
 return <button key={sim.id} disabled={locked} className={`sim-card${locked?' locked':''}`} onClick={()=>onOpenSim(sim.id)}><em>{sim.module}</em><strong>{sim.label}</strong><span>{sim.practice}</span><em>{locked?'🔒 Locked':best[sim.id]!==undefined?`✓ Best ${best[sim.id]}`:'▶ Start Practice'}</em></button>})}</div></>;
}
function ProfilePage({user,mods,onCertificate}:{user:User;mods:ModuleSummary[]|null;onCertificate:()=>void}){
 const {cert}=useCertificate(); const mastered=mods?.filter(m=>m.status==='mastered').length??0;
 const skills=['SEO','Content','Social','Google Ads','Meta Ads','Analytics','AI Agents'];
 const badges=cert?.badges?.length?cert.badges:[{id:'first',label:'First Steps',earned:mastered>0},{id:'cap',label:'Capstone Champion',earned:mastered>=18}];
 return <><h2>👤 Profile</h2><section className="card profile-head"><div className="avatar">{user.email.slice(0,2).toUpperCase()}</div>
 <div><strong>{user.email}</strong><p>{user.role} · Digital Marketing with AI Agents</p><span className="xp-pill">⭐ {cert?.xp??0} XP · Lv {1+Math.floor((cert?.xp??0)/500)}</span></div></section>
 <section className="card"><div className="stats"><div><span>Total XP</span><strong>{cert?.xp??'—'}</strong></div><div><span>Modules</span><strong>{mastered}/18</strong></div>
 <div><span>Chapters</span><strong>{cert?.chapters_completed??'—'}</strong></div><div><span>Badges</span><strong>{badges.filter(b=>b.earned).length}/{badges.length}</strong></div></div>
 <div className="badge-row">{badges.map(b=><span key={b.id} className={`badge-chip${b.earned?' earned':''}`}>{b.earned?'🏅':'🔒'} {b.label}</span>)}</div></section>
 <section className="card"><h3>Skill Scores</h3>{skills.map((s,i)=><div key={s} className="skill-row"><span>{s}</span><div className="progress"><div style={{width:`${Math.min(100,mastered*6+i*2)}%`}}/></div><em>{Math.min(100,mastered*6+i*2)}%</em></div>)}
 <p className="hint">Skill evidence updates from simulator Actual scores and boss mastery.</p><button className="primary" onClick={onCertificate}>🎓 Certificates</button></section></>;
}
function TutorPage({onOpenSim}:{onOpenSim:(p:string)=>void}){
 const [q,setQ]=useState(''); const [a,setA]=useState('');
 return <><h2>🤖 AI Tutor</h2><section className="card"><p><strong>Milo says:</strong> Practice help only — Actual Scenario stays unguided so mastery is real.</p>
 <label>Ask about a module task<input value={q} onChange={e=>setQ(e.target.value)} placeholder="e.g. How do I choose keywords?"/></label>
 <button className="primary" onClick={()=>setA(q?`Start with the practice brand, do one micro-action in the simulator, check the result, then improve. For “${q}”, open the related lab and follow Milo step by step.`:'Type a question first.')}>Ask Milo</button>
 {a&&<p className="ok">{a}</p>}<div className="badge-row"><button onClick={()=>onOpenSim('brandlab')}>M01 Brand Lab</button><button onClick={()=>onOpenSim('simulator')}>Google Ads Lab</button><button onClick={()=>onOpenSim('workflowbuilder')}>Agent Workflow Lab</button></div></section></>;
}

function CertificatePage({ user, mods, onBack, onOpen, onOpenSim }: {
  user: User; mods: ModuleSummary[] | null;
  onBack: () => void; onOpen: (n: number) => void; onOpenSim: (p: string) => void;
}) {
  const { cert, certLoaded } = useCertificate();
  if (!certLoaded || !mods) return <p>Loading your certificate…</p>;

  const mastered = mods.filter(m => m.status === 'mastered').length;
  const total = mods.length;
  const eligible = cert ? cert.eligible : (total > 0 && mastered === total);
  const nextMod = mods.find(m => m.status !== 'mastered' && m.status !== 'locked');

  if (!eligible) return (<>
    <button className="no-print" onClick={onBack}>← Dashboard</button>
    <h2>🎓 Course Certificate</h2>
    <div className="card">
      <p><strong>Not yet — {cert?.modules_mastered ?? mastered}/{total} modules mastered.</strong></p>
      <div className="progress"><div style={{ width: `${total ? ((cert?.modules_mastered ?? mastered) / total) * 100 : 0}%` }} /></div>
      <p className="hint">Master all {total} modules (boss score ≥70 each) and your certificate
        will appear here, ready to print or save as PDF.</p>
      {cert && <p>⭐ XP so far: <strong>{cert.xp}</strong> · Chapters completed: <strong>{cert.chapters_completed}</strong></p>}
      {nextMod && <button className="primary big" onClick={() => onOpen(nextMod.number)}>
        ▶ Continue: Module {pad(nextMod.number)} — {nextMod.title}</button>}
    </div>
  </>);

  const best = simulatorBestMap(cert);
  const bestRows = SORTED_SIMULATORS.filter(s => best[s.id] !== undefined)
    .map(s => ({ label: `${s.module} · ${s.label}`, score: best[s.id] }));
  const earned = (cert?.badges ?? []).filter(b => b.earned);

  return (<>
    <div className="no-print cert-actions">
      <button onClick={onBack}>← Dashboard</button>
      <button className="primary" onClick={() => window.print()}>🖨 Print / Save as PDF</button>
      <button onClick={() => onOpenSim('certexam')}>Certification Practice Exam</button>
    </div>
    <div className="certificate">
      <p className="cert-brand">LASAK EDU</p>
      <h2>Certificate of Completion</h2>
      <p>This is to certify that</p>
      <p className="cert-name">{cert?.student_email || user.email}</p>
      <p>has completed the <strong>Digital Marketing with AI Agents</strong> course
        ({cert?.modules_mastered ?? mastered}/{total} modules mastered
        {cert ? `, ${cert.chapters_completed} chapters completed, ${cert.xp} XP earned` : ''}).</p>
      {earned.length > 0 && <p>Badges earned: {earned.map(b => `🏅 ${b.label}`).join(' · ')}</p>}
      {bestRows.length > 0 && (
        <div className="cert-scores">
          <strong>Best simulator scores</strong>
          <ul>{bestRows.map(r => <li key={r.label}>{r.label}: {r.score}</li>)}</ul>
        </div>)}
      {cert?.career_summary && <p className="cert-career">{cert.career_summary}</p>}
      <p className="cert-date">{cert?.issued_date
        ? `Issued: ${cert.issued_date}`
        : 'Certificate details shown from your course progress.'}</p>
      <p className="cert-honest">LASAK EDU simulated practice course: all tools, businesses,
        budgets and results in this course are simulated for learning. This certificate records
        completion of that practice course; it is not an accredited qualification and does not
        claim certification by Google, Meta or any other platform.</p>
    </div>
  </>);
}

/* ---------------- Lessons ---------------- */

type LessonSection = { label: string; text: string };
type ParsedLesson = { sections: LessonSection[]; question: string; answer: string };

const SECTION_RE = /^(What it is|Why it matters|Example|Do it in simulator(?:\s*\([^)]*\))?|Do it|Common mistake|Check yourself|Remember)\s*:\s*/i;

/** Split a lesson body ("What it is: …\nWhy it matters: …\nCheck yourself: Q? Answer: A")
 *  into readable sections. All original text is kept. */
function parseLesson(body: string): ParsedLesson {
  const sections: LessonSection[] = [];
  for (const rawLine of String(body || '').split(/\n+/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const m = line.match(SECTION_RE);
    if (m) sections.push({ label: m[1], text: line.slice(m[0].length).trim() });
    else if (sections.length) sections[sections.length - 1].text += `\n${line}`;
    else sections.push({ label: 'Lesson', text: line });
  }
  let question = ''; let answer = '';
  const check = sections.find(s => /^check yourself/i.test(s.label));
  if (check) {
    const parts = check.text.split(/\bAnswer\s*:\s*/i);
    question = (parts[0] || '').trim();
    answer = parts.slice(1).join('Answer: ').trim();
  }
  return { sections: sections.filter(s => !/^check yourself/i.test(s.label)), question, answer };
}

const STOPWORDS = new Set(('the a an and or of to in on for with is are be by at from as it its this that ' +
  'you your we our they their them then than so such into over under before after when what why how ' +
  'can will would should not no yes one two all any each more most other some only own same too very').split(' '));

function answerKeywords(answer: string): string[] {
  const words = answer.toLowerCase().replace(/[^a-z0-9₹\s-]/g, ' ').split(/\s+/)
    .filter(w => (w.length >= 4 || /\d/.test(w)) && !STOPWORDS.has(w));
  return [...new Set(words)];
}

/** Keyword-match a student's typed answer against the lesson's answer.
 *  Returns matched/total; pass needs a fair share of the key ideas. */
function checkAnswer(input: string, answer: string): { matched: number; total: number; needed: number; pass: boolean } {
  const keywords = answerKeywords(answer);
  const text = ` ${input.toLowerCase().replace(/[^a-z0-9₹\s-]/g, ' ')} `;
  const matched = keywords.filter(k =>
    text.includes(` ${k} `) || text.includes(` ${k}s `) || (k.length >= 6 && text.includes(k.slice(0, 6)))).length;
  const needed = keywords.length <= 2 ? keywords.length
    : Math.min(4, Math.max(2, Math.ceil(keywords.length * 0.34)));
  return { matched, total: keywords.length, needed, pass: keywords.length > 0 && matched >= needed };
}

function LessonCheck({ lessonId, question, answer, onCorrect }: {
  lessonId: number; question: string; answer: string; onCorrect: (id: number) => void;
}) {
  const [input, setInput] = useState('');
  const [state, setState] = useState<'idle' | 'wrong' | 'correct'>('idle');
  const [feedback, setFeedback] = useState('');
  const [revealed, setRevealed] = useState(false);
  const [hinted, setHinted] = useState(false);
  const keywords = answerKeywords(answer);

  function submit() {
    const r = checkAnswer(input, answer);
    if (r.pass) {
      setState('correct');
      setFeedback('✓ Correct — well done. This check is complete.');
      onCorrect(lessonId);
    } else {
      setState('wrong');
      setFeedback(`Not yet — you covered ${r.matched} of the key ideas (need about ${r.needed}). ` +
        'Add the missing idea in your own words and try again.');
    }
  }

  return (
    <div className={`lesson-check ${state}`}>
      <h4>✍️ Check yourself</h4>
      <p>{question}</p>
      <label>Your answer (in your own words)
        <input value={input} disabled={state === 'correct'}
          onChange={e => { setInput(e.target.value); if (state === 'wrong') setState('idle'); }}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); submit(); } }}
          placeholder="Type the key idea here…" />
      </label>
      <div className="check-actions">
        <button className="primary" disabled={state === 'correct' || !input.trim()} onClick={submit}>
          {state === 'correct' ? '✓ Answered correctly' : 'Check my answer'}</button>
        {state !== 'correct' && <>
          <button type="button" onClick={() => setHinted(!hinted)}>{hinted ? 'Hide hint' : '💡 Hint'}</button>
          <button type="button" onClick={() => setRevealed(!revealed)}>{revealed ? 'Hide answer' : 'Reveal answer'}</button>
        </>}
      </div>
      {hinted && state !== 'correct' && (
        <p className="hint">Hint: your answer should mention ideas like
          {' '}<strong>{keywords.slice(0, 3).join(', ')}</strong>.</p>)}
      {feedback && <p className={state === 'correct' ? 'ok' : 'error'}>{feedback}</p>}
      {revealed && state !== 'correct' && (
        <p className="revealed-answer"><strong>Answer:</strong> {answer}<br />
          <span className="hint">Now type it in your own words above to unlock “Complete step”.</span></p>)}
    </div>
  );
}

function ModulePage({ n, onAssess, onBack }: { n: number; onAssess: () => void; onBack: () => void }) {
  const [data, setData] = useState<any>(null); const [err, setErr] = useState(''); const [msg, setMsg] = useState('');
  useEffect(() => { setData(null); setErr(''); setMsg(''); api(`/curriculum/modules/${n}/`).then(setData).catch(e => setErr(
    e instanceof ApiError && e.status === 403 ? '🔒 This module is locked. Master the previous module first.' : errMsg(e))); }, [n]);
  if (err) return <><button onClick={onBack}>← Dashboard</button><p className="error">{err}</p></>;
  if (!data) return <p>Loading module…</p>;
  return (<>
    <button onClick={onBack}>← Dashboard</button>
    <h2>Module {data.number}: {data.title}</h2>
    <p className="hint">Phase {data.phase} · Boss pass score ≥{data.boss_pass_score ?? 70} ·
      Read each lesson, answer its check, then complete the step for XP.</p>
    {msg && <p className="ok">{msg}</p>}
    {data.topics.map((t: any) => (
      <TopicCard key={t.id} topic={t} onMsg={setMsg} onErr={setErr} />))}
    <button className="primary big" onClick={onAssess}>
      Take Boss Assessment (pass ≥{data.boss_pass_score ?? 70})</button>
  </>);
}

function TopicCard({ topic, onMsg, onErr }: {
  topic: any; onMsg: (m: string) => void; onErr: (m: string) => void;
}) {
  const lessons = (topic.lessons ?? []).map((l: any) => ({ ...l, parsed: parseLesson(l.body) }));
  const checkIds = lessons.filter((l: any) => l.parsed.question && l.parsed.answer).map((l: any) => l.id);
  const [correct, setCorrect] = useState<Set<number>>(new Set());
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const remaining = checkIds.filter((id: number) => !correct.has(id)).length;

  async function complete() {
    setBusy(true);
    try {
      const r = await post('/progress/steps/complete/', { topic_id: topic.id, step: 'learn' });
      setDone(true);
      onMsg(`Step completed ✓ Total XP: ${r.xp_total}${r.new ? '' : ' (already counted)'}`);
    } catch (e) { onErr(errMsg(e)); } finally { setBusy(false); }
  }

  return (
    <div className="card topic">
      <h3>{topic.title}</h3>
      {lessons.map((l: any) => (
        <article className="lesson" key={l.id}>
          <h4 className="lesson-title">{l.title}</h4>
          {l.parsed.sections.map((s: LessonSection, i: number) => (
            <section key={i} className={`lesson-section ${s.label.toLowerCase().replace(/[^a-z]+/g, '-')}`}>
              <h5>{s.label}</h5>
              {/^do it/i.test(s.label) && /\b1\)/.test(s.text)
                ? <ol>{s.text.split(/\s*\d+\)\s*/).filter(Boolean).map((step: string, j: number) =>
                    <li key={j}>{step.trim()}</li>)}</ol>
                : s.text.split(/\n+/).map((p: string, j: number) => <p key={j}>{p}</p>)}
            </section>))}
          {l.parsed.question && l.parsed.answer && (
            <LessonCheck lessonId={l.id} question={l.parsed.question} answer={l.parsed.answer}
              onCorrect={id => setCorrect(prev => new Set(prev).add(id))} />)}
        </article>))}
      {(topic.activities ?? []).map((a: any) => (
        <p key={a.id} className="activity">🎯 Activity: {a.title} (+{a.xp} XP)</p>))}
      <button className="primary" disabled={done || busy || remaining > 0} onClick={complete}>
        {done ? '✓ Step completed'
          : remaining > 0
            ? `Answer ${remaining} check${remaining > 1 ? 's' : ''} above to complete (+10 XP)`
            : busy ? 'Saving…' : 'Complete step (+10 XP)'}
      </button>
    </div>
  );
}

function AssessmentPage({ n, passScore, onBack }: { n: number; passScore?: number; onBack: () => void }) {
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
  const pass = result?.pass_score ?? passScore ?? 70;
  const answered = qs.filter(q => answers[String(q.id)] !== undefined).length;
  return (<>
    <button onClick={onBack}>← Dashboard</button><h2>Module {n} Boss Assessment</h2>
    <p className="hint"><strong>{qs.length} question{qs.length === 1 ? '' : 's'}</strong> ·
      Pass score <strong>≥{pass}/100</strong> to master this module and unlock the next.
      Scored on the server — correct answers are never sent to your browser.</p>
    <div className="progress" aria-label={`${answered} of ${qs.length} answered`}>
      <div style={{ width: `${qs.length ? (answered / qs.length) * 100 : 0}%` }} /></div>
    <p className="hint">Answered {answered}/{qs.length}</p>
    {qs.map((q, i) => (
      <div className="card" key={q.id}><strong>{i + 1} of {qs.length}. {q.text}</strong>
        {q.choices.map((c: string, ci: number) => (
          <label className="choice" key={ci}><input type="radio" name={`q${q.id}`}
            checked={answers[String(q.id)] === ci}
            onChange={() => setAnswers({ ...answers, [String(q.id)]: ci })} /> {c}</label>))}
      </div>))}
    {!result && <button className="primary big" disabled={answered < qs.length} onClick={submit}>
      {answered < qs.length ? `Answer all ${qs.length} questions to submit (${answered}/${qs.length})` : 'Submit assessment'}</button>}
    {result && <div className="card"><h3>{result.passed ? '🎉 Passed!' : 'Not yet — try again'}</h3>
      <p>Score: <strong>{result.score}/100</strong> (pass ≥{result.pass_score})</p>
      {result.passed
        ? <><p>Module mastered — the next module is unlocked on the dashboard.</p>
            <button className="primary" onClick={onBack}>← Back to Dashboard</button></>
        : <button className="primary" onClick={() => { setResult(null); setAnswers({}); }}>Try again</button>}
    </div>}
  </>);
}

function LeaderboardPage({ user, setUser }: { user: User; setUser: (u: User) => void }) {
  const [rows, setRows] = useState<any[] | null>(null); const [err, setErr] = useState('');
  const { cert } = useCertificate();
  const load = () => api('/progress/leaderboard/').then(setRows).catch(e => setErr(errMsg(e)));
  useEffect(() => { load(); }, []);
  async function toggle() {
    try { setUser(await patch('/auth/me/', { leaderboard_opt_in: !user.leaderboard_opt_in })); load(); }
    catch (e) { setErr(errMsg(e)); }
  }
  const myRank = rows ? rows.findIndex(r => r.username === user.username) : -1;
  return (<><h2>🏆 Leaderboard (opt-in only)</h2>
    <div className="card">
      <p>⭐ Your XP: <strong>{cert ? cert.xp : '—'}</strong>
        {myRank >= 0 ? <> · Your rank: <strong>#{myRank + 1}</strong> of {rows!.length}</>
          : user.leaderboard_opt_in
            ? ' · You are opted in — your rank appears here once XP is recorded.'
            : ' · You are not on the board yet.'}</p>
      <label className="choice"><input type="checkbox" checked={user.leaderboard_opt_in} onChange={toggle} />
        Show me on the leaderboard</label>
      <p className="hint">Only students who tick this box appear. Your email is never shown.</p>
    </div>
    {err && <p className="error">{err}</p>}
    {!rows ? <p>Loading…</p> : rows.length === 0 ? (
      <div className="card empty-state">
        <h3>No students on the board yet</h3>
        <p>Nobody has opted in so far. Tick “Show me on the leaderboard” above to be the first —
          XP from lessons, practice and boss assessments decides the ranking.</p>
      </div>) :
      <table><thead><tr><th>#</th><th>Student</th><th>XP</th></tr></thead>
      <tbody>{rows.map((r, i) => (
        <tr key={i} className={r.username === user.username ? 'me' : ''}>
          <td>{i + 1}</td><td>{r.username}{r.username === user.username ? ' (you)' : ''}</td><td>{r.xp}</td></tr>))}</tbody></table>}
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
