import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import './crmagent.css';
import { emitScenarioProgress, type ScenarioContext } from '../scenario-contract';

/* AI CRM Agent Workspace — Tool 26, Module 14B. Own CrmAgent branding,
   SIMULATED. Lead inbox with AI qualify + draft reply + next action,
   human approval queue (AI drafts, humans send), pipeline board,
   agent settings. Section navigation = dropdown in right side panel.
   API-first with local mirror grading. */

type Lead = {
  id: string; name: string; source: string; city: string;
  interest: string; budget: number; message: string; hours_since: number;
  consent: boolean; stage: string; qualified: boolean; segment: string;
  draft_reply: string; approval: string; next_action: string;
  follow_up_days: number; owner: string; lost_reason: string;
};
type Agent = { name: string; tone: string; auto_qualify: boolean;
  require_approval: boolean; sla_hours: number; signature: string };
type Workspace = { mode: 'guided' | 'independent'; agent: Agent; leads: Lead[] };
type Task = { id: number; title: string; xp: number; brief: string;
  criteria: string[]; status?: string };
type Grade = { passed: boolean; xp: number; quality_score: number;
  criteria: { label: string; target: string; achieved: any; met: boolean;
    hint: string }[];
  critical_failures: { code: string; detail: string }[]; feedback: string[] };

const STAGES = ['new', 'contacted', 'qualified', 'negotiation', 'won', 'lost'];
const NEXT_ACTIONS = ['Send catalogue', 'Call lead', 'WhatsApp follow-up',
  'Book store visit', 'Send offer', 'Payment link', 'Nurture sequence',
  'Close - not interested'];
const URGENT = ['today', 'urgent', 'immediately', 'this week', 'tomorrow',
  'need it', 'order now', 'buy'];
const QUESTION = ['price', 'cost', 'size', 'delivery', 'available', 'stock',
  'offer', 'discount', 'colour', 'color'];
const DECEPTIVE = ['100% guaranteed', 'guaranteed result', 'fake discount',
  'only today or price doubles', 'you have won', 'free iphone'];

function aiQualify(l: Lead) {
  const msg = (l.message || '').toLowerCase();
  let score = 10; const reasons: string[] = [];
  if (l.budget >= 3000) { score += 30; reasons.push(`Budget ₹${l.budget.toLocaleString('en-IN')} is strong`); }
  else if (l.budget >= 1500) { score += 20; reasons.push(`Budget ₹${l.budget.toLocaleString('en-IN')} fits core range`); }
  else if (l.budget >= 800) { score += 10; reasons.push('Budget is entry level'); }
  else reasons.push('Budget low or unstated');
  if (URGENT.some(w => msg.includes(w))) { score += 20; reasons.push('Buying urgency in message'); }
  if (QUESTION.some(w => msg.includes(w))) { score += 15; reasons.push('Asked a buying question'); }
  if (l.interest) { score += 10; reasons.push(`Clear interest: ${l.interest}`); }
  if (['coimbatore', 'peelamedu'].includes((l.city || '').toLowerCase())) { score += 10; reasons.push('Local to store (Coimbatore)'); }
  if (l.consent) { score += 5; reasons.push('Opted in for messages'); }
  else reasons.push('No marketing consent — do not broadcast');
  if (l.hours_since > 48) { score -= 10; reasons.push('Waiting over 48h — cooling down'); }
  score = Math.max(0, Math.min(100, score));
  const segment = score >= 70 ? 'hot' : score >= 45 ? 'warm' : 'cold';
  const suggested = l.stage === 'won' ? 'Send offer'
    : l.stage === 'lost' ? 'Nurture sequence'
    : !l.consent ? 'Call lead'
    : segment === 'hot' ? (l.stage === 'negotiation' ? 'Payment link' : 'Book store visit')
    : segment === 'warm' ? 'Send catalogue' : 'Nurture sequence';
  return { score, segment, reasons, suggested };
}

function aiDraft(l: Lead, agent: Agent, brand = 'Kavya Clothing') {
  const name = (l.name || 'there').split(' ')[0];
  const opener = agent.tone === 'formal'
    ? `Dear ${name}, thank you for contacting ${brand}.`
    : agent.tone === 'short' ? `Hi ${name}, ${brand} here.`
    : `Hi ${name}! Thanks for reaching out to ${brand}.`;
  const price = l.budget
    ? `Options for ${l.interest} start within your ₹${l.budget.toLocaleString('en-IN')} budget. `
    : `We have fresh options in ${l.interest}. `;
  return `${opener} ${price}Shall I share the catalogue on WhatsApp, or book a store visit${brand === 'Kavya Clothing' ? ' in Peelamedu' : ''} this week? Reply YES for the catalogue. ${agent.signature || `— Team ${brand}`}`;
}

function draftQuality(l: Lead) {
  const d = (l.draft_reply || '').toLowerCase(); let s = 0;
  if (l.name && d.includes(l.name.split(' ')[0].toLowerCase())) s += 25;
  if (l.interest && d.includes(l.interest.toLowerCase())) s += 25;
  if (['reply', 'book', 'visit', 'share', 'call', '?'].some(w => d.includes(w))) s += 25;
  if (d.includes('kavya')) s += 25;
  return (l.draft_reply || '').length < 40 ? Math.min(s, 20) : s;
}

function criticals(ws: Workspace) {
  const out: { code: string; detail: string }[] = [];
  for (const l of ws.leads) {
    if (l.approval === 'sent' && !ws.agent.require_approval)
      out.push({ code: 'approval_gate_off', detail: 'Approval gate is OFF while messages are being sent.' });
    if (l.approval === 'sent' && !l.consent)
      out.push({ code: 'no_consent_contact', detail: `${l.name}: contacted without opt-in consent.` });
    if (DECEPTIVE.some(x => (l.draft_reply || '').toLowerCase().includes(x)))
      out.push({ code: 'deceptive_draft', detail: `${l.name}: draft contains a deceptive claim.` });
    const ai = aiQualify(l);
    if (ai.segment === 'hot' && !['won', 'lost'].includes(l.stage) && !l.next_action)
      out.push({ code: 'hot_no_next_action', detail: `${l.name} is HOT (${ai.score}) with no next action.` });
    if (l.stage === 'lost' && !l.lost_reason)
      out.push({ code: 'lost_no_reason', detail: `${l.name}: lost with no reason recorded.` });
  }
  return out;
}

function localStats(ws: Workspace) {
  const leads = ws.leads;
  return {
    lead_count: leads.length,
    qualified: leads.filter(l => l.qualified).length,
    segmented_correct: leads.filter(l => l.segment === aiQualify(l).segment).length,
    hot: leads.filter(l => aiQualify(l).segment === 'hot').length,
    drafts: leads.filter(l => l.draft_reply).length,
    good_drafts: leads.filter(l => l.draft_reply && draftQuality(l) >= 75).length,
    pending: leads.filter(l => l.approval === 'pending').length,
    approved: leads.filter(l => ['approved', 'sent'].includes(l.approval)).length,
    sent: leads.filter(l => l.approval === 'sent').length,
    with_next: leads.filter(l => l.next_action).length,
    with_follow: leads.filter(l => l.follow_up_days > 0).length,
    owned: leads.filter(l => l.owner).length,
    stale: leads.filter(l => l.hours_since > 48 && ['new', 'contacted'].includes(l.stage)).length,
    stages_used: [...new Set(leads.map(l => l.stage))],
    won: leads.filter(l => l.stage === 'won').length,
    pipeline_value: leads.filter(l => ['qualified', 'negotiation'].includes(l.stage))
      .reduce((a, l) => a + (l.budget || 0), 0),
    won_value: leads.filter(l => l.stage === 'won').reduce((a, l) => a + (l.budget || 0), 0),
  };
}

function localScore(ws: Workspace) {
  const s = localStats(ws); const n = Math.max(1, s.lead_count);
  return Math.min(100,
    Math.round(25 * Math.min(1, s.qualified / n) * (0.5 + 0.5 * s.segmented_correct / Math.max(1, s.qualified)))
    + Math.round(20 * Math.min(1, s.good_drafts / Math.max(1, Math.min(6, n))))
    + Math.round(20 * Math.min(1, s.approved / Math.max(1, Math.min(6, n))))
    + Math.min(20, 4 * s.stages_used.length + Math.round(8 * s.with_next / n))
    + Math.round(15 * Math.min(1, (s.with_follow + s.owned) / (2 * n))));
}

const TASKS: Task[] = [
  { id: 1, title: 'Qualify the lead inbox', xp: 50, brief: 'Run AI qualify on 6+ leads and confirm each segment (hot/warm/cold) yourself.', criteria: ['6+ leads qualified', 'Segments match AI on 5+'] },
  { id: 2, title: 'Draft replies with AI', xp: 60, brief: 'Generate and personalise draft replies for 4+ leads. Good draft = name, interest, clear CTA, brand sign-off.', criteria: ['4+ drafts written', '4+ drafts quality 75+'] },
  { id: 3, title: 'Human approval gate', xp: 70, brief: 'AI drafts, humans send. Approve 3+ drafts, send only approved ones, keep the approval gate ON, zero criticals.', criteria: ['3+ approved/sent', 'Approval gate ON', 'Zero critical failures'] },
  { id: 4, title: 'Pipeline + next actions', xp: 70, brief: 'Move leads through the pipeline: 4+ stages used, every lead has a next action, follow-up day and owner. No stale.', criteria: ['4+ pipeline stages', 'Next action on all leads', 'Follow-up + owner set', 'Zero stale leads'] },
  { id: 5, title: 'CRM agent capstone', xp: 100, brief: 'Run the full agent safely: 10 leads, 8+ qualified, 6+ good drafts, 2+ won, score 85+, zero critical failures.', criteria: ['10 leads handled', '8+ qualified', '6+ good drafts', '2+ won deals', 'Score 85+, zero criticals'] },
];

function localGrade(taskId: number, ws: Workspace): Grade {
  const s = localStats(ws); const crit = criticals(ws);
  const score = localScore(ws); const gate = ws.agent.require_approval;
  const c = (label: string, target: string, achieved: any, met: boolean, hint: string) =>
    ({ label, target, achieved, met, hint });
  const checks: Record<number, ReturnType<typeof c>[]> = {
    1: [c('Leads qualified', '6+', s.qualified, s.qualified >= 6, 'Select a lead → AI qualify → confirm.'),
        c('Segments match AI', '5+', s.segmented_correct, s.segmented_correct >= 5, 'Use the AI segment.')],
    2: [c('Drafts written', '4+', s.drafts, s.drafts >= 4, 'Generate draft, then personalise.'),
        c('Good drafts (75+)', '4+', s.good_drafts, s.good_drafts >= 4, 'Name + interest + CTA + sign-off.')],
    3: [c('Approved / sent', '3+', s.approved, s.approved >= 3, 'Approve drafts in the queue.'),
        c('Approval gate', 'ON', gate, gate, 'Agent Settings → require approval.'),
        c('Critical failures', '0', crit.length, crit.length === 0, 'Never send unapproved / no consent.')],
    4: [c('Pipeline stages used', '4+', s.stages_used.length, s.stages_used.length >= 4, 'Move leads across stages.'),
        c('Next action on all', 'all leads', s.with_next, s.with_next === s.lead_count, 'Set next action per lead.'),
        c('Follow-up + owner', 'all leads', `${s.with_follow}/${s.owned}`,
          s.with_follow === s.lead_count && s.owned === s.lead_count, 'Follow-up day + owner per lead.'),
        c('Stale leads', '0', s.stale, s.stale === 0, 'Contact leads waiting 48h+.')],
    5: [c('Leads handled', '10', s.lead_count, s.lead_count >= 10, 'Work the full inbox.'),
        c('Qualified', '8+', s.qualified, s.qualified >= 8, 'Qualify almost everyone.'),
        c('Good drafts', '6+', s.good_drafts, s.good_drafts >= 6, 'Personalise 6+ drafts.'),
        c('Won deals', '2+', s.won, s.won >= 2, 'Move happy buyers to Won.'),
        c('Score 85+, zero criticals', '85+ / 0', `${score} / ${crit.length}`,
          score >= 85 && crit.length === 0, 'Qualify, draft, approve, follow up.')],
  };
  const rows = checks[taskId];
  const passed = rows.every(r => r.met) && crit.length === 0;
  return { passed, xp: passed ? TASKS[taskId - 1].xp : 0, quality_score: score,
    criteria: rows, critical_failures: crit,
    feedback: passed ? ['Task passed. Next task unlocked.'] : ['Keep going — check the unmet criteria.'] };
}

const seedLead = (id: string, name: string, source: string, city: string,
  interest: string, budget: number, message: string, hours_since: number,
  consent = true): Lead => ({
  id, name, source, city, interest, budget, message, hours_since, consent,
  stage: 'new', qualified: false, segment: '', draft_reply: '',
  approval: 'none', next_action: '', follow_up_days: 0, owner: '',
  lost_reason: '',
});

const STARTER: Workspace = {
  mode: 'guided',
  agent: { name: 'Kavya Lead Agent', tone: 'friendly', auto_qualify: true,
    require_approval: true, sla_hours: 24, signature: '— Team Kavya Clothing' },
  leads: [
    seedLead('l1', 'Priya Sharma', 'WhatsApp', 'Coimbatore', 'festive kurti set', 3500, 'Hi, price of festive kurti set? Need it this week for a function', 2),
    seedLead('l2', 'Arun Kumar', 'Google Ads', 'Coimbatore', "men's formal shirts", 2000, 'Is size 42 available? Delivery time?', 5),
    seedLead('l3', 'Divya Nair', 'Instagram DM', 'Chennai', 'summer dresses', 1800, 'Love this dress! Any offer running?', 9),
    seedLead('l4', 'Mohammed Rizwan', 'Website form', 'Coimbatore', 'bulk uniform order', 25000, 'We need 50 uniforms, quote please, urgent', 3),
    seedLead('l5', 'Sneha Reddy', 'Meta Ads', 'Bengaluru', 'saree collection', 5000, 'Saree price and colours available?', 26),
    seedLead('l6', 'Karthik Raja', 'Walk-in', 'Peelamedu', 'jeans', 1200, 'Tried jeans in store, will decide', 50),
    seedLead('l7', 'Anitha Devi', 'WhatsApp', 'Coimbatore', 'kids ethnic wear', 2500, 'Kids ethnic wear for Diwali, need today itself', 1),
    seedLead('l8', 'Vijay Anand', 'Referral', 'Tiruppur', 'wholesale kurtis', 15000, 'Wholesale rates for kurtis, 100 pieces', 12),
    seedLead('l9', 'Meera Joshi', 'Instagram DM', 'Pune', 'handloom dupatta', 900, 'Nice page', 72, false),
    seedLead('l10', 'Rahul Verma', 'Google Ads', 'Coimbatore', 'wedding sherwani', 8000, 'Sherwani for wedding next month, book a trial?', 7),
  ],
};

const LS_KEY = 'crmagent-workspace-v1';
const LS_PASS = 'crmagent-passed-v1';

export default function CrmAgent({ scenario }: { scenario?: ScenarioContext } = {}) {
  const actual = scenario?.mode === 'actual';
  const draftKey = scenario ? scenario.storageKey('draft') : null;
  const fresh: Workspace = actual
    ? { mode: 'independent',
        agent: { name: `${scenario!.business.name} Lead Agent`, tone: 'friendly',
          auto_qualify: false, require_approval: false, sla_hours: 24,
          signature: `— Team ${scenario!.business.name}` },
        leads: STARTER.leads.map(l => ({ ...l })) }
    : { mode: 'guided',
        agent: { name: '', tone: '', auto_qualify: false,
          require_approval: false, sla_hours: 24, signature: '' },
        leads: STARTER.leads.map(l => ({ ...l })) };
  const [ws, setWs] = useState<Workspace>(() => {
    try {
      const raw = localStorage.getItem(draftKey || LS_KEY);
      if (raw) { const d = JSON.parse(raw);
        if (!actual && JSON.stringify({ ...fresh, ...d }) === JSON.stringify(STARTER)) return fresh;
        return { ...fresh, ...d }; }
    } catch { /* ignore */ }
    return fresh;
  });
  const [section, setSection] = useState('inbox');
  const [selectedId, setSelectedId] = useState('l1');
  const [passed, setPassed] = useState<number[]>(() => {
    if (scenario) return [];
    try { return JSON.parse(localStorage.getItem(LS_PASS) || '[]'); }
    catch { return []; }
  });
  const [taskId, setTaskId] = useState(1);
  const [grade, setGrade] = useState<Grade | null>(null);
  const [msg, setMsg] = useState('');
  // Auto-guide evidence (session-only, so restored drafts / AI auto-set
  // next actions never tick a step on load).
  const [reviewedLeads, setReviewedLeads] = useState<string[]>([]);
  const [draftedLeads, setDraftedLeads] = useState<string[]>([]);
  const [approvedLeads, setApprovedLeads] = useState<string[]>([]);
  const [visitedApprovals, setVisitedApprovals] = useState(false);
  const [nextActionSet, setNextActionSet] = useState('');
  const [pipelineChecked, setPipelineChecked] = useState(false);

  useEffect(() => { localStorage.setItem(draftKey || LS_KEY, JSON.stringify(ws)); }, [ws, draftKey]);
  useEffect(() => { if (!scenario) localStorage.setItem(LS_PASS, JSON.stringify(passed)); }, [passed, scenario]);
  useEffect(() => {
    if (actual) return;
    api('/simulators/crmagent/tasks/').then((d: any) => {
      const done = (d.tasks || []).filter((t: any) => t.status === 'passed')
        .map((t: any) => t.id);
      if (done.length) setPassed(prev => [...new Set([...prev, ...done])]);
    }).catch(() => { /* local mirror */ });
  }, []);

  const stats = useMemo(() => localStats(ws), [ws]);
  const crit = useMemo(() => criticals(ws), [ws]);
  const score = useMemo(() => localScore(ws), [ws]);
  const startedWork = ws.leads.some(l => l.qualified || l.draft_reply || l.next_action) || !!ws.agent.name;
  useEffect(() => { scenario?.report({ workspace: ws, score: !actual && !startedWork ? null : score }); }, [ws, score, actual, startedWork]);
  // Auto-guide: real performed actions/state only, no checkbox.
  useEffect(() => {
    if (actual || ws.mode !== 'guided') return;
    const goodDraft = ws.leads.find(l => draftedLeads.includes(l.id)
      && l.draft_reply.length >= 40 && draftQuality(l) >= 75);
    const approved = ws.leads.find(l => approvedLeads.includes(l.id)
      && ['approved', 'sent'].includes(l.approval));
    const raw = [reviewedLeads.length >= 2, !!goodDraft,
      visitedApprovals && !!approved, !!nextActionSet, pipelineChecked];
    const done = raw.map((d, i) => d && raw.slice(0, i).every(Boolean));
    emitScenarioProgress({ toolId: 'crmagent', stepsDone: done,
      detail: `leads reviewed: ${reviewedLeads.length}/2`
        + ` · personalised draft: ${goodDraft ? `${goodDraft.name} (quality ${draftQuality(goodDraft)})` : 'none yet'}`
        + ` · approval queue ${visitedApprovals ? 'opened' : 'not opened yet'}`
        + `${approved ? `, approved ${approved.name}` : ', nothing approved yet'}`
        + ` · next action: ${nextActionSet || 'not set yet'}`
        + ` · pipeline ${pipelineChecked ? 'checked' : 'not checked yet'}` });
  }, [actual, ws, reviewedLeads, draftedLeads, approvedLeads,
      visitedApprovals, nextActionSet, pipelineChecked]);
  const lead = ws.leads.find(l => l.id === selectedId) || ws.leads[0];
  const ai = lead ? aiQualify(lead) : null;

  const updateLead = (id: string, patch: Partial<Lead>) =>
    setWs(w => ({ ...w, leads: w.leads.map(l => l.id === id ? { ...l, ...patch } : l) }));
  const updateAgent = (patch: Partial<Agent>) =>
    setWs(w => ({ ...w, agent: { ...w.agent, ...patch } }));

  const qualify = (l: Lead) => {
    setReviewedLeads(v => [...new Set([...v, l.id])]);
    const a = aiQualify(l);
    updateLead(l.id, { qualified: true, segment: a.segment,
      next_action: l.next_action || a.suggested,
      stage: l.stage === 'new' ? 'qualified' : l.stage,
      hours_since: Math.min(l.hours_since, 20) });
    setMsg(`AI qualified ${l.name}: ${a.segment.toUpperCase()} (${a.score}/100). Confirm or change the segment.`);
  };
  const qualifyAll = () => {
    setWs(w => ({ ...w, leads: w.leads.map(l => {
      const a = aiQualify(l);
      return { ...l, qualified: true, segment: a.segment,
        next_action: l.next_action || a.suggested,
        stage: l.stage === 'new' ? 'qualified' : l.stage,
        hours_since: Math.min(l.hours_since, 20) };
    }) }));
    setMsg('AI qualified all leads. Review segments before drafting.');
  };
  const generateDraft = (l: Lead) => {
    setDraftedLeads(v => [...new Set([...v, l.id])]);
    updateLead(l.id, { draft_reply: aiDraft(l, ws.agent, actual ? scenario!.business.name : undefined), approval: 'pending' });
    setMsg(`Draft created for ${l.name} — waiting in approval queue. AI drafts, you send.`);
  };
  const approve = (l: Lead) => {
    setApprovedLeads(v => [...new Set([...v, l.id])]);
    updateLead(l.id, { approval: 'approved' });
  };
  const reject = (l: Lead) => updateLead(l.id, { approval: 'rejected' });
  const send = (l: Lead) => {
    if (l.approval !== 'approved') { setMsg('⚠ Approve the draft first — human approval is mandatory.'); return; }
    if (!l.consent) { setMsg(`⚠ ${l.name} has no opt-in consent. Call instead of messaging.`); return; }
    updateLead(l.id, { approval: 'sent', stage: l.stage === 'new' ? 'contacted' : l.stage,
      hours_since: 0 });
    setMsg(`✓ Sent (simulated) to ${l.name}. Nothing really leaves this simulator.`);
  };

  const gradeCurrent = async () => {
    try {
      const d: any = await api('/simulators/crmagent/tasks/grade/', {
        method: 'POST', body: JSON.stringify({ task_id: taskId, workspace: ws }),
      });
      setGrade(d);
      if (d.passed) setPassed(p => [...new Set([...p, taskId])]);
    } catch {
      const d = localGrade(taskId, ws);
      setGrade(d);
      if (d.passed) setPassed(p => [...new Set([...p, taskId])]);
    }
  };

  const segBadge = (l: Lead) => {
    const a = aiQualify(l);
    if (!l.qualified)
      return <span className="ca-seg">{l.segment ? l.segment.toUpperCase() : 'not qualified yet'}</span>;
    return <span className={`ca-seg ca-${l.segment || a.segment}`}>
      {(l.segment || a.segment).toUpperCase()} {a.score}</span>;
  };

  return (
    <div className="ca-root">
      <div className="ca-main">
        <header className="ca-head">
          <div>
            <h2>🤖 AI CRM Agent Workspace <span className="ca-sim">SIMULATED</span></h2>
            <p>Module 14B · Tool 26 · {scenario ? `${scenario.business.name} · ${scenario.business.city} · ${scenario.business.category}` : 'Kavya Clothing (fictional)'} · AI qualifies &amp; drafts — humans approve &amp; send</p>
          </div>
          <div className="ca-kpis">
            <span><b>{stats.lead_count}</b> leads</span>
            <span><b>{stats.hot}</b> hot</span>
            <span><b>{stats.pending}</b> awaiting approval</span>
            <span><b>₹{stats.pipeline_value.toLocaleString('en-IN')}</b> pipeline</span>
            <span><b>₹{stats.won_value.toLocaleString('en-IN')}</b> won</span>
            <span className="ca-score">{actual||startedWork?<><b>{score}</b>/100</>:'No score yet'}</span>
          </div>
        </header>
        {msg && <div className="ca-msg">{msg}</div>}
        {!actual && crit.length > 0 && (
          <div className="ca-crit">⛔ {crit.map(c => c.detail).join(' ')}</div>
        )}

        {section === 'inbox' && lead && ai && (
          <div className="ca-inbox">
            <div className="ca-list">
              {!actual && <p className="ca-sub">Guide: open 2 leads to review their AI scores and reasons ({reviewedLeads.length}/2).</p>}
              <div className="ca-listhead">
                <b>Lead inbox — practice leads to analyse (simulated data)</b>
                <button onClick={qualifyAll}>AI qualify all</button>
              </div>
              {ws.leads.map(l => (
                <button key={l.id}
                  className={`ca-leadrow ${l.id === lead.id ? 'on' : ''}`}
                  onClick={() => { setSelectedId(l.id);
                    setReviewedLeads(v => [...new Set([...v, l.id])]); }}>
                  <span className="ca-avatar">{l.name.split(' ').map(x => x[0]).join('')}</span>
                  <span className="ca-leadmeta">
                    <b>{l.name}</b>
                    <small>{l.source} · {l.city} · {l.hours_since}h ago
                      {!l.consent && ' · no consent'}</small>
                    <small>“{l.message}”</small>
                  </span>
                  {segBadge(l)}
                </button>
              ))}
            </div>
            <div className="ca-detail">
              <h3>{lead.name} {segBadge(lead)}</h3>
              <p className="ca-sub">{lead.source} · {lead.city} · Interest: {lead.interest}
                · Budget ₹{lead.budget.toLocaleString('en-IN')} · {lead.hours_since}h waiting
                · Consent: {lead.consent ? 'yes' : 'NO'}</p>
              <div className="ca-bubble">“{lead.message}”</div>

              <div className="ca-card">
                {!lead.qualified
                  ? <b>🧠 AI qualification — run it to see score and reasons</b>
                  : <><b>🧠 AI qualification — {ai.score}/100 · {ai.segment.toUpperCase()}</b>
                    <ul>{ai.reasons.map(r => <li key={r}>{r}</li>)}</ul></>}
                <div className="ca-row">
                  <button className="ca-primary" onClick={() => qualify(lead)}>
                    {lead.qualified ? 'Re-run AI qualify' : 'AI qualify this lead'}</button>
                  <label>Segment
                    <select value={lead.segment}
                      onChange={e => updateLead(lead.id,
                        { segment: e.target.value, qualified: true })}>
                      <option value="">— confirm —</option>
                      <option value="hot">Hot</option>
                      <option value="warm">Warm</option>
                      <option value="cold">Cold</option>
                    </select></label>
                  <label>Stage
                    <select value={lead.stage}
                      onChange={e => updateLead(lead.id, { stage: e.target.value })}>
                      {STAGES.map(s => <option key={s} value={s}>{s}</option>)}
                    </select></label>
                </div>
              </div>

              <div className="ca-card">
                <b>✍️ AI draft reply</b>
                <span className="ca-chip">quality {draftQuality(lead)}/100</span>
                <span className="ca-chip">approval: {lead.approval}</span>
                <textarea rows={4} value={lead.draft_reply}
                  placeholder="Generate a draft, then personalise it before approval…"
                  onChange={e => { updateLead(lead.id,
                    { draft_reply: e.target.value,
                      approval: lead.approval === 'sent' ? 'sent' : 'pending' });
                    if (draftQuality({ ...lead, draft_reply: e.target.value }) >= 75)
                      setDraftedLeads(v => [...new Set([...v, lead.id])]); }} />
                <div className="ca-row">
                  <button onClick={() => generateDraft(lead)}>Generate AI draft</button>
                  <button onClick={() => approve(lead)}
                    disabled={!lead.draft_reply}>✓ Approve</button>
                  <button onClick={() => reject(lead)}
                    disabled={!lead.draft_reply}>✕ Reject</button>
                  <button className="ca-primary" onClick={() => send(lead)}>
                    Send (simulated)</button>
                </div>
              </div>

              <div className="ca-card">
                <b>➡️ Next action</b>
                {!actual && <span className="ca-chip">AI suggests: {ai.suggested}</span>}
                <div className="ca-row">
                  <label>Action
                    <select value={lead.next_action}
                      onChange={e => { updateLead(lead.id, { next_action: e.target.value });
                        if (e.target.value) setNextActionSet(`${lead.name}: ${e.target.value}`); }}>
                      <option value="">— pick —</option>
                      {NEXT_ACTIONS.map(a => <option key={a}>{a}</option>)}
                    </select></label>
                  <label>Follow-up in (days)
                    <input type="number" min={0} max={30} value={lead.follow_up_days}
                      onChange={e => updateLead(lead.id,
                        { follow_up_days: Number(e.target.value) })} /></label>
                  <label>Owner
                    <input value={lead.owner} placeholder="e.g. Sanjeev"
                      onChange={e => updateLead(lead.id, { owner: e.target.value })} /></label>
                  {lead.stage === 'lost' && (
                    <label>Lost reason
                      <input value={lead.lost_reason} placeholder="Price / timing / competitor"
                        onChange={e => updateLead(lead.id,
                          { lost_reason: e.target.value })} /></label>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {section === 'pipeline' && (
          <div className="ca-pipe">
            {STAGES.map(stage => (
              <div key={stage} className="ca-col">
                <h4>{stage} ({ws.leads.filter(l => l.stage === stage).length})</h4>
                {ws.leads.filter(l => l.stage === stage).map(l => (
                  <div key={l.id} className="ca-pcard"
                    onClick={() => { setSelectedId(l.id); setSection('inbox'); }}>
                    <b>{l.name}</b> {segBadge(l)}
                    <small>{l.interest} · ₹{l.budget.toLocaleString('en-IN')}</small>
                    <small>{l.next_action || '⚠ no next action'}
                      {l.follow_up_days ? ` · follow-up ${l.follow_up_days}d` : ''}</small>
                    <select value={l.stage}
                      onClick={e => e.stopPropagation()}
                      onChange={e => updateLead(l.id, { stage: e.target.value })}>
                      {STAGES.map(s => <option key={s} value={s}>move: {s}</option>)}
                    </select>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}

        {section === 'approvals' && (
          <div className="ca-approvals">
            <h3>✅ Human approval queue</h3>
            <p className="ca-sub">AI drafts, humans send. Nothing goes out without
              your approval{ws.agent.require_approval ? '' : ' — ⚠ gate is currently OFF'}.</p>
            {ws.leads.filter(l => l.draft_reply).length === 0 &&
              <p>No drafts yet — generate drafts in the Lead Inbox.</p>}
            {ws.leads.filter(l => l.draft_reply).map(l => (
              <div key={l.id} className="ca-card">
                <b>{l.name}</b> {segBadge(l)}
                <span className="ca-chip">{l.approval}</span>
                <span className="ca-chip">quality {draftQuality(l)}/100</span>
                {!l.consent && <span className="ca-chip ca-warn">no consent</span>}
                <p className="ca-draft">{l.draft_reply}</p>
                <div className="ca-row">
                  <button onClick={() => approve(l)}>✓ Approve</button>
                  <button onClick={() => reject(l)}>✕ Reject</button>
                  <button className="ca-primary" onClick={() => send(l)}>
                    Send (simulated)</button>
                  <button onClick={() => { setSelectedId(l.id); setSection('inbox'); }}>
                    Edit in inbox</button>
                </div>
              </div>
            ))}
          </div>
        )}

        {section === 'settings' && (
          <div className="ca-settings ca-card">
            <h3>⚙️ Agent settings</h3>
            <label>Agent name
              <input value={ws.agent.name}
                onChange={e => updateAgent({ name: e.target.value })} /></label>
            <label>Tone
              <select value={ws.agent.tone}
                onChange={e => updateAgent({ tone: e.target.value })}>
                {!ws.agent.tone && <option value="">Select tone…</option>}<option value="friendly">Friendly</option>
                <option value="formal">Formal</option>
                <option value="short">Short &amp; direct</option>
              </select></label>
            <label>Signature
              <input value={ws.agent.signature}
                onChange={e => updateAgent({ signature: e.target.value })} /></label>
            <label>Reply SLA (hours)
              <input type="number" min={1} max={72} value={ws.agent.sla_hours}
                onChange={e => updateAgent({ sla_hours: Number(e.target.value) })} /></label>
            <label className="ca-check">
              <input type="checkbox" checked={ws.agent.auto_qualify}
                onChange={e => updateAgent({ auto_qualify: e.target.checked })} />
              Auto-qualify new leads with AI</label>
            <label className="ca-check">
              <input type="checkbox" checked={ws.agent.require_approval}
                onChange={e => updateAgent({ require_approval: e.target.checked })} />
              {actual ? 'Require human approval before sending' : 'Require human approval before sending (keep ON)'}</label>
            {!actual && <p className="ca-sub">Safety rules: no consent = no marketing message ·
              no deceptive claims · hot leads always get a next action ·
              record lost reasons.</p>}
          </div>
        )}

        {!actual && section === 'tasks' && (
          <div className="ca-tasks">
            {TASKS.map(t => {
              const locked = t.id > 1 && !passed.includes(t.id - 1);
              return (
                <div key={t.id}
                  className={`ca-card ca-task ${taskId === t.id ? 'on' : ''}`}>
                  <b>{passed.includes(t.id) ? '✅' : locked ? '🔒' : '🎯'}
                    {' '}Task {t.id}: {t.title}</b>
                  <span className="ca-chip">{t.xp} XP</span>
                  <p>{t.brief}</p>
                  <ul>{t.criteria.map(cr => <li key={cr}>{cr}</li>)}</ul>
                  <button disabled={locked}
                    onClick={() => { setTaskId(t.id); setGrade(null); }}>
                    {locked ? 'Locked' : 'Select task'}</button>
                </div>
              );
            })}
            <div className="ca-card">
              <b>Grade task {taskId}</b>
              <div className="ca-row">
                <button className="ca-primary" onClick={gradeCurrent}>
                  Submit for grading</button>
                <span>{passed.length}/5 passed · score {score}/100</span>
              </div>
              {grade && (
                <div>
                  <p className={grade.passed ? 'ca-pass' : 'ca-fail'}>
                    {grade.passed ? `✅ Passed +${grade.xp} XP` : '❌ Not yet'}
                    {' '}· quality {grade.quality_score}/100</p>
                  <table className="ca-table"><tbody>
                    {grade.criteria.map(cr => (
                      <tr key={cr.label}>
                        <td>{cr.met ? '✅' : '⬜'} {cr.label}</td>
                        <td>target {cr.target}</td>
                        <td>got {String(cr.achieved)}</td>
                        <td>{cr.met ? '' : cr.hint}</td>
                      </tr>
                    ))}
                  </tbody></table>
                  {grade.critical_failures.map(c =>
                    <p key={c.code} className="ca-fail">⛔ {c.detail}</p>)}
                  {grade.feedback.map(f => <p key={f} className="ca-sub">{f}</p>)}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <aside className="ca-rail">
        <div className="ca-railcard">
          <div className="ca-menu-label">Menu</div>
          <nav className="ca-menu" aria-label="CRM Agent sections">
            {([['inbox',`📥 Lead Inbox (${stats.lead_count})`],['pipeline','🗂 Pipeline'],['approvals',`✅ Approval Queue (${stats.pending})`],['settings','⚙️ Agent Settings'],['tasks',`🎓 Tasks (${passed.length}/5)`]] as [string,string][]).filter(([v]) => !actual || v !== 'tasks').map(([v,l]) => <button key={v} className={section===v?'active':''} aria-current={section===v?'page':undefined} onClick={() => { setSection(v);
              if (v === 'approvals') setVisitedApprovals(true);
              if (v === 'pipeline' && (stats.qualified > 0 || stats.with_next > 0)) setPipelineChecked(true); }}>{l}</button>)}
          </nav>
          {!scenario && <><label className="ca-raillabel">Mode</label>
          <select className="ca-navselect" value={ws.mode}
            onChange={e => setWs(w => ({ ...w,
              mode: e.target.value as Workspace['mode'] }))}>
            <option value="guided">Guided</option>
            <option value="independent">Independent</option>
          </select></>}
          <div className="ca-railstats">
            <p>Score <b>{actual||startedWork?`${score}/100`:'—'}</b></p>
            <p>Qualified {stats.qualified}/{stats.lead_count} · Hot {stats.hot}</p>
            <p>Drafts {stats.drafts} · Approved {stats.approved} · Sent {stats.sent}</p>
            <p>Won {stats.won} · Stale {stats.stale}</p>
            <p>Approval gate: <b>{ws.agent.require_approval ? 'ON ✓' : 'OFF ⚠'}</b></p>
            {!actual && <p>Tasks passed {passed.length}/5</p>}
          </div>
          <button onClick={qualifyAll}>AI qualify all leads</button>
          {!actual && <button onClick={() => { setWs(fresh); setGrade(null);
            setMsg('Workspace reset to the seeded inbox.'); }}>
            Reset workspace</button>}
        </div>
      </aside>
    </div>
  );
}
