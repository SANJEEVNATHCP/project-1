import { useEffect, useMemo, useRef, useState } from 'react';
import { emitScenarioProgress, type ScenarioContext } from './scenario-contract';
import { api, post } from './api';
import './crmlab.css';

/* CrmLab Simulator — CRM lead-management console (own branding).
   Backend contract: GET /simulators/crmlab/scenario/,
   POST /simulators/crmlab/simulate/ {workspace},
   GET /simulators/crmlab/tasks/,
   POST /simulators/crmlab/tasks/grade/ {task_id, workspace, attempt_id}.
   API tried first; a deterministic local mirror (120 seeded fictional leads)
   keeps every screen, checklist and grade working standalone. */

type Mode = 'guided' | 'independent';
type Stage = 'New' | 'Contacted' | 'Qualified' | 'Demo' | 'Negotiation' | 'Won' | 'Lost';
const STAGES: Stage[] = ['New', 'Contacted', 'Qualified', 'Demo', 'Negotiation', 'Won', 'Lost'];
const SOURCES = ['Google Ads', 'Instagram', 'WhatsApp', 'Website form', 'Referral'];
const CITIES = ['Coimbatore', 'Chennai', 'Madurai', 'Salem', 'Trichy', 'Erode'];
const LANGUAGES = ['Tamil', 'English', 'Tamil + English'];
const OWNERS = ['Priya (Counsellor)', 'Arun (Counsellor)', 'Divya (Counsellor)', 'Karthik (Counsellor)'];
const COURSES = ['Digital Marketing', 'Data Analytics', 'Full-Stack Dev', 'CAD Design', 'UI/UX Design', 'Cloud & DevOps'];
const LOST_REASONS = ['Budget too high', 'Chose competitor', 'No response', 'Course mismatch', 'Timing / later batch', 'Location / travel'];
const SOURCE_SPEND: Record<string, number> = { 'Google Ads': 84000, 'Instagram': 46000, 'WhatsApp': 12000, 'Website form': 9000, 'Referral': 6000 };
const inr = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

/* ---------- deterministic seed: 120 fictional leads ---------- */
function rng(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
export interface Activity { type: string; text: string; daysAgo: number }
export interface Lead {
  id: string; name: string; email: string; phone: string; source: string; city: string;
  language: string; course: string; budget: number; engagement: number; recencyDays: number;
  stage: Stage; owner: string; dealValue: number; probability: number;
  duplicateOf: string | null; utm: { source: string; medium: string; campaign: string };
  responseHours: number; createdDaysAgo: number; followupDueDays: number; timeline: Activity[];
}
const FIRST = ['Aadhya', 'Balaji', 'Chitra', 'Deepak', 'Elango', 'Farhana', 'Gokul', 'Harini', 'Imran', 'Janani', 'Kavin', 'Lavanya', 'Manoj', 'Nithya', 'Oviya', 'Pranav', 'Ranjith', 'Sowmya', 'Tarun', 'Uma', 'Vignesh', 'Yamini', 'Zaid', 'Anitha', 'Bharath', 'Charan', 'Divya', 'Ezhil', 'Fathima', 'Girish'];
const LAST = ['Kumar', 'Priya', 'Raj', 'Devi', 'Mani', 'Sharma', 'Iyer', 'Nair', 'Begum', 'Vel', 'Anand', 'Rani', 'Das', 'Khan', 'Murugan', 'Selvi', 'Rao', 'Pillai', 'Ahmed', 'Nathan'];
const STAGE_PROB: Record<Stage, number> = { New: 10, Contacted: 20, Qualified: 40, Demo: 55, Negotiation: 75, Won: 100, Lost: 0 };
function seedLeads(): Lead[] {
  const r = rng(20261230); const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const leads: Lead[] = [];
  for (let i = 0; i < 120; i++) {
    const name = `${pick(FIRST)} ${pick(LAST)}`;
    const source = SOURCES[Math.floor(r() * (r() < 0.32 ? 2 : SOURCES.length))];
    const stageRoll = r();
    const stage: Stage = stageRoll < 0.26 ? 'New' : stageRoll < 0.46 ? 'Contacted' : stageRoll < 0.62 ? 'Qualified'
      : stageRoll < 0.74 ? 'Demo' : stageRoll < 0.84 ? 'Negotiation' : stageRoll < 0.93 ? 'Won' : 'Lost';
    const engagement = Math.max(2, Math.min(99, Math.round(15 + r() * 80 + (stage === 'Won' ? 12 : stage === 'Lost' ? -14 : 0))));
    const budget = [15000, 25000, 35000, 45000, 55000, 70000, 90000][Math.floor(r() * 7)];
    const recencyDays = Math.floor(r() * r() * 45);
    const responseHours = Math.round((0.2 + r() * r() * 60) * 10) / 10;
    const createdDaysAgo = recencyDays + Math.floor(r() * 20);
    const course = pick(COURSES);
    const lead: Lead = {
      id: `L${String(i + 1).padStart(3, '0')}`, name,
      email: `${name.toLowerCase().replace(/[^a-z]+/g, '.')}${i + 1}@example.in`,
      phone: `+91 98${String(10000000 + Math.floor(r() * 89999999))}`,
      source, city: pick(CITIES), language: pick(LANGUAGES), course, budget, engagement,
      recencyDays, stage, owner: pick(OWNERS),
      dealValue: Math.round(budget * (0.8 + r() * 0.5) / 500) * 500,
      probability: Math.max(0, Math.min(100, STAGE_PROB[stage] + Math.floor(r() * 11) - 5)),
      duplicateOf: null,
      utm: { source: source.toLowerCase().replace(/[^a-z]+/g, '_'), medium: source === 'Referral' ? 'referral' : source === 'WhatsApp' ? 'chat' : 'cpc', campaign: `${course.toLowerCase().replace(/[^a-z]+/g, '-')}-dec` },
      responseHours, createdDaysAgo,
      followupDueDays: stage === 'Won' || stage === 'Lost' ? 99 : Math.floor(r() * 9) - 5,
      timeline: [
        { type: 'Created', text: `Lead captured via ${source} (utm_campaign=${course.toLowerCase().replace(/[^a-z]+/g, '-')}-dec)`, daysAgo: createdDaysAgo },
        { type: 'First response', text: `First reply sent after ${responseHours}h`, daysAgo: Math.max(0, createdDaysAgo - 1) },
        ...(engagement > 55 ? [{ type: 'Engagement', text: `Opened course brochure, viewed fees page (${engagement}/100 engagement)`, daysAgo: recencyDays }] : []),
        ...(stage !== 'New' ? [{ type: 'Stage', text: `Moved to ${stage}`, daysAgo: Math.max(0, recencyDays - 1) }] : []),
      ],
    };
    /* every 10th lead is a duplicate of an earlier one (same email/phone) */
    if (i >= 10 && i % 10 === 9) {
      const orig = leads[i - 7];
      lead.duplicateOf = orig.id; lead.email = orig.email; lead.phone = orig.phone;
      lead.name = orig.name; lead.source = pick(SOURCES);
      lead.timeline.unshift({ type: 'Duplicate?', text: `Same email & phone as ${orig.id} — possible duplicate`, daysAgo: createdDaysAgo });
    }
    leads.push(lead);
  }
  return leads;
}
const ALL_LEADS = seedLeads();
const DUPLICATE_IDS = ALL_LEADS.filter(l => l.duplicateOf).map(l => l.id);

/* ---------- workspace (exact shape sent to backend) ---------- */
export interface ScoringRule { field: string; operator: string; value: string; points: number }
export interface Automation { trigger: string; action: string; enabled: boolean }
export interface CrmTask { title: string; lead_id: string; due: string; done: boolean }
export interface Workspace {
  mode: Mode;
  scoring_rules: ScoringRule[];
  assignment: { mode: 'round_robin' | 'city' | 'language'; sla_hours: number };
  automations: Automation[];
  pipeline_moves: Record<string, string>;
  merged_duplicate_ids: string[];
  followups_done: string[];
  tasks: CrmTask[];
  lost_reasons: Record<string, string>;
  form: { fields: string[]; consent: boolean };
  rescued_ids: string[];
  forecast_checked: boolean;
  roi_checked: boolean;
}
const AUTOMATION_CATALOG: Automation[] = [
  { trigger: 'new_lead', action: 'assign_owner', enabled: false },
  { trigger: 'new_lead', action: 'whatsapp_welcome', enabled: false },
  { trigger: 'no_response_24h', action: 'create_followup_task', enabled: false },
  { trigger: 'stage_qualified', action: 'notify_manager', enabled: false },
  { trigger: 'deal_won', action: 'request_review', enabled: false },
  { trigger: 'cold_30d', action: 'email_nurture', enabled: false },
];
const TRIGGER_LABEL: Record<string, string> = { new_lead: 'New lead arrives', no_response_24h: 'No response in 24h', stage_qualified: 'Lead becomes Qualified', deal_won: 'Deal won', cold_30d: 'Cold for 30 days' };
const ACTION_LABEL: Record<string, string> = { assign_owner: 'Auto-assign owner', whatsapp_welcome: 'Send WhatsApp welcome', create_followup_task: 'Create follow-up task', notify_manager: 'Notify manager', request_review: 'Request a review', email_nurture: 'Send nurture email' };
const dayOffset = (d: number) => { const t = new Date(); t.setDate(t.getDate() + d); return t.toISOString().slice(0, 10); };
function emptyWorkspace(mode: Mode): Workspace {
  return {
    mode, scoring_rules: [],
    assignment: { mode: 'round_robin', sla_hours: 72 },
    automations: AUTOMATION_CATALOG.map(a => ({ ...a })),
    pipeline_moves: {}, merged_duplicate_ids: [], followups_done: [],
    tasks: [
      { title: 'Call back — asked for fee structure', lead_id: 'L004', due: dayOffset(-2), done: false },
      { title: 'Send demo class invite', lead_id: 'L011', due: dayOffset(-1), done: false },
      { title: 'Share placement report PDF', lead_id: 'L023', due: dayOffset(0), done: false },
      { title: 'Confirm batch timing preference', lead_id: 'L037', due: dayOffset(1), done: false },
    ],
    lost_reasons: {}, form: { fields: ['name', 'phone', 'email', 'city', 'course', 'budget', 'language'], consent: false },
    rescued_ids: [], forecast_checked: false, roi_checked: false,
  };
}
function guidedWorkspace(): Workspace {
  const ws = emptyWorkspace('guided');
  ws.scoring_rules = [
    { field: 'budget', operator: '>=', value: '50000', points: 30 },
    { field: 'engagement', operator: '>=', value: '70', points: 30 },
  ];
  ws.assignment = { mode: 'round_robin', sla_hours: 24 };
  ws.automations[1].enabled = true;
  ws.form = { fields: ['name', 'phone', 'email', 'course'], consent: true };
  return ws;
}
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

/* ---------- scoring + derived metrics (local mirror of backend) ---------- */
function ruleMatches(l: Lead, r: ScoringRule): boolean {
  const raw: Record<string, string | number> = { budget: l.budget, engagement: l.engagement, recency_days: l.recencyDays, source: l.source, city: l.city, language: l.language, response_hours: l.responseHours };
  const v = raw[r.field]; if (v === undefined) return false;
  if (typeof v === 'number') { const n = Number(r.value); if (Number.isNaN(n)) return false;
    return r.operator === '>=' ? v >= n : r.operator === '<=' ? v <= n : r.operator === '>' ? v > n : r.operator === '<' ? v < n : v === n; }
  return String(v).toLowerCase() === r.value.trim().toLowerCase();
}
export const leadScore = (l: Lead, rules: ScoringRule[]) => rules.reduce((s, r) => s + (ruleMatches(l, r) ? r.points : 0), 0);
export const tempOf = (score: number, hasRules: boolean) => !hasRules ? 'Unscored' : score >= 60 ? 'Hot' : score >= 30 ? 'Warm' : 'Cold';

export interface Metrics {
  active: Lead[]; stageOf: (l: Lead) => Stage; scoreOf: (l: Lead) => number;
  hot: number; warm: number; cold: number; won: number; lost: number; conversion: number;
  forecast: number; pipelineValue: number; overdue: Lead[]; duplicatesLeft: number;
  avgResponse: number; slaBreaches: number; coldLeads: Lead[];
}
function computeMetrics(ws: Workspace): Metrics {
  const merged = new Set(ws.merged_duplicate_ids);
  const active = ALL_LEADS.filter(l => !merged.has(l.id));
  const stageOf = (l: Lead) => (ws.pipeline_moves[l.id] as Stage) || l.stage;
  const scoreOf = (l: Lead) => leadScore(l, ws.scoring_rules);
  const has = ws.scoring_rules.length > 0;
  const open = active.filter(l => !['Won', 'Lost'].includes(stageOf(l)));
  return {
    active, stageOf, scoreOf,
    hot: active.filter(l => tempOf(scoreOf(l), has) === 'Hot').length,
    warm: active.filter(l => tempOf(scoreOf(l), has) === 'Warm').length,
    cold: active.filter(l => tempOf(scoreOf(l), has) === 'Cold').length,
    won: active.filter(l => stageOf(l) === 'Won').length,
    lost: active.filter(l => stageOf(l) === 'Lost').length,
    conversion: pct(active.filter(l => stageOf(l) === 'Won').length, active.length),
    forecast: open.reduce((s, l) => s + l.dealValue * (STAGE_PROB[stageOf(l)] / 100), 0),
    pipelineValue: open.reduce((s, l) => s + l.dealValue, 0),
    overdue: active.filter(l => l.followupDueDays < 0 && !['Won', 'Lost'].includes(stageOf(l)) && !ws.followups_done.includes(l.id)),
    duplicatesLeft: DUPLICATE_IDS.filter(id => !merged.has(id)).length,
    avgResponse: Math.round((active.reduce((s, l) => s + l.responseHours, 0) / Math.max(1, active.length)) * 10) / 10,
    slaBreaches: active.filter(l => l.responseHours > ws.assignment.sla_hours).length,
    coldLeads: active.filter(l => !['Won', 'Lost'].includes(stageOf(l)) && (l.recencyDays >= 21 || (has && tempOf(scoreOf(l), has) === 'Cold' && l.recencyDays >= 10))),
  };
}
function assignedOwner(l: Lead, ws: Workspace, idx: number): string {
  if (ws.assignment.mode === 'city') return OWNERS[CITIES.indexOf(l.city) % OWNERS.length];
  if (ws.assignment.mode === 'language') return OWNERS[LANGUAGES.indexOf(l.language) % OWNERS.length];
  return OWNERS[idx % OWNERS.length];
}

/* ---------- student tasks: 10 missions, 870 XP ---------- */
interface Criterion { label: string; target: string; achieved: (ws: Workspace, m: Metrics) => string; met: (ws: Workspace, m: Metrics) => boolean; hint: string }
interface StudentTask { id: number; title: string; xp: number; brief: string; starter: () => Workspace; criteria: Criterion[] }
const enabledAutos = (ws: Workspace) => ws.automations.filter(a => a.enabled);
const hasAuto = (ws: Workspace, t: string, a?: string) => enabledAutos(ws).some(x => x.trigger === t && (!a || x.action === a));

/* ---------- auto-guide progress: read from real workspace changes ----------
   Guide steps (in order): 1 merge duplicates, 2 scoring rules,
   3 round-robin assignment, 4 pipeline moves + forecast, 5 source ROI.
   Thresholds sit beyond the seeded workspace so nothing ticks on load:
   guided seed already carries 2 scoring rules and round-robin routing,
   so scoring needs a 3rd rule the student adds, and assignment needs
   the new_lead → assign_owner automation switched on (seeded OFF)
   while routing stays round-robin. Merges/moves count only genuine
   changes (real duplicate IDs; stage different from the lead's seed
   stage), and forecast/ROI count only their explicit "run" actions. */
function guideProgress(ws: Workspace): { stepsDone: boolean[]; detail: string } {
  const merged = new Set(ws.merged_duplicate_ids.filter(id => DUPLICATE_IDS.includes(id))).size;
  const rules = ws.scoring_rules.length;
  const roundRobinAssign = ws.assignment.mode === 'round_robin' && hasAuto(ws, 'new_lead', 'assign_owner');
  const genuineMoves = Object.entries(ws.pipeline_moves).filter(([id, stage]) => {
    const lead = ALL_LEADS.find(l => l.id === id);
    return !!lead && stage !== lead.stage && (STAGES as string[]).includes(stage);
  }).length;
  const stepsDone = [
    merged >= 8,
    rules >= 3,
    roundRobinAssign,
    genuineMoves >= 3 && ws.forecast_checked,
    ws.roi_checked,
  ];
  const detail = [
    `${merged}/${DUPLICATE_IDS.length} duplicates merged (need 8)`,
    `${rules} scoring rules (need 3)`,
    roundRobinAssign ? 'round-robin auto-assign on'
      : ws.assignment.mode !== 'round_robin' ? `routing ${ws.assignment.mode} (need round-robin + auto-assign)`
      : 'round-robin set, auto-assign off',
    `${genuineMoves} stage moves (need 3), forecast ${ws.forecast_checked ? 'checked' : 'not run'}`,
    `source ROI ${ws.roi_checked ? 'checked' : 'not run'}`,
  ].join(' · ');
  return { stepsDone, detail };
}
function starterWith(mut: (ws: Workspace) => void): () => Workspace {
  return () => { const ws = guidedWorkspace(); mut(ws); return ws; };
}
const TASKS: StudentTask[] = [
  { id: 1, title: 'Clean the duplicates', xp: 70,
    brief: 'The CRM has duplicate leads (same email + phone from different sources). Merge them so counsellors stop calling the same person twice. Go to Capture & Data → Duplicate merge.',
    starter: starterWith(ws => { ws.merged_duplicate_ids = []; }),
    criteria: [
      { label: 'Duplicates merged', target: '≥ 8 merged', achieved: ws => `${ws.merged_duplicate_ids.length} merged`, met: ws => ws.merged_duplicate_ids.length >= 8, hint: 'Capture & Data tab → Merge button on each duplicate group.' },
      { label: 'Duplicates remaining', target: '≤ 4 left', achieved: (_ws, m) => `${m.duplicatesLeft} left`, met: (_ws, m) => m.duplicatesLeft <= 4, hint: 'There are 11 duplicate records in the seed data.' },
      { label: 'Capture form asks consent', target: 'Consent ON', achieved: ws => ws.form.consent ? 'Consent ON' : 'Consent OFF', met: ws => ws.form.consent, hint: 'Form builder → tick the consent checkbox.' },
    ] },
  { id: 2, title: 'Build a scoring model', xp: 90,
    brief: 'Counsellors cannot call 120 leads a day. Build a lead-scoring model in the Scoring tab: budget + engagement + recency (fresh leads score, stale leads lose points). Hot ≥ 60, Warm ≥ 30.',
    starter: starterWith(ws => { ws.scoring_rules = []; }),
    criteria: [
      { label: 'Scoring rules', target: '≥ 4 rules', achieved: ws => `${ws.scoring_rules.length} rules`, met: ws => ws.scoring_rules.length >= 4, hint: 'Try: budget ≥ 50000 (+30), engagement ≥ 70 (+30), recency_days ≤ 3 (+20), source = Referral (+15).' },
      { label: 'Uses budget + engagement', target: 'Both fields', achieved: ws => [...new Set(ws.scoring_rules.map(r => r.field))].join(', ') || 'none', met: ws => ws.scoring_rules.some(r => r.field === 'budget') && ws.scoring_rules.some(r => r.field === 'engagement'), hint: 'Money + interest are the two strongest buying signals.' },
      { label: 'Stale leads lose points', target: 'Recency rule with negative points', achieved: ws => ws.scoring_rules.filter(r => r.field === 'recency_days').map(r => `${r.operator}${r.value}:${r.points}`).join(' ') || 'none', met: ws => ws.scoring_rules.some(r => r.field === 'recency_days' && r.points < 0), hint: 'Add recency_days ≥ 15 with −20 points.' },
      { label: 'Hot list is callable', target: '5–45 hot leads', achieved: (_ws, m) => `${m.hot} hot / ${m.warm} warm / ${m.cold} cold`, met: (_ws, m) => m.hot >= 5 && m.hot <= 45, hint: 'If everyone is hot, nobody is. Tune points so hot stays a short call list.' },
    ] },
  { id: 3, title: 'Assign owners + set an SLA', xp: 80,
    brief: 'Leads wait too long for a first reply. Switch assignment from round-robin to city or language based routing, set a first-response SLA of 4 hours or less, and auto-assign new leads.',
    starter: starterWith(ws => { ws.assignment = { mode: 'round_robin', sla_hours: 72 }; ws.automations.forEach(a => { if (a.action === 'assign_owner') a.enabled = false; }); }),
    criteria: [
      { label: 'Routing mode', target: 'City or Language', achieved: ws => ws.assignment.mode, met: ws => ws.assignment.mode !== 'round_robin', hint: 'Scoring tab → Assignment: pick City-based or Language-based.' },
      { label: 'First-response SLA', target: '≤ 4 hours', achieved: ws => `${ws.assignment.sla_hours}h`, met: ws => ws.assignment.sla_hours <= 4, hint: 'Speed-to-lead: replies inside 1 hour convert far better (see Reports).' },
      { label: 'Auto-assign automation', target: 'new_lead → assign_owner ON', achieved: ws => hasAuto(ws, 'new_lead', 'assign_owner') ? 'ON' : 'OFF', met: ws => hasAuto(ws, 'new_lead', 'assign_owner'), hint: 'Automations tab → toggle “New lead arrives → Auto-assign owner”.' },
    ] },
  { id: 4, title: 'Qualify the pipeline', xp: 90,
    brief: 'Work the Pipeline kanban: move at least 8 leads to their correct stage, push at least 3 into Qualified/Demo, and record a lost reason for anything you mark Lost.',
    starter: starterWith(ws => { ws.pipeline_moves = {}; ws.lost_reasons = {}; }),
    criteria: [
      { label: 'Leads moved', target: '≥ 8 moves', achieved: ws => `${Object.keys(ws.pipeline_moves).length} moves`, met: ws => Object.keys(ws.pipeline_moves).length >= 8, hint: 'Pipeline tab → ◀ ▶ buttons on lead cards.' },
      { label: 'Advanced to Qualified/Demo', target: '≥ 3 leads', achieved: ws => `${Object.values(ws.pipeline_moves).filter(s => s === 'Qualified' || s === 'Demo').length} leads`, met: ws => Object.values(ws.pipeline_moves).filter(s => s === 'Qualified' || s === 'Demo').length >= 3, hint: 'Hot leads stuck in New/Contacted should move forward.' },
      { label: 'Lost moves have reasons', target: 'Every Lost move explained', achieved: ws => { const lost = Object.entries(ws.pipeline_moves).filter(([, s]) => s === 'Lost'); return lost.length ? `${lost.filter(([id]) => ws.lost_reasons[id]).length}/${lost.length} explained` : 'no Lost moves'; }, met: ws => Object.entries(ws.pipeline_moves).every(([id, s]) => s !== 'Lost' || !!ws.lost_reasons[id]), hint: 'Open the lead drawer and pick a lost reason, or avoid Lost moves.' },
    ] },
  { id: 5, title: 'Clear overdue follow-ups', xp: 80,
    brief: 'Follow-ups are slipping. In Tasks & Follow-ups, complete at least 6 overdue follow-ups, create 2 new reminder tasks, and complete at least 1 task.',
    starter: starterWith(ws => { ws.followups_done = []; }),
    criteria: [
      { label: 'Overdue follow-ups done', target: '≥ 6 done', achieved: ws => `${ws.followups_done.length} done`, met: ws => ws.followups_done.length >= 6, hint: 'Tasks & Follow-ups → “Mark follow-up done” on overdue leads.' },
      { label: 'Reminder tasks created', target: '≥ 6 tasks total (4 seeded + 2 new)', achieved: ws => `${ws.tasks.length} tasks`, met: ws => ws.tasks.length >= 6, hint: 'Use the Create task form with a lead ID and due date.' },
      { label: 'Tasks completed', target: '≥ 1 completed', achieved: ws => `${ws.tasks.filter(t => t.done).length} completed`, met: ws => ws.tasks.some(t => t.done), hint: 'Tick a task checkbox to complete it.' },
    ] },
  { id: 6, title: 'Automate the busywork', xp: 80,
    brief: 'Turn on automations so nothing depends on memory: welcome new leads, chase no-responses, celebrate wins. Enable at least 4 rules covering new-lead, no-response and deal-won triggers.',
    starter: starterWith(ws => { ws.automations.forEach(a => { a.enabled = false; }); }),
    criteria: [
      { label: 'Automations enabled', target: '≥ 4 ON', achieved: ws => `${enabledAutos(ws).length} ON`, met: ws => enabledAutos(ws).length >= 4, hint: 'Automations tab → toggle rules on.' },
      { label: 'New-lead + no-response covered', target: 'Both triggers ON', achieved: ws => `new_lead ${hasAuto(ws, 'new_lead') ? '✓' : '✗'} · no_response ${hasAuto(ws, 'no_response_24h') ? '✓' : '✗'}`, met: ws => hasAuto(ws, 'new_lead') && hasAuto(ws, 'no_response_24h'), hint: 'Welcome message + 24h chase task are the classic pair.' },
      { label: 'Deal-won automation', target: 'deal_won trigger ON', achieved: ws => hasAuto(ws, 'deal_won') ? 'ON' : 'OFF', met: ws => hasAuto(ws, 'deal_won'), hint: 'Ask happy students for a review automatically.' },
    ] },
  { id: 7, title: 'Forecast the month', xp: 70,
    brief: 'Management wants a number. Run the weighted forecast in Pipeline, tidy at least 2 deals into the right stage first, and tag lost reasons on at least 5 lost leads (Reports tab).',
    starter: starterWith(ws => { ws.forecast_checked = false; ws.lost_reasons = {}; }),
    criteria: [
      { label: 'Forecast run', target: 'Weighted forecast checked', achieved: (ws, m) => ws.forecast_checked ? inr(m.forecast) : 'not run', met: ws => ws.forecast_checked, hint: 'Pipeline tab → “Run weighted forecast”.' },
      { label: 'Pipeline tidied', target: '≥ 2 stage moves', achieved: ws => `${Object.keys(ws.pipeline_moves).length} moves`, met: ws => Object.keys(ws.pipeline_moves).length >= 2, hint: 'A forecast is only as honest as the stages behind it.' },
      { label: 'Lost reasons tagged', target: '≥ 5 lost leads explained', achieved: ws => `${Object.keys(ws.lost_reasons).length} tagged`, met: ws => Object.keys(ws.lost_reasons).length >= 5, hint: 'Reports tab → Lost reasons section, pick a reason per lead.' },
    ] },
  { id: 8, title: 'Find the best source (ROI)', xp: 80,
    brief: 'Ad money is limited. Run the source ROI analysis in Reports, keep the capture form short (3–5 fields incl. phone) with consent on, and merge at least 5 duplicates so attribution is clean.',
    starter: starterWith(ws => { ws.roi_checked = false; ws.form = { fields: ['name', 'phone', 'email', 'city', 'course', 'budget', 'language'], consent: false }; ws.merged_duplicate_ids = []; }),
    criteria: [
      { label: 'ROI analysis run', target: 'Source ROI checked', achieved: ws => ws.roi_checked ? 'checked' : 'not run', met: ws => ws.roi_checked, hint: 'Reports tab → “Run source ROI analysis”.' },
      { label: 'Short form with phone + consent', target: '3–5 fields, phone, consent ON', achieved: ws => `${ws.form.fields.length} fields (${ws.form.fields.join(', ')}) consent ${ws.form.consent ? 'ON' : 'OFF'}`, met: ws => ws.form.fields.length >= 3 && ws.form.fields.length <= 5 && ws.form.fields.includes('phone') && ws.form.consent, hint: 'Capture & Data → untick extra fields; long forms kill conversion.' },
      { label: 'Attribution cleaned', target: '≥ 5 duplicates merged', achieved: ws => `${ws.merged_duplicate_ids.length} merged`, met: ws => ws.merged_duplicate_ids.length >= 5, hint: 'Duplicates inflate one source and hide the real winner.' },
    ] },
  { id: 9, title: 'Rescue cold leads', xp: 80,
    brief: 'Cold leads already cost money to acquire. Rescue at least 5 cold leads into a re-engagement push, enable the cold-30-days nurture automation, and complete 3 follow-ups.',
    starter: starterWith(ws => { ws.rescued_ids = []; ws.followups_done = []; ws.automations.forEach(a => { if (a.trigger === 'cold_30d') a.enabled = false; }); }),
    criteria: [
      { label: 'Cold leads rescued', target: '≥ 5 rescued', achieved: ws => `${ws.rescued_ids.length} rescued`, met: ws => ws.rescued_ids.length >= 5, hint: 'Reports tab → Cold-lead rescue list → Rescue buttons.' },
      { label: 'Cold nurture automation', target: 'cold_30d trigger ON', achieved: ws => hasAuto(ws, 'cold_30d') ? 'ON' : 'OFF', met: ws => hasAuto(ws, 'cold_30d'), hint: 'Automations tab → “Cold for 30 days → Send nurture email”.' },
      { label: 'Follow-ups completed', target: '≥ 3 done', achieved: ws => `${ws.followups_done.length} done`, met: ws => ws.followups_done.length >= 3, hint: 'Tasks & Follow-ups tab.' },
    ] },
  { id: 10, title: 'Capstone: run the whole CRM', xp: 150,
    brief: 'Independent mode, empty CRM setup. Do it all: clean duplicates, scoring model, routing + SLA, qualify pipeline, follow-ups, automations, forecast, ROI, rescue cold leads, short consent form.',
    starter: () => emptyWorkspace('independent'),
    criteria: [
      { label: 'Duplicates merged', target: '≥ 8', achieved: ws => `${ws.merged_duplicate_ids.length}`, met: ws => ws.merged_duplicate_ids.length >= 8, hint: '' },
      { label: 'Scoring model', target: '≥ 4 rules incl. recency penalty', achieved: ws => `${ws.scoring_rules.length} rules`, met: ws => ws.scoring_rules.length >= 4 && ws.scoring_rules.some(r => r.field === 'recency_days' && r.points < 0), hint: '' },
      { label: 'Routing + SLA', target: 'City/Language, SLA ≤ 4h', achieved: ws => `${ws.assignment.mode}, ${ws.assignment.sla_hours}h`, met: ws => ws.assignment.mode !== 'round_robin' && ws.assignment.sla_hours <= 4, hint: '' },
      { label: 'Pipeline + follow-ups', target: '≥ 8 moves, ≥ 6 follow-ups', achieved: ws => `${Object.keys(ws.pipeline_moves).length} moves, ${ws.followups_done.length} follow-ups`, met: ws => Object.keys(ws.pipeline_moves).length >= 8 && ws.followups_done.length >= 6, hint: '' },
      { label: 'Automations', target: '≥ 4 enabled', achieved: ws => `${enabledAutos(ws).length} ON`, met: ws => enabledAutos(ws).length >= 4, hint: '' },
      { label: 'Forecast + ROI + rescue + form', target: 'All checked, ≥ 5 rescued, consent form', achieved: ws => `forecast ${ws.forecast_checked ? '✓' : '✗'} ROI ${ws.roi_checked ? '✓' : '✗'} rescued ${ws.rescued_ids.length}`, met: ws => ws.forecast_checked && ws.roi_checked && ws.rescued_ids.length >= 5 && ws.form.consent && ws.form.fields.includes('phone') && ws.form.fields.length <= 5, hint: '' },
    ] },
];
interface GradeResult { task_id: number; score: number; passed: boolean; xp_earned: number; feedback: string; next_task_id: number | null; source: string;
  criteria_results: { label: string; target: string; achieved: string; met: boolean }[] }
function localGrade(task: StudentTask, ws: Workspace, m: Metrics): GradeResult {
  const results = task.criteria.map(c => ({ label: c.label, target: c.target, achieved: c.achieved(ws, m), met: c.met(ws, m) }));
  const score = Math.round((results.filter(r => r.met).length / results.length) * 100);
  const passed = score >= 70;
  return { task_id: task.id, score, passed, xp_earned: passed ? task.xp : 0, source: 'local mirror',
    feedback: passed ? `Task passed — +${task.xp} XP. ${task.id < 10 ? 'Next task is unlocked.' : 'Capstone complete — CRM mastered! 🎉'}`
      : 'Not yet — check the target vs achieved rows and fix the ✗ items.',
    next_task_id: passed && task.id < 10 ? task.id + 1 : null, criteria_results: results };
}

/* ---------- main component ---------- */
type Tab = 'dashboard' | 'leads' | 'pipeline' | 'scoring' | 'tasks' | 'automations' | 'capture' | 'reports' | 'student';
const TABS: { id: Tab; label: string }[] = [
  { id: 'dashboard', label: 'Dashboard' }, { id: 'leads', label: 'Leads' }, { id: 'pipeline', label: 'Pipeline' },
  { id: 'scoring', label: 'Scoring & Assignment' }, { id: 'tasks', label: 'Tasks & Follow-ups' },
  { id: 'automations', label: 'Automations' }, { id: 'capture', label: 'Capture & Data' },
  { id: 'reports', label: 'Reports' }, { id: 'student', label: '🎓 Student Tasks' },
];

export default function CrmLab({ scenario }: { scenario?: ScenarioContext } = {}) {
  const actual = scenario?.mode === 'actual';
  const [tab, setTab] = useState<Tab>('dashboard');
  const [mode, setMode] = useState<Mode>(actual ? 'independent' : 'guided');
  const freshWs = (): Workspace => emptyWorkspace(actual ? 'independent' : 'guided');
  const [ws, setWs] = useState<Workspace>(() => {
    try { const s = localStorage.getItem(scenario ? scenario.storageKey('draft') : 'crmlab-draft-guided'); if (s) return { ...freshWs(), ...JSON.parse(s) }; } catch { /* ignore */ }
    return freshWs();
  });
  const [apiState, setApiState] = useState<'checking' | 'api' | 'local'>('checking');
  const [scenarioNote, setScenarioNote] = useState('');
  const [serverTasks, setServerTasks] = useState<Record<number, { title?: string; xp?: number }>>({});
  const [activeTaskId, setActiveTaskId] = useState<number | null>(null);
  const [grade, setGrade] = useState<GradeResult | null>(null);
  const [simResult, setSimResult] = useState<string>('');
  const [passed, setPassed] = useState<Record<number, boolean>>(() => {
    try { return JSON.parse(localStorage.getItem(scenario ? scenario.storageKey('passed') : 'crmlab-passed') || '{}'); } catch { return {}; }
  });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [extraActivity, setExtraActivity] = useState<Record<string, Activity[]>>({});
  const [toast, setToast] = useState('');

  const m = useMemo(() => computeMetrics(ws), [ws]);
  const tasks = useMemo(() => TASKS.map(t => ({ ...t, title: serverTasks[t.id]?.title || t.title, xp: serverTasks[t.id]?.xp || t.xp })), [serverTasks]);
  const activeTask = tasks.find(t => t.id === activeTaskId) || null;
  const xpEarned = tasks.filter(t => passed[t.id]).reduce((s, t) => s + t.xp, 0);
  const selected = ALL_LEADS.find(l => l.id === selectedId) || null;

  useEffect(() => {
    api('/simulators/crmlab/scenario/').then((d: any) => {
      setApiState('api');
      if (d?.title || d?.brief || d?.name) setScenarioNote(String(d.title || d.brief || d.name));
    }).catch(() => setApiState('local'));
    api('/simulators/crmlab/tasks/').then((d: any) => {
      const rows = Array.isArray(d) ? d : d?.results || d?.tasks || [];
      const map: Record<number, { title?: string; xp?: number }> = {};
      rows.forEach((r: any, i: number) => { map[Number(r.id ?? i + 1)] = { title: r.title, xp: r.xp }; });
      if (Object.keys(map).length) setServerTasks(map);
    }).catch(() => { /* local tasks stand */ });
  }, []);
  useEffect(() => { try { localStorage.setItem(scenario ? scenario.storageKey('draft') : `crmlab-draft-${mode}`, JSON.stringify(ws)); } catch { /* ignore */ } }, [ws, mode]); // eslint-disable-line react-hooks/exhaustive-deps
  const reportRef = useRef(scenario?.report); reportRef.current = scenario?.report;
  useEffect(() => {
    const health = Math.round(
      pct(ws.merged_duplicate_ids.length, DUPLICATE_IDS.length) * 0.2 +
      Math.min(100, ws.scoring_rules.length * 25) * 0.2 +
      Math.min(100, enabledAutos(ws).length * 25) * 0.2 +
      (ws.assignment.sla_hours <= 4 ? 100 : ws.assignment.sla_hours <= 24 ? 60 : 25) * 0.2 +
      pct(ws.followups_done.length, Math.max(1, m.overdue.length + ws.followups_done.length)) * 0.2);
    const hasWork = ws.merged_duplicate_ids.length > 0
      || ws.scoring_rules.length > 0 || enabledAutos(ws).length > 0
      || Object.keys(ws.pipeline_moves).length > 0
      || ws.followups_done.length > 0 || ws.forecast_checked || ws.roi_checked
      || ws.form.consent;
    reportRef.current?.({ workspace: ws,
      score: actual || hasWork ? health : null });
  }, [ws, m]);
  // Auto-guide: student performs in the tabs, guide reads the workspace
  // and ticks/advances itself — no checkboxes. Guided mode only.
  useEffect(() => {
    if (actual || mode !== 'guided') return;
    const { stepsDone, detail } = guideProgress(ws);
    emitScenarioProgress({ toolId: 'crmlab', stepsDone, detail });
  }, [ws, mode, actual]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 3200); return () => clearTimeout(t); }, [toast]);

  const upd = (fn: (w: Workspace) => Workspace) => setWs(prev => fn(clone(prev)));
  function switchMode(next: Mode) {
    setMode(next); setGrade(null);
    try { const s = localStorage.getItem(`crmlab-draft-${next}`); setWs(s ? { ...(emptyWorkspace(next)), ...JSON.parse(s), mode: next } : emptyWorkspace(next)); }
    catch { setWs(emptyWorkspace(next)); }
  }
  function startTask(t: StudentTask) {
    const starter = t.starter(); setWs(starter); setMode(starter.mode); setActiveTaskId(t.id); setGrade(null); setSimResult('');
    setTab(t.id === 1 || t.id === 8 ? 'capture' : t.id === 2 || t.id === 3 ? 'scoring' : t.id === 4 || t.id === 7 ? 'pipeline' : t.id === 5 ? 'tasks' : t.id === 6 ? 'automations' : t.id === 9 ? 'reports' : 'dashboard');
    setToast(`Task ${t.id} starter loaded — read the brief above, then work the tabs.`);
  }
  async function gradeActive() {
    if (!activeTask) return;
    const attempt_id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    let result: GradeResult;
    try {
      const r: any = await post('/simulators/crmlab/tasks/grade/', { task_id: activeTask.id, workspace: ws, attempt_id });
      const local = localGrade(activeTask, ws, m);
      result = {
        task_id: Number(r.task_id ?? activeTask.id), score: Number(r.score ?? local.score),
        passed: Boolean(r.passed ?? (Number(r.score ?? 0) >= 70)),
        xp_earned: Number(r.xp_earned ?? (r.passed ? activeTask.xp : 0)),
        feedback: String(r.feedback || local.feedback), source: 'server',
        next_task_id: r.next_task_id ?? local.next_task_id,
        criteria_results: Array.isArray(r.criteria_results) && r.criteria_results.length
          ? r.criteria_results.map((c: any) => ({ label: String(c.label || c.criterion || ''), target: String(c.target ?? ''), achieved: String(c.achieved ?? ''), met: Boolean(c.met ?? c.passed) }))
          : local.criteria_results,
      };
    } catch { result = localGrade(activeTask, ws, m); }
    setGrade(result);
    if (result.passed) {
      const next = { ...passed, [activeTask.id]: true }; setPassed(next);
      try { localStorage.setItem(scenario ? scenario.storageKey('passed') : 'crmlab-passed', JSON.stringify(next)); } catch { /* ignore */ }
    }
    setTab('student');
  }
  async function runSimulate() {
    try {
      const r: any = await post('/simulators/crmlab/simulate/', { workspace: ws });
      setApiState('api');
      setSimResult(`Server simulation: ${JSON.stringify(r).slice(0, 420)}`);
    } catch {
      setApiState('local');
      const health = Math.round(
        pct(ws.merged_duplicate_ids.length, DUPLICATE_IDS.length) * 0.2 +
        Math.min(100, ws.scoring_rules.length * 25) * 0.2 +
        Math.min(100, enabledAutos(ws).length * 25) * 0.2 +
        (ws.assignment.sla_hours <= 4 ? 100 : ws.assignment.sla_hours <= 24 ? 60 : 25) * 0.2 +
        pct(ws.followups_done.length, Math.max(1, m.overdue.length + ws.followups_done.length)) * 0.2);
      setSimResult(`Local simulation — CRM health ${health}/100 · ${m.active.length} active leads (${m.hot} hot / ${m.warm} warm / ${m.cold} cold) · conversion ${m.conversion}% · weighted forecast ${inr(m.forecast)} · ${m.overdue.length} overdue follow-ups · ${m.duplicatesLeft} duplicates left · ${m.slaBreaches} SLA breaches at ${ws.assignment.sla_hours}h.`);
    }
  }
  const moveLead = (id: string, stage: Stage) => upd(w => { w.pipeline_moves[id] = stage; return w; });

  return (
    <div className="crmlab">
      <header className="cl-topbar">
        <div className="cl-brand">
          <div className="cl-logo">◉</div>
          <div><strong>CrmLab</strong><small>Lead CRM simulator — {scenario ? `${scenario.business.name} (${scenario.business.category}, ${scenario.business.city})` : 'fictional training institute'}, no real customer data</small></div>
          <span className="cl-sim">SIMULATED</span>
          <span className={`cl-api ${apiState}`}>{apiState === 'api' ? '● Backend connected' : apiState === 'local' ? '○ Local mirror (standalone)' : '… checking backend'}</span>
        </div>
        <div className="cl-top-actions">
          {!actual && <span className="cl-xp">{xpEarned} / 870 XP</span>}
          {!scenario && <div className="cl-seg">
            <button className={mode === 'guided' ? 'on' : ''} onClick={() => switchMode('guided')}>Guided</button>
            <button className={mode === 'independent' ? 'on' : ''} onClick={() => switchMode('independent')}>Independent</button>
          </div>}
          <button className="cl-btn" onClick={runSimulate}>▶ Run simulation</button>
        </div>
      </header>
      {!scenario && scenarioNote && <p className="cl-scenario">Scenario: {scenarioNote}</p>}
      {toast && <div className="cl-toast">{toast}</div>}
      {simResult && <div className="cl-simresult">{simResult}<button onClick={() => setSimResult('')}>✕</button></div>}

      {!actual && activeTask && (
        <section className="cl-brief">
          <div className="cl-brief-head">
            <h3>Task {activeTask.id}: {activeTask.title} <span className="cl-chip">+{activeTask.xp} XP</span>
              {passed[activeTask.id] && <span className="cl-chip ok">✓ Passed</span>}</h3>
            <div>
              <button className="cl-btn primary" onClick={gradeActive}>Grade my work</button>{' '}
              <button className="cl-btn ghost" onClick={() => { setActiveTaskId(null); setGrade(null); }}>Exit task</button>
            </div>
          </div>
          <p>{activeTask.brief}</p>
          <ul className="cl-checklist">
            {activeTask.criteria.map((c, i) => {
              const met = c.met(ws, m);
              return <li key={i} className={met ? 'met' : ''}>{met ? '✅' : '⬜'} <strong>{c.label}</strong> — target {c.target} · now: {c.achieved(ws, m)}
                {!met && mode === 'guided' && c.hint && <em> Hint: {c.hint}</em>}</li>;
            })}
          </ul>
        </section>
      )}

      <div className="cl-layout">
      <nav className="cl-tabs cl-right-panel" aria-label="Section navigation">
        <div className="cl-nav-label">Menu</div>
        <div className="cl-menu-list">
          {TABS.filter(t => !actual || t.id !== 'student').map(t => (
            <button key={t.id} type="button" className={tab === t.id ? 'on' : ''} aria-current={tab === t.id ? 'page' : undefined} onClick={() => setTab(t.id)}>
              <span>{t.label}</span>
              {t.id === 'tasks' && m.overdue.length > 0 && <span className="cl-badge">{m.overdue.length} overdue</span>}
              {t.id === 'capture' && m.duplicatesLeft > 0 && <span className="cl-badge">{m.duplicatesLeft} duplicates</span>}
            </button>
          ))}
        </div>
      </nav>

      <main className="cl-main">
        {tab === 'dashboard' && <Dashboard ws={ws} m={m} go={setTab} openLead={setSelectedId} />}
        {tab === 'leads' && <Leads ws={ws} m={m} openLead={setSelectedId} />}
        {tab === 'pipeline' && <Pipeline ws={ws} m={m} upd={upd} moveLead={moveLead} openLead={setSelectedId} />}
        {tab === 'scoring' && <Scoring ws={ws} m={m} upd={upd} actual={actual} />}
        {tab === 'tasks' && <TasksTab ws={ws} m={m} upd={upd} openLead={setSelectedId} />}
        {tab === 'automations' && <Automations ws={ws} upd={upd} />}
        {tab === 'capture' && <Capture ws={ws} m={m} upd={upd} setToast={setToast} />}
        {tab === 'reports' && <Reports ws={ws} m={m} upd={upd} />}
        {!actual && tab === 'student' && (
          <section>
            <h2>Student Tasks — 10 missions, 870 XP</h2>
            <p className="cl-muted">Sequential unlock. Each task loads a starter workspace with a client brief and a live checklist. Grade when ready — target vs achieved, server-graded when the backend is wired, local mirror otherwise. Guided and independent drafts auto-save in this browser.</p>
            {grade && (
              <section className={`cl-card ${grade.passed ? 'cl-pass' : 'cl-fail'}`}>
                <h3>Task {grade.task_id} — {grade.passed ? `Passed +${grade.xp_earned} XP 🎉` : 'Not yet'} ({grade.score}/100) <span className="cl-chip">{grade.source}</span></h3>
                <p>{grade.feedback}</p>
                <table className="cl-table"><thead><tr><th>Criterion</th><th>Target</th><th>Achieved</th><th>Result</th></tr></thead>
                  <tbody>{grade.criteria_results.map((r, i) => <tr key={i}><td>{r.label}</td><td>{r.target}</td><td>{r.achieved}</td><td>{r.met ? '✅ Met' : '❌ Missed'}</td></tr>)}</tbody></table>
                {grade.next_task_id && <button className="cl-btn primary" onClick={() => { const t = tasks.find(x => x.id === grade.next_task_id); if (t) startTask(t); }}>Start task {grade.next_task_id}</button>}
              </section>
            )}
            <div className="cl-taskgrid">
              {tasks.map(t => {
                const unlocked = t.id === 1 || passed[t.id - 1] || passed[t.id];
                return (
                  <article key={t.id} className={`cl-card cl-task ${unlocked ? '' : 'locked'}`}>
                    <h3>{t.id}. {t.title}</h3>
                    <p className="cl-muted">{t.brief}</p>
                    <p><span className="cl-chip">{passed[t.id] ? '✓ Passed' : unlocked ? 'Available' : '🔒 Locked'} · +{t.xp} XP</span></p>
                    <button className="cl-btn primary" disabled={!unlocked} onClick={() => startTask(t)}>{passed[t.id] ? 'Replay task' : 'Start task'}</button>
                  </article>
                );
              })}
            </div>
          </section>
        )}
      </main>
      </div>

      {selected && (
        <LeadDrawer lead={selected} ws={ws} m={m} upd={upd} moveLead={moveLead}
          note={notes[selected.id] || ''} setNote={v => setNotes({ ...notes, [selected.id]: v })}
          extra={extraActivity[selected.id] || []}
          log={a => setExtraActivity({ ...extraActivity, [selected.id]: [a, ...(extraActivity[selected.id] || [])] })}
          close={() => setSelectedId(null)} />
      )}
      <footer className="cl-footer">CrmLab is a simulated CRM for practice. All 120 leads, names, emails and phone numbers are fictional seed data — nothing here contacts a real person.</footer>
    </div>
  );
}

function Bar({ label, value, max, suffix }: { label: string; value: number; max: number; suffix?: string }) {
  return <div className="cl-bar"><span>{label}</span><div className="cl-track"><div style={{ width: `${max ? Math.max(2, (value / max) * 100) : 0}%` }} /></div><strong>{suffix ?? value}</strong></div>;
}

function Dashboard({ ws, m, go, openLead }: { ws: Workspace; m: Metrics; go: (t: Tab) => void; openLead: (id: string) => void }) {
  const bySource = SOURCES.map(s => ({ s, n: m.active.filter(l => l.source === s).length, won: m.active.filter(l => l.source === s && m.stageOf(l) === 'Won').length }));
  const maxSource = Math.max(...bySource.map(x => x.n), 1);
  const funnel = STAGES.map(s => ({ s, n: m.active.filter(l => m.stageOf(l) === s).length }));
  const maxFunnel = Math.max(...funnel.map(x => x.n), 1);
  const recent = [...m.active].sort((a, b) => a.recencyDays - b.recencyDays).slice(0, 6);
  return (
    <section>
      <h2>Dashboard — December admissions pipeline</h2>
      <p className="cl-muted">120 seeded leads to analyse and clean — existing data, not your work yet. Your merges, scoring rules and moves start from zero.</p>
      <div className="cl-kpis">
        {[
          ['Active leads', String(m.active.length), `${m.duplicatesLeft} duplicates to merge`],
          ['Hot leads', String(m.hot), ws.scoring_rules.length ? `${m.warm} warm · ${m.cold} cold` : 'build a scoring model'],
          ['Conversion (Won)', `${m.conversion}%`, `${m.won} won · ${m.lost} lost`],
          ['Weighted forecast', inr(m.forecast), `pipeline ${inr(m.pipelineValue)}`],
          ['Overdue follow-ups', String(m.overdue.length), 'needs action today'],
          ['Avg first response', `${m.avgResponse}h`, `${m.slaBreaches} breaches at ${ws.assignment.sla_hours}h SLA`],
        ].map(([k, v, sub]) => <div key={k} className="cl-kpi"><span>{k}</span><strong>{v}</strong><small>{sub}</small></div>)}
      </div>
      <div className="cl-cols">
        <div className="cl-card"><h3>Leads by source</h3>
          {bySource.map(x => <Bar key={x.s} label={x.s} value={x.n} max={maxSource} suffix={`${x.n} (${x.won} won)`} />)}
          <button className="cl-btn" onClick={() => go('reports')}>See source ROI →</button></div>
        <div className="cl-card"><h3>Pipeline funnel</h3>
          {funnel.map(x => <Bar key={x.s} label={x.s} value={x.n} max={maxFunnel} />)}
          <button className="cl-btn" onClick={() => go('pipeline')}>Open kanban →</button></div>
        <div className="cl-card"><h3>Freshest activity</h3>
          {recent.map(l => <p key={l.id} className="cl-rowlink" onClick={() => openLead(l.id)}>
            <strong>{l.name}</strong> · {l.course} · {l.source}<br /><small>{l.recencyDays === 0 ? 'today' : `${l.recencyDays}d ago`} · {m.stageOf(l)} · {ws.scoring_rules.length ? `score ${m.scoreOf(l)}` : 'unscored'} · {l.owner}</small></p>)}
          <button className="cl-btn" onClick={() => go('leads')}>All leads →</button></div>
      </div>
    </section>
  );
}

function Leads({ ws, m, openLead }: { ws: Workspace; m: Metrics; openLead: (id: string) => void }) {
  const [q, setQ] = useState(''); const [source, setSource] = useState('All'); const [stage, setStage] = useState('All');
  const [owner, setOwner] = useState('All'); const [temp, setTemp] = useState('All'); const [sort, setSort] = useState('score');
  const [shown, setShown] = useState(25);
  const has = ws.scoring_rules.length > 0;
  const rows = useMemo(() => {
    let r = m.active.filter(l =>
      (source === 'All' || l.source === source) && (stage === 'All' || m.stageOf(l) === stage) &&
      (owner === 'All' || l.owner === owner) && (temp === 'All' || tempOf(m.scoreOf(l), has) === temp) &&
      (`${l.name} ${l.email} ${l.phone} ${l.city} ${l.course} ${l.id}`.toLowerCase().includes(q.toLowerCase())));
    const key: Record<string, (l: Lead) => number> = { score: l => -m.scoreOf(l), budget: l => -l.budget, recency: l => l.recencyDays, deal: l => -l.dealValue, response: l => l.responseHours, engagement: l => -l.engagement };
    return r.sort((a, b) => (key[sort] || key.score)(a) - (key[sort] || key.score)(b));
  }, [q, source, stage, owner, temp, sort, m, has]);
  return (
    <section>
      <h2>Leads ({rows.length} of {m.active.length} active)</h2>
      <div className="cl-filters">
        <input placeholder="Search name, email, phone, city, course, ID…" value={q} onChange={e => setQ(e.target.value)} />
        <select value={source} onChange={e => setSource(e.target.value)}><option>All</option>{SOURCES.map(s => <option key={s}>{s}</option>)}</select>
        <select value={stage} onChange={e => setStage(e.target.value)}><option>All</option>{STAGES.map(s => <option key={s}>{s}</option>)}</select>
        <select value={owner} onChange={e => setOwner(e.target.value)}><option>All</option>{OWNERS.map(s => <option key={s}>{s}</option>)}</select>
        <select value={temp} onChange={e => setTemp(e.target.value)}><option>All</option><option>Hot</option><option>Warm</option><option>Cold</option><option>Unscored</option></select>
        <select value={sort} onChange={e => setSort(e.target.value)}>
          <option value="score">Sort: score ↓</option><option value="budget">Sort: budget ↓</option>
          <option value="recency">Sort: freshest</option><option value="deal">Sort: deal value ↓</option>
          <option value="response">Sort: fastest response</option><option value="engagement">Sort: engagement ↓</option>
        </select>
      </div>
      <div className="cl-tablewrap"><table className="cl-table">
        <thead><tr><th>Lead</th><th>Source</th><th>City / Language</th><th>Budget</th><th>Engage</th><th>Score</th><th>Stage</th><th>Owner</th><th>Deal</th><th>Reply</th></tr></thead>
        <tbody>{rows.slice(0, shown).map(l => {
          const t = tempOf(m.scoreOf(l), has);
          return <tr key={l.id} onClick={() => openLead(l.id)} className="cl-clickable">
            <td><strong>{l.name}</strong>{l.duplicateOf && <span className="cl-chip warn">dup of {l.duplicateOf}</span>}<br /><small>{l.id} · {l.course} · {l.recencyDays}d ago</small></td>
            <td>{l.source}<br /><small>{l.utm.campaign}</small></td>
            <td>{l.city}<br /><small>{l.language}</small></td>
            <td>{inr(l.budget)}</td><td>{l.engagement}</td>
            <td><span className={`cl-temp ${t.toLowerCase()}`}>{has ? `${m.scoreOf(l)} ${t}` : '—'}</span></td>
            <td>{m.stageOf(l)}</td><td>{l.owner.split(' ')[0]}</td>
            <td>{inr(l.dealValue)}<br /><small>{STAGE_PROB[m.stageOf(l)]}%</small></td>
            <td>{l.responseHours}h</td></tr>;
        })}</tbody></table></div>
      {rows.length > shown && <button className="cl-btn" onClick={() => setShown(shown + 25)}>Show more ({rows.length - shown} remaining)</button>}
      {rows.length === 0 && <p className="cl-muted">No leads match these filters.</p>}
    </section>
  );
}

function LeadDrawer({ lead, ws, m, upd, moveLead, note, setNote, extra, log, close }: {
  lead: Lead; ws: Workspace; m: Metrics; upd: (fn: (w: Workspace) => Workspace) => void;
  moveLead: (id: string, s: Stage) => void; note: string; setNote: (v: string) => void;
  extra: Activity[]; log: (a: Activity) => void; close: () => void;
}) {
  const stage = m.stageOf(lead); const has = ws.scoring_rules.length > 0;
  return (
    <div className="cl-drawer-wrap" onClick={close}>
      <aside className="cl-drawer" onClick={e => e.stopPropagation()}>
        <button className="cl-btn ghost cl-drawer-x" onClick={close}>✕</button>
        <h3>{lead.name} <span className="cl-chip">{lead.id}</span>
          <span className={`cl-temp ${tempOf(m.scoreOf(lead), has).toLowerCase()}`}>{has ? `${m.scoreOf(lead)} · ${tempOf(m.scoreOf(lead), has)}` : 'Unscored'}</span></h3>
        <p className="cl-muted">{lead.email}<br />{lead.phone} · {lead.city} · {lead.language}</p>
        <div className="cl-detailgrid">
          <span>Course<strong>{lead.course}</strong></span><span>Budget<strong>{inr(lead.budget)}</strong></span>
          <span>Deal<strong>{inr(lead.dealValue)} @ {STAGE_PROB[stage]}%</strong></span><span>Owner<strong>{lead.owner}</strong></span>
          <span>Source<strong>{lead.source}</strong></span><span>Engagement<strong>{lead.engagement}/100</strong></span>
          <span>First reply<strong>{lead.responseHours}h</strong></span><span>Last active<strong>{lead.recencyDays}d ago</strong></span>
        </div>
        <p><small>UTM: source={lead.utm.source} · medium={lead.utm.medium} · campaign={lead.utm.campaign}</small></p>
        {lead.duplicateOf && <p className="cl-warn">⚠ Same email & phone as {lead.duplicateOf} — merge it in Capture & Data.</p>}
        <label>Pipeline stage
          <select value={stage} onChange={e => moveLead(lead.id, e.target.value as Stage)}>{STAGES.map(s => <option key={s}>{s}</option>)}</select></label>
        {stage === 'Lost' && <label>Lost reason
          <select value={ws.lost_reasons[lead.id] || ''} onChange={e => upd(w => { w.lost_reasons[lead.id] = e.target.value; return w; })}>
            <option value="">— pick a reason —</option>{LOST_REASONS.map(r => <option key={r}>{r}</option>)}</select></label>}
        <div className="cl-logrow">
          {['Call', 'WhatsApp', 'Email', 'Demo booked'].map(t =>
            <button key={t} className="cl-btn" onClick={() => log({ type: t, text: `${t} logged by you (simulated)`, daysAgo: 0 })}>+ Log {t}</button>)}
        </div>
        <label>Notes<textarea rows={3} value={note} onChange={e => setNote(e.target.value)} placeholder="Counsellor notes (saved in this session)…" /></label>
        <h4>Timeline</h4>
        <ul className="cl-timeline">
          {[...extra, ...lead.timeline].map((a, i) => <li key={i}><strong>{a.type}</strong> — {a.text} <small>({a.daysAgo === 0 ? 'today' : `${a.daysAgo}d ago`})</small></li>)}
        </ul>
      </aside>
    </div>
  );
}

function Pipeline({ ws, m, upd, moveLead, openLead }: { ws: Workspace; m: Metrics; upd: (fn: (w: Workspace) => Workspace) => void; moveLead: (id: string, s: Stage) => void; openLead: (id: string) => void }) {
  return (
    <section>
      <h2>Pipeline kanban</h2>
      <div className="cl-card cl-forecast">
        <div><strong>Weighted forecast: {inr(m.forecast)}</strong>
          <p className="cl-muted">Open pipeline {inr(m.pipelineValue)} · {Object.keys(ws.pipeline_moves).length} stage moves by you · probability by stage (New 10% → Negotiation 75%).</p></div>
        <button className="cl-btn primary" onClick={() => upd(w => { w.forecast_checked = true; return w; })}>
          {ws.forecast_checked ? '✓ Forecast checked — run again' : 'Run weighted forecast'}</button>
      </div>
      <div className="cl-kanban">
        {STAGES.map((stage, si) => {
          const cards = m.active.filter(l => m.stageOf(l) === stage).sort((a, b) => m.scoreOf(b) - m.scoreOf(a));
          const value = cards.reduce((s, l) => s + l.dealValue, 0);
          return (
            <div key={stage} className="cl-col">
              <h4>{stage} <span className="cl-chip">{cards.length}</span></h4>
              <small>{inr(value)} · {STAGE_PROB[stage]}% weighted {inr(value * STAGE_PROB[stage] / 100)}</small>
              {cards.slice(0, 8).map(l => (
                <article key={l.id} className="cl-deal">
                  <strong onClick={() => openLead(l.id)} className="cl-clickable">{l.name}</strong>
                  <small>{l.course} · {l.source}<br />{inr(l.dealValue)} · {ws.scoring_rules.length ? `score ${m.scoreOf(l)}` : 'unscored'} · {l.owner.split(' ')[0]}</small>
                  <div className="cl-movebtns">
                    <button disabled={si === 0} onClick={() => moveLead(l.id, STAGES[si - 1])}>◀ {si > 0 ? STAGES[si - 1] : ''}</button>
                    <button disabled={si === STAGES.length - 1} onClick={() => moveLead(l.id, STAGES[si + 1])}>{si < STAGES.length - 1 ? STAGES[si + 1] : ''} ▶</button>
                  </div>
                </article>
              ))}
              {cards.length > 8 && <small>+ {cards.length - 8} more in Leads tab (filter by stage)</small>}
            </div>
          );
        })}
      </div>
    </section>
  );
}

const RULE_FIELDS = [
  { id: 'budget', label: 'Budget (₹)', numeric: true }, { id: 'engagement', label: 'Engagement (0–100)', numeric: true },
  { id: 'recency_days', label: 'Days since active', numeric: true }, { id: 'response_hours', label: 'First reply (hours)', numeric: true },
  { id: 'source', label: 'Source', numeric: false }, { id: 'city', label: 'City', numeric: false }, { id: 'language', label: 'Language', numeric: false },
];
function Scoring({ ws, m, upd, actual }: { ws: Workspace; m: Metrics; upd: (fn: (w: Workspace) => Workspace) => void; actual?: boolean }) {
  const [field, setField] = useState('budget'); const [operator, setOperator] = useState('>=');
  const [value, setValue] = useState('50000'); const [points, setPoints] = useState(20);
  const isNum = RULE_FIELDS.find(f => f.id === field)?.numeric;
  const valueOptions = field === 'source' ? SOURCES : field === 'city' ? CITIES : LANGUAGES;
  const top = [...m.active].sort((a, b) => m.scoreOf(b) - m.scoreOf(a)).slice(0, 8);
  const loadByOwner = OWNERS.map(o => ({ o, n: m.active.filter((l, i) => assignedOwner(l, ws, i) === o).length }));
  return (
    <section>
      <h2>Lead scoring & assignment</h2>
      <div className="cl-cols2">
        <div className="cl-card">
          <h3>Scoring rules (Hot ≥ 60 · Warm ≥ 30)</h3>
          {ws.scoring_rules.length === 0 && <p className="cl-muted">No rules yet — every lead is unscored. Add your first rule below.</p>}
          {ws.scoring_rules.map((r, i) => (
            <p key={i} className="cl-rulerow"><code>{r.field} {r.operator} {r.value}</code>
              <strong className={r.points < 0 ? 'cl-neg' : 'cl-pos'}>{r.points > 0 ? '+' : ''}{r.points} pts</strong>
              <span className="cl-muted">matches {m.active.filter(l => ruleMatches(l, r)).length} leads</span>
              <button className="cl-btn ghost" onClick={() => upd(w => { w.scoring_rules.splice(i, 1); return w; })}>Remove</button></p>
          ))}
          <div className="cl-ruleform">
            <select value={field} onChange={e => { setField(e.target.value); setOperator(RULE_FIELDS.find(f => f.id === e.target.value)?.numeric ? '>=' : '='); }}>
              {RULE_FIELDS.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}</select>
            <select value={operator} onChange={e => setOperator(e.target.value)} disabled={!isNum}>
              {['>=', '<=', '>', '<', '='].map(o => <option key={o}>{o}</option>)}</select>
            {isNum
              ? <input type="number" value={value} onChange={e => setValue(e.target.value)} />
              : <select value={valueOptions.includes(value) ? value : valueOptions[0]} onChange={e => setValue(e.target.value)}>{valueOptions.map(o => <option key={o}>{o}</option>)}</select>}
            <input type="number" value={points} onChange={e => setPoints(Number(e.target.value))} title="Points (negative allowed)" />
            <button className="cl-btn primary" onClick={() => upd(w => { w.scoring_rules.push({ field, operator: isNum ? operator : '=', value: isNum ? value : (valueOptions.includes(value) ? value : valueOptions[0]), points }); return w; })}>+ Add rule</button>
          </div>
          {!actual && <p className="cl-muted">Suggested model: budget ≥ 50000 (+30) · engagement ≥ 70 (+30) · recency_days ≤ 3 (+20) · source = Referral (+15) · recency_days ≥ 15 (−20).</p>}
          <div className="cl-tempbar">
            <span className="hot" style={{ flex: Math.max(m.hot, 1) }}>🔥 Hot {m.hot}</span>
            <span className="warm" style={{ flex: Math.max(m.warm, 1) }}>Warm {m.warm}</span>
            <span className="cold" style={{ flex: Math.max(m.cold, 1) }}>Cold {m.cold}</span>
          </div>
          <h4>Top scored leads — call these first</h4>
          {ws.scoring_rules.length === 0
            ? <p className="cl-muted">No scoring rules yet — leads are unscored. Add rules above.</p>
            : top.map(l => <p key={l.id} className="cl-rulerow"><strong>{l.name}</strong><span>{l.course} · {l.source}</span><strong>{m.scoreOf(l)} pts</strong></p>)}
        </div>
        <div className="cl-card">
          <h3>Assignment & first-response SLA</h3>
          <label>Routing mode
            <select value={ws.assignment.mode} onChange={e => upd(w => { w.assignment.mode = e.target.value as Workspace['assignment']['mode']; return w; })}>
              <option value="round_robin">Round robin (equal split)</option>
              <option value="city">City-based (local counsellor)</option>
              <option value="language">Language-based (Tamil/English match)</option>
            </select></label>
          <label>First-response SLA (hours): <strong>{ws.assignment.sla_hours}h</strong>
            <input type="range" min={1} max={72} value={ws.assignment.sla_hours}
              onChange={e => upd(w => { w.assignment.sla_hours = Number(e.target.value); return w; })} /></label>
          <p className={m.slaBreaches > m.active.length / 2 ? 'cl-warn' : 'cl-muted'}>
            At a {ws.assignment.sla_hours}h SLA, {m.slaBreaches} of {m.active.length} leads ({pct(m.slaBreaches, m.active.length)}%) would have breached with their actual reply time (avg {m.avgResponse}h).
            Tighten the SLA <em>and</em> turn on auto-assign + WhatsApp welcome so speed is real, not just a target.</p>
          <h4>Load preview ({ws.assignment.mode.replace('_', ' ')})</h4>
          {loadByOwner.map(x => <Bar key={x.o} label={x.o} value={x.n} max={Math.max(...loadByOwner.map(y => y.n), 1)} suffix={`${x.n} leads`} />)}
        </div>
      </div>
    </section>
  );
}

function TasksTab({ ws, m, upd, openLead }: { ws: Workspace; m: Metrics; upd: (fn: (w: Workspace) => Workspace) => void; openLead: (id: string) => void }) {
  const [title, setTitle] = useState(''); const [leadId, setLeadId] = useState('L001'); const [due, setDue] = useState(dayOffset(1));
  const today = dayOffset(0);
  const sorted = [...ws.tasks].map((t, i) => ({ ...t, i })).sort((a, b) => Number(a.done) - Number(b.done) || a.due.localeCompare(b.due));
  return (
    <section>
      <h2>Tasks & follow-ups</h2>
      <div className="cl-cols2">
        <div className="cl-card">
          <h3>⏰ Overdue follow-ups ({m.overdue.length})</h3>
          {m.overdue.length === 0 && <p className="cl-ok">All caught up — no overdue follow-ups. 🎉</p>}
          {m.overdue.slice(0, 15).map(l => (
            <p key={l.id} className="cl-rulerow">
              <span><strong className="cl-clickable" onClick={() => openLead(l.id)}>{l.name}</strong> · {l.course}<br />
                <small>{Math.abs(l.followupDueDays)}d overdue · {m.stageOf(l)} · {ws.scoring_rules.length ? `score ${m.scoreOf(l)}` : 'unscored'} · {l.owner.split(' ')[0]}</small></span>
              <button className="cl-btn primary" onClick={() => upd(w => { w.followups_done.push(l.id); return w; })}>Mark follow-up done</button>
            </p>
          ))}
          {m.overdue.length > 15 && <p className="cl-muted">+ {m.overdue.length - 15} more overdue — keep going, hottest first in Leads tab.</p>}
          <p className="cl-muted">{ws.followups_done.length} follow-ups completed by you this session.</p>
        </div>
        <div className="cl-card">
          <h3>Reminder tasks ({ws.tasks.filter(t => t.done).length}/{ws.tasks.length} done)</h3>
          {sorted.map(t => (
            <label key={t.i} className={`cl-taskrow ${t.done ? 'done' : t.due < today ? 'overdue' : ''}`}>
              <input type="checkbox" checked={t.done} onChange={() => upd(w => { w.tasks[t.i].done = !w.tasks[t.i].done; return w; })} />
              <span><strong>{t.title}</strong><br /><small>Lead {t.lead_id} · due {t.due}{!t.done && t.due < today ? ' · OVERDUE' : !t.done && t.due === today ? ' · today' : ''}</small></span>
            </label>
          ))}
          <h4>Create task</h4>
          <label>Title<input value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Call about weekend batch" /></label>
          <div className="cl-ruleform">
            <select value={leadId} onChange={e => setLeadId(e.target.value)}>
              {m.active.slice(0, 40).map(l => <option key={l.id} value={l.id}>{l.id} — {l.name}</option>)}</select>
            <input type="date" value={due} onChange={e => setDue(e.target.value)} />
            <button className="cl-btn primary" disabled={!title.trim()}
              onClick={() => { upd(w => { w.tasks.push({ title: title.trim(), lead_id: leadId, due, done: false }); return w; }); setTitle(''); }}>+ Add task</button>
          </div>
        </div>
      </div>
    </section>
  );
}

function Automations({ ws, upd }: { ws: Workspace; upd: (fn: (w: Workspace) => Workspace) => void }) {
  const [trigger, setTrigger] = useState('new_lead'); const [action, setAction] = useState('create_followup_task');
  return (
    <section>
      <h2>Automations — {enabledAutos(ws).length} of {ws.automations.length} enabled</h2>
      <p className="cl-muted">Rules run inside the simulated CRM only. A good starter set: welcome + auto-assign new leads, chase no-responses at 24h, nurture cold leads, ask winners for reviews.</p>
      <div className="cl-autogrid">
        {ws.automations.map((a, i) => (
          <article key={i} className={`cl-card cl-auto ${a.enabled ? 'on' : ''}`}>
            <p><span className="cl-chip">WHEN</span> {TRIGGER_LABEL[a.trigger] || a.trigger}</p>
            <p><span className="cl-chip">THEN</span> {ACTION_LABEL[a.action] || a.action}</p>
            <button className={`cl-btn ${a.enabled ? 'primary' : ''}`}
              onClick={() => upd(w => { w.automations[i].enabled = !w.automations[i].enabled; return w; })}>
              {a.enabled ? '● Enabled — click to pause' : '○ Paused — click to enable'}</button>
          </article>
        ))}
      </div>
      <div className="cl-card">
        <h3>Add a custom rule</h3>
        <div className="cl-ruleform">
          <select value={trigger} onChange={e => setTrigger(e.target.value)}>{Object.entries(TRIGGER_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <span>→</span>
          <select value={action} onChange={e => setAction(e.target.value)}>{Object.entries(ACTION_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <button className="cl-btn primary" onClick={() => upd(w => { w.automations.push({ trigger, action, enabled: true }); return w; })}>+ Add & enable</button>
        </div>
      </div>
    </section>
  );
}

const FORM_FIELDS = ['name', 'phone', 'email', 'city', 'course', 'budget', 'language'];
function Capture({ ws, m, upd, setToast }: { ws: Workspace; m: Metrics; upd: (fn: (w: Workspace) => Workspace) => void; setToast: (s: string) => void }) {
  const [csv, setCsv] = useState('name,email,phone,course\nTest Student,test.student@example.in,+91 9876543210,Digital Marketing\nBad Row,not-an-email,123,Data Analytics\nDup Row,' + ALL_LEADS[0].email + ',+91 9000000000,CAD Design\n,missing.name@example.in,+91 9812345678,UI/UX Design');
  const [csvResult, setCsvResult] = useState<string[] | null>(null);
  const dupGroups = ALL_LEADS.filter(l => l.duplicateOf);
  function validateCsv() {
    const lines = csv.trim().split('\n'); const header = lines[0].toLowerCase().split(',').map(h => h.trim());
    const out: string[] = []; let valid = 0;
    const existingEmails = new Set(ALL_LEADS.map(l => l.email));
    lines.slice(1).forEach((line, i) => {
      const cells = line.split(',').map(c => c.trim());
      const row: Record<string, string> = {}; header.forEach((h, j) => { row[h] = cells[j] || ''; });
      const problems: string[] = [];
      if (!row.name) problems.push('missing name');
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(row.email || '')) problems.push('invalid email');
      else if (existingEmails.has(row.email)) problems.push('email already in CRM (duplicate)');
      if ((row.phone || '').replace(/\D/g, '').length < 10) problems.push('phone too short');
      if (problems.length) out.push(`Row ${i + 2}: ❌ ${problems.join(' · ')}`);
      else { valid++; out.push(`Row ${i + 2}: ✅ ${row.name} ready to import`); }
    });
    out.unshift(`Validated ${lines.length - 1} rows — ${valid} importable, ${lines.length - 1 - valid} rejected. Nothing was imported (demo validation).`);
    setCsvResult(out);
  }
  return (
    <section>
      <h2>Capture form, duplicates & import</h2>
      <div className="cl-cols2">
        <div className="cl-card">
          <h3>Lead capture form builder</h3>
          <div className="cl-fieldchecks">
            {FORM_FIELDS.map(f => (
              <label key={f}><input type="checkbox" checked={ws.form.fields.includes(f)}
                onChange={() => upd(w => { w.form.fields = w.form.fields.includes(f) ? w.form.fields.filter(x => x !== f) : [...w.form.fields, f]; return w; })} /> {f}</label>
            ))}
          </div>
          <label className="cl-taskrow"><input type="checkbox" checked={ws.form.consent}
            onChange={() => upd(w => { w.form.consent = !w.form.consent; return w; })} />
            <span><strong>Consent checkbox</strong><br /><small>“I agree to be contacted about courses” — required for WhatsApp/email follow-up.</small></span></label>
          {ws.form.fields.length > 5 && <p className="cl-warn">⚠ {ws.form.fields.length} fields — every extra field drops form conversion. Aim for 3–5.</p>}
          {!ws.form.fields.includes('phone') && <p className="cl-warn">⚠ No phone field — counsellors cannot call or WhatsApp these leads.</p>}
          {!ws.form.consent && <p className="cl-warn">⚠ No consent — you cannot legally message these leads.</p>}
          <h4>Preview</h4>
          <div className="cl-formpreview">
            <strong>Enquire now — December batch</strong>
            {ws.form.fields.map(f => <label key={f}>{f}<input disabled placeholder={`Your ${f}`} /></label>)}
            {ws.form.consent && <label className="cl-consent"><input type="checkbox" disabled /> I agree to be contacted about courses</label>}
            <button className="cl-btn primary" disabled>Submit (simulated)</button>
          </div>
        </div>
        <div>
          <div className="cl-card">
            <h3>Duplicate merge — {m.duplicatesLeft} remaining</h3>
            {dupGroups.map(d => {
              const orig = ALL_LEADS.find(l => l.id === d.duplicateOf)!;
              const merged = ws.merged_duplicate_ids.includes(d.id);
              return <p key={d.id} className="cl-rulerow">
                <span><strong>{d.id}</strong> ({d.source}) = <strong>{orig.id}</strong> ({orig.source})<br /><small>{d.name} · {d.email}</small></span>
                {merged ? <span className="cl-chip ok">✓ Merged</span>
                  : <button className="cl-btn primary" onClick={() => upd(w => { w.merged_duplicate_ids.push(d.id); return w; })}>Merge into {orig.id}</button>}
              </p>;
            })}
            {m.duplicatesLeft > 0 && <button className="cl-btn" onClick={() => { upd(w => { w.merged_duplicate_ids = [...new Set([...w.merged_duplicate_ids, ...DUPLICATE_IDS])]; return w; }); setToast('All exact duplicates merged.'); }}>Merge all exact duplicates</button>}
            {m.duplicatesLeft === 0 && <p className="cl-ok">CRM is clean — zero duplicates. 🎉</p>}
          </div>
          <div className="cl-card">
            <h3>CSV import validation (demo)</h3>
            <p className="cl-muted">Paste CSV with name,email,phone,course. We validate format + duplicates before anything is imported.</p>
            <textarea rows={6} value={csv} onChange={e => setCsv(e.target.value)} />
            <button className="cl-btn primary" onClick={validateCsv}>Validate CSV</button>
            {csvResult && <ul className="cl-csvresult">{csvResult.map((r, i) => <li key={i}>{r}</li>)}</ul>}
          </div>
        </div>
      </div>
    </section>
  );
}

function Reports({ ws, m, upd }: { ws: Workspace; m: Metrics; upd: (fn: (w: Workspace) => Workspace) => void }) {
  const convRows = (key: (l: Lead) => string, keys: string[]) => keys.map(k => {
    const rows = m.active.filter(l => key(l) === k); const won = rows.filter(l => m.stageOf(l) === 'Won').length;
    return { k, n: rows.length, won, rate: pct(won, rows.length) };
  });
  const bySource = convRows(l => l.source, SOURCES);
  const byOwner = convRows(l => l.owner, OWNERS);
  const buckets = [
    { k: '< 1 hour', test: (h: number) => h < 1 }, { k: '1–4 hours', test: (h: number) => h >= 1 && h < 4 },
    { k: '4–24 hours', test: (h: number) => h >= 4 && h < 24 }, { k: '> 24 hours', test: (h: number) => h >= 24 },
  ].map(b => { const rows = m.active.filter(l => b.test(l.responseHours)); const won = rows.filter(l => m.stageOf(l) === 'Won').length;
    return { k: b.k, n: rows.length, won, rate: pct(won, rows.length) }; });
  const lostLeads = m.active.filter(l => m.stageOf(l) === 'Lost');
  const reasonCounts = LOST_REASONS.map(r => ({ r, n: Object.values(ws.lost_reasons).filter(x => x === r).length }));
  const roi = SOURCES.map(s => {
    const rows = m.active.filter(l => l.source === s);
    const revenue = rows.filter(l => m.stageOf(l) === 'Won').reduce((sum, l) => sum + l.dealValue, 0);
    const spend = SOURCE_SPEND[s];
    return { s, n: rows.length, spend, cpl: rows.length ? spend / rows.length : 0, revenue, roi: spend ? Math.round(((revenue - spend) / spend) * 100) : 0 };
  }).sort((a, b) => b.roi - a.roi);
  return (
    <section>
      <h2>Reports</h2>
      <div className="cl-cols">
        <div className="cl-card"><h3>Conversion by source</h3>
          {bySource.map(r => <Bar key={r.k} label={r.k} value={r.rate} max={Math.max(...bySource.map(x => x.rate), 1)} suffix={`${r.won}/${r.n} · ${r.rate}%`} />)}</div>
        <div className="cl-card"><h3>Conversion by owner</h3>
          {byOwner.map(r => <Bar key={r.k} label={r.k.split(' ')[0]} value={r.rate} max={Math.max(...byOwner.map(x => x.rate), 1)} suffix={`${r.won}/${r.n} · ${r.rate}%`} />)}</div>
        <div className="cl-card"><h3>First response vs conversion</h3>
          {buckets.map(r => <Bar key={r.k} label={r.k} value={r.rate} max={Math.max(...buckets.map(x => x.rate), 1)} suffix={`${r.won}/${r.n} · ${r.rate}%`} />)}
          <p className="cl-muted">Speed-to-lead lesson: the faster the first reply, the higher the conversion. That is why the SLA task targets ≤ 4h.</p></div>
      </div>
      <div className="cl-card">
        <div className="cl-brief-head"><h3>Source ROI (simulated December spend)</h3>
          <button className="cl-btn primary" onClick={() => upd(w => { w.roi_checked = true; return w; })}>
            {ws.roi_checked ? '✓ ROI checked — run again' : 'Run source ROI analysis'}</button></div>
        <div className="cl-tablewrap"><table className="cl-table">
          <thead><tr><th>Source</th><th>Leads</th><th>Spend</th><th>Cost / lead</th><th>Won revenue</th><th>ROI</th></tr></thead>
          <tbody>{roi.map(r => <tr key={r.s}><td><strong>{r.s}</strong></td><td>{r.n}</td><td>{inr(r.spend)}</td><td>{inr(r.cpl)}</td><td>{inr(r.revenue)}</td>
            <td className={r.roi >= 0 ? 'cl-pos' : 'cl-neg'}>{r.roi}%</td></tr>)}</tbody></table></div>
        {ws.roi_checked && <p className="cl-muted">Best ROI: <strong>{roi[0].s}</strong> ({roi[0].roi}%). Cheapest leads are not always best — compare cost/lead against won revenue before moving budget.</p>}
      </div>
      <div className="cl-cols2">
        <div className="cl-card">
          <h3>Lost reasons — {Object.keys(ws.lost_reasons).length} tagged</h3>
          {reasonCounts.filter(r => r.n > 0).map(r => <Bar key={r.r} label={r.r} value={r.n} max={Math.max(...reasonCounts.map(x => x.n), 1)} />)}
          {lostLeads.slice(0, 10).map(l => (
            <p key={l.id} className="cl-rulerow"><span><strong>{l.name}</strong> · {l.course}<br /><small>{l.source} · {inr(l.dealValue)}</small></span>
              <select value={ws.lost_reasons[l.id] || ''} onChange={e => upd(w => { if (e.target.value) w.lost_reasons[l.id] = e.target.value; else delete w.lost_reasons[l.id]; return w; })}>
                <option value="">— reason —</option>{LOST_REASONS.map(r => <option key={r}>{r}</option>)}</select></p>
          ))}
          {lostLeads.length === 0 && <p className="cl-muted">No lost leads in the current pipeline.</p>}
        </div>
        <div className="cl-card">
          <h3>🧊 Cold-lead rescue — {ws.rescued_ids.length} rescued</h3>
          <p className="cl-muted">Cold = inactive 21+ days (or cold-scored + 10d). Rescue sends a simulated re-engagement offer (free demo class / scholarship check).</p>
          {m.coldLeads.filter(l => !ws.rescued_ids.includes(l.id)).slice(0, 10).map(l => (
            <p key={l.id} className="cl-rulerow"><span><strong>{l.name}</strong> · {l.course}<br />
              <small>{l.recencyDays}d inactive · {l.source} · budget {inr(l.budget)} · {m.stageOf(l)}</small></span>
              <button className="cl-btn primary" onClick={() => upd(w => { w.rescued_ids.push(l.id); return w; })}>Rescue</button></p>
          ))}
          {ws.rescued_ids.length > 0 && <p className="cl-ok">✓ {ws.rescued_ids.length} leads in the rescue push: {ws.rescued_ids.join(', ')}</p>}
        </div>
      </div>
    </section>
  );
}
