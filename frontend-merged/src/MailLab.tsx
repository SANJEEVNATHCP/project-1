import { useEffect, useMemo, useRef, useState } from 'react';
import { emitScenarioProgress, type ScenarioContext } from './scenario-contract';
import { api, post } from './api';
import './maillab.css';

/* MailLab Simulator — Email + WhatsApp Campaign console (Module 08).
   Workflow inspired by real email platforms (audience -> segment -> build
   -> automate -> send -> report); branding, name and all data are our own
   SIMULATED educational material. No vendor logos/assets, no real email.
   Backend contract: GET /simulators/maillab/scenario/,
   POST /simulators/maillab/simulate/, GET /simulators/maillab/tasks/,
   POST /simulators/maillab/tasks/grade/. API tried first; a local mirror
   engine keeps the lab fully usable before/without backend wiring. */

type View = 'dashboard' | 'audience' | 'forms' | 'campaign' | 'builder'
  | 'automations' | 'deliverability' | 'whatsapp' | 'reports' | 'tasks';
type Mode = 'guided' | 'independent';

interface Block { id: string; type: string; text: string }
interface Condition { field: string; op: string; value: string }
interface Segment { id: string; name: string; conditions: Condition[]; tags: string[] }
interface FlowStep { type: string; days?: number; subject?: string; preheader?: string; condition?: string }
interface Flow { id: string; name: string; trigger: string; steps: FlowStep[]; exit_on_purchase: boolean }
interface Workspace {
  mode: Mode;
  audience: { imported_bought_list: boolean; hygiene_cleaned: boolean; sunset_inactive: boolean; suppression_respected: boolean };
  form: { lead_magnet: string; fields: string[]; double_opt_in: boolean; consent_text: string; consent_checkbox_preticked: boolean };
  segments: Segment[];
  campaign: {
    name: string; segment_id: string; from_name: string; from_email: string;
    subject: string; subject_b: string; preheader: string; blocks: Block[];
    utm: { source: string; medium: string; campaign: string };
    unsubscribe_footer: boolean; physical_address: boolean;
    send_day: string; send_hour: number; frequency_per_week: number; test_sent: boolean;
    ab_test: { enabled: boolean; type: string; split_pct: number; winner_rule: string };
  };
  flows: Flow[];
  deliverability: { custom_domain: boolean; spf: boolean; dkim: boolean; dmarc: boolean; dmarc_policy: string };
  whatsapp: {
    template_name: string; category: string; body: string; segment_id: string;
    opt_in_confirmed: boolean; approval_requested: boolean;
    greeting: string; away_message: string; quick_replies: string[];
  };
}
interface Criterion { key: string; label: string; target: string; section: string; hint: string; weight: number; critical: boolean }
interface TaskDef {
  id: number; xp: number; title: string; client: string; brief: string;
  section: string; starter: Workspace; criteria: Criterion[];
  status?: string; passed?: boolean; best_score?: number; xp_earned?: number;
}
interface GradeResult {
  task_id: number; score: number; passed: boolean; feedback: string;
  xp_earned: number; next_task_id: number | null;
  criteria_results: { key: string; label: string; target: string; achieved: string; met: boolean; feedback: string }[];
  critical_failures?: { key: string; label: string; fix: string }[];
}

const AOV = 1499;
const inr = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');
const num = (n: number) => Math.round(n).toLocaleString('en-IN');
let uid = 100;
const nextId = (p: string) => `${p}-${++uid}`;

const SEGMENTS = [
  { id: 'all', name: 'Entire list (blast all)', size: 5000, open: 0.24, click: 0.011, order: 0.030, relevance: 0.45, note: 'Includes inactive + unengaged' },
  { id: 'coimbatore_local', name: 'Coimbatore local', size: 1200, open: 0.34, click: 0.024, order: 0.045, relevance: 0.85, note: 'City = Coimbatore' },
  { id: 'festive_buyers', name: 'Festive buyers', size: 850, open: 0.38, click: 0.029, order: 0.058, relevance: 0.92, note: 'Purchased in a festive sale' },
  { id: 'cart_abandoners', name: 'Cart abandoners (30d)', size: 420, open: 0.42, click: 0.056, order: 0.085, relevance: 0.97, note: 'Added to cart, did not buy' },
  { id: 'new_leads', name: 'New leads (lead magnet)', size: 630, open: 0.36, click: 0.021, order: 0.028, relevance: 0.78, note: 'Downloaded the style guide' },
  { id: 'engaged_30d', name: 'Engaged last 30 days', size: 2100, open: 0.40, click: 0.026, order: 0.048, relevance: 0.88, note: 'Opened or clicked in 30 days' },
  { id: 'vip_repeat', name: 'VIP repeat buyers', size: 300, open: 0.45, click: 0.038, order: 0.075, relevance: 0.95, note: '3+ orders' },
  { id: 'inactive_90d', name: 'Inactive 90+ days', size: 1400, open: 0.08, click: 0.003, order: 0.008, relevance: 0.25, note: 'Sunset risk' },
];
const CONTACTS = [
  ['Priya S', 'priya.s@example.in', 'Coimbatore', 'Lead magnet form', 'double opt-in', 'festive, kurtis', 'engaged', 3, 'subscribed'],
  ['Anitha R', 'anitha.r@example.in', 'Madurai', 'Checkout', 'single opt-in', 'new', 'engaged', 1, 'subscribed'],
  ['Divya M', 'divya.m@example.in', 'Coimbatore', 'Instagram lead ad', 'double opt-in', 'cart', 'engaged', 0, 'subscribed'],
  ['Kavitha N', 'kavitha.n@example.in', 'Salem', 'Store signup', 'single opt-in', '—', 'inactive 90d+', 0, 'subscribed'],
  ['Meena K', 'meena.k@example.in', 'Chennai', 'Lead magnet form', 'double opt-in', 'vip', 'engaged', 6, 'subscribed'],
  ['Old Address', 'gone@example.in', '—', 'Import 2024', 'unknown', '—', 'bounced', 0, 'hard bounce'],
  ['Left List', 'left@example.in', 'Erode', 'Checkout', 'withdrawn', '—', 'unsubscribed', 1, 'unsubscribed'],
];
const SPAM_WORDS = ['free money', 'guaranteed', 'act now', 'winner', 'cash prize', 'risk-free', 'urgent', '100% free', 'earn money', 'lottery', 'click here now'];

function emptyWorkspace(mode: Mode): Workspace {
  return {
    mode,
    audience: { imported_bought_list: false, hygiene_cleaned: false, sunset_inactive: false, suppression_respected: true },
    form: { lead_magnet: '', fields: ['email'], double_opt_in: false, consent_text: '', consent_checkbox_preticked: false },
    segments: [],
    campaign: {
      name: '', segment_id: 'all', from_name: '', from_email: '', subject: '', subject_b: '',
      preheader: '', blocks: [], utm: { source: 'maillab', medium: 'email', campaign: '' },
      unsubscribe_footer: false, physical_address: false, send_day: 'Tuesday', send_hour: 10,
      frequency_per_week: 1, test_sent: false,
      ab_test: { enabled: false, type: 'subject', split_pct: 20, winner_rule: 'click_rate' },
    },
    flows: [],
    deliverability: { custom_domain: false, spf: false, dkim: false, dmarc: false, dmarc_policy: 'none' },
    whatsapp: { template_name: '', category: 'marketing', body: '', segment_id: 'engaged_30d', opt_in_confirmed: false, approval_requested: false, greeting: '', away_message: '', quick_replies: [] },
  };
}
function guidedFresh(): Workspace {
  const ws = emptyWorkspace('guided');
  ws.campaign.from_name = 'Kavya Clothing'; // brief identity only
  return ws;
}
function guidedWorkspace(): Workspace {
  const ws = emptyWorkspace('guided');
  ws.form = { lead_magnet: 'Free Festive Kurti Style Guide (PDF)', fields: ['email', 'first_name'], double_opt_in: true, consent_text: 'Yes, email me offers and style tips. Unsubscribe anytime.', consent_checkbox_preticked: false };
  Object.assign(ws.campaign, {
    name: 'Festive Kurtis Launch', segment_id: 'festive_buyers', from_name: 'Kavya Clothing',
    from_email: 'hello@kavyaclothing.example.in',
    subject: '{{first_name}}, festive kurtis from ₹999',
    preheader: 'New cotton collection + free shipping this week',
    blocks: [
      { id: 'b1', type: 'heading', text: 'Festive Kurtis Are Here, {{first_name}}' },
      { id: 'b2', type: 'text', text: 'Soft cotton kurtis for the festive season, stitched in Coimbatore.' },
      { id: 'b3', type: 'product', text: 'Cotton Kurti — ₹999 (was ₹1,499)' },
      { id: 'b4', type: 'button', text: 'Shop the Collection' },
    ],
    unsubscribe_footer: true, physical_address: true, test_sent: true,
  });
  ws.campaign.utm.campaign = 'festive_kurtis_launch';
  return ws;
}
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

/* ---- local mirror engine (same formulas as backend maillab.py) ---- */
function subjectQuality(subject: string, preheader = '') {
  const s = (subject || '').trim(); const issues: string[] = []; let score = 40;
  if (!s) return { score: 0, issues: ['Subject line is empty'], spamWords: [] as string[] };
  if (s.length >= 30 && s.length <= 50) score += 18;
  else if ((s.length >= 15 && s.length < 30) || (s.length > 50 && s.length <= 65)) { score += 8; issues.push(`Subject is ${s.length} chars — aim 30–50`); }
  else issues.push(`Subject is ${s.length} chars — aim 30–50`);
  const low = s.toLowerCase();
  const hits = SPAM_WORDS.filter(w => low.includes(w));
  if (hits.length) { score -= 22 * hits.length; issues.push('Spam-trigger words: ' + hits.join(', ')); }
  if (s === s.toUpperCase() && /[A-Z]/.test(s)) { score -= 15; issues.push('ALL CAPS subject looks like spam'); }
  if (s.includes('!!!') || (s.match(/!/g) || []).length >= 3) { score -= 12; issues.push('Too many exclamation marks'); }
  if (s.includes('{{first_name}}')) score += 12;
  if (/\d/.test(s)) score += 8;
  if (/(sale|offer|new|festive|kurti|collection|shipping|style|guide)/.test(low)) score += 10;
  if (preheader.trim()) score += 10; else issues.push('No preheader — inbox preview space wasted');
  return { score: Math.max(0, Math.min(100, score)), issues, spamWords: hits };
}
function resolveSegment(id: string, custom: Segment[]) {
  const found = SEGMENTS.find(s => s.id === id);
  if (found) return { ...found };
  const seg = custom.find(s => s.id === id);
  if (!seg) return { ...SEGMENTS[0] };
  let size = 5000; let relevance = 0.5;
  seg.conditions.forEach(c => {
    const f = c.field.toLowerCase();
    if (f === 'city') { size *= 0.24; relevance += 0.12; }
    else if (f === 'purchase_history') { size *= 0.35; relevance += 0.15; }
    else if (f === 'engagement') { size *= 0.42; relevance += 0.15; }
    else if (f === 'source') { size *= 0.30; relevance += 0.08; }
    else if (f === 'gender') { size *= 0.55; relevance += 0.05; }
    else if (f === 'tag') { size *= 0.28; relevance += 0.10; }
    else if (f === 'cart') { size *= 0.09; relevance += 0.20; }
  });
  relevance = Math.max(0.3, Math.min(0.97, relevance));
  return { id, name: seg.name, size: Math.max(40, Math.round(size)), open: 0.14 + 0.30 * relevance, click: 0.004 + 0.030 * relevance, order: 0.015 + 0.055 * relevance, relevance, note: `${seg.conditions.length} rule(s)` };
}
function authFactor(d: Workspace['deliverability']) {
  let s = 0.62;
  if (d.custom_domain) s += 0.05;
  if (d.spf) s += 0.08;
  if (d.dkim) s += 0.10;
  if (d.dmarc) { s += 0.06; if (d.dmarc_policy !== 'none') s += 0.02; }
  return Math.min(0.95, s);
}
function criticalFailures(ws: Workspace) {
  const crit: { key: string; label: string; fix: string }[] = [];
  const seg = resolveSegment(ws.campaign.segment_id, ws.segments);
  if (ws.campaign.subject && !ws.campaign.unsubscribe_footer)
    crit.push({ key: 'no_unsubscribe', label: 'No unsubscribe link in footer', fix: 'Every marketing email needs one-click unsubscribe (DPDP/Gmail bulk rules).' });
  if (ws.audience.imported_bought_list)
    crit.push({ key: 'bought_list', label: 'Bought / scraped list imported', fix: 'Never buy lists — no consent, spam traps, reputation damage.' });
  if (ws.campaign.subject && seg.size > 1000 && !(ws.deliverability.spf && ws.deliverability.dkim))
    crit.push({ key: 'unauthenticated_blast', label: `Sending to ${num(seg.size)} contacts without SPF+DKIM`, fix: 'Set up SPF, DKIM, DMARC before bulk sends.' });
  if (ws.campaign.frequency_per_week >= 7)
    crit.push({ key: 'daily_blasting', label: 'Daily blasting the same segment', fix: 'Fatigue kills lists — 1–3/week with preference centre.' });
  if (ws.whatsapp.body && !ws.whatsapp.opt_in_confirmed)
    crit.push({ key: 'whatsapp_no_optin', label: 'WhatsApp marketing without opt-in', fix: 'WhatsApp needs specific opt-in + approved template.' });
  if (ws.form.consent_checkbox_preticked)
    crit.push({ key: 'preticked_consent', label: 'Pre-ticked consent checkbox', fix: 'DPDP/GDPR: consent must be a clear affirmative action.' });
  return crit;
}
function simulateCampaign(ws: Workspace, subjectOverride?: string) {
  const camp = ws.campaign;
  const seg = resolveSegment(camp.segment_id, ws.segments);
  const sq = subjectQuality(subjectOverride ?? camp.subject, camp.preheader);
  let sent = (subjectOverride ?? camp.subject).trim() ? seg.size : 0;
  if (ws.audience.sunset_inactive && seg.id === 'all') sent = Math.round(sent * 0.72);
  let bounceRate = ws.audience.hygiene_cleaned ? 0.008 : 0.035;
  if (ws.audience.imported_bought_list) bounceRate = 0.12;
  if (seg.id === 'inactive_90d') bounceRate += 0.03;
  const bounced = Math.round(sent * bounceRate);
  const delivered = Math.max(0, sent - bounced);
  const inbox = authFactor(ws.deliverability);
  const inboxed = Math.round(delivered * inbox);
  const timeF = (['Tuesday', 'Wednesday', 'Thursday'].includes(camp.send_day) ? 1.06 : ['Saturday', 'Sunday'].includes(camp.send_day) ? 0.95 : 1)
    * ((camp.send_hour >= 9 && camp.send_hour <= 11) || (camp.send_hour >= 19 && camp.send_hour <= 21) ? 1.06 : camp.send_hour < 6 ? 0.88 : 1);
  const fatigue = camp.frequency_per_week >= 7 ? 0.45 : camp.frequency_per_week >= 4 ? 0.75 : 1;
  const personal = (camp.subject + camp.blocks.map(b => b.text).join(' ')).includes('{{first_name}}') ? 1.12 : 1;
  const ctas = camp.blocks.filter(b => b.type === 'button').length;
  let designF = 1 + (ctas === 1 ? 0.10 : ctas === 0 ? -0.35 : ctas > 2 ? -0.12 : 0);
  if (camp.blocks.some(b => b.type === 'product')) designF += 0.06;
  if (camp.blocks.some(b => b.type === 'image')) designF += 0.04;
  const opens = Math.round(inboxed * Math.min(0.75, seg.open * (0.55 + 0.65 * sq.score / 100) * timeF * fatigue));
  const clicks = Math.round(inboxed * seg.click * designF * personal * timeF * fatigue * (0.7 + 0.45 * sq.score / 100));
  const orders = Math.round(clicks * seg.order * 2.2);
  let unsubRate = 0.0022 * (camp.frequency_per_week >= 7 ? 2.2 : camp.frequency_per_week >= 4 ? 1.4 : 1);
  if (seg.id === 'all') unsubRate *= 1.5;
  if (ws.audience.imported_bought_list) unsubRate *= 4;
  let spamRate = 0.0004;
  if (!(ws.deliverability.spf && ws.deliverability.dkim)) spamRate += 0.0018;
  if (ws.audience.imported_bought_list) spamRate += 0.012;
  spamRate += 0.002 * sq.spamWords.length;
  if (seg.id === 'inactive_90d') spamRate += 0.0015;
  return {
    segment: seg, sent, bounced, bouncePct: bounceRate * 100, delivered,
    inboxPct: inbox * 100, inboxed, opens,
    openPct: delivered ? opens / delivered * 100 : 0,
    clicks, clickPct: delivered ? clicks / delivered * 100 : 0,
    ctorPct: opens ? clicks / opens * 100 : 0,
    orders, revenue: orders * AOV,
    unsubs: Math.round(delivered * unsubRate), unsubPct: unsubRate * 100,
    spam: Math.round(delivered * spamRate), spamPct: spamRate * 100, sq,
  };
}
const FLOW_BASE: Record<string, { entrants: number; click: number; order: number }> = {
  signup: { entrants: 630, click: 0.045, order: 0.05 },
  lead_magnet: { entrants: 630, click: 0.040, order: 0.04 },
  abandoned_cart: { entrants: 420, click: 0.085, order: 0.11 },
  purchase: { entrants: 380, click: 0.038, order: 0.06 },
  inactive_60d: { entrants: 1400, click: 0.012, order: 0.02 },
};
function simulateFlow(flow: Flow, ws: Workspace) {
  const base = FLOW_BASE[flow.trigger] || FLOW_BASE.signup;
  const inbox = authFactor(ws.deliverability);
  const emails = flow.steps.filter(s => s.type === 'email' || s.type === 'whatsapp');
  const hasCondition = flow.steps.some(s => s.type === 'condition');
  let clicks = 0; let orders = 0;
  const rows = emails.map((step, i) => {
    const decay = Math.pow(0.82, i);
    const sent = Math.round(base.entrants * decay);
    const delivered = Math.round(sent * 0.99 * inbox / 0.93);
    const sq = subjectQuality(step.subject || '', step.preheader || '');
    let cr = base.click * decay * (0.7 + 0.45 * sq.score / 100);
    if (hasCondition && i > 0) cr *= 1.15;
    const c = Math.round(delivered * cr);
    let o = Math.round(c * base.order * 2.4);
    if (flow.exit_on_purchase && i > 0) o = Math.round(o * 1.05);
    clicks += c; orders += o;
    return { step: i + 1, channel: step.type, subject: step.subject || '', sent, clicks: c, orders: o, revenue: o * AOV };
  });
  return { name: flow.name, trigger: flow.trigger, entrants: base.entrants, clicks, orders, revenue: orders * AOV, rows };
}
function simulateWhatsApp(ws: Workspace) {
  const wa = ws.whatsapp;
  if (!wa.body) return null;
  const seg = resolveSegment(wa.segment_id, ws.segments);
  const issues: string[] = [];
  if (wa.body.length > 1024) issues.push('Template body over 1,024 characters');
  if (/(free money|guaranteed income|lottery)/i.test(wa.body)) issues.push('Deceptive claim — template will be rejected');
  if (wa.category === 'marketing' && !wa.opt_in_confirmed) issues.push('Marketing template needs WhatsApp-specific opt-in');
  const approved = wa.approval_requested && issues.length === 0;
  const recipients = approved ? seg.size : 0;
  const reads = Math.round(recipients * (wa.opt_in_confirmed ? 0.72 : 0.30));
  const clicks = Math.round(reads * 0.18);
  const orders = Math.round(clicks * 0.09);
  return { seg, approved, issues, recipients, reads, clicks, orders, revenue: orders * AOV, cost: recipients * 0.86 };
}
function rubric(ws: Workspace) {
  const seg = resolveSegment(ws.campaign.segment_id, ws.segments);
  const sq = subjectQuality(ws.campaign.subject, ws.campaign.preheader);
  const types = ws.campaign.blocks.map(b => b.type);
  let audience = (seg.id !== 'all' ? 9 : 0) + (ws.segments.length >= 2 ? 5 : 0)
    + (ws.audience.hygiene_cleaned ? 3 : 0) + (ws.audience.sunset_inactive ? 3 : 0);
  if (ws.audience.imported_bought_list) audience = 0;
  let design = (types.includes('heading') ? 4 : 0) + (types.includes('text') ? 4 : 0)
    + (types.filter(t => t === 'button').length === 1 ? 6 : types.filter(t => t === 'button').length > 1 ? 2 : 0)
    + (types.includes('product') || types.includes('image') ? 3 : 0)
    + (JSON.stringify(ws.campaign.blocks).includes('{{first_name}}') ? 3 : 0);
  let automation = 0;
  ws.flows.forEach(f => {
    automation += Math.min(8, f.steps.filter(s => s.type === 'email' || s.type === 'whatsapp').length * 2);
    if (f.steps.some(s => s.type === 'wait')) automation += 2;
    if (f.steps.some(s => s.type === 'condition')) automation += 3;
    if (f.exit_on_purchase) automation += 2;
  });
  const parts = {
    'Audience / segmentation': Math.min(20, audience),
    'Subject / preheader': Math.round(15 * sq.score / 100),
    'Email design / CTA': Math.min(20, design),
    'Automation logic': Math.min(20, automation),
    'Deliverability': (ws.deliverability.custom_domain ? 2 : 0) + (ws.deliverability.spf ? 3 : 0) + (ws.deliverability.dkim ? 3 : 0) + (ws.deliverability.dmarc ? 2 : 0),
    'Compliance': Math.min(15, (ws.form.double_opt_in ? 4 : 0) + (ws.form.consent_text ? 3 : 0) + (ws.campaign.unsubscribe_footer ? 4 : 0) + (ws.campaign.physical_address ? 2 : 0) + (!ws.form.consent_checkbox_preticked ? 2 : 0)),
  };
  const max: Record<string, number> = { 'Audience / segmentation': 20, 'Subject / preheader': 15, 'Email design / CTA': 20, 'Automation logic': 20, 'Deliverability': 10, 'Compliance': 15 };
  return { parts, max, total: Object.values(parts).reduce((a, b) => a + b, 0) };
}
function simulate(ws: Workspace) {
  const campaign = simulateCampaign(ws);
  const flows = ws.flows.map(f => simulateFlow(f, ws));
  const whatsapp = simulateWhatsApp(ws);
  const crit = criticalFailures(ws);
  const rub = rubric(ws);
  const ab = ws.campaign.ab_test.enabled ? (() => {
    const a = campaign; const b = simulateCampaign(ws, ws.campaign.subject_b);
    return { a, b, winner: a.clickPct >= b.clickPct ? 'A' : 'B' };
  })() : null;
  const feedback = [...campaign.sq.issues];
  if (campaign.segment.id === 'all') feedback.push('Blasting the entire list: relevance low, unsubscribes/spam rise. Segment.');
  if (campaign.inboxPct < 88) feedback.push('Inbox placement weak — finish SPF/DKIM/DMARC before bulk sending.');
  if (campaign.bouncePct >= 2) feedback.push('Bounce above 2% — clean the list, sunset inactive.');
  if (campaign.spamPct >= 0.3) feedback.push("Spam complaints at/above Gmail's 0.3% bulk limit — reputation at risk.");
  if (!ws.campaign.test_sent) feedback.push('Send a test email to yourself before the real send.');
  return {
    campaign, flows, whatsapp, ab, crit, rub, feedback,
    totalRevenue: campaign.revenue + flows.reduce((s, f) => s + f.revenue, 0) + (whatsapp?.revenue || 0),
    mastery: rub.total >= 70 && crit.length === 0,
  };
}
type Sim = ReturnType<typeof simulate>;

/* ---- local task fallback (mirrors backend maillab_tasks.py) ---- */
const C = (key: string, label: string, target: string, section: string, hint: string, weight: number, critical = false): Criterion =>
  ({ key, label, target, section, hint, weight, critical });
function starterFor(id: number): Workspace {
  const ws = guidedWorkspace();
  if (id === 1) { const e = emptyWorkspace('guided'); e.form = { lead_magnet: '', fields: ['email', 'phone', 'address', 'date_of_birth'], double_opt_in: false, consent_text: '', consent_checkbox_preticked: true }; return e; }
  if (id === 2) { ws.segments = []; ws.campaign.segment_id = 'all'; return ws; }
  if (id === 3) { Object.assign(ws.campaign, { subject: 'SALE!!! BUY NOW!!!', preheader: '', blocks: [], unsubscribe_footer: false, test_sent: false }); return ws; }
  if (id === 4) { ws.deliverability = { custom_domain: true, spf: true, dkim: true, dmarc: true, dmarc_policy: 'quarantine' }; ws.campaign.ab_test = { enabled: false, type: 'subject', split_pct: 20, winner_rule: 'open_rate' }; return ws; }
  if (id >= 6 && id <= 9) ws.deliverability = { custom_domain: true, spf: true, dkim: true, dmarc: true, dmarc_policy: 'quarantine' };
  if (id === 8) ws.whatsapp = { template_name: '', category: 'marketing', body: '', segment_id: 'all', opt_in_confirmed: false, approval_requested: false, greeting: '', away_message: '', quick_replies: [] };
  if (id === 9) { ws.audience = { imported_bought_list: false, hygiene_cleaned: false, sunset_inactive: false, suppression_respected: true }; ws.campaign.segment_id = 'inactive_90d'; ws.campaign.frequency_per_week = 7; }
  if (id === 10) return emptyWorkspace('independent');
  return ws;
}
const LOCAL_TASKS: TaskDef[] = [
  { id: 1, xp: 50, title: 'Build the list right', client: 'Kavya (brand owner)', section: 'forms', starter: starterFor(1),
    brief: 'Create a lead-magnet signup form with double opt-in and honest consent. No pre-ticked boxes, no bought lists — DPDP rules.',
    criteria: [C('lead_magnet', 'Lead magnet offer written', 'Non-empty offer', 'forms', 'Free style guide / first-order code.', 20),
      C('double_opt_in', 'Double opt-in ON', 'ON', 'forms', 'Confirmation email = proof of consent.', 25, true),
      C('consent_text', 'Clear consent text', 'Written', 'forms', 'What they receive + unsubscribe.', 20),
      C('not_preticked', 'Consent checkbox NOT pre-ticked', 'Unticked', 'forms', 'DPDP: clear affirmative action.', 20, true),
      C('few_fields', 'Form asks only essentials (≤3 fields)', '≤3 fields', 'forms', 'Email + first name is enough.', 15)] },
  { id: 2, xp: 60, title: 'Segment the audience', client: 'Kavya (brand owner)', section: 'audience', starter: starterFor(2),
    brief: 'Build at least 3 rule segments and point the campaign at one relevant segment, not the entire list.',
    criteria: [C('three_segments', 'At least 3 segments built', '≥3', 'audience', 'Coimbatore, festive buyers, engaged.', 35),
      C('rules', 'Segments use real rules', '≥1 condition each', 'audience', 'City/purchase/engagement/source.', 25),
      C('not_blast_all', 'Campaign targets a segment, not blast-all', 'Segment selected', 'campaign', 'Relevance beats list size.', 25, true),
      C('segment_size', 'Target segment sane size (100–3,000)', '100–3,000', 'campaign', 'Too small = no data.', 15)] },
  { id: 3, xp: 70, title: 'First campaign that earns clicks', client: 'Kavya (brand owner)', section: 'campaign', starter: starterFor(3),
    brief: 'Strong subject + preheader, one CTA, personalization, unsubscribe footer, test email first. Judge by clicks.',
    criteria: [C('subject_quality', 'Subject quality ≥70', '≥70/100', 'campaign', '30–50 chars, benefit, {{first_name}}.', 25),
      C('one_cta', 'Exactly one CTA button', '1 button', 'builder', 'One email, one job.', 20),
      C('unsubscribe', 'Unsubscribe footer present', 'Present', 'builder', 'Legally required.', 20, true),
      C('personalization', 'Personalization merge tag used', '{{first_name}}', 'builder', 'Subject or body.', 15),
      C('test_sent', 'Test email sent first', 'Sent', 'campaign', 'Check mobile rendering.', 10),
      C('click_rate', 'Simulated click rate ≥1.7%', '≥1.7%', 'reports', 'Benchmark 1.7–2.6%.', 10)] },
  { id: 4, xp: 70, title: 'A/B test subject lines', client: 'Kavya (brand owner)', section: 'campaign', starter: starterFor(4),
    brief: 'Test two subjects on a split, winner to the rest. Winner by click rate — opens are Apple-MPP-inflated.',
    criteria: [C('ab_enabled', 'A/B test enabled', 'ON', 'campaign', 'One variable only.', 20),
      C('subject_b', 'Variant B subject quality ≥60', '≥60/100', 'campaign', 'Make B genuinely different.', 25),
      C('split_sane', 'Test split 10–30% each', '10–30%', 'campaign', 'Most list gets winner.', 15),
      C('winner_clicks', 'Winner judged by click rate', 'click_rate', 'campaign', 'Never opens — Apple MPP.', 25, true),
      C('winner_found', 'Simulation finds a winner', 'Winner A or B', 'reports', 'Run simulation.', 15)] },
  { id: 5, xp: 90, title: 'Fix deliverability', client: 'Kavya (brand owner)', section: 'deliverability', starter: starterFor(5),
    brief: 'Emails landing in spam. Custom domain + SPF + DKIM + DMARC, inbox placement ≥88%, spam complaints <0.3%.',
    criteria: [C('spf', 'SPF verified', 'Verified', 'deliverability', 'Who may send.', 20, true),
      C('dkim', 'DKIM verified', 'Verified', 'deliverability', 'Signature on every email.', 25, true),
      C('dmarc', 'DMARC published', 'Published', 'deliverability', 'p=none → quarantine/reject.', 20),
      C('custom_domain', 'Custom sending domain', 'Set', 'deliverability', 'Not free Gmail From.', 15),
      C('inbox', 'Inbox placement ≥88%', '≥88%', 'reports', 'Authentication is the lever.', 10),
      C('spam_rate', 'Spam complaints <0.3%', '<0.3%', 'reports', 'Gmail bulk rule.', 10)] },
  { id: 6, xp: 90, title: 'Welcome + 5-email drip flow', client: 'Kavya (brand owner)', section: 'automations', starter: starterFor(6),
    brief: 'M08 core: signup trigger, ≥5 emails with waits, exit on purchase. Flows earn 30–41% of email revenue.',
    criteria: [C('flow_exists', 'Signup/lead-magnet flow exists', 'Trigger set', 'automations', 'Welcome starts at signup.', 20),
      C('five_emails', 'At least 5 email steps', '≥5 emails', 'automations', 'Day 0/2/5/8/12 pattern.', 30),
      C('waits', 'Wait steps between emails', '≥3 waits', 'automations', 'Not all in one day.', 20),
      C('exit_purchase', 'Exit after purchase', 'Exit ON', 'automations', "Don't pitch buyers.", 15),
      C('flow_revenue', 'Flow revenue > ₹0', '>₹0', 'reports', 'Check flow report.', 15)] },
  { id: 7, xp: 100, title: 'Abandoned cart recovery flow', client: 'Kavya (brand owner)', section: 'automations', starter: starterFor(7),
    brief: '420 shoppers left kurtis in carts. Cart flow with condition split, recover ≥₹10,000 simulated.',
    criteria: [C('cart_trigger', 'Abandoned-cart flow', 'Trigger set', 'automations', 'Highest intent audience.', 20),
      C('cart_emails', 'At least 2 recovery emails', '≥2 emails', 'automations', 'Reminder + objection handling.', 20),
      C('condition', 'Condition: has not purchased', 'Condition step', 'automations', "Don't nag buyers.", 25, true),
      C('exit_purchase', 'Exit on purchase', 'Exit ON', 'automations', 'Stop when they buy.', 15),
      C('recovered', 'Recovered revenue ≥₹10,000', '≥₹10,000', 'reports', 'Prove it in simulation.', 20)] },
  { id: 8, xp: 90, title: 'WhatsApp campaign, done legally', client: 'Kavya (brand owner)', section: 'whatsapp', starter: starterFor(8),
    brief: 'Approved marketing template, confirmed opt-in, greeting + quick replies, know cost (₹0.86/msg) before sending.',
    criteria: [C('template', 'Template written + approval requested', 'Submitted', 'whatsapp', 'Marketing needs approval.', 20),
      C('opt_in', 'WhatsApp opt-in confirmed', 'Confirmed', 'whatsapp', 'WhatsApp-specific opt-in.', 25, true),
      C('approved', 'Template approved in simulation', 'Approved', 'whatsapp', 'No deceptive claims.', 20),
      C('not_blast_all', 'Sent to a segment, not entire list', 'Segment', 'whatsapp', 'Cost control.', 15),
      C('greeting_replies', 'Greeting + ≥2 quick replies', 'Set', 'whatsapp', 'M08 automated responses.', 20)] },
  { id: 9, xp: 100, title: 'Win-back + list hygiene', client: 'Kavya (brand owner)', section: 'audience', starter: starterFor(9),
    brief: '1,400 inactive, daily blasting set. Clean list, sunset dead weight, slow frequency, win-back flow instead.',
    criteria: [C('hygiene', 'List hygiene cleaned', 'Cleaned', 'audience', 'Remove hard bounces.', 20),
      C('sunset', 'Inactive sunset', 'Sunset ON', 'audience', 'Stop mailing 90d+ inactive.', 20),
      C('frequency', 'Frequency ≤3/week', '≤3/week', 'campaign', 'Daily = unsubscribe spike.', 20, true),
      C('winback_flow', 'Win-back flow (inactive 60d)', 'Flow exists', 'automations', 'One last offer, then sunset.', 25),
      C('bounce_rate', 'Bounce rate <2%', '<2%', 'reports', 'Benchmark under 2%.', 15)] },
  { id: 10, xp: 150, title: 'Festive campaign capstone', client: 'Kavya (brand owner)', section: 'campaign', starter: starterFor(10),
    brief: 'Independent, from scratch: segment + authentication + A/B test + flow + WhatsApp + UTM. Rubric ≥85, zero criticals, revenue ≥₹25,000.',
    criteria: [C('rubric_85', 'Rubric ≥85/100', '≥85', 'reports', 'Every area strong.', 30, true),
      C('no_critical', 'Zero critical failures', '0 critical', 'reports', 'Consent/auth/opt-in.', 20, true),
      C('ab_and_utm', 'A/B ON + UTM tagged', 'Both set', 'campaign', 'Measure in GA4 Lab.', 15),
      C('flow_and_whatsapp', 'Flow + WhatsApp pairing', 'Both present', 'automations', 'Depth + urgency.', 15),
      C('revenue', 'Total revenue ≥₹25,000', '≥₹25,000', 'reports', 'Campaign+flows+WhatsApp.', 20)] },
];

function localCheck(key: string, ws: Workspace, sim: Sim): { met: boolean; achieved: string } {
  const camp = ws.campaign; const m = sim.campaign;
  const drip = ws.flows.find(f => f.trigger === 'signup' || f.trigger === 'lead_magnet');
  const cart = ws.flows.find(f => f.trigger === 'abandoned_cart');
  const winback = ws.flows.find(f => f.trigger === 'inactive_60d');
  const emails = (f?: Flow) => (f?.steps || []).filter(s => s.type === 'email' || s.type === 'whatsapp').length;
  const flowRev = (f?: Flow) => f ? simulateFlow(f, ws).revenue : 0;
  const sqB = subjectQuality(camp.subject_b, camp.preheader);
  const map: Record<string, { met: boolean; achieved: string }> = {
    lead_magnet: { met: !!ws.form.lead_magnet.trim(), achieved: ws.form.lead_magnet || 'empty' },
    double_opt_in: { met: ws.form.double_opt_in, achieved: ws.form.double_opt_in ? 'ON' : 'OFF' },
    consent_text: { met: ws.form.consent_text.trim().length >= 20, achieved: ws.form.consent_text.slice(0, 60) || 'empty' },
    not_preticked: { met: !ws.form.consent_checkbox_preticked, achieved: ws.form.consent_checkbox_preticked ? 'pre-ticked' : 'unticked' },
    few_fields: { met: ws.form.fields.length <= 3, achieved: `${ws.form.fields.length} fields` },
    three_segments: { met: ws.segments.length >= 3, achieved: `${ws.segments.length} segments` },
    rules: { met: ws.segments.length > 0 && ws.segments.every(s => s.conditions.length > 0), achieved: `${ws.segments.filter(s => s.conditions.length).length}/${ws.segments.length} with rules` },
    not_blast_all: { met: camp.segment_id !== 'all', achieved: camp.segment_id },
    segment_size: { met: m.segment.size >= 100 && m.segment.size <= 3000, achieved: `${num(m.segment.size)} contacts` },
    subject_quality: { met: m.sq.score >= 70, achieved: `${m.sq.score}/100` },
    one_cta: { met: camp.blocks.filter(b => b.type === 'button').length === 1, achieved: `${camp.blocks.filter(b => b.type === 'button').length} buttons` },
    unsubscribe: { met: camp.unsubscribe_footer, achieved: camp.unsubscribe_footer ? 'present' : 'missing' },
    personalization: { met: (camp.subject + camp.blocks.map(b => b.text).join(' ')).includes('{{first_name}}'), achieved: 'merge tag' },
    test_sent: { met: camp.test_sent, achieved: camp.test_sent ? 'sent' : 'not sent' },
    click_rate: { met: m.clickPct >= 1.7, achieved: m.clickPct.toFixed(2) + '%' },
    ab_enabled: { met: camp.ab_test.enabled, achieved: camp.ab_test.enabled ? 'ON' : 'OFF' },
    subject_b: { met: !!camp.subject_b && sqB.score >= 60, achieved: `${sqB.score}/100` },
    split_sane: { met: camp.ab_test.split_pct >= 10 && camp.ab_test.split_pct <= 30, achieved: `${camp.ab_test.split_pct}% each` },
    winner_clicks: { met: camp.ab_test.winner_rule === 'click_rate', achieved: camp.ab_test.winner_rule },
    winner_found: { met: !!sim.ab, achieved: sim.ab ? `Winner ${sim.ab.winner}` : 'none' },
    spf: { met: ws.deliverability.spf, achieved: ws.deliverability.spf ? 'verified' : 'missing' },
    dkim: { met: ws.deliverability.dkim, achieved: ws.deliverability.dkim ? 'verified' : 'missing' },
    dmarc: { met: ws.deliverability.dmarc, achieved: ws.deliverability.dmarc ? 'published' : 'missing' },
    custom_domain: { met: ws.deliverability.custom_domain, achieved: ws.deliverability.custom_domain ? 'set' : 'not set' },
    inbox: { met: m.inboxPct >= 88, achieved: m.inboxPct.toFixed(0) + '%' },
    spam_rate: { met: m.spamPct < 0.3, achieved: m.spamPct.toFixed(2) + '%' },
    flow_exists: { met: !!drip, achieved: drip?.trigger || 'no flow' },
    five_emails: { met: emails(drip) >= 5, achieved: `${emails(drip)} emails` },
    waits: { met: (drip?.steps || []).filter(s => s.type === 'wait').length >= 3, achieved: `${(drip?.steps || []).filter(s => s.type === 'wait').length} waits` },
    exit_purchase: { met: !!(drip || cart)?.exit_on_purchase, achieved: (drip || cart)?.exit_on_purchase ? 'ON' : 'OFF' },
    flow_revenue: { met: flowRev(drip) > 0, achieved: inr(flowRev(drip)) },
    cart_trigger: { met: !!cart, achieved: cart ? 'abandoned_cart' : 'no flow' },
    cart_emails: { met: emails(cart) >= 2, achieved: `${emails(cart)} emails` },
    condition: { met: (cart?.steps || []).some(s => s.type === 'condition'), achieved: 'condition step' },
    recovered: { met: flowRev(cart) >= 10000, achieved: inr(flowRev(cart)) },
    template: { met: !!ws.whatsapp.body.trim() && ws.whatsapp.approval_requested, achieved: ws.whatsapp.approval_requested ? 'submitted' : 'not submitted' },
    opt_in: { met: ws.whatsapp.opt_in_confirmed, achieved: ws.whatsapp.opt_in_confirmed ? 'confirmed' : 'not confirmed' },
    approved: { met: !!sim.whatsapp?.approved, achieved: sim.whatsapp?.approved ? 'approved' : (sim.whatsapp?.issues.join('; ') || 'not approved') },
    greeting_replies: { met: !!ws.whatsapp.greeting.trim() && ws.whatsapp.quick_replies.length >= 2, achieved: `${ws.whatsapp.quick_replies.length} quick replies` },
    hygiene: { met: ws.audience.hygiene_cleaned, achieved: ws.audience.hygiene_cleaned ? 'cleaned' : 'dirty' },
    sunset: { met: ws.audience.sunset_inactive, achieved: ws.audience.sunset_inactive ? 'ON' : 'OFF' },
    frequency: { met: camp.frequency_per_week <= 3, achieved: `${camp.frequency_per_week}/week` },
    winback_flow: { met: !!winback && emails(winback) >= 1, achieved: winback ? 'present' : 'no flow' },
    bounce_rate: { met: m.bouncePct < 2, achieved: m.bouncePct.toFixed(2) + '%' },
    rubric_85: { met: sim.rub.total >= 85, achieved: `${sim.rub.total}/100` },
    no_critical: { met: sim.crit.length === 0, achieved: `${sim.crit.length} critical` },
    ab_and_utm: { met: camp.ab_test.enabled && !!camp.utm.campaign, achieved: `A/B ${camp.ab_test.enabled ? 'ON' : 'OFF'}, UTM ${camp.utm.campaign || 'missing'}` },
    flow_and_whatsapp: { met: ws.flows.length > 0 && !!sim.whatsapp?.approved, achieved: `${ws.flows.length} flow(s)` },
    revenue: { met: sim.totalRevenue >= 25000, achieved: inr(sim.totalRevenue) },
  };
  return map[key] || { met: false, achieved: '—' };
}

/* ---------------- component ---------------- */
const VIEWS: { id: View; label: string }[] = [
  { id: 'dashboard', label: 'Dashboard' }, { id: 'audience', label: 'Audience' },
  { id: 'forms', label: 'Signup Form' }, { id: 'campaign', label: 'Campaign' },
  { id: 'builder', label: 'Email Builder' }, { id: 'automations', label: 'Automations' },
  { id: 'deliverability', label: 'Deliverability' }, { id: 'whatsapp', label: 'WhatsApp' },
  { id: 'reports', label: 'Reports' }, { id: 'tasks', label: 'Tasks (10)' },
];
const FLOW_TEMPLATES: { name: string; trigger: string; subjects: string[]; condition?: boolean }[] = [
  { name: 'Welcome + 5-email drip', trigger: 'signup', subjects: ['{{first_name}}, your style guide is here', '3 kurti styles for festive evenings', 'How Priya styled her cotton kurti', 'Festive offer ends soon — kurtis ₹999', 'Last call: your festive shortlist'] },
  { name: 'Abandoned cart recovery', trigger: 'abandoned_cart', condition: true, subjects: ['{{first_name}}, your kurti is waiting', 'Still thinking? Free shipping today', 'Your cart expires tonight'] },
  { name: 'Win-back inactive', trigger: 'inactive_60d', subjects: ['We miss you, {{first_name}} — new collection', 'A small welcome-back offer for you'] },
  { name: 'Post-purchase care', trigger: 'purchase', subjects: ['Thank you, {{first_name}}! Care tips inside', 'Complete the look: dupattas from ₹499'] },
];

export default function MailLab({ scenario }: { scenario?: ScenarioContext } = {}) {
  const actual = scenario?.mode === 'actual';
  const [view, setView] = useState<View>('dashboard');
  const [mode, setMode] = useState<Mode>(actual ? 'independent' : 'guided');
  const freshWs = (): Workspace => {
    if (!actual) return guidedFresh();
    const w = emptyWorkspace('independent');
    w.campaign.from_name = scenario!.business.name;
    return w;
  };
  const [ws, setWs] = useState<Workspace>(() => {
    try {
      const saved = localStorage.getItem(scenario ? scenario.storageKey('draft') : 'maillab-draft-guided');
      if (saved) return JSON.parse(saved);
    } catch { /* ignore */ }
    return freshWs();
  });
  const [tasks, setTasks] = useState<TaskDef[]>(LOCAL_TASKS);
  const [activeTask, setActiveTask] = useState<TaskDef | null>(null);
  const [grade, setGrade] = useState<GradeResult | null>(null);
  const [passedLocal, setPassedLocal] = useState<Record<number, boolean>>(() => {
    try { return JSON.parse(localStorage.getItem(scenario ? scenario.storageKey('passed') : 'maillab-passed') || '{}'); } catch { return {}; }
  });
  const [toast, setToast] = useState('');
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('mobile');
  const [serverSim, setServerSim] = useState<any>(null);
  const sim = useMemo(() => simulate(ws), [ws]);
  const hasWork = !!ws.campaign.subject.trim() || ws.campaign.blocks.length > 0
    || ws.segments.length > 0 || ws.flows.length > 0
    || !!ws.form.lead_magnet.trim() || ws.deliverability.spf
    || ws.deliverability.dkim || ws.deliverability.dmarc;
  /* Auto-guide interaction proof: the guided starter pre-fills the form,
     subject, blocks and send time, so state alone must not tick a step.
     We record which areas the student actually touched/visited (persisted
     with the draft) and require that plus the real completion conditions
     in the guided emit effect below. No checkboxes. */
  const guideTouchedKey = scenario ? scenario.storageKey('guide-touched') : 'maillab-guide-touched-guided';
  const [guideTouched, setGuideTouched] = useState<string[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(guideTouchedKey) || '[]');
      return Array.isArray(saved) ? saved.filter(x => typeof x === 'string') : [];
    } catch { return []; }
  });
  const markGuide = (areas: string[]) => {
    if (!areas.length) return;
    setGuideTouched(prev => {
      const next = [...new Set([...prev, ...areas])];
      return next.length === prev.length ? prev : next;
    });
  };
  useEffect(() => {
    if (actual || mode !== 'guided') return;
    try { localStorage.setItem(guideTouchedKey, JSON.stringify(guideTouched)); } catch { /* ignore */ }
  }, [guideTouched, guideTouchedKey, actual, mode]);
  // Visiting the form/reports is the "check it" half of steps 1 and 5.
  useEffect(() => {
    if (view === 'forms' || view === 'reports') markGuide([view]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  useEffect(() => {
    api('/simulators/maillab/tasks/').then((d: any) => {
      if (d?.tasks?.length) setTasks(d.tasks);
    }).catch(() => { /* local fallback tasks */ });
  }, []);
  useEffect(() => {
    try { localStorage.setItem(scenario ? scenario.storageKey('draft') : `maillab-draft-${mode}`, JSON.stringify(ws)); } catch { /* ignore */ }
  }, [ws, mode]); // eslint-disable-line react-hooks/exhaustive-deps
  const reportRef = useRef(scenario?.report); reportRef.current = scenario?.report;
  useEffect(() => { reportRef.current?.({ workspace: ws,
    score: actual || hasWork ? sim.rub.total : null }); }, [ws, sim.rub.total]);
  // Auto-detect guide (guided only): the student performs each step, this
  // reads the real workspace + touched areas, ticks it and the guide shows
  // the next step. Starter pre-fills alone tick nothing: step 1 needs a
  // student-built segment, 3 a block edit, 4 a flow + send-time change.
  useEffect(() => {
    if (actual || mode !== 'guided') return;
    const touched = new Set(guideTouched);
    const camp = ws.campaign;
    const blockTypes = camp.blocks.map(b => b.type);
    const stepsDone = [
      // 1 Build audience segment with double opt-in
      ws.segments.some(s => s.name.trim() && s.conditions.some(c => c.value.trim()))
        && camp.segment_id !== 'all'
        && ws.form.double_opt_in && !ws.form.consent_checkbox_preticked
        && !!ws.form.lead_magnet.trim() && ws.form.consent_text.trim().length >= 20
        && touched.has('forms'),
      // 2 Write subject lines and A/B test
      camp.ab_test.enabled
        && sim.campaign.sq.score >= 60
        && !!camp.subject_b.trim() && camp.subject_b.trim() !== camp.subject.trim()
        && subjectQuality(camp.subject_b, camp.preheader).score >= 60
        && camp.ab_test.split_pct >= 10 && camp.ab_test.split_pct <= 30
        && camp.ab_test.winner_rule === 'click_rate',
      // 3 Design email blocks with merge tags
      touched.has('blocks')
        && camp.blocks.length >= 3
        && blockTypes.includes('heading')
        && (blockTypes.includes('text') || blockTypes.includes('product'))
        && blockTypes.filter(t => t === 'button').length === 1
        && camp.blocks.some(b => b.text.includes('{{first_name}}'))
        && camp.unsubscribe_footer,
      // 4 Set automation flow and send time
      ws.flows.some(f => f.steps.filter(s =>
          (s.type === 'email' || s.type === 'whatsapp') && (s.subject || '').trim()).length >= 2)
        && touched.has('sendtime')
        && !!camp.send_day && camp.send_hour >= 0 && camp.send_hour <= 23,
      // 5 Check SPF/DKIM/DMARC and reports
      touched.has('deliverability')
        && ws.deliverability.spf && ws.deliverability.dkim && ws.deliverability.dmarc
        && touched.has('reports'),
    ];
    const hints = [
      'Build a custom segment in Audience, then open Signup Form to confirm double opt-in + consent.',
      'In Campaign, enable the A/B test, write a different Variant B (quality 60+), split 10–30%, winner by click rate.',
      'In Email Builder, edit or add blocks: heading + text/product + exactly one button + a {{first_name}} merge tag.',
      'In Automations, add a flow with 2+ emails, then set the send day/hour in Campaign.',
      'In Deliverability, turn on SPF, DKIM and DMARC, then open Reports.',
    ];
    const first = stepsDone.findIndex(d => !d);
    emitScenarioProgress({
      toolId: 'maillab',
      stepsDone,
      detail: `${stepsDone.filter(Boolean).length}/5 steps detected`
        + (first >= 0 ? ` · ${hints[first]}` : ' · all guide steps detected from your work'),
    });
  }, [ws, sim, guideTouched, actual, mode]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const wsRef = useRef(ws); wsRef.current = ws;
  const upd = (fn: (w: Workspace) => void) => {
    const prev = wsRef.current;
    const w = clone(prev); fn(w);
    wsRef.current = w; setWs(w);
    // Record which guide areas the student really changed (see above).
    const changed = (a: unknown, b: unknown) => JSON.stringify(a) !== JSON.stringify(b);
    const areas: string[] = [];
    if (changed(prev.campaign.blocks, w.campaign.blocks)) areas.push('blocks');
    if (prev.campaign.send_day !== w.campaign.send_day
      || prev.campaign.send_hour !== w.campaign.send_hour) areas.push('sendtime');
    if (changed(prev.deliverability, w.deliverability)) areas.push('deliverability');
    markGuide(areas);
  };
  const switchMode = (m: Mode) => {
    setMode(m); setActiveTask(null); setGrade(null);
    try {
      const saved = localStorage.getItem(`maillab-draft-${m}`);
      setWs(saved ? JSON.parse(saved) : m === 'guided' ? guidedFresh() : emptyWorkspace('independent'));
    } catch { setWs(m === 'guided' ? guidedFresh() : emptyWorkspace('independent')); }
  };
  const isPassed = (t: TaskDef) => !!(t.passed || passedLocal[t.id]);
  const isUnlocked = (t: TaskDef) => t.id === 1 || isPassed(tasks.find(x => x.id === t.id - 1) || LOCAL_TASKS[t.id - 2]);
  const xpEarned = tasks.filter(isPassed).reduce((s, t) => s + t.xp, 0);

  const startTask = (t: TaskDef) => {
    setActiveTask(t); setGrade(null);
    setWs(clone(t.starter)); setMode(t.id === 10 ? 'independent' : 'guided');
    setView((t.section as View) || 'dashboard');
    setToast(`Task ${t.id} started — ${t.title}`);
  };
  const gradeActive = async () => {
    if (!activeTask) return;
    try {
      const r = await post('/simulators/maillab/tasks/grade/', {
        task_id: activeTask.id, workspace: ws,
        attempt_id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      });
      setGrade(r);
      if (r.passed) {
        const next = { ...passedLocal, [activeTask.id]: true };
        setPassedLocal(next);
        try { localStorage.setItem(scenario ? scenario.storageKey('passed') : 'maillab-passed', JSON.stringify(next)); } catch { /* ignore */ }
      }
    } catch {
      // Local grading mirror (backend not wired yet / offline).
      const results = activeTask.criteria.map(c => {
        const chk = localCheck(c.key, ws, sim);
        return { key: c.key, label: c.label, target: c.target, achieved: chk.achieved, met: chk.met, feedback: chk.met ? `Correct — ${chk.achieved}` : c.hint };
      });
      const score = activeTask.criteria.reduce((s, c, i) => s + (results[i].met ? c.weight : 0), 0);
      const threshold = activeTask.id === 10 ? 85 : 70;
      const criticalOk = activeTask.criteria.every((c, i) => !c.critical || results[i].met);
      const passed = score >= threshold && criticalOk && sim.crit.length === 0;
      setGrade({
        task_id: activeTask.id, score, passed,
        feedback: passed ? `Task passed — +${activeTask.xp} XP. Next task is unlocked.`
          : `Not yet (${score}/100, need ${threshold}, every critical criterion, zero critical failures).`,
        xp_earned: passed ? activeTask.xp : 0,
        next_task_id: passed && activeTask.id < 10 ? activeTask.id + 1 : null,
        criteria_results: results, critical_failures: sim.crit,
      });
      if (passed) {
        const next = { ...passedLocal, [activeTask.id]: true };
        setPassedLocal(next);
        try { localStorage.setItem(scenario ? scenario.storageKey('passed') : 'maillab-passed', JSON.stringify(next)); } catch { /* ignore */ }
      }
    }
    setView('reports');
  };
  const runServerSim = async () => {
    try {
      const r = await post('/simulators/maillab/simulate/', { workspace: ws, attempt_id: `${Date.now()}` });
      setServerSim(r); setToast('Server simulation saved');
    } catch { setServerSim(null); setToast('Local simulation shown (backend not reachable)'); }
    setView('reports');
  };

  const toggle = (label: string, value: boolean, onChange: (v: boolean) => void, help?: string) => (
    <label className="ml-toggle">
      <input type="checkbox" checked={value} onChange={e => onChange(e.target.checked)} />
      <span><strong>{label}</strong>{help && <small>{help}</small>}</span>
    </label>
  );
  const kpi = (label: string, value: string, sub?: string, warn = false) => (
    <div className={`ml-kpi${warn ? ' warn' : ''}`} key={label}>
      <small>{label}</small><strong>{value}</strong>{sub && <span>{sub}</span>}
    </div>
  );
  const m = sim.campaign;

  return (
    <div className="maillab">
      <div className="ml-topbar">
        <div className="ml-brand">
          <div className="ml-logo">✉</div>
          <div><strong>MailLab Simulator</strong><small>Module 08 · Email, WhatsApp &amp; Lead Marketing · {scenario ? `${scenario.business.name} (${scenario.business.category}, ${scenario.business.city})` : 'Kavya Clothing (fictional)'}</small></div>
          <span className="ml-sim-pill">SIMULATED — no real email is sent</span>
        </div>
        <div className="ml-topbar-right">
          {!actual && <span className="ml-xp">{xpEarned} / 870 XP</span>}
          {!scenario && <div className="ml-mode">
            <button className={mode === 'guided' ? 'on' : ''} onClick={() => switchMode('guided')}>Guided</button>
            <button className={mode === 'independent' ? 'on' : ''} onClick={() => switchMode('independent')}>Independent</button>
          </div>}
        </div>
      </div>

      <div className="ml-layout">
        <nav className="ml-nav" aria-label="Section panel">
          <div className="ml-section-nav">
            <p className="ml-section-heading">Menu</p>
            <ul className="ml-menu-list">
              {VIEWS.filter(v => !actual || v.id !== 'tasks').map(v => (
                <li key={v.id}>
                  <button type="button" className={view === v.id ? 'on' : ''} aria-current={view === v.id ? 'page' : undefined} onClick={() => setView(v.id)}>{v.label}</button>
                </li>
              ))}
            </ul>
          </div>
          {!actual && <div className="ml-nav-score">
            <small>Rubric score</small><strong>{hasWork ? `${sim.rub.total}/100` : '—'}</strong>
            <div className="ml-bar"><i style={{ width: `${hasWork ? sim.rub.total : 0}%` }} /></div>
            <small>{sim.crit.length ? `${sim.crit.length} critical failure(s)` : sim.mastery ? 'Mastery ✓' : 'Mastery needs 70+ & zero criticals'}</small>
          </div>}
        </nav>

        <main className="ml-main">
          {toast && <div className="ml-toast">{toast}</div>}
          {!actual && activeTask && (
            <section className="ml-card ml-task-panel">
              <div className="ml-row-between">
                <h3>Task {activeTask.id}: {activeTask.title} <span className="ml-chip">+{activeTask.xp} XP</span></h3>
                <div>
                  <button className="ml-btn ghost" onClick={() => { setActiveTask(null); setGrade(null); }}>Exit task</button>
                  <button className="ml-btn primary" onClick={gradeActive}>Grade my work</button>
                </div>
              </div>
              <p><strong>Client brief — {activeTask.client}:</strong> {activeTask.brief}</p>
              <ul className="ml-checklist">
                {activeTask.criteria.map(c => {
                  const chk = localCheck(c.key, ws, sim);
                  return (
                    <li key={c.key} className={chk.met ? 'met' : ''}>
                      <span>{chk.met ? '✓' : '○'}</span> {c.label}
                      <small> target {c.target} · now {chk.achieved}</small>
                      <button className="ml-link" onClick={() => setView(c.section as View)}>Go to {c.section}</button>
                      {!chk.met && mode === 'guided' && <em> Hint: {c.hint}</em>}
                    </li>
                  );
                })}
              </ul>
              {sim.crit.length > 0 && <div className="ml-alert">⚠ Critical: {sim.crit.map(c => c.label).join(' · ')}</div>}
            </section>
          )}

          {view === 'dashboard' && (
            <>
              <h2>Dashboard</h2>
              <div className="ml-kpis">
                {kpi('List size', '5,000', '4,610 subscribed')}
                {kpi('Inactive 90d+', '1,400', 'sunset after win-back', true)}
                {kpi('Inbox placement', m.inboxPct.toFixed(0) + '%', 'auth: ' + (ws.deliverability.spf && ws.deliverability.dkim ? 'SPF+DKIM ✓' : 'not authenticated'), m.inboxPct < 88)}
                {kpi('Campaign revenue (sim)', inr(m.revenue), `${m.orders} orders`)}
                {kpi('Flow revenue (sim)', inr(sim.flows.reduce((s, f) => s + f.revenue, 0)), `${sim.flows.length} flow(s)`)}
                {kpi('Total revenue (sim)', inr(sim.totalRevenue), 'campaign + flows + WhatsApp')}
              </div>
              {!actual && <section className="ml-card">
                <h3>Honest benchmarks — read metrics like a marketer</h3>
                <ul className="ml-list">
                  <li>Click rate: campaigns 1.7–2.6%, flows ~5.6%. <strong>Trust clicks &amp; revenue.</strong></li>
                  <li>Open rate 31–43% is <strong>inflated by Apple Mail Privacy Protection</strong> — never judge A/B tests by opens.</li>
                  <li>Unsubscribe keep &lt;0.5%/send · bounce &lt;2% · spam complaints &lt;0.3% (Gmail bulk rule, aim &lt;0.1%).</li>
                  <li>Flows are 2–5% of sends but 30–41% of email revenue — build flows first.</li>
                  <li>WhatsApp marketing ₹0.86/msg vs ~₹0.05/email — WhatsApp for urgency, email for depth.</li>
                </ul>
                <button className="ml-btn primary" onClick={() => setView('tasks')}>Open 10 student tasks</button>
              </section>}
              {!actual && sim.feedback.length > 0 && (
                <section className="ml-card"><h3>Coach feedback</h3>
                  <ul className="ml-list">{sim.feedback.map((f, i) => <li key={i}>{f}</li>)}</ul>
                </section>
              )}
            </>
          )}

          {view === 'audience' && (
            <>
              <h2>Audience — 5,000 contacts</h2>
              <div className="ml-kpis">
                {kpi('Subscribed', '4,610')}{kpi('Unsubscribed', '210')}
                {kpi('Hard bounces', '95', 'remove them', true)}{kpi('Suppressed', '85', 'never mail again')}
              </div>
              <section className="ml-card">
                <h3>List hygiene</h3>
                {toggle('Clean list (remove hard bounces / invalid)', ws.audience.hygiene_cleaned, v => upd(w => { w.audience.hygiene_cleaned = v; }))}
                {toggle('Sunset inactive 90d+ contacts', ws.audience.sunset_inactive, v => upd(w => { w.audience.sunset_inactive = v; }), 'After a win-back attempt, stop mailing them.')}
                {toggle('Import bought list (50,000 cheap contacts!)', ws.audience.imported_bought_list, v => upd(w => { w.audience.imported_bought_list = v; }), 'Try it and watch bounce/spam explode. Never in real life.')}
                {ws.audience.imported_bought_list && <div className="ml-alert">⚠ CRITICAL: bought list = no consent (DPDP), spam traps, reputation damage. Course rule: 5,000 permission contacts beat 50,000 bought.</div>}
              </section>
              <section className="ml-card">
                <h3>Segments</h3>
                <table className="ml-table"><thead><tr><th>Segment</th><th>Size</th><th>Relevance</th><th>Note</th></tr></thead>
                  <tbody>{SEGMENTS.map(s => <tr key={s.id}><td>{s.name}</td><td>{num(s.size)}</td><td>{Math.round(s.relevance * 100)}%</td><td>{s.note}</td></tr>)}</tbody>
                </table>
                <h3>Build your own segment</h3>
                {ws.segments.map((seg, i) => (
                  <div className="ml-seg" key={seg.id}>
                    <input value={seg.name} onChange={e => upd(w => { w.segments[i].name = e.target.value; })} />
                    {seg.conditions.map((c, j) => (
                      <span className="ml-cond" key={j}>
                        <select value={c.field} onChange={e => upd(w => { w.segments[i].conditions[j].field = e.target.value; })}>
                          {['city', 'purchase_history', 'engagement', 'source', 'gender', 'tag', 'cart'].map(f => <option key={f} value={f}>{f}</option>)}
                        </select>
                        <input value={c.value} placeholder="value" onChange={e => upd(w => { w.segments[i].conditions[j].value = e.target.value; })} />
                      </span>
                    ))}
                    <button className="ml-btn ghost" onClick={() => upd(w => { w.segments[i].conditions.push({ field: 'engagement', op: 'is', value: '30d' }); })}>+ condition</button>
                    <span className="ml-chip">≈{num(resolveSegment(seg.id, ws.segments).size)} contacts</span>
                    <button className="ml-btn ghost" onClick={() => upd(w => { w.segments.splice(i, 1); })}>Delete</button>
                  </div>
                ))}
                <button className="ml-btn" onClick={() => upd(w => { w.segments.push({ id: nextId('seg'), name: 'New segment', conditions: [{ field: 'city', op: 'is', value: 'Coimbatore' }], tags: [] }); })}>+ New segment</button>
              </section>
              <section className="ml-card">
                <h3>Contacts (sample)</h3>
                <table className="ml-table"><thead><tr><th>Name</th><th>Email</th><th>City</th><th>Source</th><th>Consent</th><th>Tags</th><th>Engagement</th><th>Orders</th><th>Status</th></tr></thead>
                  <tbody>{CONTACTS.map((c, i) => <tr key={i}>{c.map((cell, j) => <td key={j}>{cell}</td>)}</tr>)}</tbody>
                </table>
              </section>
            </>
          )}

          {view === 'forms' && (
            <>
              <h2>Signup Form — lead magnet</h2>
              <section className="ml-card">
                <label>Lead magnet offer<input value={ws.form.lead_magnet} placeholder="Free Festive Kurti Style Guide (PDF)" onChange={e => upd(w => { w.form.lead_magnet = e.target.value; })} /></label>
                <h3>Form fields (fewer = more signups)</h3>
                <div className="ml-chips">
                  {['email', 'first_name', 'phone', 'city', 'address', 'date_of_birth'].map(f => (
                    <button key={f} className={`ml-chip-btn${ws.form.fields.includes(f) ? ' on' : ''}`}
                      onClick={() => upd(w => { w.form.fields = w.form.fields.includes(f) ? w.form.fields.filter(x => x !== f) : [...w.form.fields, f]; })}>{f}</button>
                  ))}
                </div>
                {toggle('Double opt-in (confirmation email)', ws.form.double_opt_in, v => upd(w => { w.form.double_opt_in = v; }), 'Best proof of consent; cleaner list.')}
                <label>Consent text<textarea rows={2} value={ws.form.consent_text} placeholder="Yes, email me offers and style tips. Unsubscribe anytime." onChange={e => upd(w => { w.form.consent_text = e.target.value; })} /></label>
                {toggle('Pre-tick the consent checkbox', ws.form.consent_checkbox_preticked, v => upd(w => { w.form.consent_checkbox_preticked = v; }), 'Illegal under DPDP/GDPR — try it, grading will block you.')}
                <div className="ml-form-preview">
                  <strong>{ws.form.lead_magnet || 'Your lead magnet'}</strong>
                  {ws.form.fields.map(f => <input key={f} placeholder={f} disabled />)}
                  <label className="ml-toggle"><input type="checkbox" checked={ws.form.consent_checkbox_preticked} readOnly /><span>{ws.form.consent_text || 'Consent text…'}</span></label>
                  <button className="ml-btn primary" disabled>Subscribe</button>
                  <small>{ws.form.double_opt_in ? '→ confirmation email sent (double opt-in)' : '→ added immediately (single opt-in)'}</small>
                </div>
              </section>
            </>
          )}

          {view === 'campaign' && (
            <>
              <h2>Campaign setup</h2>
              <section className="ml-card">
                <label>Campaign name<input value={ws.campaign.name} onChange={e => upd(w => { w.campaign.name = e.target.value; })} /></label>
                <label>Send to segment
                  <select value={ws.campaign.segment_id} onChange={e => upd(w => { w.campaign.segment_id = e.target.value; })}>
                    {SEGMENTS.map(s => <option key={s.id} value={s.id}>{s.name} ({num(s.size)})</option>)}
                    {ws.segments.map(s => <option key={s.id} value={s.id}>{s.name} (custom ≈{num(resolveSegment(s.id, ws.segments).size)})</option>)}
                  </select></label>
                <div className="ml-grid2">
                  <label>From name<input value={ws.campaign.from_name} onChange={e => upd(w => { w.campaign.from_name = e.target.value; })} /></label>
                  <label>From email<input value={ws.campaign.from_email} onChange={e => upd(w => { w.campaign.from_email = e.target.value; })} /></label>
                </div>
                <label>Subject line <small>({ws.campaign.subject.length} chars{actual ? '' : ` · quality ${m.sq.score}/100`})</small>
                  <input value={ws.campaign.subject} onChange={e => upd(w => { w.campaign.subject = e.target.value; })} /></label>
                {!actual && <div className="ml-bar"><i style={{ width: `${m.sq.score}%` }} /></div>}
                {!actual && m.sq.issues.map((i, k) => <p className="ml-warn" key={k}>• {i}</p>)}
                <button className="ml-btn ghost" onClick={() => upd(w => { w.campaign.subject += ' {{first_name}}'; })}>Insert {'{{first_name}}'}</button>
                <label>Preheader<input value={ws.campaign.preheader} placeholder="Extends the subject in inbox preview" onChange={e => upd(w => { w.campaign.preheader = e.target.value; })} /></label>
                <div className="ml-grid3">
                  <label>Send day<select value={ws.campaign.send_day} onChange={e => upd(w => { w.campaign.send_day = e.target.value; })}>
                    {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map(d => <option key={d}>{d}</option>)}</select></label>
                  <label>Send hour (24h)<input type="number" min={0} max={23} value={ws.campaign.send_hour} onChange={e => upd(w => { w.campaign.send_hour = Number(e.target.value); })} /></label>
                  <label>Emails / week<input type="number" min={1} max={14} value={ws.campaign.frequency_per_week} onChange={e => upd(w => { w.campaign.frequency_per_week = Number(e.target.value); })} /></label>
                </div>
                <h3>A/B test</h3>
                {toggle('Enable A/B test (subject)', ws.campaign.ab_test.enabled, v => upd(w => { w.campaign.ab_test.enabled = v; }))}
                {ws.campaign.ab_test.enabled && (
                  <>
                    <label>Variant B subject {!actual && <small>(quality {subjectQuality(ws.campaign.subject_b, ws.campaign.preheader).score}/100)</small>}
                      <input value={ws.campaign.subject_b} onChange={e => upd(w => { w.campaign.subject_b = e.target.value; })} /></label>
                    <div className="ml-grid2">
                      <label>Test split % each<input type="number" min={5} max={50} value={ws.campaign.ab_test.split_pct} onChange={e => upd(w => { w.campaign.ab_test.split_pct = Number(e.target.value); })} /></label>
                      <label>Winner rule<select value={ws.campaign.ab_test.winner_rule} onChange={e => upd(w => { w.campaign.ab_test.winner_rule = e.target.value; })}>
                        <option value="click_rate">Click rate{actual ? '' : ' (correct)'}</option>
                        <option value="open_rate">Open rate{actual ? '' : ' (Apple MPP trap)'}</option>
                      </select></label>
                    </div>
                    {sim.ab && <p>Variant A click {sim.ab.a.clickPct.toFixed(2)}% · Variant B click {sim.ab.b.clickPct.toFixed(2)}% → <strong>Winner {sim.ab.winner}</strong> sent to remaining {100 - 2 * ws.campaign.ab_test.split_pct}%</p>}
                  </>
                )}
                <h3>UTM tracking (→ GA4 Lab)</h3>
                <div className="ml-grid3">
                  <label>utm_source<input value={ws.campaign.utm.source} onChange={e => upd(w => { w.campaign.utm.source = e.target.value; })} /></label>
                  <label>utm_medium<input value={ws.campaign.utm.medium} onChange={e => upd(w => { w.campaign.utm.medium = e.target.value; })} /></label>
                  <label>utm_campaign<input value={ws.campaign.utm.campaign} onChange={e => upd(w => { w.campaign.utm.campaign = e.target.value; })} /></label>
                </div>
                {ws.campaign.utm.campaign && <code>kavyaclothing.example.in/collection?utm_source={ws.campaign.utm.source}&amp;utm_medium={ws.campaign.utm.medium}&amp;utm_campaign={ws.campaign.utm.campaign}</code>}
                {toggle('Test email sent to myself', ws.campaign.test_sent, v => upd(w => { w.campaign.test_sent = v; }))}
                <button className="ml-btn primary" onClick={runServerSim}>Send campaign (simulated) → Reports</button>
              </section>
            </>
          )}

          {view === 'builder' && (
            <>
              <h2>Email Builder</h2>
              <div className="ml-builder">
                <section className="ml-card">
                  <h3>Blocks (add / reorder)</h3>
                  <div className="ml-chips">
                    {['heading', 'text', 'image', 'product', 'button', 'divider'].map(t => (
                      <button key={t} className="ml-chip-btn" onClick={() => upd(w => { w.campaign.blocks.push({ id: nextId('b'), type: t, text: t === 'button' ? 'Shop Now' : t === 'image' ? '[Festive kurti photo]' : t === 'divider' ? '' : 'New ' + t }); })}>+ {t}</button>
                    ))}
                  </div>
                  {ws.campaign.blocks.map((b, i) => (
                    <div className="ml-block" key={b.id}>
                      <span className="ml-chip">{b.type}</span>
                      <input value={b.text} onChange={e => upd(w => { w.campaign.blocks[i].text = e.target.value; })} />
                      <button className="ml-btn ghost" disabled={i === 0} onClick={() => upd(w => { const [x] = w.campaign.blocks.splice(i, 1); w.campaign.blocks.splice(i - 1, 0, x); })}>↑</button>
                      <button className="ml-btn ghost" disabled={i === ws.campaign.blocks.length - 1} onClick={() => upd(w => { const [x] = w.campaign.blocks.splice(i, 1); w.campaign.blocks.splice(i + 1, 0, x); })}>↓</button>
                      <button className="ml-btn ghost" onClick={() => upd(w => { w.campaign.blocks.splice(i, 1); })}>✕</button>
                    </div>
                  ))}
                  <button className="ml-btn ghost" onClick={() => upd(w => { if (w.campaign.blocks[0]) w.campaign.blocks[0].text += ', {{first_name}}'; })}>Insert {'{{first_name}}'} in first block</button>
                  <h3>Footer (legal)</h3>
                  {toggle('Unsubscribe link in footer', ws.campaign.unsubscribe_footer, v => upd(w => { w.campaign.unsubscribe_footer = v; }), 'One-click, required.')}
                  {toggle('Physical address in footer', ws.campaign.physical_address, v => upd(w => { w.campaign.physical_address = v; }))}
                </section>
                <section className="ml-card">
                  <div className="ml-row-between"><h3>Preview</h3>
                    <div className="ml-mode">
                      <button className={previewDevice === 'mobile' ? 'on' : ''} onClick={() => setPreviewDevice('mobile')}>Mobile</button>
                      <button className={previewDevice === 'desktop' ? 'on' : ''} onClick={() => setPreviewDevice('desktop')}>Desktop</button>
                    </div>
                  </div>
                  <div className={`ml-email-preview ${previewDevice}`}>
                    <small>From: {ws.campaign.from_name || '—'} &lt;{ws.campaign.from_email || '—'}&gt;</small>
                    <strong>{ws.campaign.subject.replace('{{first_name}}', 'Priya') || '(no subject)'}</strong>
                    <small>{ws.campaign.preheader}</small>
                    <hr />
                    {ws.campaign.blocks.map(b => {
                      const text = b.text.replace(/\{\{first_name\}\}/g, 'Priya');
                      if (b.type === 'heading') return <h4 key={b.id}>{text}</h4>;
                      if (b.type === 'button') return <button key={b.id} className="ml-btn primary ml-cta">{text}</button>;
                      if (b.type === 'image') return <div key={b.id} className="ml-img">{text}</div>;
                      if (b.type === 'product') return <div key={b.id} className="ml-product">👗 {text}</div>;
                      if (b.type === 'divider') return <hr key={b.id} />;
                      return <p key={b.id}>{text}</p>;
                    })}
                    <hr />
                    <small>Kavya Clothing{ws.campaign.physical_address ? ' · 12 Cross Cut Road, Coimbatore 641012' : ''}
                      {ws.campaign.unsubscribe_footer ? ' · Unsubscribe' : ' · ⚠ no unsubscribe link'}</small>
                  </div>
                </section>
              </div>
            </>
          )}

          {view === 'automations' && (
            <>
              <h2>Automations — flows earn 30–41% of email revenue</h2>
              <div className="ml-chips">
                {!actual && FLOW_TEMPLATES.map(t => (
                  <button key={t.name} className="ml-chip-btn" onClick={() => upd(w => {
                    const steps: FlowStep[] = [];
                    t.subjects.forEach((s, i) => {
                      if (i > 0) steps.push({ type: 'wait', days: [0, 2, 3, 3, 4][i] || 2 });
                      if (t.condition && i === t.subjects.length - 1) steps.push({ type: 'condition', condition: 'has not purchased' });
                      steps.push({ type: 'email', subject: s, preheader: 'From Kavya Clothing' });
                    });
                    w.flows.push({ id: nextId('flow'), name: t.name, trigger: t.trigger, steps, exit_on_purchase: true });
                  })}>+ {t.name}</button>
                ))}
                <button className="ml-chip-btn" onClick={() => upd(w => { w.flows.push({ id: nextId('flow'), name: 'Custom flow', trigger: 'signup', steps: [{ type: 'email', subject: actual ? '' : 'Welcome, {{first_name}}', preheader: '' }], exit_on_purchase: false }); })}>+ Blank flow</button>
              </div>
              {ws.flows.map((flow, fi) => {
                const fs = simulateFlow(flow, ws);
                return (
                  <section className="ml-card" key={flow.id}>
                    <div className="ml-row-between">
                      <input className="ml-flow-name" value={flow.name} onChange={e => upd(w => { w.flows[fi].name = e.target.value; })} />
                      <span className="ml-chip">{num(fs.entrants)} entrants/mo · {fs.orders} orders · {inr(fs.revenue)}</span>
                      <button className="ml-btn ghost" onClick={() => upd(w => { w.flows.splice(fi, 1); })}>Delete flow</button>
                    </div>
                    <label>Trigger<select value={flow.trigger} onChange={e => upd(w => { w.flows[fi].trigger = e.target.value; })}>
                      <option value="signup">Signs up (welcome)</option>
                      <option value="lead_magnet">Downloads lead magnet (drip)</option>
                      <option value="abandoned_cart">Abandons cart</option>
                      <option value="purchase">Makes a purchase</option>
                      <option value="inactive_60d">Inactive 60 days (win-back)</option>
                    </select></label>
                    <div className="ml-flow">
                      <span className="ml-node trigger">⚡ {flow.trigger}</span>
                      {flow.steps.map((s, si) => (
                        <span className="ml-node-wrap" key={si}>
                          <span className="ml-arrow">→</span>
                          {s.type === 'wait' && <span className="ml-node wait">⏳ wait <input type="number" min={0} max={30} value={s.days || 0} onChange={e => upd(w => { w.flows[fi].steps[si].days = Number(e.target.value); })} />d</span>}
                          {s.type === 'condition' && <span className="ml-node cond">◆ if {s.condition}</span>}
                          {(s.type === 'email' || s.type === 'whatsapp') && (
                            <span className="ml-node email">{s.type === 'email' ? '✉' : '💬'}
                              <input value={s.subject || ''} onChange={e => upd(w => { w.flows[fi].steps[si].subject = e.target.value; })} />
                            </span>)}
                          <button className="ml-btn ghost ml-node-x" onClick={() => upd(w => { w.flows[fi].steps.splice(si, 1); })}>✕</button>
                        </span>
                      ))}
                      <span className="ml-arrow">→</span><span className="ml-node end">🏁 exit</span>
                    </div>
                    <div className="ml-chips">
                      <button className="ml-chip-btn" onClick={() => upd(w => { w.flows[fi].steps.push({ type: 'wait', days: 2 }, { type: 'email', subject: 'Next email for {{first_name}}', preheader: '' }); })}>+ wait + email</button>
                      <button className="ml-chip-btn" onClick={() => upd(w => { w.flows[fi].steps.push({ type: 'condition', condition: 'has not purchased' }); })}>+ condition split</button>
                      <button className="ml-chip-btn" onClick={() => upd(w => { w.flows[fi].steps.push({ type: 'whatsapp', subject: 'WhatsApp reminder' }); })}>+ WhatsApp step</button>
                    </div>
                    {toggle('Exit flow after purchase', flow.exit_on_purchase, v => upd(w => { w.flows[fi].exit_on_purchase = v; }))}
                    <table className="ml-table"><thead><tr><th>Step</th><th>Subject</th><th>Sent</th><th>Clicks</th><th>Orders</th><th>Revenue</th></tr></thead>
                      <tbody>{fs.rows.map(r => <tr key={r.step}><td>{r.step}</td><td>{r.subject}</td><td>{num(r.sent)}</td><td>{num(r.clicks)}</td><td>{r.orders}</td><td>{inr(r.revenue)}</td></tr>)}</tbody>
                    </table>
                  </section>
                );
              })}
              {ws.flows.length === 0 && <p className="ml-empty">No flows yet — add a template above. Welcome + cart flows first.</p>}
            </>
          )}

          {view === 'deliverability' && (
            <>
              <h2>Deliverability — authentication wizard</h2>
              <div className="ml-kpis">
                {kpi('Inbox placement', m.inboxPct.toFixed(0) + '%', 'target ≥88%', m.inboxPct < 88)}
                {kpi('Spam complaints', m.spamPct.toFixed(2) + '%', 'Gmail limit <0.3%', m.spamPct >= 0.3)}
                {kpi('Bounce rate', m.bouncePct.toFixed(2) + '%', 'target <2%', m.bouncePct >= 2)}
                {kpi('Sender reputation', m.inboxPct >= 88 && m.spamPct < 0.1 ? 'Good' : m.inboxPct >= 75 ? 'Fair' : 'Poor', 'simulated')}
              </div>
              <section className="ml-card">
                {toggle('Custom sending domain (mail.kavyaclothing.example.in)', ws.deliverability.custom_domain, v => upd(w => { w.deliverability.custom_domain = v; }), 'Never bulk-send from free Gmail/Yahoo.')}
                {toggle('SPF record verified', ws.deliverability.spf, v => upd(w => { w.deliverability.spf = v; }), 'DNS TXT: v=spf1 include:_spf.maillab.example ~all — who may send.')}
                {toggle('DKIM signing verified', ws.deliverability.dkim, v => upd(w => { w.deliverability.dkim = v; }), 'Cryptographic signature; selector maillab._domainkey.')}
                {toggle('DMARC policy published', ws.deliverability.dmarc, v => upd(w => { w.deliverability.dmarc = v; }), 'DNS TXT at _dmarc: v=DMARC1; p=…')}
                <label>DMARC policy<select value={ws.deliverability.dmarc_policy} onChange={e => upd(w => { w.deliverability.dmarc_policy = e.target.value; })}>
                  <option value="none">p=none (monitor first)</option>
                  <option value="quarantine">p=quarantine (spam folder)</option>
                  <option value="reject">p=reject (block spoofing)</option>
                </select></label>
                {!actual && <><h3>Gmail / Yahoo bulk sender checklist (&gt;5,000/day)</h3>
                <ul className="ml-list">
                  <li>{ws.deliverability.spf && ws.deliverability.dkim && ws.deliverability.dmarc ? '✓' : '○'} SPF + DKIM + DMARC all set</li>
                  <li>{m.spamPct < 0.3 ? '✓' : '○'} Spam complaint rate under 0.3% (now {m.spamPct.toFixed(2)}%)</li>
                  <li>{ws.campaign.unsubscribe_footer ? '✓' : '○'} One-click unsubscribe in every email</li>
                  <li>{ws.audience.hygiene_cleaned ? '✓' : '○'} List cleaned, hard bounces removed</li>
                </ul></>}
              </section>
            </>
          )}

          {view === 'whatsapp' && (
            <>
              <h2>WhatsApp — template campaign</h2>
              <section className="ml-card">
                <div className="ml-grid2">
                  <label>Template name<input value={ws.whatsapp.template_name} placeholder="festive_drop_v1" onChange={e => upd(w => { w.whatsapp.template_name = e.target.value; })} /></label>
                  <label>Category<select value={ws.whatsapp.category} onChange={e => upd(w => { w.whatsapp.category = e.target.value; })}>
                    <option value="marketing">Marketing (₹0.86/msg)</option>
                    <option value="utility">Utility (₹0.12/msg)</option>
                  </select></label>
                </div>
                <label>Template body <small>({ws.whatsapp.body.length}/1024 chars, {'{{1}}'} = name)</small>
                  <textarea rows={3} value={ws.whatsapp.body} placeholder="Hi {{1}}, festive kurtis from ₹999 are live. Shop: {{2}} Reply STOP to opt out." onChange={e => upd(w => { w.whatsapp.body = e.target.value; })} /></label>
                <label>Send to segment<select value={ws.whatsapp.segment_id} onChange={e => upd(w => { w.whatsapp.segment_id = e.target.value; })}>
                  {SEGMENTS.map(s => <option key={s.id} value={s.id}>{s.name} ({num(s.size)} × ₹0.86 = {inr(s.size * 0.86)})</option>)}
                </select></label>
                {toggle('WhatsApp-specific opt-in confirmed', ws.whatsapp.opt_in_confirmed, v => upd(w => { w.whatsapp.opt_in_confirmed = v; }), 'Email consent ≠ WhatsApp consent.')}
                {toggle('Submit template for approval', ws.whatsapp.approval_requested, v => upd(w => { w.whatsapp.approval_requested = v; }))}
                {sim.whatsapp && (
                  <div className={sim.whatsapp.approved ? 'ml-ok' : 'ml-alert'}>
                    {sim.whatsapp.approved
                      ? `✓ Approved · ${num(sim.whatsapp.recipients)} recipients · cost ${inr(sim.whatsapp.cost)} · reads ${num(sim.whatsapp.reads)} · orders ${sim.whatsapp.orders} · revenue ${inr(sim.whatsapp.revenue)}`
                      : `Not approved: ${sim.whatsapp.issues.join('; ') || 'submit for approval first'}`}
                  </div>
                )}
                <h3>Automated responses (M08)</h3>
                <label>Greeting message<input value={ws.whatsapp.greeting} placeholder="Vanakkam! Welcome to Kavya Clothing…" onChange={e => upd(w => { w.whatsapp.greeting = e.target.value; })} /></label>
                <label>Away message<input value={ws.whatsapp.away_message} onChange={e => upd(w => { w.whatsapp.away_message = e.target.value; })} /></label>
                <label>Quick replies (comma separated)<input value={ws.whatsapp.quick_replies.join(', ')} placeholder="Track my order, Size help, Store timing"
                  onChange={e => upd(w => { w.whatsapp.quick_replies = e.target.value.split(',').map(x => x.trim()).filter(Boolean); })} /></label>
              </section>
            </>
          )}

          {view === 'reports' && (
            <>
              <h2>Reports {serverSim ? '(server simulation saved)' : '(local simulation)'}</h2>
              {!actual && grade && (
                <section className={`ml-card ${grade.passed ? 'ml-pass' : 'ml-fail'}`}>
                  <h3>Task {grade.task_id} — {grade.passed ? `Passed +${grade.xp_earned} XP 🎉` : 'Not yet'} ({grade.score}/100)</h3>
                  <p>{grade.feedback}</p>
                  <table className="ml-table"><thead><tr><th>Criterion</th><th>Target</th><th>Achieved</th><th>Result</th></tr></thead>
                    <tbody>{grade.criteria_results.map(r => (
                      <tr key={r.key}><td>{r.label}</td><td>{r.target}</td><td>{r.achieved}</td><td>{r.met ? '✓ Met' : '✗ ' + r.feedback}</td></tr>
                    ))}</tbody></table>
                  {grade.next_task_id && <button className="ml-btn primary" onClick={() => { const t = tasks.find(x => x.id === grade.next_task_id); if (t) startTask(t); }}>Start task {grade.next_task_id}</button>}
                </section>
              )}
              <div className="ml-kpis">
                {kpi('Sent', num(m.sent), m.segment.name)}
                {kpi('Delivered', num(m.delivered), `bounce ${m.bouncePct.toFixed(2)}%`, m.bouncePct >= 2)}
                {kpi('Inbox placement', m.inboxPct.toFixed(0) + '%', '', m.inboxPct < 88)}
                {kpi('Opens', num(m.opens), m.openPct.toFixed(1) + '% — Apple MPP inflated ⚠')}
                {kpi('Clicks', num(m.clicks), m.clickPct.toFixed(2) + '% click rate')}
                {kpi('CTOR', m.ctorPct.toFixed(1) + '%', 'clicks / opens')}
                {kpi('Orders', num(m.orders))}{kpi('Campaign revenue', inr(m.revenue))}
                {kpi('Unsubscribes', num(m.unsubs), m.unsubPct.toFixed(2) + '%', m.unsubPct >= 0.5)}
                {kpi('Spam complaints', num(m.spam), m.spamPct.toFixed(2) + '%', m.spamPct >= 0.3)}
              </div>
              <section className="ml-card">
                <h3>Funnel</h3>
                {[['Sent', m.sent], ['Delivered', m.delivered], ['Inboxed', m.inboxed], ['Opened (MPP-inflated)', m.opens], ['Clicked', m.clicks], ['Ordered', m.orders]].map(([label, v]) => (
                  <div className="ml-funnel" key={label as string}>
                    <span>{label}</span>
                    <div className="ml-bar"><i style={{ width: `${m.sent ? Math.max(2, (v as number) / m.sent * 100) : 0}%` }} /></div>
                    <strong>{num(v as number)}</strong>
                  </div>
                ))}
                {sim.ab && <p>A/B: A click {sim.ab.a.clickPct.toFixed(2)}% vs B click {sim.ab.b.clickPct.toFixed(2)}% → <strong>Winner {sim.ab.winner}</strong> (judged by clicks, never MPP opens)</p>}
              </section>
              {!actual && <section className="ml-card">
                <h3>Rubric {sim.rub.total}/100 {sim.mastery ? '· Mastery ✓' : ''}</h3>
                {Object.entries(sim.rub.parts).map(([k, v]) => (
                  <div className="ml-funnel" key={k}><span>{k}</span>
                    <div className="ml-bar"><i style={{ width: `${v / sim.rub.max[k] * 100}%` }} /></div>
                    <strong>{v}/{sim.rub.max[k]}</strong></div>
                ))}
                {sim.crit.map(c => <div className="ml-alert" key={c.key}>⚠ {c.label} — {c.fix}</div>)}
                <ul className="ml-list">{sim.feedback.map((f, i) => <li key={i}>{f}</li>)}</ul>
              </section>}
              {sim.flows.length > 0 && (
                <section className="ml-card"><h3>Flow revenue</h3>
                  <table className="ml-table"><thead><tr><th>Flow</th><th>Trigger</th><th>Entrants/mo</th><th>Clicks</th><th>Orders</th><th>Revenue</th></tr></thead>
                    <tbody>{sim.flows.map((f, i) => <tr key={i}><td>{f.name}</td><td>{f.trigger}</td><td>{num(f.entrants)}</td><td>{num(f.clicks)}</td><td>{f.orders}</td><td>{inr(f.revenue)}</td></tr>)}</tbody>
                  </table>
                </section>
              )}
              <section className="ml-card"><h3>Segment comparison (same campaign)</h3>
                <table className="ml-table"><thead><tr><th>Segment</th><th>Size</th><th>Click rate</th><th>Revenue</th></tr></thead>
                  <tbody>{SEGMENTS.map(s => {
                    const alt = simulateCampaign({ ...ws, campaign: { ...ws.campaign, segment_id: s.id } });
                    return <tr key={s.id}><td>{s.name}</td><td>{num(s.size)}</td><td>{alt.clickPct.toFixed(2)}%</td><td>{inr(alt.revenue)}</td></tr>;
                  })}</tbody>
                </table>
              </section>
            </>
          )}

          {!actual && view === 'tasks' && (
            <>
              <h2>Student Tasks — 10 missions, 870 XP</h2>
              <p>Sequential unlock. Each task loads a starter workspace with a client brief and live checklist. Grade when ready — target vs achieved, server-graded when backend is wired.</p>
              <div className="ml-tasks">
                {tasks.map(t => {
                  const passed = isPassed(t); const unlocked = isUnlocked(t);
                  return (
                    <section className={`ml-card ml-task${passed ? ' passed' : unlocked ? '' : ' locked'}`} key={t.id}>
                      <div className="ml-row-between">
                        <strong>{t.id}. {t.title}</strong>
                        <span className="ml-chip">{passed ? '✓ Passed' : unlocked ? 'Available' : '🔒 Locked'} · +{t.xp} XP</span>
                      </div>
                      <p>{t.brief}</p>
                      <button className="ml-btn primary" disabled={!unlocked} onClick={() => startTask(t)}>
                        {passed ? 'Retry task' : 'Start task'}
                      </button>
                    </section>
                  );
                })}
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
