import { useEffect, useMemo, useRef, useState } from 'react';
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
interface Scenario {
  label?: string; business?: string; budget_inr_30d?: number;
  conversion?: string; aov_inr?: number; keyword_bank?: BankKeyword[];
  asset_options?: { sitelinks?: unknown[]; callouts?: unknown[]; snippets?: unknown[] };
  locations?: unknown[];
}
interface SelKeyword extends BankKeyword { match_type: MatchType }
interface AdGroup {
  id: string; name: string; keywords: SelKeyword[];
  ad: { final_url: string; path1: string; path2: string; headlines: string[]; descriptions: string[] };
}
interface Draft {
  objective: string;
  campaign: { name: string; network: string; locations: string[]; radius_km: number;
    language: string; daily_budget_inr: number; bidding: string; target_cpa_inr: number };
  ad_groups: AdGroup[]; negatives: string[];
  assets: { sitelinks: string[]; callouts: string[]; snippets: string[] };
  landing: { headline_match: string; cta: string; trust: string; mobile: string; speed: string };
  tracking_enabled: boolean;
}
interface CampaignRow {
  id: string; name: string; status: string; budget: number; clicks: number;
  conversions: number; cost: number; mode?: Mode; quality?: number;
  sample?: boolean; draft?: Draft; result?: any;
}
interface VErr { step: number; field: string; message: string }
interface TaskCriterion { key: string; label: string; metric: string; op: string;
  target: any; step: number; hint: string; format: string }
interface TaskDef { id: number; slug: string; title: string; client: string;
  brief: string; objective: string; xp: number; mode: Mode; criteria: TaskCriterion[] }
interface TaskProgress { task_id: number; attempts: number; best_score: number; passed: boolean; xp: number }

const BUDGET_CAP_30D = 20000;
const STEPS = ['Objective', 'Settings', 'Ad groups & keywords', 'Ads', 'Assets', 'Landing & tracking', 'Review'];

const FALLBACK_SCENARIO: Scenario = {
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
function guidedDraft(): Draft {
  const h = (arr: string[]) => [...arr, ...Array(15 - arr.length).fill('')];
  const d = (arr: string[]) => [...arr, ...Array(4 - arr.length).fill('')];
  return {
    objective: 'sales',
    campaign: { name: 'Kurtis — Search — Sales', network: 'search', locations: ['Coimbatore'], radius_km: 25,
      language: 'English', daily_budget_inr: 650, bidding: 'maximize_conversions', target_cpa_inr: 450 },
    ad_groups: [
      { id: uid(), name: 'Cotton Kurtis',
        keywords: [
          { text: 'buy kurtis online', match_type: 'exact', monthly_searches: 18100, competition: 'High', cpc_low_inr: 14, cpc_high_inr: 32 },
          { text: 'cotton kurtis online', match_type: 'phrase', monthly_searches: 12100, competition: 'Medium', cpc_low_inr: 9, cpc_high_inr: 21 },
          { text: 'daily wear cotton kurtis', match_type: 'phrase', monthly_searches: 4800, competition: 'Low', cpc_low_inr: 5, cpc_high_inr: 13 },
        ],
        ad: { final_url: 'https://example-clothing-store.in/kurtis/cotton', path1: 'kurtis', path2: 'cotton',
          headlines: h(['Cotton Kurtis Online', 'Buy Kurtis Online', 'Free Shipping in India', 'Easy 7-Day Returns', 'New Cotton Collection', 'COD Available', 'Sizes S to 3XL', 'Premium Cotton Fabric']),
          descriptions: d(['Shop breathable cotton kurtis for daily and office wear. Free shipping across India.',
            'Easy 7-day returns and COD available. New styles added every week — order today.']) } },
      { id: uid(), name: 'Festive Kurtis',
        keywords: [
          { text: 'festive kurtis', match_type: 'exact', monthly_searches: 6600, competition: 'Medium', cpc_low_inr: 10, cpc_high_inr: 24 },
          { text: 'embroidered kurtis', match_type: 'phrase', monthly_searches: 2900, competition: 'Low', cpc_low_inr: 6, cpc_high_inr: 14 },
          { text: 'anarkali kurtis online', match_type: 'broad', monthly_searches: 9900, competition: 'Medium', cpc_low_inr: 10, cpc_high_inr: 23 },
        ],
        ad: { final_url: 'https://example-clothing-store.in/kurtis/festive', path1: 'kurtis', path2: 'festive',
          headlines: h(['Festive Kurtis Online', 'Embroidered Kurtis', 'Festive Collection 2026', 'Free Shipping in India', 'Easy 7-Day Returns', 'COD Available', 'Shop Anarkali Kurtis', 'Limited Festive Styles']),
          descriptions: d(['Celebrate in embroidered festive kurtis and anarkali styles. Free shipping in India.',
            'COD available with easy 7-day returns. Shop the festive collection before sizes sell out.']) } },
    ],
    negatives: ['free', 'jobs', 'wholesale', 'diy', 'stitching'],
    assets: { sitelinks: ['New Arrivals', 'Festive Collection', 'Cotton Kurtis', 'Sale — Up to 40% Off'],
      callouts: ['Free Shipping in India', 'Easy 7-Day Returns', 'COD Available'],
      snippets: ['Styles: Anarkali, Straight, A-Line'] },
    landing: { headline_match: '', cta: '', trust: '', mobile: '', speed: '' },
    tracking_enabled: true,
  };
}
function independentDraft(): Draft {
  return {
    objective: '',
    campaign: { name: '', network: 'search', locations: [], radius_km: 25, language: 'English',
      daily_budget_inr: 500, bidding: 'maximize_clicks', target_cpa_inr: 450 },
    ad_groups: [{ id: uid(), name: '', keywords: [], ad: emptyAd() }],
    negatives: [], assets: { sitelinks: [], callouts: [], snippets: [] },
    landing: { headline_match: '', cta: '', trust: '', mobile: '', speed: '' },
    tracking_enabled: false,
  };
}
function brokenDraft(): Draft {
  const d = guidedDraft();
  d.campaign = { name: 'Inherited Campaign — Fix Me', network: 'search', locations: ['All India'],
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
  d.assets = { sitelinks: [], callouts: [], snippets: [] };
  d.landing = { headline_match: 'poor', cta: 'poor', trust: 'poor', mobile: 'average', speed: 'poor' };
  d.tracking_enabled = false;
  return d;
}
function loadDraft(mode: Mode): Draft {
  try {
    const raw = localStorage.getItem(`adlab-draft-${mode}-v1`);
    if (raw) {
      const d = JSON.parse(raw) as Draft;
      if (d && d.campaign && Array.isArray(d.ad_groups) && d.ad_groups.length) {
        d.ad_groups.forEach(g => {
          g.ad.headlines = [...(g.ad.headlines || []), ...Array(15).fill('')].slice(0, 15);
          g.ad.descriptions = [...(g.ad.descriptions || []), ...Array(4).fill('')].slice(0, 4);
        });
        return d;
      }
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
  const matchTypes = new Set<string>();
  d.ad_groups.forEach((g, gi) => {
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
  if (ind && matchTypes.size < 2)
    errors.push({ step: 2, field: 'keywords.match_type', message: 'Use at least 2 different match types (Exact / Phrase / Broad) across the campaign.' });
  const minNeg = ind ? 3 : 1;
  if (d.negatives.length < minNeg)
    errors.push({ step: 2, field: 'negatives', message: `Add at least ${minNeg} negative keyword${minNeg > 1 ? 's' : ''} (${d.negatives.length} now).` });
  const assetRules: [keyof Draft['assets'], number][] = ind
    ? [['sitelinks', 2], ['callouts', 2], ['snippets', 1]]
    : [['sitelinks', 1], ['callouts', 1], ['snippets', 1]];
  assetRules.forEach(([key, min]) => {
    if (d.assets[key].length < min)
      errors.push({ step: 4, field: `assets.${key}`, message: `Select at least ${min} ${key.slice(0, -1)}${min > 1 ? 's' : ''} (${d.assets[key].length} now).` });
  });
  (Object.keys(d.landing) as (keyof Draft['landing'])[]).forEach(key => {
    if (!d.landing[key])
      errors.push({ step: 5, field: `landing.${key}`, message: `Rate the landing page: ${key.replace('_', ' ')} (Good / Average / Poor).` });
  });
  if (!d.tracking_enabled)
    warnings.push({ step: 5, field: 'tracking_enabled', message: 'Conversion tracking is OFF — purchases will not be measured. This can be a critical failure.' });
  return { errors, warnings };
}

const HINTS: Record<number, string> = {
  0: 'Hint: the scenario conversion is a Purchase, so Sales is the objective that matches the money goal.',
  1: 'Hint: ₹650/day × 30 days = ₹19,500, just under the ₹20,000 cap. A tight location (Coimbatore + radius) spends less on far-away clicks.',
  2: 'Hint: group keywords by theme (one ad group = one theme). Mix Exact for control with Phrase for reach, and add negatives like “free” and “jobs”.',
  3: 'Hint: write 8+ different headlines, put the keyword in at least one, and add a benefit (free shipping, returns) plus a call to action.',
  4: 'Hint: assets make the ad bigger on the results page. Sitelinks + callouts usually lift click-through rate.',
  5: 'Hint: judge the landing page honestly — headline match, clear CTA, trust signals, mobile layout and speed all affect conversions.',
  6: 'Hint: check every section, fix red errors, then Publish. Same inputs always give the same simulated result.',
};

function buildInputs(draft: Draft, mode: Mode, scenario: Scenario) {
  return {
    mode, objective: draft.objective, conversion: scenario.conversion || 'purchase',
    campaign: { name: draft.campaign.name.trim(), network: draft.campaign.network,
      locations: draft.campaign.locations, radius_km: draft.campaign.radius_km,
      language: draft.campaign.language, daily_budget_inr: draft.campaign.daily_budget_inr,
      bidding: draft.campaign.bidding,
      target_cpa_inr: draft.campaign.bidding === 'target_cpa' ? draft.campaign.target_cpa_inr : null },
    ad_groups: draft.ad_groups.map(g => ({
      name: g.name.trim(),
      keywords: g.keywords.map(k => ({ text: k.text, match_type: k.match_type,
        monthly_searches: k.monthly_searches ?? null, competition: k.competition ?? null,
        cpc_low_inr: k.cpc_low_inr ?? null, cpc_high_inr: k.cpc_high_inr ?? null })),
      ad: { final_url: g.ad.final_url.trim(), path1: g.ad.path1.trim(), path2: g.ad.path2.trim(),
        headlines: g.ad.headlines.map(x => x.trim()).filter(Boolean),
        descriptions: g.ad.descriptions.map(x => x.trim()).filter(Boolean) },
    })),
    negatives: draft.negatives, assets: draft.assets,
    landing: draft.landing, tracking_enabled: draft.tracking_enabled,
  };
}

export default function AdLab() {
  const [mode, setMode] = useState<Mode>(() => (localStorage.getItem('adlab-mode') === 'independent' ? 'independent' : 'guided'));
  const [draft, setDraft] = useState<Draft>(() => loadDraft(localStorage.getItem('adlab-mode') === 'independent' ? 'independent' : 'guided'));
  const [view, setView] = useState<View>('campaigns');
  const [step, setStep] = useState(0);
  const [scenario, setScenario] = useState<Scenario>(FALLBACK_SCENARIO);
  const [scenarioLive, setScenarioLive] = useState<boolean | null>(null);
  const [result, setResult] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [apiErr, setApiErr] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const [activeGroup, setActiveGroup] = useState(0);
  const [tasks, setTasks] = useState<TaskDef[]>([]);
  const [tasksErr, setTasksErr] = useState('');
  const [progress, setProgress] = useState<Record<number, TaskProgress>>(() => {
    try { return JSON.parse(localStorage.getItem('adlab-task-progress-v1') || '{}'); } catch { return {}; }
  });
  const [activeTaskId, setActiveTaskId] = useState<number | null>(() => {
    const v = Number(localStorage.getItem('adlab-active-task')); return v >= 1 && v <= 10 ? v : null;
  });
  const [taskReport, setTaskReport] = useState<any>(null);
  const [toast, setToast] = useState('');
  const [explanationCorrect, setExplanationCorrect] = useState(false);
  const [rows, setRows] = useState<CampaignRow[]>(() => {
    try { const r = JSON.parse(localStorage.getItem('adlab-campaigns-v1') || '[]'); if (Array.isArray(r)) return r; } catch { /* ignore */ }
    return [];
  });

  useEffect(() => {
    api<Scenario>('/simulators/google-ads/scenario/')
      .then(s => { setScenario({ ...FALLBACK_SCENARIO, ...s }); setScenarioLive(true); })
      .catch(() => setScenarioLive(false));
  }, []);
  useEffect(() => { localStorage.setItem(`adlab-draft-${mode}-v1`, JSON.stringify(draft)); }, [draft, mode]);
  useEffect(() => { localStorage.setItem('adlab-campaigns-v1', JSON.stringify(rows)); }, [rows]);
  useEffect(() => { localStorage.setItem('adlab-task-progress-v1', JSON.stringify(progress)); }, [progress]);
  useEffect(() => {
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
    const m: Mode = t.mode === 'independent' ? 'independent' : 'guided';
    localStorage.setItem('adlab-mode', m); setMode(m);
    setDraft(t.id === 8 ? brokenDraft() : m === 'independent' ? independentDraft() : guidedDraft());
    setActiveTaskId(t.id); localStorage.setItem('adlab-active-task', String(t.id));
    setTaskReport(null); setResult(null); setExplanationCorrect(false);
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

  const bank: BankKeyword[] = (scenario.keyword_bank?.length ? scenario.keyword_bank : FALLBACK_SCENARIO.keyword_bank) || [];
  const assetOptions = {
    sitelinks: (scenario.asset_options?.sitelinks?.length ? scenario.asset_options.sitelinks : FALLBACK_SCENARIO.asset_options!.sitelinks!).map(asText).filter(Boolean),
    callouts: (scenario.asset_options?.callouts?.length ? scenario.asset_options.callouts : FALLBACK_SCENARIO.asset_options!.callouts!).map(asText).filter(Boolean),
    snippets: (scenario.asset_options?.snippets?.length ? scenario.asset_options.snippets : FALLBACK_SCENARIO.asset_options!.snippets!).map(asText).filter(Boolean),
  };
  const locationOptions = (scenario.locations?.length ? scenario.locations : FALLBACK_SCENARIO.locations!).map(asText).filter(Boolean);
  const cap = scenario.budget_inr_30d || BUDGET_CAP_30D;
  const { errors, warnings } = useMemo(() => validate(draft, mode), [draft, mode]);

  /** Any edit invalidates a previous run. */
  const update = (fn: (d: Draft) => Draft) => { setDraft(d => fn(structuredClone(d))); setResult(null); };
  const switchMode = (m: Mode) => {
    if (m === mode) return;
    localStorage.setItem(`adlab-draft-${mode}-v1`, JSON.stringify(draft));
    localStorage.setItem('adlab-mode', m);
    setMode(m); setDraft(loadDraft(m)); setResult(null); setStep(0); setActiveGroup(0); setShowErrors(false);
  };
  const resetDraft = () => {
    const fresh = mode === 'guided' ? guidedDraft() : independentDraft();
    setDraft(fresh); setResult(null); setStep(0); setActiveGroup(0); setShowErrors(false);
  };

  async function publish() {
    setShowErrors(true); setApiErr('');
    if (errors.length) { setStep(6); return; }
    const inputs = {
      mode, objective: draft.objective, conversion: scenario.conversion || 'purchase',
      campaign: { name: draft.campaign.name.trim(), network: draft.campaign.network,
        locations: draft.campaign.locations, radius_km: draft.campaign.radius_km,
        language: draft.campaign.language, daily_budget_inr: draft.campaign.daily_budget_inr,
        bidding: draft.campaign.bidding,
        target_cpa_inr: draft.campaign.bidding === 'target_cpa' ? draft.campaign.target_cpa_inr : null },
      ad_groups: draft.ad_groups.map(g => ({
        name: g.name.trim(),
        keywords: g.keywords.map(k => ({ text: k.text, match_type: k.match_type,
          monthly_searches: k.monthly_searches ?? null, competition: k.competition ?? null,
          cpc_low_inr: k.cpc_low_inr ?? null, cpc_high_inr: k.cpc_high_inr ?? null })),
        ad: { final_url: g.ad.final_url.trim(), path1: g.ad.path1.trim(), path2: g.ad.path2.trim(),
          headlines: g.ad.headlines.map(x => x.trim()).filter(Boolean),
          descriptions: g.ad.descriptions.map(x => x.trim()).filter(Boolean) },
      })),
      negatives: draft.negatives, assets: draft.assets,
      landing: draft.landing, tracking_enabled: draft.tracking_enabled,
    };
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
        draft: structuredClone(draft), result: res,
      };
      setRows(prev => [row, ...prev.filter(x => x.id !== row.id)]);
      if (activeTaskId) await gradeActiveTask(inputs, explanationCorrect);
      setView('results');
    } catch (e) {
      setApiErr(e instanceof Error ? e.message : 'Simulation failed. Is the backend running?');
      setStep(6);
    } finally { setBusy(false); }
  }

  const sampleRow: CampaignRow = { id: 'sample', name: 'Example — Festive Kurtis (sample)', status: 'Paused',
    budget: 600, clicks: 842, conversions: 38, cost: 17420, sample: true };
  const allRows = [...rows, sampleRow];

  return (
    <div className="adlab">
      <header className="al-topbar">
        <div className="al-brand">
          <span className="al-logo" aria-hidden="true">A</span>
          <div>
            <strong>AdLab Simulator — Module 06</strong>
            <small>{scenario.business || 'Fictional clothing store (simulated)'}</small>
          </div>
          <span className="al-sim-pill">SIMULATED educational data</span>
        </div>
        <div className="al-topbar-right">
          <div className="al-segment" role="tablist" aria-label="Practice mode">
            <button className={mode === 'guided' ? 'on' : ''} onClick={() => switchMode('guided')}>Guided</button>
            <button className={mode === 'independent' ? 'on' : ''} onClick={() => switchMode('independent')}>Independent</button>
          </div>
          <button className="al-btn primary" onClick={() => { setView('builder'); setStep(0); }}>+ New campaign</button>
        </div>
      </header>

      <div className="al-shell">
        <aside className="al-rail">
          <nav>
            <button className={view === 'campaigns' ? 'on' : ''} onClick={() => setView('campaigns')}>▦ Campaigns</button>
            <button className={view === 'tasks' ? 'on' : ''} onClick={() => setView('tasks')}>
              ✓ Tasks {tasks.length ? `(${tasks.filter(t => progress[t.id]?.passed).length}/10 · ${xpEarned} XP)` : ''}</button>
            <button className={view === 'builder' ? 'on' : ''} onClick={() => setView('builder')}>✎ Campaign builder</button>
            <button className={view === 'results' ? 'on' : ''} disabled={!result} onClick={() => setView('results')}>▥ Reports</button>
          </nav>
          <div className="al-brief">
            <h4>Scenario brief</h4>
            <p><span>Business</span>{scenario.business || 'Fictional clothing store'}</p>
            <p><span>Budget cap</span>{inr(cap)} / 30 days</p>
            <p><span>Conversion</span>{scenario.conversion || 'purchase'}</p>
            <p><span>Avg. order value</span>{inr(scenario.aov_inr ?? 1499)}</p>
            <p><span>Mode</span>{mode === 'guided' ? 'Guided (hints + template)' : 'Independent (stricter checks)'}</p>
          </div>
          <p className="al-rail-note">Practice account. No real ads, no real money, no live ad account.</p>
        </aside>

        <section className="al-main">
          {toast && <div className="al-toast" role="status">{toast}
            <button aria-label="Dismiss" onClick={() => setToast('')}>×</button></div>}
          {scenarioLive === false && (
            <div className="al-banner warn">Scenario service is not reachable right now — showing the built-in simulated scenario. Publishing needs the backend running.</div>
          )}
          {view === 'campaigns' && (
            <Campaigns rows={allRows} mode={mode} switchMode={switchMode}
              taskSummary={tasks.length ? `${tasks.filter(t => progress[t.id]?.passed).length}/10 tasks passed · ${xpEarned}/${totalXp} XP` : ''}
              onTasks={() => setView('tasks')}
              onNew={() => { setView('builder'); setStep(0); }}
              onView={row => { if (row.result) { setResult(row.result); setView('results'); } }}
              onEdit={row => {
                if (row.draft) {
                  if (row.mode && row.mode !== mode) switchMode(row.mode);
                  setDraft(structuredClone(row.draft)); setResult(null);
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
            <Builder draft={draft} update={update} mode={mode} step={step} setStep={setStep}
              bank={bank} assetOptions={assetOptions} locationOptions={locationOptions} cap={cap}
              errors={errors} warnings={warnings} showErrors={showErrors} setShowErrors={setShowErrors}
              activeGroup={activeGroup} setActiveGroup={setActiveGroup}
              publish={publish} busy={busy} apiErr={apiErr} resetDraft={resetDraft}
              scenario={scenario} />
          )}
          {view === 'results' && result && (
            <Results result={result} draft={draft} taskReport={taskReport} activeTask={activeTask}
              onCampaigns={() => setView('campaigns')}
              onTasks={() => setView('tasks')}
              onNextTask={() => { const n = tasks.find(t => t.id === (activeTaskId || 0) + 1); if (n) startTask(n); else setView('tasks'); }}
              onExplanation={async (correct: boolean) => {
                setExplanationCorrect(correct);
                if (correct && activeTaskId === 10 && taskReport && !taskReport.passed) {
                  const inputs = buildInputs(draft, mode, scenario);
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

function Campaigns({ rows, mode, switchMode, onNew, onView, onEdit, taskSummary, onTasks }: {
  rows: CampaignRow[]; mode: Mode; switchMode: (m: Mode) => void;
  onNew: () => void; onView: (r: CampaignRow) => void; onEdit: (r: CampaignRow) => void;
  taskSummary?: string; onTasks?: () => void;
}) {
  const mine = rows.filter(r => !r.sample);
  const totals = mine.reduce((a, r) => ({ clicks: a.clicks + r.clicks, conv: a.conv + r.conversions, cost: a.cost + r.cost }),
    { clicks: 0, conv: 0, cost: 0 });
  return (
    <>
      <div className="al-pagehead">
        <div><h2>Campaigns</h2><p>All campaigns · Last 30 days (simulated)</p></div>
        <div className="al-head-actions">
          <div className="al-segment" aria-label="Practice mode">
            <button className={mode === 'guided' ? 'on' : ''} onClick={() => switchMode('guided')}>Guided</button>
            <button className={mode === 'independent' ? 'on' : ''} onClick={() => switchMode('independent')}>Independent</button>
          </div>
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
        <table className="al-table">
          <thead><tr><th>Campaign</th><th>Status</th><th>Budget/day</th><th>Clicks</th><th>Conv.</th><th>Cost</th><th>Quality</th><th /></tr></thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.id} className={r.sample ? 'sample' : ''}>
                <td>
                  <strong>{r.name}</strong>
                  <small>{r.sample ? 'Seeded example — not your run' : `${r.mode === 'independent' ? 'Independent' : 'Guided'} run · Search`}</small>
                </td>
                <td><span className={`al-pill ${r.status === 'Enabled' ? 'green' : 'grey'}`}>● {r.status}</span></td>
                <td>{inr(r.budget)}</td><td>{num(r.clicks)}</td><td>{num(r.conversions)}</td>
                <td>{inr(r.cost)}</td><td>{r.quality != null ? `${num(r.quality)}/100` : '—'}</td>
                <td className="al-rowactions">
                  {!r.sample && <><button className="al-btn small" onClick={() => onView(r)}>Results</button>
                    <button className="al-btn small" onClick={() => onEdit(r)}>Edit</button></>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {mine.length === 0 && <p className="al-empty">No campaigns yet. Click <strong>+ New campaign</strong> — {mode === 'guided' ? 'a good template is prefilled for you.' : 'you build from scratch in Independent mode.'}</p>}
      </div>
    </>
  );
}

function Kpi({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return <div className="al-kpi"><span>{label}</span><strong>{value}</strong>{sub && <small>{sub}</small>}</div>;
}

interface BuilderProps {
  draft: Draft; update: (fn: (d: Draft) => Draft) => void; mode: Mode;
  step: number; setStep: (n: number) => void; bank: BankKeyword[];
  assetOptions: { sitelinks: string[]; callouts: string[]; snippets: string[] };
  locationOptions: string[]; cap: number; errors: VErr[]; warnings: VErr[];
  showErrors: boolean; setShowErrors: (b: boolean) => void;
  activeGroup: number; setActiveGroup: (n: number) => void;
  publish: () => void; busy: boolean; apiErr: string; resetDraft: () => void;
  scenario: Scenario;
}

function Builder(p: BuilderProps) {
  const { draft: d, update, mode, step, setStep } = p;
  const gi = Math.min(p.activeGroup, d.ad_groups.length - 1);
  const group = d.ad_groups[gi];
  const stepErrors = (s: number) => p.errors.filter(e => e.step === s).length;

  return (
    <div className="al-builder">
      <ol className="al-stepper">
        {STEPS.map((label, i) => (
          <li key={label}>
            <button className={i === step ? 'on' : i < step ? 'done' : ''} onClick={() => setStep(i)}>
              <span className="al-stepnum">{i < step ? '✓' : i + 1}</span>
              <span>{label}</span>
              {p.showErrors && stepErrors(i) > 0 && <span className="al-errbadge">{stepErrors(i)}</span>}
            </button>
          </li>
        ))}
        <li className="al-stepper-foot">
          Draft autosaved ({mode}).<br />
          <button className="al-linkbtn" onClick={p.resetDraft}>
            {mode === 'guided' ? 'Restore template' : 'Clear draft'}
          </button>
        </li>
      </ol>

      <div className="al-panel">
        <div className="al-panelhead">
          <h2>{step === 6 ? 'Review & publish' : step === 0 ? 'Create campaign' : STEPS[step]}</h2>
          <span className="al-pill blue">{mode === 'guided' ? 'Guided practice' : 'Independent practice'}</span>
        </div>
        {mode === 'guided' && step === 0 && (
          <div className="al-banner info">A good template campaign is prefilled — walk through each step, read the hints, and change anything you like.</div>
        )}
        {mode === 'independent' && step === 0 && (
          <div className="al-banner info">Independent mode: clean draft, stricter checks (5+ headlines, 3+ keywords per ad group, 2+ match types, negatives and assets required).</div>
        )}
        {mode === 'guided' && <p className="al-hint">{HINTS[step]}</p>}

        {step === 0 && (
          <>
            <h3>What’s your campaign objective?</h3>
            <div className="al-objectives">
              {[
                { key: 'sales', icon: '🛒', title: 'Sales', desc: 'Drive online purchases on your store.' },
                { key: 'leads', icon: '✉', title: 'Leads', desc: 'Get enquiries, calls and form fills.' },
                { key: 'traffic', icon: '↗', title: 'Website traffic', desc: 'Bring more visitors to your site.' },
              ].map(o => (
                <button key={o.key} className={`al-objective ${d.objective === o.key ? 'on' : ''}`}
                  onClick={() => update(x => { x.objective = o.key; return x; })}>
                  <span className="al-obj-icon">{o.icon}</span><strong>{o.title}</strong><small>{o.desc}</small>
                </button>
              ))}
            </div>
            <div className="al-note">
              <strong>Conversion for this scenario: Purchase</strong> · Average order value {inr(p.scenario.aov_inr ?? 1499)}.
              The objective you pick should match that conversion.
            </div>
          </>
        )}

        {step === 1 && (
          <div className="al-form">
            <label>Campaign name
              <input value={d.campaign.name} placeholder="e.g. Kurtis — Search — Sales"
                onChange={e => update(x => { x.campaign.name = e.target.value; return x; })} />
            </label>
            <fieldset>
              <legend>Networks</legend>
              <label className="al-check"><input type="checkbox" checked readOnly /> Search network
                <small>Ads on search results pages (this simulator)</small></label>
              <label className="al-check muted"><input type="checkbox" disabled /> Display network
                <small>Not part of Module 06</small></label>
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
              <input type="number" min={0} value={d.campaign.daily_budget_inr}
                onChange={e => update(x => { x.campaign.daily_budget_inr = Number(e.target.value); return x; })} />
            </label>
            <div className={`al-budgetbar ${d.campaign.daily_budget_inr * 30 > p.cap ? 'over' : ''}`}>
              <div style={{ width: `${Math.min(100, (d.campaign.daily_budget_inr * 30 / p.cap) * 100)}%` }} />
            </div>
            <p className={d.campaign.daily_budget_inr * 30 > p.cap ? 'al-warn-text' : 'al-muted'}>
              30-day projection: <strong>{inr(d.campaign.daily_budget_inr * 30)}</strong> of {inr(p.cap)} cap
              {d.campaign.daily_budget_inr * 30 > p.cap ? ' — over the scenario cap! Lower the daily budget.' : ''}
            </p>
            <fieldset>
              <legend>Bidding — what should the system maximise?</legend>
              {[
                { key: 'maximize_clicks', title: 'Maximise clicks', desc: 'Get as many clicks as the budget allows.' },
                { key: 'maximize_conversions', title: 'Maximise conversions', desc: 'Get as many purchases as the budget allows.' },
                { key: 'target_cpa', title: 'Target CPA', desc: 'Aim for a set cost per purchase.' },
              ].map(b => (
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
            </fieldset>
          </div>
        )}

        {step === 2 && (
          <KeywordStep p={p} gi={gi} group={group} />
        )}
        {step === 3 && (
          <AdsStep p={p} gi={gi} group={group} />
        )}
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
            ? <button className="al-btn primary" onClick={() => setStep(step + 1)}>Next: {STEPS[step + 1]} →</button>
            : <button className="al-btn primary big" disabled={p.busy} onClick={p.publish}>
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
        <input value={group.name} placeholder="e.g. Cotton Kurtis"
          onChange={e => p.update(x => { x.ad_groups[gi].name = e.target.value; return x; })} />
      </label>

      <h3>Keyword planner <small className="al-muted">(simulated search data)</small></h3>
      <input className="al-search" placeholder="Search keywords…" value={query} onChange={e => setQuery(e.target.value)} />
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

      <h3>Selected keywords — {group.name.trim() || `Ad group ${gi + 1}`} ({group.keywords.length})</h3>
      {group.keywords.length === 0
        ? <p className="al-muted">None yet. Tick keywords in the planner above, or add your own below.</p>
        : (
          <div className="al-tablewrap"><table className="al-table">
            <thead><tr><th>Keyword</th><th>Match type</th><th>Searches/mo</th><th>CPC range</th><th /></tr></thead>
            <tbody>
              {group.keywords.map((k, ki) => (
                <tr key={k.text + ki}>
                  <td><strong>{k.text}</strong></td>
                  <td>
                    <select value={k.match_type}
                      onChange={e => p.update(x => { x.ad_groups[gi].keywords[ki].match_type = e.target.value as MatchType; return x; })}>
                      <option value="exact">[Exact]</option>
                      <option value="phrase">“Phrase”</option>
                      <option value="broad">Broad</option>
                    </select>
                  </td>
                  <td>{k.monthly_searches != null ? num(k.monthly_searches) : '—'}</td>
                  <td>{k.cpc_low_inr != null && k.cpc_high_inr != null ? `${inr(k.cpc_low_inr)}–${inr(k.cpc_high_inr)}` : '—'}</td>
                  <td><button className="al-btn small danger" onClick={() => p.update(x => { x.ad_groups[gi].keywords.splice(ki, 1); return x; })}>Remove</button></td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      <div className="al-addrow">
        <input placeholder="Add your own keyword…" value={custom} onChange={e => setCustom(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') e.preventDefault(); }} />
        <select value={customMatch} onChange={e => setCustomMatch(e.target.value as MatchType)}>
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
        <input placeholder="e.g. free, jobs, wholesale" value={neg} onChange={e => setNeg(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addNegatives(neg); } }} />
        <button className="al-btn" disabled={!neg.trim()} onClick={() => addNegatives(neg)}>Add negatives</button>
      </div>
      <div className="al-chips">
        <span className="al-muted">Suggestions:</span>
        {['free', 'jobs', 'wholesale', 'diy', 'stitching', 'franchise'].filter(s => !d.negatives.includes(s)).map(s => (
          <button key={s} className="al-chip" onClick={() => addNegatives(s)}>+ {s}</button>
        ))}
      </div>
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
            <input value={ad.final_url} placeholder="https://your-store.in/kurtis"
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

          <h3>Headlines <small className="al-muted">({headlines.length}/15 · {p.mode === 'independent' ? 'need 5+' : 'aim for 8+'})</small></h3>
          {ad.headlines.map((h, i) => (
            <div key={i} className="al-countrow">
              <input value={h} maxLength={30} placeholder={`Headline ${i + 1}`}
                onChange={e => setAd(a => { a.headlines[i] = e.target.value; })} />
              <span className={h.length >= 30 ? 'al-count full' : 'al-count'}>{h.length}/30</span>
            </div>
          ))}
          <h3>Descriptions <small className="al-muted">({descriptions.length}/4 · {p.mode === 'independent' ? 'need 2+' : 'aim for 2+'})</small></h3>
          {ad.descriptions.map((desc, i) => (
            <div key={i} className="al-countrow">
              <textarea rows={2} value={desc} maxLength={90} placeholder={`Description ${i + 1}`}
                onChange={e => setAd(a => { a.descriptions[i] = e.target.value; })} />
              <span className={desc.length >= 90 ? 'al-count full' : 'al-count'}>{desc.length}/90</span>
            </div>
          ))}
        </div>

        <div className="al-previewcol">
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
          </div>
          <p className="al-muted al-preview-note">Live preview — updates as you type. The system mixes your headlines and shows the best combination.</p>
        </div>
      </div>
    </>
  );
}

function AssetsStep({ p }: { p: BuilderProps }) {
  const groups: { key: keyof Draft['assets']; title: string; desc: string }[] = [
    { key: 'sitelinks', title: 'Sitelink assets', desc: 'Extra links under your ad (New Arrivals, Sale…).' },
    { key: 'callouts', title: 'Callout assets', desc: 'Short benefit lines (Free Shipping, COD…).' },
    { key: 'snippets', title: 'Structured snippets', desc: 'Lists like styles, occasions or sizes.' },
  ];
  return (
    <>
      <p className="al-muted">Assets make your ad bigger and more useful on the results page. Toggle the ones you want, or add your own.</p>
      {groups.map(g => <AssetGroup key={g.key} p={p} assetKey={g.key} title={g.title} desc={g.desc} />)}
    </>
  );
}

function AssetGroup({ p, assetKey, title, desc }: {
  p: BuilderProps; assetKey: keyof Draft['assets']; title: string; desc: string;
}) {
  const [custom, setCustom] = useState('');
  const options = [...new Set([...p.assetOptions[assetKey], ...p.draft.assets[assetKey]])];
  const selected = p.draft.assets[assetKey];
  const toggle = (v: string) => p.update(x => {
    x.assets[assetKey] = selected.includes(v) ? selected.filter(s => s !== v) : [...selected, v];
    return x;
  });
  return (
    <div className="al-assetgroup">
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
      {LANDING_ROWS.map(row => (
        <div key={row.key} className="al-landingrow">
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
        <button className={`al-toggle ${d.tracking_enabled ? 'on' : ''}`} role="switch" aria-checked={d.tracking_enabled}
          onClick={() => p.update(x => { x.tracking_enabled = !x.tracking_enabled; return x; })}>
          <span />
        </button>
      </div>
    </>
  );
}

function ReviewStep({ p }: { p: BuilderProps }) {
  const d = p.draft;
  const biddingLabel = { maximize_clicks: 'Maximise clicks', maximize_conversions: 'Maximise conversions', target_cpa: `Target CPA ${inr(d.campaign.target_cpa_inr)}` }[d.campaign.bidding] || d.campaign.bidding;
  const sections: { title: string; step: number; lines: string[] }[] = [
    { title: 'Objective', step: 0, lines: [`${d.objective ? d.objective[0].toUpperCase() + d.objective.slice(1) : 'Not chosen'} · Conversion: Purchase`] },
    { title: 'Settings', step: 1, lines: [
      `${d.campaign.name || '(unnamed campaign)'} · Search network`,
      `Locations: ${d.campaign.locations.join(', ') || 'none'} (+${d.campaign.radius_km} km) · ${d.campaign.language}`,
      `Budget ${inr(d.campaign.daily_budget_inr)}/day → ${inr(d.campaign.daily_budget_inr * 30)} / 30 days (cap ${inr(p.cap)})`,
      `Bidding: ${biddingLabel}`,
    ] },
    { title: 'Ad groups & keywords', step: 2, lines: [
      ...d.ad_groups.map(g => `${g.name || '(unnamed)'}: ${g.keywords.length} keywords (${[...new Set(g.keywords.map(k => k.match_type))].join(', ') || 'no match types'})`),
      `Negative keywords: ${d.negatives.join(', ') || 'none'}`,
    ] },
    { title: 'Ads', step: 3, lines: d.ad_groups.map(g =>
      `${g.name || '(unnamed)'}: ${g.ad.headlines.filter(h => h.trim()).length} headlines, ${g.ad.descriptions.filter(x => x.trim()).length} descriptions, strength ${adStrength(g).label} — ${g.ad.final_url || 'no URL'}`) },
    { title: 'Assets', step: 4, lines: [
      `Sitelinks: ${d.assets.sitelinks.join(', ') || 'none'}`,
      `Callouts: ${d.assets.callouts.join(', ') || 'none'}`,
      `Snippets: ${d.assets.snippets.join(', ') || 'none'}`,
    ] },
    { title: 'Landing & tracking', step: 5, lines: [
      LANDING_ROWS.map(r => `${r.title}: ${d.landing[r.key] || 'not rated'}`).join(' · '),
      `Conversion tracking: ${d.tracking_enabled ? 'ON' : 'OFF'}`,
    ] },
  ];
  return (
    <>
      {p.apiErr && <div className="al-banner error">{p.apiErr}</div>}
      {p.showErrors && p.errors.length > 0 && (
        <div className="al-banner error">
          <strong>Fix these {p.errors.length} item{p.errors.length > 1 ? 's' : ''} before publishing:</strong>
          <ul>{p.errors.map((e, i) => (
            <li key={i}><button className="al-linkbtn" onClick={() => p.setStep(e.step)}>{STEPS[e.step]}</button> — {e.message}</li>
          ))}</ul>
        </div>
      )}
      {p.warnings.length > 0 && (
        <div className="al-banner warn">
          <strong>Warnings (you can still publish):</strong>
          <ul>{p.warnings.map((w, i) => <li key={i}>{w.message}</li>)}</ul>
        </div>
      )}
      {p.errors.length === 0 && (
        <div className="al-banner ok">✓ Ready to publish. The simulation runs 30 days of simulated traffic — same inputs always give the same result.</div>
      )}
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

function Results({ result: r, draft, onCampaigns, onEdit, taskReport, activeTask, onTasks, onNextTask, onExplanation }: {
  result: any; draft: Draft; onCampaigns: () => void; onEdit: () => void;
  taskReport?: any; activeTask?: TaskDef | null; onTasks?: () => void;
  onNextTask?: () => void; onExplanation?: (correct: boolean) => void;
}) {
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

  return (
    <>
      <div className="al-pagehead">
        <div>
          <h2>Reports — {draft.campaign.name || 'Campaign'}</h2>
          <p>{r.label || 'SIMULATED educational data'} · Last 30 days (simulated)</p>
        </div>
        <div className="al-head-actions">
          <button className="al-btn" onClick={onCampaigns}>← Back to campaigns</button>
          <button className="al-btn primary" onClick={onEdit}>Edit campaign</button>
        </div>
      </div>

      <div className={`al-banner ${mastered ? 'ok' : hasCritical ? 'error' : 'warn'}`}>
        <strong>
          {mastered
            ? `🎉 Mastery achieved — quality ${num(quality)}/100 (70+ with no critical failure). Module 06 boss criteria met; the next module unlocks.`
            : hasCritical
              ? `Quality ${num(quality)}/100, but a critical failure blocks mastery. Fix it below, edit the campaign and run again.`
              : `Quality ${num(quality)}/100 — mastery needs 70+ with no critical failure. ${r.weak_skill ? `Weakest skill: ${r.weak_skill}. ` : ''}Use the feedback below, edit, and retry.`}
        </strong>
      </div>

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
      </div>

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
          <h3>Keywords</h3>
          <table className="al-table">
            <thead><tr><th>Keyword</th><th>Ad group</th><th>Match</th><th>Impr.</th><th>Clicks</th><th>CTR</th><th>Avg. CPC</th><th>Cost</th><th>Conv.</th></tr></thead>
            <tbody>{r.keyword_results.map((k: any, i: number) => (
              <tr key={i}><td><strong>{k.keyword}</strong></td><td>{k.ad_group}</td>
                <td><span className="al-pill grey">{k.match_type}</span></td>
                <td>{num(k.impressions)}</td><td>{num(k.clicks)}</td>
                <td>{k.ctr_pct != null ? `${num(k.ctr_pct, 2)}%` : '—'}</td>
                <td>{k.avg_cpc_inr != null ? inr(k.avg_cpc_inr) : '—'}</td><td>{inr(k.cost_inr)}</td>
                <td>{num(k.conversions)}</td></tr>
            ))}</tbody>
          </table>
        </div>
      )}

      <div className="al-resultgrid">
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
      </div>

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
      <ExplanationQuestion weakSkill={String(r.weak_skill || '')} quality={quality} onAnswer={onExplanation} />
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
  return {
    objective: d.objective, mode,
    budget_30d_inr: d.campaign.daily_budget_inr * 30,
    daily_budget_inr: d.campaign.daily_budget_inr,
    tracking_enabled: d.tracking_enabled,
    keyword_count: keywords.length,
    match_type_count: new Set(matchTypes).size,
    broad_share_pct: matchTypes.length ? Math.round(1000 * matchTypes.filter(m => m === 'broad').length / matchTypes.length) / 10 : 0,
    min_headlines_per_group: headlines.length ? Math.min(...headlines.map(h => h.length)) : 0,
    min_descriptions_per_group: d.ad_groups.length
      ? Math.min(...d.ad_groups.map(g => g.ad.descriptions.filter(x => x.trim()).length)) : 0,
    min_ad_strength_score: d.ad_groups.length ? Math.min(...d.ad_groups.map(g => adStrength(g).pct)) : 0,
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
            <button className="al-linkbtn" onClick={() => onStep(c.step)}>Go to {STEPS[c.step]} →</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
