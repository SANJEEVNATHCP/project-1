import { useEffect, useMemo, useRef, useState } from 'react';
import { emitScenarioProgress, type ScenarioContext } from './scenario-contract';
import { api, post } from './api';
import './whatslab.css';

/* WhatsLab Simulator — WhatsApp Marketing console (Module 08).
   Workflow inspired by real WhatsApp Business platforms (WABA setup ->
   opt-in contacts -> approved templates -> broadcast -> 24h-window inbox
   -> flows -> click-to-WhatsApp growth -> quality rating); branding, name
   and all data are our own SIMULATED educational material. No Meta /
   WhatsApp logos or assets, no real messages are sent.
   Backend contract: GET /simulators/whatslab/scenario/,
   POST /simulators/whatslab/simulate/ {workspace},
   GET /simulators/whatslab/tasks/,
   POST /simulators/whatslab/tasks/grade/ {task_id, workspace, attempt_id}.
   API tried first; a local mirror engine + grading keep the lab fully
   usable before/without backend wiring (same pattern as MailLab). */

type View = 'dashboard' | 'contacts' | 'templates' | 'broadcast' | 'inbox'
  | 'flows' | 'grow' | 'quality' | 'tasks';
type Mode = 'guided' | 'independent';
type FlowKey = 'welcome' | 'cart' | 'order' | 'cod' | 'reengagement';

interface Template {
  id?: string;
  name: string; category: string; header_type: string; header_text: string;
  body: string; variables: number; variable_samples: string[];
  buttons: string[]; footer: string; status: string;
}
interface Flow { enabled: boolean; steps: string[]; exit_on_purchase?: boolean }
interface Workspace {
  mode: Mode;
  waba: { business_name: string; phone: string; display_name: string; category: string; verified: boolean; website?: string; about?: string };
  contacts: {
    total: number; opted_in: number; opt_in_source: string; bought_list: boolean;
    segment_name: string; segment_size: number; segment_relevance: number;
    tags: string[]; opt_out_honored: boolean;
    opt_in_age_days?: number;
    segments?: { id: string; name: string; size: number; relevance: number }[];
  };
  templates: Template[];
  broadcast: { template_name: string; segment_size: number; send_hour: number; frequency_per_week: number; personalized: boolean };
  inbox: {
    replied_inside_window: boolean; free_form_outside_window: boolean;
    quick_replies: string[]; catalog_sent: boolean;
    order_link_sent: boolean; labels_used: boolean;
    avg_response_minutes?: number; greeting_message?: string; away_message?: string;
  };
  flows: Record<FlowKey, Flow>;
  grow: { ctwa_budget: number; ctwa_headline: string; opt_in_form: boolean; qr_link: string };
  compliance: { frequency_cap: number; opt_out_honored: boolean };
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
interface ChatMsg { from: 'them' | 'me'; text: string; kind?: string }
interface Chat {
  id: string; name: string; preview: string; windowHours: number;
  label: string; assignee: string; messages: ChatMsg[];
}

const AOV = 1499;
/* Backend pricing (whatslab.py PRICING_INR); scenario response refreshes it. */
const COST: Record<string, number> = { marketing: 0.86, utility: 0.15, authentication: 0.15 };
const inr = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');
const num = (n: number) => Math.round(n).toLocaleString('en-IN');
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

/* Mirrors backend SEGMENT_CATALOG (whatslab.py) incl. ids. */
const SEGMENTS = [
  { id: 'all_opted_in', name: 'All opted-in contacts', size: 3200, relevance: 0.55, tags: ['all'], note: 'Everyone who opted in — broad' },
  { id: 'festive_buyers', name: 'Festive buyers', size: 850, relevance: 0.92, tags: ['festive', 'buyer'], note: 'Purchased in a festive sale' },
  { id: 'cart_abandoners', name: 'Cart abandoners (7d)', size: 420, relevance: 0.97, tags: ['cart'], note: 'Added to cart, did not buy' },
  { id: 'coimbatore_local', name: 'Coimbatore local', size: 1200, relevance: 0.85, tags: ['local'], note: 'City = Coimbatore' },
  { id: 'new_leads', name: 'New leads (click-to-WhatsApp)', size: 630, relevance: 0.78, tags: ['new-lead'], note: 'Came from a WhatsApp ad' },
  { id: 'vip_repeat', name: 'VIP repeat buyers', size: 300, relevance: 0.95, tags: ['vip'], note: '3+ orders' },
  { id: 'cold_old_list', name: 'Cold old list (180d, no reply)', size: 2000, relevance: 0.25, tags: ['inactive'], note: 'Old opt-ins, no recent engagement — block risk' },
];
const OPT_IN_SOURCES = ['', 'Checkout checkbox (unticked)', 'Website opt-in form', 'Click-to-WhatsApp ad', 'QR code in store', 'Instagram bio link', 'Bought / scraped list'];
const LIBRARY: Template[] = [
  { name: 'order_update', category: 'utility', header_type: 'text', header_text: 'Order update', body: 'Hi {{1}}, your order {{2}} has been shipped and will arrive by {{3}}. Track it anytime from the button below.', variables: 3, variable_samples: ['Priya', 'KV-1042', 'Friday'], buttons: ['cta:Track order'], footer: 'Kavya Clothing support', status: 'draft' },
  { name: 'festive_offer', category: 'marketing', header_type: 'image', header_text: '', body: 'Hi {{1}}! Festive kurtis from ₹999 are live for our Coimbatore shoppers. Use code {{2}} before Sunday.', variables: 2, variable_samples: ['Priya', 'FESTIVE10'], buttons: ['quick_reply:Shop now', 'quick_reply:See sizes', 'cta:View collection'], footer: 'Reply STOP to opt out', status: 'draft' },
  { name: 'login_otp', category: 'authentication', header_type: 'none', header_text: '', body: 'Your Kavya Clothing verification code is {{1}}. It expires in 10 minutes. Do not share it with anyone.', variables: 1, variable_samples: ['482913'], buttons: ['quick_reply:Copy code'], footer: '', status: 'draft' },
  { name: 'cart_reminder', category: 'marketing', header_type: 'image', header_text: '', body: 'Hi {{1}}, the {{2}} in your cart is still available. Complete your order today and shipping is on us.', variables: 2, variable_samples: ['Divya', 'cotton kurti'], buttons: ['cta:Complete order', 'quick_reply:Need help'], footer: 'Reply STOP to opt out', status: 'draft' },
  { name: 'cod_confirmation', category: 'utility', header_type: 'text', header_text: 'Confirm your order', body: 'Hi {{1}}, please confirm your cash-on-delivery order of {{2}}. Tap Confirm so we can dispatch it today.', variables: 2, variable_samples: ['Anitha', '₹1,499'], buttons: ['quick_reply:Confirm', 'quick_reply:Cancel order'], footer: 'Kavya Clothing support', status: 'draft' },
];
const FLOW_DEFS: { key: FlowKey; title: string; trigger: string; recommended: string[] }[] = [
  { key: 'welcome', title: 'Welcome flow', trigger: 'New opt-in / first message', recommended: ['trigger:new opt-in', 'template:welcome_offer', 'wait:1 day', 'condition:no purchase yet', 'template:style_guide'] },
  { key: 'cart', title: 'Abandoned cart flow', trigger: 'Cart abandoned 2 hours', recommended: ['trigger:cart abandoned', 'wait:2 hours', 'condition:not purchased', 'template:cart_reminder', 'wait:1 day', 'template:cart_help'] },
  { key: 'order', title: 'Order confirmation flow', trigger: 'Order placed', recommended: ['trigger:order placed', 'template:order_update', 'wait:2 days', 'condition:delivered', 'template:review_request'] },
  { key: 'cod', title: 'COD confirmation flow', trigger: 'Cash-on-delivery order', recommended: ['trigger:cod order', 'template:cod_confirmation', 'wait:6 hours', 'condition:no reply', 'template:cod_reminder'] },
  { key: 'reengagement', title: 'Re-engagement flow', trigger: 'Inactive 60 days', recommended: ['trigger:inactive 60d', 'condition:opted in', 'template:winback_offer', 'wait:7 days', 'condition:no reply -> stop'] },
];
const SEED_CHATS: Chat[] = [
  { id: 'priya', name: 'Priya S', preview: 'Is the maroon kurti available in M?', windowHours: 23.2, label: 'hot-lead', assignee: 'Unassigned', messages: [{ from: 'them', text: 'Hi! Saw your festive post. Is the maroon kurti available in M?' }] },
  { id: 'anitha', name: 'Anitha R', preview: 'When will my order arrive?', windowHours: 5.5, label: 'support', assignee: 'Unassigned', messages: [{ from: 'them', text: 'Hello, when will my order KV-1042 arrive?' }] },
  { id: 'divya', name: 'Divya M', preview: 'Left a kurti in cart 3 days ago', windowHours: -2, label: 'cart', assignee: 'Unassigned', messages: [{ from: 'them', text: 'I liked the cotton kurti but did not complete checkout.' }] },
  { id: 'meena', name: 'Meena K', preview: 'Please send the new dupatta designs', windowHours: 18, label: 'vip', assignee: 'Unassigned', messages: [{ from: 'them', text: 'Please send the new dupatta designs when they arrive.' }] },
  { id: 'kavitha', name: 'Kavitha N', preview: 'No reply for 2 days', windowHours: -26, label: 'inactive', assignee: 'Unassigned', messages: [{ from: 'them', text: 'Ok thanks, will check later.' }] },
];

export function emptyWorkspace(mode: Mode): Workspace {
  return {
    mode,
    waba: { business_name: '', phone: '', display_name: '', category: '', verified: false, website: '', about: '' },
    contacts: { total: 5000, opted_in: 0, opt_in_source: '', bought_list: false, segment_name: 'All opted-in contacts', segment_size: 3200, segment_relevance: 0.55, tags: [], opt_out_honored: false, opt_in_age_days: 0, segments: [] },
    templates: [],
    broadcast: { template_name: '', segment_size: 0, send_hour: 10, frequency_per_week: 1, personalized: false },
    inbox: { replied_inside_window: false, free_form_outside_window: false, quick_replies: [], catalog_sent: false, order_link_sent: false, labels_used: false, avg_response_minutes: 0, greeting_message: '', away_message: '' },
    flows: {
      welcome: { enabled: false, steps: [] }, cart: { enabled: false, steps: [] },
      order: { enabled: false, steps: [] }, cod: { enabled: false, steps: [] },
      reengagement: { enabled: false, steps: [] },
    },
    grow: { ctwa_budget: 0, ctwa_headline: '', opt_in_form: false, qr_link: '' },
    compliance: { frequency_cap: 0, opt_out_honored: false },
  };
}
function guidedFresh(): Workspace {
  const ws = emptyWorkspace('guided');
  ws.waba.business_name = 'Kavya Clothing'; // brief identity only
  ws.waba.display_name = 'Kavya Clothing';
  ws.contacts.segment_name = 'None yet'; ws.contacts.segment_size = 0;
  ws.contacts.segment_relevance = 0;
  return ws;
}
export function guidedWorkspace(): Workspace {
  const ws = emptyWorkspace('guided');
  ws.waba = { business_name: 'Kavya Clothing', phone: '+91 90000 00000', display_name: 'Kavya Clothing', category: 'Clothing store', verified: true, website: 'https://kavyaclothing.example.in', about: 'Cotton kurtis, stitched in Coimbatore.' };
  ws.contacts = { total: 5000, opted_in: 3200, opt_in_source: 'Checkout checkbox (unticked)', bought_list: false, segment_name: 'Festive buyers', segment_size: 850, segment_relevance: 0.92, tags: ['festive', 'buyer'], opt_out_honored: true, opt_in_age_days: 30, segments: SEGMENTS.slice(0, 4).map(x => ({ id: x.id, name: x.name, size: x.size, relevance: x.relevance })) };
  ws.templates = LIBRARY.slice(0, 3).map(t => ({ ...clone(t), status: 'approved' }));
  ws.broadcast = { template_name: 'festive_offer', segment_size: 850, send_hour: 19, frequency_per_week: 2, personalized: true };
  ws.inbox = { replied_inside_window: true, free_form_outside_window: false, quick_replies: ['Yes, size M is available', 'Free shipping this week', 'Store pickup in Coimbatore'], catalog_sent: true, order_link_sent: false, labels_used: true, avg_response_minutes: 25, greeting_message: '', away_message: '' };
  ws.flows.welcome = { enabled: true, steps: clone(FLOW_DEFS[0].recommended) };
  ws.flows.order = { enabled: true, steps: clone(FLOW_DEFS[2].recommended) };
  ws.grow = { ctwa_budget: 1000, ctwa_headline: 'Festive kurtis from ₹999 — chat to order', opt_in_form: true, qr_link: 'chat.example.in/kavya?src=store-qr' };
  ws.compliance = { frequency_cap: 3, opt_out_honored: true };
  return ws;
}
/* ---- schema alignment with backend (whatslab.py) ----
   This UI keeps its own workspace shape (phone, opted_in, grow,
   cart/order/cod flows, string buttons/steps). toBackendWorkspace maps
   it to the exact backend schema for simulate/grade calls;
   normalizeWorkspace converts backend starters/scenario workspaces
   back into UI shape. Backend also tolerates the raw UI shape as a
   safety net, but the mapper is the contract. */
const OPT_IN_SOURCE_TO_BACKEND: Record<string, string> = {
  'Checkout checkbox (unticked)': 'checkout',
  'Website opt-in form': 'website_form',
  'Click-to-WhatsApp ad': 'click_to_whatsapp',
  'QR code in store': 'store_qr',
  'Instagram bio link': 'instagram',
  'Bought / scraped list': 'bought_list',
};
const OPT_IN_SOURCE_FROM_BACKEND: Record<string, string> = {
  checkout: 'Checkout checkbox (unticked)', website_form: 'Website opt-in form',
  click_to_whatsapp: 'Click-to-WhatsApp ad', store_qr: 'QR code in store',
  in_store: 'QR code in store', instagram: 'Instagram bio link',
  lead_form: 'Website opt-in form', bought_list: 'Bought / scraped list',
};
const CATEGORY_TO_BACKEND: Record<string, string> = {
  'Beauty salon': 'Beauty & Salon', 'Electronics store': 'Electronics',
};
const FLOW_TO_BACKEND: Record<FlowKey, string> = {
  welcome: 'welcome', cart: 'cart_recovery', order: 'order_updates',
  cod: 'cod_confirmation', reengagement: 'reengagement',
};
const varCount = (body: string) =>
  new Set((String(body || '').match(/\{\{\d+\}\}/g) || [])).size;
const slugify = (text: string) =>
  String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
function backendPhone(phone: string): string {
  const raw = String(phone || '').replace(/[\s-]/g, '');
  const digits = raw.replace(/\D/g, '');
  if (raw.startsWith('+')) return '+' + digits;
  if (digits.length === 12 && digits.startsWith('91')) return '+' + digits;
  if (digits.length === 10) return '+91' + digits;
  return raw;
}
function selectedSegment(ws: Workspace) {
  const found = SEGMENTS.find(x => x.name === ws.contacts.segment_name);
  return {
    id: found?.id || slugify(ws.contacts.segment_name) || 'custom_segment',
    name: ws.contacts.segment_name || 'Custom segment',
    size: ws.contacts.segment_size, relevance: ws.contacts.segment_relevance,
  };
}
/* Segments sent to backend: preserved backend segments (starters carry
   them) with the UI-selected segment upserted; a chosen non-"all"
   segment also implies the all-opted-in segment exists. */
function derivedSegments(ws: Workspace) {
  const selected = selectedSegment(ws);
  const list = (ws.contacts.segments || []).map(x => ({ ...x }));
  const i = list.findIndex(x => x.id === selected.id || x.name === selected.name);
  if (i >= 0) list[i] = selected; else if (ws.contacts.tags.length) list.push(selected);
  if (selected.id !== 'all_opted_in' && ws.contacts.tags.length
      && !list.some(x => x.id === 'all_opted_in')) {
    const all = SEGMENTS[0];
    list.unshift({ id: all.id, name: all.name, size: all.size, relevance: all.relevance });
  }
  return list;
}
/* Opt-in freshness has no UI field: building 1,000+ opt-ins from a real
   source into a warm segment is the student's "refresh the list" action,
   so it supersedes a stale starter age (e.g. Task 9 rescue, 120d).
   A cold segment / unknown source keeps the stale age. */
function effectiveOptInAge(ws: Workspace): number {
  const preserved = ws.contacts.opt_in_age_days;
  const source = OPT_IN_SOURCE_TO_BACKEND[ws.contacts.opt_in_source]
    || ws.contacts.opt_in_source;
  const fresh = !!source && source !== 'bought_list'
    && ws.contacts.opted_in >= 1000 && ws.contacts.segment_relevance >= 0.7;
  if (fresh) return Math.min(preserved || 30, 30);
  return preserved ?? (ws.contacts.opted_in > 0 ? 30 : 0);
}
export function toBackendWorkspace(ws: Workspace): any {
  const segment = selectedSegment(ws);
  const broadcastTemplate = ws.templates.find(t => t.name === ws.broadcast.template_name);
  const avg = ws.inbox.avg_response_minutes || 0;
  const flows: Record<string, any> = {};
  (Object.keys(ws.flows) as FlowKey[]).forEach(k => {
    const f = ws.flows[k];
    flows[FLOW_TO_BACKEND[k]] = {
      enabled: !!f.enabled,
      steps: f.steps.map(step => {
        const [type, ...rest] = String(step).split(':');
        return rest.length
          ? { type: type.trim(), message: rest.join(':').trim() }
          : { type: 'step', message: String(step) };
      }),
      exit_on_purchase: !!(f.exit_on_purchase
        || f.steps.some(step => String(step).toLowerCase().startsWith('condition'))),
    };
  });
  return {
    mode: ws.mode,
    waba: {
      business_name: ws.waba.business_name,
      phone_number: backendPhone(ws.waba.phone),
      display_name: ws.waba.display_name,
      category: CATEGORY_TO_BACKEND[ws.waba.category] || ws.waba.category,
      verified: !!ws.waba.verified,
      website: ws.waba.website || '', about: ws.waba.about || '',
    },
    contacts: {
      total: ws.contacts.total,
      opt_in_count: ws.contacts.opted_in,
      opt_in_source: OPT_IN_SOURCE_TO_BACKEND[ws.contacts.opt_in_source]
        || ws.contacts.opt_in_source || '',
      opt_in_age_days: effectiveOptInAge(ws),
      bought_list: !!ws.contacts.bought_list,
      segments: derivedSegments(ws),
    },
    templates: ws.templates.map(t => ({
      id: t.id || `tpl-${t.name}`, name: t.name, category: t.category,
      language: 'en', header_type: t.header_type, header_text: t.header_text,
      body: t.body, variable_count: varCount(t.body),
      variable_samples: t.variable_samples,
      buttons: t.buttons.map(btn => {
        const [type, ...rest] = String(btn).split(':');
        const text = rest.length ? rest.join(':').trim() : String(btn);
        const kind = rest.length ? type.trim() : 'quick_reply';
        return { type: kind === 'cta' ? 'url' : kind === 'call' ? 'phone_number' : kind, text };
      }),
      footer: t.footer, status: t.status,
    })),
    broadcast: {
      template_id: broadcastTemplate
        ? (broadcastTemplate.id || `tpl-${broadcastTemplate.name}`)
        : (ws.broadcast.template_name ? `tpl-${ws.broadcast.template_name}` : ''),
      segment_id: segment.id,
      segment_size: ws.broadcast.segment_size,
      segment_relevance: ws.contacts.segment_relevance,
      audience_type: ws.contacts.segment_relevance < 0.5 ? 'cold' : 'warm',
      send_hour: ws.broadcast.send_hour,
      frequency_per_week: ws.broadcast.frequency_per_week,
    },
    inbox: {
      reply_within_24h: !!ws.inbox.replied_inside_window,
      /* UI boolean means "replied inside the window"; a stale starter
         average (e.g. 900) is superseded once the student replies. */
      avg_response_minutes: ws.inbox.replied_inside_window
        ? (avg > 0 && avg <= 60 ? avg : 30) : avg,
      free_form_outside_24h: !!ws.inbox.free_form_outside_window,
      quick_replies: ws.inbox.quick_replies,
      catalog_sent: !!ws.inbox.catalog_sent,
      greeting_message: ws.inbox.greeting_message || '',
      away_message: ws.inbox.away_message || '',
    },
    flows,
    click_to_whatsapp: {
      enabled: ws.grow.ctwa_budget > 0,
      ad_budget_inr: ws.grow.ctwa_budget,
      opt_in_form: !!ws.grow.opt_in_form,
      headline: ws.grow.ctwa_headline,
    },
    compliance: {
      opt_out_honored: !!ws.compliance.opt_out_honored,
      frequency_cap_per_week: ws.compliance.frequency_cap,
      opt_out_keyword: ws.compliance.opt_out_honored ? 'STOP' : '',
    },
  };
}

const buttonToUi = (b: any): string => {
  if (typeof b === 'string') return b;
  const type = b?.type === 'url' ? 'cta' : b?.type === 'phone_number' ? 'call'
    : (b?.type || 'quick_reply');
  return `${type}:${b?.text || ''}`;
};
const stepToUi = (step: any): string => typeof step === 'string' ? step
  : `${step?.type || 'step'}:${step?.message || step?.label || step?.template || ''}`;
const templateToUi = (t: any): Template => ({
  id: t?.id || undefined,
  name: String(t?.name || ''), category: String(t?.category || 'marketing'),
  header_type: String(t?.header_type || 'none'), header_text: String(t?.header_text || ''),
  body: String(t?.body || ''),
  variables: Number(t?.variables ?? t?.variable_count ?? varCount(t?.body || '')),
  variable_samples: Array.isArray(t?.variable_samples) ? t.variable_samples.map(String) : [],
  buttons: Array.isArray(t?.buttons) ? t.buttons.map(buttonToUi) : [],
  footer: String(t?.footer || ''), status: String(t?.status || 'draft'),
});
const isBackendWorkspace = (raw: any) => !!raw && typeof raw === 'object' && (
  raw.waba?.phone_number !== undefined || raw.contacts?.opt_in_count !== undefined
  || raw.broadcast?.template_id !== undefined || !!raw.flows?.cart_recovery
  || !!raw.click_to_whatsapp || raw.compliance?.frequency_cap_per_week !== undefined
  || raw.inbox?.reply_within_24h !== undefined);

/* Tolerant merge: server starter/workspace may omit fields or add extras.
   Backend-shaped starters are converted field by field; UI-shaped saved
   drafts are merged over defaults. */
export function normalizeWorkspace(raw: any, mode: Mode = 'guided'): Workspace {
  const base = emptyWorkspace((raw?.mode as Mode) || mode);
  if (!raw || typeof raw !== 'object') return base;
  if (isBackendWorkspace(raw)) {
    const ws = base;
    const segments = (Array.isArray(raw.contacts?.segments)
      ? raw.contacts.segments : []).map((x: any) => ({
        id: String(x?.id || slugify(x?.name || '')), name: String(x?.name || ''),
        size: Number(x?.size || 0), relevance: Number(x?.relevance || 0),
      }));
    const segment = segments.find((x: any) => x.id === raw.broadcast?.segment_id)
      || segments[0] || SEGMENTS[0];
    const catalogSegment = SEGMENTS.find(x => x.id === segment.id || x.name === segment.name);
    ws.templates = (Array.isArray(raw.templates) ? raw.templates : []).map(templateToUi);
    const broadcastTemplate = ws.templates.find(t =>
      t.id === raw.broadcast?.template_id || t.name === raw.broadcast?.template_id);
    ws.waba = {
      business_name: raw.waba?.business_name || '', phone: raw.waba?.phone_number || '',
      display_name: raw.waba?.display_name || '', category: raw.waba?.category || '',
      verified: !!raw.waba?.verified,
      website: raw.waba?.website || '', about: raw.waba?.about || '',
    };
    ws.contacts = {
      total: Number(raw.contacts?.total || 0),
      opted_in: Number(raw.contacts?.opt_in_count ?? raw.contacts?.opted_in ?? 0),
      opt_in_source: OPT_IN_SOURCE_FROM_BACKEND[raw.contacts?.opt_in_source]
        ?? (raw.contacts?.opt_in_source || ''),
      bought_list: !!raw.contacts?.bought_list,
      segment_name: segment.name, segment_size: segment.size,
      segment_relevance: segment.relevance,
      tags: catalogSegment ? [...catalogSegment.tags]
        : (segment.id && segment.id !== 'all_opted_in' ? [segment.id] : []),
      opt_out_honored: !!raw.compliance?.opt_out_honored,
      opt_in_age_days: Number(raw.contacts?.opt_in_age_days || 0),
      segments,
    };
    ws.broadcast = {
      template_name: broadcastTemplate?.name || '',
      segment_size: Number(raw.broadcast?.segment_size || segment.size || 0),
      send_hour: Number(raw.broadcast?.send_hour ?? 10),
      frequency_per_week: Number(raw.broadcast?.frequency_per_week ?? 1),
      personalized: !!broadcastTemplate && varCount(broadcastTemplate.body) > 0,
    };
    ws.inbox = {
      replied_inside_window: !!raw.inbox?.reply_within_24h,
      free_form_outside_window: !!raw.inbox?.free_form_outside_24h,
      quick_replies: Array.isArray(raw.inbox?.quick_replies)
        ? raw.inbox.quick_replies.map(String) : [],
      catalog_sent: !!raw.inbox?.catalog_sent,
      order_link_sent: false, labels_used: false,
      avg_response_minutes: Number(raw.inbox?.avg_response_minutes || 0),
      greeting_message: raw.inbox?.greeting_message || '',
      away_message: raw.inbox?.away_message || '',
    };
    (Object.keys(ws.flows) as FlowKey[]).forEach(k => {
      const f = raw.flows?.[FLOW_TO_BACKEND[k]] || raw.flows?.[k];
      ws.flows[k] = {
        enabled: !!f?.enabled,
        steps: Array.isArray(f?.steps) ? f.steps.map(stepToUi) : [],
        exit_on_purchase: !!f?.exit_on_purchase,
      };
    });
    ws.grow = {
      ctwa_budget: Number(raw.click_to_whatsapp?.ad_budget_inr
        ?? raw.grow?.ctwa_budget ?? 0),
      ctwa_headline: raw.click_to_whatsapp?.headline || raw.grow?.ctwa_headline || '',
      opt_in_form: !!(raw.click_to_whatsapp?.opt_in_form ?? raw.grow?.opt_in_form),
      qr_link: raw.grow?.qr_link || '',
    };
    ws.compliance = {
      frequency_cap: Number(raw.compliance?.frequency_cap_per_week
        ?? raw.compliance?.frequency_cap ?? 0),
      opt_out_honored: !!raw.compliance?.opt_out_honored,
    };
    return ws;
  }
  const merge = (dst: any, src: any) => {
    if (!src || typeof src !== 'object') return dst;
    Object.keys(dst).forEach(k => {
      if (src[k] === undefined) return;
      if (dst[k] && typeof dst[k] === 'object' && !Array.isArray(dst[k])) merge(dst[k], src[k]);
      else dst[k] = src[k];
    });
    return dst;
  };
  const ws = merge(base, raw) as Workspace;
  ws.templates = (Array.isArray(raw.templates) ? raw.templates : []).map(templateToUi);
  (Object.keys(ws.flows) as FlowKey[]).forEach(k => {
    const f = raw.flows?.[k];
    ws.flows[k] = {
      enabled: !!f?.enabled,
      steps: Array.isArray(f?.steps) ? f.steps.map(stepToUi) : [],
      exit_on_purchase: !!f?.exit_on_purchase,
    };
  });
  if (!Array.isArray(ws.inbox.quick_replies)) ws.inbox.quick_replies = [];
  if (!Array.isArray(ws.contacts.tags)) ws.contacts.tags = [];
  if (!Array.isArray(ws.contacts.segments)) ws.contacts.segments = [];
  return ws;
}

/* ---- local mirror engine ---- */
const bodyVars = (body: string) => [...new Set((body.match(/\{\{(\d+)\}\}/g) || []).map(m => Number(m.slice(2, -2))))].sort((a, b) => a - b);
const hasOptOut = (t: Template) => /stop|opt.?out|unsubscribe/i.test(t.footer + ' ' + t.buttons.join(' '));
function validateTemplate(t: Template): { approved: boolean; reasons: string[] } {
  const reasons: string[] = [];
  if (!/^[a-z][a-z0-9_]*$/.test(t.name)) reasons.push('Name must be lowercase snake_case (e.g. festive_offer)');
  if (!t.body.trim()) reasons.push('Body is empty');
  if (t.body.length > 1024) reasons.push(`Body is ${t.body.length} chars — limit is 1,024`);
  const vars = bodyVars(t.body);
  vars.forEach((v, i) => { if (v !== i + 1) reasons.push(`Variables must run {{1}}, {{2}}… in order (found {{${v}}})`); });
  if (vars.length && t.variable_samples.filter(s => s.trim()).length < vars.length)
    reasons.push(`Add a sample value for every variable (${vars.length} needed) — reviewers reject templates without samples`);
  if (t.buttons.length > 3) reasons.push('Maximum 3 buttons per template');
  if (/(free money|guaranteed income|lottery|you won|100% free|earn ₹?\d+ daily)/i.test(t.body))
    reasons.push('Deceptive / get-rich claim — template rejected by policy review');
  if (t.category === 'utility' && /(sale|discount|% off|offer ends|shop now|buy now)/i.test(t.body))
    reasons.push('Promotional content in a UTILITY template — reclassify as marketing (utility is for order/account updates)');
  if (t.category === 'authentication' && !vars.length)
    reasons.push('Authentication template must contain the code variable {{1}}');
  if (t.category === 'marketing' && !hasOptOut(t))
    reasons.push('Marketing template needs an opt-out path — add footer "Reply STOP to opt out"');
  return { approved: reasons.length === 0, reasons };
}
const isApproved = (t: Template) => t.status === 'approved' && validateTemplate(t).approved;
function qualityOf(ws: Workspace) {
  let score = 100; const reasons: string[] = [];
  if (ws.contacts.bought_list) { score -= 50; reasons.push('Bought/scraped list: blocks + spam reports crush quality'); }
  if (!ws.contacts.opt_out_honored || !ws.compliance.opt_out_honored) { score -= 20; reasons.push('Opt-outs not honored — people block instead of unsubscribing'); }
  if (ws.inbox.free_form_outside_window) { score -= 15; reasons.push('Free-form message outside the 24h window (API rejects it; policy risk)'); }
  if (ws.broadcast.frequency_per_week >= 7) { score -= 20; reasons.push('Daily broadcasts — fatigue, blocks, quality drop'); }
  else if (ws.broadcast.frequency_per_week >= 4) { score -= 10; reasons.push('Broadcasting 4+/week is heavy for marketing'); }
  if (ws.contacts.segment_relevance < 0.5) { score -= 12; reasons.push('Low-relevance segment (blast-all / inactive)'); }
  else if (ws.contacts.segment_relevance < 0.75) { score -= 5; reasons.push('Segment relevance is only moderate'); }
  if (!ws.waba.verified) { score -= 5; reasons.push('Business not verified'); }
  if (ws.contacts.total > 0 && ws.contacts.opted_in / ws.contacts.total < 0.5) { score -= 10; reasons.push('Less than half the list has real opt-in'); }
  if (ws.templates.some(t => t.category === 'marketing' && t.status !== 'draft' && !hasOptOut(t))) { score -= 8; reasons.push('Marketing template without opt-out path'); }
  score = clamp(score, 0, 100);
  const rating = score >= 75 ? 'green' : score >= 50 ? 'yellow' : 'red';
  /* Backend _messaging_tier: quality gates the daily cap. */
  const limit = rating === 'red' ? 250
    : rating === 'yellow' ? (ws.waba.verified ? 1000 : 250)
    : ws.contacts.opted_in >= 50000 && ws.waba.verified ? 100000
    : ws.contacts.opted_in >= 2000 && ws.waba.verified && ws.broadcast.frequency_per_week <= 3 ? 10000
    : ws.waba.verified || ws.contacts.opted_in >= 500 ? 1000 : 250;
  const tier = limit >= 100000 ? 'Tier 3' : limit >= 10000 ? 'Tier 2' : limit >= 1000 ? 'Tier 1' : 'Starter';
  return { score, rating, limit, tier, reasons };
}
function simulateBroadcast(ws: Workspace) {
  const t = ws.templates.find(x => x.name === ws.broadcast.template_name);
  const q = qualityOf(ws);
  const costPer = t ? (COST[t.category] ?? 0.86) : 0.86;
  const requested = Math.max(0, ws.broadcast.segment_size || 0);
  const cappedByOptIn = ws.contacts.bought_list ? requested : Math.min(requested, ws.contacts.opted_in || requested);
  const sent = t && isApproved(t) ? Math.min(cappedByOptIn, q.limit) : 0;
  const rel = ws.contacts.segment_relevance;
  const goodHour = (ws.broadcast.send_hour >= 9 && ws.broadcast.send_hour <= 11) || (ws.broadcast.send_hour >= 19 && ws.broadcast.send_hour <= 21);
  let deliveredRate = 0.97 - (ws.contacts.bought_list ? 0.35 : 0) - (rel < 0.5 ? 0.06 : 0);
  const delivered = Math.round(sent * clamp(deliveredRate, 0.3, 0.99));
  let readRate = 0.45 + 0.4 * rel + (ws.broadcast.personalized ? 0.05 : 0) + (goodHour ? 0.04 : ws.broadcast.send_hour < 6 ? -0.12 : 0)
    - (ws.broadcast.frequency_per_week >= 7 ? 0.18 : ws.broadcast.frequency_per_week >= 4 ? 0.08 : 0);
  const read = Math.round(delivered * clamp(readRate, 0.08, 0.9));
  const replied = Math.round(read * (t?.category === 'utility' ? 0.05 : 0.12 + 0.08 * rel));
  const orders = Math.round(replied * (t?.category === 'marketing' ? 0.2 : 0.06));
  const blocks = Math.round(delivered * (ws.contacts.bought_list ? 0.09 : rel < 0.5 ? 0.02 : 0.004) * (ws.broadcast.frequency_per_week >= 7 ? 2.2 : 1));
  const cost = delivered * costPer;
  return {
    template: t, costPer, requested, sent, delivered, read, replied, orders,
    revenue: orders * AOV, cost, blocks, goodHour,
    readPct: delivered ? read / delivered * 100 : 0,
    blockedByTier: requested > q.limit, blockedByOptIn: !ws.contacts.bought_list && requested > ws.contacts.opted_in,
    notApproved: !!t && !isApproved(t), noTemplate: !t,
  };
}
const FLOW_BASE: Record<FlowKey, { entrants: number; orderRate: number }> = {
  welcome: { entrants: 630, orderRate: 0.05 }, cart: { entrants: 420, orderRate: 0.14 },
  order: { entrants: 380, orderRate: 0.03 }, cod: { entrants: 260, orderRate: 0.08 },
  reengagement: { entrants: 1400, orderRate: 0.02 },
};
function flowCompleteness(f: Flow) {
  const has = (p: string) => f.steps.some(s => s.toLowerCase().startsWith(p));
  return { trigger: has('trigger'), wait: has('wait'), template: has('template'), condition: has('condition'),
    score: [has('trigger'), has('wait'), has('template'), has('condition')].filter(Boolean).length };
}
function simulateFlow(key: FlowKey, ws: Workspace) {
  const f = ws.flows[key]; const base = FLOW_BASE[key]; const c = flowCompleteness(f);
  if (!f.enabled) return { key, entrants: 0, messages: 0, orders: 0, revenue: 0, completeness: c };
  const factor = 0.35 + 0.16 * c.score;
  const orders = Math.round(base.entrants * base.orderRate * factor);
  const messages = Math.round(base.entrants * Math.max(1, f.steps.filter(s => s.startsWith('template')).length));
  return { key, entrants: base.entrants, messages, orders, revenue: orders * AOV, completeness: c };
}
function criticalFailures(ws: Workspace) {
  const crit: { key: string; label: string; fix: string }[] = [];
  if (ws.contacts.bought_list)
    crit.push({ key: 'bought_list', label: 'Bought / scraped contact list', fix: 'WhatsApp needs explicit opt-in. Bought lists = blocks, red quality rating, possible ban.' });
  if ((ws.broadcast.template_name || ws.templates.length) && (!ws.contacts.opt_out_honored || !ws.compliance.opt_out_honored))
    crit.push({ key: 'opt_out_ignored', label: 'Opt-outs not honored', fix: 'Honor STOP immediately and suppress those numbers forever.' });
  if (ws.inbox.free_form_outside_window)
    crit.push({ key: 'free_form_outside', label: 'Free-form message outside 24h window', fix: 'Outside 24h only an approved template can restart the conversation.' });
  if (ws.broadcast.frequency_per_week >= 7)
    crit.push({ key: 'daily_broadcast', label: 'Daily marketing broadcasts', fix: 'Fatigue kills quality rating — cap at 2–3/week for a relevant segment.' });
  if (ws.broadcast.segment_size > 0 && ws.contacts.opted_in === 0 && !ws.contacts.bought_list)
    crit.push({ key: 'no_opt_in', label: 'Broadcast planned with zero opted-in contacts', fix: 'Collect WhatsApp-specific opt-in first (form, checkout, QR, click-to-WhatsApp).' });
  return crit;
}
/* Local rubric mirrors backend rubric(): setup 15, audience 20,
   template 20, campaign 20, inbox/automation 15, compliance 10. */
function templateQuality(t: Template) {
  if (!t.body.trim()) return 0;
  let score = 35;
  const vars = bodyVars(t.body).length;
  score += vars >= 1 && vars <= 3 ? 18 : vars > 3 ? 6 : 0;
  if (t.body.length >= 40 && t.body.length <= 320) score += 14;
  else if (t.body.length > 600) score -= 10;
  score += t.buttons.length === 1 ? 14 : t.buttons.length >= 2 && t.buttons.length <= 3 ? 10 : 0;
  score += t.header_type === 'image' || t.header_type === 'video' ? 8
    : t.header_type === 'text' ? 5 : 0;
  if (t.footer.trim()) score += 5;
  if (t.body.includes('?')) score += 4;
  if (/free money|guaranteed|lottery|winner|cash prize|act now|earn money|100% free/i.test(t.body)) score -= 15;
  if (t.body.includes('!!!')) score -= 10;
  return clamp(score, 0, 100);
}
function rubric(ws: Workspace, sim: ReturnType<typeof simulateCore>) {
  const usable = (cat: string) => ws.templates.some(t => t.category === cat && isApproved(t));
  const setup = (ws.waba.business_name.trim() ? 3 : 0)
    + (backendPhone(ws.waba.phone).replace(/\D/g, '').length >= 10
      && backendPhone(ws.waba.phone).startsWith('+') ? 3 : 0)
    + (ws.waba.display_name.trim() ? 3 : 0)
    + (ws.waba.category ? 3 : 0) + (ws.waba.verified ? 2 : 0)
    + ((ws.waba.website || ws.waba.about) ? 1 : 0);
  const age = effectiveOptInAge(ws);
  let audience = (ws.contacts.opted_in >= 1000 ? 6 : ws.contacts.opted_in >= 250 ? 3 : 0)
    + (ws.contacts.opt_in_source && !/bought/i.test(ws.contacts.opt_in_source) ? 4 : 0)
    + (ws.contacts.total > 0 && ws.contacts.opted_in / ws.contacts.total >= 0.4 ? 3 : 0)
    + (derivedSegments(ws).length >= 2 ? 4 : derivedSegments(ws).length ? 2 : 0)
    + (age > 0 && age <= 90 ? 3 : 0);
  if (ws.contacts.bought_list) audience = 0;
  const template = (usable('marketing') ? 6 : 0)
    + (usable('utility') || usable('authentication') ? 5 : 0)
    + (ws.templates.length
      ? Math.round(5 * Math.max(...ws.templates.map(templateQuality)) / 100) : 0)
    + (ws.templates.some(t => bodyVars(t.body).length) ? 2 : 0)
    + (ws.templates.some(t => t.buttons.length) ? 2 : 0);
  const b = sim.broadcast;
  const replyPct = b.delivered ? b.replied / b.delivered * 100 : 0;
  const campaign = (b.readPct >= 60 ? 6 : b.readPct >= 40 ? 3 : 0)
    + (replyPct >= 8 ? 5 : replyPct >= 4 ? 2 : 0)
    + (ws.contacts.segment_relevance >= 0.7 ? 4
      : ws.contacts.segment_relevance >= 0.5 ? 2 : 0)
    + (ws.broadcast.frequency_per_week <= 3 ? 3 : 0)
    + (b.goodHour ? 2 : 0);
  const inboxAutomation = (ws.inbox.replied_inside_window ? 4 : 0)
    + (ws.inbox.quick_replies.length >= 3 ? 3 : ws.inbox.quick_replies.length ? 1 : 0)
    + (ws.inbox.catalog_sent ? 2 : 0)
    + Math.min(4, (Object.keys(ws.flows) as FlowKey[])
      .filter(k => ws.flows[k].enabled).length * 2)
    + ((ws.inbox.greeting_message && ws.inbox.away_message) ? 2 : 0);
  const compliance = (ws.compliance.opt_out_honored ? 3 : 0)
    + (ws.compliance.frequency_cap >= 1 && ws.compliance.frequency_cap <= 3 ? 3 : 0)
    + (!ws.contacts.bought_list ? 2 : 0)
    + (!ws.inbox.free_form_outside_window ? 2 : 0);
  const parts: Record<string, number> = {
    'Setup': Math.min(15, setup),
    'Audience': Math.min(20, audience),
    'Template': Math.min(20, template),
    'Campaign': Math.min(20, campaign),
    'Inbox + automation': Math.min(15, inboxAutomation),
    'Compliance': Math.min(10, compliance),
  };
  const max: Record<string, number> = {
    'Setup': 15, 'Audience': 20, 'Template': 20, 'Campaign': 20,
    'Inbox + automation': 15, 'Compliance': 10,
  };
  return { parts, max, total: Object.values(parts).reduce((a, x) => a + x, 0) };
}
function simulateCore(ws: Workspace) {
  const quality = qualityOf(ws);
  const broadcast = simulateBroadcast(ws);
  const flows = (Object.keys(ws.flows) as FlowKey[]).map(k => simulateFlow(k, ws));
  const clicks = Math.round(ws.grow.ctwa_budget / 18);
  const conversations = Math.round(clicks * 0.35);
  const leads = Math.round(conversations * 0.45) + (ws.grow.opt_in_form && ws.grow.qr_link ? 120 : ws.grow.opt_in_form ? 40 : 0);
  const growOrders = Math.round(leads * 0.08);
  const grow = { clicks, conversations, leads, orders: growOrders, revenue: growOrders * AOV, costPerLead: leads ? ws.grow.ctwa_budget / Math.max(1, Math.round(conversations * 0.45)) : 0 };
  const crit = criticalFailures(ws);
  return { quality, broadcast, flows, grow, crit,
    totalOrders: broadcast.orders + flows.reduce((s, f) => s + f.orders, 0) + grow.orders,
    totalRevenue: broadcast.revenue + flows.reduce((s, f) => s + f.revenue, 0) + grow.revenue };
}
function simulate(ws: Workspace) {
  const core = simulateCore(ws);
  const rub = rubric(ws, core);
  const feedback: string[] = [...core.quality.reasons];
  if (core.broadcast.noTemplate) feedback.push('Pick an approved template before broadcasting — free-form broadcasts are not allowed.');
  if (core.broadcast.notApproved) feedback.push(`Template "${core.broadcast.template?.name}" is not approved yet — submit it in Templates.`);
  if (core.broadcast.blockedByTier) feedback.push(`Segment exceeds your ${core.quality.tier} messaging limit (${num(core.quality.limit)}/day) — quality + volume raise the tier.`);
  if (core.broadcast.blockedByOptIn) feedback.push('Segment is larger than your opted-in contacts — only opted-in numbers can receive marketing.');
  if (core.broadcast.cost > 0) feedback.push(`Broadcast cost ${inr(core.broadcast.cost)} at ${core.broadcast.costPer === 0.86 ? '₹0.86 marketing' : '₹0.15 utility/auth'} per delivered message. Replies inside the 24h window are free.`);
  if (!ws.flows.cart.enabled) feedback.push('Cart flow is off — 420 shoppers left kurtis in carts; that is your highest-intent audience.');
  return { ...core, rub, feedback, mastery: rub.total >= 70 && core.crit.length === 0 };
}
type Sim = ReturnType<typeof simulate>;

/* ---- local task fallback (backend XP 50/60/70/80/90/90/100/90/90/150 = 870) ---- */
const C = (key: string, label: string, target: string, section: string, hint: string, weight: number, critical = false): Criterion =>
  ({ key, label, target, section, hint, weight, critical });
function starterFor(id: number): Workspace {
  const ws = guidedWorkspace();
  if (id === 1) { ws.waba = { business_name: '', phone: '98765', display_name: '', category: '', verified: false, website: '', about: '' }; return ws; }
  if (id === 2) { ws.contacts = { ...ws.contacts, opted_in: 200, opt_in_age_days: 180, segments: [{ id: 'all_opted_in', name: 'All opted-in contacts', size: 3200, relevance: 0.55 }], opt_in_source: '', segment_name: 'All opted-in contacts', segment_size: 3200, segment_relevance: 0.55, tags: [], opt_out_honored: false }; ws.compliance.opt_out_honored = false; return ws; }
  if (id === 3) { ws.templates = ws.templates.filter(t => t.category !== 'utility'); return ws; }
  if (id === 4) { ws.templates = ws.templates.filter(t => t.category !== 'marketing'); ws.broadcast.template_name = ''; return ws; }
  if (id === 5) { ws.broadcast = { template_name: '', segment_size: 3200, send_hour: 3, frequency_per_week: 7, personalized: false }; return ws; }
  if (id === 6) { ws.inbox = { replied_inside_window: false, free_form_outside_window: true, quick_replies: ['Hi'], catalog_sent: false, order_link_sent: false, labels_used: false, avg_response_minutes: 900, greeting_message: '', away_message: '' }; return ws; }
  if (id === 7) { ws.flows.cart = { enabled: false, steps: [] }; return ws; }
  if (id === 8) { ws.grow = { ctwa_budget: 1000, ctwa_headline: '', opt_in_form: false, qr_link: '' }; return ws; }
  if (id === 9) {
    ws.contacts = { ...ws.contacts, bought_list: true, opt_in_source: 'Bought / scraped list', segment_name: 'Cold old list (180d, no reply)', segment_size: 2000, segment_relevance: 0.25, opt_out_honored: false };
    ws.compliance.opt_out_honored = false;
    ws.broadcast = { ...ws.broadcast, segment_size: 2000, frequency_per_week: 7 };
    ws.inbox.free_form_outside_window = true;
    ws.waba.verified = false;
    return ws;
  }
  if (id === 10) return emptyWorkspace('independent');
  return ws;
}
const LOCAL_TASKS: TaskDef[] = [
  { id: 1, xp: 50, title: 'Set up the WhatsApp Business account (WABA)', client: 'Kavya (brand owner)', section: 'dashboard', starter: starterFor(1),
    brief: 'Register the business number properly: business name, phone, display name customers see, category, and verification. An unverified account gets low limits.',
    criteria: [C('waba_name', 'Business name set', 'Set', 'dashboard', 'Legal/brand name, e.g. Kavya Clothing.', 20),
      C('waba_phone', 'Business phone number set', 'Set', 'dashboard', 'A dedicated number, not a personal SIM.', 20),
      C('display_name', 'Display name set', 'Set', 'dashboard', 'What customers see in chat.', 20),
      C('category', 'Business category set', 'Set', 'dashboard', 'Clothing store.', 15),
      C('verified', 'Business verified', 'Verified', 'dashboard', 'Verification unlocks higher messaging tiers.', 25, true)] },
  { id: 2, xp: 60, title: 'Build an opt-in contact list', client: 'Kavya (brand owner)', section: 'contacts', starter: starterFor(2),
    brief: '5,000 contacts exist but opt-in is unclear. Set a real opt-in source, grow opted-in count, pick a relevant segment, honor opt-outs. Bought lists are banned.',
    criteria: [C('opt_in_source', 'Real opt-in source recorded', 'Not bought', 'contacts', 'Checkout checkbox / form / QR / click-to-WhatsApp.', 25, true),
      C('opted_in_count', 'At least 1,000 opted-in contacts', '≥1,000', 'contacts', 'Quality of consent beats list size.', 20),
      C('segment_relevance', 'Segment relevance ≥75%', '≥75%', 'contacts', 'Festive buyers / cart / VIP, not blast-all.', 25),
      C('segment_size', 'Segment size sane (100–3,000)', '100–3,000', 'contacts', 'Marketing at ₹0.86/msg needs focus.', 15),
      C('opt_out', 'Opt-outs honored', 'Honored', 'contacts', 'STOP = suppress immediately.', 15, true)] },
  { id: 3, xp: 70, title: 'Utility template: order updates', client: 'Kavya (brand owner)', section: 'templates', starter: starterFor(3),
    brief: 'Create a UTILITY template (₹0.15) for order/shipping updates with variables + samples and a button, then get it approved. No offers inside utility — reviewers reclassify it.',
    criteria: [C('utility_approved', 'Utility template approved', 'Approved', 'templates', 'Use the library or write your own, then submit.', 40, true),
      C('variables_samples', 'Variables with sample values', '{{1}} + samples', 'templates', 'Reviewers need samples for every variable.', 25),
      C('template_button', 'Button on a template', '≥1 button', 'templates', 'Track order CTA or quick reply.', 20),
      C('template_footer', 'Footer present', 'Set', 'templates', 'Support line builds trust.', 15)] },
  { id: 4, xp: 80, title: 'Marketing template that passes review', client: 'Kavya (brand owner)', section: 'templates', starter: starterFor(4),
    brief: 'Create a MARKETING template (₹0.86) for the festive offer: personalization variable, samples, buttons, and an opt-out footer. Deceptive claims get rejected.',
    criteria: [C('marketing_approved', 'Marketing template approved', 'Approved', 'templates', 'snake_case name, honest copy.', 40, true),
      C('variables_samples', 'Variables with sample values', '{{1}} + samples', 'templates', '{{1}} = first name for personalization.', 20),
      C('template_button', 'Buttons on the template', '≥1 button', 'templates', 'Quick reply / CTA / call.', 20),
      C('opt_out_footer', 'Opt-out path in marketing template', 'STOP footer', 'templates', '"Reply STOP to opt out".', 20, true)] },
  { id: 5, xp: 90, title: 'First broadcast, costed properly', client: 'Kavya (brand owner)', section: 'broadcast', starter: starterFor(5),
    brief: 'Send the festive broadcast to a relevant segment at a sane hour, personalized, max 3/week. Know the cost: ₹0.86 per delivered marketing message.',
    criteria: [C('broadcast_template', 'Approved template selected', 'Approved', 'broadcast', 'Only approved templates can broadcast.', 25, true),
      C('broadcast_segment', 'Segment within opted-in + tier limit', '100–3,000', 'broadcast', 'Match Contacts segment size.', 20),
      C('send_hour', 'Send hour 9–11 or 19–21', 'Good hour', 'broadcast', 'Never 3 AM marketing.', 15),
      C('frequency', 'Frequency ≤3/week', '≤3/week', 'broadcast', 'Daily = blocks + red quality.', 20, true),
      C('personalized', 'Personalized with {{1}} name', 'ON', 'broadcast', 'Names lift read + reply rates.', 10),
      C('broadcast_orders', 'Simulated orders > 0', '>0 orders', 'broadcast', 'Check the funnel.', 10)] },
  { id: 6, xp: 90, title: 'Inbox: master the 24-hour window', client: 'Kavya (brand owner)', section: 'inbox', starter: starterFor(6),
    brief: 'Reply free-form inside the 24h customer window (free), use quick replies, send a catalog product. Outside 24h, only an approved template may restart chat.',
    criteria: [C('replied_inside', 'Replied inside 24h window', 'Replied', 'inbox', 'Open Priya/Anitha and reply.', 30),
      C('no_free_outside', 'No free-form outside window', 'Clean', 'inbox', 'Expired chats need a template.', 25, true),
      C('quick_replies', 'At least 3 quick replies saved', '≥3', 'inbox', 'Size / shipping / pickup answers.', 20),
      C('catalog_sent', 'Catalog product sent in chat', 'Sent', 'inbox', 'Product card inside the window.', 25)] },
  { id: 7, xp: 100, title: 'Abandoned cart flow', client: 'Kavya (brand owner)', section: 'flows', starter: starterFor(7),
    brief: '420 shoppers abandoned carts. Build trigger → wait → condition (not purchased) → template. Flows recover revenue while you sleep.',
    criteria: [C('cart_enabled', 'Cart flow enabled', 'ON', 'flows', 'Toggle it on in Flows.', 25),
      C('cart_steps', 'Trigger + wait + template steps', '3 step types', 'flows', 'Load recommended steps or build.', 30),
      C('cart_condition', 'Condition: not purchased', 'Condition step', 'flows', "Don't nag people who already bought.", 25, true),
      C('cart_revenue', 'Cart flow revenue > ₹0', '>₹0', 'flows', 'Check simulated flow revenue.', 20)] },
  { id: 8, xp: 90, title: 'Click-to-WhatsApp growth', client: 'Kavya (brand owner)', section: 'grow', starter: starterFor(8),
    brief: 'Link AdLab to WhatsLab: a click-to-WhatsApp ad budget + headline, an opt-in form, and a QR/opt-in link for the store. New chats = new opt-ins.',
    criteria: [C('ctwa_budget', 'Click-to-WhatsApp budget ≥₹3,000', '≥₹3,000', 'grow', 'Ad created in AdLab (Module 06), chats land here. ₹3,500+ gives 50+ simulated leads.', 30),
      C('ctwa_headline', 'Ad headline written', 'Written', 'grow', 'Benefit + price + chat CTA.', 20),
      C('opt_in_form', 'Opt-in form ON', 'ON', 'grow', 'Consent before marketing.', 25, true),
      C('qr_link', 'QR / opt-in link created', 'Link set', 'grow', 'Store QR + bio link.', 25)] },
  { id: 9, xp: 90, title: 'Quality rating rescue', client: 'Kavya (brand owner)', section: 'quality', starter: starterFor(9),
    brief: 'Quality rating is RED: bought list, ignored opt-outs, daily blasts to inactive contacts, free-form outside the window. Fix everything and get back to GREEN.',
    criteria: [C('quality_green', 'Quality rating back to GREEN', 'Green ≥75', 'quality', 'Fix each red flag on the Quality tab.', 35, true),
      C('no_bought', 'Bought list removed', 'Removed', 'contacts', 'Opted-in contacts only.', 20, true),
      C('opt_out', 'Opt-outs honored', 'Honored', 'contacts', 'STOP = suppress.', 15, true),
      C('frequency', 'Frequency ≤3/week', '≤3/week', 'broadcast', 'Stop daily blasting.', 15),
      C('no_free_outside', 'No free-form outside window', 'Clean', 'inbox', 'Template-only outside 24h.', 15)] },
  { id: 10, xp: 150, title: 'Festive WhatsApp capstone', client: 'Kavya (brand owner)', section: 'dashboard', starter: starterFor(10),
    brief: 'Independent, from scratch: verified WABA, opt-in segment, utility + marketing templates approved, costed broadcast, inbox handled, cart flow, click-to-WhatsApp. Rubric ≥85, zero criticals, GREEN quality.',
    criteria: [C('rubric_85', 'Rubric ≥85/100', '≥85', 'dashboard', 'Every area strong.', 35, true),
      C('no_critical', 'Zero critical failures', '0 critical', 'quality', 'Opt-in, opt-out, window, frequency.', 20, true),
      C('quality_green', 'Quality rating GREEN', 'Green', 'quality', 'Protect the number.', 15),
      C('templates_pair', 'Utility + marketing templates approved', 'Both', 'templates', 'Updates + offers, correctly classified.', 15),
      C('revenue', 'Total simulated revenue ≥₹40,000', '≥₹40,000', 'dashboard', 'Broadcast + flows + growth.', 15)] },
];

function localCheck(key: string, ws: Workspace, sim: Sim): { met: boolean; achieved: string } {
  const b = sim.broadcast; const cart = ws.flows.cart; const cc = flowCompleteness(cart);
  const approved = (cat: string) => ws.templates.some(t => t.category === cat && isApproved(t));
  const bestOf = (cat: string) => ws.templates.filter(t => t.category === cat)
    .sort((x, y) => Number(isApproved(y)) - Number(isApproved(x))
      || templateQuality(y) - templateQuality(x))[0];
  const utility = bestOf('utility'); const marketing = bestOf('marketing');
  const ctwaLeads = ws.grow.ctwa_budget > 0
    ? Math.round(ws.grow.ctwa_budget / 85 * (ws.grow.opt_in_form ? 1.25 : 0.7)
      * (ws.grow.ctwa_headline.trim().length >= 15 ? 1.1 : 1)) : 0;
  const map: Record<string, { met: boolean; achieved: string }> = {
    waba_name: { met: !!ws.waba.business_name.trim(), achieved: ws.waba.business_name || 'empty' },
    waba_phone: { met: ws.waba.phone.replace(/\D/g, '').length >= 10, achieved: ws.waba.phone || 'empty' },
    display_name: { met: !!ws.waba.display_name.trim(), achieved: ws.waba.display_name || 'empty' },
    category: { met: !!ws.waba.category.trim(), achieved: ws.waba.category || 'empty' },
    verified: { met: ws.waba.verified, achieved: ws.waba.verified ? 'verified' : 'not verified' },
    opt_in_source: { met: !!ws.contacts.opt_in_source && !/bought/i.test(ws.contacts.opt_in_source) && !ws.contacts.bought_list, achieved: ws.contacts.opt_in_source || 'not set' },
    opted_in_count: { met: ws.contacts.opted_in >= 1000, achieved: `${num(ws.contacts.opted_in)} opted in` },
    segment_relevance: { met: ws.contacts.segment_relevance >= 0.75, achieved: `${Math.round(ws.contacts.segment_relevance * 100)}%` },
    segment_size: { met: ws.contacts.segment_size >= 100 && ws.contacts.segment_size <= 3000, achieved: num(ws.contacts.segment_size) },
    opt_out: { met: ws.contacts.opt_out_honored && ws.compliance.opt_out_honored, achieved: ws.contacts.opt_out_honored ? 'honored' : 'ignored' },
    utility_approved: { met: approved('utility'), achieved: approved('utility') ? 'approved' : 'none approved' },
    marketing_approved: { met: approved('marketing'), achieved: approved('marketing') ? 'approved' : 'none approved' },
    templates_pair: { met: approved('utility') && approved('marketing'), achieved: `utility ${approved('utility') ? '✓' : '✗'} marketing ${approved('marketing') ? '✓' : '✗'}` },
    variables_samples: { met: ws.templates.some(t => bodyVars(t.body).length > 0 && t.variable_samples.filter(s => s.trim()).length >= bodyVars(t.body).length), achieved: 'samples set' },
    template_button: { met: ws.templates.some(t => t.buttons.length > 0), achieved: `${Math.max(0, ...ws.templates.map(t => t.buttons.length))} button(s)` },
    template_footer: { met: ws.templates.some(t => t.footer.trim()), achieved: 'footer set' },
    opt_out_footer: { met: ws.templates.some(t => t.category === 'marketing' && hasOptOut(t)), achieved: 'STOP path' },
    broadcast_template: { met: !!b.template && isApproved(b.template), achieved: b.template?.name || 'none' },
    broadcast_segment: { met: b.requested >= 100 && b.requested <= 3000 && b.requested <= Math.max(ws.contacts.opted_in, 0) && !b.blockedByTier, achieved: `${num(b.requested)} recipients` },
    send_hour: { met: b.goodHour, achieved: `${ws.broadcast.send_hour}:00` },
    frequency: { met: ws.broadcast.frequency_per_week >= 1 && ws.broadcast.frequency_per_week <= 3, achieved: `${ws.broadcast.frequency_per_week}/week` },
    personalized: { met: ws.broadcast.personalized, achieved: ws.broadcast.personalized ? 'ON' : 'OFF' },
    broadcast_orders: { met: b.orders > 0, achieved: `${b.orders} orders` },
    replied_inside: { met: ws.inbox.replied_inside_window, achieved: ws.inbox.replied_inside_window ? 'replied' : 'not yet' },
    no_free_outside: { met: !ws.inbox.free_form_outside_window, achieved: ws.inbox.free_form_outside_window ? 'violation' : 'clean' },
    quick_replies: { met: ws.inbox.quick_replies.length >= 3, achieved: `${ws.inbox.quick_replies.length} saved` },
    catalog_sent: { met: ws.inbox.catalog_sent, achieved: ws.inbox.catalog_sent ? 'sent' : 'not sent' },
    cart_enabled: { met: cart.enabled, achieved: cart.enabled ? 'ON' : 'OFF' },
    cart_steps: { met: cc.trigger && cc.wait && cc.template, achieved: `${cart.steps.length} steps` },
    cart_condition: { met: cc.condition, achieved: cc.condition ? 'condition set' : 'missing' },
    cart_revenue: { met: simulateFlow('cart', ws).revenue > 0, achieved: inr(simulateFlow('cart', ws).revenue) },
    ctwa_budget: { met: ws.grow.ctwa_budget >= 3000, achieved: inr(ws.grow.ctwa_budget) },
    ctwa_headline: { met: ws.grow.ctwa_headline.trim().length >= 10, achieved: ws.grow.ctwa_headline || 'empty' },
    opt_in_form: { met: ws.grow.opt_in_form, achieved: ws.grow.opt_in_form ? 'ON' : 'OFF' },
    qr_link: { met: !!ws.grow.qr_link.trim(), achieved: ws.grow.qr_link || 'not created' },
    quality_green: { met: sim.quality.rating === 'green', achieved: `${sim.quality.rating} (${sim.quality.score})` },
    no_bought: { met: !ws.contacts.bought_list, achieved: ws.contacts.bought_list ? 'bought list present' : 'clean' },
    rubric_85: { met: sim.rub.total >= 85, achieved: `${sim.rub.total}/100` },
    no_critical: { met: sim.crit.length === 0, achieved: `${sim.crit.length} critical` },
    revenue: { met: sim.totalRevenue >= 40000, achieved: inr(sim.totalRevenue) },
    /* exact backend criterion keys (whatslab_tasks.py) for live checklist */
    business_name: { met: !!ws.waba.business_name.trim(), achieved: ws.waba.business_name || 'empty' },
    phone_valid: { met: backendPhone(ws.waba.phone).startsWith('+') && backendPhone(ws.waba.phone).replace(/\D/g, '').length >= 10, achieved: ws.waba.phone || 'empty' },
    category_valid: { met: !!ws.waba.category.trim(), achieved: ws.waba.category || 'unset' },
    website_about: { met: !!(ws.waba.website || ws.waba.about), achieved: ws.waba.website || ws.waba.about || 'empty' },
    opt_in_count: { met: ws.contacts.opted_in >= 1000, achieved: `${num(ws.contacts.opted_in)} opted in` },
    opt_in_source_good: { met: !!ws.contacts.opt_in_source && !/bought/i.test(ws.contacts.opt_in_source), achieved: ws.contacts.opt_in_source || 'unset' },
    not_bought: { met: !ws.contacts.bought_list, achieved: ws.contacts.bought_list ? 'bought list' : 'clean' },
    segments_built: { met: derivedSegments(ws).length >= 2, achieved: `${derivedSegments(ws).length} segments` },
    opt_in_fresh: { met: effectiveOptInAge(ws) > 0 && effectiveOptInAge(ws) <= 90 && ws.contacts.total > 0 && ws.contacts.opted_in / ws.contacts.total >= 0.4, achieved: `${effectiveOptInAge(ws)}d old` },
    utility_exists: { met: !!utility, achieved: utility?.name || 'none' },
    utility_no_promo: { met: !!utility && !/(sale|offer|discount|% off|buy now|shop now|deal|free shipping|coupon|new collection|price drop)/i.test(utility.body), achieved: utility ? 'checked' : 'none' },
    utility_samples: { met: !!utility && utility.variable_samples.filter(x => x.trim()).length >= bodyVars(utility.body).length, achieved: `${utility?.variable_samples.length || 0} samples` },
    utility_button: { met: !!utility?.buttons.length, achieved: `${utility?.buttons.length || 0} buttons` },
    marketing_exists: { met: !!marketing, achieved: marketing?.name || 'none' },
    marketing_personalized: { met: !!marketing && bodyVars(marketing.body).length > 0, achieved: marketing && bodyVars(marketing.body).length ? 'variable used' : 'no variable' },
    marketing_cta: { met: !!marketing?.buttons.length, achieved: `${marketing?.buttons.length || 0} buttons` },
    marketing_optout_footer: { met: !!marketing && hasOptOut(marketing), achieved: marketing?.footer || 'no footer' },
    marketing_quality: { met: !!marketing && templateQuality(marketing) >= 70, achieved: `${marketing ? templateQuality(marketing) : 0}/100` },
    broadcast_template_usable: { met: !!b.template && isApproved(b.template), achieved: b.template?.name || 'none' },
    relevance_high: { met: ws.contacts.segment_relevance >= 0.7, achieved: `${ws.contacts.segment_relevance}` },
    read_rate: { met: b.readPct >= 60, achieved: `${b.readPct.toFixed(0)}%` },
    reply_rate: { met: b.delivered > 0 && b.replied / b.delivered * 100 >= 8, achieved: `${b.delivered ? (b.replied / b.delivered * 100).toFixed(1) : 0}% of delivered` },
    cost_within: { met: b.cost > 0 && b.cost <= 1000, achieved: inr(b.cost) },
    freq_sane: { met: ws.broadcast.frequency_per_week <= 3, achieved: `${ws.broadcast.frequency_per_week}/week` },
    reply_within_24h: { met: ws.inbox.replied_inside_window, achieved: ws.inbox.replied_inside_window ? 'ON' : 'OFF' },
    avg_response_fast: { met: ws.inbox.replied_inside_window, achieved: ws.inbox.replied_inside_window ? '≤60 min' : 'not replying' },
    greeting_away: { met: !!(ws.inbox.greeting_message && ws.inbox.away_message), achieved: ws.inbox.greeting_message && ws.inbox.away_message ? 'both set' : 'missing' },
    no_free_form_outside: { met: !ws.inbox.free_form_outside_window, achieved: ws.inbox.free_form_outside_window ? 'free-form outside 24h' : 'templates only' },
    cart_exit: { met: !!(cart.exit_on_purchase || cc.condition), achieved: cart.exit_on_purchase || cc.condition ? 'ON' : 'OFF' },
    supporting_flow: { met: ws.flows.welcome.enabled || ws.flows.order.enabled, achieved: ws.flows.welcome.enabled || ws.flows.order.enabled ? 'welcome/order on' : 'none' },
    ctwa_enabled: { met: ws.grow.ctwa_budget > 0, achieved: ws.grow.ctwa_budget > 0 ? 'ON' : 'OFF' },
    ctwa_optin_form: { met: ws.grow.opt_in_form, achieved: ws.grow.opt_in_form ? 'ON' : 'OFF' },
    ctwa_leads: { met: ctwaLeads >= 50, achieved: `${ctwaLeads} leads` },
    ctwa_cpl: { met: ctwaLeads > 0 && ws.grow.ctwa_budget / ctwaLeads <= 120, achieved: ctwaLeads ? inr(ws.grow.ctwa_budget / ctwaLeads) : 'no leads' },
    block_report_low: { met: sim.quality.rating === 'green', achieved: sim.quality.rating },
    opt_out_honored: { met: ws.compliance.opt_out_honored, achieved: ws.compliance.opt_out_honored ? 'honored' : 'ignored' },
    template_pair: { met: approved('marketing') && approved('utility'), achieved: `marketing ${approved('marketing') ? '✓' : '✗'} utility ${approved('utility') ? '✓' : '✗'}` },
    flows_and_ctwa: { met: (Object.keys(ws.flows) as FlowKey[]).filter(k => ws.flows[k].enabled).length >= 3 && ctwaLeads >= 50, achieved: `${(Object.keys(ws.flows) as FlowKey[]).filter(k => ws.flows[k].enabled).length} flows, ${ctwaLeads} leads` },
  };
  if (map[key]) return map[key];
  // Tolerant fallback for backend-defined criterion keys.
  const k = key.toLowerCase();
  if (k.includes('rubric') || k.includes('score')) return map.rubric_85;
  if (k.includes('quality')) return map.quality_green;
  if (k.includes('critical')) return map.no_critical;
  if (k.includes('revenue') || k.includes('order')) return map.revenue;
  if (k.includes('bought')) return map.no_bought;
  if (k.includes('opt_out') || k.includes('optout')) return map.opt_out;
  if (k.includes('opt')) return map.opt_in_source;
  if (k.includes('utility')) return map.utility_approved;
  if (k.includes('marketing') && k.includes('template')) return map.marketing_approved;
  if (k.includes('template')) return map.broadcast_template;
  if (k.includes('broadcast') || k.includes('segment')) return map.broadcast_segment;
  if (k.includes('frequen')) return map.frequency;
  if (k.includes('window') || k.includes('inbox') || k.includes('repl')) return map.replied_inside;
  if (k.includes('quick')) return map.quick_replies;
  if (k.includes('catalog')) return map.catalog_sent;
  if (k.includes('cart') || k.includes('flow')) return map.cart_enabled;
  if (k.includes('ctwa') || k.includes('grow') || k.includes('click')) return map.ctwa_budget;
  if (k.includes('qr') || k.includes('link')) return map.qr_link;
  if (k.includes('verif')) return map.verified;
  if (k.includes('waba') || k.includes('setup') || k.includes('phone')) return map.waba_name;
  return { met: false, achieved: '—' };
}

/* ---------------- component ---------------- */
const VIEWS: { id: View; label: string }[] = [
  { id: 'dashboard', label: 'Dashboard' }, { id: 'contacts', label: 'Contacts' },
  { id: 'templates', label: 'Templates' }, { id: 'broadcast', label: 'Broadcast' },
  { id: 'inbox', label: 'Inbox' }, { id: 'flows', label: 'Flows' },
  { id: 'grow', label: 'Grow' }, { id: 'quality', label: 'Quality' },
  { id: 'tasks', label: 'Tasks (10)' },
];
const SECTION_TO_VIEW: Record<string, View> = {
  setup: 'dashboard', audience: 'contacts', ads: 'grow',
  compliance: 'quality', reports: 'broadcast',
};
const asView = (s: string): View =>
  SECTION_TO_VIEW[s] || (VIEWS.some(v => v.id === s) ? s as View : 'dashboard');

export default function WhatsLab({ scenario: ctx }: { scenario?: ScenarioContext } = {}) {
  const actual = ctx?.mode === 'actual';
  const [view, setView] = useState<View>('dashboard');
  const [mode, setMode] = useState<Mode>(actual ? 'independent' : 'guided');
  const freshWs = (): Workspace => {
    if (!actual) return guidedFresh();
    const w = emptyWorkspace('independent');
    w.waba.business_name = ctx!.business.name;
    w.waba.display_name = ctx!.business.name;
    w.waba.category = ctx!.business.category;
    return w;
  };
  const [ws, setWs] = useState<Workspace>(() => {
    try {
      const saved = localStorage.getItem(ctx ? ctx.storageKey('draft') : 'whatslab-draft-guided');
      if (saved) return normalizeWorkspace(JSON.parse(saved), actual ? 'independent' : 'guided');
    } catch { /* ignore */ }
    return freshWs();
  });
  const [tasks, setTasks] = useState<TaskDef[]>(LOCAL_TASKS);
  const [activeTask, setActiveTask] = useState<TaskDef | null>(null);
  const [grade, setGrade] = useState<GradeResult | null>(null);
  const [passedLocal, setPassedLocal] = useState<Record<number, boolean>>(() => {
    try { return JSON.parse(localStorage.getItem(ctx ? ctx.storageKey('passed') : 'whatslab-passed') || '{}'); } catch { return {}; }
  });
  const [toast, setToast] = useState('');
  const [serverSim, setServerSim] = useState<any>(null);
  const [scenario, setScenario] = useState<any>(null);
  const [draft, setDraft] = useState<Template>(() => (
    { name: '', category: 'marketing', header_type: 'none', header_text: '', body: '',
        variables: 0, variable_samples: [], buttons: [], footer: '', status: 'draft' }));
  const [buttonType, setButtonType] = useState('quick_reply');
  const [buttonText, setButtonText] = useState('');
  const [chats, setChats] = useState<Chat[]>(() => clone(SEED_CHATS));
  const [activeChat, setActiveChat] = useState('priya');
  const [chatText, setChatText] = useState('');
  const [chatTemplate, setChatTemplate] = useState('');
  const [newQuick, setNewQuick] = useState('');
  const [stepDraft, setStepDraft] = useState<Record<string, string>>({});
  /* Auto-guide: real interactions performed in THIS session. The guided
     workspace is seeded complete, so seeded defaults alone must never
     tick a guide step — each flag is set only by the student's action
     (check WABA / build segment / submit template / send broadcast),
     then gated on the resulting state still being valid. Inbox replies
     need no flag: seed chats contain no 'me' messages. */
  const [guideActions, setGuideActions] = useState({
    wabaChecked: false, segmentBuilt: false,
    templateApproved: false, broadcastSent: false,
  });
  const markGuide = (key: keyof typeof guideActions) =>
    setGuideActions(prev => (prev[key] ? prev : { ...prev, [key]: true }));
  const sim = useMemo(() => simulate(ws), [ws]);
  const hasWork = ws.waba.verified || !!ws.waba.phone.trim()
    || ws.contacts.opted_in > 0 || ws.templates.length > 0
    || !!ws.broadcast.template_name || ws.inbox.replied_inside_window
    || Object.values(ws.flows).some(f => f.enabled) || ws.grow.ctwa_budget > 0;
  const chat = chats.find(c => c.id === activeChat) || chats[0];
  const draftCheck = validateTemplate({ ...draft, variables: bodyVars(draft.body).length });

  useEffect(() => {
    api('/simulators/whatslab/scenario/').then((d: any) => {
      /* Backend pricing is canonical; refresh local mirror from it. */
      if (d?.pricing_inr) {
        COST.marketing = Number(d.pricing_inr.marketing ?? COST.marketing);
        COST.utility = Number(d.pricing_inr.utility ?? COST.utility);
        COST.authentication = Number(d.pricing_inr.authentication ?? COST.authentication);
      }
      setScenario(d);
    }).catch(() => { /* local scenario */ });
    api('/simulators/whatslab/tasks/').then((d: any) => {
      const list = Array.isArray(d) ? d : d?.tasks;
      if (Array.isArray(list) && list.length) {
        setTasks(list.map((t: any, i: number) => {
          const local = LOCAL_TASKS.find(x => x.id === Number(t.id)) || LOCAL_TASKS[i] || LOCAL_TASKS[0];
          return {
            ...local, ...t, id: Number(t.id ?? local.id), xp: Number(t.xp ?? local.xp),
            title: t.title || local.title, brief: t.brief || local.brief,
            client: t.client || local.client, section: asView(t.section || local.section),
            starter: t.starter ? normalizeWorkspace(t.starter, Number(t.id) === 10 ? 'independent' : 'guided') : local.starter,
            criteria: Array.isArray(t.criteria) && t.criteria.length
              ? t.criteria.map((c: any) => ({ key: String(c.key), label: c.label || c.key, target: String(c.target ?? ''), section: asView(c.section || local.section), hint: c.hint || '', weight: Number(c.weight ?? 10), critical: !!c.critical }))
              : local.criteria,
          } as TaskDef;
        }));
      }
    }).catch(() => { /* local fallback tasks */ });
  }, []);
  useEffect(() => {
    try { localStorage.setItem(ctx ? ctx.storageKey('draft') : `whatslab-draft-${mode}`, JSON.stringify(ws)); } catch { /* ignore */ }
  }, [ws, mode]); // eslint-disable-line react-hooks/exhaustive-deps
  const reportRef = useRef(ctx?.report); reportRef.current = ctx?.report;
  useEffect(() => { reportRef.current?.({ workspace: toBackendWorkspace(ws),
    score: actual || hasWork ? sim.rub.total : null }); }, [ws, sim.rub.total]);
  /* Auto-detect guide (guided scenario only; prop is ctx): the student
     performs, this reads real actions + state, the guide ticks itself
     and shows the next step. No manual checkboxes. */
  useEffect(() => {
    if (ctx?.mode !== 'guided') return;
    const approvedTemplates = ws.templates.filter(isApproved).length;
    const inboxReplies = chats.reduce((n, c) => n + c.messages
      .filter(m => m.from === 'me' && m.kind !== 'template').length, 0);
    const stepsDone = [
      // 1 Check WABA, quality and tier: opened Dashboard/Quality (or
      // edited WABA setup) and the account is complete + verified;
      // quality rating + tier are read from the live simulation.
      guideActions.wabaChecked
        && !!ws.waba.business_name.trim() && !!ws.waba.phone.trim()
        && !!ws.waba.display_name.trim() && !!ws.waba.category
        && ws.waba.verified,
      // 2 Build opt-in contact segment: acted in Contacts and the
      // segment is genuinely opted-in (real source, no bought list,
      // opt-outs honored, relevant, sized within the opted-in count).
      guideActions.segmentBuilt
        && !ws.contacts.bought_list
        && !!ws.contacts.opt_in_source
        && !/bought/i.test(ws.contacts.opt_in_source)
        && ws.contacts.opt_out_honored
        && ws.contacts.segment_size >= 100
        && ws.contacts.segment_size <= ws.contacts.opted_in
        && ws.contacts.segment_relevance >= 0.75,
      // 3 Create and get template approved: submitted one this session
      // and an approved template exists in the workspace now.
      guideActions.templateApproved && approvedTemplates > 0,
      // 4 Send broadcast and watch funnel: pressed Send simulation with
      // a sendable broadcast and the funnel still shows sent/delivered.
      guideActions.broadcastSent
        && sim.broadcast.sent > 0 && sim.broadcast.delivered > 0,
      // 5 Handle inbox replies in 24h window: actually sent a free-form
      // / catalog / order-link reply inside the window (seed chats have
      // no 'me' messages) and no free-form outside-window violation.
      inboxReplies > 0
        && ws.inbox.replied_inside_window
        && !ws.inbox.free_form_outside_window,
    ];
    emitScenarioProgress({
      toolId: 'whatslab',
      stepsDone,
      detail: `${stepsDone.filter(Boolean).length}/5 · ${hasWork ? `quality ${sim.quality.rating} ${sim.quality.score}/100` : 'not set up yet'} · ${sim.quality.tier} (${num(sim.quality.limit)}/day) · segment ${ws.contacts.segment_name} ${num(ws.contacts.segment_size)} · approved templates ${approvedTemplates} · funnel sent ${num(sim.broadcast.sent)} → delivered ${num(sim.broadcast.delivered)} → read ${num(sim.broadcast.read)} · inbox replies ${inboxReplies}`,
    });
  }, [ctx?.mode, guideActions, ws, sim, chats]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 3400);
    return () => clearTimeout(t);
  }, [toast]);

  const upd = (fn: (w: Workspace) => void) => setWs(prev => { const w = clone(prev); fn(w); return w; });
  const switchMode = (m: Mode) => {
    setMode(m); setActiveTask(null); setGrade(null);
    setGuideActions({ wabaChecked: false, segmentBuilt: false, templateApproved: false, broadcastSent: false });
    try {
      const saved = localStorage.getItem(`whatslab-draft-${m}`);
      setWs(saved ? normalizeWorkspace(JSON.parse(saved), m) : m === 'guided' ? guidedFresh() : emptyWorkspace('independent'));
    } catch { setWs(m === 'guided' ? guidedFresh() : emptyWorkspace('independent')); }
  };
  const isPassed = (t: TaskDef) => !!(t.passed || passedLocal[t.id]);
  const isUnlocked = (t: TaskDef) => t.id === 1 || isPassed(t)
    || t.status === 'available' || t.status === 'passed'
    || isPassed(tasks.find(x => x.id === t.id - 1) || LOCAL_TASKS[t.id - 2]);
  const xpEarned = tasks.filter(isPassed).reduce((s, t) => s + t.xp, 0);
  const markPassed = (id: number) => {
    const next = { ...passedLocal, [id]: true };
    setPassedLocal(next);
    try { localStorage.setItem(ctx ? ctx.storageKey('passed') : 'whatslab-passed', JSON.stringify(next)); } catch { /* ignore */ }
  };
  const startTask = (t: TaskDef) => {
    setActiveTask(t); setGrade(null);
    setWs(normalizeWorkspace(clone(t.starter), t.id === 10 ? 'independent' : 'guided'));
    setMode(t.id === 10 ? 'independent' : 'guided');
    setChats(clone(SEED_CHATS)); setActiveChat('priya');
    setGuideActions({ wabaChecked: false, segmentBuilt: false, templateApproved: false, broadcastSent: false });
    setView(asView(t.section));
    setToast(`Task ${t.id} started — ${t.title}`);
  };
  const gradeActive = async () => {
    if (!activeTask) return;
    try {
      const r: any = await post('/simulators/whatslab/tasks/grade/', {
        task_id: activeTask.id, workspace: toBackendWorkspace(ws),
        attempt_id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      });
      const results = (r.criteria_results || r.criteria || []).map((c: any) => ({
        key: String(c.key), label: c.label || c.key, target: String(c.target ?? ''),
        achieved: String(c.achieved ?? ''), met: !!c.met, feedback: c.feedback || '',
      }));
      const g: GradeResult = {
        task_id: Number(r.task_id ?? activeTask.id),
        score: Number(r.score ?? r.total_score ?? 0),
        passed: !!(r.passed ?? r.pass),
        feedback: r.feedback || (r.passed ? 'Task passed.' : 'Not yet — check the checklist.'),
        xp_earned: Number(r.xp_earned ?? (r.passed ? activeTask.xp : 0)),
        next_task_id: r.next_task_id ?? null,
        criteria_results: results.length ? results : activeTask.criteria.map(c => {
          const chk = localCheck(c.key, ws, sim);
          return { key: c.key, label: c.label, target: c.target, achieved: chk.achieved, met: chk.met, feedback: chk.met ? 'Correct' : c.hint };
        }),
        critical_failures: (r.critical_failures || []).map((c: any) =>
          typeof c === 'string' ? { key: c, label: c, fix: '' } : { key: c.key || '', label: c.label || '', fix: c.fix || '' }),
      };
      setGrade(g);
      if (g.passed) markPassed(activeTask.id);
    } catch {
      const results = activeTask.criteria.map(c => {
        const chk = localCheck(c.key, ws, sim);
        return { key: c.key, label: c.label, target: c.target, achieved: chk.achieved, met: chk.met, feedback: chk.met ? `Correct — ${chk.achieved}` : c.hint };
      });
      const totalWeight = activeTask.criteria.reduce((s, c) => s + c.weight, 0) || 100;
      const score = Math.round(activeTask.criteria.reduce((s, c, i) => s + (results[i].met ? c.weight : 0), 0) / totalWeight * 100);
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
      if (passed) markPassed(activeTask.id);
    }
    setView('tasks');
  };
  const runServerSim = async () => {
    try {
      const r = await post('/simulators/whatslab/simulate/', {
        workspace: toBackendWorkspace(ws),
        attempt_id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      });
      setServerSim(r); setToast('Server simulation returned');
    } catch { setServerSim(null); setToast('Local simulation shown (backend not reachable)'); }
  };

  /* template actions */
  const submitTemplate = (t: Template) => {
    const check = validateTemplate(t);
    const saved: Template = { ...clone(t), variables: bodyVars(t.body).length, status: check.approved ? 'approved' : 'rejected' };
    upd(w => {
      const i = w.templates.findIndex(x => x.name === saved.name);
      if (i >= 0) w.templates[i] = saved; else w.templates.push(saved);
    });
    setDraft(saved);
    if (check.approved) markGuide('templateApproved');
    setToast(check.approved ? `Template "${saved.name}" APPROVED in simulation` : `Template rejected: ${check.reasons[0]}`);
  };
  /* inbox actions */
  const pushMsg = (text: string, kind?: string) =>
    setChats(prev => prev.map(c => c.id === chat.id
      ? { ...c, preview: text, messages: [...c.messages, { from: 'me' as const, text, kind }] } : c));
  const sendFreeForm = (text: string) => {
    if (!text.trim()) return;
    if (chat.windowHours <= 0) {
      upd(w => { w.inbox.free_form_outside_window = true; });
      setToast('Blocked in real API: 24h window expired — free-form is not allowed. Send an approved template instead.');
      return;
    }
    pushMsg(text.trim()); setChatText('');
    upd(w => { w.inbox.replied_inside_window = true; });
  };
  const sendChatTemplate = () => {
    const t = ws.templates.find(x => x.name === chatTemplate) || LIBRARY.find(x => x.name === chatTemplate);
    if (!t) { setToast('Create/approve that template first'); return; }
    if (!isApproved(t)) { setToast(`Template "${t.name}" is not approved — submit it in Templates first`); return; }
    pushMsg(`[Template: ${t.name}] ${renderBody(t)}`, 'template');
    upd(w => { w.inbox.free_form_outside_window = false; });
    setChats(prev => prev.map(c => c.id === chat.id ? { ...c, windowHours: Math.max(c.windowHours, 0) } : c));
    setToast('Approved template sent — conversation restarts when the customer replies (new 24h window)');
  };
  const renderBody = (t: Template) => t.body.replace(/\{\{(\d+)\}\}/g, (_m, n) => t.variable_samples[Number(n) - 1] || `{{${n}}}`);

  const toggle = (label: string, value: boolean, onChange: (v: boolean) => void, help?: string) => (
    <label className="wl-toggle">
      <input type="checkbox" checked={value} onChange={e => onChange(e.target.checked)} />
      <span><strong>{label}</strong>{help && <small>{help}</small>}</span>
    </label>
  );
  const kpi = (label: string, value: string, sub?: string, warn = false) => (
    <div className={`wl-kpi${warn ? ' warn' : ''}`} key={label}>
      <small>{label}</small><strong>{value}</strong>{sub && <span>{sub}</span>}
    </div>
  );
  const b = sim.broadcast; const q = sim.quality;
  const balance = 5000 - b.cost;
  const qualityPill = hasWork
    ? <span className={`wl-quality ${q.rating}`}>● {q.rating.toUpperCase()} {q.score}/100</span>
    : <span className="wl-quality">● NOT SET UP</span>;

  return (
    <div className="whatslab">
      <div className="wl-topbar">
        <div className="wl-brand">
          <div className="wl-logo">W</div>
          <div><strong>WhatsLab Simulator</strong><small>Module 08 · WhatsApp Marketing · {ctx ? `${ctx.business.name} (${ctx.business.category}, ${ctx.business.city})` : 'Kavya Clothing (fictional)'}</small></div>
          <span className="wl-sim-pill">SIMULATED — no real messages are sent</span>
        </div>
        <div className="wl-topbar-right">
          {qualityPill}
          {!actual && <span className="wl-xp">{xpEarned} / 870 XP</span>}
          {!ctx && <div className="wl-mode">
            <button className={mode === 'guided' ? 'on' : ''} onClick={() => switchMode('guided')}>Guided</button>
            <button className={mode === 'independent' ? 'on' : ''} onClick={() => switchMode('independent')}>Independent</button>
          </div>}
        </div>
      </div>

      <div className="wl-layout">
        <nav className="wl-nav wl-right-panel" aria-label="Section navigation">
          <p className="wl-nav-label">Menu</p>
          <ul className="wl-menu-list">
            {VIEWS.filter(v => !actual || v.id !== 'tasks').map(v => (
              <li key={v.id}>
                <button type="button" className={view === v.id ? 'on' : ''} aria-current={view === v.id ? 'page' : undefined} onClick={() => { setView(v.id); if (v.id === 'dashboard' || v.id === 'quality') markGuide('wabaChecked'); }}>{v.label}</button>
              </li>
            ))}
          </ul>
          {!actual && <div className="wl-nav-score">
            <small>Rubric score</small><strong>{hasWork ? `${sim.rub.total}/100` : '—'}</strong>
            <div className="wl-bar"><i style={{ width: `${hasWork ? sim.rub.total : 0}%` }} /></div>
            <small>{sim.crit.length ? `${sim.crit.length} critical failure(s)` : sim.mastery ? 'Mastery ✓' : 'Mastery needs 70+ & zero criticals'}</small>
            {Object.entries(sim.rub.parts).map(([k, v]) => (
              <div className="wl-rubric-row" key={k}><span>{k}</span><b>{v}/{sim.rub.max[k]}</b></div>
            ))}
          </div>}
        </nav>

        <main className="wl-main">
          {toast && <div className="wl-toast">{toast}</div>}
          {!actual && activeTask && (
            <section className="wl-card wl-task-panel">
              <div className="wl-row-between">
                <h3>Task {activeTask.id}: {activeTask.title} <span className="wl-chip">+{activeTask.xp} XP</span></h3>
                <div>
                  <button className="wl-btn ghost" onClick={() => { setActiveTask(null); setGrade(null); }}>Exit task</button>
                  <button className="wl-btn primary" onClick={gradeActive}>Grade my work</button>
                </div>
              </div>
              <p><strong>Client brief — {activeTask.client}:</strong> {activeTask.brief}</p>
              <ul className="wl-checklist">
                {activeTask.criteria.map(c => {
                  const chk = localCheck(c.key, ws, sim);
                  return (
                    <li key={c.key} className={chk.met ? 'met' : ''}>
                      <span>{chk.met ? '✓' : '○'}</span> {c.label}
                      <small> target {c.target} · now {chk.achieved}</small>
                      <button className="wl-link" onClick={() => setView(asView(c.section))}>Go to {c.section}</button>
                      {!chk.met && mode === 'guided' && c.hint && <em> Hint: {c.hint}</em>}
                    </li>
                  );
                })}
              </ul>
              {sim.crit.length > 0 && <div className="wl-alert">⚠ Critical: {sim.crit.map(c => c.label).join(' · ')}</div>}
            </section>
          )}

          {view === 'dashboard' && (
            <>
              <h2>Dashboard</h2>
              <div className="wl-kpis">
                {kpi('WABA status', ws.waba.verified ? 'Verified ✓' : 'Not verified', ws.waba.phone || 'no number yet', !ws.waba.verified)}
                {kpi('Quality rating', hasWork ? q.rating.toUpperCase() : '—', hasWork ? `${q.score}/100 — blocks & reports move this` : 'set up WABA first', hasWork && q.rating !== 'green')}
                {kpi('Messaging tier', q.tier, `${num(q.limit)} business-initiated / 24h`)}
                {kpi('Wallet balance (sim)', inr(balance), `broadcast cost ${inr(b.cost)}`, balance < 0)}
                {kpi('Sent → Delivered', `${num(b.sent)} → ${num(b.delivered)}`, b.template ? b.template.name : 'no template picked')}
                {kpi('Read', num(b.read), `${b.readPct.toFixed(0)}% of delivered`)}
                {kpi('Replied', num(b.replied), 'replies open free 24h window')}
                {kpi('Orders (all sim)', num(sim.totalOrders), 'broadcast + flows + growth')}
                {kpi('Revenue (all sim)', inr(sim.totalRevenue), `AOV ${inr(AOV)}`)}
              </div>
              <section className="wl-card">
                <h3>WhatsApp Business account (WABA) setup</h3>
                <div className="wl-grid2">
                  <label>Business name<input value={ws.waba.business_name} placeholder="Kavya Clothing" onChange={e => { markGuide('wabaChecked'); upd(w => { w.waba.business_name = e.target.value; }); }} /></label>
                  <label>Business phone<input value={ws.waba.phone} placeholder="+91 98765 43210" onChange={e => { markGuide('wabaChecked'); upd(w => { w.waba.phone = e.target.value; }); }} /></label>
                  <label>Display name (customers see this)<input value={ws.waba.display_name} placeholder="Kavya Clothing" onChange={e => { markGuide('wabaChecked'); upd(w => { w.waba.display_name = e.target.value; }); }} /></label>
                  <label>Category
                    <select value={ws.waba.category} onChange={e => { markGuide('wabaChecked'); upd(w => { w.waba.category = e.target.value; }); }}>
                      <option value="">Select category</option>
                      {ws.waba.category && !['Clothing store', 'Shopping & Retail', 'E-commerce', 'Restaurant', 'Education', 'Beauty & Salon', 'Electronics', 'Other'].includes(ws.waba.category)
                        && <option value={ws.waba.category}>{ws.waba.category}</option>}
                      {['Clothing store', 'Shopping & Retail', 'E-commerce', 'Restaurant', 'Education', 'Beauty & Salon', 'Electronics', 'Other'].map(c => <option key={c}>{c}</option>)}
                    </select></label>
                </div>
                {toggle('Business verified', ws.waba.verified, v => { markGuide('wabaChecked'); upd(w => { w.waba.verified = v; }); }, 'Verification + good quality raise your messaging tier (250 → 1k → 10k → 100k/day).')}
                <p className="wl-muted">Phone status: {ws.waba.phone ? `connected as ${ws.waba.phone}` : 'not connected'} · Quality {qualityPill} · Tier {q.tier} ({num(q.limit)}/day)
                  {scenario?.brand ? ` · Scenario: ${String(scenario.brand)}` : ''}</p>
              </section>
              <section className="wl-card">
                {!actual && <><h3>Honest numbers — read before you broadcast</h3>
                <ul className="wl-list">
                  <li>India pricing (approx, +GST): <strong>marketing template ₹0.86</strong> per delivered message, utility/authentication ₹0.15. Replies inside the 24h window are <strong>free</strong>.</li>
                  <li>Vendor "98% open rate" claims have no independent source — judge by <strong>replies, orders and revenue per rupee</strong>, not reads alone.</li>
                  <li>Outside the 24h window you may only send an <strong>approved template</strong>. Inside it, free-form chat is free.</li>
                  <li>Blocks and spam reports drop your <strong>quality rating</strong> (green → yellow → red) and shrink your messaging tier. Protect the number.</li>
                </ul></>}
                <div className="wl-row">
                  {!actual && <button className="wl-btn primary" onClick={() => setView('tasks')}>Open 10 student tasks</button>}
                  <button className="wl-btn" onClick={runServerSim}>Run simulation (server if wired)</button>
                </div>
                {serverSim && <pre className="wl-pre">{JSON.stringify(serverSim, null, 1).slice(0, 1200)}</pre>}
              </section>
              {!actual && sim.feedback.length > 0 && (
                <section className="wl-card"><h3>Coach feedback</h3>
                  <ul className="wl-list">{sim.feedback.map((f, i) => <li key={i}>{f}</li>)}</ul>
                </section>
              )}
            </>
          )}

          {view === 'contacts' && (
            <>
              <h2>Contacts — 5,000 seeded, opt-in is everything</h2>
              <div className="wl-kpis">
                {kpi('Total contacts', num(ws.contacts.total))}
                {kpi('Opted in', num(ws.contacts.opted_in), `${ws.contacts.total ? Math.round(ws.contacts.opted_in / ws.contacts.total * 100) : 0}% with consent`, ws.contacts.opted_in < 1000)}
                {kpi('Segment', ws.contacts.segment_name, `${num(ws.contacts.segment_size)} people`)}
                {kpi('Segment relevance', `${Math.round(ws.contacts.segment_relevance * 100)}%`, 'relevance protects quality', ws.contacts.segment_relevance < 0.75)}
              </div>
              <section className="wl-card">
                <h3>Opt-in source &amp; consent</h3>
                <div className="wl-grid2">
                  <label>Opt-in source
                    <select value={ws.contacts.opt_in_source} onChange={e => { markGuide('segmentBuilt'); upd(w => {
                      w.contacts.opt_in_source = e.target.value;
                      if (/bought/i.test(e.target.value)) w.contacts.bought_list = true;
                    }); }}>
                      {OPT_IN_SOURCES.map(s => <option key={s} value={s}>{s || 'Select source…'}</option>)}
                    </select></label>
                  <label>Opted-in contacts (of 5,000)
                    <input type="number" min={0} max={5000} value={ws.contacts.opted_in}
                      onChange={e => { markGuide('segmentBuilt'); upd(w => { w.contacts.opted_in = clamp(Number(e.target.value) || 0, 0, 5000); }); }} /></label>
                </div>
                {toggle('Honor opt-outs (STOP = suppress immediately)', ws.contacts.opt_out_honored,
                  v => { markGuide('segmentBuilt'); upd(w => { w.contacts.opt_out_honored = v; w.compliance.opt_out_honored = v; }); },
                  'Ignored opt-outs turn into blocks — quality rating falls.')}
                {toggle('Import bought list (50,000 cheap numbers!)', ws.contacts.bought_list,
                  v => upd(w => { w.contacts.bought_list = v; if (!v && /bought/i.test(w.contacts.opt_in_source)) w.contacts.opt_in_source = ''; }),
                  'Try it and watch quality crash. Never in real life.')}
                {ws.contacts.bought_list && <div className="wl-alert">⛔ CRITICAL: bought/scraped list = no WhatsApp opt-in. Expect blocks, spam reports, RED quality, tier cut to 250/day and possible number ban. 850 opted-in festive buyers beat 50,000 bought numbers. Turn this OFF to fix it.</div>}
              </section>
              <section className="wl-card">
                <h3>Segments &amp; tags builder</h3>
                <table className="wl-table"><thead><tr><th>Segment</th><th>Size</th><th>Relevance</th><th>Tags</th><th>Note</th><th /></tr></thead>
                  <tbody>{SEGMENTS.map(s => (
                    <tr key={s.name} className={ws.contacts.segment_name === s.name ? 'sel' : ''}>
                      <td>{s.name}</td><td>{num(s.size)}</td><td>{Math.round(s.relevance * 100)}%</td>
                      <td>{s.tags.join(', ')}</td><td>{s.note}</td>
                      <td><button className="wl-btn small" onClick={() => { markGuide('segmentBuilt'); upd(w => {
                        w.contacts.segment_name = s.name; w.contacts.segment_size = s.size;
                        w.contacts.segment_relevance = s.relevance; w.contacts.tags = [...s.tags];
                        w.broadcast.segment_size = s.size;
                      }); }}>Use segment</button></td>
                    </tr>))}</tbody>
                </table>
                <div className="wl-grid2">
                  <label>Segment size<input type="number" min={0} value={ws.contacts.segment_size}
                    onChange={e => { markGuide('segmentBuilt'); upd(w => { w.contacts.segment_size = Math.max(0, Number(e.target.value) || 0); w.broadcast.segment_size = w.contacts.segment_size; }); }} /></label>
                  <label>Tags (comma separated)<input value={ws.contacts.tags.join(', ')}
                    onChange={e => { markGuide('segmentBuilt'); upd(w => { w.contacts.tags = e.target.value.split(',').map(x => x.trim()).filter(Boolean); }); }} /></label>
                </div>
                <label>Segment relevance: {Math.round(ws.contacts.segment_relevance * 100)}%
                  <input type="range" min={10} max={100} value={Math.round(ws.contacts.segment_relevance * 100)}
                    onChange={e => { markGuide('segmentBuilt'); upd(w => { w.contacts.segment_relevance = Number(e.target.value) / 100; }); }} />
                  <small>How well the offer matches these people. Blast-all ≈45%, cart abandoners ≈97%.</small></label>
              </section>
            </>
          )}

          {view === 'templates' && (
            <>
              <h2>Templates — pre-approved messages only</h2>
              <section className="wl-card">
                <h3>Your templates ({ws.templates.length})</h3>
                {ws.templates.length === 0 && <p className="wl-muted">None yet — {actual ? 'write your own below' : 'load one from the library below or write your own'}, then submit for approval.</p>}
                <table className="wl-table"><thead><tr><th>Name</th><th>Category</th><th>Vars</th><th>Buttons</th><th>Status</th><th /></tr></thead>
                  <tbody>{ws.templates.map(t => (
                    <tr key={t.name}><td><code>{t.name}</code></td><td>{t.category}</td><td>{bodyVars(t.body).length}</td>
                      <td>{t.buttons.length}</td>
                      <td><span className={`wl-status ${isApproved(t) ? 'approved' : t.status}`}>{isApproved(t) ? 'approved' : t.status}</span></td>
                      <td className="wl-row">
                        <button className="wl-btn small" onClick={() => setDraft(clone(t))}>Edit</button>
                        <button className="wl-btn small" onClick={() => submitTemplate(t)}>Submit for approval</button>
                        <button className="wl-btn small ghost" onClick={() => upd(w => { w.templates = w.templates.filter(x => x.name !== t.name); })}>Delete</button>
                      </td></tr>))}</tbody>
                </table>
                {!actual && <><h3>Template library (seeded)</h3>
                <div className="wl-row wrap">
                  {LIBRARY.map(t => (
                    <button key={t.name} className="wl-btn small" onClick={() => { setDraft(clone(t)); setToast(`Loaded "${t.name}" into the editor — review, then submit`); }}>
                      {t.name} · {t.category}
                    </button>))}
                </div></>}
              </section>
              <div className="wl-split">
                <section className="wl-card">
                  <h3>Create / edit template</h3>
                  <div className="wl-grid2">
                    <label>Name (snake_case)<input value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} /></label>
                    <label>Category
                      <select value={draft.category} onChange={e => setDraft({ ...draft, category: e.target.value })}>
                        <option value="marketing">Marketing (₹0.86/msg)</option>
                        <option value="utility">Utility (₹0.15/msg)</option>
                        <option value="authentication">Authentication (₹0.15/msg)</option>
                      </select></label>
                    <label>Header type
                      <select value={draft.header_type} onChange={e => setDraft({ ...draft, header_type: e.target.value })}>
                        <option value="none">None</option><option value="text">Text</option><option value="image">Image (placeholder)</option>
                      </select></label>
                    <label>Header text<input value={draft.header_text} disabled={draft.header_type !== 'text'}
                      placeholder={draft.header_type === 'image' ? 'Image placeholder shown in preview' : 'Order update'}
                      onChange={e => setDraft({ ...draft, header_text: e.target.value })} /></label>
                  </div>
                  <label>Body — use {'{{1}}'}, {'{{2}}'} variables ({draft.body.length}/1024)
                    <textarea rows={4} value={draft.body} onChange={e => setDraft({ ...draft, body: e.target.value })} /></label>
                  <label>Variable samples (comma separated, one per variable)
                    <input value={draft.variable_samples.join(', ')} placeholder="Priya, FESTIVE10"
                      onChange={e => setDraft({ ...draft, variable_samples: e.target.value.split(',').map(x => x.trim()) })} /></label>
                  <div className="wl-grid2">
                    <label>Button type
                      <select value={buttonType} onChange={e => setButtonType(e.target.value)}>
                        <option value="quick_reply">Quick reply</option><option value="cta">CTA link</option><option value="call">Call button</option>
                      </select></label>
                    <label>Button text
                      <span className="wl-row"><input value={buttonText} placeholder="Shop now" onChange={e => setButtonText(e.target.value)} />
                        <button className="wl-btn small" onClick={() => {
                          if (!buttonText.trim()) return;
                          setDraft({ ...draft, buttons: [...draft.buttons, `${buttonType}:${buttonText.trim()}`] }); setButtonText('');
                        }}>Add</button></span></label>
                  </div>
                  {draft.buttons.length > 0 && <div className="wl-row wrap">{draft.buttons.map((btn, i) => (
                    <span className="wl-chip" key={i}>{btn} <button className="wl-link" onClick={() => setDraft({ ...draft, buttons: draft.buttons.filter((_, j) => j !== i) })}>✕</button></span>))}</div>}
                  <label>Footer<input value={draft.footer} placeholder="Reply STOP to opt out" onChange={e => setDraft({ ...draft, footer: e.target.value })} /></label>
                  {!actual && (draftCheck.approved
                    ? <div className="wl-ok">✓ Approval simulation: this template should be APPROVED.</div>
                    : <div className="wl-alert">Approval simulation — likely REJECTED:<ul className="wl-list">{draftCheck.reasons.map((r, i) => <li key={i}>{r}</li>)}</ul></div>)}
                  <button className="wl-btn primary" onClick={() => submitTemplate(draft)}>Save + submit for approval</button>
                </section>
                <section className="wl-card wl-phone-card">
                  <h3>Phone preview</h3>
                  <div className="wl-phone">
                    <div className="wl-phone-head"><span className="wl-avatar">{(ws.waba.display_name || 'K')[0]}</span>
                      <span><strong>{ws.waba.display_name || 'Your Business'}</strong><small>business account · simulated</small></span></div>
                    <div className="wl-chat-bg">
                      <div className="wl-bubble">
                        {draft.header_type === 'image' && <div className="wl-img-placeholder">IMAGE HEADER<br /><small>festive kurti photo (placeholder)</small></div>}
                        {draft.header_type === 'text' && draft.header_text && <strong className="wl-bubble-head">{draft.header_text}</strong>}
                        <p>{renderBody(draft) || 'Your message…'}</p>
                        {draft.footer && <small className="wl-bubble-footer">{draft.footer}</small>}
                        <small className="wl-bubble-time">7:02 PM ✓✓</small>
                      </div>
                      {draft.buttons.map((btn, i) => (
                        <div className="wl-bubble-btn" key={i}>{btn.split(':').slice(1).join(':') || btn}</div>))}
                    </div>
                  </div>
                  <p className="wl-muted">Category decides price + review strictness: marketing ₹0.86, utility/auth ₹0.15 per delivered message. Miscategorizing offers as utility gets templates rejected or reclassified.</p>
                </section>
              </div>
            </>
          )}

          {view === 'broadcast' && (
            <>
              <h2>Broadcast — template × segment, costed</h2>
              <section className="wl-card">
                <div className="wl-grid2">
                  <label>Approved template
                    <select value={ws.broadcast.template_name} onChange={e => upd(w => { w.broadcast.template_name = e.target.value; })}>
                      <option value="">Select template…</option>
                      {ws.templates.map(t => <option key={t.name} value={t.name}>{t.name} ({t.category}{isApproved(t) ? ', approved' : ', NOT approved'})</option>)}
                    </select></label>
                  <label>Segment size (people)
                    <input type="number" min={0} value={ws.broadcast.segment_size}
                      onChange={e => upd(w => { w.broadcast.segment_size = Math.max(0, Number(e.target.value) || 0); })} /></label>
                  <label>Send hour (0–23)
                    <input type="number" min={0} max={23} value={ws.broadcast.send_hour}
                      onChange={e => upd(w => { w.broadcast.send_hour = clamp(Number(e.target.value) || 0, 0, 23); })} /></label>
                  <label>Frequency per week
                    <input type="number" min={0} max={14} value={ws.broadcast.frequency_per_week}
                      onChange={e => upd(w => { w.broadcast.frequency_per_week = clamp(Number(e.target.value) || 0, 0, 14); })} /></label>
                </div>
                {toggle('Personalized ({{1}} = customer name)', ws.broadcast.personalized, v => upd(w => { w.broadcast.personalized = v; }))}
                <p>Cost estimate: <strong>{num(b.requested)} people × {b.costPer === 0.86 ? '₹0.86 marketing' : '₹0.15 utility/auth'} = {inr(b.requested * b.costPer)}</strong>
                  {' '}(charged per delivered message; simulated delivered cost {inr(b.cost)}). Segment: {ws.contacts.segment_name}, relevance {Math.round(ws.contacts.segment_relevance * 100)}%.</p>
                {b.noTemplate && <div className="wl-alert">Pick a template — broadcasts cannot be free-form.</div>}
                {b.notApproved && <div className="wl-alert">Template "{b.template?.name}" is not approved — submit it in Templates first. Sent = 0 until approved.</div>}
                {b.blockedByOptIn && <div className="wl-alert">Segment ({num(b.requested)}) exceeds opted-in contacts ({num(ws.contacts.opted_in)}) — extra people are not messaged.</div>}
                {b.blockedByTier && <div className="wl-alert">Segment exceeds your {q.tier} limit of {num(q.limit)}/day — raise quality/opt-ins to unlock the next tier.</div>}
                {ws.broadcast.frequency_per_week >= 7 && <div className="wl-alert">⛔ Daily marketing broadcasts = blocks + red quality. Cap at 2–3/week.</div>}
                <div className="wl-row">
                  <button className="wl-btn" onClick={() => upd(w => { w.broadcast.segment_size = w.contacts.segment_size; })}>Use Contacts segment ({num(ws.contacts.segment_size)})</button>
                  <button className="wl-btn primary" onClick={() => { if (b.sent > 0) markGuide('broadcastSent'); runServerSim(); }}>Send simulation</button>
                </div>
                {serverSim && <pre className="wl-pre">{JSON.stringify(serverSim, null, 1).slice(0, 1200)}</pre>}
              </section>
              <section className="wl-card">
                <h3>Send simulation funnel</h3>
                <div className="wl-funnel">
                  {[['Sent', b.sent], ['Delivered', b.delivered], ['Read', b.read], ['Replied', b.replied], ['Orders', b.orders]].map(([label, v]) => (
                    <div className="wl-funnel-row" key={label as string}>
                      <span>{label}</span>
                      <div className="wl-bar big"><i style={{ width: `${b.sent ? (v as number) / b.sent * 100 : 0}%` }} /></div>
                      <b>{num(v as number)}</b>
                    </div>))}
                </div>
                <div className="wl-kpis">
                  {kpi('Read rate', `${b.readPct.toFixed(0)}%`, 'of delivered')}
                  {kpi('Revenue', inr(b.revenue), `${b.orders} orders × ${inr(AOV)}`)}
                  {kpi('Message cost', inr(b.cost), `${b.costPer === 0.86 ? '₹0.86' : '₹0.15'} × delivered`)}
                  {kpi('Return on message spend', b.cost ? `${(b.revenue / b.cost).toFixed(1)}×` : '—')}
                  {kpi('Blocks (sim)', num(b.blocks), 'blocks hurt quality rating', b.blocks > 20)}
                </div>
              </section>
            </>
          )}

          {view === 'inbox' && (
            <>
              <h2>Inbox — the 24-hour window rules chat</h2>
              <div className="wl-inbox">
                <div className="wl-chat-list">
                  {chats.map(c => (
                    <button key={c.id} className={c.id === chat.id ? 'on' : ''} onClick={() => setActiveChat(c.id)}>
                      <span className="wl-avatar">{c.name[0]}</span>
                      <span className="wl-chat-meta"><strong>{c.name}</strong><small>{c.preview}</small>
                        <small className={c.windowHours > 0 ? 'wl-window-open' : 'wl-window-closed'}>
                          {c.windowHours > 0 ? `24h window: ${c.windowHours.toFixed(1)}h left` : 'Window expired — template only'}
                        </small></span>
                      <span className="wl-chip">{c.label}</span>
                    </button>))}
                </div>
                <div className="wl-chat-window">
                  <div className="wl-phone-head">
                    <span className="wl-avatar">{chat.name[0]}</span>
                    <span><strong>{chat.name}</strong>
                      <small className={chat.windowHours > 0 ? 'wl-window-open' : 'wl-window-closed'}>
                        {chat.windowHours > 0 ? `Free-form allowed · ${chat.windowHours.toFixed(1)}h left in 24h window` : '24h window EXPIRED · approved template required'}
                      </small></span>
                  </div>
                  <div className="wl-chat-bg grow">
                    {chat.messages.map((m, i) => (
                      <div key={i} className={`wl-bubble ${m.from === 'me' ? 'me' : ''} ${m.kind === 'catalog' ? 'catalog' : ''}`}>
                        {m.kind === 'catalog' && <div className="wl-img-placeholder">CATALOG<br /><small>cotton kurti photo (placeholder)</small></div>}
                        <p>{m.text}</p>
                        <small className="wl-bubble-time">{m.from === 'me' ? '✓✓' : ''}</small>
                      </div>))}
                  </div>
                  {chat.windowHours <= 0 && (
                    <div className="wl-alert">⚠ Template required: free-form messages are blocked outside the 24h window. Send an approved template to restart — the customer replying opens a new free 24h window.</div>)}
                  <div className="wl-row wrap">
                    {ws.inbox.quick_replies.map(qr => (
                      <button key={qr} className="wl-chip-btn" onClick={() => sendFreeForm(qr)}>{qr}</button>))}
                  </div>
                  <div className="wl-row">
                    <input value={chatText} placeholder={chat.windowHours > 0 ? 'Type a reply (free inside window)…' : 'Free-form blocked — use template below'}
                      onChange={e => setChatText(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter') sendFreeForm(chatText); }} />
                    <button className="wl-btn primary" onClick={() => sendFreeForm(chatText)}>Send</button>
                  </div>
                  <div className="wl-row wrap">
                    <select value={chatTemplate} onChange={e => setChatTemplate(e.target.value)} className="wl-inline-select">
                      {actual && <option value="">Select template…</option>}
                      {(actual ? ws.templates : [...ws.templates, ...LIBRARY.filter(l => !ws.templates.some(t => t.name === l.name))]).map(t =>
                        <option key={t.name} value={t.name}>{t.name}{isApproved(t) ? ' (approved)' : ' (not approved)'}</option>)}
                    </select>
                    <button className="wl-btn" onClick={sendChatTemplate}>Send template</button>
                    <button className="wl-btn" onClick={() => {
                      if (chat.windowHours <= 0) { setToast('Catalog send also needs an open window or a template'); return; }
                      pushMsg('Cotton Kurti — ₹999 (was ₹1,499) · Sizes S–XXL · Tap to order', 'catalog');
                      upd(w => { w.inbox.catalog_sent = true; w.inbox.replied_inside_window = true; });
                    }}>Send catalog product</button>
                    <button className="wl-btn" onClick={() => {
                      if (chat.windowHours <= 0) { setToast('Order/payment link needs an open window or a template'); return; }
                      pushMsg('Your order link: pay.example.in/kavya/KV-1042 (simulated) — UPI / card / COD', 'order');
                      upd(w => { w.inbox.order_link_sent = true; w.inbox.replied_inside_window = true; });
                    }}>Send order / payment link</button>
                  </div>
                  <div className="wl-grid2">
                    <label>Label
                      <select value={chat.label} onChange={e => {
                        setChats(prev => prev.map(c => c.id === chat.id ? { ...c, label: e.target.value } : c));
                        upd(w => { w.inbox.labels_used = true; });
                      }}>
                        {['hot-lead', 'support', 'cart', 'vip', 'inactive', 'paid'].map(l => <option key={l}>{l}</option>)}
                      </select></label>
                    <label>Assign to
                      <select value={chat.assignee} onChange={e => {
                        setChats(prev => prev.map(c => c.id === chat.id ? { ...c, assignee: e.target.value } : c));
                        upd(w => { w.inbox.labels_used = true; });
                      }}>
                        {['Unassigned', 'Me', 'Teammate A', 'Teammate B'].map(l => <option key={l}>{l}</option>)}
                      </select></label>
                  </div>
                </div>
              </div>
              <section className="wl-card">
                <h3>Quick replies ({ws.inbox.quick_replies.length} saved)</h3>
                <div className="wl-row">
                  <input value={newQuick} placeholder="e.g. Yes, size M is available" onChange={e => setNewQuick(e.target.value)} />
                  <button className="wl-btn" onClick={() => {
                    if (!newQuick.trim()) return;
                    upd(w => { w.inbox.quick_replies = [...w.inbox.quick_replies, newQuick.trim()]; }); setNewQuick('');
                  }}>Save quick reply</button>
                </div>
                {!actual && <div className="wl-row wrap">
                  {['Yes, size M is available', 'Free shipping this week', 'Store pickup in Coimbatore', 'COD available'].map(qr => (
                    <button key={qr} className="wl-btn small" onClick={() => upd(w => {
                      if (!w.inbox.quick_replies.includes(qr)) w.inbox.quick_replies.push(qr);
                    })}>+ {qr}</button>))}
                </div>}
                {ws.inbox.free_form_outside_window && (
                  <div className="wl-alert">⛔ A free-form message outside the 24h window is on record.
                    <button className="wl-btn small" onClick={() => { upd(w => { w.inbox.free_form_outside_window = false; }); setToast('Switched to template-only outside the window — violation cleared'); }}>
                      Fix: use approved templates outside window</button></div>)}
              </section>
            </>
          )}

          {view === 'flows' && (
            <>
              <h2>Flows — trigger → wait → condition → template</h2>
              <p className="wl-muted">Automations message at the right moment without manual work. Every flow needs a trigger, a wait, a condition (stop if they bought/replied) and an approved template.</p>
              {FLOW_DEFS.map(def => {
                const f = ws.flows[def.key]; const c = flowCompleteness(f); const r = simulateFlow(def.key, ws);
                return (
                  <section className="wl-card" key={def.key}>
                    <div className="wl-row-between">
                      <h3>{def.title}</h3>
                      {toggle('Enabled', f.enabled, v => upd(w => { w.flows[def.key].enabled = v; }))}
                    </div>
                    <p className="wl-muted">Trigger: {def.trigger}{actual ? '' : <> · Steps: trigger {c.trigger ? '✓' : '✗'} · wait {c.wait ? '✓' : '✗'} · condition {c.condition ? '✓' : '✗'} · template {c.template ? '✓' : '✗'}</>}
                      {f.enabled && <> · Sim: {num(r.entrants)} entrants → {r.orders} orders → {inr(r.revenue)}</>}</p>
                    <div className="wl-flow-steps">
                      {f.steps.length === 0 && <span className="wl-muted">No steps yet.</span>}
                      {f.steps.map((s, i) => (
                        <span key={i} className="wl-step">{s}
                          <button className="wl-link" onClick={() => upd(w => { w.flows[def.key].steps.splice(i, 1); })}>✕</button>
                          {i < f.steps.length - 1 && <span className="wl-arrow">→</span>}
                        </span>))}
                    </div>
                    <div className="wl-row wrap">
                      <select className="wl-inline-select" value={stepDraft[def.key] || 'wait:2 hours'}
                        onChange={e => setStepDraft({ ...stepDraft, [def.key]: e.target.value })}>
                        {['trigger:custom event', 'wait:2 hours', 'wait:1 day', 'condition:not purchased', 'condition:no reply', 'condition:opted in',
                          ...ws.templates.map(t => `template:${t.name}`), 'template:cart_reminder', 'template:welcome_offer'].map(s =>
                          <option key={s} value={s}>{s}</option>)}
                      </select>
                      <button className="wl-btn small" onClick={() => upd(w => { w.flows[def.key].steps.push(stepDraft[def.key] || 'wait:2 hours'); })}>Add step</button>
                      {!actual && <button className="wl-btn small" onClick={() => upd(w => {
                        w.flows[def.key] = { enabled: true, steps: clone(def.recommended) };
                      })}>Load recommended steps + enable</button>}
                    </div>
                  </section>
                );
              })}
            </>
          )}

          {view === 'grow' && (
            <>
              <h2>Grow — click-to-WhatsApp + opt-in</h2>
              <section className="wl-card">
                <h3>Click-to-WhatsApp ad (concept — build the ad in AdLab, Module 06)</h3>
                <p className="wl-muted">In AdLab you create the ad with a "Send WhatsApp message" button; tapping it opens a chat here. The customer's first message opens a free 24h window and counts as opt-in to reply — marketing later still needs clear consent.</p>
                <div className="wl-grid2">
                  <label>Ad budget (₹)<input type="number" min={0} value={ws.grow.ctwa_budget}
                    onChange={e => upd(w => { w.grow.ctwa_budget = Math.max(0, Number(e.target.value) || 0); })} /></label>
                  <label>Ad headline<input value={ws.grow.ctwa_headline} placeholder="Festive kurtis from ₹999 — chat to order"
                    onChange={e => upd(w => { w.grow.ctwa_headline = e.target.value; })} /></label>
                </div>
                <div className="wl-kpis">
                  {kpi('Ad clicks (sim)', num(sim.grow.clicks), '≈₹18/click')}
                  {kpi('Chats started', num(sim.grow.conversations), '35% of clicks')}
                  {kpi('Leads / opt-ins', num(sim.grow.leads), 'incl. form + QR')}
                  {kpi('Orders (sim)', num(sim.grow.orders), inr(sim.grow.revenue))}
                </div>
              </section>
              <div className="wl-split">
                <section className="wl-card">
                  <h3>Opt-in form &amp; link builder</h3>
                  {toggle('Opt-in form ON (unticked consent checkbox)', ws.grow.opt_in_form,
                    v => upd(w => { w.grow.opt_in_form = v; }),
                    '"Yes, message me offers on WhatsApp. Reply STOP anytime." — unticked by default (DPDP).')}
                  <label>Opt-in link<input value={ws.grow.qr_link} placeholder="chat.example.in/kavya?src=store-qr"
                    onChange={e => upd(w => { w.grow.qr_link = e.target.value; })} /></label>
                  <div className="wl-row wrap">
                    {['store-qr', 'instagram-bio', 'checkout', 'packaging'].map(src => (
                      <button key={src} className="wl-btn small" onClick={() => upd(w => { w.grow.qr_link = `chat.example.in/kavya?src=${src}`; })}>
                        Generate: {src}</button>))}
                  </div>
                  <p className="wl-muted">Track the source (src=) so you know whether store QR, bio link or checkout grows the list cheapest.</p>
                </section>
                <section className="wl-card wl-qr-card">
                  <h3>QR placeholder</h3>
                  <div className="wl-qr" aria-label="Simulated QR code placeholder">
                    {Array.from({ length: 81 }, (_, i) => <i key={i} className={(i * 37 + (ws.grow.qr_link.length * 13)) % 5 < 2 ? 'on' : ''} />)}
                  </div>
                  <p className="wl-muted">{ws.grow.qr_link || 'Generate a link to preview the QR'}<br />Print at billing counter: "Scan to get offers on chat".</p>
                </section>
              </div>
            </>
          )}

          {view === 'quality' && (
            <>
              <h2>Quality — protect the number</h2>
              <div className="wl-kpis">
                {kpi('Quality rating', hasWork ? q.rating.toUpperCase() : '—', hasWork ? `${q.score}/100` : 'not set up yet', hasWork && q.rating !== 'green')}
                {kpi('Messaging tier', q.tier, `${num(q.limit)} business-initiated / 24h`)}
                {kpi('Blocks (last broadcast sim)', num(b.blocks), 'blocks are the #1 quality killer', b.blocks > 20)}
                {kpi('Critical failures', String(sim.crit.length), sim.crit.length ? 'fix before sending' : 'clean', sim.crit.length > 0)}
              </div>
              <section className="wl-card">
                <h3>Quality meter</h3>
                <div className="wl-meter">
                  <i className="red" /><i className="yellow" /><i className="green" />
                  <b style={{ left: `${q.score}%` }} />
                </div>
                <div className="wl-row-between"><small>RED &lt;50 · tier cut</small><small>YELLOW 50–74</small><small>GREEN 75+ · tiers unlock</small></div>
                <h3>Tier progress</h3>
                <div className="wl-bar big"><i style={{ width: `${clamp(Math.log10(q.limit / 250) / Math.log10(100000 / 250) * 100, 4, 100)}%` }} /></div>
                <p className="wl-muted">Starter 250/day → Tier 1: 1,000 → Tier 2: 10,000 → Tier 3: 100,000. Tiers rise with verification, opted-in volume and sustained GREEN quality — and fall fast on blocks.</p>
                {!actual && (q.reasons.length > 0
                  ? <><h3>What is hurting quality</h3><ul className="wl-list">{q.reasons.map((r, i) => <li key={i}>{r}</li>)}</ul></>
                  : <div className="wl-ok">✓ No quality problems detected. Keep segments relevant and frequency capped.</div>)}
              </section>
              <section className="wl-card">
                <h3>Policy checklist</h3>
                {toggle('Opted-in contacts only (no bought/scraped list)', !ws.contacts.bought_list,
                  v => upd(w => { w.contacts.bought_list = !v; if (v && /bought/i.test(w.contacts.opt_in_source)) w.contacts.opt_in_source = 'Checkout checkbox (unticked)'; }))}
                {toggle('Opt-outs honored immediately (STOP = suppress)', ws.compliance.opt_out_honored,
                  v => upd(w => { w.compliance.opt_out_honored = v; w.contacts.opt_out_honored = v; }))}
                {toggle('Template-only outside the 24h window', !ws.inbox.free_form_outside_window,
                  v => upd(w => { w.inbox.free_form_outside_window = !v; }))}
                {toggle('Marketing templates carry an opt-out footer', ws.templates.some(t => t.category === 'marketing' && hasOptOut(t)),
                  v => { if (v) setView('templates'); }, 'Fix in Templates: footer "Reply STOP to opt out".')}
                <label>Frequency cap (marketing broadcasts per week, max)
                  <input type="number" min={0} max={14} value={ws.compliance.frequency_cap}
                    onChange={e => upd(w => { w.compliance.frequency_cap = clamp(Number(e.target.value) || 0, 0, 14); })} />
                  <small>Healthy cap: 2–3/week to a relevant segment. Current broadcast frequency: {ws.broadcast.frequency_per_week}/week.</small></label>
                {ws.broadcast.frequency_per_week > Math.max(ws.compliance.frequency_cap, 0) && ws.compliance.frequency_cap > 0 &&
                  <div className="wl-alert">Broadcast frequency ({ws.broadcast.frequency_per_week}/week) exceeds your own cap ({ws.compliance.frequency_cap}/week) — lower it in Broadcast.</div>}
                {!actual && sim.crit.length > 0 && <div className="wl-alert">⛔ Critical failures:{sim.crit.map(c => <div key={c.key}><strong>{c.label}.</strong> {c.fix}</div>)}</div>}
              </section>
            </>
          )}

          {!actual && view === 'tasks' && (
            <>
              <h2>Student tasks — 10 missions, 870 XP</h2>
              <p className="wl-muted">Sequential unlock: pass a task (70+, every critical criterion, zero critical failures; capstone 85+) to open the next. Starting a task loads its starter workspace. Guided shows hints; Independent is from scratch. Drafts save in this browser.</p>
              {grade && (
                <section className={`wl-card ${grade.passed ? 'wl-pass' : 'wl-fail'}`}>
                  <h3>{grade.passed ? '✓ Passed' : '✗ Not yet'} — Task {grade.task_id}: {grade.score}/100 {grade.passed && `(+${grade.xp_earned} XP)`}</h3>
                  <p>{grade.feedback}</p>
                  <ul className="wl-checklist">
                    {grade.criteria_results.map(c => (
                      <li key={c.key} className={c.met ? 'met' : ''}>
                        <span>{c.met ? '✓' : '○'}</span> {c.label}<small> target {c.target} · achieved {c.achieved}</small>
                        {!c.met && c.feedback && <em> {c.feedback}</em>}
                      </li>))}
                  </ul>
                  {!!grade.critical_failures?.length && <div className="wl-alert">Critical: {grade.critical_failures.map(c => c.label).join(' · ')}</div>}
                  {grade.passed && grade.next_task_id && (
                    <button className="wl-btn primary" onClick={() => {
                      const next = tasks.find(t => t.id === grade.next_task_id);
                      if (next) startTask(next);
                    }}>Start Task {grade.next_task_id}</button>)}
                </section>
              )}
              <div className="wl-task-grid">
                {tasks.map(t => {
                  const passed = isPassed(t); const unlocked = isUnlocked(t);
                  return (
                    <section key={t.id} className={`wl-card wl-task-card${passed ? ' passed' : ''}${!unlocked ? ' locked' : ''}`}>
                      <div className="wl-row-between"><strong>Task {t.id}</strong><span className="wl-chip">+{t.xp} XP</span></div>
                      <h3>{t.title}</h3>
                      <p className="wl-muted">{t.brief}</p>
                      <p><small>{passed ? '✓ Passed' : unlocked ? 'Unlocked' : `🔒 Pass Task ${t.id - 1} first`} · starts in {t.section}</small></p>
                      <button className="wl-btn primary" disabled={!unlocked} onClick={() => startTask(t)}>
                        {passed ? 'Replay task' : 'Start task'}</button>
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
