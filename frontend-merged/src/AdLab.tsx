import { useEffect, useMemo, useRef, useState } from 'react';
import { emitScenarioProgress, type ScenarioContext } from './scenario-contract';
import { api, post } from './api';
import './adlab.css';

/* AdLab Simulator — Module 06.
   Workflow cloned from a real ads manager; branding, name and all data are
   our own simulated educational material. No Google logo/assets. */

type Mode = 'guided' | 'independent';
type View = 'campaigns' | 'tasks' | 'builder' | 'results';
type MatchType = 'exact' | 'phrase' | 'broad';

interface BankKeyword {
  text: string; monthly_searches?: number; competition?: string;
  cpc_low_inr?: number; cpc_high_inr?: number; theme?: string;
}
interface AdScenario {
  label?: string; business?: string; budget_inr_30d?: number;
  conversion?: string; aov_inr?: number; keyword_bank?: BankKeyword[];
  asset_options?: { sitelinks?: unknown[]; callouts?: unknown[]; snippets?: unknown[] };
  locations?: unknown[];
}
interface SelKeyword extends BankKeyword { match_type: MatchType; max_cpc?: number }
interface AdGroup {
  id: string; name: string; keywords: SelKeyword[];
  ad: { final_url: string; path1: string; path2: string; headlines: string[]; descriptions: string[] };
}
type CampaignType = 'search' | 'pmax';
interface ConversionAction {
  id: 'purchase' | 'add_to_cart' | 'begin_checkout' | 'lead_form';
  name: string; primary: boolean; enabled: boolean;
  counting: 'one' | 'every'; window_days: number;
}
interface AudienceSegment {
  id: string; name: string;
  type: 'in_market' | 'affinity' | 'remarketing' | 'customer_list';
  mode: 'observation' | 'targeting'; bid_adjustment_percent: number;
}
interface Draft {
  objective: string;
  campaign_type: CampaignType;
  campaign: { name: string; network: string; locations: string[]; radius_km: number;
    language: string; daily_budget_inr: number; bidding: string; target_cpa_inr: number;
    target_roas_percent: number; max_cpc: number };
  ad_groups: AdGroup[]; negatives: string[];
  assets: { sitelinks: string[]; callouts: string[]; snippets: string[];
    image_assets: string[]; call_asset: { enabled: boolean; phone: string };
    price_assets: string[]; promotion_asset: { enabled: boolean; text: string } };
  landing: { headline_match: string; cta: string; trust: string; mobile: string; speed: string };
  tracking_enabled: boolean;
  conversion_actions: ConversionAction[];
  enhanced_conversions: boolean; consent_mode: boolean;
  audiences: AudienceSegment[];
  schedule: { days: string[]; start_hour: number; end_hour: number };
  devices: { mobile_adjust_percent: number; desktop_adjust_percent: number; tablet_adjust_percent: number };
  pmax: { asset_group: { headlines: string[]; descriptions: string[]; images: string[];
      logo_text: string; business_name: string; final_url: string };
    audience_signals: string[] };
}
interface CampaignRow {
  id: string; name: string; status: string; budget: number; clicks: number;
  conversions: number; cost: number; mode?: Mode; quality?: number;
  sample?: boolean; draft?: Draft; result?: any;
  campaign_type?: CampaignType; optimisation_score?: number; learning_status?: string;
}
interface Recommendation {
  id: string; title: string; detail?: string; impact_percent?: number; action?: string;
}
interface PolicyIssue { severity: string; field?: string; message: string; fix?: string }
interface ChangeEntry { id: string; ts: string; action: string; detail: string }
interface VErr { step: number; field: string; message: string }
interface TaskCriterion { key: string; label: string; metric: string; op: string;
  target: any; step: number; hint: string; format: string }
interface TaskDef { id: number; slug: string; title: string; client: string;
  brief: string; objective: string; xp: number; mode: Mode; criteria: TaskCriterion[] }
interface TaskProgress { task_id: number; attempts: number; best_score: number; passed: boolean; xp: number }

const BUDGET_CAP_30D = 20000;
/* Step indices stay 0–6 so the 10 task criteria keep pointing at the right
   step; only the labels change for Performance Max. */
const STEPS = ['Objective & type', 'Settings', 'Ad groups & keywords', 'Ads', 'Assets', 'Landing & tracking', 'Review'];
const stepsFor = (d: Draft): string[] => d.campaign_type === 'pmax'
  ? ['Objective & type', 'Settings', 'Asset group', 'Audience signals', 'Assets', 'Landing & tracking', 'Review']
  : STEPS;
const BIDDING_OPTIONS = [
  { key: 'maximize_clicks', title: 'Maximise clicks', desc: 'Get as many clicks as the budget allows. Traffic first, sales second.' },
  { key: 'maximize_conversions', title: 'Maximise conversions', desc: 'Get as many purchases as the budget allows (Smart Bidding).' },
  { key: 'maximize_value', title: 'Maximise conversion value', desc: 'Chase revenue, not just order count — favours higher-value purchases.' },
  { key: 'target_cpa', title: 'Target CPA', desc: 'Aim for a set cost per purchase.' },
  { key: 'target_roas', title: 'Target ROAS', desc: 'Aim for a set return on ad spend, e.g. 400% = ₹4 revenue per ₹1 spent.' },
  { key: 'manual_cpc', title: 'Manual CPC', desc: 'You set the maximum cost per click, overall and per keyword.' },
];
const biddingLabel = (d: Draft): string => {
  const base = BIDDING_OPTIONS.find(b => b.key === d.campaign.bidding)?.title || d.campaign.bidding;
  if (d.campaign.bidding === 'target_cpa') return `${base} ${inr(d.campaign.target_cpa_inr)}`;
  if (d.campaign.bidding === 'target_roas') return `${base} ${d.campaign.target_roas_percent}%`;
  if (d.campaign.bidding === 'manual_cpc') return `${base} (max ${inr(d.campaign.max_cpc)})`;
  return base;
};
const AUDIENCE_CATALOG: AudienceSegment[] = [
  { id: 'in_market_ethnic', name: 'In-market: women’s ethnic wear shoppers', type: 'in_market', mode: 'observation', bid_adjustment_percent: 0 },
  { id: 'affinity_fashion', name: 'Affinity: fashion & style enthusiasts', type: 'affinity', mode: 'observation', bid_adjustment_percent: 0 },
  { id: 'remarketing_visitors', name: 'Remarketing: website visitors (30 days)', type: 'remarketing', mode: 'observation', bid_adjustment_percent: 20 },
  { id: 'customer_list_buyers', name: 'Customer list: past purchasers', type: 'customer_list', mode: 'observation', bid_adjustment_percent: 10 },
];
const IMAGE_ASSET_OPTIONS = ['Cotton kurti lifestyle image', 'Festive kurti image', 'Office wear kurti image', 'Sale banner image'];
const PRICE_ASSET_OPTIONS = ['Cotton kurtis from ₹799', 'Festive kurtis from ₹1,299', 'Anarkali kurtis from ₹1,499'];
const SIGNAL_OPTIONS = ['Women 25–44 interested in ethnic wear', 'Past website visitors', 'In-market: kurtis & ethnic wear', 'Festive shoppers', 'Office-wear shoppers'];
const SUGGESTED_HEADLINES = ['Shop Kurtis Online Today', 'New Kurti Styles Weekly', 'Comfortable Cotton Kurtis', 'Kurtis For Every Occasion', 'Order Kurtis Online Now', 'Quality Kurtis, Honest Prices', 'Easy Returns, COD Available', 'Festive & Daily Wear Kurtis'];
const SUGGESTED_DESCRIPTIONS = ['Shop cotton, festive and office-wear kurtis with free shipping in India and easy 7-day returns.',
  'COD available and sizes S to 3XL. New styles added every week — find your fit today.'];
const SUGGESTED_NEGATIVES = ['free', 'jobs', 'wholesale', 'diy', 'stitching', 'franchise', 'salary', 'course'];
const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const FALLBACK_SCENARIO: AdScenario = {
  label: 'SIMULATED educational data',
  business: 'Fictional clothing store — women\u2019s kurtis (simulated)',
  budget_inr_30d: 20000, conversion: 'purchase', aov_inr: 1499,
  keyword_bank: [
    { text: 'buy kurtis online', monthly_searches: 18100, competition: 'High', cpc_low_inr: 14, cpc_high_inr: 32, theme: 'Transactional' },
    { text: 'cotton kurtis online', monthly_searches: 12100, competition: 'Medium', cpc_low_inr: 9, cpc_high_inr: 21, theme: 'Cotton kurtis' },
    { text: 'kurtis for women', monthly_searches: 27100, competition: 'High', cpc_low_inr: 11, cpc_high_inr: 27, theme: 'Generic' },
    { text: 'festive kurtis', monthly_searches: 6600, competition: 'Medium', cpc_low_inr: 10, cpc_high_inr: 24, theme: 'Festive' },
    { text: 'kurti sale online', monthly_searches: 8100, competition: 'High', cpc_low_inr: 13, cpc_high_inr: 30, theme: 'Transactional' },
    { text: 'anarkali kurtis online', monthly_searches: 9900, competition: 'Medium', cpc_low_inr: 10, cpc_high_inr: 23, theme: 'Anarkali' },
    { text: 'office wear kurtis', monthly_searches: 5400, competition: 'Low', cpc_low_inr: 7, cpc_high_inr: 16, theme: 'Office wear' },
    { text: 'plus size kurtis', monthly_searches: 4400, competition: 'Low', cpc_low_inr: 6, cpc_high_inr: 15, theme: 'Plus size' },
    { text: 'women ethnic wear', monthly_searches: 33100, competition: 'High', cpc_low_inr: 12, cpc_high_inr: 29, theme: 'Generic' },
    { text: 'kurti shop near me', monthly_searches: 3600, competition: 'Medium', cpc_low_inr: 8, cpc_high_inr: 19, theme: 'Local' },
    { text: 'embroidered kurtis', monthly_searches: 2900, competition: 'Low', cpc_low_inr: 6, cpc_high_inr: 14, theme: 'Festive' },
    { text: 'daily wear cotton kurtis', monthly_searches: 4800, competition: 'Low', cpc_low_inr: 5, cpc_high_inr: 13, theme: 'Cotton kurtis' },
  ],
  asset_options: {
    sitelinks: ['New Arrivals', 'Festive Collection', 'Cotton Kurtis', 'Sale — Up to 40% Off', 'Size Guide', 'Track Your Order'],
    callouts: ['Free Shipping in India', 'Easy 7-Day Returns', 'COD Available', 'New Styles Weekly', 'Premium Cotton Fabric'],
    snippets: ['Styles: Anarkali, Straight, A-Line', 'Occasions: Festive, Office, Daily', 'Sizes: S to 3XL'],
  },
  locations: ['India', 'Coimbatore', 'Tamil Nadu', 'Chennai', 'Bengaluru'],
};

const uid = () => Math.random().toString(36).slice(2, 9);
const inr = (n: unknown) => {
  const v = Number(n);
  return Number.isFinite(v) ? `\u20B9${v.toLocaleString('en-IN', { maximumFractionDigits: v % 1 ? 2 : 0 })}` : '—';
};
const num = (n: unknown, digits = 0) => {
  const v = Number(n);
  return Number.isFinite(v) ? v.toLocaleString('en-IN', { maximumFractionDigits: digits, minimumFractionDigits: digits }) : '—';
};
const asText = (v: unknown): string => {
  if (typeof v === 'string') return v;
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    return String(o.text ?? o.title ?? o.label ?? o.name ?? '');
  }
  return v == null ? '' : String(v);
};
const hash = (s: string) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(36); };

function emptyAd(): AdGroup['ad'] {
  return { final_url: '', path1: '', path2: '', headlines: Array(15).fill(''), descriptions: Array(4).fill('') };
}
function defaultConversionActions(): ConversionAction[] {
  return [
    { id: 'purchase', name: 'Purchase', primary: true, enabled: true, counting: 'every', window_days: 30 },
    { id: 'add_to_cart', name: 'Add to cart', primary: false, enabled: true, counting: 'every', window_days: 30 },
    { id: 'begin_checkout', name: 'Begin checkout', primary: false, enabled: true, counting: 'every', window_days: 30 },
    { id: 'lead_form', name: 'Lead form submit', primary: false, enabled: false, counting: 'one', window_days: 30 },
  ];
}
const padTo = (arr: unknown, n: number): string[] =>
  [...(Array.isArray(arr) ? arr.map(x => String(x ?? '')) : []), ...Array(n).fill('')].slice(0, n);
/** Fill every newer field with a safe default so drafts saved before this
    upgrade (localStorage / campaign rows) keep working. `seed` = guided
    template flavour (prefilled PMax asset group, assets, one audience). */
function normalizeDraft(raw: any, seed = false): Draft {
  const d = (raw || {}) as Draft;
  d.campaign_type = d.campaign_type === 'pmax' ? 'pmax' : 'search';
  d.campaign = Object.assign({ name: '', network: 'search', locations: [], radius_km: 25,
    language: 'English', daily_budget_inr: 500, bidding: 'maximize_clicks', target_cpa_inr: 450 },
    d.campaign || {});
  if (d.campaign.target_roas_percent == null) d.campaign.target_roas_percent = 400;
  if (d.campaign.max_cpc == null) d.campaign.max_cpc = 25;
  if (!Array.isArray(d.ad_groups) || !d.ad_groups.length)
    d.ad_groups = [{ id: uid(), name: '', keywords: [], ad: emptyAd() }];
  d.ad_groups.forEach(g => {
    g.keywords = Array.isArray(g.keywords) ? g.keywords : [];
    g.ad = Object.assign(emptyAd(), g.ad || {});
    g.ad.headlines = padTo(g.ad.headlines, 15);
    g.ad.descriptions = padTo(g.ad.descriptions, 4);
  });
  d.negatives = Array.isArray(d.negatives) ? d.negatives : [];
  const a: any = d.assets || {};
  d.assets = {
    sitelinks: Array.isArray(a.sitelinks) ? a.sitelinks : [],
    callouts: Array.isArray(a.callouts) ? a.callouts : [],
    snippets: Array.isArray(a.snippets) ? a.snippets : [],
    image_assets: Array.isArray(a.image_assets) ? a.image_assets : (seed ? [IMAGE_ASSET_OPTIONS[0]] : []),
    call_asset: a.call_asset && typeof a.call_asset === 'object'
      ? { enabled: Boolean(a.call_asset.enabled), phone: String(a.call_asset.phone || '') }
      : { enabled: seed, phone: seed ? '+91 90000 00000' : '' },
    price_assets: Array.isArray(a.price_assets) ? a.price_assets : (seed ? [PRICE_ASSET_OPTIONS[0]] : []),
    promotion_asset: a.promotion_asset && typeof a.promotion_asset === 'object'
      ? { enabled: Boolean(a.promotion_asset.enabled), text: String(a.promotion_asset.text || '') }
      : { enabled: seed, text: seed ? 'Festive sale: up to 40% off' : '' },
  };
  d.landing = Object.assign({ headline_match: '', cta: '', trust: '', mobile: '', speed: '' }, d.landing || {});
  d.tracking_enabled = Boolean(d.tracking_enabled);
  const savedActions = Array.isArray(d.conversion_actions) ? d.conversion_actions : [];
  d.conversion_actions = defaultConversionActions().map(def => {
    const s = savedActions.find((x: any) => x && x.id === def.id);
    return s ? { ...def, ...s, id: def.id,
      primary: Boolean(s.primary), enabled: Boolean(s.enabled),
      counting: s.counting === 'one' ? 'one' as const : 'every' as const,
      window_days: Number(s.window_days) || def.window_days } : def;
  });
  d.enhanced_conversions = d.enhanced_conversions == null ? seed : Boolean(d.enhanced_conversions);
  d.consent_mode = d.consent_mode == null ? seed : Boolean(d.consent_mode);
  d.audiences = Array.isArray(d.audiences) ? d.audiences
    : (seed ? [{ ...AUDIENCE_CATALOG[2] }] : []);
  d.schedule = d.schedule && Array.isArray(d.schedule.days)
    ? { days: d.schedule.days, start_hour: Number(d.schedule.start_hour ?? 0), end_hour: Number(d.schedule.end_hour ?? 24) }
    : { days: [...WEEK_DAYS], start_hour: seed ? 8 : 0, end_hour: seed ? 22 : 24 };
  d.devices = Object.assign({ mobile_adjust_percent: 0, desktop_adjust_percent: 0, tablet_adjust_percent: 0 }, d.devices || {});
  const pm: any = d.pmax || {};
  const ag: any = pm.asset_group || {};
  d.pmax = {
    asset_group: {
      headlines: padTo(ag.headlines?.length ? ag.headlines
        : seed ? ['Cotton Kurtis Online', 'Buy Kurtis Online', 'Festive Kurtis Collection', 'Free Shipping in India', 'Easy 7-Day Returns', 'COD Available', 'Sizes S to 3XL', 'New Styles Every Week'] : [], 15),
      descriptions: padTo(ag.descriptions?.length ? ag.descriptions
        : seed ? SUGGESTED_DESCRIPTIONS : [], 5),
      images: Array.isArray(ag.images) ? ag.images : (seed ? IMAGE_ASSET_OPTIONS.slice(0, 3) : []),
      logo_text: String(ag.logo_text || (seed ? 'KurtiKart' : '')),
      business_name: String(ag.business_name || (seed ? 'KurtiKart (simulated store)' : '')),
      final_url: String(ag.final_url || (seed ? 'https://example-clothing-store.in/kurtis' : '')),
    },
    audience_signals: Array.isArray(pm.audience_signals) ? pm.audience_signals
      : (seed ? [SIGNAL_OPTIONS[0], SIGNAL_OPTIONS[1]] : []),
  };
  return d;
}
function guidedDraft(): Draft {
  // Guided practice starts empty like actual: only the business name and
  // city from the brief are given. Objective, budget, keywords, ads,
  // negatives, assets and tracking are all the student's work.
  return normalizeDraft({
    objective: '',
    campaign: { name: 'Kavya Clothing', network: 'search', locations: ['Coimbatore'],
      radius_km: 25, language: 'English', daily_budget_inr: 0,
      bidding: 'maximize_clicks', target_cpa_inr: 450 },
    ad_groups: [{ id: uid(), name: '', keywords: [], ad: emptyAd() }],
    negatives: [], assets: { sitelinks: [], callouts: [], snippets: [] },
    landing: { headline_match: '', cta: '', trust: '', mobile: '', speed: '' },
    tracking_enabled: false,
  });
}
function independentDraft(): Draft {
  return normalizeDraft({
    objective: '',
    campaign: { name: '', network: 'search', locations: [], radius_km: 25, language: 'English',
      daily_budget_inr: 500, bidding: 'maximize_clicks', target_cpa_inr: 450 },
    ad_groups: [{ id: uid(), name: '', keywords: [], ad: emptyAd() }],
    negatives: [], assets: { sitelinks: [], callouts: [], snippets: [] },
    landing: { headline_match: '', cta: '', trust: '', mobile: '', speed: '' },
    tracking_enabled: false,
  });
}
function actualDraft(b: ScenarioContext['business']): Draft {
  const d = independentDraft();
  d.campaign.name = b.name;
  d.campaign.locations = [b.city];
  d.pmax.asset_group.business_name = b.name;
  d.pmax.asset_group.logo_text = b.name;
  return d;
}
function brokenDraft(): Draft {
  const d = guidedDraft();
  d.campaign = { ...d.campaign, name: 'Inherited Campaign — Fix Me', network: 'search', locations: ['All India'],
    radius_km: 100, language: 'English', daily_budget_inr: 1000, bidding: 'maximize_clicks', target_cpa_inr: 450 };
  d.ad_groups = [{ id: uid(), name: 'Everything',
    keywords: [
      { text: 'women ethnic wear', match_type: 'broad', monthly_searches: 33100, competition: 'High', cpc_low_inr: 12, cpc_high_inr: 29 },
      { text: 'kurtis for women', match_type: 'broad', monthly_searches: 27100, competition: 'High', cpc_low_inr: 11, cpc_high_inr: 27 },
      { text: 'buy kurtis online', match_type: 'broad', monthly_searches: 18100, competition: 'High', cpc_low_inr: 14, cpc_high_inr: 32 },
    ],
    ad: { final_url: 'https://example-clothing-store.in/', path1: '', path2: '',
      headlines: ['Sale', ...Array(14).fill('')], descriptions: ['Buy now.', '', '', ''] } }];
  d.negatives = [];
  d.assets = { sitelinks: [], callouts: [], snippets: [], image_assets: [],
    call_asset: { enabled: false, phone: '' }, price_assets: [],
    promotion_asset: { enabled: false, text: '' } };
  d.audiences = []; d.enhanced_conversions = false; d.consent_mode = false;
  d.conversion_actions = d.conversion_actions.map(a =>
    a.id === 'purchase' ? { ...a, primary: false } : a.id === 'add_to_cart' ? { ...a, primary: true } : a);
  d.landing = { headline_match: 'poor', cta: 'poor', trust: 'poor', mobile: 'average', speed: 'poor' };
  d.tracking_enabled = false;
  return normalizeDraft(d);
}
function loadDraft(mode: Mode): Draft {
  try {
    const raw = localStorage.getItem(`adlab-draft-${mode}-v1`);
    if (raw) {
      const d = JSON.parse(raw) as Draft;
      if (d && d.campaign && Array.isArray(d.ad_groups) && d.ad_groups.length)
        return normalizeDraft(d);
    }
  } catch { /* fall through to template */ }
  return mode === 'guided' ? guidedDraft() : independentDraft();
}

function validate(d: Draft, mode: Mode): { errors: VErr[]; warnings: VErr[] } {
  const errors: VErr[] = []; const warnings: VErr[] = [];
  const ind = mode === 'independent';
  if (!d.objective) errors.push({ step: 0, field: 'objective', message: 'Choose a campaign objective.' });
  else if (d.objective !== 'sales') warnings.push({ step: 0, field: 'objective', message: `Objective is ${d.objective}, but this scenario conversion is Purchase — Sales usually fits best.` });
  if (d.campaign.name.trim().length < 3) errors.push({ step: 1, field: 'campaign.name', message: 'Give the campaign a name (at least 3 characters).' });
  if (!d.campaign.locations.length) errors.push({ step: 1, field: 'campaign.locations', message: 'Select at least one target location.' });
  if (!(d.campaign.daily_budget_inr > 0)) errors.push({ step: 1, field: 'campaign.daily_budget_inr', message: 'Daily budget must be more than ₹0.' });
  else if (d.campaign.daily_budget_inr * 30 > BUDGET_CAP_30D)
    warnings.push({ step: 1, field: 'campaign.daily_budget_inr', message: `30-day projection ${inr(d.campaign.daily_budget_inr * 30)} exceeds the ${inr(BUDGET_CAP_30D)} scenario cap.` });
  if (d.campaign.bidding === 'target_cpa' && !(d.campaign.target_cpa_inr > 0))
    errors.push({ step: 1, field: 'campaign.target_cpa_inr', message: 'Enter a target CPA value for Target CPA bidding.' });
  if (d.campaign.bidding === 'target_roas' && !(d.campaign.target_roas_percent > 0))
    errors.push({ step: 1, field: 'settings.target_roas_percent', message: 'Enter a target ROAS % (e.g. 400) for Target ROAS bidding.' });
  if (d.campaign.bidding === 'manual_cpc' && !(d.campaign.max_cpc > 0))
    errors.push({ step: 1, field: 'settings.max_cpc', message: 'Enter a maximum CPC for Manual CPC bidding.' });
  if (!d.schedule.days.length)
    errors.push({ step: 1, field: 'schedule.days', message: 'Pick at least one day in the ad schedule.' });
  if (d.schedule.end_hour <= d.schedule.start_hour)
    errors.push({ step: 1, field: 'schedule', message: 'Ad schedule end hour must be after the start hour.' });
  if (d.campaign_type === 'pmax') {
    const ag = d.pmax.asset_group;
    const minH = ind ? 5 : 3; const minD = ind ? 2 : 1;
    if (ag.headlines.filter(h => h.trim()).length < minH)
      errors.push({ step: 2, field: 'pmax.asset_group.headlines', message: `Asset group: write at least ${minH} headlines (${ag.headlines.filter(h => h.trim()).length} now).` });
    if (ag.descriptions.filter(x => x.trim()).length < minD)
      errors.push({ step: 2, field: 'pmax.asset_group.descriptions', message: `Asset group: write at least ${minD} description${minD > 1 ? 's' : ''}.` });
    if (!ag.business_name.trim())
      errors.push({ step: 2, field: 'pmax.asset_group.business_name', message: 'Asset group: enter the business name.' });
    if (!ag.logo_text.trim())
      warnings.push({ step: 2, field: 'pmax.asset_group.logo_text', message: 'Asset group has no logo text — add one for stronger asset strength.' });
    if (!ag.images.length)
      warnings.push({ step: 2, field: 'pmax.asset_group.images', message: 'Asset group has no images — Performance Max needs images to show everywhere.' });
    if (!/^https?:\/\/[^\s]+\.[^\s]+/.test(ag.final_url.trim()))
      errors.push({ step: 2, field: 'pmax.asset_group.final_url', message: 'Asset group: enter a valid final URL (https://…).' });
    if (!d.pmax.audience_signals.length)
      warnings.push({ step: 3, field: 'pmax.audience_signals', message: 'No audience signals — the system has to guess who your buyers are.' });
  }
  const matchTypes = new Set<string>();
  if (d.campaign_type !== 'pmax') d.ad_groups.forEach((g, gi) => {
    const label = g.name.trim() || `Ad group ${gi + 1}`;
    if (!g.name.trim()) errors.push({ step: 2, field: `ad_groups[${gi}].name`, message: `Name ad group ${gi + 1}.` });
    const minKw = ind ? 3 : 1;
    if (g.keywords.length < minKw)
      errors.push({ step: 2, field: `ad_groups[${gi}].keywords`, message: `${label}: add at least ${minKw} keyword${minKw > 1 ? 's' : ''} (${g.keywords.length} now).` });
    g.keywords.forEach(k => matchTypes.add(k.match_type));
    const headlines = g.ad.headlines.filter(x => x.trim());
    const descriptions = g.ad.descriptions.filter(x => x.trim());
    const minH = ind ? 5 : 3; const minD = ind ? 2 : 1;
    if (headlines.length < minH)
      errors.push({ step: 3, field: `ad_groups[${gi}].ad.headlines`, message: `${label} ad: write at least ${minH} headlines (${headlines.length} now).` });
    if (descriptions.length < minD)
      errors.push({ step: 3, field: `ad_groups[${gi}].ad.descriptions`, message: `${label} ad: write at least ${minD} description${minD > 1 ? 's' : ''} (${descriptions.length} now).` });
    if (!/^https?:\/\/[^\s]+\.[^\s]+/.test(g.ad.final_url.trim()))
      errors.push({ step: 3, field: `ad_groups[${gi}].ad.final_url`, message: `${label} ad: enter a valid final URL (https://…).` });
  });
  if (d.campaign_type !== 'pmax') {
    if (ind && matchTypes.size < 2)
      errors.push({ step: 2, field: 'keywords.match_type', message: 'Use at least 2 different match types (Exact / Phrase / Broad) across the campaign.' });
    const minNeg = ind ? 3 : 1;
    if (d.negatives.length < minNeg)
      errors.push({ step: 2, field: 'negatives', message: `Add at least ${minNeg} negative keyword${minNeg > 1 ? 's' : ''} (${d.negatives.length} now).` });
    const assetRules: ['sitelinks' | 'callouts' | 'snippets', number][] = ind
      ? [['sitelinks', 2], ['callouts', 2], ['snippets', 1]]
      : [['sitelinks', 1], ['callouts', 1], ['snippets', 1]];
    assetRules.forEach(([key, min]) => {
      if (d.assets[key].length < min)
        errors.push({ step: 4, field: `assets.${key}`, message: `Select at least ${min} ${key.slice(0, -1)}${min > 1 ? 's' : ''} (${d.assets[key].length} now).` });
    });
  }
  if (d.assets.call_asset.enabled && d.assets.call_asset.phone.replace(/\D/g, '').length < 10)
    errors.push({ step: 4, field: 'assets.call_asset.phone', message: 'Call asset is on — enter a valid phone number (10+ digits).' });
  if (d.assets.promotion_asset.enabled && !d.assets.promotion_asset.text.trim())
    errors.push({ step: 4, field: 'assets.promotion_asset.text', message: 'Promotion asset is on — enter the promotion text.' });
  const purchase = d.conversion_actions.find(a => a.id === 'purchase');
  if (!purchase?.enabled)
    warnings.push({ step: 5, field: 'conversion_actions.purchase', message: 'Purchase conversion action is disabled — Smart Bidding cannot optimise for sales.' });
  else if (!purchase.primary)
    warnings.push({ step: 5, field: 'conversion_actions.purchase.primary', message: 'Purchase is a Secondary conversion — bidding will optimise for the Primary action instead of sales.' });
  (Object.keys(d.landing) as (keyof Draft['landing'])[]).forEach(key => {
    if (!d.landing[key])
      errors.push({ step: 5, field: `landing.${key}`, message: `Rate the landing page: ${key.replace('_', ' ')} (Good / Average / Poor).` });
  });
  if (!d.tracking_enabled)
    warnings.push({ step: 5, field: 'tracking_enabled', message: 'Conversion tracking is OFF — purchases will not be measured. This can be a critical failure.' });
  return { errors, warnings };
}

const HINTS: Record<number, string> = {
  0: 'Hint: the scenario conversion is a Purchase, so Sales is the objective that matches the money goal. Then pick Search (you control keywords) or Performance Max (the system finds buyers across channels).',
  1: 'Hint: ₹650/day × 30 days = ₹19,500, just under the ₹20,000 cap. Value bidding (Maximise value / Target ROAS) needs purchase tracking; Manual CPC gives you click-level control. Schedule and device adjustments shape when and where you show.',
  2: 'Hint: group keywords by theme (one ad group = one theme). Mix Exact for control with Phrase for reach, add negatives like “free” and “jobs”, and add audiences in Observation mode first so you can measure before restricting.',
  3: 'Hint: write 8+ different headlines, put the keyword in at least one, and add a benefit (free shipping, returns) plus a call to action.',
  4: 'Hint: assets make the ad bigger on the results page. Sitelinks, callouts, images, call, price and promotion assets usually lift click-through rate.',
  5: 'Hint: Purchase must be the Primary conversion action or Smart Bidding optimises for the wrong thing. Judge the landing page honestly too.',
  6: 'Hint: check the optimisation score, policy check and every section, fix red errors, then Publish. Same inputs always give the same simulated result.',
};
const PMAX_HINTS: Record<number, string> = {
  2: 'Hint: Performance Max has no keywords — your asset group IS the ad. Give it many different headlines, descriptions and images so the system can mix the best combination per channel.',
  3: 'Hint: audience signals are a starting hint, not a restriction — tell the system who your best buyers look like and let it expand from there.',
};
const hintFor = (step: number, d: Draft) =>
  (d.campaign_type === 'pmax' && PMAX_HINTS[step]) || HINTS[step];

/** Campaign payload. Legacy fields (campaign.bidding, assets arrays, …) are
    kept for the existing engine/tasks, and the agreed new contract fields
    (campaign_type, settings.bidding_strategy, conversion_actions, audiences,
    schedule, devices, extended assets, pmax) are sent alongside them. */
function buildInputs(draft: Draft, mode: Mode, adScenario: AdScenario) {
  const d = normalizeDraft(structuredClone(draft));
  const bidding = d.campaign.bidding;
  return {
    mode, objective: d.objective, conversion: adScenario.conversion || 'purchase',
    campaign_type: d.campaign_type,
    settings: {
      campaign_type: d.campaign_type,
      bidding_strategy: bidding,
      target_cpa_inr: bidding === 'target_cpa' ? d.campaign.target_cpa_inr : null,
      target_roas_percent: bidding === 'target_roas' ? d.campaign.target_roas_percent : null,
      max_cpc: bidding === 'manual_cpc' ? d.campaign.max_cpc : null,
      daily_budget_inr: d.campaign.daily_budget_inr,
      network: d.campaign.network, locations: d.campaign.locations,
      radius_km: d.campaign.radius_km, language: d.campaign.language,
      schedule: d.schedule, devices: d.devices,
    },
    campaign: { name: d.campaign.name.trim(), network: d.campaign.network,
      locations: d.campaign.locations, radius_km: d.campaign.radius_km,
      language: d.campaign.language, daily_budget_inr: d.campaign.daily_budget_inr,
      bidding, bidding_strategy: bidding,
      target_cpa_inr: bidding === 'target_cpa' ? d.campaign.target_cpa_inr : null,
      target_roas_percent: bidding === 'target_roas' ? d.campaign.target_roas_percent : null,
      max_cpc: bidding === 'manual_cpc' ? d.campaign.max_cpc : null },
    ad_groups: d.ad_groups.map(g => ({
      name: g.name.trim(),
      keywords: g.keywords.map(k => ({ text: k.text, match_type: k.match_type,
        monthly_searches: k.monthly_searches ?? null, competition: k.competition ?? null,
        cpc_low_inr: k.cpc_low_inr ?? null, cpc_high_inr: k.cpc_high_inr ?? null,
        max_cpc: bidding === 'manual_cpc' ? (k.max_cpc ?? d.campaign.max_cpc) : (k.max_cpc ?? null) })),
      ad: { final_url: g.ad.final_url.trim(), path1: g.ad.path1.trim(), path2: g.ad.path2.trim(),
        headlines: g.ad.headlines.map(x => x.trim()).filter(Boolean),
        descriptions: g.ad.descriptions.map(x => x.trim()).filter(Boolean) },
    })),
    negatives: d.negatives,
    assets: {
      sitelinks: d.assets.sitelinks, callouts: d.assets.callouts, snippets: d.assets.snippets,
      image_assets: d.assets.image_assets,
      call_asset: { enabled: d.assets.call_asset.enabled, phone: d.assets.call_asset.phone.trim() },
      price_assets: d.assets.price_assets,
      promotion_asset: { enabled: d.assets.promotion_asset.enabled, text: d.assets.promotion_asset.text.trim() },
    },
    landing: d.landing, tracking_enabled: d.tracking_enabled,
    conversion_actions: d.conversion_actions.map(a => ({ ...a })),
    enhanced_conversions: d.enhanced_conversions,
    consent_mode: d.consent_mode,
    audiences: d.audiences.map(a => ({ ...a })),
    schedule: { days: [...d.schedule.days], start_hour: d.schedule.start_hour, end_hour: d.schedule.end_hour },
    devices: { ...d.devices },
    pmax: {
      asset_group: {
        headlines: d.pmax.asset_group.headlines.map(x => x.trim()).filter(Boolean),
        descriptions: d.pmax.asset_group.descriptions.map(x => x.trim()).filter(Boolean),
        images: [...d.pmax.asset_group.images],
        logo_text: d.pmax.asset_group.logo_text.trim(),
        business_name: d.pmax.asset_group.business_name.trim(),
        final_url: d.pmax.asset_group.final_url.trim(),
      },
      audience_signals: [...d.pmax.audience_signals],
    },
  };
}

/* ---------- optimisation score, recommendations, policy, QS ---------- */

/** Backend percents may arrive as 0–1 or 0–100; display either correctly. */
const pctText = (v: unknown): string => {
  const n = Number(v);
  if (v == null || !Number.isFinite(n)) return '—';
  const pct = Math.abs(n) <= 1 ? n * 100 : n;
  return `${num(pct, pct % 1 ? 1 : 0)}%`;
};
const asArray = (v: unknown): any[] => (Array.isArray(v) ? v : []);

function policyIssuesClient(d: Draft): PolicyIssue[] {
  const issues: PolicyIssue[] = [];
  const scan = (text: string, field: string) => {
    const t = (text || '').trim();
    if (!t) return;
    if (/(\+?\d[\d\s-]{8,}\d)/.test(t))
      issues.push({ severity: 'disapproved', field, message: `Phone number in ad text: “${t}”`, fix: 'Remove the number from the ad and use a call asset instead.' });
    if (/\b(best|cheapest|guaranteed|number one|#1|100%|lowest prices?|unbeatable)\b/i.test(t))
      issues.push({ severity: 'disapproved', field, message: `Unsubstantiated superlative claim: “${t}”`, fix: 'Remove words like “best”, “cheapest” or “guaranteed” unless you can prove them.' });
    if (/!!|!{2,}|\?\?/.test(t))
      issues.push({ severity: 'disapproved', field, message: `Excessive punctuation: “${t}”`, fix: 'Use at most one exclamation mark, and not in a headline.' });
    const caps = t.split(/\s+/).find(w => /^[A-Z]{4,}$/.test(w.replace(/[^A-Za-z]/g, '')));
    if (caps)
      issues.push({ severity: 'limited', field, message: `ALL-CAPS word “${caps}” in: “${t}”`, fix: 'Use normal sentence case — shouting in caps limits the ad.' });
  };
  if (d.campaign_type === 'pmax') {
    d.pmax.asset_group.headlines.forEach((h, i) => scan(h, `pmax.asset_group.headlines[${i}]`));
    d.pmax.asset_group.descriptions.forEach((x, i) => scan(x, `pmax.asset_group.descriptions[${i}]`));
    scan(d.pmax.asset_group.business_name, 'pmax.asset_group.business_name');
  } else {
    d.ad_groups.forEach((g, gi) => {
      g.ad.headlines.forEach((h, i) => scan(h, `ad_groups[${gi}].ad.headlines[${i}]`));
      g.ad.descriptions.forEach((x, i) => scan(x, `ad_groups[${gi}].ad.descriptions[${i}]`));
    });
  }
  if (d.assets.promotion_asset.enabled) scan(d.assets.promotion_asset.text, 'assets.promotion_asset.text');
  const seen = new Set<string>();
  return issues.filter(i => { const k = `${i.field}|${i.message}`; if (seen.has(k)) return false; seen.add(k); return true; });
}
const normalizePolicy = (raw: unknown): PolicyIssue[] => asArray(raw).map((x: any) => ({
  severity: String(x?.severity || x?.status || 'limited').toLowerCase(),
  field: x?.field ? String(x.field) : undefined,
  message: String(x?.message || x?.reason || x || 'Policy issue'),
  fix: x?.fix ? String(x.fix) : undefined,
}));
const cleanAdText = (t: string): string => t
  .replace(/(\+?\d[\d\s-]{8,}\d)/g, '')
  .replace(/\b(best|cheapest|guaranteed|number one|unbeatable)\b/gi, '')
  .replace(/#1/g, '').replace(/100%/g, '')
  .replace(/!{2,}/g, '').replace(/\?{2,}/g, '?')
  .split(/\s+/).map(w => /^[A-Z]{4,}$/.test(w) ? w[0] + w.slice(1).toLowerCase() : w).join(' ')
  .replace(/\s+/g, ' ').trim();

type QsLevel = 'Above average' | 'Average' | 'Below average';
const qsLevel = (v: unknown): QsLevel => {
  const s = String(v ?? '').toLowerCase();
  if (s.includes('above')) return 'Above average';
  if (s.includes('below')) return 'Below average';
  return 'Average';
};
function landingScore(d: Draft): number {
  const vals = Object.values(d.landing);
  const rated = vals.filter(Boolean);
  if (!rated.length) return 0.5;
  return rated.reduce((a, v) => a + (v === 'good' ? 1 : v === 'average' ? 0.5 : 0), 0) / vals.length;
}
function estimateQs(k: { text: string; match_type?: string; competition?: string },
  group: AdGroup | undefined, d: Draft): { score: number; components: Record<string, QsLevel> } {
  const headlines = (group?.ad.headlines || []).filter(h => h.trim());
  const kwWords = k.text.toLowerCase().split(/\s+/).filter(w => w.length > 3);
  const inHeadline = headlines.some(h => kwWords.some(w => h.toLowerCase().includes(w)));
  const expected: QsLevel = k.match_type === 'exact' ? 'Above average'
    : k.match_type === 'broad' ? 'Below average' : 'Average';
  const relevance: QsLevel = inHeadline && headlines.length >= 5 ? 'Above average'
    : inHeadline || headlines.length >= 3 ? 'Average' : 'Below average';
  const ls = landingScore(d);
  const landing: QsLevel = ls >= 0.75 ? 'Above average' : ls >= 0.4 ? 'Average' : 'Below average';
  const pts = (l: QsLevel) => l === 'Above average' ? 1.6 : l === 'Below average' ? -1.6 : 0;
  const score = Math.max(1, Math.min(10, Math.round(5.5 + pts(expected) + pts(relevance) + pts(landing)
    + (group ? (adStrength(group).pct - 60) / 40 : 0))));
  return { score, components: { expected_ctr: expected, ad_relevance: relevance, landing_experience: landing } };
}

function computeOptimisation(d: Draft): { score: number; recommendations: Recommendation[] } {
  const recs: Recommendation[] = [];
  let earned = 0; let max = 0;
  const check = (points: number, of: number, rec?: Omit<Recommendation, 'impact_percent'>) => {
    const got = Math.max(0, Math.min(of, points));
    earned += got; max += of;
    if (rec && got < of - 0.01)
      recs.push({ ...rec, impact_percent: Math.max(1, Math.round(((of - got) / 107) * 100)) });
  };
  const pmax = d.campaign_type === 'pmax';
  check(d.objective === 'sales' ? 4 : d.objective ? 1 : 0, 4,
    { id: 'objective', action: 'fix_objective', title: 'Match the objective to the Purchase conversion', detail: 'Sales objective tells bidding to optimise for purchases.' });
  const overCap = d.campaign.daily_budget_inr * 30 > BUDGET_CAP_30D;
  check(overCap ? 0 : d.campaign.daily_budget_inr >= 200 ? 8 : 4, 8,
    overCap
      ? { id: 'budget_cap', action: 'fix_budget_cap', title: 'Fix the budget cap', detail: `30-day projection ${inr(d.campaign.daily_budget_inr * 30)} exceeds the ${inr(BUDGET_CAP_30D)} cap. Set ₹650/day.` }
      : { id: 'budget_low', action: 'fix_budget_cap', title: 'Raise the daily budget', detail: 'A very small budget starves learning. ₹650/day fits the cap.' });
  const biddingPts = ['maximize_conversions', 'maximize_value', 'target_cpa', 'target_roas'].includes(d.campaign.bidding) ? 8
    : d.campaign.bidding === 'manual_cpc' ? 5 : 2;
  check(biddingPts, 8,
    { id: 'bidding', action: 'switch_bidding', title: 'Switch to conversion-based bidding', detail: 'Maximise conversions / value bids for purchases, not just clicks.' });
  check(d.tracking_enabled ? 10 : 0, 10,
    { id: 'tracking', action: 'enable_tracking', title: 'Turn on conversion tracking', detail: 'Without purchase tracking, bidding and reports are blind.' });
  const purchase = d.conversion_actions.find(a => a.id === 'purchase');
  check(purchase?.enabled && purchase.primary ? 6 : purchase?.enabled ? 2 : 0, 6,
    { id: 'primary_conversion', action: 'fix_primary_conversion', title: 'Make Purchase the Primary conversion', detail: 'Primary actions drive Smart Bidding; secondary ones only observe.' });
  check(d.enhanced_conversions ? 3 : 0, 3,
    { id: 'enhanced', action: 'enable_enhanced_conversions', title: 'Enable enhanced conversions', detail: 'Recovers purchases lost to cookie limits, privacy-safely.' });
  check(d.consent_mode ? 2 : 0, 2,
    { id: 'consent', action: 'enable_consent_mode', title: 'Enable consent mode', detail: 'Models conversions when users decline cookies.' });
  const minHeadlines = pmax ? d.pmax.asset_group.headlines.filter(h => h.trim()).length
    : Math.min(...d.ad_groups.map(g => g.ad.headlines.filter(h => h.trim()).length), 15);
  check((Math.min(minHeadlines, 8) / 8) * 10, 10,
    { id: 'headlines', action: 'add_headlines', title: 'Add more headlines', detail: 'Aim for 8+ different headlines so the system can mix the best combination.' });
  const minDesc = pmax ? d.pmax.asset_group.descriptions.filter(x => x.trim()).length
    : Math.min(...d.ad_groups.map(g => g.ad.descriptions.filter(x => x.trim()).length), 4);
  check((Math.min(minDesc, 2) / 2) * 4, 4,
    { id: 'descriptions', action: 'add_descriptions', title: 'Add more descriptions', detail: 'Two descriptions per ad give the system a choice.' });
  if (pmax) {
    check((Math.min(d.pmax.asset_group.images.length, 3) / 3) * 6
      + (Math.min(d.pmax.audience_signals.length, 2) / 2) * 4, 10,
      d.pmax.asset_group.images.length < 3
        ? { id: 'pmax_images', action: 'add_images', title: 'Add asset-group images', detail: 'Performance Max needs images to show on visual channels.' }
        : { id: 'signals', action: 'add_audience_signals', title: 'Add audience signals', detail: 'Signals tell the system who your buyers look like.' });
    check((d.pmax.asset_group.business_name.trim() ? 3 : 0)
      + (d.pmax.asset_group.logo_text.trim() ? 2 : 0)
      + (/^https?:\/\//.test(d.pmax.asset_group.final_url) ? 2 : 0), 7,
      { id: 'asset_group_basics', action: 'complete_asset_group', title: 'Complete the asset group', detail: 'Business name, logo text and final URL are required basics.' });
  } else {
    const kws = d.ad_groups.flatMap(g => g.keywords);
    const mix = new Set(kws.map(k => k.match_type)).size;
    const broadShare = kws.length ? kws.filter(k => k.match_type === 'broad').length / kws.length : 0;
    check((Math.min(kws.length, 6) / 6) * 6 + (mix >= 2 ? 4 : mix * 2), 10,
      kws.length < 6
        ? { id: 'keywords', action: 'add_keywords', title: 'Add more keywords', detail: 'Six or more themed keywords give the campaign enough reach.' }
        : { id: 'match_mix', action: 'broaden_match', title: 'Broaden your match-type mix', detail: 'Mix Exact control with Phrase/Broad reach.' });
    if (broadShare > 0.6 && kws.length >= 3)
      recs.push({ id: 'narrow_match', action: 'narrow_match', impact_percent: 4,
        title: 'Tighten broad match', detail: 'Most keywords are Broad — expect wasteful search terms. Narrow some to Phrase/Exact.' });
    check((Math.min(d.negatives.length, 5) / 5) * 7, 7,
      { id: 'negatives', action: 'add_negatives', title: 'Add negative keywords', detail: 'Block free/jobs/wholesale searches before they waste budget.' });
  }
  const assetItems = [d.assets.sitelinks.length >= 2, d.assets.callouts.length >= 2,
    d.assets.snippets.length >= 1, d.assets.image_assets.length >= 1,
    d.assets.call_asset.enabled, d.assets.price_assets.length >= 1,
    d.assets.promotion_asset.enabled].filter(Boolean).length;
  check((assetItems / 7) * 10, 10,
    { id: 'assets', action: 'add_assets', title: 'Add more asset types', detail: 'Sitelinks, callouts, images, call, price and promotion assets make the ad bigger.' });
  check(landingScore(d) * 10, 10,
    { id: 'landing', action: 'improve_landing', title: 'Improve the landing page', detail: 'Headline match, CTA, trust, mobile and speed decide whether clicks become purchases.' });
  check(d.audiences.length ? 5 : 0, 5,
    { id: 'audience', action: 'add_audience', title: 'Add an audience (Observation)', detail: 'Observe remarketing visitors first; restrict only with data.' });
  const tightLocation = d.campaign.locations.length === 1
    && !/all india/i.test(d.campaign.locations[0]);
  check(tightLocation ? 5 : d.campaign.locations.length ? 2 : 0, 5,
    { id: 'location', action: 'fix_location', title: 'Tighten location targeting', detail: 'One city + radius spends where your buyers are.' });
  const deliberateSchedule = d.schedule.days.length < 7 || d.schedule.start_hour > 0 || d.schedule.end_hour < 24;
  const deviceAdj = [d.devices.mobile_adjust_percent, d.devices.desktop_adjust_percent, d.devices.tablet_adjust_percent].some(v => v !== 0);
  check((deliberateSchedule ? 3 : 0) + (deviceAdj ? 2 : 0), 5,
    !deliberateSchedule
      ? { id: 'schedule', action: 'set_schedule', title: 'Set an ad schedule', detail: 'Show ads when buyers shop, not at 3 a.m.' }
      : { id: 'devices', action: 'device_adjustments', title: 'Add a device bid adjustment', detail: 'Most kurti shopping is mobile — bid a little more there.' });
  const policy = policyIssuesClient(d);
  if (policy.some(i => i.severity === 'disapproved'))
    recs.push({ id: 'policy', action: 'fix_policy', impact_percent: 6,
      title: 'Fix policy issues in your ad text', detail: policy.find(i => i.severity === 'disapproved')?.message });
  recs.sort((a, b) => (b.impact_percent || 0) - (a.impact_percent || 0));
  return { score: Math.round((earned / Math.max(1, max)) * 100), recommendations: recs };
}

const SUGGESTED_KEYWORDS: BankKeyword[] = [
  { text: 'cotton kurtis online', monthly_searches: 12100, competition: 'Medium', cpc_low_inr: 9, cpc_high_inr: 21, theme: 'Cotton kurtis' },
  { text: 'buy kurtis online', monthly_searches: 18100, competition: 'High', cpc_low_inr: 14, cpc_high_inr: 32, theme: 'Transactional' },
  { text: 'festive kurtis', monthly_searches: 6600, competition: 'Medium', cpc_low_inr: 10, cpc_high_inr: 24, theme: 'Festive' },
  { text: 'office wear kurtis', monthly_searches: 5400, competition: 'Low', cpc_low_inr: 7, cpc_high_inr: 16, theme: 'Office wear' },
  { text: 'daily wear cotton kurtis', monthly_searches: 4800, competition: 'Low', cpc_low_inr: 5, cpc_high_inr: 13, theme: 'Cotton kurtis' },
  { text: 'anarkali kurtis online', monthly_searches: 9900, competition: 'Medium', cpc_low_inr: 10, cpc_high_inr: 23, theme: 'Anarkali' },
];

/** Apply a recommendation to a cloned draft. Returns where to jump + a
    human message. Unknown actions jump to the most relevant step. */
function applyRecommendation(d: Draft, rec: Recommendation): { step: number; message: string; changed: boolean } {
  const a = `${rec.action || ''} ${rec.id || ''} ${rec.title || ''}`.toLowerCase();
  const has = (...words: string[]) => words.some(w => a.includes(w));
  const fillHeadlines = (slots: string[], target: number) => {
    let added = 0;
    for (const s of SUGGESTED_HEADLINES) {
      if (slots.filter(h => h.trim()).length >= target) break;
      if (slots.some(h => h.trim().toLowerCase() === s.toLowerCase())) continue;
      const i = slots.findIndex(h => !h.trim());
      if (i < 0) break;
      slots[i] = s; added++;
    }
    return added;
  };
  if (has('headline')) {
    let added = 0;
    if (d.campaign_type === 'pmax') added = fillHeadlines(d.pmax.asset_group.headlines, 10);
    else d.ad_groups.forEach(g => { added += fillHeadlines(g.ad.headlines, 8); });
    return { step: d.campaign_type === 'pmax' ? 2 : 3, changed: added > 0,
      message: added ? `Added ${added} suggested headline${added > 1 ? 's' : ''} to your draft.` : 'Headlines already look complete — review them in the Ads step.' };
  }
  if (has('description')) {
    let added = 0;
    const fill = (slots: string[]) => SUGGESTED_DESCRIPTIONS.forEach(s => {
      if (slots.filter(x => x.trim()).length >= 2 || slots.includes(s)) return;
      const i = slots.findIndex(x => !x.trim()); if (i >= 0) { slots[i] = s; added++; }
    });
    if (d.campaign_type === 'pmax') fill(d.pmax.asset_group.descriptions);
    else d.ad_groups.forEach(g => fill(g.ad.descriptions));
    return { step: d.campaign_type === 'pmax' ? 2 : 3, changed: added > 0, message: `Added ${added} description${added === 1 ? '' : 's'} to your draft.` };
  }
  if (has('negative')) {
    const before = d.negatives.length;
    d.negatives = [...new Set([...d.negatives, ...SUGGESTED_NEGATIVES])].slice(0, Math.max(before, 6));
    return { step: 2, changed: d.negatives.length > before, message: `Negative keywords now: ${d.negatives.join(', ')}.` };
  }
  if (has('budget')) {
    d.campaign.daily_budget_inr = 650;
    return { step: 1, changed: true, message: 'Daily budget set to ₹650 (₹19,500 / 30 days, inside the cap).' };
  }
  if (has('policy', 'disapprov', 'superlative', 'caps')) {
    if (d.campaign_type === 'pmax') {
      d.pmax.asset_group.headlines = d.pmax.asset_group.headlines.map(cleanAdText);
      d.pmax.asset_group.descriptions = d.pmax.asset_group.descriptions.map(cleanAdText);
    } else d.ad_groups.forEach(g => {
      g.ad.headlines = g.ad.headlines.map(cleanAdText);
      g.ad.descriptions = g.ad.descriptions.map(cleanAdText);
    });
    d.assets.promotion_asset.text = cleanAdText(d.assets.promotion_asset.text);
    return { step: 6, changed: true, message: 'Cleaned policy-risk words/punctuation from your ad text. Re-check the policy panel.' };
  }
  if (has('enhanced')) { d.enhanced_conversions = true; return { step: 5, changed: true, message: 'Enhanced conversions switched ON.' }; }
  if (has('consent')) { d.consent_mode = true; return { step: 5, changed: true, message: 'Consent mode switched ON.' }; }
  if (has('tracking', 'primary', 'conversion_action', 'conversion action')) {
    d.tracking_enabled = true;
    d.conversion_actions = d.conversion_actions.map(x => x.id === 'purchase'
      ? { ...x, enabled: true, primary: true } : x);
    d.enhanced_conversions = true;
    return { step: 5, changed: true, message: 'Tracking ON and Purchase set as the Primary conversion action.' };
  }
  if (has('audience_signal', 'signal')) {
    d.pmax.audience_signals = [...new Set([...d.pmax.audience_signals, SIGNAL_OPTIONS[0], SIGNAL_OPTIONS[1]])];
    return { step: 3, changed: true, message: 'Added audience signals to the asset group.' };
  }
  if (has('audience', 'remarketing', 'segment')) {
    if (!d.audiences.some(x => x.id === 'remarketing_visitors'))
      d.audiences.push({ ...AUDIENCE_CATALOG[2] });
    else d.audiences = d.audiences.map(x => x.id === 'remarketing_visitors'
      ? { ...x, mode: 'observation' as const, bid_adjustment_percent: 20 } : x);
    return { step: 2, changed: true, message: 'Added Remarketing: website visitors in Observation mode (+20%).' };
  }
  if (has('landing', 'quality')) {
    d.landing = { headline_match: 'good', cta: 'good', trust: 'good', mobile: 'good', speed: 'good' };
    return { step: 5, changed: true, message: 'Landing factors set to Good — make sure the real page earns it.' };
  }
  if (has('broaden')) {
    let changed = 0;
    d.ad_groups.forEach(g => g.keywords.forEach((k, i) => {
      if (k.match_type === 'exact' && i % 2 === 1) { k.match_type = 'phrase'; changed++; }
    }));
    if (!changed) d.ad_groups.forEach(g => g.keywords.forEach(k => {
      if (k.match_type === 'phrase' && !changed) { k.match_type = 'broad'; changed++; }
    }));
    return { step: 2, changed: changed > 0, message: changed ? 'Broadened some match types for more reach.' : 'Match types already mixed — review them in the keywords step.' };
  }
  if (has('narrow', 'tighten_match', 'tighten match')) {
    let changed = 0;
    d.ad_groups.forEach(g => g.keywords.forEach((k, i) => {
      if (k.match_type === 'broad') { k.match_type = i % 2 ? 'exact' : 'phrase'; changed++; }
    }));
    return { step: 2, changed: changed > 0, message: changed ? `Narrowed ${changed} broad keyword${changed > 1 ? 's' : ''} to Phrase/Exact.` : 'No broad keywords to narrow.' };
  }
  if (has('keyword')) {
    const g = d.ad_groups[0];
    let added = 0;
    for (const s of SUGGESTED_KEYWORDS) {
      if (d.ad_groups.flatMap(x => x.keywords).length >= 6) break;
      if (d.ad_groups.some(x => x.keywords.some(k => k.text === s.text))) continue;
      g.keywords.push({ ...s, match_type: added % 2 ? 'exact' : 'phrase' }); added++;
    }
    return { step: 2, changed: added > 0, message: added ? `Added ${added} suggested keyword${added > 1 ? 's' : ''} to ${g.name || 'the first ad group'}.` : 'Keyword count already healthy.' };
  }
  if (has('image')) {
    d.assets.image_assets = [...new Set([...d.assets.image_assets, ...IMAGE_ASSET_OPTIONS.slice(0, 3)])];
    if (d.campaign_type === 'pmax')
      d.pmax.asset_group.images = [...new Set([...d.pmax.asset_group.images, ...IMAGE_ASSET_OPTIONS.slice(0, 3)])];
    return { step: d.campaign_type === 'pmax' ? 2 : 4, changed: true, message: 'Added image assets (labelled placeholders).' };
  }
  if (has('add_assets', 'assets', 'sitelink', 'callout')) {
    if (d.assets.sitelinks.length < 2) d.assets.sitelinks = [...new Set([...d.assets.sitelinks, 'New Arrivals', 'Festive Collection', 'Cotton Kurtis'])];
    if (d.assets.callouts.length < 2) d.assets.callouts = [...new Set([...d.assets.callouts, 'Free Shipping in India', 'Easy 7-Day Returns', 'COD Available'])];
    if (!d.assets.snippets.length) d.assets.snippets = ['Styles: Anarkali, Straight, A-Line'];
    if (!d.assets.image_assets.length) d.assets.image_assets = [IMAGE_ASSET_OPTIONS[0]];
    d.assets.call_asset = { enabled: true, phone: d.assets.call_asset.phone || '+91 90000 00000' };
    if (!d.assets.price_assets.length) d.assets.price_assets = [PRICE_ASSET_OPTIONS[0]];
    d.assets.promotion_asset = { enabled: true, text: d.assets.promotion_asset.text || 'Festive sale: up to 40% off' };
    return { step: 4, changed: true, message: 'Enabled sitelinks, callouts, snippets, image, call, price and promotion assets.' };
  }
  if (has('complete_asset_group', 'business', 'logo')) {
    const ag = d.pmax.asset_group;
    if (!ag.business_name.trim()) ag.business_name = 'KurtiKart (simulated store)';
    if (!ag.logo_text.trim()) ag.logo_text = 'KurtiKart';
    if (!/^https?:\/\//.test(ag.final_url)) ag.final_url = 'https://example-clothing-store.in/kurtis';
    return { step: 2, changed: true, message: 'Completed business name, logo text and final URL.' };
  }
  if (has('roas')) { d.campaign.bidding = 'target_roas'; d.campaign.target_roas_percent = d.campaign.target_roas_percent || 400;
    return { step: 1, changed: true, message: `Bidding set to Target ROAS ${d.campaign.target_roas_percent}%.` }; }
  if (has('value')) { d.campaign.bidding = 'maximize_value';
    return { step: 1, changed: true, message: 'Bidding set to Maximise conversion value.' }; }
  if (has('bidding', 'cpa', 'smart')) { d.campaign.bidding = 'maximize_conversions';
    return { step: 1, changed: true, message: 'Bidding set to Maximise conversions.' }; }
  if (has('location', 'radius', 'geo')) {
    d.campaign.locations = ['Coimbatore']; d.campaign.radius_km = 25;
    return { step: 1, changed: true, message: 'Location tightened to Coimbatore + 25 km.' };
  }
  if (has('schedule', 'hour')) {
    d.schedule = { days: [...WEEK_DAYS], start_hour: 8, end_hour: 22 };
    return { step: 1, changed: true, message: 'Ad schedule set to every day, 8:00–22:00.' };
  }
  if (has('device', 'mobile')) {
    d.devices.mobile_adjust_percent = 10;
    return { step: 1, changed: true, message: 'Mobile bid adjustment set to +10%.' };
  }
  if (has('objective')) { d.objective = 'sales';
    return { step: 0, changed: true, message: 'Objective set to Sales (matches the Purchase conversion).' }; }
  const step = has('keyword', 'negative', 'audience') ? 2
    : has('headline', 'ad copy', 'rsa') ? 3
    : has('asset', 'sitelink', 'callout') ? 4
    : has('landing', 'tracking', 'conversion') ? 5
    : has('budget', 'bidding', 'location', 'schedule', 'device') ? 1 : 6;
  return { step, changed: false, message: `Opened ${stepsFor(d)[step]} — apply this recommendation there: ${rec.title}` };
}

const normalizeRecommendations = (raw: unknown): Recommendation[] => asArray(raw).map((x: any, i: number) => ({
  id: String(x?.id || x?.action || `rec-${i}`),
  title: String(x?.title || x?.name || 'Recommendation'),
  detail: x?.detail || x?.description ? String(x.detail || x.description) : undefined,
  impact_percent: (() => { const v = Number(x?.impact_percent ?? x?.impact ?? x?.score_impact);
    return v > 0 ? Math.round(v <= 1 ? v * 100 : v) : undefined; })(),
  action: x?.action || x?.action_hint || x?.type ? String(x.action || x.action_hint || x.type) : undefined,
}));
const learningLabel = (v: unknown): string => {
  const pretty = (s: string) => s.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  if (typeof v === 'string' && v.trim()) return pretty(v.trim());
  if (v && typeof v === 'object') {
    const o = v as any;
    return pretty(String(o.status || o.label || o.state || 'Learning'));
  }
  return 'Learning';
};
function pmaxAssetStrength(d: Draft): { label: string; pct: number } {
  const ag = d.pmax.asset_group;
  const pct = Math.round(Math.min(100,
    (Math.min(ag.headlines.filter(h => h.trim()).length, 10) / 10) * 35
    + (Math.min(ag.descriptions.filter(x => x.trim()).length, 4) / 4) * 20
    + (Math.min(ag.images.length, 4) / 4) * 25
    + (ag.logo_text.trim() ? 8 : 0) + (ag.business_name.trim() ? 6 : 0)
    + (/^https?:\/\//.test(ag.final_url) ? 6 : 0)));
  return { pct, label: pct >= 85 ? 'Excellent' : pct >= 65 ? 'Good' : pct >= 40 ? 'Average' : 'Poor' };
}

/* Client-side fallbacks so every report panel still renders if the backend
   omits a newer field. All values are simulated/estimated and labelled. */
function fallbackSearchTerms(r: any, d: Draft): any[] {
  const rows = asArray(r?.keyword_results);
  const base = rows.length ? rows : d.ad_groups.flatMap(g => g.keywords.map(k => ({
    keyword: k.text, match_type: k.match_type, impressions: 900, clicks: 40, cost_inr: 800, conversions: 2 })));
  const wasteTerms = ['free kurti pattern download', 'kurti stitching jobs near me',
    'wholesale kurtis bulk price', 'kurti design images download'];
  const terms: any[] = [];
  base.slice(0, 6).forEach((k: any, i: number) => {
    const clicks = Math.max(1, Math.round((Number(k.clicks) || 20) * 0.55));
    const cost = Math.round((Number(k.cost_inr) || clicks * 18) * 0.55);
    terms.push({ term: String(k.keyword || k.text || ''), keyword: String(k.keyword || k.text || ''),
      match_type: k.match_type || 'phrase', impressions: Math.round((Number(k.impressions) || 800) * 0.55),
      clicks, ctr: k.ctr_pct ?? null, cost, conversions: Math.round((Number(k.conversions) || 0) * 0.7),
      waste: false, reason: 'Relevant query — matches the keyword intent.' });
    if (k.match_type === 'broad' || i < 2) {
      const wClicks = 8 + i * 5;
      terms.push({ term: wasteTerms[i % wasteTerms.length], keyword: String(k.keyword || k.text || ''),
        match_type: k.match_type || 'broad', impressions: wClicks * 22, clicks: wClicks,
        ctr: null, cost: wClicks * 16, conversions: 0, waste: true,
        reason: 'Clicks with no purchases — likely irrelevant intent. Add as a negative.' });
    }
  });
  return terms;
}
function fallbackDeviceSegments(r: any): any[] {
  const impressions = Number(r?.impressions) || 0, clicks = Number(r?.clicks) || 0;
  const cost = Number(r?.cost_inr ?? r?.spend_30d_inr) || 0, conv = Number(r?.conversions ?? r?.orders) || 0;
  return [['Mobile', 0.62], ['Desktop', 0.3], ['Tablet', 0.08]].map(([device, share]: any) => ({
    device, impressions: Math.round(impressions * share), clicks: Math.round(clicks * share),
    ctr: impressions ? (clicks / impressions) * 100 : null,
    cost: Math.round(cost * share), conversions: Math.round(conv * share),
  }));
}
function fallbackAuctionInsights(d: Draft): any[] {
  const seed = [...(d.campaign.name || 'adlab')].reduce((a, c) => a + c.charCodeAt(0), 0);
  return ['stylekart.example', 'ethnicwearhub.example', 'kurtihouse.example'].map((domain, i) => ({
    domain, impression_share: 34 + ((seed + i * 13) % 28),
    overlap_rate: 38 + ((seed + i * 7) % 30), position_above_rate: 22 + ((seed + i * 11) % 34),
    outranking_share: 30 + ((seed + i * 5) % 32),
  }));
}
function fallbackChannelBreakdown(r: any): any[] {
  const impressions = Number(r?.impressions) || 0, clicks = Number(r?.clicks) || 0;
  const cost = Number(r?.cost_inr ?? r?.spend_30d_inr) || 0, conv = Number(r?.conversions ?? r?.orders) || 0;
  return [['Search', 0.45], ['YouTube', 0.2], ['Display', 0.15], ['Discover', 0.12], ['Maps & other', 0.08]]
    .map(([channel, share]: any) => ({ channel, share_percent: share * 100,
      impressions: Math.round(impressions * share), clicks: Math.round(clicks * share),
      cost: Math.round(cost * share), conversions: Math.round(conv * share) }));
}
const normalizeChannels = (raw: unknown): any[] => {
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw === 'object')
    return Object.entries(raw as Record<string, any>).map(([channel, v]) =>
      typeof v === 'object' && v !== null ? { channel, ...v } : { channel, share_percent: v });
  return [];
};

function ScoreRing({ score, label = 'Optimisation score' }: { score: number; label?: string }) {
  const pct = Math.max(0, Math.min(100, Math.round(score) || 0));
  const r = 30, c = 2 * Math.PI * r;
  return (
    <div className="al-scorering" role="img" aria-label={`${label}: ${pct} percent`}>
      <svg viewBox="0 0 76 76" width="76" height="76">
        <circle cx="38" cy="38" r={r} className="al-ring-bg" />
        <circle cx="38" cy="38" r={r} className={`al-ring-fg ${pct >= 80 ? 'good' : pct >= 55 ? 'average' : 'poor'}`}
          strokeDasharray={`${(pct / 100) * c} ${c}`} transform="rotate(-90 38 38)" />
        <text x="38" y="43" textAnchor="middle" className="al-ring-text">{pct}%</text>
      </svg>
      <div><strong>{label}</strong>
        <small>{pct >= 80 ? 'Strong setup — small wins left.' : pct >= 55 ? 'Decent — apply the top recommendations.' : 'Needs work — start with the biggest impact items.'}</small></div>
    </div>
  );
}

function RecommendationsPanel({ score, recommendations, dismissed, onApply, onDismiss, limit, note }: {
  score: number; recommendations: Recommendation[]; dismissed: string[];
  onApply: (r: Recommendation) => void; onDismiss: (r: Recommendation) => void;
  limit?: number; note?: string;
}) {
  const [showAll, setShowAll] = useState(false);
  const visible = recommendations.filter(r => !dismissed.includes(r.id));
  const shown = limit && !showAll ? visible.slice(0, limit) : visible;
  return (
    <div className="al-recpanel">
      <ScoreRing score={score} />
      {note && <p className="al-muted al-recnote">{note}</p>}
      {visible.length === 0
        ? <p className="al-ok-text">✓ No open recommendations. Nice setup!</p>
        : shown.map(r => (
          <div key={r.id} className="al-reccard">
            <div className="al-rechead"><strong>{r.title}</strong>
              {r.impact_percent != null && <span className="al-pill green">+{num(r.impact_percent)}%</span>}</div>
            {r.detail && <p>{r.detail}</p>}
            <div className="al-recactions">
              <button className="al-btn small primary" onClick={() => onApply(r)}>Apply</button>
              <button className="al-btn small" onClick={() => onDismiss(r)}>Dismiss</button>
            </div>
          </div>
        ))}
      {limit && visible.length > limit && (
        <button className="al-linkbtn" onClick={() => setShowAll(s => !s)}>
          {showAll ? 'Show fewer recommendations' : `Show all ${visible.length} recommendations`}
        </button>
      )}
    </div>
  );
}

function ChangeHistoryPanel({ entries }: { entries: ChangeEntry[] }) {
  return (
    <div className="al-card">
      <h3>Change history</h3>
      {entries.length === 0
        ? <p className="al-muted">No changes logged yet. Applying/dismissing recommendations, editing and publishing are recorded here.</p>
        : <ul className="al-changelog">{entries.slice(0, 25).map(e => (
            <li key={e.id}><span className="al-pill grey">{e.action}</span>
              <span>{e.detail}</span>
              <small>{new Date(e.ts).toLocaleString('en-IN')}</small></li>
          ))}</ul>}
    </div>
  );
}

function useColumnPrefs(key: string, defaults: string[]) {
  const [visible, setVisible] = useState<string[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || 'null');
      if (Array.isArray(saved) && saved.length) return saved;
    } catch { /* use defaults */ }
    return defaults;
  });
  const toggle = (col: string) => setVisible(prev => {
    const next = prev.includes(col) ? prev.filter(c => c !== col) : [...prev, col];
    try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* ignore */ }
    return next;
  });
  return { visible, toggle, show: (col: string) => visible.includes(col) };
}
function ColumnChooser({ columns, visible, toggle }: {
  columns: { key: string; label: string }[]; visible: string[]; toggle: (k: string) => void;
}) {
  return (
    <details className="al-colchooser">
      <summary>Columns ▾</summary>
      <div className="al-colmenu">
        {columns.map(c => (
          <label key={c.key} className="al-check">
            <input type="checkbox" checked={visible.includes(c.key)} onChange={() => toggle(c.key)} /> {c.label}
          </label>
        ))}
      </div>
    </details>
  );
}
function QsBadge({ score, components }: { score: number; components?: Record<string, unknown> }) {
  const s = Math.max(1, Math.min(10, Math.round(Number(score) || 0)));
  const comp = components || {};
  return (
    <details className="al-qs">
      <summary title="Quality Score — click for components">
        <span className={`al-pill ${s >= 7 ? 'green' : s >= 5 ? 'amber' : 'red'}`}>QS {s}/10</span>
      </summary>
      <div className="al-qs-pop">
        <p>Expected CTR: <strong>{qsLevel(comp.expected_ctr)}</strong></p>
        <p>Ad relevance: <strong>{qsLevel(comp.ad_relevance)}</strong></p>
        <p>Landing page experience: <strong>{qsLevel(comp.landing_experience)}</strong></p>
      </div>
    </details>
  );
}

export default function AdLab({ scenario }: { scenario?: ScenarioContext } = {}) {
  const actual = scenario?.mode === 'actual';
  const [mode, setMode] = useState<Mode>(() => scenario
    ? (actual ? 'independent' : 'guided')
    : (localStorage.getItem('adlab-mode') === 'independent' ? 'independent' : 'guided'));
  const [draft, setDraft] = useState<Draft>(() => {
    if (!scenario) return loadDraft(
      localStorage.getItem('adlab-mode') === 'independent' ? 'independent' : 'guided');
    try {
      const raw = localStorage.getItem(scenario.storageKey('draft'));
      if (raw) { const d = JSON.parse(raw);
        if (d?.campaign && Array.isArray(d.ad_groups) && d.ad_groups.length)
          return normalizeDraft(d); }
    } catch { /* fresh */ }
    return actual ? actualDraft(scenario.business) : guidedDraft();
  });
  const [view, setView] = useState<View>('campaigns');
  const [step, setStep] = useState(0);
  const [adScenario, setAdScenario] = useState<AdScenario>(FALLBACK_SCENARIO);
  const [adScenarioLive, setScenarioLive] = useState<boolean | null>(null);
  const [result, setResult] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [apiErr, setApiErr] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const [activeGroup, setActiveGroup] = useState(0);
  const [tasks, setTasks] = useState<TaskDef[]>([]);
  const [tasksErr, setTasksErr] = useState('');
  const [progress, setProgress] = useState<Record<number, TaskProgress>>(() => {
    if (scenario) return {};
    try { return JSON.parse(localStorage.getItem('adlab-task-progress-v1') || '{}'); } catch { return {}; }
  });
  const [activeTaskId, setActiveTaskId] = useState<number | null>(() => {
    if (scenario) return null;
    const v = Number(localStorage.getItem('adlab-active-task')); return v >= 1 && v <= 10 ? v : null;
  });
  const [taskReport, setTaskReport] = useState<any>(null);
  const [toast, setToast] = useState('');
  const [explanationCorrect, setExplanationCorrect] = useState(false);
  const [rows, setRows] = useState<CampaignRow[]>(() => {
    if (scenario) return [];
    try { const r = JSON.parse(localStorage.getItem('adlab-campaigns-v1') || '[]'); if (Array.isArray(r)) return r; } catch { /* ignore */ }
    return [];
  });
  const [dismissedRecs, setDismissedRecs] = useState<string[]>(() => {
    if (scenario) return [];
    try { const r = JSON.parse(localStorage.getItem('adlab-dismissed-recs-v1') || '[]'); if (Array.isArray(r)) return r.map(String); } catch { /* ignore */ }
    return [];
  });
  const [changeLog, setChangeLog] = useState<ChangeEntry[]>(() => {
    if (scenario) return [];
    try { const r = JSON.parse(localStorage.getItem('adlab-change-history-v1') || '[]'); if (Array.isArray(r)) return r; } catch { /* ignore */ }
    return [];
  });
  const [policyAck, setPolicyAck] = useState(false);
  const lastEditLog = useRef(0);
  const logChange = (action: string, detail: string) => {
    setChangeLog(prev => {
      const next = [{ id: uid(), ts: new Date().toISOString(), action, detail }, ...prev].slice(0, 100);
      if (!scenario) try { localStorage.setItem('adlab-change-history-v1', JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  };

  useEffect(() => {
    api<AdScenario>('/simulators/google-ads/scenario/')
      .then(s => { setAdScenario({ ...FALLBACK_SCENARIO, ...s }); setScenarioLive(true); })
      .catch(() => setScenarioLive(false));
  }, []);
  useEffect(() => { localStorage.setItem(
    scenario ? scenario.storageKey('draft') : `adlab-draft-${mode}-v1`,
    JSON.stringify(draft)); }, [draft, mode]); // eslint-disable-line
  useEffect(() => { if (!scenario) localStorage.setItem('adlab-campaigns-v1', JSON.stringify(rows)); }, [rows]); // eslint-disable-line
  useEffect(() => { if (!scenario) localStorage.setItem('adlab-task-progress-v1', JSON.stringify(progress)); }, [progress]); // eslint-disable-line
  useEffect(() => {
    if (scenario) return;
    api<any>('/simulators/adlab/tasks/')
      .then(d => {
        setTasks(Array.isArray(d.tasks) ? d.tasks : []);
        if (Array.isArray(d.progress)) setProgress(prev => {
          const merged = { ...prev };
          d.progress.forEach((pr: TaskProgress) => {
            const old = merged[pr.task_id];
            merged[pr.task_id] = old ? { ...pr, attempts: Math.max(old.attempts, pr.attempts),
              best_score: Math.max(old.best_score, pr.best_score),
              passed: old.passed || pr.passed, xp: Math.max(old.xp, pr.xp) } : pr;
          });
          return merged;
        });
      })
      .catch(() => setTasksErr('Tasks service is not reachable — start the backend, then reopen Tasks.'));
  }, []);
  const activeTask = tasks.find(t => t.id === activeTaskId) || null;
  const taskStatus = (t: TaskDef): string => {
    if (progress[t.id]?.passed) return 'Passed';
    if (t.id > 1 && !progress[t.id - 1]?.passed) return 'Locked';
    if (activeTaskId === t.id || (progress[t.id]?.attempts || 0) > 0) return 'In progress';
    return 'Available';
  };
  const xpEarned = tasks.reduce((a, t) => a + (progress[t.id]?.passed ? t.xp : 0), 0);
  const totalXp = tasks.reduce((a, t) => a + t.xp, 0);
  function startTask(t: TaskDef) {
    if (scenario) return;
    const m: Mode = t.mode === 'independent' ? 'independent' : 'guided';
    localStorage.setItem('adlab-mode', m); setMode(m);
    setDraft(t.id === 8 ? brokenDraft() : m === 'independent' ? independentDraft() : guidedDraft());
    setActiveTaskId(t.id); localStorage.setItem('adlab-active-task', String(t.id));
    setTaskReport(null); setResult(null); setExplanationCorrect(false); setPolicyAck(false);
    setStep(0); setActiveGroup(0); setShowErrors(false); setView('builder');
    setToast(`Task ${t.id} started: ${t.title} (+${t.xp} XP)`);
  }
  async function gradeActiveTask(inputs: any, explain: boolean) {
    if (!activeTaskId) return null;
    try {
      const report = await post('/simulators/adlab/tasks/grade/', {
        task_id: activeTaskId, inputs, explanation_correct: explain,
        attempt_id: `${hash(JSON.stringify(inputs))}:${explain ? 'explain' : 'run'}`,
      });
      setTaskReport(report);
      setProgress(prev => {
        const old = prev[activeTaskId];
        return { ...prev, [activeTaskId]: { task_id: activeTaskId,
          attempts: (old?.attempts || 0) + 1,
          best_score: Math.max(old?.best_score || 0, Number(report.score) || 0),
          passed: Boolean(old?.passed || report.passed),
          xp: report.passed ? Number(report.xp) || 0 : old?.xp || 0 } };
      });
      setToast(report.passed ? `🎉 Task ${activeTaskId} passed — +${report.xp} XP!` : `Task ${activeTaskId}: ${report.message}`);
      return report;
    } catch (e) {
      setToast(e instanceof Error ? e.message : 'Task grading failed.');
      return null;
    }
  }

  const bank: BankKeyword[] = (adScenario.keyword_bank?.length ? adScenario.keyword_bank : FALLBACK_SCENARIO.keyword_bank) || [];
  const assetOptions = {
    sitelinks: (adScenario.asset_options?.sitelinks?.length ? adScenario.asset_options.sitelinks : FALLBACK_SCENARIO.asset_options!.sitelinks!).map(asText).filter(Boolean),
    callouts: (adScenario.asset_options?.callouts?.length ? adScenario.asset_options.callouts : FALLBACK_SCENARIO.asset_options!.callouts!).map(asText).filter(Boolean),
    snippets: (adScenario.asset_options?.snippets?.length ? adScenario.asset_options.snippets : FALLBACK_SCENARIO.asset_options!.snippets!).map(asText).filter(Boolean),
  };
  const locationOptions = (adScenario.locations?.length ? adScenario.locations : FALLBACK_SCENARIO.locations!).map(asText).filter(Boolean);
  const cap = adScenario.budget_inr_30d || BUDGET_CAP_30D;
  const { errors, warnings } = useMemo(() => validate(draft, mode), [draft, mode]);

  /** Any edit invalidates a previous run. Edit entries are throttled so
      typing does not flood the change history. */
  const update = (fn: (d: Draft) => Draft) => {
    setDraft(d => fn(structuredClone(d))); setResult(null);
    const now = Date.now();
    if (now - lastEditLog.current > 30000) {
      lastEditLog.current = now;
      logChange('Edit', `Draft edited in ${stepsFor(draft)[step]} (${mode})`);
    }
  };
  /** Edit the draft but keep the last result on screen (search-term mining,
      applying recommendations from Reports). Re-publish to see the effect. */
  const updateKeepResult = (fn: (d: Draft) => Draft) =>
    setDraft(d => normalizeDraft(fn(structuredClone(d))));
  const optimisation = useMemo(() => computeOptimisation(draft), [draft]);
  const hasWork = !!result || !!draft.objective
    || draft.campaign.daily_budget_inr > 0 || draft.negatives.length > 0
    || draft.assets.sitelinks.length > 0 || draft.tracking_enabled
    || draft.ad_groups.some(g => g.name.trim() || g.keywords.length
      || g.ad.headlines.some(h => h.trim()))
    || draft.pmax.asset_group.headlines.some(h => h.trim());
  const reportRef = useRef(scenario?.report);
  reportRef.current = scenario?.report;
  useEffect(() => {
    reportRef.current?.({
      workspace: buildInputs(draft, mode, adScenario),
      score: result?.quality_score != null
        ? Number(result.quality_score)
        : actual || hasWork ? optimisation.score : null });
  }, [draft, mode, result, adScenario]); // eslint-disable-line
  // Auto-detect guide: tick from REAL draft/result + builder steps worked in.
  const [guideTouched, setGuideTouched] = useState<number[]>([]);
  const [guideVisited, setGuideVisited] = useState<string[]>(['campaigns']);
  const [guideStepsVisited, setGuideStepsVisited] = useState<number[]>([]);
  const [guideRecApplied, setGuideRecApplied] = useState(false);
  useEffect(() => { if (view === 'builder')
    setGuideStepsVisited(v => v.includes(step) ? v : [...v, step]);
  }, [view, step]);
  const guideInit = useRef(JSON.stringify(draft));
  useEffect(() => { setGuideVisited(v =>
    v.includes(view) ? v : [...v, view]); }, [view]);
  useEffect(() => { if (view === 'builder'
      && JSON.stringify(draft) !== guideInit.current)
    setGuideTouched(v => v.includes(step) ? v : [...v, step]);
  }, [draft]); // eslint-disable-line
  useEffect(() => { if (actual) return;
    const kws = draft.ad_groups.flatMap(g => g.keywords);
    const headlines = Math.max(0, ...draft.ad_groups.map(g =>
      g.ad.headlines.filter(h => h.trim()).length),
      draft.pmax.asset_group.headlines.filter(h => h.trim()).length);
    const descriptions = Math.max(0, ...draft.ad_groups.map(g =>
      g.ad.descriptions.filter(x => x.trim()).length),
      draft.pmax.asset_group.descriptions.filter(x => x.trim()).length);
    const landingRated = Object.values(draft.landing).every(v => !!v);
    const done = [
      (guideTouched.includes(0) || guideTouched.includes(1))
        && draft.objective === 'sales'
        && draft.campaign.daily_budget_inr > 0
        && draft.campaign.daily_budget_inr * 30 <= cap,
      guideTouched.includes(2) && draft.ad_groups.some(g => g.name.trim())
        && kws.length >= 3,
      guideTouched.includes(3) && headlines >= 5 && descriptions >= 2,
      draft.negatives.length >= 3 && draft.assets.sitelinks.length >= 2
        && draft.assets.callouts.length >= 2 && landingRated
        && draft.tracking_enabled,
      !!result && guideVisited.includes('results')];
    // Field-by-field micro-guide [5,5,5,5,4]: real draft/result state only.
    // Guided starter is empty except the given campaign name; bidding starts
    // on Maximise clicks (not conversion-based) and consent/tracking are off,
    // so no micro is pre-ticked except the given name. Performance Max has no
    // ad groups/keywords/negatives, so M2/M4 use its real equivalents
    // (asset-group name, images, audience signals) instead of getting stuck.
    const pmax = draft.campaign_type === 'pmax';
    const daily = draft.campaign.daily_budget_inr;
    const budgetOk = daily > 0 && daily * 30 <= cap;
    const convBidding = ['maximize_conversions', 'maximize_value',
      'target_cpa', 'target_roas'].includes(draft.campaign.bidding);
    const matchTypes = new Set(kws.map(k => k.match_type));
    const microHeadlines = pmax
      ? draft.pmax.asset_group.headlines.filter(h => h.trim()).length
      : Math.max(0, ...draft.ad_groups.map(g => g.ad.headlines.filter(h => h.trim()).length));
    const microDescriptions = pmax
      ? draft.pmax.asset_group.descriptions.filter(x => x.trim()).length
      : Math.max(0, ...draft.ad_groups.map(g => g.ad.descriptions.filter(x => x.trim()).length));
    const headline1 = pmax ? !!draft.pmax.asset_group.headlines[0]?.trim()
      : draft.ad_groups.some(g => !!g.ad.headlines[0]?.trim());
    const finalUrls = pmax ? [draft.pmax.asset_group.final_url]
      : draft.ad_groups.map(g => g.ad.final_url);
    const finalUrlOk = finalUrls.some(u => /^https?:\/\/[^\s]+\.[^\s]+/.test(u.trim()));
    const landingCount = Object.values(draft.landing).filter(Boolean).length;
    const landingMissing = Object.entries(draft.landing)
      .filter(([, v]) => !v).map(([k]) => k.replace('_', ' '));
    const purchase = draft.conversion_actions.find(a => a.id === 'purchase');
    const microStepsDone: boolean[][] = [
      [draft.objective === 'sales', budgetOk, convBidding,
        guideVisited.includes('builder'), draft.campaign.name.trim().length >= 3],
      pmax
        ? [!!draft.pmax.asset_group.business_name.trim(),
           draft.pmax.asset_group.images.length >= 3,
           draft.pmax.audience_signals.length >= 1,
           guideTouched.includes(2),
           guideStepsVisited.some(v => v >= 3)]
        : [draft.ad_groups.some(g => !!g.name.trim()), kws.length >= 3,
           matchTypes.size >= 2,
           draft.negatives.length >= 1 || (kws.length >= 1 && guideTouched.includes(2)),
           draft.ad_groups.filter(g => g.name.trim() && g.keywords.length >= 1).length >= 2],
      [headline1, microHeadlines >= 8, microDescriptions >= 2, finalUrlOk,
        microHeadlines >= 1 && guideStepsVisited.includes(pmax ? 2 : 3)],
      [pmax ? draft.pmax.audience_signals.length >= 2 : draft.negatives.length >= 3,
        draft.assets.sitelinks.length >= 2 && draft.assets.callouts.length >= 2,
        landingRated, draft.tracking_enabled,
        draft.consent_mode && !!purchase?.primary && !!purchase?.enabled],
      [guideStepsVisited.includes(6), !!result,
        !!result && guideVisited.includes('results'),
        guideRecApplied || (!!result && guideVisited.includes('results'))],
    ];
    const suggestedDaily = Math.min(650, Math.floor(cap / 30));
    const fixes: [boolean, string][] = [
      [microStepsDone[0][0], draft.objective
        ? `Objective is ${draft.objective} — switch to Sales (the scenario conversion is a Purchase).`
        : 'Pick the Sales objective (the scenario conversion is a Purchase).'],
      [microStepsDone[0][1], daily > 0
        ? `Budget ${inr(daily)}/day × 30 = ${inr(daily * 30)} — over the ${inr(cap)} cap. Set ${inr(suggestedDaily)}/day (${inr(suggestedDaily * 30)}/30 days).`
        : `Daily budget is ₹0 — set ${inr(suggestedDaily)}/day (${inr(suggestedDaily * 30)}/30 days, inside the ${inr(cap)} cap).`],
      [microStepsDone[0][2], `Bidding is "${biddingLabel(draft)}" — switch to conversion-based bidding: Maximise conversions or Maximise conversion value.`],
      [microStepsDone[0][3], 'Tap "+ New campaign" to open the campaign builder.'],
      [microStepsDone[0][4], 'Type a campaign name (3+ characters) in Settings, e.g. "Kurtis — Search — Sales".'],
      [microStepsDone[1][0], pmax
        ? 'Type the asset-group business name.'
        : 'Name the ad group after its theme, e.g. "Cotton Kurtis".'],
      [microStepsDone[1][1], pmax
        ? `Images: ${draft.pmax.asset_group.images.length}/3 — pick ${Math.max(0, 3 - draft.pmax.asset_group.images.length)} more image asset(s).`
        : `Keywords: ${kws.length}/3 — tick ${Math.max(0, 3 - kws.length)} more keyword(s) in the keyword planner.`],
      [microStepsDone[1][2], pmax
        ? 'Add at least one audience signal so the system knows your buyers.'
        : `All ${kws.length} keywords are ${[...matchTypes][0] || 'one match type'} — set at least one to [Exact] and keep one "Phrase" (2 match types).`],
      [microStepsDone[1][3], pmax
        ? 'Work in the asset group and check the asset-strength meter.'
        : 'Use the keyword planner / check Quality Score on a selected keyword (or add a negative like "free").'],
      [microStepsDone[1][4], pmax
        ? 'Tap Next to Audience signals when the asset group is ready.'
        : 'Tap "+ Ad group", name the second ad group (e.g. "Cotton Sarees") and add its keywords.'],
      [microStepsDone[2][0], 'Write Headline 1, e.g. "Shop Kurtis Online Today".'],
      [microStepsDone[2][1], `Headlines: ${microHeadlines}/8 — write ${Math.max(0, 8 - microHeadlines)} more different headline(s) so the system can mix combinations.`],
      [microStepsDone[2][2], `Descriptions: ${microDescriptions}/2 — write ${Math.max(0, 2 - microDescriptions)} more description(s) with a benefit + call to action.`],
      [microStepsDone[2][3], finalUrls.some(u => u.trim())
        ? 'Final URL is not valid — use a full https:// address, e.g. https://your-store.in/kurtis.'
        : 'Type the final URL, e.g. https://your-store.in/kurtis.'],
      [microStepsDone[2][4], pmax
        ? 'Open the asset group and check asset strength + preview.'
        : 'Open the Ads step and check ad strength + the live preview.'],
      [microStepsDone[3][0], pmax
        ? `Audience signals: ${draft.pmax.audience_signals.length}/2 — add ${Math.max(0, 2 - draft.pmax.audience_signals.length)} more (Performance Max has no negative keywords).`
        : `Negative keywords: ${draft.negatives.length}/3 — add ${Math.max(0, 3 - draft.negatives.length)} more, e.g. free, jobs, wholesale.`],
      [microStepsDone[3][1], `Assets: sitelinks ${draft.assets.sitelinks.length}/2, callouts ${draft.assets.callouts.length}/2 — tick more assets to make the ad bigger.`],
      [microStepsDone[3][2], `Landing page rated ${landingCount}/5 — still to rate: ${landingMissing.join(', ')}.`],
      [microStepsDone[3][3], 'Conversion tracking is OFF — turn Purchase tracking ON in Landing & tracking, or purchases are not measured.'],
      [microStepsDone[3][4], !draft.consent_mode
        ? 'Turn Consent mode ON (Landing & tracking) and keep Purchase as the Primary conversion.'
        : 'Set Purchase as the Primary, enabled conversion action so bidding optimises for sales.'],
      [microStepsDone[4][0], 'Open the Review step and check every section before publishing.'],
      [microStepsDone[4][1], 'Tap "Publish & run simulation" on the Review step.'],
      [microStepsDone[4][2], 'Open Reports and read conversions, CPA and ROAS.'],
      [microStepsDone[4][3], 'Apply one optimisation recommendation in Reports (or re-open Reports after the run).'],
    ];
    const microFeedback = fixes.find(([d]) => !d)?.[1] ?? '';
    const microDone = microStepsDone.flat().filter(Boolean).length;
    emitScenarioProgress({ toolId: 'simulator', stepsDone: done,
      microStepsDone, microFeedback,
      detail: `${done.filter(Boolean).length}/5 done · micro ${microDone}/24 · budget ₹${draft.campaign.daily_budget_inr}/day · keywords ${kws.length} · headlines ${headlines} · negatives ${draft.negatives.length} · ${result ? 'results ready' : 'not run yet'}` });
  }, [draft, result, guideTouched, guideVisited, guideStepsVisited, guideRecApplied, cap, actual]); // eslint-disable-line
  const applyRec = (rec: Recommendation, fromResults = false) => {
    const next = structuredClone(draft);
    const outcome = applyRecommendation(next, rec);
    if (outcome.changed) {
      if (fromResults) updateKeepResult(() => next);
      else { setDraft(normalizeDraft(next)); setResult(null); }
      setDismissedRecs(prev => {
        const next = prev.filter(id => id !== rec.id);
        if (!scenario) try { localStorage.setItem('adlab-dismissed-recs-v1', JSON.stringify(next)); } catch { /* ignore */ }
        return next;
      });
    }
    if (outcome.changed && fromResults) setGuideRecApplied(true);
    logChange('Apply recommendation', `${rec.title} — ${outcome.message}`);
    setToast(outcome.message + (fromResults && outcome.changed ? ' Re-run the simulation (Edit campaign → Publish) to see the effect.' : ''));
    if (!fromResults) { setView('builder'); setStep(outcome.step); }
  };
  const dismissRec = (rec: Recommendation) => {
    setDismissedRecs(prev => {
      const next = [...new Set([...prev, rec.id])];
      if (!scenario) try { localStorage.setItem('adlab-dismissed-recs-v1', JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
    logChange('Dismiss recommendation', rec.title);
    setToast(`Dismissed: ${rec.title}`);
  };
  const addSearchTermNegative = (term: string) => {
    const t = term.trim().toLowerCase();
    updateKeepResult(d => { if (!d.negatives.includes(t)) d.negatives.push(t); return d; });
    setGuideRecApplied(true);
    logChange('Search terms', `Added “${t}” as a negative keyword`);
    setToast(`Added “${t}” as a negative keyword. Re-run the simulation (Edit campaign → Publish) to see the waste cut.`);
  };
  const addSearchTermKeyword = (term: string) => {
    const t = term.trim().toLowerCase();
    updateKeepResult(d => {
      if (!d.ad_groups.some(g => g.keywords.some(k => k.text.toLowerCase() === t)))
        d.ad_groups[0].keywords.push({ text: t, match_type: 'exact' });
      return d;
    });
    setGuideRecApplied(true);
    logChange('Search terms', `Added “${t}” as an exact-match keyword`);
    setToast(`Added “${t}” as an [Exact] keyword. Re-run the simulation (Edit campaign → Publish) to see the effect.`);
  };
  const switchMode = (m: Mode) => {
    if (scenario || m === mode) return;
    localStorage.setItem(`adlab-draft-${mode}-v1`, JSON.stringify(draft));
    localStorage.setItem('adlab-mode', m);
    setMode(m); setDraft(loadDraft(m)); setResult(null); setStep(0); setActiveGroup(0); setShowErrors(false); setPolicyAck(false);
  };
  const resetDraft = () => {
    const fresh = actual && scenario ? actualDraft(scenario.business)
      : mode === 'guided' ? guidedDraft() : independentDraft();
    setDraft(fresh); setResult(null); setStep(0); setActiveGroup(0); setShowErrors(false); setPolicyAck(false);
    logChange('Edit', `Draft reset (${mode})`);
  };

  async function publish() {
    setShowErrors(true); setApiErr('');
    if (errors.length) { setStep(6); return; }
    const disapproved = policyIssuesClient(draft).filter(i => i.severity === 'disapproved');
    if (disapproved.length && !(mode === 'guided' && policyAck)) {
      setStep(6);
      setApiErr(`Policy check: ${disapproved.length} disapproved item${disapproved.length > 1 ? 's' : ''} block publishing. Fix the ad text below${mode === 'guided' ? ', or acknowledge them in Guided mode' : ''}.`);
      logChange('Publish blocked', `Policy check blocked publish (${disapproved.length} disapproved)`);
      return;
    }
    const inputs = buildInputs(draft, mode, adScenario);
    setBusy(true);
    try {
      const r = await post('/simulators/google-ads/submit/',
        { inputs, idempotency_key: `adlab:${mode}:${hash(JSON.stringify(inputs))}` });
      const res = r.result ?? r;
      setResult(res);
      const row: CampaignRow = {
        id: `run-${hash(JSON.stringify(inputs))}`, name: draft.campaign.name.trim(),
        status: 'Enabled', budget: draft.campaign.daily_budget_inr,
        clicks: Number(res.clicks) || 0, conversions: Number(res.conversions ?? res.orders) || 0,
        cost: Number(res.cost_inr ?? res.spend_30d_inr) || 0, mode,
        quality: Number(res.quality_score) || undefined,
        campaign_type: draft.campaign_type,
        optimisation_score: Number(res.optimisation_score ?? res.optimization_score) || optimisation.score,
        learning_status: learningLabel(res.learning_status),
        draft: structuredClone(draft), result: res,
      };
      setRows(prev => [row, ...prev.filter(x => x.id !== row.id)]);
      logChange('Publish', `${draft.campaign.name.trim()} (${draft.campaign_type === 'pmax' ? 'Performance Max' : 'Search'}, ${mode}) published — optimisation score ${row.optimisation_score}%`);
      if (activeTaskId) await gradeActiveTask(inputs, explanationCorrect);
      setView('results');
    } catch (e) {
      setApiErr(e instanceof Error ? e.message : 'Simulation failed. Is the backend running?');
      setStep(6);
    } finally { setBusy(false); }
  }

  const allRows = rows;

  return (
    <div className="adlab">
      <header className="al-topbar">
        <div className="al-brand">
          <span className="al-logo" aria-hidden="true">A</span>
          <div>
            <strong>AdLab Simulator — Module 06</strong>
            <small>{scenario
              ? `${scenario.business.name} · ${scenario.business.city} · ${scenario.business.category}`
              : adScenario.business || 'Fictional clothing store (simulated)'}</small>
          </div>
          <span className="al-sim-pill">SIMULATED educational data</span>
        </div>
        <div className="al-topbar-right">
          {!scenario && <div className="al-segment" role="tablist" aria-label="Practice mode">
            <button className={mode === 'guided' ? 'on' : ''} onClick={() => switchMode('guided')}>Guided</button>
            <button className={mode === 'independent' ? 'on' : ''} onClick={() => switchMode('independent')}>Independent</button>
          </div>}
          <button className="al-btn primary" data-guide="ad-create-campaign" data-guide-label="Start a new campaign here" onClick={() => { setView('builder'); setStep(0); }}>+ New campaign</button>
        </div>
      </header>

      <div className="al-shell">
        <aside className="al-rail al-rightpanel">
          <nav className="al-navmenu" aria-label="Section">
            <span className="al-navlabel">Section</span>
            <button type="button" className={view === 'campaigns' ? 'on' : ''} aria-current={view === 'campaigns' ? 'page' : undefined} onClick={() => setView('campaigns')}>▦ Campaigns</button>
            {!scenario && <button type="button" className={view === 'tasks' ? 'on' : ''} aria-current={view === 'tasks' ? 'page' : undefined} onClick={() => setView('tasks')}>✓ Tasks{tasks.length ? ` (${tasks.filter(t => progress[t.id]?.passed).length}/10 · ${xpEarned} XP)` : ''}</button>}
            <button type="button" className={view === 'builder' ? 'on' : ''} aria-current={view === 'builder' ? 'page' : undefined} onClick={() => setView('builder')}>✎ Campaign builder</button>
            <button type="button" data-guide="ad-results" data-guide-label="Open Reports and read CPA and ROAS" className={view === 'results' ? 'on' : ''} aria-current={view === 'results' ? 'page' : undefined} disabled={!result} onClick={() => setView('results')}>▥ Reports{!result ? ' (publish first)' : ''}</button>
          </nav>
          {!actual && <div className="al-brief">
            <h4>Scenario brief</h4>
            <p><span>Business</span>{adScenario.business || 'Fictional clothing store'}</p>
            <p><span>Budget cap</span>{inr(cap)} / 30 days</p>
            <p><span>Conversion</span>{adScenario.conversion || 'purchase'}</p>
            <p><span>Avg. order value</span>{inr(adScenario.aov_inr ?? 1499)}</p>
            <p><span>Mode</span>{mode === 'guided' ? 'Guided (hints on, empty start)' : 'Independent (stricter checks)'}</p>
            <p><span>Campaign type</span>{draft.campaign_type === 'pmax' ? 'Performance Max' : 'Search'}</p>
            {hasWork && <p><span>Optimisation score</span>{optimisation.score}% (live estimate)</p>}
          </div>}
          <p className="al-rail-note">Practice account. No real ads, no real money, no live ad account.</p>
        </aside>

        <section className="al-main">
          {toast && <div className="al-toast" role="status">{toast}
            <button aria-label="Dismiss" onClick={() => setToast('')}>×</button></div>}
          {adScenarioLive === false && (
            <div className="al-banner warn">Scenario service is not reachable right now — showing the built-in simulated adScenario. Publishing needs the backend running.</div>
          )}
          {view === 'campaigns' && (
            <Campaigns rows={allRows} mode={mode} switchMode={switchMode} changeLog={changeLog}
              unguided={actual} hideMode={!!scenario}
              taskSummary={!scenario && tasks.length ? `${tasks.filter(t => progress[t.id]?.passed).length}/10 tasks passed · ${xpEarned}/${totalXp} XP` : ''}
              onTasks={() => setView('tasks')}
              onNew={() => { setView('builder'); setStep(0); }}
              onView={row => {
                if (row.draft) {
                  if (row.mode && !scenario) { localStorage.setItem('adlab-mode', row.mode); setMode(row.mode); }
                  setDraft(normalizeDraft(structuredClone(row.draft)));
                }
                if (row.result) { setResult(row.result); setView('results'); }
              }}
              onEdit={row => {
                if (row.draft) {
                  if (row.mode && !scenario) { localStorage.setItem('adlab-mode', row.mode); setMode(row.mode); }
                  setDraft(normalizeDraft(structuredClone(row.draft)));
                  setResult(null); setPolicyAck(false);
                }
                setView('builder'); setStep(6);
              }} />
          )}
          {view === 'tasks' && (
            <TasksInbox tasks={tasks} progress={progress} statusOf={taskStatus}
              xpEarned={xpEarned} totalXp={totalXp} err={tasksErr}
              activeTaskId={activeTaskId} onStart={startTask} />
          )}
          {view === 'builder' && activeTask && (
            <TaskPanel task={activeTask} draft={draft} result={result} mode={mode}
              explanationCorrect={explanationCorrect}
              onStep={setStep} onToast={setToast}
              onExit={() => { setActiveTaskId(null); localStorage.removeItem('adlab-active-task'); setView('tasks'); }} />
          )}
          {view === 'builder' && (
            <Builder draft={draft} update={update} mode={mode} unguided={actual} step={step} setStep={setStep}
              bank={bank} assetOptions={assetOptions} locationOptions={locationOptions} cap={cap}
              errors={errors} warnings={warnings} showErrors={showErrors} setShowErrors={setShowErrors}
              activeGroup={activeGroup} setActiveGroup={setActiveGroup}
              publish={publish} busy={busy} apiErr={apiErr} resetDraft={resetDraft}
              scenario={adScenario} optimisation={optimisation}
              dismissedRecs={dismissedRecs}
              onApplyRec={rec => applyRec(rec, false)} onDismissRec={dismissRec}
              policyAck={policyAck} setPolicyAck={setPolicyAck}
              backendPolicyIssues={result ? normalizePolicy(result.policy_issues) : []}
              hasWork={hasWork} />
          )}
          {view === 'results' && result && (
            <Results result={result} draft={draft} unguided={actual} taskReport={taskReport} activeTask={activeTask}
              optimisation={optimisation} dismissedRecs={dismissedRecs}
              onApplyRec={rec => applyRec(rec, true)} onDismissRec={dismissRec}
              onAddNegative={addSearchTermNegative} onAddKeyword={addSearchTermKeyword}
              changeLog={changeLog}
              onCampaigns={() => setView('campaigns')}
              onTasks={() => setView('tasks')}
              onNextTask={() => { const n = tasks.find(t => t.id === (activeTaskId || 0) + 1); if (n) startTask(n); else setView('tasks'); }}
              onExplanation={async (correct: boolean) => {
                setExplanationCorrect(correct);
                if (correct && activeTaskId === 10 && taskReport && !taskReport.passed) {
                  const inputs = buildInputs(draft, mode, adScenario);
                  await gradeActiveTask(inputs, true);
                }
              }}
              onEdit={() => { setView('builder'); setStep(6); }} />
          )}
          {view === 'results' && !result && (
            <div className="al-card"><h3>No results yet</h3>
              <p>Publish a campaign from the builder to see simulated performance here.</p>
              <button className="al-btn primary" onClick={() => setView('builder')}>Open campaign builder</button></div>
          )}
        </section>
      </div>
    </div>
  );
}

const CAMPAIGN_COLUMNS = [
  { key: 'status', label: 'Status' }, { key: 'type', label: 'Campaign type' },
  { key: 'budget', label: 'Budget/day' }, { key: 'clicks', label: 'Clicks' },
  { key: 'conv', label: 'Conversions' }, { key: 'cost', label: 'Cost' },
  { key: 'cpa', label: 'CPA' }, { key: 'quality', label: 'Quality' },
  { key: 'opt', label: 'Optimisation score' }, { key: 'learning', label: 'Bid strategy status' },
];
function Campaigns({ rows, mode, switchMode, onNew, onView, onEdit, taskSummary, onTasks, changeLog, unguided, hideMode }: {
  rows: CampaignRow[]; mode: Mode; switchMode: (m: Mode) => void;
  unguided?: boolean; hideMode?: boolean;
  onNew: () => void; onView: (r: CampaignRow) => void; onEdit: (r: CampaignRow) => void;
  taskSummary?: string; onTasks?: () => void; changeLog?: ChangeEntry[];
}) {
  const cols = useColumnPrefs('adlab-cols-campaigns-v1',
    ['status', 'type', 'budget', 'clicks', 'conv', 'cost', 'quality', 'opt', 'learning']);
  const mine = rows.filter(r => !r.sample);
  const totals = mine.reduce((a, r) => ({ clicks: a.clicks + r.clicks, conv: a.conv + r.conversions, cost: a.cost + r.cost }),
    { clicks: 0, conv: 0, cost: 0 });
  return (
    <>
      <div className="al-pagehead">
        <div><h2>Campaigns</h2><p>All campaigns · Last 30 days (simulated)</p></div>
        <div className="al-head-actions">
          {!hideMode && <div className="al-segment" aria-label="Practice mode">
            <button className={mode === 'guided' ? 'on' : ''} onClick={() => switchMode('guided')}>Guided</button>
            <button className={mode === 'independent' ? 'on' : ''} onClick={() => switchMode('independent')}>Independent</button>
          </div>}
          <button className="al-btn primary" onClick={onNew}>+ New campaign</button>
        </div>
      </div>
      {taskSummary && (
        <div className="al-banner info al-taskstrip">
          <span>🎯 <strong>Student tasks:</strong> {taskSummary}. Work through 10 real-console missions, one client job at a time.</span>
          <button className="al-btn primary small" onClick={onTasks}>Open tasks</button>
        </div>
      )}
      <div className="al-kpis">
        <Kpi label="Your campaigns" value={String(mine.length)} />
        <Kpi label="Clicks (30d)" value={num(totals.clicks)} />
        <Kpi label="Conversions (30d)" value={num(totals.conv)} />
        <Kpi label="Cost (30d)" value={inr(totals.cost)} />
        <Kpi label="Avg. CPA" value={totals.conv ? inr(totals.cost / totals.conv) : '—'} />
      </div>
      <div className="al-card al-tablewrap">
        <div className="al-tabletools"><strong>All campaigns</strong>
          <ColumnChooser columns={CAMPAIGN_COLUMNS} visible={cols.visible} toggle={cols.toggle} /></div>
        <table className="al-table">
          <thead><tr><th>Campaign</th>
            {cols.show('status') && <th>Status</th>}{cols.show('type') && <th>Type</th>}
            {cols.show('budget') && <th>Budget/day</th>}{cols.show('clicks') && <th>Clicks</th>}
            {cols.show('conv') && <th>Conv.</th>}{cols.show('cost') && <th>Cost</th>}
            {cols.show('cpa') && <th>CPA</th>}{cols.show('quality') && <th>Quality</th>}
            {cols.show('opt') && <th>Optimisation</th>}{cols.show('learning') && <th>Bid strategy status</th>}
            <th /></tr></thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.id} className={r.sample ? 'sample' : ''}>
                <td>
                  <strong>{r.name}</strong>
                  <small>{r.sample ? 'Seeded example — not your run'
                    : `${r.mode === 'independent' ? 'Independent' : 'Guided'} run · ${r.campaign_type === 'pmax' ? 'Performance Max' : 'Search'}`}</small>
                </td>
                {cols.show('status') && <td><span className={`al-pill ${r.status === 'Enabled' ? 'green' : 'grey'}`}>● {r.status}</span></td>}
                {cols.show('type') && <td>{r.campaign_type === 'pmax' ? 'Performance Max' : 'Search'}</td>}
                {cols.show('budget') && <td>{inr(r.budget)}</td>}
                {cols.show('clicks') && <td>{num(r.clicks)}</td>}
                {cols.show('conv') && <td>{num(r.conversions)}</td>}
                {cols.show('cost') && <td>{inr(r.cost)}</td>}
                {cols.show('cpa') && <td>{r.conversions ? inr(r.cost / r.conversions) : '—'}</td>}
                {cols.show('quality') && <td>{r.quality != null ? `${num(r.quality)}/100` : '—'}</td>}
                {cols.show('opt') && <td>{r.optimisation_score != null
                  ? <span className={`al-pill ${r.optimisation_score >= 80 ? 'green' : r.optimisation_score >= 55 ? 'amber' : 'red'}`}>{num(r.optimisation_score)}%</span> : '—'}</td>}
                {cols.show('learning') && <td>{r.learning_status
                  ? <span className={`al-pill ${/learning/i.test(r.learning_status) ? 'amber' : 'green'}`}>{r.learning_status}</span> : '—'}</td>}
                <td className="al-rowactions">
                  {!r.sample && <><button className="al-btn small" onClick={() => onView(r)}>Results</button>
                    <button className="al-btn small" onClick={() => onEdit(r)}>Edit</button></>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {mine.length === 0 && <p className="al-empty">No campaigns yet. Click <strong>+ New campaign</strong>{unguided ? '.' : <> — {mode === 'guided' ? 'a good template is prefilled for you.' : 'you build from scratch in Independent mode.'}</>}</p>}
      </div>
      {changeLog && <ChangeHistoryPanel entries={changeLog} />}
    </>
  );
}

function Kpi({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return <div className="al-kpi"><span>{label}</span><strong>{value}</strong>{sub && <small>{sub}</small>}</div>;
}

interface BuilderProps {
  draft: Draft; update: (fn: (d: Draft) => Draft) => void; mode: Mode;
  unguided?: boolean;
  step: number; setStep: (n: number) => void; bank: BankKeyword[];
  assetOptions: { sitelinks: string[]; callouts: string[]; snippets: string[] };
  locationOptions: string[]; cap: number; errors: VErr[]; warnings: VErr[];
  showErrors: boolean; setShowErrors: (b: boolean) => void;
  activeGroup: number; setActiveGroup: (n: number) => void;
  publish: () => void; busy: boolean; apiErr: string; resetDraft: () => void;
  scenario : AdScenario;
  optimisation: { score: number; recommendations: Recommendation[] };
  dismissedRecs: string[];
  onApplyRec: (r: Recommendation) => void; onDismissRec: (r: Recommendation) => void;
  policyAck: boolean; setPolicyAck: (b: boolean) => void;
  backendPolicyIssues: PolicyIssue[]; hasWork?: boolean;
}

function Builder(p: BuilderProps) {
  const { draft: d, update, mode, step, setStep } = p;
  const gi = Math.min(p.activeGroup, d.ad_groups.length - 1);
  const group = d.ad_groups[gi];
  const stepErrors = (s: number) => p.errors.filter(e => e.step === s).length;
  const steps = stepsFor(d);
  const pmax = d.campaign_type === 'pmax';

  return (
    <div className="al-builder">
      <div className="al-builder-side">
      <div className="al-stepper al-stepdrop">
        <span className="al-navlabel">Builder step</span>
        <ol className="al-navmenu al-stepmenu" aria-label="Builder step">
          {steps.map((label, i) => (
            <li key={label}>
              <button type="button" data-guide={i === 6 ? 'ad-review' : undefined} data-guide-label={i === 6 ? 'Open Review and check every section' : undefined} className={`${i === step ? 'on' : ''} ${i < step ? 'done' : ''}`}
                aria-current={i === step ? 'step' : undefined} onClick={() => setStep(i)}>
                <span className="al-stepnum">{i < step ? '✓' : i + 1}</span>
                <span>{label}{p.showErrors && stepErrors(i) > 0 ? ` (${stepErrors(i)} errors)` : ''}</span>
              </button>
            </li>
          ))}
        </ol>
        <p className="al-stepper-foot">
          Step {step + 1} of {steps.length} · Draft autosaved ({mode}).<br />
          <button className="al-linkbtn" onClick={p.resetDraft}>
            {mode === 'guided' ? 'Reset to empty start' : 'Clear draft'}
          </button>
        </p>
      </div>
      {!p.unguided && p.hasWork && <div className="al-sidecard">
        <h3>Recommendations</h3>
        <RecommendationsPanel score={p.optimisation.score}
          recommendations={p.optimisation.recommendations}
          dismissed={p.dismissedRecs} onApply={p.onApplyRec} onDismiss={p.onDismissRec}
          limit={3} note="Live estimate — recomputes as you edit. Apply edits your draft automatically." />
      </div>}
      </div>

      <div className="al-panel">
        <div className="al-panelhead">
          <h2>{step === 6 ? 'Review & publish' : step === 0 ? 'Create campaign' : steps[step]}</h2>
          <span className="al-pill blue">{mode === 'guided' ? 'Guided practice' : 'Independent practice'} · {pmax ? 'Performance Max' : 'Search'}</span>
        </div>
        {mode === 'guided' && step === 0 && (
          <div className="al-banner info">Start empty: pick the objective yourself, then build each step. Hints guide you; nothing is pre-filled and no score shows until you work.</div>
        )}
        {mode === 'independent' && !p.unguided && step === 0 && (
          <div className="al-banner info">Independent mode: clean draft, stricter checks (5+ headlines, 3+ keywords per ad group, 2+ match types, negatives and assets required).</div>
        )}
        {mode === 'guided' && <p className="al-hint">{hintFor(step, d)}</p>}

        {step === 0 && (
          <>
            <h3>What’s your campaign objective?</h3>
            <div className="al-objectives">
              {[
                { key: 'sales', icon: '🛒', title: 'Sales', desc: 'Drive online purchases on your store.' },
                { key: 'leads', icon: '✉', title: 'Leads', desc: 'Get enquiries, calls and form fills.' },
                { key: 'traffic', icon: '↗', title: 'Website traffic', desc: 'Bring more visitors to your site.' },
              ].map(o => (
                <button key={o.key} data-guide={o.key === 'sales' ? 'ad-objective' : undefined} data-guide-label={o.key === 'sales' ? 'Pick the Sales objective' : undefined} className={`al-objective ${d.objective === o.key ? 'on' : ''}`}
                  onClick={() => update(x => { x.objective = o.key; return x; })}>
                  <span className="al-obj-icon">{o.icon}</span><strong>{o.title}</strong><small>{o.desc}</small>
                </button>
              ))}
            </div>
            <div className="al-note">
              <strong>Conversion for this scenario: Purchase</strong> · Average order value {inr(p.scenario.aov_inr ?? 1499)}.
              The objective you pick should match that conversion.
            </div>
            <h3>Select a campaign type</h3>
            {d.objective !== 'sales' && (
              <p className="al-muted">Performance Max is offered for the Sales objective in this simulator — pick Sales to unlock it.</p>
            )}
            <div className="al-objectives">
              <button className={`al-objective ${!pmax ? 'on' : ''}`}
                onClick={() => update(x => { x.campaign_type = 'search'; return x; })}>
                <span className="al-obj-icon">⌕</span><strong>Search</strong>
                <small>You choose keywords, match types and ads. Full control, shown on search results.</small>
              </button>
              <button className={`al-objective ${pmax ? 'on' : ''}`} disabled={d.objective !== 'sales'}
                onClick={() => update(x => {
                  x.campaign_type = 'pmax';
                  return x;
                })}>
                <span className="al-obj-icon">✦</span><strong>Performance Max</strong>
                <small>No keywords. Give an asset group + audience signals; the system finds buyers across Search, YouTube, Display and Discover (simulated).</small>
              </button>
            </div>
            {pmax && <div className="al-banner info">Performance Max replaces ad groups, keywords and RSA steps with an <strong>asset group</strong> and <strong>audience signals</strong>. Budget and bidding stay in Settings.</div>}
          </>
        )}

        {step === 1 && (
          <div className="al-form">
            <label>Campaign name
              <input data-guide="ad-campaign-name" data-guide-label="Name your campaign" value={d.campaign.name} placeholder="e.g. Kurtis — Search — Sales"
                onChange={e => update(x => { x.campaign.name = e.target.value; return x; })} />
            </label>
            <fieldset>
              <legend>{pmax ? 'Channels' : 'Networks'}</legend>
              {pmax ? (
                <p className="al-muted">Performance Max can show across Search, YouTube, Display, Discover, Gmail and Maps (all simulated here). You control budget, bidding, locations and assets — not individual placements.</p>
              ) : (<>
                <label className="al-check"><input type="checkbox" checked readOnly /> Search network
                  <small>Ads on search results pages (this simulator)</small></label>
                <label className="al-check muted"><input type="checkbox" disabled /> Display network
                  <small>Use Performance Max in this simulator for visual channels</small></label>
              </>)}
            </fieldset>
            <fieldset>
              <legend>Locations</legend>
              <div className="al-chips">
                {p.locationOptions.map(loc => {
                  const on = d.campaign.locations.includes(loc);
                  return <button key={loc} className={`al-chip ${on ? 'on' : ''}`}
                    onClick={() => update(x => {
                      x.campaign.locations = on ? x.campaign.locations.filter(l => l !== loc) : [...x.campaign.locations, loc];
                      return x;
                    })}>{on ? '✓ ' : '+ '}{loc}</button>;
                })}
              </div>
              <label className="al-inline">Radius around selected city (km)
                <input type="number" min={1} max={200} value={d.campaign.radius_km}
                  onChange={e => update(x => { x.campaign.radius_km = Number(e.target.value); return x; })} />
              </label>
            </fieldset>
            <label>Language
              <select value={d.campaign.language}
                onChange={e => update(x => { x.campaign.language = e.target.value; return x; })}>
                <option>English</option><option>Tamil</option><option>Hindi</option>
                <option>English + Tamil</option><option>All languages</option>
              </select>
            </label>
            <label>Daily budget (₹)
              <input data-guide="ad-budget" data-guide-label="Set daily budget: ₹650/day stays inside the ₹20,000 cap" type="number" min={0} value={d.campaign.daily_budget_inr}
                onChange={e => update(x => { x.campaign.daily_budget_inr = Number(e.target.value); return x; })} />
            </label>
            <div className={`al-budgetbar ${d.campaign.daily_budget_inr * 30 > p.cap ? 'over' : ''}`}>
              <div style={{ width: `${Math.min(100, (d.campaign.daily_budget_inr * 30 / p.cap) * 100)}%` }} />
            </div>
            <p className={d.campaign.daily_budget_inr * 30 > p.cap ? 'al-warn-text' : 'al-muted'}>
              30-day projection: <strong>{inr(d.campaign.daily_budget_inr * 30)}</strong> of {inr(p.cap)} cap
              {d.campaign.daily_budget_inr * 30 > p.cap ? ' — over the scenario cap! Lower the daily budget.' : ''}
            </p>
            <fieldset data-guide="ad-bidding" data-guide-label="Pick conversion-based bidding">
              <legend>Bidding — what should the system maximise?</legend>
              {BIDDING_OPTIONS.map(b => (
                <label key={b.key} className="al-radio">
                  <input type="radio" name="bidding" checked={d.campaign.bidding === b.key}
                    onChange={() => update(x => { x.campaign.bidding = b.key; return x; })} />
                  <span><strong>{b.title}</strong><small>{b.desc}</small></span>
                </label>
              ))}
              {d.campaign.bidding === 'target_cpa' && (
                <label className="al-inline">Target CPA (₹ per purchase)
                  <input type="number" min={0} value={d.campaign.target_cpa_inr}
                    onChange={e => update(x => { x.campaign.target_cpa_inr = Number(e.target.value); return x; })} />
                </label>
              )}
              {d.campaign.bidding === 'target_roas' && (
                <label className="al-inline">Target ROAS (%)
                  <input type="number" min={0} step={10} value={d.campaign.target_roas_percent}
                    onChange={e => update(x => { x.campaign.target_roas_percent = Number(e.target.value); return x; })} />
                  <small className="al-muted">{d.campaign.target_roas_percent}% = {inr((d.campaign.target_roas_percent || 0) / 100)} revenue per ₹1 spent. Average order is {inr(p.scenario.aov_inr ?? 1499)}.</small>
                </label>
              )}
              {d.campaign.bidding === 'manual_cpc' && (
                <label className="al-inline">Default max CPC (₹)
                  <input type="number" min={0} value={d.campaign.max_cpc}
                    onChange={e => update(x => { x.campaign.max_cpc = Number(e.target.value); return x; })} />
                  <small className="al-muted">Per-keyword max CPC can be set in the keywords step.</small>
                </label>
              )}
              {['maximize_conversions', 'maximize_value', 'target_cpa', 'target_roas'].includes(d.campaign.bidding) && !d.tracking_enabled && (
                <p className="al-warn-text">⚠ Conversion bidding needs purchase tracking ON (Landing &amp; tracking step).</p>
              )}
            </fieldset>
            <fieldset>
              <legend>Ad schedule — when should ads show?</legend>
              <div className="al-chips">
                {WEEK_DAYS.map(day => {
                  const on = d.schedule.days.includes(day);
                  return <button key={day} className={`al-chip ${on ? 'on' : ''}`}
                    onClick={() => update(x => {
                      x.schedule.days = on ? x.schedule.days.filter(v => v !== day) : [...x.schedule.days, day];
                      return x;
                    })}>{on ? '✓ ' : '+ '}{day}</button>;
                })}
              </div>
              <div className="al-inline">
                <label>Start hour
                  <select value={d.schedule.start_hour}
                    onChange={e => update(x => { x.schedule.start_hour = Number(e.target.value); return x; })}>
                    {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{String(h).padStart(2, '0')}:00</option>)}
                  </select></label>
                <label>End hour
                  <select value={d.schedule.end_hour}
                    onChange={e => update(x => { x.schedule.end_hour = Number(e.target.value); return x; })}>
                    {Array.from({ length: 24 }, (_, h) => h + 1).map(h => <option key={h} value={h}>{String(h).padStart(2, '0')}:00</option>)}
                  </select></label>
              </div>
              <p className="al-muted">Showing {d.schedule.days.length === 7 ? 'every day' : d.schedule.days.join(', ') || 'no days'},
                {' '}{String(d.schedule.start_hour).padStart(2, '0')}:00–{String(d.schedule.end_hour).padStart(2, '0')}:00.</p>
            </fieldset>
            <fieldset>
              <legend>Device bid adjustments (%)</legend>
              <p className="al-muted">Positive = bid more on that device, negative = bid less. 0 = no adjustment.</p>
              {([
                ['mobile_adjust_percent', 'Mobile'], ['desktop_adjust_percent', 'Desktop'],
                ['tablet_adjust_percent', 'Tablet'],
              ] as const).map(([key, label]) => (
                <label key={key} className="al-inline">{label}
                  <input type="number" min={-90} max={200} step={5} value={d.devices[key]}
                    onChange={e => update(x => { x.devices[key] = Number(e.target.value); return x; })} />
                  <span className="al-muted">%</span>
                </label>
              ))}
            </fieldset>
          </div>
        )}

        {step === 2 && (pmax
          ? <PmaxAssetGroupStep p={p} />
          : <KeywordStep p={p} gi={gi} group={group} />)}
        {step === 3 && (pmax
          ? <PmaxSignalsStep p={p} />
          : <AdsStep p={p} gi={gi} group={group} />)}
        {step === 4 && (
          <AssetsStep p={p} />
        )}
        {step === 5 && (
          <LandingStep p={p} />
        )}
        {step === 6 && (
          <ReviewStep p={p} />
        )}

        <div className="al-panelnav">
          <button className="al-btn" disabled={step === 0} onClick={() => setStep(step - 1)}>← Back</button>
          {step < 6
            ? <button className="al-btn primary" onClick={() => setStep(step + 1)}>Next: {steps[step + 1]} →</button>
            : <button className="al-btn primary big" data-guide="ad-run" data-guide-label="Publish and run the simulation" disabled={p.busy} onClick={p.publish}>
                {p.busy ? 'Running simulation…' : '▶ Publish & run simulation'}
              </button>}
        </div>
      </div>
    </div>
  );
}

function GroupTabs({ p, gi }: { p: BuilderProps; gi: number }) {
  const d = p.draft;
  return (
    <div className="al-grouptabs">
      {d.ad_groups.map((g, i) => (
        <span key={g.id} className={`al-grouptab ${i === gi ? 'on' : ''}`}>
          <button onClick={() => p.setActiveGroup(i)}>{g.name.trim() || `Ad group ${i + 1}`}</button>
          {d.ad_groups.length > 1 && (
            <button className="al-tabx" title="Remove ad group"
              onClick={() => { p.update(x => { x.ad_groups.splice(i, 1); return x; }); p.setActiveGroup(0); }}>×</button>
          )}
        </span>
      ))}
      {d.ad_groups.length < 3 && (
        <button className="al-btn small" onClick={() => {
          p.update(x => { x.ad_groups.push({ id: uid(), name: '', keywords: [], ad: emptyAd() }); return x; });
          p.setActiveGroup(d.ad_groups.length);
        }}>+ Ad group</button>
      )}
      <small className="al-muted">1–3 ad groups, one theme each</small>
    </div>
  );
}

function KeywordStep({ p, gi, group }: { p: BuilderProps; gi: number; group: AdGroup }) {
  const [query, setQuery] = useState('');
  const [custom, setCustom] = useState('');
  const [customMatch, setCustomMatch] = useState<MatchType>('phrase');
  const [neg, setNeg] = useState('');
  const d = p.draft;
  const selected = new Set(group.keywords.map(k => k.text.toLowerCase()));
  const bankRows = p.bank.filter(k => k.text.toLowerCase().includes(query.toLowerCase()));

  const toggleBank = (k: BankKeyword) => p.update(x => {
    const g = x.ad_groups[gi];
    if (g.keywords.some(s => s.text.toLowerCase() === k.text.toLowerCase()))
      g.keywords = g.keywords.filter(s => s.text.toLowerCase() !== k.text.toLowerCase());
    else g.keywords.push({ ...k, match_type: 'phrase' });
    return x;
  });
  const addNegatives = (raw: string) => {
    const parts = raw.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
    if (!parts.length) return;
    p.update(x => { x.negatives = [...new Set([...x.negatives, ...parts])]; return x; });
    setNeg('');
  };

  return (
    <>
      <GroupTabs p={p} gi={gi} />
      <label className="al-field">Ad group name
        <input data-guide="ad-adgroup" data-guide-label="Name the ad group after its theme" value={group.name} placeholder="e.g. Cotton Kurtis"
          onChange={e => p.update(x => { x.ad_groups[gi].name = e.target.value; return x; })} />
      </label>

      <h3>Keyword planner <small className="al-muted">(simulated search data)</small></h3>
      <input className="al-search" data-guide="ad-keyword-planner" data-guide-label="Use the keyword planner: tick 3+ keywords" placeholder="Search keywords…" value={query} onChange={e => setQuery(e.target.value)} />
      <div className="al-tablewrap al-planner">
        <table className="al-table">
          <thead><tr><th /><th>Keyword</th><th>Theme</th><th>Searches/mo</th><th>Competition</th><th>CPC range</th></tr></thead>
          <tbody>
            {bankRows.map(k => (
              <tr key={k.text} className={selected.has(k.text.toLowerCase()) ? 'picked' : ''}>
                <td><input type="checkbox" checked={selected.has(k.text.toLowerCase())} onChange={() => toggleBank(k)} /></td>
                <td><strong>{k.text}</strong></td>
                <td>{k.theme || '—'}</td>
                <td>{k.monthly_searches != null ? num(k.monthly_searches) : '—'}</td>
                <td><span className={`al-pill ${(k.competition || '').toLowerCase() === 'high' ? 'red' : (k.competition || '').toLowerCase() === 'low' ? 'green' : 'amber'}`}>{k.competition || '—'}</span></td>
                <td>{k.cpc_low_inr != null && k.cpc_high_inr != null ? `${inr(k.cpc_low_inr)}–${inr(k.cpc_high_inr)}` : '—'}</td>
              </tr>
            ))}
            {bankRows.length === 0 && <tr><td colSpan={6} className="al-muted">No keywords match “{query}”.</td></tr>}
          </tbody>
        </table>
      </div>

      <h3 data-guide="ad-keywords" data-guide-label="Your selected keywords: aim for 3+">Selected keywords — {group.name.trim() || `Ad group ${gi + 1}`} ({group.keywords.length})</h3>
      {group.keywords.length === 0
        ? <p className="al-muted">None yet. Tick keywords in the planner above, or add your own below.</p>
        : (<>
          <div className="al-tablewrap"><table className="al-table">
            <thead><tr><th>Keyword</th><th>Match type</th><th>Quality Score</th><th>Searches/mo</th><th>CPC range</th>
              {d.campaign.bidding === 'manual_cpc' && <th>Max CPC (₹)</th>}<th /></tr></thead>
            <tbody>
              {group.keywords.map((k, ki) => {
                const qs = estimateQs(k, group, d);
                return (
                <tr key={k.text + ki}>
                  <td><strong>{k.text}</strong></td>
                  <td>
                    <select data-guide={ki === 0 ? 'ad-match-type' : undefined} data-guide-label={ki === 0 ? 'Set match types: mix [Exact] and "Phrase"' : undefined} value={k.match_type}
                      onChange={e => p.update(x => { x.ad_groups[gi].keywords[ki].match_type = e.target.value as MatchType; return x; })}>
                      <option value="exact">[Exact]</option>
                      <option value="phrase">“Phrase”</option>
                      <option value="broad">Broad</option>
                    </select>
                  </td>
                  <td><QsBadge score={qs.score} components={qs.components} /></td>
                  <td>{k.monthly_searches != null ? num(k.monthly_searches) : '—'}</td>
                  <td>{k.cpc_low_inr != null && k.cpc_high_inr != null ? `${inr(k.cpc_low_inr)}–${inr(k.cpc_high_inr)}` : '—'}</td>
                  {d.campaign.bidding === 'manual_cpc' && (
                    <td><input type="number" min={0} className="al-maxcpc"
                      value={k.max_cpc ?? d.campaign.max_cpc} aria-label={`Max CPC for ${k.text}`}
                      onChange={e => p.update(x => { x.ad_groups[gi].keywords[ki].max_cpc = Number(e.target.value); return x; })} /></td>
                  )}
                  <td><button className="al-btn small danger" onClick={() => p.update(x => { x.ad_groups[gi].keywords.splice(ki, 1); return x; })}>Remove</button></td>
                </tr>
                );
              })}
            </tbody>
          </table></div>
          <p className="al-muted">Quality Score (1–10) estimates expected CTR, ad relevance and landing page experience. Click a QS badge for the components — higher QS usually means cheaper clicks.</p>
        </>)}
      <div className="al-addrow">
        <input placeholder="Add your own keyword…" value={custom} onChange={e => setCustom(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') e.preventDefault(); }} />
        <select data-guide={group.keywords.length === 0 ? 'ad-match-type' : undefined} data-guide-label={group.keywords.length === 0 ? 'Set match types: mix [Exact] and "Phrase"' : undefined} value={customMatch} onChange={e => setCustomMatch(e.target.value as MatchType)}>
          <option value="exact">[Exact]</option><option value="phrase">“Phrase”</option><option value="broad">Broad</option>
        </select>
        <button className="al-btn" disabled={!custom.trim()} onClick={() => {
          const text = custom.trim().toLowerCase();
          const fromBank = p.bank.find(k => k.text.toLowerCase() === text);
          p.update(x => {
            if (!x.ad_groups[gi].keywords.some(s => s.text.toLowerCase() === text))
              x.ad_groups[gi].keywords.push({ ...(fromBank || { text }), text, match_type: customMatch });
            return x;
          });
          setCustom('');
        }}>Add keyword</button>
      </div>

      <h3>Negative keywords <small className="al-muted">(campaign level — block wasted clicks)</small></h3>
      <div className="al-chips">
        {d.negatives.map(n => (
          <span key={n} className="al-chip neg">{n}
            <button title={`Remove ${n}`} onClick={() => p.update(x => { x.negatives = x.negatives.filter(v => v !== n); return x; })}>×</button>
          </span>
        ))}
        {d.negatives.length === 0 && <span className="al-muted">No negatives yet.</span>}
      </div>
      <div className="al-addrow">
        <input data-guide="ad-negatives" data-guide-label="Add negative keywords: free, jobs, wholesale" placeholder="e.g. free, jobs, wholesale" value={neg} onChange={e => setNeg(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addNegatives(neg); } }} />
        <button className="al-btn" disabled={!neg.trim()} onClick={() => addNegatives(neg)}>Add negatives</button>
      </div>
      {!p.unguided && <div className="al-chips">
        <span className="al-muted">Suggestions:</span>
        {['free', 'jobs', 'wholesale', 'diy', 'stitching', 'franchise'].filter(s => !d.negatives.includes(s)).map(s => (
          <button key={s} className="al-chip" onClick={() => addNegatives(s)}>+ {s}</button>
        ))}
      </div>}
      <AudiencesSection p={p} />
    </>
  );
}

function AudiencesSection({ p }: { p: BuilderProps }) {
  const d = p.draft;
  const typeLabel: Record<AudienceSegment['type'], string> = {
    in_market: 'In-market', affinity: 'Affinity', remarketing: 'Your data / remarketing', customer_list: 'Customer list',
  };
  return (
    <>
      <h3>Audiences / segments</h3>
      <p className="al-muted"><strong>Observation</strong> = watch how this audience performs without restricting reach (start here).
        <strong> Targeting</strong> = show ads only to this audience. Bid adjustment raises/lowers bids for the segment.</p>
      <div className="al-audiencegrid">
        {AUDIENCE_CATALOG.map(seg => {
          const selected = d.audiences.find(a => a.id === seg.id);
          return (
            <div key={seg.id} className={`al-audiencecard ${selected ? 'on' : ''}`}>
              <div className="al-audiencehead">
                <strong>{seg.name}</strong>
                <span className="al-pill blue">{typeLabel[seg.type]}</span>
              </div>
              {selected ? (<>
                <div className="al-segment small" role="radiogroup" aria-label={`${seg.name} mode`}>
                  {(['observation', 'targeting'] as const).map(m => (
                    <button key={m} className={selected.mode === m ? 'on' : ''}
                      onClick={() => p.update(x => {
                        x.audiences = x.audiences.map(a => a.id === seg.id ? { ...a, mode: m } : a);
                        return x;
                      })}>{m[0].toUpperCase() + m.slice(1)}</button>
                  ))}
                </div>
                <label className="al-inline">Bid adjustment
                  <input type="number" min={-90} max={200} step={5} value={selected.bid_adjustment_percent}
                    onChange={e => p.update(x => {
                      x.audiences = x.audiences.map(a => a.id === seg.id
                        ? { ...a, bid_adjustment_percent: Number(e.target.value) } : a);
                      return x;
                    })} /><span className="al-muted">%</span>
                </label>
                <button className="al-btn small danger"
                  onClick={() => p.update(x => { x.audiences = x.audiences.filter(a => a.id !== seg.id); return x; })}>
                  Remove segment</button>
              </>) : (
                <button className="al-btn small primary"
                  onClick={() => p.update(x => { x.audiences.push({ ...seg }); return x; })}>
                  + Add segment</button>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}

function PmaxAssetGroupStep({ p }: { p: BuilderProps }) {
  const d = p.draft;
  const ag = d.pmax.asset_group;
  const strength = pmaxAssetStrength(d);
  const setAg = (fn: (a: Draft['pmax']['asset_group']) => void) =>
    p.update(x => { fn(x.pmax.asset_group); return x; });
  const headlines = ag.headlines.filter(h => h.trim());
  const descriptions = ag.descriptions.filter(x => x.trim());
  return (
    <>
      <div className="al-strength al-pmaxstrength" data-guide="ad-keyword-planner" data-guide-label="Check asset strength here">
        <div><span>Asset strength</span>
          <strong className={`strength-${strength.label.toLowerCase()}`}>{strength.label} · {strength.pct}%</strong></div>
        <div className="al-meter"><div className={`strength-${strength.label.toLowerCase()}`} style={{ width: `${strength.pct}%` }} /></div>
        <small>More varied headlines, descriptions and images = more combinations the system can test across channels.</small>
      </div>
      <div className="al-form">
        <label>Business name
          <input data-guide="ad-adgroup" data-guide-label="Name the asset group (business name)" value={ag.business_name} placeholder="e.g. KurtiKart (simulated store)" maxLength={25}
            onChange={e => setAg(a => { a.business_name = e.target.value; })} /></label>
        <label>Logo text
          <input value={ag.logo_text} placeholder="e.g. KurtiKart" maxLength={20}
            onChange={e => setAg(a => { a.logo_text = e.target.value; })} /></label>
        <label>Final URL
          <input data-guide="ad-final-url" data-guide-label="Type the final URL" value={ag.final_url} placeholder="https://your-store.in/kurtis"
            onChange={e => setAg(a => { a.final_url = e.target.value; })} /></label>
      </div>
      <h3>Headlines <small className="al-muted">({headlines.length}/15 · aim for 8–10 different ones)</small></h3>
      <div className="al-pmaxcols">
        <div>
          {ag.headlines.map((h, i) => (
            <div key={i} className="al-countrow">
              <input data-guide={i === 0 ? 'ad-headlines' : undefined} data-guide-label={i === 0 ? 'Write 8+ different headlines' : undefined} value={h} maxLength={30} placeholder={`Headline ${i + 1}`}
                onChange={e => setAg(a => { a.headlines[i] = e.target.value; })} />
              <span className={h.length >= 30 ? 'al-count full' : 'al-count'}>{h.length}/30</span>
            </div>
          ))}
        </div>
        <div>
          <h3>Descriptions <small className="al-muted">({descriptions.length}/5)</small></h3>
          {ag.descriptions.map((desc, i) => (
            <div key={i} className="al-countrow">
              <textarea data-guide={i === 0 ? 'ad-descriptions' : undefined} data-guide-label={i === 0 ? 'Write 2+ descriptions' : undefined} rows={2} value={desc} maxLength={90} placeholder={`Description ${i + 1}`}
                onChange={e => setAg(a => { a.descriptions[i] = e.target.value; })} />
              <span className={desc.length >= 90 ? 'al-count full' : 'al-count'}>{desc.length}/90</span>
            </div>
          ))}
          <h3>Images <small className="al-muted">(labelled placeholders — no real photos)</small></h3>
          <div className="al-imagegrid" data-guide="ad-keywords" data-guide-label="Pick 3+ images for the asset group">
            {IMAGE_ASSET_OPTIONS.map(img => {
              const on = ag.images.includes(img);
              return (
                <button key={img} className={`al-imageph ${on ? 'on' : ''}`}
                  onClick={() => setAg(a => {
                    a.images = on ? a.images.filter(v => v !== img) : [...a.images, img];
                  })}>
                  <span aria-hidden="true">▦</span>{on ? '✓ ' : '+ '}{img}
                </button>
              );
            })}
          </div>
          <div className="al-adpreview mobile al-pmaxpreview" data-guide="ad-preview" data-guide-label="Check the ad preview here">
            <div className="al-adpreview-top"><strong>Sponsored</strong><span>AdLab preview</span></div>
            <div className="al-ad-url">{ag.business_name || 'Your business'} · {ag.final_url.replace(/^https?:\/\//, '') || 'your-store.in'}</div>
            <div className="al-ad-headline">{headlines.slice(0, 2).join(' | ') || 'Your headlines will appear here'}</div>
            <p className="al-ad-desc">{descriptions[0] || 'Your description will appear here.'}</p>
            {ag.images.length > 0 && <div className="al-imageph on static"><span aria-hidden="true">▦</span>{ag.images[0]}</div>}
            {ag.logo_text && <p className="al-ad-callouts">Logo: {ag.logo_text}</p>}
          </div>
        </div>
      </div>
    </>
  );
}

function PmaxSignalsStep({ p }: { p: BuilderProps }) {
  const d = p.draft;
  const [custom, setCustom] = useState('');
  const strength = pmaxAssetStrength(d);
  return (
    <>
      <h3>Audience signals</h3>
      <p className="al-muted">Signals are a starting hint for the system, not a hard restriction.
        Tell it who your best buyers look like; it expands to similar people.</p>
      <div className="al-chips" data-guide="ad-match-type" data-guide-label="Add audience signals for your buyers">
        {SIGNAL_OPTIONS.map(s => {
          const on = d.pmax.audience_signals.includes(s);
          return <button key={s} className={`al-chip ${on ? 'on' : ''}`}
            onClick={() => p.update(x => {
              x.pmax.audience_signals = on
                ? x.pmax.audience_signals.filter(v => v !== s)
                : [...x.pmax.audience_signals, s];
              return x;
            })}>{on ? '✓ ' : '+ '}{s}</button>;
        })}
        {d.pmax.audience_signals.filter(s => !SIGNAL_OPTIONS.includes(s)).map(s => (
          <span key={s} className="al-chip on">{s}
            <button title={`Remove ${s}`} onClick={() => p.update(x => {
              x.pmax.audience_signals = x.pmax.audience_signals.filter(v => v !== s); return x;
            })}>×</button></span>
        ))}
      </div>
      <div className="al-addrow">
        <input data-guide="ad-negatives" data-guide-label="Add audience signals (Performance Max has no negative keywords)" placeholder="Add your own audience signal…" value={custom}
          onChange={e => setCustom(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') e.preventDefault(); }} />
        <button className="al-btn" disabled={!custom.trim()} onClick={() => {
          const v = custom.trim();
          p.update(x => { if (!x.pmax.audience_signals.includes(v)) x.pmax.audience_signals.push(v); return x; });
          setCustom('');
        }}>Add signal</button>
      </div>
      <div className="al-note">
        <strong>Budget &amp; bidding:</strong> {inr(d.campaign.daily_budget_inr)}/day · {biddingLabel(d)} ·{' '}
        <button className="al-linkbtn" onClick={() => p.setStep(1)}>Change in Settings</button>
        <br /><strong>Asset strength:</strong> {strength.label} ({strength.pct}%) ·{' '}
        <button className="al-linkbtn" onClick={() => p.setStep(2)}>Improve asset group</button>
      </div>
      <AudiencesSection p={p} />
    </>
  );
}

function adStrength(group: AdGroup): { label: string; pct: number } {
  const headlines = group.ad.headlines.map(h => h.trim()).filter(Boolean);
  const descriptions = group.ad.descriptions.map(x => x.trim()).filter(Boolean);
  const unique = new Set(headlines.map(h => h.toLowerCase())).size;
  const kwWords = group.keywords.flatMap(k => k.text.toLowerCase().split(/\s+/)).filter(w => w.length > 3);
  const kwInHeadline = headlines.some(h => kwWords.some(w => h.toLowerCase().includes(w)));
  let score = 0;
  score += Math.min(headlines.length, 10) * 6;          // up to 60
  score += headlines.length ? (unique / headlines.length) * 15 : 0;
  score += kwInHeadline ? 15 : 0;
  score += Math.min(descriptions.length, 2) * 5;         // up to 10
  const pct = Math.round(Math.min(100, score));
  const label = pct >= 85 ? 'Excellent' : pct >= 65 ? 'Good' : pct >= 40 ? 'Average' : 'Poor';
  return { label, pct };
}

function AdsStep({ p, gi, group }: { p: BuilderProps; gi: number; group: AdGroup }) {
  const [device, setDevice] = useState<'mobile' | 'desktop'>('mobile');
  const ad = group.ad;
  const strength = adStrength(group);
  const headlines = ad.headlines.map(h => h.trim()).filter(Boolean);
  const descriptions = ad.descriptions.map(x => x.trim()).filter(Boolean);
  const domain = (() => {
    try { return new URL(ad.final_url).hostname; } catch { return ad.final_url.replace(/^https?:\/\//, '').split('/')[0] || 'your-store.in'; }
  })();
  const setAd = (fn: (a: AdGroup['ad']) => void) => p.update(x => { fn(x.ad_groups[gi].ad); return x; });

  return (
    <>
      <GroupTabs p={p} gi={gi} />
      <div className="al-adsgrid">
        <div className="al-form">
          <label>Final URL
            <input data-guide="ad-final-url" data-guide-label="Type the final URL" value={ad.final_url} placeholder="https://your-store.in/kurtis"
              onChange={e => setAd(a => { a.final_url = e.target.value; })} />
          </label>
          <div className="al-pathrow">
            <span className="al-muted">{domain} /</span>
            <input aria-label="Display path 1" placeholder="path1" maxLength={15} value={ad.path1}
              onChange={e => setAd(a => { a.path1 = e.target.value.replace(/\s+/g, '-'); })} />
            <span className="al-muted">/</span>
            <input aria-label="Display path 2" placeholder="path2" maxLength={15} value={ad.path2}
              onChange={e => setAd(a => { a.path2 = e.target.value.replace(/\s+/g, '-'); })} />
          </div>

          <h3>Headlines <small className="al-muted">({headlines.length}/15{p.unguided ? '' : ` · ${p.mode === 'independent' ? 'need 5+' : 'aim for 8+'}`})</small></h3>
          {ad.headlines.map((h, i) => (
            <div key={i} className="al-countrow">
              <input data-guide={i === 0 ? 'ad-headlines' : undefined} data-guide-label={i === 0 ? 'Write 8+ different headlines' : undefined} value={h} maxLength={30} placeholder={`Headline ${i + 1}`}
                onChange={e => setAd(a => { a.headlines[i] = e.target.value; })} />
              <span className={h.length >= 30 ? 'al-count full' : 'al-count'}>{h.length}/30</span>
            </div>
          ))}
          <h3>Descriptions <small className="al-muted">({descriptions.length}/4{p.unguided ? '' : ` · ${p.mode === 'independent' ? 'need 2+' : 'aim for 2+'}`})</small></h3>
          {ad.descriptions.map((desc, i) => (
            <div key={i} className="al-countrow">
              <textarea data-guide={i === 0 ? 'ad-descriptions' : undefined} data-guide-label={i === 0 ? 'Write 2+ descriptions' : undefined} rows={2} value={desc} maxLength={90} placeholder={`Description ${i + 1}`}
                onChange={e => setAd(a => { a.descriptions[i] = e.target.value; })} />
              <span className={desc.length >= 90 ? 'al-count full' : 'al-count'}>{desc.length}/90</span>
            </div>
          ))}
        </div>

        <div className="al-previewcol" data-guide="ad-preview" data-guide-label="Check ad strength and the live preview">
          <div className="al-strength">
            <div><span>Ad strength</span><strong className={`strength-${strength.label.toLowerCase()}`}>{strength.label}</strong></div>
            <div className="al-meter"><div className={`strength-${strength.label.toLowerCase()}`} style={{ width: `${strength.pct}%` }} /></div>
            <small>More unique headlines + your keyword in a headline = stronger ad.</small>
          </div>
          <div className="al-segment small" aria-label="Preview device">
            <button className={device === 'mobile' ? 'on' : ''} onClick={() => setDevice('mobile')}>Mobile</button>
            <button className={device === 'desktop' ? 'on' : ''} onClick={() => setDevice('desktop')}>Desktop</button>
          </div>
          <div className={`al-adpreview ${device}`}>
            <div className="al-adpreview-top"><strong>Sponsored</strong><span>AdLab preview</span></div>
            <div className="al-ad-url">{domain}{ad.path1 ? ` › ${ad.path1}` : ''}{ad.path2 ? ` › ${ad.path2}` : ''}</div>
            <div className="al-ad-headline">
              {headlines.length ? headlines.slice(0, 3).join(' | ') : 'Your headline will appear here'}
            </div>
            <p className="al-ad-desc">{descriptions[0] || 'Your description will appear here. Add benefits and a call to action.'}</p>
            {p.draft.assets.callouts.length > 0 && (
              <p className="al-ad-callouts">{p.draft.assets.callouts.slice(0, 3).join(' · ')}</p>
            )}
            {p.draft.assets.sitelinks.length > 0 && (
              <div className="al-ad-sitelinks">
                {p.draft.assets.sitelinks.slice(0, 4).map(s => <span key={s}>{s}</span>)}
              </div>
            )}
            {p.draft.assets.snippets.length > 0 && (
              <p className="al-ad-callouts">{p.draft.assets.snippets[0]}</p>
            )}
            {p.draft.assets.price_assets.length > 0 && (
              <p className="al-ad-callouts">{p.draft.assets.price_assets.slice(0, 2).join(' · ')}</p>
            )}
            {p.draft.assets.promotion_asset.enabled && p.draft.assets.promotion_asset.text && (
              <p className="al-ad-promo">🏷 {p.draft.assets.promotion_asset.text}</p>
            )}
            {p.draft.assets.call_asset.enabled && p.draft.assets.call_asset.phone && (
              <p className="al-ad-callouts">📞 Call {p.draft.assets.call_asset.phone}</p>
            )}
            {p.draft.assets.image_assets.length > 0 && (
              <div className="al-imageph on static"><span aria-hidden="true">▦</span>{p.draft.assets.image_assets[0]}</div>
            )}
          </div>
          <p className="al-muted al-preview-note">Live preview — updates as you type. The system mixes your headlines and shows the best combination.</p>
        </div>
      </div>
    </>
  );
}

function AssetsStep({ p }: { p: BuilderProps }) {
  const d = p.draft;
  const groups: { key: 'sitelinks' | 'callouts' | 'snippets'; title: string; desc: string }[] = [
    { key: 'sitelinks', title: 'Sitelink assets', desc: 'Extra links under your ad (New Arrivals, Sale…).' },
    { key: 'callouts', title: 'Callout assets', desc: 'Short benefit lines (Free Shipping, COD…).' },
    { key: 'snippets', title: 'Structured snippets', desc: 'Lists like styles, occasions or sizes.' },
  ];
  const toggleList = (key: 'image_assets' | 'price_assets', v: string) => p.update(x => {
    x.assets[key] = x.assets[key].includes(v)
      ? x.assets[key].filter(s => s !== v) : [...x.assets[key], v];
    return x;
  });
  return (
    <>
      <p className="al-muted">Assets make your ad bigger and more useful on the results page. Toggle the ones you want, or add your own.</p>
      {groups.map(g => <AssetGroup key={g.key} p={p} assetKey={g.key} title={g.title} desc={g.desc} guide={g.key === 'sitelinks' ? 'ad-assets' : undefined} />)}

      <div className="al-assetgroup">
        <h3>Image assets <small className="al-muted">({d.assets.image_assets.length} selected · labelled placeholders)</small></h3>
        <p className="al-muted">A picture next to your ad. In this simulator images are labelled placeholders, not real photos.</p>
        <div className="al-imagegrid">
          {IMAGE_ASSET_OPTIONS.map(img => {
            const on = d.assets.image_assets.includes(img);
            return <button key={img} className={`al-imageph ${on ? 'on' : ''}`}
              onClick={() => toggleList('image_assets', img)}>
              <span aria-hidden="true">▦</span>{on ? '✓ ' : '+ '}{img}</button>;
          })}
        </div>
      </div>

      <div className="al-assetgroup">
        <h3>Call asset</h3>
        <p className="al-muted">Show a call button with your phone number. Phone numbers belong here, not in headline text (policy).</p>
        <div className="al-tracking">
          <div><strong>Call asset {d.assets.call_asset.enabled ? 'ON' : 'OFF'}</strong>
            <small>{d.assets.call_asset.enabled ? `Ads can show “Call ${d.assets.call_asset.phone || '…' }”.` : 'No call button on your ads.'}</small></div>
          <button className={`al-toggle ${d.assets.call_asset.enabled ? 'on' : ''}`} role="switch"
            aria-checked={d.assets.call_asset.enabled} aria-label="Call asset"
            onClick={() => p.update(x => { x.assets.call_asset.enabled = !x.assets.call_asset.enabled; return x; })}>
            <span /></button>
        </div>
        {d.assets.call_asset.enabled && (
          <label className="al-field">Phone number
            <input value={d.assets.call_asset.phone} placeholder="+91 90000 00000"
              onChange={e => p.update(x => { x.assets.call_asset.phone = e.target.value; return x; })} /></label>
        )}
      </div>

      <div className="al-assetgroup">
        <h3>Price assets <small className="al-muted">({d.assets.price_assets.length} selected)</small></h3>
        <p className="al-muted">Show starting prices under the ad so shoppers self-qualify.</p>
        <div className="al-chips">
          {PRICE_ASSET_OPTIONS.map(v => {
            const on = d.assets.price_assets.includes(v);
            return <button key={v} className={`al-chip ${on ? 'on' : ''}`}
              onClick={() => toggleList('price_assets', v)}>{on ? '✓ ' : '+ '}{v}</button>;
          })}
        </div>
      </div>

      <div className="al-assetgroup">
        <h3>Promotion asset</h3>
        <p className="al-muted">Highlight a sale or offer. Keep it honest — superlatives like “best ever” fail the policy check.</p>
        <div className="al-tracking">
          <div><strong>Promotion asset {d.assets.promotion_asset.enabled ? 'ON' : 'OFF'}</strong>
            <small>{d.assets.promotion_asset.enabled ? (d.assets.promotion_asset.text || 'Enter the promotion text below.') : 'No promotion shown.'}</small></div>
          <button className={`al-toggle ${d.assets.promotion_asset.enabled ? 'on' : ''}`} role="switch"
            aria-checked={d.assets.promotion_asset.enabled} aria-label="Promotion asset"
            onClick={() => p.update(x => { x.assets.promotion_asset.enabled = !x.assets.promotion_asset.enabled; return x; })}>
            <span /></button>
        </div>
        {d.assets.promotion_asset.enabled && (
          <label className="al-field">Promotion text
            <input value={d.assets.promotion_asset.text} maxLength={60}
              placeholder="e.g. Festive sale: up to 40% off"
              onChange={e => p.update(x => { x.assets.promotion_asset.text = e.target.value; return x; })} /></label>
        )}
      </div>
    </>
  );
}

function AssetGroup({ p, assetKey, title, desc, guide }: {
  p: BuilderProps; assetKey: 'sitelinks' | 'callouts' | 'snippets'; title: string; desc: string;
  guide?: string;
}) {
  const [custom, setCustom] = useState('');
  const options = [...new Set([...p.assetOptions[assetKey], ...p.draft.assets[assetKey]])];
  const selected = p.draft.assets[assetKey];
  const toggle = (v: string) => p.update(x => {
    x.assets[assetKey] = selected.includes(v) ? selected.filter(s => s !== v) : [...selected, v];
    return x;
  });
  return (
    <div className="al-assetgroup" data-guide={guide} data-guide-label={guide ? 'Add assets: 2+ sitelinks and 2+ callouts' : undefined}>
      <h3>{title} <small className="al-muted">({selected.length} selected)</small></h3>
      <p className="al-muted">{desc}</p>
      <div className="al-chips">
        {options.map(o => (
          <button key={o} className={`al-chip ${selected.includes(o) ? 'on' : ''}`} onClick={() => toggle(o)}>
            {selected.includes(o) ? '✓ ' : '+ '}{o}
          </button>
        ))}
      </div>
      <div className="al-addrow">
        <input placeholder={`Add your own ${title.toLowerCase().replace(' assets', '')}…`} value={custom}
          onChange={e => setCustom(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') e.preventDefault(); }} />
        <button className="al-btn" disabled={!custom.trim()} onClick={() => {
          const v = custom.trim();
          p.update(x => { if (!x.assets[assetKey].includes(v)) x.assets[assetKey].push(v); return x; });
          setCustom('');
        }}>Add</button>
      </div>
    </div>
  );
}

const LANDING_ROWS: { key: keyof Draft['landing']; title: string; desc: string }[] = [
  { key: 'headline_match', title: 'Headline match', desc: 'Does the page headline match the ad and keyword?' },
  { key: 'cta', title: 'Call to action', desc: 'Is there a clear Buy / Order button above the fold?' },
  { key: 'trust', title: 'Trust signals', desc: 'Reviews, returns policy, secure payment badges?' },
  { key: 'mobile', title: 'Mobile experience', desc: 'Does the page work well on a phone?' },
  { key: 'speed', title: 'Page speed', desc: 'Does the page load fast on mobile data?' },
];

function LandingStep({ p }: { p: BuilderProps }) {
  const d = p.draft;
  return (
    <>
      <h3>Landing page quality</h3>
      <p className="al-muted">Rate each item honestly — you must choose for every row. A poor landing page wastes good ad clicks.</p>
      {LANDING_ROWS.map((row, ri) => (
        <div key={row.key} data-guide={ri === 0 ? 'ad-landing' : undefined} data-guide-label={ri === 0 ? 'Rate every landing-page row' : undefined} className="al-landingrow">
          <div><strong>{row.title}</strong><small>{row.desc}</small></div>
          <div className="al-segment" role="radiogroup" aria-label={row.title}>
            {['good', 'average', 'poor'].map(v => (
              <button key={v} className={d.landing[row.key] === v ? `on rate-${v}` : ''}
                onClick={() => p.update(x => { x.landing[row.key] = v; return x; })}>
                {v[0].toUpperCase() + v.slice(1)}
              </button>
            ))}
          </div>
        </div>
      ))}
      <h3>Conversion tracking</h3>
      <div className="al-tracking">
        <div>
          <strong>Purchase tracking {d.tracking_enabled ? 'ON' : 'OFF'}</strong>
          <small>{d.tracking_enabled
            ? 'Every purchase is measured, so bidding and reports can optimise for sales.'
            : 'Purchases will NOT be measured. You cannot optimise what you cannot measure.'}</small>
        </div>
        <button data-guide="ad-tracking" data-guide-label="Turn purchase tracking ON" className={`al-toggle ${d.tracking_enabled ? 'on' : ''}`} role="switch" aria-checked={d.tracking_enabled}
          onClick={() => p.update(x => { x.tracking_enabled = !x.tracking_enabled; return x; })}>
          <span />
        </button>
      </div>

      <h3>Conversion actions</h3>
      <p className="al-muted"><strong>Primary</strong> actions drive Smart Bidding and appear in the main Conversions column.
        <strong> Secondary</strong> actions are observed only. For a Sales campaign, <strong>Purchase must be Primary</strong> —
        if Add to cart is Primary instead, bidding optimises for carts, not sales.</p>
      <div className="al-tablewrap"><table className="al-table al-conv-table">
        <thead><tr><th>Conversion action</th><th>Enabled</th><th>Primary / Secondary</th><th>Counting</th><th>Click window</th></tr></thead>
        <tbody>
          {d.conversion_actions.map(a => (
            <tr key={a.id} className={a.id === 'purchase' && (!a.enabled || !a.primary) ? 'al-row-warn' : ''}>
              <td><strong>{a.name}</strong>
                <small>{a.id === 'purchase' ? 'The money event for this scenario'
                  : a.id === 'lead_form' ? 'Enquiry form submit' : 'Micro-conversion on the way to purchase'}</small></td>
              <td><button className={`al-toggle small ${a.enabled ? 'on' : ''}`} role="switch"
                aria-checked={a.enabled} aria-label={`${a.name} enabled`}
                onClick={() => p.update(x => {
                  x.conversion_actions = x.conversion_actions.map(v => v.id === a.id ? { ...v, enabled: !v.enabled } : v);
                  return x;
                })}><span /></button></td>
              <td><div className="al-segment small" role="radiogroup" aria-label={`${a.name} primary or secondary`}>
                <button className={a.primary ? 'on' : ''}
                  onClick={() => p.update(x => {
                    x.conversion_actions = x.conversion_actions.map(v => v.id === a.id ? { ...v, primary: true } : v);
                    return x;
                  })}>Primary</button>
                <button className={!a.primary ? 'on' : ''}
                  onClick={() => p.update(x => {
                    x.conversion_actions = x.conversion_actions.map(v => v.id === a.id ? { ...v, primary: false } : v);
                    return x;
                  })}>Secondary</button>
              </div></td>
              <td><select value={a.counting} aria-label={`${a.name} counting`}
                onChange={e => p.update(x => {
                  x.conversion_actions = x.conversion_actions.map(v => v.id === a.id
                    ? { ...v, counting: e.target.value as 'one' | 'every' } : v);
                  return x;
                })}>
                <option value="every">Every conversion</option>
                <option value="one">One per click</option>
              </select></td>
              <td><select value={a.window_days} aria-label={`${a.name} window`}
                onChange={e => p.update(x => {
                  x.conversion_actions = x.conversion_actions.map(v => v.id === a.id
                    ? { ...v, window_days: Number(e.target.value) } : v);
                  return x;
                })}>
                {[1, 7, 30, 60, 90].map(w => <option key={w} value={w}>{w} day{w > 1 ? 's' : ''}</option>)}
              </select></td>
            </tr>
          ))}
        </tbody>
      </table></div>

      <h3>Measurement quality</h3>
      {([
        ['enhanced_conversions', 'Enhanced conversions',
          'Uses privacy-safe, hashed first-party data (e.g. email at checkout) to recover purchases that cookies miss. More measured purchases = smarter bidding.'],
        ['consent_mode', 'Consent mode',
          'When a visitor declines cookies, consent mode models the missing conversions instead of losing them completely.'],
      ] as const).map(([key, title, desc]) => (
        <div key={key} className="al-tracking">
          <div><strong>{title} {d[key] ? 'ON' : 'OFF'}</strong><small>{desc}</small></div>
          <button data-guide={key === 'consent_mode' ? 'ad-consent' : undefined} data-guide-label={key === 'consent_mode' ? 'Turn consent mode ON' : undefined} className={`al-toggle ${d[key] ? 'on' : ''}`} role="switch" aria-checked={d[key]}
            aria-label={title}
            onClick={() => p.update(x => { x[key] = !x[key]; return x; })}>
            <span /></button>
        </div>
      ))}
    </>
  );
}

function ReviewStep({ p }: { p: BuilderProps }) {
  const d = p.draft;
  const pmax = d.campaign_type === 'pmax';
  const steps = stepsFor(d);
  const policyIssues = p.backendPolicyIssues.length ? p.backendPolicyIssues : policyIssuesClient(d);
  const disapproved = policyIssues.filter(i => i.severity === 'disapproved');
  const audienceLines = d.audiences.length
    ? d.audiences.map(a => `${a.name} — ${a.mode}${a.bid_adjustment_percent ? ` (${a.bid_adjustment_percent > 0 ? '+' : ''}${a.bid_adjustment_percent}%)` : ''}`)
    : ['Audiences: none'];
  const sections: { title: string; step: number; lines: string[] }[] = [
    { title: 'Objective & type', step: 0, lines: [
      `${d.objective ? d.objective[0].toUpperCase() + d.objective.slice(1) : 'Not chosen'} · ${pmax ? 'Performance Max' : 'Search'} · Conversion: Purchase`] },
    { title: 'Settings', step: 1, lines: [
      `${d.campaign.name || '(unnamed campaign)'} · ${pmax ? 'All channels (simulated)' : 'Search network'}`,
      `Locations: ${d.campaign.locations.join(', ') || 'none'} (+${d.campaign.radius_km} km) · ${d.campaign.language}`,
      `Budget ${inr(d.campaign.daily_budget_inr)}/day → ${inr(d.campaign.daily_budget_inr * 30)} / 30 days (cap ${inr(p.cap)})`,
      `Bidding: ${biddingLabel(d)}`,
      `Schedule: ${d.schedule.days.join(', ') || 'none'} ${String(d.schedule.start_hour).padStart(2, '0')}:00–${String(d.schedule.end_hour).padStart(2, '0')}:00 · Devices mobile ${d.devices.mobile_adjust_percent}% / desktop ${d.devices.desktop_adjust_percent}% / tablet ${d.devices.tablet_adjust_percent}%`,
    ] },
    ...(pmax ? [
      { title: 'Asset group', step: 2, lines: [
        `${d.pmax.asset_group.business_name || '(no business name)'} · logo “${d.pmax.asset_group.logo_text || '—'}”`,
        `${d.pmax.asset_group.headlines.filter(h => h.trim()).length} headlines, ${d.pmax.asset_group.descriptions.filter(x => x.trim()).length} descriptions, ${d.pmax.asset_group.images.length} images — asset strength ${pmaxAssetStrength(d).label} (${pmaxAssetStrength(d).pct}%)`,
        d.pmax.asset_group.final_url || 'no URL',
      ] },
      { title: 'Audience signals', step: 3, lines: [
        `Signals: ${d.pmax.audience_signals.join('; ') || 'none'}`, ...audienceLines] },
    ] : [
      { title: 'Ad groups & keywords', step: 2, lines: [
        ...d.ad_groups.map(g => `${g.name || '(unnamed)'}: ${g.keywords.length} keywords (${[...new Set(g.keywords.map(k => k.match_type))].join(', ') || 'no match types'})`),
        `Negative keywords: ${d.negatives.join(', ') || 'none'}`,
        ...audienceLines,
      ] },
      { title: 'Ads', step: 3, lines: d.ad_groups.map(g =>
        `${g.name || '(unnamed)'}: ${g.ad.headlines.filter(h => h.trim()).length} headlines, ${g.ad.descriptions.filter(x => x.trim()).length} descriptions, strength ${adStrength(g).label} — ${g.ad.final_url || 'no URL'}`) },
    ]),
    { title: 'Assets', step: 4, lines: [
      `Sitelinks: ${d.assets.sitelinks.join(', ') || 'none'}`,
      `Callouts: ${d.assets.callouts.join(', ') || 'none'}`,
      `Snippets: ${d.assets.snippets.join(', ') || 'none'}`,
      `Images: ${d.assets.image_assets.join(', ') || 'none'} · Price: ${d.assets.price_assets.join(', ') || 'none'}`,
      `Call: ${d.assets.call_asset.enabled ? d.assets.call_asset.phone : 'off'} · Promotion: ${d.assets.promotion_asset.enabled ? d.assets.promotion_asset.text : 'off'}`,
    ] },
    { title: 'Landing & tracking', step: 5, lines: [
      LANDING_ROWS.map(r => `${r.title}: ${d.landing[r.key] || 'not rated'}`).join(' · '),
      `Conversion tracking: ${d.tracking_enabled ? 'ON' : 'OFF'} · Enhanced: ${d.enhanced_conversions ? 'ON' : 'OFF'} · Consent mode: ${d.consent_mode ? 'ON' : 'OFF'}`,
      ...d.conversion_actions.map(a => `${a.name}: ${a.enabled ? 'enabled' : 'disabled'}, ${a.primary ? 'Primary' : 'Secondary'}, counting ${a.counting}, ${a.window_days}-day window`),
    ] },
  ];
  return (
    <>
      {p.apiErr && <div className="al-banner error">{p.apiErr}</div>}
      {p.showErrors && p.errors.length > 0 && (
        <div className="al-banner error">
          <strong>Fix these {p.errors.length} item{p.errors.length > 1 ? 's' : ''} before publishing:</strong>
          <ul>{p.errors.map((e, i) => (
            <li key={i}><button className="al-linkbtn" onClick={() => p.setStep(e.step)}>{steps[e.step]}</button> — {e.message}</li>
          ))}</ul>
        </div>
      )}
      {p.warnings.length > 0 && (
        <div className="al-banner warn">
          <strong>Warnings (you can still publish):</strong>
          <ul>{p.warnings.map((w, i) => <li key={i}>{w.message}</li>)}</ul>
        </div>
      )}
      {p.errors.length === 0 && disapproved.length === 0 && (
        <div className="al-banner ok">✓ Ready to publish. The simulation runs 30 days of simulated traffic — same inputs always give the same result.</div>
      )}

      <div className={`al-card al-policy ${disapproved.length ? 'blocked' : ''}`}>
        <h3>Policy check {p.backendPolicyIssues.length ? '(from last simulation run)' : '(simulated)'}</h3>
        {policyIssues.length === 0
          ? <p className="al-ok-text">✓ No policy issues found. Ads look eligible to show.</p>
          : policyIssues.map((issue, i) => (
            <div key={i} className={`al-policyissue ${issue.severity}`}>
              <span className={`al-pill ${issue.severity === 'disapproved' ? 'red' : 'amber'}`}>
                {issue.severity === 'disapproved' ? 'Disapproved' : 'Limited'}</span>
              <div><strong>{issue.message}</strong>
                {issue.fix && <small>Fix: {issue.fix}</small>}
                {issue.field && <small>Field: {issue.field}</small>}</div>
            </div>
          ))}
        {disapproved.length > 0 && (
          p.mode === 'guided' ? (
            <label className="al-check">
              <input type="checkbox" checked={p.policyAck}
                onChange={e => p.setPolicyAck(e.target.checked)} />
              <span>I understand these ads would be disapproved in a real account. Publish anyway for practice (Guided only).
                <small>Fixing the text is the real-world answer — try the “Fix policy issues” recommendation.</small></span>
            </label>
          ) : <p className="al-warn-text">Disapproved ads block publishing in Independent mode. Fix the ad text first.</p>
        )}
      </div>

      {!p.unguided && p.hasWork && <div className="al-card">
        <h3>Optimisation score &amp; recommendations</h3>
        <RecommendationsPanel score={p.optimisation.score}
          recommendations={p.optimisation.recommendations}
          dismissed={p.dismissedRecs} onApply={p.onApplyRec} onDismiss={p.onDismissRec}
          note="Live client-side estimate. After publishing, Reports shows the simulation score." />
      </div>}

      <div className="al-reviewgrid">
        {sections.map(s => (
          <div key={s.title} className="al-reviewcard">
            <div className="al-reviewhead"><strong>{s.title}</strong>
              <button className="al-linkbtn" onClick={() => p.setStep(s.step)}>Edit</button></div>
            {s.lines.map((l, i) => <p key={i}>{l}</p>)}
          </div>
        ))}
      </div>
    </>
  );
}

const KEYWORD_COLUMNS = [
  { key: 'ad_group', label: 'Ad group' }, { key: 'match', label: 'Match type' },
  { key: 'qs', label: 'Quality Score' }, { key: 'impressions', label: 'Impressions' },
  { key: 'clicks', label: 'Clicks' }, { key: 'ctr', label: 'CTR' },
  { key: 'cpc', label: 'Avg. CPC' }, { key: 'cost', label: 'Cost' },
  { key: 'conv', label: 'Conversions' }, { key: 'cpa', label: 'CPA' },
];
const SEARCH_TERM_COLUMNS = [
  { key: 'keyword', label: 'Keyword' }, { key: 'match', label: 'Match type' },
  { key: 'impressions', label: 'Impressions' }, { key: 'clicks', label: 'Clicks' },
  { key: 'ctr', label: 'CTR' }, { key: 'cost', label: 'Cost' },
  { key: 'conv', label: 'Conversions' }, { key: 'reason', label: 'Why flagged' },
];
function Results({ result: r, draft, onCampaigns, onEdit, taskReport, activeTask, onTasks, onNextTask, onExplanation,
  optimisation, dismissedRecs, onApplyRec, onDismissRec, onAddNegative, onAddKeyword, changeLog, unguided }: {
  result: any; draft: Draft; onCampaigns: () => void; onEdit: () => void;
  unguided?: boolean;
  taskReport?: any; activeTask?: TaskDef | null; onTasks?: () => void;
  onNextTask?: () => void; onExplanation?: (correct: boolean) => void;
  optimisation: { score: number; recommendations: Recommendation[] };
  dismissedRecs: string[];
  onApplyRec: (r: Recommendation) => void; onDismissRec: (r: Recommendation) => void;
  onAddNegative: (term: string) => void; onAddKeyword: (term: string) => void;
  changeLog: ChangeEntry[];
}) {
  const kwCols = useColumnPrefs('adlab-cols-keywords-v1',
    ['ad_group', 'match', 'qs', 'impressions', 'clicks', 'ctr', 'cpc', 'cost', 'conv']);
  const stCols = useColumnPrefs('adlab-cols-search-terms-v1',
    ['keyword', 'match', 'impressions', 'clicks', 'ctr', 'cost', 'conv', 'reason']);
  const clicks = Number(r.clicks) || 0;
  const impressions = Number(r.impressions) || 0;
  const cost = Number(r.cost_inr ?? r.spend_30d_inr) || 0;
  const conversions = Number(r.conversions ?? r.orders) || 0;
  const revenue = Number(r.revenue_inr) || 0;
  const ctr = r.ctr_pct != null ? Number(r.ctr_pct) : impressions ? (clicks / impressions) * 100 : 0;
  const avgCpc = r.avg_cpc_inr != null ? Number(r.avg_cpc_inr) : r.cpc_inr != null ? Number(r.cpc_inr) : clicks ? cost / clicks : 0;
  const convRate = r.conv_rate_pct != null ? Number(r.conv_rate_pct) : clicks ? (conversions / clicks) * 100 : 0;
  const cpa = r.cpa_inr != null ? Number(r.cpa_inr) : conversions ? cost / conversions : 0;
  const roas = r.roas != null ? Number(r.roas) : cost ? revenue / cost : 0;
  const rubric: any[] = Array.isArray(r.rubric) ? r.rubric : [];
  const rubricTotal = rubric.reduce((a, x) => a + (Number(x.score) || 0), 0);
  const rubricMax = rubric.reduce((a, x) => a + (Number(x.max) || 0), 0);
  const quality = r.quality_score != null ? Number(r.quality_score) : rubricMax ? Math.round((rubricTotal / rubricMax) * 100) : 0;
  const criticalDetails: any[] = Array.isArray(r.critical_failure_details) ? r.critical_failure_details : [];
  const criticalStrings: string[] = Array.isArray(r.critical_failures) ? r.critical_failures.map(String) : [];
  const hasCritical = criticalDetails.length > 0 || criticalStrings.length > 0;
  const mastered = r.mastery_eligible === true || (quality >= 70 && !hasCritical && r.mastery_eligible !== false);
  const daily: any[] = Array.isArray(r.daily_series) ? r.daily_series : [];
  const feedback: string[] = Array.isArray(r.feedback) ? r.feedback.map(String) : [];
  const pmax = draft.campaign_type === 'pmax' || r.campaign_type === 'pmax';
  const backendOptScore = Number(r.optimisation_score ?? r.optimization_score);
  const optScore = Number.isFinite(backendOptScore) && backendOptScore > 0 ? backendOptScore : optimisation.score;
  const backendRecs = normalizeRecommendations(r.recommendations);
  const recommendations = backendRecs.length ? backendRecs : optimisation.recommendations;
  const learning = learningLabel(r.learning_status);
  const estIs = Math.max(8, Math.min(92, Math.round(30 + quality * 0.45
    + (draft.campaign.daily_budget_inr >= 650 ? 8 : 0))));
  const impressionShare = r.impression_share ?? estIs;
  const lostIsBudget = r.lost_is_budget ?? Math.max(2, Math.round((100 - estIs) * 0.45));
  const lostIsRank = r.lost_is_rank ?? Math.max(2, 100 - estIs - Number(lostIsBudget));
  const isEstimated = r.impression_share == null;
  const auctionInsights = asArray(r.auction_insights).length
    ? asArray(r.auction_insights) : fallbackAuctionInsights(draft);
  const searchTermsRaw = asArray(r.search_terms);
  const searchTerms = pmax ? [] : (searchTermsRaw.length ? searchTermsRaw : fallbackSearchTerms(r, draft));
  const searchTermsEstimated = !pmax && !searchTermsRaw.length;
  const deviceSegments = asArray(r.device_segments).length
    ? asArray(r.device_segments) : fallbackDeviceSegments(r);
  const channels = normalizeChannels(r.channel_breakdown).length
    ? normalizeChannels(r.channel_breakdown) : (pmax ? fallbackChannelBreakdown(r) : []);
  const assetStrengthRaw = r.asset_strength;
  const assetStrength = typeof assetStrengthRaw === 'string' && assetStrengthRaw
    ? { label: assetStrengthRaw, pct: { poor: 25, average: 50, good: 75, excellent: 95 }[assetStrengthRaw.toLowerCase()] ?? 50 }
    : assetStrengthRaw && typeof assetStrengthRaw === 'object'
      ? { label: String(assetStrengthRaw.label || assetStrengthRaw.rating || 'Average'),
          pct: Number(assetStrengthRaw.pct ?? assetStrengthRaw.score ?? assetStrengthRaw.percent) || 50 }
      : pmaxAssetStrength(draft);
  const resultPolicy = normalizePolicy(r.policy_issues);
  const policyIssues = resultPolicy.length ? resultPolicy : policyIssuesClient(draft);

  return (
    <>
      <div className="al-pagehead">
        <div>
          <h2>Reports — {draft.campaign.name || 'Campaign'}</h2>
          <p>{r.label || 'SIMULATED educational data'} · Last 30 days (simulated) · {pmax ? 'Performance Max' : 'Search'} · {biddingLabel(draft)}</p>
          <p>
            <span className={`al-pill ${/learning/i.test(learning) ? 'amber' : 'green'}`}>
              Bid strategy status: {learning}</span>{' '}
            <span className="al-muted">{/learning/i.test(learning)
              ? 'The system is still learning after publish — do not judge day-1 data or make big changes yet.'
              : 'Bidding has enough data to optimise steadily.'}</span>
          </p>
        </div>
        <div className="al-head-actions">
          <button className="al-btn" onClick={onCampaigns}>← Back to campaigns</button>
          <button className="al-btn primary" onClick={onEdit}>Edit campaign</button>
        </div>
      </div>

      {!unguided && <div className={`al-banner ${mastered ? 'ok' : hasCritical ? 'error' : 'warn'}`}>
        <strong>
          {mastered
            ? `🎉 Mastery achieved — quality ${num(quality)}/100 (70+ with no critical failure). Module 06 boss criteria met; the next module unlocks.`
            : hasCritical
              ? `Quality ${num(quality)}/100, but a critical failure blocks mastery. Fix it below, edit the campaign and run again.`
              : `Quality ${num(quality)}/100 — mastery needs 70+ with no critical failure. ${r.weak_skill ? `Weakest skill: ${r.weak_skill}. ` : ''}Use the feedback below, edit, and retry.`}
        </strong>
      </div>}

      <div className="al-kpis ten">
        <Kpi label="Impressions" value={num(impressions)} />
        <Kpi label="Clicks" value={num(clicks)} />
        <Kpi label="CTR" value={`${num(ctr, 2)}%`} />
        <Kpi label="Avg. CPC" value={inr(avgCpc)} />
        <Kpi label="Cost" value={inr(cost)} />
        <Kpi label="Conversions" value={num(conversions)} />
        <Kpi label="Conv. rate" value={`${num(convRate, 2)}%`} />
        <Kpi label="CPA" value={conversions ? inr(cpa) : '—'} />
        <Kpi label="Revenue" value={inr(revenue)} />
        <Kpi label="ROAS" value={cost ? `${num(roas, 2)}×` : '—'} />
        <Kpi label="Impression share" value={pctText(impressionShare)}
          sub={isEstimated ? 'estimated' : 'share of eligible impressions won'} />
        <Kpi label="Lost IS (budget)" value={pctText(lostIsBudget)} sub="lost because budget ran out" />
        <Kpi label="Lost IS (rank)" value={pctText(lostIsRank)} sub="lost to ad rank / Quality Score" />
      </div>

      <div className="al-resultgrid">
        {!unguided && <div className="al-card">
          <h3>Optimisation score &amp; recommendations</h3>
          <RecommendationsPanel score={optScore} recommendations={recommendations}
            dismissed={dismissedRecs} onApply={onApplyRec} onDismiss={onDismissRec}
            note={backendRecs.length
              ? 'Score and recommendations from the simulation. Apply edits your draft — re-run to see the effect.'
              : 'Live estimate from your current draft. Apply edits your draft — re-run to see the effect.'} />
        </div>}
        <div className="al-card al-tablewrap">
          <h3>Auction insights <small className="al-muted">(fictional competitors, simulated)</small></h3>
          <table className="al-table">
            <thead><tr><th>Domain</th><th>Impression share</th><th>Overlap rate</th><th>Position above rate</th><th>Outranking share</th></tr></thead>
            <tbody>
              <tr className="picked"><td><strong>You ({draft.campaign.name || 'this campaign'})</strong></td>
                <td>{pctText(impressionShare)}</td><td>—</td><td>—</td><td>—</td></tr>
              {auctionInsights.filter((a: any) => !/^you$/i.test(String(a.domain || a.competitor || ''))).map((a: any, i: number) => (
                <tr key={i}><td><strong>{a.domain || a.competitor || `competitor-${i + 1}.example`}</strong></td>
                  <td>{pctText(a.impression_share)}</td><td>{pctText(a.overlap_rate)}</td>
                  <td>{pctText(a.position_above_rate)}</td><td>{pctText(a.outranking_share)}</td></tr>
              ))}
            </tbody>
          </table>
          <p className="al-muted">Overlap = how often they showed with you. Position above = how often they ranked higher. Lost IS (budget) means raise budget; lost IS (rank) means improve Quality Score / bids.</p>
        </div>
      </div>

      {policyIssues.length > 0 && (
        <div className="al-card al-policy">
          <h3>Policy issues</h3>
          {policyIssues.map((issue, i) => (
            <div key={i} className={`al-policyissue ${issue.severity}`}>
              <span className={`al-pill ${issue.severity === 'disapproved' ? 'red' : 'amber'}`}>
                {issue.severity === 'disapproved' ? 'Disapproved' : 'Limited'}</span>
              <div><strong>{issue.message}</strong>
                {issue.fix && <small>Fix: {issue.fix}</small>}
                {issue.field && <small>Field: {issue.field}</small>}</div>
            </div>
          ))}
        </div>
      )}

      {pmax && (
        <div className="al-card al-tablewrap">
          <h3>Channel breakdown <small className="al-muted">(Performance Max, simulated)</small></h3>
          <div className="al-strength">
            <div><span>Asset strength</span>
              <strong className={`strength-${String(assetStrength.label).toLowerCase()}`}>
                {assetStrength.label} · {num(assetStrength.pct)}%</strong></div>
            <div className="al-meter"><div className={`strength-${String(assetStrength.label).toLowerCase()}`}
              style={{ width: `${Math.min(100, Number(assetStrength.pct) || 0)}%` }} /></div>
          </div>
          {channels.map((c: any, i: number) => {
            const rawShare = Number(c.share_percent ?? c.share ?? (cost ? (Number(c.cost ?? c.cost_inr) || 0) / cost * 100 : 0));
            const share = rawShare > 0 && rawShare <= 1 ? rawShare * 100 : rawShare;
            return (
              <div key={i} className="al-channelrow">
                <strong>{c.channel || c.name || `Channel ${i + 1}`}</strong>
                <div className="al-meter"><div className="good" style={{ width: `${Math.min(100, share)}%` }} /></div>
                <span>{pctText(share)} · {num(c.clicks)} clicks · {inr(c.cost ?? c.cost_inr)} · {num(c.conversions)} conv.</span>
              </div>
            );
          })}
          <table className="al-table">
            <thead><tr><th>Channel</th><th>Share</th><th>Impr.</th><th>Clicks</th><th>Cost</th><th>Conv.</th></tr></thead>
            <tbody>{channels.map((c: any, i: number) => (
              <tr key={i}><td><strong>{c.channel || c.name || `Channel ${i + 1}`}</strong></td>
                <td>{pctText(c.share_percent ?? c.share)}</td><td>{num(c.impressions)}</td>
                <td>{num(c.clicks)}</td><td>{inr(c.cost ?? c.cost_inr)}</td><td>{num(c.conversions)}</td></tr>
            ))}</tbody>
          </table>
          <p className="al-muted">You do not pick placements in Performance Max — the system shifts budget to channels that convert. Judge it on total CPA/ROAS, not one channel.</p>
        </div>
      )}

      <div className="al-chartgrid">
        <div className="al-card">
          <h3>Clicks & cost by day</h3>
          {daily.length ? <LineChart daily={daily} /> : <p className="al-muted">Daily breakdown was not returned for this run.</p>}
        </div>
        <div className="al-card">
          <h3>Conversions by day</h3>
          {daily.length ? <BarChart daily={daily} /> : <p className="al-muted">Daily breakdown was not returned for this run.</p>}
        </div>
      </div>

      {Array.isArray(r.ad_group_results) && r.ad_group_results.length > 0 && (
        <div className="al-card al-tablewrap">
          <h3>Ad groups</h3>
          <table className="al-table">
            <thead><tr><th>Ad group</th><th>Impr.</th><th>Clicks</th><th>CTR</th><th>Avg. CPC</th><th>Cost</th><th>Conv.</th><th>CPA</th></tr></thead>
            <tbody>{r.ad_group_results.map((g: any, i: number) => (
              <tr key={i}><td><strong>{g.name}</strong></td><td>{num(g.impressions)}</td><td>{num(g.clicks)}</td>
                <td>{g.ctr_pct != null ? `${num(g.ctr_pct, 2)}%` : '—'}</td>
                <td>{g.avg_cpc_inr != null ? inr(g.avg_cpc_inr) : '—'}</td><td>{inr(g.cost_inr)}</td>
                <td>{num(g.conversions)}</td><td>{g.cpa_inr != null ? inr(g.cpa_inr) : '—'}</td></tr>
            ))}</tbody>
          </table>
        </div>
      )}

      {Array.isArray(r.keyword_results) && r.keyword_results.length > 0 && (
        <div className="al-card al-tablewrap">
          <div className="al-tabletools"><h3>Keywords</h3>
            <ColumnChooser columns={KEYWORD_COLUMNS} visible={kwCols.visible} toggle={kwCols.toggle} /></div>
          <table className="al-table">
            <thead><tr><th>Keyword</th>
              {kwCols.show('ad_group') && <th>Ad group</th>}{kwCols.show('match') && <th>Match</th>}
              {kwCols.show('qs') && <th>Quality Score</th>}{kwCols.show('impressions') && <th>Impr.</th>}
              {kwCols.show('clicks') && <th>Clicks</th>}{kwCols.show('ctr') && <th>CTR</th>}
              {kwCols.show('cpc') && <th>Avg. CPC</th>}{kwCols.show('cost') && <th>Cost</th>}
              {kwCols.show('conv') && <th>Conv.</th>}{kwCols.show('cpa') && <th>CPA</th>}</tr></thead>
            <tbody>{r.keyword_results.map((k: any, i: number) => {
              const group = draft.ad_groups.find(g => g.name === k.ad_group) || draft.ad_groups[0];
              const est = estimateQs({ text: String(k.keyword || ''), match_type: k.match_type }, group, draft);
              const qsScore = Number(k.quality_score) || est.score;
              const qsComponents = k.qs_components && typeof k.qs_components === 'object'
                ? k.qs_components : est.components;
              return (
              <tr key={i}><td><strong>{k.keyword}</strong></td>
                {kwCols.show('ad_group') && <td>{k.ad_group}</td>}
                {kwCols.show('match') && <td><span className="al-pill grey">{k.match_type}</span></td>}
                {kwCols.show('qs') && <td><QsBadge score={qsScore} components={qsComponents} /></td>}
                {kwCols.show('impressions') && <td>{num(k.impressions)}</td>}
                {kwCols.show('clicks') && <td>{num(k.clicks)}</td>}
                {kwCols.show('ctr') && <td>{k.ctr_pct != null ? `${num(k.ctr_pct, 2)}%` : '—'}</td>}
                {kwCols.show('cpc') && <td>{k.avg_cpc_inr != null ? inr(k.avg_cpc_inr) : '—'}</td>}
                {kwCols.show('cost') && <td>{inr(k.cost_inr)}</td>}
                {kwCols.show('conv') && <td>{num(k.conversions)}</td>}
                {kwCols.show('cpa') && <td>{Number(k.conversions) ? inr((Number(k.cost_inr) || 0) / Number(k.conversions)) : '—'}</td>}
              </tr>
              );
            })}</tbody>
          </table>
          <p className="al-muted">Click a QS badge for expected CTR / ad relevance / landing page experience (Below average, Average, Above average).</p>
        </div>
      )}

      {!pmax && searchTerms.length > 0 && (
        <div className="al-card al-tablewrap">
          <div className="al-tabletools">
            <h3>Search terms report {searchTermsEstimated && <small className="al-muted">(simulated estimate)</small>}</h3>
            <ColumnChooser columns={SEARCH_TERM_COLUMNS} visible={stCols.visible} toggle={stCols.toggle} />
          </div>
          <p className="al-muted">The actual searches that triggered your ads. Waste rows cost money with no purchases —
            add them as negatives, or promote good terms to exact keywords. Changes edit your draft; re-run to see the effect.</p>
          <table className="al-table">
            <thead><tr><th>Search term</th>
              {stCols.show('keyword') && <th>Keyword</th>}{stCols.show('match') && <th>Match</th>}
              {stCols.show('impressions') && <th>Impr.</th>}{stCols.show('clicks') && <th>Clicks</th>}
              {stCols.show('ctr') && <th>CTR</th>}{stCols.show('cost') && <th>Cost</th>}
              {stCols.show('conv') && <th>Conv.</th>}{stCols.show('reason') && <th>Why flagged</th>}
              <th>Actions</th></tr></thead>
            <tbody>{searchTerms.map((t: any, i: number) => {
              const term = String(t.term || t.search_term || '');
              const termCost = Number(t.cost ?? t.cost_inr) || 0;
              const termConv = Number(t.conversions) || 0;
              const waste = t.waste === true || (termConv === 0 && termCost >= 100);
              const alreadyNegative = draft.negatives.includes(term.toLowerCase());
              const alreadyKeyword = draft.ad_groups.some(g =>
                g.keywords.some(k => k.text.toLowerCase() === term.toLowerCase()));
              return (
              <tr key={i} className={waste ? 'al-row-waste' : ''}>
                <td><strong>{term}</strong>{waste && <span className="al-pill red"> waste</span>}</td>
                {stCols.show('keyword') && <td>{t.keyword || '—'}</td>}
                {stCols.show('match') && <td><span className="al-pill grey">{t.match_type || '—'}</span></td>}
                {stCols.show('impressions') && <td>{num(t.impressions)}</td>}
                {stCols.show('clicks') && <td>{num(t.clicks)}</td>}
                {stCols.show('ctr') && <td>{t.ctr != null ? pctText(t.ctr)
                  : t.ctr_pct != null ? `${num(t.ctr_pct, 2)}%`
                  : Number(t.impressions) ? `${num((Number(t.clicks) || 0) / Number(t.impressions) * 100, 2)}%` : '—'}</td>}
                {stCols.show('cost') && <td>{inr(termCost)}</td>}
                {stCols.show('conv') && <td>{num(termConv)}</td>}
                {stCols.show('reason') && <td className="al-wrapcell">{t.reason || (waste ? 'Spend with no purchases.' : 'Relevant query.')}</td>}
                <td className="al-rowactions">
                  <button className="al-btn small danger" disabled={alreadyNegative}
                    onClick={() => onAddNegative(term)}>
                    {alreadyNegative ? 'Negative ✓' : 'Add as negative'}</button>
                  <button className="al-btn small" disabled={alreadyKeyword}
                    onClick={() => onAddKeyword(term)}>
                    {alreadyKeyword ? 'Keyword ✓' : 'Add as keyword'}</button>
                </td>
              </tr>
              );
            })}</tbody>
          </table>
        </div>
      )}

      <div className="al-card al-tablewrap">
        <h3>Device segment</h3>
        <table className="al-table">
          <thead><tr><th>Device</th><th>Impr.</th><th>Clicks</th><th>CTR</th><th>Cost</th><th>Conv.</th><th>Your adjustment</th></tr></thead>
          <tbody>{deviceSegments.map((s: any, i: number) => {
            const name = String(s.device || `Device ${i + 1}`);
            const adj = /mobile/i.test(name) ? draft.devices.mobile_adjust_percent
              : /tablet/i.test(name) ? draft.devices.tablet_adjust_percent
              : draft.devices.desktop_adjust_percent;
            return (
            <tr key={i}><td><strong>{name}</strong></td><td>{num(s.impressions)}</td>
              <td>{num(s.clicks)}</td>
              <td>{s.ctr != null ? pctText(s.ctr) : s.ctr_pct != null ? `${num(s.ctr_pct, 2)}%`
                : Number(s.impressions) ? `${num((Number(s.clicks) || 0) / Number(s.impressions) * 100, 2)}%` : '—'}</td>
              <td>{inr(s.cost ?? s.cost_inr)}</td><td>{num(s.conversions)}</td>
              <td>{adj ? `${adj > 0 ? '+' : ''}${adj}%` : '—'}</td></tr>
            );
          })}</tbody>
        </table>
        <p className="al-muted">Compare device CPA before adjusting bids — most kurti shopping happens on mobile, but check your own numbers.</p>
      </div>

      {!unguided && <div className="al-resultgrid">
        <div className="al-card">
          <h3>Rubric breakdown {rubricMax ? `— ${num(rubricTotal)}/${num(rubricMax)}` : `— quality ${num(quality)}/100`}</h3>
          {rubric.length ? rubric.map((x: any, i: number) => {
            const pct = x.max ? Math.min(100, (Number(x.score) / Number(x.max)) * 100) : 0;
            return (
              <div key={x.key || i} className="al-rubricrow">
                <div className="al-rubrichead"><span>{x.label || x.key}</span><strong>{num(x.score)}/{num(x.max)}</strong></div>
                <div className="al-meter"><div className={pct >= 70 ? 'good' : pct >= 40 ? 'average' : 'poor'} style={{ width: `${pct}%` }} /></div>
                {x.feedback && <small>{x.feedback}</small>}
              </div>
            );
          }) : <p className="al-muted">No rubric breakdown returned — overall quality score is {num(quality)}/100.</p>}
          {r.weak_skill && <p className="al-weak">Weakest skill to practise: <strong>{r.weak_skill}</strong></p>}
        </div>

        <div className="al-card">
          <h3>Critical failures</h3>
          {!hasCritical && <p className="al-ok-text">✓ None. No critical failure in this run.</p>}
          {criticalDetails.map((c: any, i: number) => (
            <div key={i} className="al-critical"><strong>{c.code || 'Critical'}</strong>
              <p>{c.message || String(c)}</p>{c.field && <small>Field: {c.field}</small>}</div>
          ))}
          {criticalDetails.length === 0 && criticalStrings.map((c, i) => (
            <div key={i} className="al-critical"><p>{c}</p></div>
          ))}
          <h3>Feedback</h3>
          {feedback.length
            ? <ul className="al-feedback">{feedback.map((f, i) => <li key={i}>{f}</li>)}</ul>
            : <p className="al-muted">No written feedback returned for this run.</p>}
        </div>
      </div>}

      {taskReport && activeTask && (
        <div className="al-card al-taskreport">
          <div className="al-pagehead">
            <div><h3>Task {activeTask.id}: {activeTask.title}</h3>
              <p>{taskReport.message}</p></div>
            <span className={`al-pill ${taskReport.passed ? 'green' : 'amber'}`}>
              {taskReport.passed ? `Passed · +${taskReport.xp} XP` : `Score ${taskReport.score}/100 · retry`}</span>
          </div>
          <div className="al-tablewrap"><table className="al-table">
            <thead><tr><th>Success criterion</th><th>Target</th><th>You achieved</th><th>Status</th></tr></thead>
            <tbody>{(taskReport.criteria || []).map((c: any) => (
              <tr key={c.key}><td><strong>{c.label}</strong>{!c.passed && <small>{c.feedback}</small>}</td>
                <td>{c.target_text}</td><td>{formatAchieved(c)}</td>
                <td><span className={`al-pill ${c.passed ? 'green' : 'red'}`}>{c.passed ? '✓ Met' : '✗ Not yet'}</span></td></tr>
            ))}</tbody>
          </table></div>
          <div className="al-head-actions">
            {taskReport.passed && taskReport.next_task_id
              ? <button className="al-btn primary" onClick={onNextTask}>Start task {taskReport.next_task_id} →</button>
              : <button className="al-btn primary" onClick={onEdit}>Edit campaign & retry</button>}
            <button className="al-btn" onClick={onTasks}>All tasks</button>
          </div>
        </div>
      )}
      <ChangeHistoryPanel entries={changeLog} />
      {!unguided && <ExplanationQuestion weakSkill={String(r.weak_skill || '')} quality={quality} onAnswer={onExplanation} />}
    </>
  );
}

function LineChart({ daily }: { daily: any[] }) {
  const W = 520, H = 200, PAD = 28;
  const clicks = daily.map(d => Number(d.clicks) || 0);
  const cost = daily.map(d => Number(d.cost_inr) || 0);
  const maxC = Math.max(...clicks, 1); const maxCost = Math.max(...cost, 1);
  const pts = (vals: number[], max: number) => vals.map((v, i) =>
    `${PAD + (i / Math.max(1, vals.length - 1)) * (W - PAD * 2)},${H - PAD - (v / max) * (H - PAD * 2)}`).join(' ');
  return (
    <>
      <svg className="al-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Daily clicks and cost line chart">
        {[0, 0.5, 1].map(f => (
          <line key={f} x1={PAD} x2={W - PAD} y1={H - PAD - f * (H - PAD * 2)} y2={H - PAD - f * (H - PAD * 2)} className="al-gridline" />
        ))}
        <polyline points={pts(cost, maxCost)} className="al-line cost" />
        <polyline points={pts(clicks, maxC)} className="al-line clicks" />
        <text x={PAD} y={H - 8}>Day {daily[0]?.day ?? 1}</text>
        <text x={W - PAD} y={H - 8} textAnchor="end">Day {daily[daily.length - 1]?.day ?? daily.length}</text>
        <text x={PAD} y={16}>max {num(maxC)} clicks · {inr(maxCost)}/day</text>
      </svg>
      <p className="al-legend"><span className="dot clicks" /> Clicks <span className="dot cost" /> Cost</p>
    </>
  );
}

function BarChart({ daily }: { daily: any[] }) {
  const W = 520, H = 200, PAD = 28;
  const vals = daily.map(d => Number(d.conversions) || 0);
  const max = Math.max(...vals, 1);
  const bw = (W - PAD * 2) / Math.max(1, vals.length);
  return (
    <>
      <svg className="al-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Daily conversions bar chart">
        {[0, 0.5, 1].map(f => (
          <line key={f} x1={PAD} x2={W - PAD} y1={H - PAD - f * (H - PAD * 2)} y2={H - PAD - f * (H - PAD * 2)} className="al-gridline" />
        ))}
        {vals.map((v, i) => {
          const h = (v / max) * (H - PAD * 2);
          return <rect key={i} x={PAD + i * bw + 1} y={H - PAD - h} width={Math.max(2, bw - 2)} height={h} className="al-bar" />;
        })}
        <text x={PAD} y={H - 8}>Day {daily[0]?.day ?? 1}</text>
        <text x={W - PAD} y={H - 8} textAnchor="end">Day {daily[daily.length - 1]?.day ?? daily.length}</text>
        <text x={PAD} y={16}>max {num(max)} conversions/day</text>
      </svg>
      <p className="al-legend"><span className="dot conv" /> Conversions (purchases)</p>
    </>
  );
}

function ExplanationQuestion({ weakSkill, quality, onAnswer }: {
  weakSkill: string; quality: number; onAnswer?: (correct: boolean) => void;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const q = (() => {
    const w = weakSkill.toLowerCase();
    if (w.includes('keyword') || w.includes('match') || w.includes('negative'))
      return { text: 'Your keywords brought clicks that did not buy. What is the best first fix?',
        options: ['Raise the daily budget so more people see the ad',
          'Add negative keywords and tighten match types to block irrelevant searches',
          'Remove all headlines and write new ones'],
        answer: 1, why: 'Irrelevant clicks come from loose targeting. Negatives + tighter match types stop wasted spend before you touch budget or copy.' };
    if (w.includes('landing') || w.includes('conversion') || w.includes('tracking'))
      return { text: 'Clicks are healthy but purchases are low. What should you check first?',
        options: ['The landing page: headline match, clear CTA, trust, mobile and speed — and that purchase tracking is ON',
          'The campaign name',
          'Add more broad keywords immediately'],
        answer: 0, why: 'Good clicks die on a weak landing page, and without tracking you cannot even measure purchases.' };
    if (w.includes('budget') || w.includes('bidding') || w.includes('cpa'))
      return { text: 'Your CPA is higher than the order value can support. What is the best first move?',
        options: ['Double the daily budget',
          'Check bidding and budget against the ₹20,000 cap, and cut waste (negatives, tight locations) before spending more',
          'Switch the objective to Traffic'],
        answer: 1, why: 'Spending more on a leaking campaign loses more money. Fix waste and bidding first, then scale.' };
    if (w.includes('ad') || w.includes('headline') || w.includes('asset') || w.includes('copy'))
      return { text: 'Impressions are high but CTR is low. What usually lifts CTR fastest?',
        options: ['More unique headlines with the keyword + a benefit, plus sitelinks/callouts',
          'A bigger radius around the city',
          'Removing negative keywords'],
        answer: 0, why: 'Relevant, benefit-led headlines and assets make the ad bigger and more clickable.' };
    return { text: quality >= 70
        ? 'This run reached mastery. Which habit most protects a good campaign?'
        : 'Before running again, what is the best order of fixes?',
      options: ['Change everything at once so the next result is completely different',
        'Fix critical failures first, then the weakest rubric skill, then re-run and compare',
        'Only increase the budget and hope quality rises'],
      answer: 1, why: 'Critical failures block mastery, and fixing one weak skill at a time shows you what actually worked.' };
  })();
  return (
    <div className="al-card al-explain">
      <h3>Explain your result</h3>
      <p><strong>{q.text}</strong></p>
      {q.options.map((o, i) => (
        <label key={i} className={`al-radio ${checked && i === q.answer ? 'correct' : checked && picked === i ? 'wrong' : ''}`}>
          <input type="radio" name="explain" checked={picked === i}
            onChange={() => { setPicked(i); setChecked(false); }} />
          <span>{o}</span>
        </label>
      ))}
      <button className="al-btn primary" disabled={picked === null}
        onClick={() => { setChecked(true); onAnswer?.(picked === q.answer); }}>Check answer</button>
      {checked && (
        <p className={picked === q.answer ? 'al-ok-text' : 'al-warn-text'}>
          {picked === q.answer ? '✓ Correct. ' : 'Not quite. '}{q.why}
        </p>
      )}
    </div>
  );
}


function formatAchieved(c: any): string {
  const v = c.achieved;
  if (v === null || v === undefined) return '—';
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (c.format === 'inr') return inr(v);
  if (c.format === 'pct') return `${num(v, 1)}%`;
  if (c.format === 'x') return `${num(v, 2)}×`;
  return typeof v === 'number' ? num(v, Number.isInteger(v) ? 0 : 2) : String(v);
}

/** Live checklist metrics from the draft (+ last result when available).
    Mirrors backend grading; backend remains the source of truth on publish. */
function liveMetrics(d: Draft, result: any, mode: Mode, explanationCorrect: boolean) {
  const keywords = d.ad_groups.flatMap(g => g.keywords);
  const matchTypes = keywords.map(k => k.match_type);
  const headlines = d.ad_groups.map(g => g.ad.headlines.filter(h => h.trim()));
  const kwWords = new Set(keywords.flatMap(k => k.text.toLowerCase().split(/\s+/)).filter(w => w.length > 3));
  const r = result || {};
  const pmax = d.campaign_type === 'pmax';
  return {
    objective: d.objective, mode, campaign_type: d.campaign_type,
    bidding: d.campaign.bidding, bidding_strategy: d.campaign.bidding,
    budget_30d_inr: d.campaign.daily_budget_inr * 30,
    daily_budget_inr: d.campaign.daily_budget_inr,
    tracking_enabled: d.tracking_enabled,
    enhanced_conversions: d.enhanced_conversions, consent_mode: d.consent_mode,
    purchase_primary: Boolean(d.conversion_actions.find(a => a.id === 'purchase')?.primary
      && d.conversion_actions.find(a => a.id === 'purchase')?.enabled),
    audience_count: d.audiences.length,
    optimisation_score: computeOptimisation(d).score,
    keyword_count: keywords.length,
    match_type_count: new Set(matchTypes).size,
    broad_share_pct: matchTypes.length ? Math.round(1000 * matchTypes.filter(m => m === 'broad').length / matchTypes.length) / 10 : 0,
    min_headlines_per_group: pmax
      ? d.pmax.asset_group.headlines.filter(h => h.trim()).length
      : headlines.length ? Math.min(...headlines.map(h => h.length)) : 0,
    min_descriptions_per_group: pmax
      ? d.pmax.asset_group.descriptions.filter(x => x.trim()).length
      : d.ad_groups.length
        ? Math.min(...d.ad_groups.map(g => g.ad.descriptions.filter(x => x.trim()).length)) : 0,
    min_ad_strength_score: pmax ? pmaxAssetStrength(d).pct
      : d.ad_groups.length ? Math.min(...d.ad_groups.map(g => adStrength(g).pct)) : 0,
    keyword_in_headlines: headlines.flat().some(h => [...kwWords].some(w => h.toLowerCase().includes(w))),
    negative_count: d.negatives.length,
    targets_coimbatore: d.campaign.locations.some(l => l.toLowerCase().includes('coimbatore')),
    radius_km: d.campaign.radius_km,
    sitelink_count: d.assets.sitelinks.length,
    callout_count: d.assets.callouts.length,
    snippet_count: d.assets.snippets.length,
    ad_group_count: d.ad_groups.length,
    explanation_correct: explanationCorrect,
    conversions: r.conversions, avg_cpc_inr: r.avg_cpc_inr, ctr_pct: r.ctr_pct,
    cpa_inr: r.cpa_inr, quality_score: r.quality_score, roas: r.roas,
    critical_count: Array.isArray(r.critical_failures) ? r.critical_failures.length : undefined,
    spend_pct_of_cap: r.cost_inr != null ? Math.round(1000 * Number(r.cost_inr) / BUDGET_CAP_30D) / 10 : undefined,
    ctr_lift_pct: undefined as number | undefined,
  } as Record<string, any>;
}
function criterionMet(c: TaskCriterion, metrics: Record<string, any>): boolean | null {
  const v = metrics[c.metric];
  if (v === undefined || v === null) return null; // needs a simulation run
  if (c.op === 'eq') return v === c.target;
  if (c.op === 'true') return v === true;
  if (c.op === 'gte') return Number(v) >= Number(c.target);
  if (c.op === 'lte') return Number(v) <= Number(c.target);
  if (c.op === 'between') return Number(v) >= Number(c.target[0]) && Number(v) <= Number(c.target[1]);
  return false;
}
function targetText(c: TaskCriterion): string {
  if (c.op === 'true') return 'Yes';
  if (c.op === 'eq') return String(c.target);
  if (c.op === 'between') return `${c.target[0]}–${c.target[1]}${c.format === 'pct' ? '%' : ''}`;
  const prefix = c.op === 'gte' ? '≥ ' : c.op === 'lte' ? '≤ ' : '';
  if (c.format === 'inr') return `${prefix}${inr(c.target)}`;
  if (c.format === 'pct') return `${prefix}${c.target}%`;
  if (c.format === 'x') return `${prefix}${c.target}×`;
  return `${prefix}${c.target}`;
}

function TasksInbox({ tasks, progress, statusOf, xpEarned, totalXp, err, activeTaskId, onStart }: {
  tasks: TaskDef[]; progress: Record<number, TaskProgress>; statusOf: (t: TaskDef) => string;
  xpEarned: number; totalXp: number; err: string; activeTaskId: number | null;
  onStart: (t: TaskDef) => void;
}) {
  const passed = tasks.filter(t => progress[t.id]?.passed).length;
  return (
    <>
      <div className="al-pagehead">
        <div><h2>Tasks — client assignments</h2>
          <p>10 sequential missions in the AdLab console · fictional clothing brand · simulated data</p></div>
        <span className="al-pill blue">{passed}/10 passed · {xpEarned}/{totalXp} XP</span>
      </div>
      <div className="al-meter al-xpbar"><div className="good" style={{ width: `${totalXp ? (xpEarned / totalXp) * 100 : 0}%` }} /></div>
      {err && <div className="al-banner error">{err}</div>}
      {!tasks.length && !err && <div className="al-card"><p>Loading tasks…</p></div>}
      <div className="al-tasklist">
        {tasks.map(t => {
          const status = statusOf(t);
          const locked = status === 'Locked';
          return (
            <div key={t.id} className={`al-card al-taskcard ${locked ? 'locked' : ''} ${status === 'Passed' ? 'passed' : ''}`}>
              <div className="al-tasknum">{status === 'Passed' ? '✓' : locked ? '🔒' : t.id}</div>
              <div className="al-taskbody">
                <div className="al-taskhead">
                  <strong>Task {t.id}: {t.title}</strong>
                  <span className={`al-pill ${status === 'Passed' ? 'green' : locked ? 'grey' : status === 'In progress' ? 'amber' : 'blue'}`}>{status}</span>
                  <span className="al-pill grey">+{t.xp} XP</span>
                  <span className="al-pill grey">{t.mode === 'independent' ? 'Independent' : 'Guided'}</span>
                  {progress[t.id]?.best_score ? <span className="al-pill grey">Best {progress[t.id].best_score}/100</span> : null}
                </div>
                <small>{t.client}</small>
                <p>{t.brief}</p>
                <p className="al-muted"><strong>Goal:</strong> {t.objective}</p>
              </div>
              <button className="al-btn primary" disabled={locked} onClick={() => onStart(t)}>
                {status === 'Passed' ? 'Replay' : activeTaskId === t.id || status === 'In progress' ? 'Continue' : 'Start task'}
              </button>
            </div>
          );
        })}
      </div>
    </>
  );
}

function TaskPanel({ task, draft, result, mode, explanationCorrect, onStep, onToast, onExit }: {
  task: TaskDef; draft: Draft; result: any; mode: Mode; explanationCorrect: boolean;
  onStep: (n: number) => void; onToast: (s: string) => void; onExit: () => void;
}) {
  const metrics = liveMetrics(draft, result, mode, explanationCorrect);
  const states = task.criteria.map(c => criterionMet(c, metrics));
  const metCount = states.filter(x => x === true).length;
  const prevMet = useRef<Set<string>>(new Set());
  useEffect(() => {
    task.criteria.forEach((c, i) => {
      if (states[i] === true && !prevMet.current.has(c.key)) {
        prevMet.current.add(c.key);
        onToast(`✓ Criterion met: ${c.label}`);
      }
      if (states[i] !== true) prevMet.current.delete(c.key);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(states), task.id]);
  return (
    <div className="al-card al-taskpanel">
      <div className="al-pagehead">
        <div><h3>🎯 Task {task.id}: {task.title} <span className="al-pill blue">+{task.xp} XP</span></h3>
          <p><strong>Client brief — {task.client}:</strong> {task.brief}</p>
          <p className="al-muted"><strong>Goal:</strong> {task.objective} · Checklist ticks live as you edit; publish to grade.</p></div>
        <button className="al-btn small" onClick={onExit}>Exit task</button>
      </div>
      <div className="al-meter"><div className="good" style={{ width: `${(metCount / task.criteria.length) * 100}%` }} /></div>
      <ul className="al-checklist">
        {task.criteria.map((c, i) => (
          <li key={c.key} className={states[i] === true ? 'met' : states[i] === null ? 'pending' : 'unmet'}>
            <span>{states[i] === true ? '✓' : states[i] === null ? '◐' : '○'}</span>
            <div><strong>{c.label}</strong> <small>Target {targetText(c)}
              {states[i] === null ? ' · publish to measure' : ` · now ${formatAchieved({ achieved: metrics[c.metric], format: c.format })}`}</small>
              {states[i] !== true && <small className="al-hintline">{c.hint}</small>}</div>
            <button className="al-linkbtn" onClick={() => onStep(c.step)}>Go to {stepsFor(draft)[c.step]} →</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
