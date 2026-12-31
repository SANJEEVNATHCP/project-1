import { useEffect, useMemo, useState } from 'react';
import { api, post } from '../api';
import './certpath.css';
import { emitScenarioProgress, type ScenarioContext } from '../scenario-contract';

/* Certification Path — Google Skills style for OUR digital marketing
   platform: Learn -> Labs -> Skill Badges -> Practice Exam -> Certificate.
   Associate / Professional digital marketing paths, badges earned from
   simulator labs, monthly lab credits, readiness score. Own CertPath
   branding, SIMULATED. API-first with local mirror. */

type PathId = 'associate' | 'professional';
type Workspace = {
  mode: 'guided' | 'independent'; path_id: PathId; enrolled: boolean;
  completed_courses: string[]; completed_labs: string[];
  claimed_badges: string[]; credits_spent: number;
  practice_exam: { attempts: number; best_score: number };
  study_hours_week: number; portfolio_project: boolean; exam_booked: boolean;
};
type Task = { id: number; title: string; xp: number; brief: string;
  criteria: string[]; status?: string };
type Grade = { passed: boolean; xp: number; quality_score: number;
  criteria: { label: string; target: string; achieved: any; met: boolean;
    hint: string }[];
  critical_failures: { code: string; detail: string }[]; feedback: string[] };

const MONTHLY_CREDITS = 35;
const STAGES = [
  { id: 'learn', title: 'Learn', detail: 'Courses and lessons, module by module.' },
  { id: 'labs', title: 'Labs', detail: 'Hands-on simulator labs. Each lab costs credits.' },
  { id: 'badges', title: 'Skill Badges', detail: 'Earned only by completing the labs behind them.' },
  { id: 'exam', title: 'Practice Exam', detail: 'Timed mock. 70%+ means exam-ready pace.' },
  { id: 'certificate', title: 'Certificate', detail: 'Readiness 85+ with badges and a portfolio project.' },
];
const PATHS = [
  { id: 'associate' as PathId, level: 'Associate', title: 'Associate Digital Marketer',
    best_for: 'Students and freshers starting digital marketing jobs',
    exam: '60 questions · 90 minutes · pass 70% (simulated)', validity: '3 years (simulated)' },
  { id: 'professional' as PathId, level: 'Professional', title: 'Professional Digital Marketing Strategist',
    best_for: 'Associate holders running full-funnel campaigns and AI agents',
    exam: '60 questions · 120 minutes · pass 70% (simulated)', validity: '2 years (simulated)' },
];
const COURSES = [
  { id: 'c-foundations', title: 'Digital Marketing Foundations', module: 'M01–M02', path: 'associate', hours: 4 },
  { id: 'c-seo-content', title: 'SEO & Content Marketing', module: 'M03–M04', path: 'associate', hours: 5 },
  { id: 'c-social', title: 'Social Media Marketing', module: 'M05', path: 'associate', hours: 4 },
  { id: 'c-google-ads', title: 'Google Ads Fundamentals', module: 'M06', path: 'associate', hours: 6 },
  { id: 'c-meta-ads', title: 'Meta Ads Fundamentals', module: 'M07', path: 'associate', hours: 5 },
  { id: 'c-email-whatsapp', title: 'Email, WhatsApp & Lead Generation', module: 'M08', path: 'associate', hours: 5 },
  { id: 'c-ga4', title: 'GA4 Analytics & Tag Manager', module: 'M09', path: 'associate', hours: 6 },
  { id: 'c-ai-prompt', title: 'AI Marketing Tools & Prompt Development', module: 'M10–M11', path: 'professional', hours: 6 },
  { id: 'c-agents', title: 'AI Agent Development & Workflow Automation', module: 'M12–M13', path: 'professional', hours: 8 },
  { id: 'c-analytics-agent', title: 'Analytics, CRM & Reporting Agents', module: 'M14A–M14B', path: 'professional', hours: 7 },
  { id: 'c-security', title: 'AI Security, Approvals & Governance', module: 'M14C', path: 'professional', hours: 4 },
  { id: 'c-capstone', title: 'Capstone: Complete AI-Powered Digital Marketing Project', module: 'M15', path: 'professional', hours: 10 },
];
const LABS = [
  { id: 'lab-adlab', title: 'AdLab: Launch a Search Campaign', tool: 'AdLab Simulator', credits: 7, path: 'associate' },
  { id: 'lab-taglab', title: 'TagLab: Track a Purchase Conversion', tool: 'TagLab Simulator', credits: 6, path: 'associate' },
  { id: 'lab-ga4', title: 'GA4 Lab: Find the Funnel Leak', tool: 'GA4 Lab Simulator', credits: 6, path: 'associate' },
  { id: 'lab-maillab', title: 'MailLab: Welcome + Cart Recovery Flow', tool: 'MailLab Simulator', credits: 5, path: 'associate' },
  { id: 'lab-whatslab', title: 'WhatsLab: Template Broadcast Safely', tool: 'WhatsLab Simulator', credits: 5, path: 'associate' },
  { id: 'lab-sociallab', title: 'SocialLab: 30-Day Content Calendar', tool: 'SocialLab Simulator', credits: 5, path: 'associate' },
  { id: 'lab-crmlab', title: 'CrmLab: Score and Assign 120 Leads', tool: 'CrmLab Simulator', credits: 6, path: 'professional' },
  { id: 'lab-prompt', title: 'Prompt Studio: Build a Tested Prompt Set', tool: 'Prompt Engineering Studio', credits: 5, path: 'professional' },
  { id: 'lab-agent', title: 'Agent Builder: Lead Qualification Agent', tool: 'AI Agent Builder', credits: 7, path: 'professional' },
  { id: 'lab-workflow', title: 'Workflow Builder: Lead-to-CRM Automation', tool: 'Visual Workflow Builder', credits: 7, path: 'professional' },
  { id: 'lab-monitor', title: 'Agent Monitor: Fix a Failing Agent Run', tool: 'Agent Monitoring & Logs', credits: 6, path: 'professional' },
  { id: 'lab-security', title: 'Agent Security: Approvals & Kill Switch', tool: 'Agent Security Dashboard', credits: 6, path: 'professional' },
];
const BADGES = [
  { id: 'badge-paid-search', title: 'Paid Search Practitioner', labs: ['lab-adlab', 'lab-taglab'], path: 'associate' },
  { id: 'badge-analytics', title: 'Marketing Analytics Practitioner', labs: ['lab-ga4', 'lab-taglab'], path: 'associate' },
  { id: 'badge-lifecycle', title: 'Lifecycle Marketing Practitioner', labs: ['lab-maillab', 'lab-whatslab'], path: 'associate' },
  { id: 'badge-social', title: 'Social Media Practitioner', labs: ['lab-sociallab'], path: 'associate' },
  { id: 'badge-crm-agent', title: 'CRM & Lead Agent Builder', labs: ['lab-crmlab', 'lab-agent'], path: 'professional' },
  { id: 'badge-automation', title: 'Marketing Automation Builder', labs: ['lab-workflow', 'lab-prompt'], path: 'professional' },
  { id: 'badge-agent-ops', title: 'AI Agent Operations & Safety', labs: ['lab-monitor', 'lab-security'], path: 'professional' },
];
const labTitle = (id: string) => LABS.find(l => l.id === id)?.title || id;

const STARTER: Workspace = {
  mode: 'guided', path_id: 'associate', enrolled: true,
  completed_courses: ['c-foundations'], completed_labs: [],
  claimed_badges: [], credits_spent: 0,
  practice_exam: { attempts: 0, best_score: 0 },
  study_hours_week: 5, portfolio_project: false, exam_booked: false,
};
const LOCAL_TASKS: Task[] = [
  { id: 1, xp: 50, title: 'Enrol and start learning', brief: 'Pick the Associate path, enrol, complete first 2 courses.', criteria: ['Enrolled', '2+ courses'] },
  { id: 2, xp: 60, title: 'Spend credits on labs', brief: 'Complete 3 labs inside 35 monthly credits. Badge labs first.', criteria: ['3+ labs', 'Credits in budget'] },
  { id: 3, xp: 70, title: 'Earn your first skill badge', brief: 'Complete both labs behind one badge and claim it.', criteria: ['1+ badge earned', 'Badge claimed'] },
  { id: 4, xp: 80, title: 'Pass a practice exam', brief: 'Timed practice exam, score 70%+.', criteria: ['Attempted', 'Best 70%+'] },
  { id: 5, xp: 120, title: 'Certificate ready capstone', brief: 'All path courses + labs, 3+ badges, practice 80%+, portfolio, readiness 85+.', criteria: ['All courses', 'All labs', '3+ badges', 'Practice 80%+', 'Portfolio', 'Readiness 85+'] },
];

function compute(ws: Workspace) {
  const pathCourses = COURSES.filter(c => c.path === ws.path_id);
  const pathLabs = LABS.filter(l => l.path === ws.path_id);
  const pathBadges = BADGES.filter(b => b.path === ws.path_id);
  const earned = BADGES.filter(b => b.labs.every(l => ws.completed_labs.includes(l))).map(b => b.id);
  const parts = {
    learn: Math.round(25 * pathCourses.filter(c => ws.completed_courses.includes(c.id)).length / pathCourses.length),
    labs: Math.round(30 * pathLabs.filter(l => ws.completed_labs.includes(l.id)).length / pathLabs.length),
    badges: Math.round(15 * pathBadges.filter(b => earned.includes(b.id)).length / pathBadges.length),
    practice_exam: Math.round(20 * ws.practice_exam.best_score / 100),
    consistency: (ws.study_hours_week >= 5 ? 5 : ws.study_hours_week >= 3 ? 3 : ws.study_hours_week > 0 ? 1 : 0)
      + (ws.portfolio_project ? 5 : 0),
  };
  const score = Math.min(100, Object.values(parts).reduce((a, b) => a + b, 0));
  const crit: { code: string; detail: string }[] = [];
  const fake = ws.claimed_badges.filter(b => !earned.includes(b));
  if (fake.length) crit.push({ code: 'fake_badge_claim', detail: 'Badge claimed without completing its labs. Badges are earned in labs, never claimed first.' });
  if (ws.credits_spent > MONTHLY_CREDITS) crit.push({ code: 'credits_overspent', detail: `Credits overspent: ${ws.credits_spent}/${MONTHLY_CREDITS}. Plan labs inside the monthly budget.` });
  if (ws.exam_booked && score < 60) crit.push({ code: 'exam_booked_not_ready', detail: 'Exam booked below 60 readiness. Finish labs and a 70%+ practice exam first.' });
  const assocLabs = LABS.filter(l => l.path === 'associate' && ws.completed_labs.includes(l.id)).length;
  if (ws.path_id === 'professional' && assocLabs < 3) crit.push({ code: 'professional_without_foundation', detail: 'Professional path needs Associate foundation: complete at least 3 Associate labs first.' });
  if (ws.completed_labs.length && !ws.completed_courses.length) crit.push({ code: 'labs_without_learn', detail: 'Labs attempted with zero courses learned. Learn first, then practise.' });
  const stageDone: Record<string, boolean> = {
    learn: pathCourses.every(c => ws.completed_courses.includes(c.id)),
    labs: pathLabs.every(l => ws.completed_labs.includes(l.id)),
    badges: pathBadges.every(b => earned.includes(b.id)),
    exam: ws.practice_exam.best_score >= 70,
    certificate: score >= 85 && !crit.length,
  };
  return { parts, score, crit, earned, stageDone, pathCourses, pathLabs, pathBadges,
    verdict: score >= 85 ? 'Certificate ready' : score >= 70 ? 'Almost ready — polish weak stage'
      : score >= 50 ? 'On track' : score >= 25 ? 'Building foundation' : 'Just started' };
}

function localGrade(taskId: number, ws: Workspace): Grade {
  const r = compute(ws);
  const c = (label: string, target: string, achieved: any, met: boolean, hint: string) =>
    ({ label, target, achieved, met, hint });
  const checks: Record<number, Grade['criteria']> = {
    1: [c('Enrolled', 'yes', ws.enrolled, ws.enrolled, 'Choose Associate and enrol.'),
      c('Courses completed', '2+', ws.completed_courses.length, ws.completed_courses.length >= 2, 'Finish Foundations + one more.')],
    2: [c('Labs completed', '3+', ws.completed_labs.length, ws.completed_labs.length >= 3, 'AdLab, TagLab, GA4 Lab.'),
      c('Credits within budget', `≤${MONTHLY_CREDITS}`, ws.credits_spent, ws.credits_spent <= MONTHLY_CREDITS, 'Plan credits first.')],
    3: [c('Badges earned from labs', '1+', r.earned.length, r.earned.length >= 1, 'Both labs behind one badge.'),
      c('Badge claimed', '1+', ws.claimed_badges.length, ws.claimed_badges.length >= 1, 'Claim the earned badge.')],
    4: [c('Practice attempts', '1+', ws.practice_exam.attempts, ws.practice_exam.attempts >= 1, 'Start practice exam.'),
      c('Best practice score', '70%+', ws.practice_exam.best_score, ws.practice_exam.best_score >= 70, 'Revise and retry.')],
    5: [c('Path courses done', 'all', r.pathCourses.filter(x => ws.completed_courses.includes(x.id)).length,
        r.pathCourses.every(x => ws.completed_courses.includes(x.id)), 'Finish every course.'),
      c('Path labs done', 'all', r.pathLabs.filter(x => ws.completed_labs.includes(x.id)).length,
        r.pathLabs.every(x => ws.completed_labs.includes(x.id)), 'Complete every lab.'),
      c('Badges earned', '3+', r.earned.length, r.earned.length >= 3, 'Badge labs first.'),
      c('Practice best', '80%+', ws.practice_exam.best_score, ws.practice_exam.best_score >= 80, 'Mock until stable.'),
      c('Portfolio project', 'done', ws.portfolio_project, ws.portfolio_project, 'Ship capstone campaign.'),
      c('Readiness 85+, zero criticals', '85+ / 0', `${r.score} / ${r.crit.length}`,
        r.score >= 85 && !r.crit.length, 'Raise weakest stage.')],
  };
  const rows = checks[taskId];
  const passed = rows.every(x => x.met) && !r.crit.length;
  const task = LOCAL_TASKS.find(t => t.id === taskId)!;
  return { passed, xp: passed ? task.xp : 0, quality_score: r.score,
    criteria: rows, critical_failures: r.crit,
    feedback: passed ? ['Task passed. Next stage unlocked.'] : ['Fix the unmet criteria above.'] };
}

const SECTIONS = [
  { id: 'path', label: 'Certification Path' },
  { id: 'learn', label: '1 · Learn' },
  { id: 'labs', label: '2 · Labs & Credits' },
  { id: 'badges', label: '3 · Skill Badges' },
  { id: 'exam', label: '4 · Exam & Certificate' },
  { id: 'tasks', label: 'Student Tasks' },
] as const;
type Section = typeof SECTIONS[number]['id'];
/* Guide evidence: actions the student really performed this guided
   attempt. Persisted under the attempt-scoped key so a remount keeps
   honest progress, while STARTER prefill (enrolled, 1 course) and any
   restored workspace alone tick nothing. */
type GuideActions = { enrolled: boolean; courses: string[]; labs: string[];
  claimedBadges: string[]; readinessChecked: boolean };

export default function CertPath({ scenario }: { scenario?: ScenarioContext } = {}) {
  const actual = scenario?.mode === 'actual';
  const draftKey = scenario ? scenario.storageKey('draft') : null;
  const fresh: Workspace = { mode: actual ? 'independent' : 'guided',
    path_id: 'associate', enrolled: false,
    completed_courses: [], completed_labs: [], claimed_badges: [],
    credits_spent: 0, practice_exam: { attempts: 0, best_score: 0 },
    study_hours_week: 0, portfolio_project: false, exam_booked: false };
  const [ws, setWs] = useState<Workspace>(() => {
    try {
      const saved = localStorage.getItem(draftKey || 'certpath-ws');
      if (saved) { const d = JSON.parse(saved);
        if (!actual && JSON.stringify({ ...fresh, ...d }) === JSON.stringify(STARTER)) return fresh;
        return { ...fresh, ...d }; }
    } catch { /* ignore */ }
    return fresh;
  });
  const [section, setSection] = useState<Section>('path');
  const [tasks, setTasks] = useState<Task[]>(LOCAL_TASKS);
  const [passed, setPassed] = useState<number[]>(() => {
    if (scenario) return [];
    try { return JSON.parse(localStorage.getItem('certpath-passed') || '[]'); }
    catch { return []; }
  });
  const [grade, setGrade] = useState<Grade | null>(null);
  const [activeTask, setActiveTask] = useState(1);
  const [notice, setNotice] = useState('');
  const guided = scenario?.mode === 'guided';
  const guideKey = guided ? scenario.storageKey('guide-actions') : null;
  const [guide, setGuide] = useState<GuideActions>(() => {
    try {
      const s = guideKey ? JSON.parse(localStorage.getItem(guideKey) || 'null') : null;
      if (s) return { enrolled: !!s.enrolled,
        courses: Array.isArray(s.courses) ? s.courses : [],
        labs: Array.isArray(s.labs) ? s.labs : [],
        claimedBadges: Array.isArray(s.claimedBadges) ? s.claimedBadges : [],
        readinessChecked: !!s.readinessChecked };
    } catch { /* fresh guide */ }
    return { enrolled: false, courses: [], labs: [], claimedBadges: [],
      readinessChecked: false };
  });
  useEffect(() => {
    if (guideKey) localStorage.setItem(guideKey, JSON.stringify(guide));
  }, [guide, guideKey]);

  const r = useMemo(() => compute(ws), [ws]);
  useEffect(() => { localStorage.setItem(draftKey || 'certpath-ws', JSON.stringify(ws)); }, [ws, draftKey]);
  useEffect(() => { if (!scenario) localStorage.setItem('certpath-passed', JSON.stringify(passed)); }, [passed, scenario]);
  useEffect(() => { scenario?.report({ workspace: ws, score: r.score }); }, [ws, r.score]);

  /* Auto-guide (guided only): each step needs a real action this attempt
     plus the matching live state, so undoing work unticks it.
     1 click a path card to enrol · 2 complete 2 courses yourself
     3 complete 2 labs inside 35 credits · 4 claim an earned badge
     5 after 1-4, open Path breakdown or Exam & Certificate to check
       the readiness score. Emitted on mount too (all false at starter). */
  const guideCourses = guide.courses.filter(id =>
    ws.completed_courses.includes(id) && r.pathCourses.some(c => c.id === id));
  const guideLabs = guide.labs.filter(id => ws.completed_labs.includes(id));
  const claimedEarned = ws.claimed_badges.filter(id => r.earned.includes(id));
  const rawSteps = [
    guide.enrolled && ws.enrolled,
    guideCourses.length >= 2,
    guideLabs.length >= 2 && ws.credits_spent > 0
      && ws.credits_spent <= MONTHLY_CREDITS,
    guide.claimedBadges.some(id => claimedEarned.includes(id)),
    guide.readinessChecked,
  ];
  const stepsDone = rawSteps.map((d, i) => d && rawSteps.slice(0, i).every(Boolean));
  useEffect(() => {
    if (!guided) return;
    const badge = BADGES.find(b => claimedEarned.includes(b.id));
    emitScenarioProgress({ toolId: 'certpath', stepsDone,
      detail: `${stepsDone.filter(Boolean).length}/5 · `
        + `${stepsDone[0] ? `enrolled in ${ws.path_id} path` : 'not enrolled yet'} · `
        + `courses completed by you ${guideCourses.length}/2 (${ws.completed_courses.length} total) · `
        + `labs done by you ${guideLabs.length}/2 · credits ${ws.credits_spent}/${MONTHLY_CREDITS} · `
        + `badge ${badge ? `claimed: ${badge.title}` : 'not claimed'} · `
        + `readiness ${r.score}/100${guide.readinessChecked ? ' checked' : ' not checked yet'}` });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guided, guide, ws, r]);
  useEffect(() => {
    if (actual) return;
    api('/simulators/certpath/tasks/').then((d: any) => {
      if (d?.tasks?.length) {
        setTasks(d.tasks);
        setPassed(d.tasks.filter((t: Task) => t.status === 'passed').map((t: Task) => t.id));
      }
    }).catch(() => { /* local mirror */ });
  }, []);

  const set = (patch: Partial<Workspace>) => { setWs(w => ({ ...w, ...patch })); setGrade(null); };
  const toggleCourse = (id: string) => {
    const turningOn = !ws.completed_courses.includes(id);
    setGuide(g => ({ ...g, courses: turningOn
      ? [...new Set([...g.courses, id])]
      : g.courses.filter(x => x !== id) }));
    set({ completed_courses: turningOn
      ? [...ws.completed_courses, id]
      : ws.completed_courses.filter(x => x !== id) });
  };
  const toggleLab = (lab: typeof LABS[number]) => {
    if (ws.completed_labs.includes(lab.id)) {
      setGuide(g => ({ ...g, labs: g.labs.filter(x => x !== lab.id) }));
      set({ completed_labs: ws.completed_labs.filter(x => x !== lab.id),
        credits_spent: Math.max(0, ws.credits_spent - lab.credits),
        claimed_badges: ws.claimed_badges.filter(b =>
          BADGES.find(x => x.id === b)?.labs.every(l =>
            l === lab.id ? false : ws.completed_labs.includes(l))) });
      return;
    }
    if (ws.credits_spent + lab.credits > MONTHLY_CREDITS) {
      setNotice(`Not enough credits: ${lab.title} costs ${lab.credits}, only ${MONTHLY_CREDITS - ws.credits_spent} left this month.`);
      return;
    }
    setNotice('');
    setGuide(g => ({ ...g, labs: [...new Set([...g.labs, lab.id])] }));
    set({ completed_labs: [...ws.completed_labs, lab.id],
      credits_spent: ws.credits_spent + lab.credits });
  };
  const claimBadge = (id: string) => {
    if (!r.earned.includes(id)) {
      setNotice('Badge not earned yet — complete its labs first. Badges are never claimed first.');
      return;
    }
    setNotice('');
    const turningOn = !ws.claimed_badges.includes(id);
    setGuide(g => ({ ...g, claimedBadges: turningOn
      ? [...new Set([...g.claimedBadges, id])]
      : g.claimedBadges.filter(x => x !== id) }));
    set({ claimed_badges: ws.claimed_badges.includes(id)
      ? ws.claimed_badges.filter(x => x !== id)
      : [...ws.claimed_badges, id] });
  };

  async function gradeTask(taskId: number) {
    setActiveTask(taskId);
    let result: Grade;
    try {
      result = await post('/simulators/certpath/tasks/grade/',
        { task_id: taskId, workspace: ws, attempt_id: `ui-${Date.now()}` });
    } catch { result = localGrade(taskId, ws); }
    setGrade(result);
    if (result.passed) setPassed(p => [...new Set([...p, taskId])]);
  }

  const bar = (value: number, max: number) => (
    <div className="cp-bar"><span style={{ width: `${Math.min(100, 100 * value / max)}%` }} /></div>);

  return (
    <div className="cp-root">
      <div className="cp-main">
        <header className="cp-head">
          <div>
            <h1>Certification Path <span className="cp-sim">SIMULATED</span></h1>
            <p>Learn → Labs → Skill Badges → Practice Exam → Certificate ·
              {scenario ? `${scenario.business.name} · ${scenario.business.city} · ${scenario.business.category}` : 'for our digital marketing platform'}</p>
          </div>
          <div className="cp-readiness">
            <strong>{r.score}/100</strong><span>readiness · {r.verdict}</span>
          </div>
        </header>

        <div className="cp-stages">
          {STAGES.map((s, i) => (
            <div key={s.id} className={`cp-stage${r.stageDone[s.id] ? ' done' : ''}`}>
              <b>{r.stageDone[s.id] ? '✓' : i + 1}</b>
              <div><strong>{s.title}</strong>{!actual && <small>{s.detail}</small>}</div>
            </div>
          ))}
        </div>
        {notice && <div className="cp-notice">{notice}</div>}
        {!actual && r.crit.map(c => <div key={c.code} className="cp-critical">⚠ {c.detail}</div>)}

        {section === 'path' && (
          <>
            <section className="cp-card">
              <h2>Your progress in this path</h2>
              <p className="cp-muted">Recorded in this workspace — it starts at zero and only moves when you enrol, complete courses/labs, earn badges or record a practice score. Pass mark for the exam: <b>70%</b>.</p>
              <div className="cp-grid2">
                <div><strong>{ws.enrolled ? `Enrolled · ${PATHS.find(p => p.id === ws.path_id)?.title}` : 'Not enrolled yet'}</strong><br /><span className="cp-muted">Courses {r.pathCourses.filter(c => ws.completed_courses.includes(c.id)).length}/{r.pathCourses.length} · Labs {r.pathLabs.filter(l => ws.completed_labs.includes(l.id)).length}/{r.pathLabs.length} · Credits {ws.credits_spent}/{MONTHLY_CREDITS} spent</span></div>
                <div><strong>Badges earned {r.earned.length} · claimed {claimedEarned.length}</strong><br /><span className="cp-muted">{r.earned.length ? BADGES.filter(b => r.earned.includes(b.id)).map(b => `${b.title}${claimedEarned.includes(b.id) ? ' (claimed ✓)' : ' (earned — claim it)'}`).join(' · ') : 'No badge earned yet — finish the labs behind a badge.'}</span></div>
                <div><strong>Practice exam {ws.practice_exam.attempts ? `best ${ws.practice_exam.best_score}% (${ws.practice_exam.attempts} attempt${ws.practice_exam.attempts > 1 ? 's' : ''})` : 'not attempted yet'}</strong><br /><span className="cp-muted">Readiness {r.score}/100 · {r.verdict} · certificate needs 85+</span></div>
              </div>
            </section>
            <div className="cp-grid2">
              {PATHS.map(p => (
                <button key={p.id} type="button"
                  className={`cp-card cp-path${ws.path_id === p.id ? ' active' : ''}`}
                  onClick={() => {
                    setGuide(g => ({ ...g, enrolled: true }));
                    set({ path_id: p.id, enrolled: true });
                  }}>
                  <small>{p.level} path</small><h2>{p.title}</h2>
                  <p>{p.best_for}</p>
                  <p><b>Exam:</b> {p.exam}</p>
                  <p><b>Valid:</b> {p.validity} · Fee set by institute — verify official</p>
                  <span className="cp-chip">{ws.path_id === p.id && ws.enrolled ? 'Enrolled ✓' : 'Enrol in this path'}</span>
                </button>
              ))}
            </div>
            {!actual && <section className="cp-card">
              <h2>Readiness breakdown</h2>
              {([['Learn', r.parts.learn, 25], ['Labs', r.parts.labs, 30],
                ['Skill Badges', r.parts.badges, 15],
                ['Practice Exam', r.parts.practice_exam, 20],
                ['Consistency + Portfolio', r.parts.consistency, 10]] as const).map(([label, v, m]) => (
                <div key={label} className="cp-rubric">
                  <span>{label}</span>{bar(v, m)}<b>{v}/{m}</b>
                </div>
              ))}
              <p className="cp-muted">Course certificate ≠ certification. The exam is
                booked separately, only after readiness 70+.</p>
            </section>}
          </>
        )}

        {section === 'learn' && (
          <section className="cp-card">
            <h2>1 · Learn — {PATHS.find(p => p.id === ws.path_id)?.title}</h2>
            {!actual && <p className="cp-muted">Complete the course, then do its lab. Lessons are
              draft content pending trainer verification.</p>}
            {r.pathCourses.map(c => (
              <label key={c.id} className="cp-row">
                <input type="checkbox" checked={ws.completed_courses.includes(c.id)}
                  onChange={() => toggleCourse(c.id)} />
                <span><strong>{c.title}</strong><small>{c.module} · {c.hours} hrs</small></span>
                <span className="cp-chip">{ws.completed_courses.includes(c.id) ? 'Completed ✓' : 'Start'}</span>
              </label>
            ))}
          </section>
        )}

        {section === 'labs' && (
          <section className="cp-card">
            <h2>2 · Labs & Credits</h2>
            <div className="cp-credits">
              <strong>{MONTHLY_CREDITS - ws.credits_spent} credits left</strong>
              <span>{ws.credits_spent}/{MONTHLY_CREDITS} spent this month</span>
              {bar(ws.credits_spent, MONTHLY_CREDITS)}
            </div>
            {!actual && <p className="cp-muted">Credits are limited every month — spend them on
              badge labs first. Completing a lab here mirrors passing it in the simulator.</p>}
            {r.pathLabs.map(l => (
              <div key={l.id} className="cp-row">
                <span><strong>{l.title}</strong><small>{l.tool} · {l.credits} credits</small></span>
                <button type="button" className="cp-btn"
                  onClick={() => toggleLab(l)}>
                  {ws.completed_labs.includes(l.id) ? 'Completed ✓ (undo)' : `Start lab · ${l.credits} credits`}
                </button>
              </div>
            ))}
          </section>
        )}

        {section === 'badges' && (
          <section className="cp-card">
            <h2>3 · Skill Badges</h2>
            {!actual && <p className="cp-muted">A badge unlocks only when every lab behind it is
              complete. Claim it, then share it on LinkedIn.</p>}
            <div className="cp-grid2">
              {r.pathBadges.map(b => {
                const earned = r.earned.includes(b.id);
                const claimed = ws.claimed_badges.includes(b.id);
                return (
                  <div key={b.id} className={`cp-badge${earned ? ' earned' : ''}`}>
                    <div className="cp-medal">{earned ? '★' : '☆'}</div>
                    <strong>{b.title}</strong>
                    <ul>{b.labs.map(l => (
                      <li key={l}>{ws.completed_labs.includes(l) ? '✓' : '○'} {labTitle(l)}</li>))}
                    </ul>
                    <button type="button" className="cp-btn" onClick={() => claimBadge(b.id)}>
                      {claimed ? 'Claimed ✓ — share on LinkedIn' : earned ? 'Claim badge' : 'Locked — finish labs'}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {section === 'exam' && (
          <section className="cp-card">
            <h2>4 · Practice Exam & Certificate</h2>
            <label className="cp-field">Practice attempts
              <input type="number" min={0} max={20} value={ws.practice_exam.attempts}
                onChange={e => set({ practice_exam: { ...ws.practice_exam,
                  attempts: Math.max(0, Number(e.target.value) || 0) } })} />
            </label>
            <label className="cp-field">Best practice score: {ws.practice_exam.best_score}%
              <input type="range" min={0} max={100} value={ws.practice_exam.best_score}
                onChange={e => set({ practice_exam: { ...ws.practice_exam,
                  best_score: Number(e.target.value),
                  attempts: Math.max(1, ws.practice_exam.attempts) } })} />
            </label>
            <label className="cp-field">Study hours / week: {ws.study_hours_week}
              <input type="range" min={0} max={20} value={ws.study_hours_week}
                onChange={e => set({ study_hours_week: Number(e.target.value) })} />
            </label>
            <label className="cp-row">
              <input type="checkbox" checked={ws.portfolio_project}
                onChange={e => set({ portfolio_project: e.target.checked })} />
              <span><strong>Portfolio project done</strong>
                <small>Capstone campaign employers can see</small></span>
            </label>
            <label className="cp-row">
              <input type="checkbox" checked={ws.exam_booked}
                onChange={e => set({ exam_booked: e.target.checked })} />
              <span><strong>Real exam booked</strong>
                {!actual && <small>Book only at readiness 60+, ideally 70+ practice</small>}</span>
            </label>
            <div className={`cp-cert${r.stageDone.certificate ? ' ready' : ''}`}>
              <strong>{r.stageDone.certificate
                ? `Certificate ready — ${PATHS.find(p => p.id === ws.path_id)?.title}`
                : 'Certificate locked'}</strong>
              <span>Readiness {r.score}/100 · {r.verdict}.{!actual && ' Needs 85+, badges earned in labs, portfolio project, zero critical failures.'}</span>
            </div>
          </section>
        )}

        {!actual && section === 'tasks' && (
          <section className="cp-card">
            <h2>Student Tasks · {tasks.reduce((a, t) => a + (passed.includes(t.id) ? t.xp : 0), 0)}/
              {tasks.reduce((a, t) => a + t.xp, 0)} XP</h2>
            {tasks.map((t, i) => {
              const locked = i > 0 && !passed.includes(tasks[i - 1].id);
              return (
                <div key={t.id} className="cp-task">
                  <div>
                    <strong>{passed.includes(t.id) ? '✓ ' : locked ? '🔒 ' : ''}{t.id}. {t.title}</strong>
                    <small>{t.brief}</small>
                    <small>{t.criteria.join(' · ')} · {t.xp} XP</small>
                  </div>
                  <button type="button" className="cp-btn" disabled={locked}
                    onClick={() => gradeTask(t.id)}>
                    {passed.includes(t.id) ? 'Re-grade' : 'Grade task'}
                  </button>
                </div>
              );
            })}
            {grade && (
              <div className={`cp-grade${grade.passed ? ' pass' : ''}`}>
                <strong>Task {activeTask}: {grade.passed
                  ? `Passed ✓ +${grade.xp} XP` : 'Not yet'} · readiness {grade.quality_score}/100</strong>
                <ul>{grade.criteria.map(c => (
                  <li key={c.label}>{c.met ? '✓' : '○'} {c.label} — target {c.target},
                    achieved {String(c.achieved)}{c.met ? '' : ` · ${c.hint}`}</li>))}
                </ul>
                {grade.critical_failures.map(c => (
                  <p key={c.code} className="cp-critical">⚠ {c.detail}</p>))}
                {grade.feedback.map(f => <p key={f} className="cp-muted">{f}</p>)}
              </div>
            )}
          </section>
        )}
      </div>

      <aside className="cp-panel">
        <h3>Certification Path</h3>
        <nav className="cp-menu">
          {SECTIONS.filter(s => !actual || s.id !== 'tasks').map(s => (
            <button key={s.id} type="button"
              className={section === s.id ? 'active' : ''}
              onClick={() => {
                setSection(s.id);
                /* Readiness check counts only once steps 1-4 are done,
                   so opening these sections early cannot pre-tick it. */
                if ((s.id === 'path' || s.id === 'exam')
                    && stepsDone.slice(0, 4).every(Boolean))
                  setGuide(g => ({ ...g, readinessChecked: true }));
              }}>{s.label}</button>
          ))}
        </nav>
        {!scenario && <label className="cp-field">Mode
          <select value={ws.mode}
            onChange={e => set({ mode: e.target.value as Workspace['mode'] })}>
            <option value="guided">Guided</option>
            <option value="independent">Independent</option>
          </select>
        </label>}
        <div className="cp-panel-box">
          <strong>Readiness {r.score}/100</strong>
          <span>{r.verdict}</span>
          {bar(r.score, 100)}
          <span>{MONTHLY_CREDITS - ws.credits_spent} credits left · {r.earned.length} badges earned</span>
          {!actual && <span>{passed.length}/5 tasks passed</span>}
        </div>
        {!actual && <p className="cp-muted">SIMULATED educational data. Badges are earned in
          labs, never claimed first.</p>}
      </aside>
    </div>
  );
}
