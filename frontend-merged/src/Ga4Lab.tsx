import { useEffect, useMemo, useRef, useState } from 'react';
import { api, post } from './api';
import { emitScenarioProgress, type ScenarioContext } from './scenario-contract';
import './ga4lab.css';

/* GA4 Lab — Analytics Simulator.
   Workflow inspired by a real analytics console; branding, name and all
   data are our own SIMULATED educational material. No Google logo/assets.
   Backend contract (parallel build): GET /simulators/ga4lab/scenario/,
   GET /simulators/ga4lab/tasks/, POST /simulators/ga4lab/tasks/grade/.
   API is tried first; on any failure a local seeded dataset mirroring the
   same truths is used seamlessly, including local grading. */

type View = 'home' | 'reports' | 'realtime' | 'acquisition' | 'engagement' | 'monetisation'
  | 'retention' | 'demographics' | 'explore' | 'debug' | 'admin' | 'tasks';
type Mode = 'guided' | 'independent';
type Answers = Record<string, string | boolean>;

interface Channel {
  name: string; source: string; medium: string; sessions: number; users: number;
  engagedRate: number; purchases: number; cost?: number; campaign: string;
}
interface Audience { name: string; includeEvent: string; excludeEvent: string; days: number; estUsers: number }
interface GradeCtx {
  keyEvents: Record<string, boolean>; audiences: Audience[]; funnelSteps: string[];
  realtimeVerified: boolean; exploration: { dimension: string; metric: string } | null;
}
interface Criterion {
  key: string; label: string; target: string;
  check: (a: Answers, ctx: GradeCtx) => boolean;
  achieved: (a: Answers, ctx: GradeCtx) => string;
}
interface Field {
  key: string; label: string; type: 'select' | 'toggle' | 'number' | 'text' | 'textarea';
  options?: string[]; placeholder?: string;
}
interface TaskDef {
  id: number; title: string; xp: number; brief: string; checklist: string[];
  hint: string; goTo?: View; goLabel?: string; fields: Field[]; criteria: Criterion[];
}
interface TaskResult { score: number; passed: boolean; xpEarned: number; rows: { label: string; target: string; achieved: string; ok: boolean }[] }

const AOV = 1499;
const inr = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');
const num = (n: number) => Math.round(n).toLocaleString('en-IN');
const pct = (n: number, d = 1) => n.toFixed(d) + '%';

/* ---- Local seeded dataset (30 days, Kavya Clothing — fictional) ---- */
const CHANNELS: Channel[] = [
  { name: 'Organic Search', source: 'google', medium: 'organic', sessions: 12050, users: 9881, engagedRate: 57, purchases: 346, campaign: '(organic)' },
  { name: 'Paid Search', source: 'google', medium: 'cpc', sessions: 10400, users: 8528, engagedRate: 61, purchases: 442, cost: 295013, campaign: 'Search - Kurtis Core' },
  { name: 'Organic Social', source: 'instagram', medium: 'organic_social', sessions: 6570, users: 5388, engagedRate: 76, purchases: 47, cost: 59131, campaign: 'Reels - Festive Looks' },
  { name: 'Direct', source: '(direct)', medium: '(none)', sessions: 5030, users: 4124, engagedRate: 54, purchases: 122, campaign: '(direct)' },
  { name: 'WhatsApp Referral', source: 'whatsapp', medium: 'referral', sessions: 2694, users: 2209, engagedRate: 65, purchases: 73, cost: 59266, campaign: 'WhatsApp - Repeat Buyers' },
  { name: 'Email', source: 'newsletter', medium: 'email', sessions: 1931, users: 1583, engagedRate: 63, purchases: 69, cost: 57933, campaign: 'Email - New Collection' },
];
const CAMPAIGNS = [
  { campaign: 'Search - Kurtis Core', channel: 'Paid Search', sessions: 5720, purchases: 287, cost: 149128 },
  { campaign: 'Search - Saree Generic', channel: 'Paid Search', sessions: 4680, purchases: 155, cost: 145886 },
  { campaign: 'Reels - Festive Looks', channel: 'Organic Social', sessions: 6570, purchases: 47, cost: 59131 },
  { campaign: 'WhatsApp - Repeat Buyers', channel: 'WhatsApp Referral', sessions: 2694, purchases: 73, cost: 59266 },
  { campaign: 'Email - New Collection', channel: 'Email', sessions: 1931, purchases: 69, cost: 57933 },
];
const EVENTS = [
  { name: 'page_view', count: 123760, users: 31713 }, { name: 'session_start', count: 38675, users: 31713 },
  { name: 'scroll', count: 21400, users: 16900 }, { name: 'view_item', count: 21271, users: 18293 },
  { name: 'search', count: 3120, users: 2680 }, { name: 'click_whatsapp', count: 1890, users: 1640 },
  { name: 'add_to_cart', count: 11602, users: 9978 }, { name: 'begin_checkout', count: 2901, users: 2495 },
  { name: 'sign_up', count: 840, users: 815 }, { name: 'purchase', count: 1098, users: 1098 },
];
const eventCount = (n: string) => EVENTS.find(e => e.name === n)?.count ?? 0;
const PAGES = [
  { path: '/', title: 'Kavya Clothing — Home', views: 28400, users: 19800, engTime: '1m 12s' },
  { path: '/collections/kurtis', title: 'Kurtis Collection', views: 19200, users: 14100, engTime: '1m 48s' },
  { path: '/products/cotton-kurti', title: 'Cotton Kurti — Product', views: 15800, users: 11200, engTime: '2m 05s' },
  { path: '/sale', title: 'Festive Sale', views: 9400, users: 7300, engTime: '0m 58s' },
  { path: '/cart', title: 'Your Cart', views: 6100, users: 5200, engTime: '0m 44s' },
  { path: '/checkout', title: 'Checkout', views: 2400, users: 1980, engTime: '1m 31s' },
];
const PRODUCTS = [
  { name: 'Cotton Kurti — Maroon', views: 6200, carts: 1980, purchases: 248, price: 1499 },
  { name: 'Anarkali Kurti — Teal', views: 4800, carts: 1420, purchases: 176, price: 1999 },
  { name: 'Office Wear Kurti — Indigo', views: 3900, carts: 1010, purchases: 132, price: 1299 },
  { name: 'Festive Kurti — Mustard', views: 3500, carts: 1110, purchases: 113, price: 1699 },
];
const DEVICES = [
  { name: 'Mobile', sessions: 26326, purchases: 464, engagedRate: 59 },
  { name: 'Desktop', sessions: 10031, purchases: 564, engagedRate: 68 },
  { name: 'Tablet', sessions: 2318, purchases: 71, engagedRate: 63 },
];
const CITIES = [
  { name: 'Coimbatore', sessions: 13172, purchases: 424 }, { name: 'Chennai', sessions: 8494, purchases: 238 },
  { name: 'Bengaluru', sessions: 6959, purchases: 186 }, { name: 'Madurai', sessions: 5400, purchases: 136 },
  { name: 'Kochi', sessions: 4650, purchases: 115 },
];
const BROWSERS = [
  { name: 'Chrome', share: 62 }, { name: 'Safari', share: 18 }, { name: 'Samsung Internet', share: 9 },
  { name: 'Edge', share: 6 }, { name: 'Firefox', share: 3 }, { name: 'Other', share: 2 },
];
const COHORTS = [
  { cohort: 'Week of 1 Sep', users: 5120, weeks: [100, 18, 11, 8, 6] },
  { cohort: 'Week of 8 Sep', users: 5480, weeks: [100, 19, 12, 8, 0] },
  { cohort: 'Week of 15 Sep', users: 5910, weeks: [100, 21, 13, 0, 0] },
  { cohort: 'Week of 22 Sep', users: 6340, weeks: [100, 22, 0, 0, 0] },
  { cohort: 'Week of 29 Sep', users: 6020, weeks: [100, 0, 0, 0, 0] },
];
const FUNNEL_EVENTS = ['page_view', 'view_item', 'add_to_cart', 'begin_checkout', 'purchase'];
const KEY_EVENT_NAMES = ['purchase', 'add_to_cart', 'begin_checkout', 'sign_up', 'click_whatsapp'];

/* Deterministic 30-day trend; CPA rises in the last 7 days (anomaly). */
function seeded(seed: number) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
const DAILY = (() => {
  const rnd = seeded(42);
  return Array.from({ length: 30 }, (_, i) => {
    const weekend = [5, 6, 12, 13, 19, 20, 26, 27].includes(i) ? 1.22 : 1;
    const sessions = Math.round((1120 + i * 11) * weekend * (0.92 + rnd() * 0.16));
    const purchases = Math.round(sessions * 0.0284 * (0.9 + rnd() * 0.2));
    const cpa = i >= 23 ? 602 + (i - 22) * 40 + rnd() * 18 : 590 + rnd() * 30;
    return { day: i + 1, sessions, purchases, revenue: purchases * AOV, cpa: Math.round(cpa) };
  });
})();

const sel = (key: string, label: string, options: string[]): Field => ({ key, label, type: 'select', options });
const CHANNEL_OPTS = CHANNELS.map(c => c.name);
const eq = (key: string, label: string, target: string, want: string): Criterion => ({
  key, label, target, check: a => String(a[key] ?? '') === want,
  achieved: a => String(a[key] ?? '—') || '—',
});
const numNear = (key: string, label: string, target: string, want: number, tol: number): Criterion => ({
  key, label, target,
  check: a => Math.abs(parseFloat(String(a[key] ?? '')) - want) <= tol,
  achieved: a => String(a[key] ?? '—') || '—',
});

/* Map UI field names to backend canonical answer shapes (ga4lab_tasks.py). */
function backendAnswers(taskId: number, a: Answers, ctx: GradeCtx): Record<string, unknown> {
  const num = (v: unknown) => parseFloat(String(v ?? '').replace(/[^0-9.]/g, ''));
  switch (taskId) {
    case 1: return { channel: a.channel, metric: 'sessions' };
    case 2: return { channel: a.channel, roas: num(a.roas) };
    case 3: {
      const marked = Object.entries(ctx.keyEvents).filter(([, on]) => on).map(([k]) => k);
      if (a.markPurchase && !marked.includes('purchase')) marked.push('purchase');
      return { key_events: marked };
    }
    case 4: return { audience: { name: 'Carted, no purchase — 30d', include: [a.include], exclude: [a.exclude], membership_days: num(a.days) } };
    case 5: {
      const [from, to] = String(a.step ?? '').split(' → ');
      return { from_step: from, to_step: to, drop_pct: num(a.drop) };
    }
    case 6: return { device: a.device, cause: a.fix, evidence_metric: 'conversion rate: mobile 1.76% vs desktop 5.62%' };
    case 7: return { campaign: a.campaign, cpa: num(a.cpa) };
    case 8: return { realtime_checked: !!(ctx.realtimeVerified || a.verified || a.seen), event_name: a.event };
    case 9: {
      const dims: Record<string, string> = { 'Device category': 'device_category', 'Session source / medium': 'source_medium', 'City': 'city', 'Browser': 'browser' };
      const mets: Record<string, string> = { 'Sessions': 'sessions', 'Purchase conversion rate': 'conversion_rate', 'Engaged sessions': 'engaged_sessions', 'Event count': 'event_count' };
      return { exploration: { dimensions: [dims[String(a.dimension)] ?? a.dimension], metrics: [mets[String(a.metric)] ?? a.metric] } };
    }
    case 10: return { report: { finding: `Paid Search earns the best ROAS. ${a.summary ?? ''}`,
      evidence_metric: `ROAS ${a.roas} on Paid Search spend, CPA ${a.cpa}`,
      recommendation: a.recommendation, roas: num(a.roas),
      utm: { source: a.utmSource, medium: a.utmMedium, campaign: a.utmCampaign } } };
    default: return a;
  }
}

const TASKS: TaskDef[] = [
  {
    id: 1, title: 'Find the top traffic source', xp: 50, goTo: 'acquisition', goLabel: 'Open Acquisition',
    brief: 'The client asks: “Where does most of our website traffic come from?” Use the Acquisition report to answer with evidence.',
    checklist: ['Open Acquisition', 'Compare sessions by channel', 'Note the top source / medium'],
    hint: 'Sort by sessions — the channel with 12,050 sessions in 30 days is the answer. Its source/medium looks like google / organic.',
    fields: [sel('channel', 'Top channel by sessions', CHANNEL_OPTS),
      sel('sourceMedium', 'Its source / medium', ['google / organic', 'google / cpc', '(direct) / (none)', 'instagram / organic_social']),
      sel('sessions', 'Approx. sessions (30 days)', ['Under 2,000', '2,000–6,000', '6,000–10,000', 'Over 10,000'])],
    criteria: [eq('channel', 'Top channel', 'Organic Search', 'Organic Search'),
      eq('sourceMedium', 'Source / medium', 'google / organic', 'google / organic'),
      eq('sessions', 'Session volume', 'Over 10,000', 'Over 10,000')],
  },
  {
    id: 2, title: 'Find the best ROAS channel', xp: 60, goTo: 'acquisition', goLabel: 'Open Acquisition',
    brief: 'Paid spend must earn its keep. Which paid channel returns the most revenue per rupee spent, and what should the client do?',
    checklist: ['Check revenue vs cost per paid channel', 'Compute ROAS = revenue ÷ cost', 'Recommend a budget action'],
    hint: 'Paid Search: 442 purchases × ₹1,499 = ₹6,62,558 revenue on ₹2,95,013 cost — ROAS about 2.25.',
    fields: [sel('channel', 'Best ROAS channel', CHANNEL_OPTS),
      sel('roas', 'Its ROAS is about', ['0.8', '1.5', '2.25', '3.5', '6.0']),
      sel('action', 'Recommended action', ['Stop it immediately', 'Protect budget and scale carefully', 'Ignore it, traffic is enough', 'Double budget overnight'])],
    criteria: [eq('channel', 'Best ROAS channel', 'Paid Search', 'Paid Search'),
      eq('roas', 'ROAS estimate', '≈ 2.25', '2.25'),
      eq('action', 'Budget action', 'Protect budget and scale carefully', 'Protect budget and scale carefully')],
  },
  {
    id: 3, title: 'Mark purchase as a key event', xp: 60, goTo: 'admin', goLabel: 'Open Admin',
    brief: 'Purchases are the money event. Mark “purchase” as a key event so it is counted as a conversion everywhere.',
    checklist: ['Open Admin → Key events', 'Toggle purchase ON', 'Confirm why it matters'],
    hint: 'Admin → Key events → switch purchase on. Key events feed conversion reports and ad optimisation.',
    fields: [{ key: 'markPurchase', label: 'Mark purchase as a key event', type: 'toggle' },
      sel('why', 'Why mark it?', ['It looks nice in reports', 'It is the revenue event we optimise towards', 'It increases traffic automatically']),
      { key: 'verified', label: 'I verified purchase appears in DebugView / Engagement', type: 'toggle' }],
    criteria: [
      { key: 'marked', label: 'Purchase marked as key event', target: 'ON', check: (a, c) => !!c.keyEvents.purchase || a.markPurchase === true, achieved: (a, c) => (c.keyEvents.purchase || a.markPurchase) ? 'ON' : 'OFF' },
      eq('why', 'Reason', 'Revenue event we optimise towards', 'It is the revenue event we optimise towards'),
      { key: 'verified', label: 'Verified in reports', target: 'Yes', check: a => a.verified === true, achieved: a => a.verified ? 'Yes' : 'No' }],
  },
  {
    id: 4, title: 'Build a remarketing audience', xp: 80, goTo: 'admin', goLabel: 'Open Admin audiences',
    brief: 'Many shoppers add to cart but never buy. Build an audience of cart-adders who have NOT purchased, for remarketing.',
    checklist: ['Include: add_to_cart', 'Exclude: purchase', 'Membership: 30 days', 'Create the audience'],
    hint: 'Include add_to_cart, exclude purchase, 30-day membership. Then press “Create audience” below.',
    fields: [sel('include', 'Include users who did', ['page_view', 'view_item', 'add_to_cart', 'purchase']),
      sel('exclude', 'Exclude users who did', ['page_view', 'add_to_cart', 'purchase', 'sign_up']),
      sel('days', 'Membership duration', ['7 days', '30 days', '90 days', '540 days'])],
    criteria: [eq('include', 'Include condition', 'add_to_cart', 'add_to_cart'),
      eq('exclude', 'Exclude condition', 'purchase', 'purchase'),
      eq('days', 'Membership', '30 days', '30 days'),
      { key: 'created', label: 'Audience created', target: 'Created', check: (a, c) => a.created === true || c.audiences.some(x => x.includeEvent === 'add_to_cart' && x.excludeEvent === 'purchase'), achieved: (a, c) => (a.created || c.audiences.length) ? 'Created' : 'Not created' }],
  },
  {
    id: 5, title: 'Find the funnel drop-off', xp: 70, goTo: 'explore', goLabel: 'Open Explore funnel',
    brief: 'Build the shopping funnel (view_item → add_to_cart → begin_checkout → purchase) and find where shoppers drop the most.',
    checklist: ['Open Explore', 'Build the 4-step funnel', 'Find the biggest % drop', 'Suggest a fix'],
    hint: 'add_to_cart 11,602 → begin_checkout 2,901 is a 75% drop — the biggest leak.',
    fields: [sel('step', 'Biggest drop-off step', ['view_item → add_to_cart', 'add_to_cart → begin_checkout', 'begin_checkout → purchase']),
      sel('drop', 'Approx. drop at that step', ['20%', '40%', '55%', '75%', '90%']),
      sel('fix', 'Best first fix', ['More Instagram posts', 'Reduce checkout friction (show shipping early, guest checkout, COD)', 'Change the logo', 'Increase ad budget'])],
    criteria: [eq('step', 'Drop-off step', 'add_to_cart → begin_checkout', 'add_to_cart → begin_checkout'),
      eq('drop', 'Drop estimate', '≈ 75%', '75%'),
      eq('fix', 'Fix', 'Reduce checkout friction', 'Reduce checkout friction (show shipping early, guest checkout, COD)')],
  },
  {
    id: 6, title: 'Diagnose the mobile problem', xp: 100, goTo: 'demographics', goLabel: 'Open Demographics / Tech',
    brief: 'Most sessions are mobile, yet sales lag. Diagnose the device gap and recommend a fix.',
    checklist: ['Compare mobile vs desktop sessions', 'Compare conversion rates', 'Recommend a mobile fix'],
    hint: 'Mobile = 68% of sessions but converts 1.76% vs desktop 5.62%. Fix mobile checkout speed / sticky add-to-cart.',
    fields: [sel('device', 'Device with most sessions but weak conversion', ['Desktop', 'Mobile', 'Tablet']),
      sel('share', 'Its share of sessions is about', ['25%', '45%', '68%', '90%']),
      sel('fix', 'Best fix', ['Stop mobile ads', 'Speed up mobile pages + sticky add-to-cart + simpler checkout', 'Only sell on desktop', 'Add more popups'])],
    criteria: [eq('device', 'Problem device', 'Mobile', 'Mobile'),
      eq('share', 'Mobile session share', '≈ 68%', '68%'),
      eq('fix', 'Mobile fix', 'Speed + sticky ATC + simpler checkout', 'Speed up mobile pages + sticky add-to-cart + simpler checkout')],
  },
  {
    id: 7, title: 'Compare campaigns & spot the anomaly', xp: 80, goTo: 'acquisition', goLabel: 'Open Acquisition campaigns',
    brief: 'Compare the two Search campaigns: which has the better (lower) CPA? Also check the trend — something changed in the last 7 days.',
    checklist: ['Rank campaigns by revenue', 'Check the CPA trend', 'Choose a response'],
    hint: 'Search - Kurtis Core: ₹1,49,128 ÷ 287 orders ≈ ₹520 CPA, vs Saree Generic ≈ ₹941. Paid Search CPA rose ~46% in the last 7 days.',
    fields: [sel('campaign', 'Lower-CPA Search campaign', CAMPAIGNS.map(c => c.campaign)),
      sel('cpa', 'Its CPA is about', ['₹220', '₹520', '₹941', '₹1,258']),
      sel('anomaly', 'What changed recently?', ['Traffic stopped', 'CPA rising in the last 7 days', 'Email list grew', 'Nothing changed']),
      sel('action', 'Best response', ['Ignore it', 'Audit search terms / bids / landing page before scaling', 'Delete all campaigns', 'Triple the budget'])],
    criteria: [eq('campaign', 'Lower-CPA campaign', 'Search - Kurtis Core', 'Search - Kurtis Core'),
      eq('cpa', 'CPA estimate', '≈ ₹520', '₹520'),
      eq('anomaly', 'Anomaly', 'CPA rising, last 7 days', 'CPA rising in the last 7 days'),
      eq('action', 'Response', 'Audit before scaling', 'Audit search terms / bids / landing page before scaling')],
  },
  {
    id: 8, title: 'Verify tracking in Realtime', xp: 60, goTo: 'realtime', goLabel: 'Open Realtime',
    brief: 'Before trusting reports, verify events fire live. Open Realtime, send a test purchase, and confirm it appears.',
    checklist: ['Open Realtime', 'Send a test purchase event', 'Press “Verify purchase event” when it appears'],
    hint: 'In Realtime: “Send test purchase”, watch the feed, then “Verify purchase event”.',
    fields: [sel('event', 'Event you verified live', ['page_view', 'scroll', 'purchase', 'session_start']),
      { key: 'seen', label: 'I saw it appear in the live feed', type: 'toggle' }],
    criteria: [
      { key: 'verified', label: 'Realtime verification done', target: 'Verified', check: (a, c) => c.realtimeVerified || a.verified === true, achieved: (a, c) => (c.realtimeVerified || a.verified) ? 'Verified' : 'Not verified' },
      eq('event', 'Verified event', 'purchase', 'purchase'),
      { key: 'seen', label: 'Seen in live feed', target: 'Yes', check: a => a.seen === true, achieved: a => a.seen ? 'Yes' : 'No' }],
  },
  {
    id: 9, title: 'Build a custom exploration', xp: 80, goTo: 'explore', goLabel: 'Open Explore',
    brief: 'Standard reports are not enough. Build a free-form exploration: Device category × Purchase conversion rate, and read the insight.',
    checklist: ['Open Explore → Custom exploration', 'Dimension: Device category', 'Metric: Purchase conversion rate', 'Build it and read the result'],
    hint: 'Dimension = Device category, metric = Purchase conversion rate. Desktop converts about triple mobile.',
    fields: [sel('dimension', 'Dimension', ['Device category', 'Session source / medium', 'City', 'Browser']),
      sel('metric', 'Metric', ['Sessions', 'Purchase conversion rate', 'Engaged sessions', 'Event count']),
      sel('insight', 'Insight from the table', ['Tablet converts best', 'Desktop converts about triple mobile', 'All devices convert equally'])],
    criteria: [eq('dimension', 'Dimension', 'Device category', 'Device category'),
      eq('metric', 'Metric', 'Purchase conversion rate', 'Purchase conversion rate'),
      { key: 'built', label: 'Exploration built', target: 'Built', check: (a, c) => a.built === true || !!c.exploration, achieved: (a, c) => (a.built || c.exploration) ? 'Built' : 'Not built' },
      eq('insight', 'Insight', 'Desktop ≈ 3× mobile', 'Desktop converts about triple mobile')],
  },
  {
    id: 10, title: 'Client insight report + UTM builder', xp: 230, goTo: 'home', goLabel: 'Review Home snapshot',
    brief: 'Final task (pass ≥85): write the client summary from the data — Paid Search revenue ₹6,62,558 on spend ₹2,95,013, 442 orders. Build the UTM link for the next Google CPC festive sale campaign.',
    checklist: ['Compute Paid Search ROAS and CPA from Acquisition', 'Build UTM: google / cpc / festive_sale', 'Write a 2–3 line insight naming Paid Search ROAS + recommendation'],
    hint: 'ROAS = 6,62,558 ÷ 2,95,013 ≈ 2.25. CPA = 2,95,013 ÷ 442 ≈ ₹667. UTM source google, medium cpc, campaign festive_sale.',
    fields: [{ key: 'roas', label: 'Paid Search ROAS (₹6,62,558 ÷ ₹2,95,013)', type: 'number', placeholder: 'e.g. 2.25' },
      { key: 'cpa', label: 'Paid Search CPA in ₹ (₹2,95,013 ÷ 442 orders)', type: 'number', placeholder: 'e.g. 667' },
      { key: 'utmSource', label: 'UTM source', type: 'text', placeholder: 'google' },
      { key: 'utmMedium', label: 'UTM medium', type: 'text', placeholder: 'cpc' },
      { key: 'utmCampaign', label: 'UTM campaign', type: 'text', placeholder: 'festive_sale' },
      sel('recommendation', 'Headline recommendation', ['Stop all marketing', 'Scale Paid Search carefully + fix mobile checkout funnel', 'Post more reels only', 'Wait and do nothing']),
      { key: 'summary', label: 'Client insight summary (2–3 lines)', type: 'textarea', placeholder: 'Paid Search earns the best ROAS at 2.25 (₹6,62,558 revenue); CPA is rising, so shift budget carefully…' }],
    criteria: [numNear('roas', 'ROAS math', '2.25', 2.25, 0.23), numNear('cpa', 'CPA math', '₹667', 667, 67),
      { key: 'utm', label: 'UTM parameters', target: 'google / cpc / festive_sale', check: a => String(a.utmSource).trim().toLowerCase() === 'google' && String(a.utmMedium).trim().toLowerCase() === 'cpc' && String(a.utmCampaign).trim().toLowerCase() === 'festive_sale', achieved: a => `${a.utmSource || '—'} / ${a.utmMedium || '—'} / ${a.utmCampaign || '—'}` },
      eq('recommendation', 'Recommendation', 'Scale Paid Search + fix mobile funnel', 'Scale Paid Search carefully + fix mobile checkout funnel'),
      { key: 'summary', label: 'Written insight', target: '≥ 40 characters', check: a => String(a.summary ?? '').trim().length >= 40, achieved: a => `${String(a.summary ?? '').trim().length} characters` }],
  },
];

/* ---- small shared pieces ---- */
function Delta({ v }: { v: number }) {
  return <span className={'gl-delta ' + (v >= 0 ? 'up' : 'down')}>{v >= 0 ? '▲' : '▼'} {Math.abs(v).toFixed(1)}%</span>;
}
function Kpi({ label, value, sub, delta }: { label: string; value: string; sub?: string; delta?: number }) {
  return <div className="gl-kpi"><span>{label}</span><strong>{value}</strong>
    <small>{sub}{delta !== undefined && <> vs prev <Delta v={delta} /></>}</small></div>;
}
function Bar({ value, max, color }: { value: number; max: number; color?: string }) {
  return <div className="gl-bar"><i style={{ width: `${max ? Math.min(100, (value / max) * 100) : 0}%`, background: color }} /></div>;
}
function FilterInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return <input className="gl-filter" value={value} placeholder={placeholder} onChange={e => onChange(e.target.value)} />;
}
const matchQ = (q: string, ...parts: (string | number)[]) =>
  !q || parts.join(' ').toLowerCase().includes(q.toLowerCase());

function TrendChart({ days, compare }: { days: number; compare: boolean }) {
  const data = DAILY.slice(30 - days);
  const W = 720, H = 210, P = 34;
  const maxS = Math.max(...data.map(d => d.sessions)) * 1.15;
  const maxR = Math.max(...data.map(d => d.revenue)) * 1.15;
  const x = (i: number) => P + (i / Math.max(1, data.length - 1)) * (W - P * 2);
  const ys = (v: number) => H - 26 - (v / maxS) * (H - 52);
  const yr = (v: number) => H - 26 - (v / maxR) * (H - 52);
  const line = (f: (d: typeof data[0]) => number) => data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${f(d).toFixed(1)}`).join(' ');
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="gl-chart" role="img" aria-label="Sessions and revenue trend">
        {[0.25, 0.5, 0.75, 1].map(g => <line key={g} x1={P} x2={W - P} y1={ys(maxS * g)} y2={ys(maxS * g)} className="gl-grid" />)}
        {compare && <path d={line(d => ys(d.sessions * 0.88))} className="gl-line prev" />}
        <path d={`${line(d => ys(d.sessions))} L${x(data.length - 1)},${H - 26} L${x(0)},${H - 26} Z`} className="gl-area" />
        <path d={line(d => ys(d.sessions))} className="gl-line sessions" />
        <path d={line(d => yr(d.revenue))} className="gl-line revenue" />
        <text x={P} y={H - 6} className="gl-axis">Day {data[0].day}</text>
        <text x={W - P - 34} y={H - 6} className="gl-axis">Day 30</text>
      </svg>
      <div className="gl-legend"><span><i className="dot sessions" />Sessions</span>
        <span><i className="dot revenue" />Revenue</span>
        {compare && <span><i className="dot prev" />Sessions, previous period</span>}</div>
    </div>
  );
}

interface LiveEvent { id: number; time: string; event: string; page: string; city: string; device: string; source: string }
const LIVE_POOL: Omit<LiveEvent, 'id' | 'time'>[] = [
  { event: 'page_view', page: '/collections/kurtis', city: 'Coimbatore', device: 'Mobile', source: 'google / organic' },
  { event: 'view_item', page: '/products/cotton-kurti', city: 'Chennai', device: 'Mobile', source: 'instagram / organic_social' },
  { event: 'add_to_cart', page: '/products/cotton-kurti', city: 'Coimbatore', device: 'Desktop', source: 'google / cpc' },
  { event: 'page_view', page: '/sale', city: 'Madurai', device: 'Mobile', source: 'whatsapp / referral' },
  { event: 'begin_checkout', page: '/checkout', city: 'Bengaluru', device: 'Desktop', source: 'google / cpc' },
  { event: 'scroll', page: '/', city: 'Hyderabad', device: 'Mobile', source: '(direct) / (none)' },
  { event: 'click_whatsapp', page: '/products/cotton-kurti', city: 'Coimbatore', device: 'Mobile', source: 'instagram / organic_social' },
  { event: 'purchase', page: '/checkout/success', city: 'Chennai', device: 'Desktop', source: 'google / cpc' },
  { event: 'search', page: '/search?q=anarkali', city: 'Mumbai', device: 'Mobile', source: 'google / organic' },
  { event: 'view_item', page: '/products/anarkali-kurti', city: 'Coimbatore', device: 'Mobile', source: 'email / newsletter' },
];
const nowTime = () => new Date().toLocaleTimeString('en-IN', { hour12: false });

const LS_KEY = 'ga4lab-progress-v1';
interface Saved {
  answers: Record<number, Answers>; results: Record<number, TaskResult>;
  keyEvents: Record<string, boolean>; audiences: Audience[]; mode: Mode;
  funnelSteps?: string[]; exploration?: { dimension: string; metric: string } | null;
  realtimeVerified?: boolean;
}

export default function Ga4Lab({ scenario }: { scenario?: ScenarioContext } = {}) {
  const actual = scenario?.mode === 'actual';
  const [view, setView] = useState<View>('home');
  /* Views the student has actually opened (Home is the landing view shown
     on load). Drives auto-guide progress; seeded/prefilled state alone
     (default funnel steps, exploration dimension/metric) never counts. */
  const [visited, setVisited] = useState<View[]>(['home']);
  const [days, setDays] = useState(30);
  const [compare, setCompare] = useState(true);
  const [segment, setSegment] = useState('All users');
  const [mode, setMode] = useState<Mode>(actual ? 'independent' : 'guided');
  const [answers, setAnswers] = useState<Record<number, Answers>>({});
  const [results, setResults] = useState<Record<number, TaskResult>>({});
  const [keyEvents, setKeyEvents] = useState<Record<string, boolean>>({ purchase: false, add_to_cart: true, begin_checkout: false, sign_up: true, click_whatsapp: false });
  const [audiences, setAudiences] = useState<Audience[]>([
    { name: 'All visitors — 30 days', includeEvent: 'page_view', excludeEvent: '—', days: 30, estUsers: 24100 },
    { name: 'Purchasers — 90 days', includeEvent: 'purchase', excludeEvent: '—', days: 90, estUsers: 642 },
  ]);
  const [funnelSteps, setFunnelSteps] = useState<string[]>(actual ? [] : ['view_item', 'add_to_cart', 'begin_checkout', 'purchase']);
  const [exploration, setExploration] = useState<{ dimension: string; metric: string } | null>(null);
  const [realtimeVerified, setRealtimeVerified] = useState(false);
  const [activeTask, setActiveTask] = useState(1);
  const [grading, setGrading] = useState(false);
  const [filter, setFilter] = useState('');
  const loaded = useRef(false);

  /* restore progress */
  useEffect(() => {
    try {
      const raw = localStorage.getItem(scenario ? scenario.storageKey('draft') : LS_KEY);
      if (raw) {
        const s = JSON.parse(raw) as Saved;
        setAnswers(s.answers || {}); setResults(s.results || {});
        if (s.keyEvents) setKeyEvents(s.keyEvents);
        if (s.audiences?.length) setAudiences(s.audiences);
        if (s.funnelSteps) setFunnelSteps(s.funnelSteps);
        if (s.exploration !== undefined) setExploration(s.exploration);
        if (s.realtimeVerified) setRealtimeVerified(true);
        if (!scenario && s.mode) setMode(s.mode);
        const firstOpen = TASKS.find(t => !s.results?.[t.id]?.passed);
        if (firstOpen && !actual) setActiveTask(firstOpen.id);
      }
    } catch { /* fresh start */ }
    loaded.current = true;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!loaded.current) return;
    const s: Saved = { answers, results, keyEvents, audiences, mode, funnelSteps, exploration, realtimeVerified };
    try { localStorage.setItem(scenario ? scenario.storageKey('draft') : LS_KEY, JSON.stringify(s)); } catch { /* ignore */ }
  }, [answers, results, keyEvents, audiences, mode, funnelSteps, exploration, realtimeVerified]); // eslint-disable-line react-hooks/exhaustive-deps

  /* Try the backend contract first; local seeded data mirrors it if absent. */
  useEffect(() => {
    api('/simulators/ga4lab/scenario/').catch(() => null);
    api('/simulators/ga4lab/tasks/').catch(() => null);
  }, []);

  const factor = days / 30;
  const seg = useMemo(() => {
    if (segment === 'Mobile') return { sessions: 0.68, purchases: 464 / 1098, engaged: 57 };
    if (segment === 'Desktop') return { sessions: 0.27, purchases: 564 / 1098, engaged: 68 };
    const ch = CHANNELS.find(c => c.name === segment);
    if (ch) return { sessions: ch.sessions / 38675, purchases: ch.purchases / 1098, engaged: ch.engagedRate };
    return { sessions: 1, purchases: 1, engaged: 62 };
  }, [segment]);
  const totalSessions = 38675 * factor * seg.sessions;
  const totalPurchases = 1098 * factor * seg.purchases;
  const totalRevenue = totalPurchases * AOV;
  const totalUsers = totalSessions * 0.82;
  const convRate = totalSessions ? (totalPurchases / totalSessions) * 100 : 0;
  const xpTotal = TASKS.reduce((s, t) => s + (results[t.id]?.xpEarned || 0), 0);
  const passedCount = TASKS.filter(t => results[t.id]?.passed).length;
  const unlocked = (id: number) => actual || id === 1 || !!results[id - 1]?.passed;
  const ctx: GradeCtx = { keyEvents, audiences, funnelSteps, realtimeVerified, exploration };
  const setAns = (taskId: number, key: string, v: string | boolean) =>
    setAnswers(prev => ({ ...prev, [taskId]: { ...(prev[taskId] || {}), [key]: v } }));

  const reportRef = useRef(scenario?.report); reportRef.current = scenario?.report;
  useEffect(() => {
    if (!loaded.current && scenario) return;
    const all = TASKS.flatMap(t => t.criteria.map(c => c.check(answers[t.id] || {}, ctx)));
    const a10 = answers[10] || {};
    reportRef.current?.({
      workspace: {
        answers,
        backend_answers: Object.fromEntries(TASKS.map(t => [t.id, backendAnswers(t.id, answers[t.id] || {}, ctx)])),
        insight: { summary: a10.summary || '', recommendation: a10.recommendation || '', roas: a10.roas || '', cpa: a10.cpa || '' },
        utm: { source: a10.utmSource || '', medium: a10.utmMedium || '', campaign: a10.utmCampaign || '' },
        key_events: keyEvents, audiences, funnel_steps: funnelSteps,
        exploration, realtime_verified: realtimeVerified,
      },
      score: all.length ? Math.round(all.filter(Boolean).length / all.length * 100) : null,
    });
  }, [answers, keyEvents, audiences, funnelSteps, exploration, realtimeVerified]); // eslint-disable-line react-hooks/exhaustive-deps

  /* Auto-guide progress (guided mode only): read the student's real work —
     views actually opened, selections actually made, insight actually
     written — and emit it so the guide ticks itself and shows the next
     step. No checkboxes. Seeded defaults (prefilled funnel steps,
     exploration dimension/metric, placeholder text) count for nothing
     until the student navigates, selects, builds or writes. Restored
     draft answers/exploration/realtime verification are the student's own
     earlier work, so they count as evidence on a return visit. */
  useEffect(() => {
    const guided = scenario ? scenario.mode === 'guided' : mode === 'guided';
    if (!guided) return;
    const seen = (v: View) => visited.includes(v);
    const ans = (taskId: number, key: string) => String(answers[taskId]?.[key] ?? '').trim();
    const a10 = answers[10] || {};
    const summaryLen = String(a10.summary ?? '').trim().length;
    const utmFilled = ['utmSource', 'utmMedium', 'utmCampaign']
      .filter(k => String(a10[k] ?? '').trim()).length;
    const stepsDone = [
      // 1 Check Home and Realtime
      seen('home') && (seen('realtime') || realtimeVerified
        || answers[8]?.verified === true || answers[8]?.seen === true || !!ans(8, 'event')),
      // 2 Compare acquisition sources and ROAS
      seen('acquisition') || !!ans(1, 'channel') || !!ans(1, 'sourceMedium')
        || !!ans(2, 'channel') || !!ans(2, 'roas'),
      // 3 Open funnel exploration, find biggest drop (Explore renders the
      // funnel with its biggest drop; the seeded steps alone don't count)
      seen('explore') || !!ans(5, 'step') || !!ans(5, 'drop'),
      // 4 Compare mobile vs desktop conversion
      seen('demographics') || exploration?.dimension === 'Device category'
        || !!ans(6, 'device') || !!ans(6, 'share')
        || segment === 'Mobile' || segment === 'Desktop',
      // 5 Write insight with UTM recommendation
      summaryLen >= 40 && utmFilled === 3 && !!ans(10, 'recommendation'),
    ];
    emitScenarioProgress({
      toolId: 'ga4lab',
      stepsDone,
      detail: `${stepsDone.filter(Boolean).length}/5 steps done · `
        + `views visited: ${visited.join(', ')} · `
        + `insight ${summaryLen}/40 chars · UTM ${utmFilled}/3 filled`,
    });
  }, [scenario, mode, visited, answers, exploration, realtimeVerified, segment]);

  async function grade(task: TaskDef) {
    const a = answers[task.id] || {};
    const rows = task.criteria.map(c => ({ label: c.label, target: c.target, achieved: c.achieved(a, ctx), ok: c.check(a, ctx) }));
    const localScore = Math.round((rows.filter(r => r.ok).length / rows.length) * 100);
    setGrading(true);
    let score = localScore;
    try {
      const r: any = await post('/simulators/ga4lab/tasks/grade/', { task_id: task.id, answers: backendAnswers(task.id, a, ctx) });
      const apiScore = r?.score ?? r?.percent ?? r?.percentage;
      if (typeof apiScore === 'number') score = Math.round(apiScore <= 1 ? apiScore * 100 : apiScore);
    } catch { /* local grading, seamless */ }
    setGrading(false);
    const passed = score >= (task.id === 10 ? 85 : 70);
    const result: TaskResult = { score, passed, xpEarned: passed ? task.xp : Math.round(task.xp * score / 100 * 0.5), rows };
    setResults(prev => {
      const old = prev[task.id];
      return { ...prev, [task.id]: old && old.score > score ? old : result };
    });
    if (passed && task.id < 10) setActiveTask(task.id + 1);
  }

  const NAV: { id: View; label: string; icon: string }[] = [
    { id: 'home', label: 'Home', icon: '⌂' }, { id: 'reports', label: 'Reports snapshot', icon: '▦' },
    { id: 'realtime', label: 'Realtime', icon: '◉' }, { id: 'acquisition', label: 'Acquisition', icon: '⇥' },
    { id: 'engagement', label: 'Engagement', icon: '♥' }, { id: 'monetisation', label: 'Monetisation', icon: '₹' },
    { id: 'retention', label: 'Retention', icon: '↻' }, { id: 'demographics', label: 'Demographics / Tech', icon: '◎' },
    { id: 'explore', label: 'Explore', icon: '⛏' }, { id: 'debug', label: 'DebugView', icon: '🐞' },
    { id: 'admin', label: 'Admin', icon: '⚙' }, { id: 'tasks', label: actual ? 'Your findings' : 'Tasks', icon: '★' },
  ];
  const go = (v: View) => {
    setView(v); setFilter('');
    setVisited(prev => (prev.includes(v) ? prev : [...prev, v]));
  };

  return (
    <div className="ga4lab">
      <header className="gl-topbar">
        <div className="gl-brand">
          <div className="gl-logo">G4</div>
          <div><strong>GA4 Lab — Analytics Simulator</strong>
            <small>{scenario ? `${scenario.business.name} (${scenario.business.category}, ${scenario.business.city})` : 'Kavya Clothing (fictional)'} · AOV {inr(AOV)} · INR</small></div>
          <span className="gl-sim-pill">SIMULATED educational data</span>
        </div>
        <div className="gl-topbar-right">
          {!actual && <span className="gl-xp">★ {xpTotal} XP · {passedCount}/10 tasks</span>}
          {!scenario && <div className="gl-segment small" role="group" aria-label="Mode">
            <button className={mode === 'guided' ? 'on' : ''} onClick={() => setMode('guided')}>Guided</button>
            <button className={mode === 'independent' ? 'on' : ''} onClick={() => setMode('independent')}>Independent</button>
          </div>}
        </div>
      </header>

      <div className="gl-controls">
        <div className="gl-segment small" role="group" aria-label="Date range">
          {[7, 28, 30].map(d => <button key={d} className={days === d ? 'on' : ''} onClick={() => setDays(d)}>Last {d} days</button>)}
        </div>
        <label className="gl-check"><input type="checkbox" checked={compare} onChange={e => setCompare(e.target.checked)} /> Compare to previous period</label>
        <label className="gl-seglabel">Segment
          <select value={segment} onChange={e => setSegment(e.target.value)}>
            <option>All users</option><option>Mobile</option><option>Desktop</option>
            {CHANNEL_OPTS.map(c => <option key={c}>{c}</option>)}
          </select></label>
        <span className="gl-muted">{segment} · last {days} days{compare ? ' vs previous ' + days + ' days' : ''}</span>
      </div>

      <div className="gl-shell">
        <aside className="gl-rail" aria-label="Section panel">
          <nav className="gl-section-nav" aria-label="Sections">
            <p className="gl-section-heading">Menu</p>
            <ul className="gl-menu-list">
              {NAV.map(n => (
                <li key={n.id}>
                  <button type="button" className={view === n.id ? 'on' : ''} aria-current={view === n.id ? 'page' : undefined} onClick={() => go(n.id)}>
                    <span className="gl-navicon" aria-hidden="true">{n.icon}</span>
                    <span>{n.label}</span>
                    {!actual && n.id === 'tasks' && <span className="gl-navbadge">{passedCount}/10</span>}
                    {n.id === 'realtime' && <span className="gl-livedot" title="live" />}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
          <div className="gl-brief">
            <h4>Property</h4>
            <p><span>Account</span>{scenario ? scenario.business.name : 'Kavya Clothing'}</p>
            <p><span>Property</span>{scenario ? `${scenario.business.name} (simulated)` : 'kavyaclothing.in (simulated)'}</p>
            <p><span>Timezone / currency</span>Asia/Kolkata · INR (₹)</p>
          </div>
          <p className="gl-rail-note">Practice property. Every number here is seeded training data — no real store, no real customers.</p>
        </aside>

        <main className="gl-main">
          {view === 'home' && <HomeView {...{ days, compare, totalSessions, totalUsers, totalPurchases, totalRevenue, convRate, seg, factor, go, actual }} />}
          {view === 'reports' && <ReportsView {...{ go, factor, compare, actual }} />}
          {view === 'realtime' && <RealtimeView actual={actual} onVerify={() => { setRealtimeVerified(true); setAns(8, 'verified', true); }} verified={realtimeVerified} />}
          {view === 'acquisition' && <AcquisitionView {...{ factor, compare, filter, setFilter, actual }} />}
          {view === 'engagement' && <EngagementView {...{ factor, filter, setFilter, keyEvents, actual }} />}
          {view === 'monetisation' && <MonetisationView {...{ factor, totalRevenue, totalPurchases, actual }} />}
          {view === 'retention' && <RetentionView actual={actual} />}
          {view === 'demographics' && <DemographicsView {...{ factor, filter, setFilter, actual }} />}
          {view === 'explore' && <ExploreView {...{ funnelSteps, setFunnelSteps, exploration, setExploration, factor, actual,
            onBuilt: (d: string, m: string) => { setAns(9, 'built', true); setAns(9, 'dimension', d); setAns(9, 'metric', m); } }} />}
          {view === 'debug' && <DebugView />}
          {view === 'admin' && <AdminView {...{ keyEvents, setKeyEvents, audiences, setAudiences, actual,
            onMarkPurchase: (on: boolean) => setAns(3, 'markPurchase', on) }} />}
          {view === 'tasks' && (
            <TasksView {...{ mode, answers, setAns, results, activeTask, setActiveTask, unlocked, grade, grading, go,
              keyEvents, setKeyEvents, audiences, setAudiences, xpTotal, actual }} />
          )}
        </main>
      </div>
    </div>
  );
}

/* ---- screens ---- */
function PageHead({ title, sub, children }: { title: string; sub: string; children?: React.ReactNode }) {
  return <div className="gl-pagehead"><div><h2>{title}</h2><p>{sub}</p></div>{children}</div>;
}

function HomeView(p: any) {
  const insights = [
    { tag: 'Anomaly', cls: 'amber', title: 'CPA is rising in the last 7 days', body: 'Paid Search CPA climbed from ~₹602 to ~₹881 in the last 7 days (+46%). Audit search terms and bids before scaling.', view: 'acquisition' as View },
    { tag: 'Opportunity', cls: 'green', title: 'Mobile brings 68% of sessions, weak conversion', body: 'Mobile converts 1.76% vs desktop 5.62%. A faster mobile checkout is the biggest revenue lever.', view: 'demographics' as View },
    { tag: 'Insight', cls: 'blue', title: 'Instagram engages, rarely buys', body: 'Organic Social engagement is 76% but only 47 purchases (0.72%). Use it for discovery, retarget viewers with search/social ads.', view: 'engagement' as View },
    { tag: 'Insight', cls: 'blue', title: 'Email is small but mighty', body: 'Just 1,931 sessions, yet 3.57% purchase rate. Grow the list with a first-order offer.', view: 'acquisition' as View },
  ];
  return <>
    <PageHead title="Home" sub={`Snapshot · last ${p.days} days · Kavya Clothing (simulated)`} />
    <div className="gl-kpis">
      <Kpi label="Users" value={num(p.totalUsers)} delta={p.compare ? 11.2 : undefined} />
      <Kpi label="Sessions" value={num(p.totalSessions)} delta={p.compare ? 12.4 : undefined} />
      <Kpi label="Engaged sessions" value={num(p.totalSessions * p.seg.engaged / 100)} sub={`${p.seg.engaged}% engagement`} delta={p.compare ? 9.8 : undefined} />
      <Kpi label="Purchases" value={num(p.totalPurchases)} delta={p.compare ? 6.1 : undefined} />
      <Kpi label="Revenue" value={inr(p.totalRevenue)} delta={p.compare ? 6.1 : undefined} />
      <Kpi label="Purchase conv. rate" value={pct(p.convRate, 2)} delta={p.compare ? -5.4 : undefined} />
    </div>
    <div className="gl-card"><h3>Sessions &amp; revenue trend</h3><TrendChart days={p.days} compare={p.compare} /></div>
    {!p.actual && <><h3 className="gl-h3">Insights</h3>
    <div className="gl-insights">
      {insights.map(i => (
        <button key={i.title} className="gl-insight" onClick={() => p.go(i.view)}>
          <span className={'gl-pill ' + i.cls}>{i.tag}</span><strong>{i.title}</strong><p>{i.body}</p>
        </button>
      ))}
    </div></>}
    <div className="gl-card"><h3>Top channels by sessions</h3>
      <div className="gl-tablewrap"><table className="gl-table"><thead><tr><th>Channel</th><th>Sessions</th><th></th><th>Purchases</th><th>Revenue</th></tr></thead>
        <tbody>{[...CHANNELS].sort((a, b) => b.sessions - a.sessions).map(c => (
          <tr key={c.name}><td>{c.name}<small>{c.source} / {c.medium}</small></td><td>{num(c.sessions * p.factor)}</td>
            <td className="gl-barcell"><Bar value={c.sessions} max={12050} /></td>
            <td>{num(c.purchases * p.factor)}</td><td>{inr(c.purchases * AOV * p.factor)}</td></tr>))}
        </tbody></table></div></div>
  </>;
}

function ReportsView(p: any) {
  const cards: { title: string; view: View; lines: [string, string][] }[] = [
    { title: 'Acquisition overview', view: 'acquisition', lines: [['Top channel', 'Organic Search'], ['Best ROAS', 'Paid Search ≈ 2.25'], ['Sessions', num(38675 * p.factor)]] },
    { title: 'Engagement overview', view: 'engagement', lines: [['Top event', 'page_view'], ['Most engaging', 'Instagram (76%)'], ['Key events', 'purchase, sign_up…']] },
    { title: 'Monetisation overview', view: 'monetisation', lines: [['Revenue', inr(1098 * AOV * p.factor)], ['Purchases', num(669 * p.factor)], ['AOV', inr(AOV)]] },
    { title: 'Retention overview', view: 'retention', lines: [['Week-1 retention', '≈ 20%'], ['Best cohort', 'Week of 22 Sep'], ['Trend', 'Improving']] },
    { title: 'Demographics / Tech', view: 'demographics', lines: [['Top city', 'Coimbatore'], ['Mobile share', '68%'], ['Top browser', 'Chrome (62%)']] },
    { title: 'Realtime overview', view: 'realtime', lines: [['Active users', 'Live now'], ['Top page', '/collections/kurtis'], ['Verify events', 'DebugView']] },
  ];
  return <>
    <PageHead title="Reports snapshot" sub="Every standard report at a glance — click a card to open it" />
    <div className="gl-insights">
      {cards.map(c => (
        <button key={c.title} className="gl-insight report" onClick={() => p.go(c.view)}>
          <strong>{c.title}</strong>
          {!p.actual && c.lines.map(([k, v]) => <p key={k} className="gl-reportline"><span>{k}</span><b>{v}</b></p>)}
        </button>
      ))}
    </div>
  </>;
}

function RealtimeView({ onVerify, verified, actual }: { onVerify: () => void; verified: boolean; actual?: boolean }) {
  const [paused, setPaused] = useState(false);
  const [feed, setFeed] = useState<LiveEvent[]>(() => LIVE_POOL.slice(0, 6).map((e, i) => ({ ...e, id: i, time: nowTime() })));
  const [active, setActive] = useState(52);
  const idRef = useRef(100);
  const push = (e: Omit<LiveEvent, 'id' | 'time'>) =>
    setFeed(f => [{ ...e, id: ++idRef.current, time: nowTime() }, ...f].slice(0, 24));
  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => {
      push(LIVE_POOL[Math.floor(Math.random() * LIVE_POOL.length)]);
      setActive(a => Math.max(34, Math.min(78, a + Math.round((Math.random() - 0.46) * 8))));
    }, 1600);
    return () => clearInterval(t);
  }, [paused]);
  const hasPurchase = feed.some(e => e.event === 'purchase');
  const byPage = PAGES.slice(0, 4).map((pg, i) => ({ ...pg, live: Math.max(3, Math.round(active * [0.34, 0.27, 0.2, 0.1][i])) }));
  return <>
    <PageHead title="Realtime" sub="Users in the last 30 minutes · simulated live stream">
      <div className="gl-head-actions">
        <button className="gl-btn" onClick={() => setPaused(!paused)}>{paused ? '▶ Resume stream' : '⏸ Pause stream'}</button>
        <button className="gl-btn" onClick={() => push({ event: 'purchase', page: '/checkout/success', city: 'Coimbatore', device: 'Mobile', source: 'google / cpc' })}>Send test purchase</button>
        <button className="gl-btn primary" disabled={!hasPurchase || verified} onClick={onVerify}>
          {verified ? '✓ Purchase verified' : 'Verify purchase event'}</button>
      </div>
    </PageHead>
    {verified && <div className="gl-banner ok">✓ Purchase event verified in Realtime — tracking is firing.{actual ? '' : ' Task 8 evidence recorded.'}</div>}
    <div className="gl-kpis">
      <Kpi label="Active users now" value={String(active)} sub={paused ? 'stream paused' : 'updating live'} />
      <Kpi label="Events (last 30 min)" value={num(412 + feed.length * 3)} />
      <Kpi label="Purchases (last 30 min)" value={String(3 + feed.filter(e => e.event === 'purchase').length)} />
      <Kpi label="Top city now" value="Coimbatore" sub="38% of active users" />
    </div>
    <div className="gl-grid2">
      <div className="gl-card"><h3>Live event feed {paused && <span className="gl-pill amber">Paused</span>}</h3>
        <ul className="gl-feed">{feed.map(e => (
          <li key={e.id} className={e.event === 'purchase' ? 'purchase' : ''}>
            <span className="gl-feedtime">{e.time}</span><b>{e.event}</b>
            <span className="gl-muted">{e.page} · {e.city} · {e.device} · {e.source}</span>
          </li>))}</ul></div>
      <div className="gl-card"><h3>Active users by page</h3>
        {byPage.map(pg => <div key={pg.path} className="gl-minrow"><span>{pg.path}</span><Bar value={pg.live} max={active} /><b>{pg.live}</b></div>)}
        <h3>Active users by device</h3>
        {[['Mobile', 0.68], ['Desktop', 0.27], ['Tablet', 0.05]].map(([d, s]: any) => (
          <div key={d} className="gl-minrow"><span>{d}</span><Bar value={active * s} max={active} color="#e8710a" /><b>{Math.round(active * s)}</b></div>))}
      </div>
    </div>
  </>;
}

function AcquisitionView(p: any) {
  const rows = CHANNELS.filter(c => matchQ(p.filter, c.name, c.source, c.medium, c.campaign));
  const camps = CAMPAIGNS.filter(c => matchQ(p.filter, c.campaign, c.channel));
  return <>
    <PageHead title="Acquisition" sub="Where sessions and revenue come from — channel, source / medium and campaign">
      <FilterInput value={p.filter} onChange={p.setFilter} placeholder="Search channel, source, campaign…" />
    </PageHead>
    <div className="gl-card"><h3>Traffic acquisition — session default channel group</h3>
      <div className="gl-tablewrap"><table className="gl-table"><thead><tr>
        <th>Channel</th><th>Source / medium</th><th>Sessions</th>{p.compare && <th>vs prev</th>}<th>Engaged %</th>
        <th>Purchases</th><th>Conv. rate</th><th>Revenue</th><th>Cost</th><th>ROAS</th><th>CPA</th></tr></thead>
        <tbody>{rows.map((c, i) => { const rev = c.purchases * AOV; return (
          <tr key={c.name}><td><b>{c.name}</b></td><td>{c.source} / {c.medium}</td><td>{num(c.sessions * p.factor)}</td>
            {p.compare && <td><Delta v={[14.1, 8.2, 3.4, 21.6, 9.3, -2.1][i]} /></td>}
            <td>{c.engagedRate}%</td><td>{num(c.purchases * p.factor)}</td>
            <td>{pct(c.purchases / c.sessions * 100, 2)}</td><td>{inr(rev * p.factor)}</td>
            <td>{c.cost ? inr(c.cost * p.factor) : '—'}</td>
            <td>{c.cost ? <span className="gl-pill green">{(rev / c.cost).toFixed(1)}</span> : '—'}</td>
            <td>{c.cost ? inr(c.cost / c.purchases) : '—'}</td></tr>); })}
        </tbody></table></div>
      {!p.actual && <p className="gl-muted">Organic Search brings the most sessions (12,050); Paid Search earns the best ROAS ≈ 2.25; Instagram engages (76%) but rarely buys (0.72%).</p>}</div>
    <div className="gl-card"><h3>Campaigns</h3>
      <div className="gl-tablewrap"><table className="gl-table"><thead><tr>
        <th>Campaign</th><th>Channel</th><th>Sessions</th><th>Purchases</th><th>Revenue</th><th>Cost</th><th>ROAS</th><th>CPA</th></tr></thead>
        <tbody>{camps.map(c => { const rev = c.purchases * AOV; return (
          <tr key={c.campaign}><td><b>{c.campaign}</b></td><td>{c.channel}</td><td>{num(c.sessions * p.factor)}</td>
            <td>{num(c.purchases * p.factor)}</td><td>{inr(rev * p.factor)}</td>
            <td>{c.cost ? inr(c.cost * p.factor) : '—'}</td><td>{c.cost ? (rev / c.cost).toFixed(1) : '—'}</td>
            <td>{c.cost ? inr(c.cost / c.purchases) : '—'}</td></tr>); })}
        </tbody></table></div>
      {!p.actual && <div className="gl-banner warn">⚠ CPA anomaly: Paid Search CPA rose from ~₹602 to ~₹881 in the last 7 days (+46%). Check search terms, auction pressure and landing-page changes.</div>}
    </div>
  </>;
}

function EngagementView(p: any) {
  const events = EVENTS.filter(e => matchQ(p.filter, e.name));
  const pages = PAGES.filter(pg => matchQ(p.filter, pg.path, pg.title));
  return <>
    <PageHead title="Engagement" sub="Events, pages and key events — what visitors actually do">
      <FilterInput value={p.filter} onChange={p.setFilter} placeholder="Search events or pages…" />
    </PageHead>
    <div className="gl-card"><h3>Events</h3>
      <div className="gl-tablewrap"><table className="gl-table"><thead><tr><th>Event name</th><th>Count</th><th></th><th>Users</th><th>Key event</th></tr></thead>
        <tbody>{events.map(e => <tr key={e.name}><td><b>{e.name}</b></td><td>{num(e.count * p.factor)}</td>
          <td className="gl-barcell"><Bar value={e.count} max={98200} /></td><td>{num(e.users * p.factor)}</td>
          <td>{p.keyEvents[e.name] ? <span className="gl-pill green">★ Key event</span> : <span className="gl-muted">—</span>}</td></tr>)}
        </tbody></table></div></div>
    <div className="gl-grid2">
      <div className="gl-card"><h3>Pages and screens</h3>
        <div className="gl-tablewrap"><table className="gl-table"><thead><tr><th>Page</th><th>Views</th><th>Users</th><th>Avg. engagement</th></tr></thead>
          <tbody>{pages.map(pg => <tr key={pg.path}><td><b>{pg.path}</b><small>{pg.title}</small></td>
            <td>{num(pg.views * p.factor)}</td><td>{num(pg.users * p.factor)}</td><td>{pg.engTime}</td></tr>)}
          </tbody></table></div></div>
      <div className="gl-card"><h3>Key events</h3>
        {KEY_EVENT_NAMES.map(n => <div key={n} className="gl-minrow"><span>{n}</span>
          <b>{num(eventCount(n) * p.factor)}</b>
          {p.keyEvents[n] ? <span className="gl-pill green">★ On</span> : <span className="gl-pill grey">Off</span>}</div>)}
        {!p.actual && <p className="gl-muted">Toggle key events in Admin. Purchase should always be a key event for an ecommerce store.</p>}</div>
    </div>
  </>;
}

function MonetisationView(p: any) {
  const funnel = FUNNEL_EVENTS.slice(1).map(n => ({ name: n, count: eventCount(n) }));
  return <>
    <PageHead title="Monetisation" sub="Ecommerce purchases, revenue and product performance" />
    <div className="gl-kpis">
      <Kpi label="Purchase revenue" value={inr(p.totalRevenue)} />
      <Kpi label="Purchases" value={num(p.totalPurchases)} />
      <Kpi label="Average order value" value={inr(AOV)} sub="simulated AOV" />
      <Kpi label="Items purchased" value={num(p.totalPurchases * 1.18)} sub="1.18 items / order" />
      <Kpi label="Cart-to-purchase" value={pct(1098 / 11602 * 100)} sub="of add_to_cart users buy" />
    </div>
    <div className="gl-grid2">
      <div className="gl-card"><h3>Shopping funnel</h3>
        {funnel.map((s, i) => <div key={s.name} className="gl-funnelrow">
          <span>{s.name}</span><Bar value={s.count} max={funnel[0].count} color={i === 2 ? '#e8710a' : undefined} />
          <b>{num(s.count * p.factor)}</b>
          <small>{i ? pct(s.count / funnel[i - 1].count * 100, 0) + ' of prev' : '100%'}</small></div>)}
        {!p.actual && <p className="gl-muted">Biggest leak: add_to_cart → begin_checkout (75% drop).</p>}</div>
      <div className="gl-card"><h3>Top products</h3>
        <div className="gl-tablewrap"><table className="gl-table"><thead><tr><th>Item</th><th>Views</th><th>Carts</th><th>Purchases</th><th>Revenue</th></tr></thead>
          <tbody>{PRODUCTS.map(pr => <tr key={pr.name}><td><b>{pr.name}</b><small>{inr(pr.price)}</small></td>
            <td>{num(pr.views * p.factor)}</td><td>{num(pr.carts * p.factor)}</td>
            <td>{num(pr.purchases * p.factor)}</td><td>{inr(pr.purchases * pr.price * p.factor)}</td></tr>)}
          </tbody></table></div></div>
    </div>
  </>;
}

function RetentionView({ actual }: { actual?: boolean }) {
  return <>
    <PageHead title="Retention" sub="How many users come back, week by week (cohort analysis)" />
    <div className="gl-kpis">
      <Kpi label="New users (30 days)" value="18,420" /><Kpi label="Returning users" value="9,450" />
      <Kpi label="Week-1 retention" value="≈ 20%" /><Kpi label="Repeat purchase rate" value="14%" />
    </div>
    <div className="gl-card"><h3>Cohort grid — % of cohort active again</h3>
      <div className="gl-tablewrap"><table className="gl-table gl-cohort"><thead><tr>
        <th>Cohort</th><th>Users</th><th>Week 0</th><th>Week 1</th><th>Week 2</th><th>Week 3</th><th>Week 4</th></tr></thead>
        <tbody>{COHORTS.map(c => <tr key={c.cohort}><td><b>{c.cohort}</b></td><td>{num(c.users)}</td>
          {c.weeks.map((w, i) => <td key={i} className="gl-cohortcell"
            style={{ background: w ? `rgba(15,118,110,${0.12 + (w / 100) * 0.75})` : 'transparent', color: w > 45 ? '#fff' : undefined }}>
            {w ? w + '%' : '—'}</td>)}</tr>)}
        </tbody></table></div>
      {!actual && <p className="gl-muted">Newer cohorts retain slightly better (18% → 22% at Week 1). Most users who return do so within 2 weeks.</p>}</div>
  </>;
}

function DemographicsView(p: any) {
  const cities = CITIES.filter(c => matchQ(p.filter, c.name));
  return <>
    <PageHead title="Demographics / Tech" sub="Who visits, from where, and on what device">
      <FilterInput value={p.filter} onChange={p.setFilter} placeholder="Search city…" />
    </PageHead>
    <div className="gl-card"><h3>Device category</h3>
      <div className="gl-tablewrap"><table className="gl-table"><thead><tr>
        <th>Device</th><th>Sessions</th><th>Share</th><th></th><th>Engaged %</th><th>Purchases</th><th>Conv. rate</th><th>Revenue</th></tr></thead>
        <tbody>{DEVICES.map(d => <tr key={d.name}><td><b>{d.name}</b></td><td>{num(d.sessions * p.factor)}</td>
          <td>{pct(d.sessions / 38675 * 100, 0)}</td><td className="gl-barcell"><Bar value={d.sessions} max={26326} color="#e8710a" /></td>
          <td>{d.engagedRate}%</td><td>{num(d.purchases * p.factor)}</td>
          <td><span className={'gl-pill ' + (d.purchases / d.sessions > 0.025 ? 'green' : 'amber')}>{pct(d.purchases / d.sessions * 100, 2)}</span></td>
          <td>{inr(d.purchases * AOV * p.factor)}</td></tr>)}
        </tbody></table></div>
      {!p.actual && <div className="gl-banner warn">Mobile = 68% of sessions but converts 1.76% vs desktop 5.62%. Fixing mobile checkout is worth more than more traffic.</div>}</div>
    <div className="gl-grid2">
      <div className="gl-card"><h3>City</h3>
        <div className="gl-tablewrap"><table className="gl-table"><thead><tr><th>City</th><th>Sessions</th><th>Purchases</th><th>Conv. rate</th></tr></thead>
          <tbody>{cities.map(c => <tr key={c.name}><td><b>{c.name}</b></td><td>{num(c.sessions * p.factor)}</td>
            <td>{num(c.purchases * p.factor)}</td><td>{pct(c.purchases / c.sessions * 100, 2)}</td></tr>)}
          </tbody></table></div>
        {!p.actual && <p className="gl-muted">Coimbatore is the home market — top sessions and purchases.</p>}</div>
      <div className="gl-card"><h3>Browser</h3>
        {BROWSERS.map(b => <div key={b.name} className="gl-minrow"><span>{b.name}</span>
          <Bar value={b.share} max={62} /><b>{b.share}%</b></div>)}
        <h3>Age &amp; gender (modelled)</h3>
        {[['Women 25–34', 34], ['Women 35–44', 26], ['Women 18–24', 18], ['Men 25–34', 9], ['Other / unknown', 13]].map(([n, s]: any) => (
          <div key={n} className="gl-minrow"><span>{n}</span><Bar value={s} max={34} color="#7c3aed" /><b>{s}%</b></div>))}
      </div>
    </div>
  </>;
}

const EXPLORE_DIMS: Record<string, { name: string; sessions: number; purchases: number }[]> = {
  'Device category': DEVICES.map(d => ({ name: d.name, sessions: d.sessions, purchases: d.purchases })),
  'Session source / medium': CHANNELS.map(c => ({ name: `${c.source} / ${c.medium}`, sessions: c.sessions, purchases: c.purchases })),
  'City': CITIES.map(c => ({ name: c.name, sessions: c.sessions, purchases: c.purchases })),
  'Browser': BROWSERS.map(b => ({ name: b.name, sessions: Math.round(38675 * b.share / 100), purchases: Math.round(1098 * b.share / 100) })),
};

function ExploreView(p: any) {
  const [dim, setDim] = useState(p.actual ? '' : 'Device category');
  const [metric, setMetric] = useState(p.actual ? '' : 'Purchase conversion rate');
  const steps: string[] = p.funnelSteps;
  const counts = steps.map(eventCount);
  const metricVal = (r: { sessions: number; purchases: number }) =>
    metric === 'Sessions' ? num(r.sessions * p.factor)
    : metric === 'Purchase conversion rate' ? pct(r.purchases / r.sessions * 100, 2)
    : metric === 'Revenue' ? inr(r.purchases * AOV * p.factor)
    : num(r.purchases * p.factor);
  const metricNum = (r: { sessions: number; purchases: number }) =>
    metric === 'Sessions' ? r.sessions : metric === 'Purchase conversion rate' ? r.purchases / r.sessions * 100
    : metric === 'Revenue' ? r.purchases * AOV : r.purchases;
  const rows = EXPLORE_DIMS[dim] || [];
  const maxM = Math.max(...rows.map(metricNum), 1);
  return <>
    <PageHead title="Explore" sub="Funnel exploration and free-form custom exploration" />
    <div className="gl-card"><h3>Funnel builder</h3>
      <div className="gl-funnelsteps">
        {steps.map((s, i) => (
          <label key={i}>Step {i + 1}
            <select value={s} onChange={e => { const n = [...steps]; n[i] = e.target.value; p.setFunnelSteps(n); }}>
              {EVENTS.map(e => <option key={e.name}>{e.name}</option>)}
            </select></label>
        ))}
        <button className="gl-btn small" disabled={steps.length >= 5}
          onClick={() => p.setFunnelSteps([...steps, p.actual ? 'page_view' : 'purchase'])}>+ Add step</button>
        <button className="gl-btn small" disabled={steps.length <= 2}
          onClick={() => p.setFunnelSteps(steps.slice(0, -1))}>− Remove step</button>
      </div>
      {steps.map((s, i) => {
        const drop = i ? (1 - counts[i] / Math.max(1, counts[i - 1])) * 100 : 0;
        const worst = i > 0 && drop === Math.max(...counts.slice(1).map((c, j) => (1 - c / counts[j]) * 100));
        return <div key={i} className="gl-funnelrow">
          <span><b>{i + 1}. {s}</b></span>
          <Bar value={counts[i]} max={counts[0] || 1} color={worst ? '#b3261e' : undefined} />
          <b>{num(counts[i] * p.factor)}</b>
          <small>{i ? `${pct(counts[i] / Math.max(1, counts[i - 1]) * 100, 0)} continue · ${pct(drop, 0)} drop` : 'entry step'}
            {worst ? ' ← biggest drop' : ''}</small>
        </div>;
      })}
      {!p.actual && <p className="gl-muted">Default funnel: view_item → add_to_cart → begin_checkout → purchase. The add_to_cart → begin_checkout step loses 75%.</p>}</div>

    <div className="gl-card"><h3>Custom exploration (free-form)</h3>
      <div className="gl-formgrid">
        <label>Dimension<select value={dim} onChange={e => setDim(e.target.value)}>
          {p.actual && <option value="">Select…</option>}{Object.keys(EXPLORE_DIMS).map(d => <option key={d}>{d}</option>)}</select></label>
        <label>Metric<select value={metric} onChange={e => setMetric(e.target.value)}>
          {p.actual && <option value="">Select…</option>}{['Sessions', 'Purchases', 'Purchase conversion rate', 'Revenue'].map(m => <option key={m}>{m}</option>)}</select></label>
        <div className="gl-formaction"><button className="gl-btn primary"
          onClick={() => { p.setExploration({ dimension: dim, metric }); p.onBuilt(dim, metric); }}>Build exploration</button></div>
      </div>
      {p.exploration && <div className="gl-banner ok">Built: <b>{p.exploration.dimension}</b> × <b>{p.exploration.metric}</b>{p.actual ? '' : ' — recorded for Task 9.'}</div>}
      <div className="gl-tablewrap"><table className="gl-table"><thead><tr><th>{dim}</th><th>{metric}</th><th></th><th>Sessions</th><th>Purchases</th></tr></thead>
        <tbody>{rows.map(r => <tr key={r.name}><td><b>{r.name}</b></td><td>{metricVal(r)}</td>
          <td className="gl-barcell"><Bar value={metricNum(r)} max={maxM} color="#7c3aed" /></td>
          <td>{num(r.sessions * p.factor)}</td><td>{num(r.purchases * p.factor)}</td></tr>)}
        </tbody></table></div></div>
  </>;
}

function DebugView() {
  const [stream, setStream] = useState<LiveEvent[]>(() => LIVE_POOL.slice(0, 8).map((e, i) => ({ ...e, id: i, time: nowTime() })));
  const [open, setOpen] = useState<number | null>(null);
  const idRef = useRef(50);
  const send = (event: string) => setStream(s => [{
    id: ++idRef.current, time: nowTime(), event, page: event === 'purchase' ? '/checkout/success' : '/products/cotton-kurti',
    city: 'Coimbatore', device: 'Mobile', source: 'google / cpc',
  }, ...s].slice(0, 20));
  const params = (e: LiveEvent) => e.event === 'purchase'
    ? { currency: 'INR', value: AOV, transaction_id: 'SIM-' + (1000 + e.id), items: [{ item_name: 'Cotton Kurti — Maroon', price: AOV, quantity: 1 }] }
    : e.event === 'add_to_cart' || e.event === 'view_item'
      ? { currency: 'INR', value: AOV, items: [{ item_name: 'Cotton Kurti — Maroon', price: AOV }] }
      : { page_location: 'https://kavyaclothing.example' + e.page, page_title: 'Kavya Clothing (simulated)' };
  return <>
    <PageHead title="DebugView" sub="Raw event stream from this device — verify event names and parameters before trusting reports">
      <div className="gl-head-actions">
        {['view_item', 'add_to_cart', 'begin_checkout', 'purchase'].map(e =>
          <button key={e} className="gl-btn small" onClick={() => send(e)}>Send {e}</button>)}
      </div>
    </PageHead>
    <div className="gl-banner info">Debug mode is ON for this simulated device. Click an event to inspect its parameters.</div>
    <div className="gl-card"><ul className="gl-feed debug">
      {stream.map(e => <li key={e.id} className={e.event === 'purchase' ? 'purchase' : ''}>
        <button className="gl-debugrow" onClick={() => setOpen(open === e.id ? null : e.id)}>
          <span className="gl-feedtime">{e.time}</span><b>{e.event}</b>
          <span className="gl-muted">{e.page} · {e.device} · {e.source}</span><span>{open === e.id ? '▾' : '▸'}</span>
        </button>
        {open === e.id && <pre className="gl-params">{JSON.stringify({ event: e.event, ...params(e) }, null, 2)}</pre>}
      </li>)}
    </ul></div>
  </>;
}

function AdminView(p: any) {
  const [audName, setAudName] = useState(p.actual ? '' : 'Cart abandoners — 30 days');
  const [include, setInclude] = useState(p.actual ? 'page_view' : 'add_to_cart');
  const [exclude, setExclude] = useState(p.actual ? '—' : 'purchase');
  const [audDays, setAudDays] = useState(30);
  const [dims, setDims] = useState<{ name: string; scope: string; param: string }[]>([
    { name: 'Product category', scope: 'Event', param: 'item_category' },
    { name: 'Customer type', scope: 'User', param: 'customer_type' },
  ]);
  const [dimName, setDimName] = useState('');
  const [dimScope, setDimScope] = useState('Event');
  const estUsers = Math.round((eventCount(include) * 0.82) * (audDays / 30) * (exclude === 'purchase' ? 0.86 : 1));
  const toggleKey = (n: string) => {
    const on = !p.keyEvents[n];
    p.setKeyEvents({ ...p.keyEvents, [n]: on });
    if (n === 'purchase') p.onMarkPurchase(on);
  };
  return <>
    <PageHead title="Admin" sub="Data streams, key events, audiences and custom dimensions" />
    <div className="gl-grid2">
      <div className="gl-card"><h3>Data streams</h3>
        <div className="gl-stream"><b>🌐 Kavya Clothing — Web</b><span className="gl-pill green">Receiving data</span>
          <p className="gl-muted">https://kavyaclothing.example · Measurement ID <code>G-KAVYA1234</code> (simulated)<br />
          Enhanced measurement: page views, scrolls, outbound clicks, site search — ON</p></div>
        <div className="gl-stream"><b>📱 Kavya App — Android</b><span className="gl-pill grey">Not set up</span>
          <p className="gl-muted">No app stream in this practice property.</p></div>
        <h3>Key events</h3>
        {KEY_EVENT_NAMES.map(n => (
          <div key={n} className="gl-minrow"><span><b>{n}</b> <small className="gl-muted">{num(eventCount(n))} / 30 days</small></span>
            <button className={'gl-toggle' + (p.keyEvents[n] ? ' on' : '')} aria-label={`Toggle ${n} key event`}
              onClick={() => toggleKey(n)}><i /></button>
            <span className={p.keyEvents[n] ? 'gl-ok-text' : 'gl-muted'}>{p.keyEvents[n] ? '★ Key event' : 'Off'}</span>
          </div>))}
        {!p.actual && <p className="gl-muted">Marking purchase as a key event completes the action part of Task 3.</p>}</div>

      <div className="gl-card"><h3>Audience builder</h3>
        <label>Audience name<input value={audName} onChange={e => setAudName(e.target.value)} /></label>
        <div className="gl-formgrid">
          <label>Include users who did<select value={include} onChange={e => setInclude(e.target.value)}>
            {EVENTS.map(e => <option key={e.name}>{e.name}</option>)}</select></label>
          <label>Exclude users who did<select value={exclude} onChange={e => setExclude(e.target.value)}>
            <option>—</option>{EVENTS.map(e => <option key={e.name}>{e.name}</option>)}</select></label>
          <label>Membership duration<select value={audDays} onChange={e => setAudDays(Number(e.target.value))}>
            {[7, 14, 30, 60, 90].map(d => <option key={d} value={d}>{d} days</option>)}</select></label>
        </div>
        <p className="gl-muted">Estimated size: <b>{num(estUsers)} users</b> · condition: <code>{include}</code>
          {exclude !== '—' && <> AND NOT <code>{exclude}</code></>} · last {audDays} days</p>
        <button className="gl-btn primary" disabled={!audName.trim()} onClick={() =>
          p.setAudiences([...p.audiences, { name: audName.trim(), includeEvent: include, excludeEvent: exclude, days: audDays, estUsers }])}>
          Create audience</button>
        <h3>Audiences</h3>
        {p.audiences.map((a: Audience, i: number) => (
          <div key={i} className="gl-minrow"><span><b>{a.name}</b><small className="gl-muted"> {a.includeEvent}
            {a.excludeEvent !== '—' && `, not ${a.excludeEvent}`} · {a.days} days</small></span><b>{num(a.estUsers)} users</b></div>))}
      </div>
    </div>
    <div className="gl-card"><h3>Custom dimensions — concept</h3>
      <p className="gl-muted">Built-in dimensions (device, city, source) come free. A <b>custom dimension</b> registers your own
        event/user parameter — e.g. <code>item_category</code> — so it appears in reports and Explore. Register it once in
        Admin, then it collects from that day forward (no backfill).</p>
      <div className="gl-tablewrap"><table className="gl-table"><thead><tr><th>Dimension name</th><th>Scope</th><th>Event parameter</th></tr></thead>
        <tbody>{dims.map(d => <tr key={d.name}><td><b>{d.name}</b></td><td>{d.scope}</td><td><code>{d.param}</code></td></tr>)}</tbody></table></div>
      <div className="gl-formgrid">
        <label>New dimension name<input value={dimName} placeholder="e.g. Fabric type" onChange={e => setDimName(e.target.value)} /></label>
        <label>Scope<select value={dimScope} onChange={e => setDimScope(e.target.value)}>
          <option>Event</option><option>User</option><option>Item</option></select></label>
        <div className="gl-formaction"><button className="gl-btn" disabled={!dimName.trim()} onClick={() => {
          setDims([...dims, { name: dimName.trim(), scope: dimScope, param: dimName.trim().toLowerCase().replace(/\s+/g, '_') }]);
          setDimName('');
        }}>Register dimension</button></div>
      </div></div>
  </>;
}

function TasksView(p: any) {
  const task: TaskDef = TASKS.find(t => t.id === p.activeTask) || TASKS[0];
  const a: Answers = p.answers[task.id] || {};
  const result: TaskResult | undefined = p.results[task.id];
  const utmUrl = `https://kavyaclothing.example/sale?utm_source=${encodeURIComponent(String(a.utmSource || '…'))}&utm_medium=${encodeURIComponent(String(a.utmMedium || '…'))}&utm_campaign=${encodeURIComponent(String(a.utmCampaign || '…'))}`;

  const specialAction = () => {
    if (task.id === 4) return (
      <button className="gl-btn" onClick={() => {
        p.setAns(4, 'created', true);
        if (!p.audiences.some((x: Audience) => x.includeEvent === 'add_to_cart' && x.excludeEvent === 'purchase'))
          p.setAudiences([...p.audiences, { name: 'Cart abandoners — 30 days', includeEvent: String(a.include || 'add_to_cart'), excludeEvent: String(a.exclude || 'purchase'), days: parseInt(String(a.days || '30')) || 30, estUsers: 3870 }]);
      }}>{a.created ? '✓ Audience created' : 'Create this audience'}</button>);
    if (task.id === 9) return p.actual ? null : <span className="gl-muted">Build it in Explore (dimension + metric + Build), or it is recorded when you build there.</span>;
    if (task.id === 10) return <p className="gl-utm"><span>Your UTM link:</span><code>{utmUrl}</code></p>;
    return null;
  };

  return <>
    <PageHead title={p.actual ? 'Your findings' : 'Tasks'}
      sub={p.actual ? 'Record what you found in the reports' : `10 sequential analytics tasks · ${p.mode === 'guided' ? 'Guided hints ON' : 'Independent — hints hidden'} · ★ ${p.xpTotal} XP earned`} />
    <div className="gl-tasks">
      <div className="gl-tasklist">
        {TASKS.map(t => {
          const r = p.results[t.id]; const open = p.unlocked(t.id);
          return <button key={t.id} disabled={!open} className={'gl-taskitem' + (t.id === task.id ? ' on' : '')}
            onClick={() => p.setActiveTask(t.id)}>
            <span className="gl-tasknum">{!p.actual && r?.passed ? '✓' : open ? t.id : '🔒'}</span>
            <span className="gl-taskmeta"><b>{t.title}</b>{!p.actual && <small>{t.xp} XP{r ? ` · best ${r.score}%` : open ? '' : ' · pass previous task'}</small>}</span>
            {!p.actual && r?.passed && <span className="gl-pill green">Passed</span>}
          </button>;
        })}
      </div>

      <div className="gl-card gl-taskdetail">
        <div className="gl-taskhead"><h3>{p.actual ? task.title : `Task ${task.id}: ${task.title}`}</h3>{!p.actual && <span className="gl-pill blue">{task.xp} XP</span>}</div>
        {!p.actual && <p><b>Client brief:</b> {task.brief}</p>}
        {!p.actual && <ul className="gl-checklist">{task.checklist.map(c => <li key={c}>{c}</li>)}</ul>}
        {!p.actual && p.mode === 'guided' && <div className="gl-banner info">💡 Hint: {task.hint}</div>}
        {task.goTo && <button className="gl-btn" onClick={() => p.go(task.goTo)}>{task.goLabel} →</button>}

        <div className="gl-taskfields">
          {task.fields.map(f0 => {
            const f = p.actual ? { ...f0, placeholder: '',
              label: f0.key === 'roas' ? 'Paid Search ROAS' : f0.key === 'cpa' ? 'Paid Search CPA in ₹' : f0.label } : f0;
            if (f.type === 'toggle') {
              const on = f.key === 'markPurchase' ? !!p.keyEvents.purchase : a[f.key] === true;
              return <div key={f.key} className="gl-minrow"><span>{f.label}</span>
                <button className={'gl-toggle' + (on ? ' on' : '')} aria-label={f.label} onClick={() => {
                  p.setAns(task.id, f.key, !on);
                  if (f.key === 'markPurchase') p.setKeyEvents({ ...p.keyEvents, purchase: !on });
                }}><i /></button><b>{on ? 'ON' : 'OFF'}</b></div>;
            }
            if (f.type === 'select') return (
              <label key={f.key}>{f.label}
                <select value={String(a[f.key] ?? '')} onChange={e => p.setAns(task.id, f.key, e.target.value)}>
                  <option value="">Select…</option>{f.options!.map(o => <option key={o}>{o}</option>)}
                </select></label>);
            if (f.type === 'textarea') return (
              <label key={f.key}>{f.label}
                <textarea rows={3} value={String(a[f.key] ?? '')} placeholder={f.placeholder}
                  onChange={e => p.setAns(task.id, f.key, e.target.value)} /></label>);
            return (
              <label key={f.key}>{f.label}
                <input type={f.type} value={String(a[f.key] ?? '')} placeholder={f.placeholder}
                  onChange={e => p.setAns(task.id, f.key, e.target.value)} /></label>);
          })}
        </div>
        <div className="gl-head-actions">{specialAction()}</div>

        {!p.actual && <><button className="gl-btn primary big" disabled={p.grading} onClick={() => p.grade(task)}>
          {p.grading ? 'Grading…' : result ? 'Resubmit for grading' : 'Submit for grading'}</button>
        <span className="gl-muted"> Pass mark 70% · passing unlocks the next task</span></>}

        {!p.actual && result && <>
          <div className={'gl-banner ' + (result.passed ? 'ok' : 'warn')}>
            {result.passed ? `✓ Passed — ${result.score}% · +${result.xpEarned} XP${task.id < 10 ? ' · next task unlocked' : ' · GA4 Lab complete!'}`
              : `Score ${result.score}% — need 70% to pass. Review the rows below and resubmit.`}
          </div>
          <div className="gl-tablewrap"><table className="gl-table"><thead><tr><th>Criterion</th><th>Target</th><th>You achieved</th><th></th></tr></thead>
            <tbody>{result.rows.map(r => <tr key={r.label}><td>{r.label}</td><td>{r.target}</td><td>{r.achieved}</td>
              <td>{r.ok ? <span className="gl-pill green">✓</span> : <span className="gl-pill red">✗</span>}</td></tr>)}
            </tbody></table></div>
        </>}
      </div>
    </div>
  </>;
}
