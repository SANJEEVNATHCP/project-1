import { useEffect, useMemo, useRef, useState } from 'react';
import { emitScenarioProgress, type ScenarioContext } from '../scenario-contract';
import { api, post } from '../api';
import './metalab.css';

/* MetaLab — Module 7 Meta Ads simulator. Actual Ads Manager workflow:
   Campaign -> Ad sets (interest / lookalike / retargeting) -> Ads,
   budget, placements, A/B test, publish, results. Own MetaLab branding,
   SIMULATED, no real ad account or spend. API-first, local mirror. */

type Adset = { name: string; audience_type: string; location: string;
  age_min: number; age_max: number; gender: string; interests: string[];
  lookalike_source: string; lookalike_percent: number; retarget_days: number;
  placements: string[]; optimization_event: string; pixel: boolean };
type Ad = { name: string; primary_text: string; headline: string;
  description: string; cta: string; format: string; url: string; utm: boolean };
type WS = { mode: 'guided' | 'independent'; published: boolean;
  campaign: { name: string; objective: string; budget_type: string;
    budget: number; days: number; cbo: boolean };
  adsets: Adset[]; ads: Ad[];
  ab_test: { enabled: boolean; variable: string; split: number; winner_metric: string } };
type Task = { id: number; title: string; xp: number; brief: string;
  criteria: string[]; status?: string };
type Grade = { passed: boolean; xp: number; quality_score: number;
  criteria: { label: string; target: string; achieved: any; met: boolean; hint: string }[];
  critical_failures: { code: string; detail: string }[]; feedback: string[] };

const INTERESTS = ['Online shopping', 'Fashion', 'Ethnic wear', 'Sarees', 'Kurtis',
  'College students', 'Working women', 'Festivals', 'Instagram shopping',
  'Budget fashion', 'Premium brands', 'Coimbatore local'];
const PLACEMENTS = ['Facebook Feed', 'Instagram Feed', 'Instagram Reels', 'Stories',
  'Audience Network', 'Search results'];
const CTAS = ['Shop Now', 'Learn More', 'Send WhatsApp Message', 'Sign Up', 'Get Offer', 'Book Now'];
const OBJECTIVES = [
  { id: 'sales', title: 'Sales', detail: 'Find people likely to purchase' },
  { id: 'leads', title: 'Leads', detail: 'Collect leads via forms / WhatsApp' },
  { id: 'traffic', title: 'Traffic', detail: 'Send people to website / profile' },
  { id: 'engagement', title: 'Engagement', detail: 'Messages, views, post engagement' },
];
const blankAdset = (city: string, type = 'interest'): Adset => ({ name: '',
  audience_type: type, location: city, age_min: 18, age_max: 65, gender: 'all',
  interests: [], lookalike_source: '', lookalike_percent: 1, retarget_days: 30,
  placements: [], optimization_event: 'purchase', pixel: false });
const blankAd = (): Ad => ({ name: '', primary_text: '', headline: '',
  description: '', cta: '', format: 'image', url: '', utm: false });
const actualStarter = (b: ScenarioContext['business']): WS => ({
  mode: 'independent', published: false,
  campaign: { name: b.name, objective: '', budget_type: 'daily', budget: 0,
    days: 7, cbo: false },
  adsets: [blankAdset(b.city)], ads: [blankAd()],
  ab_test: { enabled: false, variable: 'creative', split: 50, winner_metric: 'cpa' } });
// Guided practice starts empty like actual: only the business name/city
// from the brief are given. Objective, budget, audience and ad are the
// student's work; metrics stay ₹0 until they publish.
const STARTER: WS = { mode: 'guided', published: false,
  campaign: { name: 'Kavya Clothing', objective: '', budget_type: 'daily',
    budget: 0, days: 7, cbo: false },
  adsets: [blankAdset('Coimbatore')], ads: [blankAd()],
  ab_test: { enabled: false, variable: 'creative', split: 50, winner_metric: 'cpa' } };
const LOCAL_TASKS: Task[] = [
  { id: 1, xp: 50, title: 'Launch first Sales campaign', brief: 'Sales objective, pixel on, ₹500+/day, interest ad set, Shop Now ad. Publish.', criteria: ['Sales + published', 'Pixel on', 'Conversions 10+'] },
  { id: 2, xp: 60, title: 'Interest audience that converts', brief: 'Women 22–40, Coimbatore + Tamil Nadu, 3+ fashion interests, Feed + Reels.', criteria: ['3+ interests', 'Audience 50k+', 'CTR 1%+'] },
  { id: 3, xp: 80, title: 'Lookalike + retargeting funnel', brief: 'Add 1% lookalike of purchasers and 30-day website retargeting.', criteria: ['Lookalike + source', 'Retargeting + pixel', '2+ ad sets'] },
  { id: 4, xp: 80, title: 'A/B test the creative', brief: 'Two ads, A/B test on creative, winner by CPA, UTM on both.', criteria: ['2+ ads', 'A/B creative', 'UTM all'] },
  { id: 5, xp: 120, title: 'Profitable campaign capstone', brief: 'Quality 85+, ROAS 2.5x+, CPA ≤ ₹650, zero criticals, ₹20,000 cap.', criteria: ['Quality 85+', 'ROAS 2.5x+', 'CPA ≤ ₹650', 'Zero criticals'] },
];
const inr = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');

function audienceSize(a: Adset) {
  const base: Record<string, number> = { interest: 420000, lookalike: 680000, retargeting: 18500, broad: 2400000 };
  let size = (base[a.audience_type] || 300000) * Math.min(1.4, Math.max(1, a.age_max - a.age_min + 1) / 28);
  if (a.gender !== 'all') size *= 0.52;
  const loc = a.location.toLowerCase();
  if (loc.includes('tamil')) size *= 0.55; else if (loc.includes('coimbatore')) size *= 0.16;
  if (a.audience_type === 'interest') size *= Math.max(0.25, 1 - 0.11 * Math.max(0, a.interests.length - 2));
  if (a.audience_type === 'lookalike') size *= Math.max(0.4, a.lookalike_percent);
  return Math.round(size);
}
function creativeQuality(ad: Ad) {
  let s = ad.primary_text.length >= 40 ? 30 : ad.primary_text.length >= 15 ? 18 : 0;
  s += ad.headline.length >= 8 && ad.headline.length <= 40 ? 25 : ad.headline ? 12 : 0;
  s += CTAS.includes(ad.cta) ? 15 : 0;
  s += ad.format === 'video' || ad.format === 'carousel' ? 15 : ad.format === 'image' ? 10 : 0;
  s += ad.utm ? 15 : 0;
  return s;
}
function compute(ws: WS) {
  const c = ws.campaign;
  const totalBudget = Math.min(20000, c.budget_type === 'lifetime' ? c.budget : c.budget * c.days);
  const cq = Math.max(0, ...ws.ads.map(creativeQuality));
  const per = ws.published ? totalBudget / Math.max(1, ws.adsets.length) : 0;
  const rows = ws.adsets.map(a => {
    const match: Record<string, number> = { interest: 1, lookalike: 1.15, retargeting: 1.45, broad: 0.75 };
    const m = match[a.audience_type] || 0.9;
    const cpm = 145 / m * (a.location.toLowerCase().includes('coimbatore') ? 1.25 : 1);
    const impressions = Math.round(per / cpm * 1000 * (1 + 0.06 * Math.max(0, a.placements.length - 2)));
    const reach = Math.round(Math.min(audienceSize(a), impressions * 0.72));
    const ctr = per ? (0.62 + cq / 100 * 1.15) * m : 0;
    const clicks = Math.round(impressions * ctr / 100);
    let convRate = ({ purchase: 2.6, lead: 6.5, link_click: 0 } as any)[a.optimization_event] ?? 2;
    convRate *= m; if (c.objective === 'sales' && !a.pixel) convRate *= 0.25;
    const conversions = Math.round(clicks * convRate / 100 * 10) / 10;
    return { name: a.name, audience_type: a.audience_type, audience_size: audienceSize(a),
      reach, impressions, frequency: +(impressions / Math.max(1, reach)).toFixed(2),
      ctr: +ctr.toFixed(2), clicks, cpc: clicks ? +(per / clicks).toFixed(2) : 0,
      spend: Math.round(per), conversions,
      cpa: conversions ? Math.round(per / conversions) : 0,
      revenue: Math.round(conversions * 1499), roas: per ? +(conversions * 1499 / per).toFixed(2) : 0,
      learning: conversions >= 50 / Math.max(1, c.days) * 7 ? 'Active' : 'Learning limited' };
  });
  const sum = (k: string) => rows.reduce((s: number, r: any) => s + r[k], 0);
  const agg: any = { reach: sum('reach'), impressions: sum('impressions'), clicks: sum('clicks'),
    spend: sum('spend'), conversions: Math.round(sum('conversions') * 10) / 10, revenue: sum('revenue') };
  agg.ctr = agg.impressions ? +(agg.clicks / agg.impressions * 100).toFixed(2) : 0;
  agg.cpc = agg.clicks ? +(agg.spend / agg.clicks).toFixed(2) : 0;
  agg.cpa = agg.conversions ? Math.round(agg.spend / agg.conversions) : 0;
  agg.roas = agg.spend ? +(agg.revenue / agg.spend).toFixed(2) : 0;
  agg.frequency = +(agg.impressions / Math.max(1, agg.reach)).toFixed(2);
  const types = new Set(ws.adsets.map(a => a.audience_type));
  const parts = { objective: OBJECTIVES.some(o => o.id === c.objective) ? 15 : 0,
    audience: (ws.adsets.length ? 8 : 0) + (types.has('interest') ? 6 : 0)
      + (types.has('lookalike') || types.has('retargeting') ? 6 : 0)
      + (ws.adsets.every(a => audienceSize(a) >= 50000 || a.audience_type === 'retargeting') ? 5 : 2),
    creative: Math.min(25, Math.round(25 * cq / 100) + (ws.ads.length >= 2 ? 3 : 0)),
    budget: totalBudget >= 3000 && totalBudget <= 20000 ? 15 : totalBudget >= 1000 ? 8 : totalBudget ? 3 : 0,
    tracking_ab: (ws.adsets.length && ws.adsets.every(a => a.pixel) ? 10 : ws.adsets.some(a => a.pixel) ? 5 : 0)
      + (ws.ab_test.enabled ? 10 : 0) };
  const score = Math.min(100, Object.values(parts).reduce((a, b) => a + b, 0));
  const crit: { code: string; detail: string }[] = [];
  if (c.budget < 100) crit.push({ code: 'budget_too_low', detail: 'Budget below ₹100/day cannot exit learning. Set at least ₹300/day.' });
  if ((c.budget_type === 'lifetime' ? c.budget : c.budget * c.days) > 20000)
    crit.push({ code: 'budget_over_cap', detail: 'Total budget exceeds ₹20,000 scenario cap.' });
  ws.adsets.forEach(a => {
    if (a.audience_type === 'interest' && !a.interests.length)
      crit.push({ code: 'interest_empty', detail: `${a.name || 'Ad set'}: interest audience needs at least 2 interests.` });
    if (a.audience_type === 'lookalike' && !a.lookalike_source)
      crit.push({ code: 'lookalike_no_source', detail: `${a.name || 'Ad set'}: lookalike needs a source audience.` });
    if (a.audience_type === 'retargeting' && !a.pixel)
      crit.push({ code: 'retargeting_no_pixel', detail: `${a.name || 'Ad set'}: retargeting needs pixel installed.` });
    if (c.objective === 'sales' && !a.pixel)
      crit.push({ code: 'sales_no_pixel', detail: `${a.name || 'Ad set'}: Sales without pixel cannot optimise purchases.` });
    if (!a.placements.length)
      crit.push({ code: 'no_placements', detail: `${a.name || 'Ad set'}: select at least one placement.` });
  });
  ws.ads.forEach(ad => {
    const blob = (ad.primary_text + ' ' + ad.headline).toLowerCase();
    if (['guaranteed', 'miracle', 'free money'].some(p => blob.includes(p)))
      crit.push({ code: 'policy_claim', detail: 'Ad may be rejected: prohibited guarantee/miracle claim.' });
    if (!ad.primary_text.trim())
      crit.push({ code: 'empty_primary_text', detail: 'Primary text empty — hook in first line.' });
  });
  return { rows, agg, parts, score, crit, totalBudget };
}

export default function MetaLab({ scenario }: { scenario?: ScenarioContext } = {}) {
  const actual = scenario?.mode === 'actual';
  const [section, setSection] = useState('campaigns');
  const [ws, setWs] = useState<WS>(() => {
    try {
      const raw = localStorage.getItem(
        scenario ? scenario.storageKey('draft') : 'metalab-ws');
      if (raw) { const d = JSON.parse(raw);
        if (d?.campaign) return scenario
          ? { ...d, mode: actual ? 'independent' : 'guided' }
          : { ...STARTER, ...d }; }
    } catch { /* fresh */ }
    return actual && scenario ? actualStarter(scenario.business) : STARTER;
  });
  const [tasks, setTasks] = useState<Task[]>(LOCAL_TASKS);
  const [passed, setPassed] = useState<number[]>(() => {
    if (scenario) return [];
    try { return JSON.parse(localStorage.getItem('metalab-passed') || '[]'); } catch { return []; }
  });
  const [grade, setGrade] = useState<Grade | null>(null);
  const [notice, setNotice] = useState('');
  const [interestSearch, setInterestSearch] = useState('');
  const [selAdset, setSelAdset] = useState(0);
  const [selAd, setSelAd] = useState(0);
  const sim = useMemo(() => compute(ws), [ws]);
  const hasWork = ws.published || !!ws.campaign.objective
    || ws.campaign.budget > 0 || ws.ab_test.enabled
    || ws.adsets.some(a => a.interests.length || a.placements.length || a.pixel || a.name.trim())
    || ws.ads.some(a => a.primary_text.trim() || a.headline.trim() || a.cta);
  useEffect(() => { localStorage.setItem(
    scenario ? scenario.storageKey('draft') : 'metalab-ws',
    JSON.stringify(ws)); }, [ws]); // eslint-disable-line
  const reportRef = useRef(scenario?.report);
  reportRef.current = scenario?.report;
  useEffect(() => { reportRef.current?.({ workspace: ws,
    score: actual || hasWork ? sim.score : null }); },
    [ws]); // eslint-disable-line
  useEffect(() => { if (!scenario)
    localStorage.setItem('metalab-passed', JSON.stringify(passed)); }, [passed]); // eslint-disable-line
  // Auto-detect guide: tick from REAL state + student actually working there.
  const [guideTouched, setGuideTouched] = useState<string[]>([]);
  const [guideVisited, setGuideVisited] = useState<string[]>(['campaigns']);
  const [resultsAfterPublish, setResultsAfterPublish] = useState(false);
  const [resultsWithAb, setResultsWithAb] = useState(false);
  useEffect(() => { if (section === 'results' && ws.published) {
    setResultsAfterPublish(true);
    if (ws.ab_test.enabled) setResultsWithAb(true);
  } }, [section, ws.published, ws.ab_test.enabled]);
  const guideInit = useRef(JSON.stringify(ws));
  useEffect(() => { setGuideVisited(v =>
    v.includes(section) ? v : [...v, section]); }, [section]);
  useEffect(() => { if (JSON.stringify(ws) !== guideInit.current)
    setGuideTouched(v => v.includes(section) ? v : [...v, section]);
  }, [ws]); // eslint-disable-line
  useEffect(() => { if (actual) return;
    const total = ws.campaign.budget_type === 'lifetime'
      ? ws.campaign.budget : ws.campaign.budget * ws.campaign.days;
    const done = [
      guideTouched.includes('create') && !!ws.campaign.objective
        && ws.campaign.budget >= 100 && total <= 20000,
      guideTouched.includes('audiences') && ws.adsets.some(a =>
        a.interests.length >= 2 && a.placements.length >= 1 && !!a.location.trim()),
      guideTouched.includes('creative') && ws.ads.some(a =>
        a.primary_text.trim().length >= 15 && !!a.headline.trim()
        && !!a.cta && !!a.url.trim()),
      ws.published && guideVisited.includes('results'),
      ws.published && ws.ab_test.enabled && ws.ads.length >= 2
        && ws.ads.every(a => a.primary_text.trim() && a.headline.trim())];
    // Field-by-field micro-guide [4,5,5,3,4]: real state + visited/touched.
    // Campaign name + location are given in the brief, so "set" ticks as-is;
    // everything else starts empty/off in the guided starter.
    const c = ws.campaign;
    const days = Math.max(1, c.days || 1);
    const perDay = c.budget_type === 'lifetime' ? c.budget / days : c.budget;
    const budgetOk = perDay >= 100 && total > 0 && total <= 20000;
    const maxInterests = Math.max(0, ...ws.adsets.map(a => a.interests.length));
    const maxPlacements = Math.max(0, ...ws.adsets.map(a => a.placements.length));
    const maxPrimary = Math.max(0, ...ws.ads.map(a => a.primary_text.trim().length));
    const bothAdsComplete = ws.ads.length >= 2
      && ws.ads.every(a => a.primary_text.trim().length >= 15 && a.headline.trim());
    const incompleteAd = ws.ads.findIndex(a =>
      a.primary_text.trim().length < 15 || !a.headline.trim());
    const microStepsDone: boolean[][] = [
      [c.objective === 'sales', budgetOk, c.name.trim().length >= 3,
        guideVisited.some(v => ['audiences', 'creative', 'abtest', 'results'].includes(v))],
      [ws.adsets.some(a => !!a.location.trim()), maxInterests >= 2,
        maxPlacements >= 1, ws.adsets.some(a => a.pixel),
        guideVisited.some(v => ['creative', 'abtest', 'results'].includes(v))],
      [maxPrimary >= 15, ws.ads.some(a => !!a.headline.trim()),
        ws.ads.some(a => a.cta === 'Shop Now'), ws.ads.some(a => !!a.url.trim()),
        ws.published],
      [ws.published, guideVisited.includes('results'), resultsAfterPublish],
      [ws.ab_test.enabled, ws.ads.length >= 2, bothAdsComplete, resultsWithAb],
    ];
    const budgetFix = total > 20000
      ? (c.budget_type === 'lifetime'
        ? `Total budget ${inr(total)} is over the ₹20,000 cap — set lifetime budget to ₹20,000 or less (try ₹3,500 for ${days} days).`
        : `Budget ${inr(c.budget)}/day × ${days} days = ${inr(total)}, over the ₹20,000 cap — lower it to ₹${Math.floor(20000 / days).toLocaleString('en-IN')}/day or less (try ₹500/day × 7 days = ₹3,500).`)
      : `Budget is ${inr(Math.round(perDay))}/day — too low to exit learning. Set at least ₹100/day (try ₹500/day × 7 days = ₹3,500, inside the ₹20,000 cap).`;
    const fixes: [boolean, string][] = [
      [microStepsDone[0][0], c.objective
        ? `Objective is ${c.objective} — switch to Sales for this purchase campaign.`
        : 'Pick the Sales objective first.'],
      [microStepsDone[0][1], budgetFix],
      [microStepsDone[0][2], 'Type a campaign name (3+ characters), e.g. "Festival Sale — Sales".'],
      [microStepsDone[0][3], 'Tap "Next: Ad set & audience" to build the audience.'],
      [microStepsDone[1][0], 'Type the ad set location, e.g. Coimbatore.'],
      [microStepsDone[1][1], `Interests: ${maxInterests}/2 — pick ${Math.max(0, 2 - maxInterests)} more interest${2 - maxInterests === 1 ? '' : 's'} (e.g. Ethnic wear + Instagram shopping)${ws.adsets.some(a => a.audience_type === 'interest') ? '' : '; switch Audience type to Interest targeting first'}.`],
      [microStepsDone[1][2], 'Placements: 0/1 — tick at least one placement, e.g. Instagram Reels or Facebook Feed.'],
      [microStepsDone[1][3], 'Pixel is OFF — tick "Pixel installed (website events)" so Sales can optimise for purchases.'],
      [microStepsDone[1][4], 'Tap "Next: Ad creative" to write the ad.'],
      [microStepsDone[2][0], `Primary text is ${maxPrimary}/15 characters — add ${Math.max(0, 15 - maxPrimary)} more, e.g. "Festival kurtis from ₹999 — COD available".`],
      [microStepsDone[2][1], 'Type a headline, e.g. "Festival Kurtis ₹999 Onwards".'],
      [microStepsDone[2][2], ws.ads.some(a => a.cta)
        ? 'Call to action is not Shop Now — switch it to Shop Now for this Sales campaign.'
        : 'Pick the Shop Now call to action.'],
      [microStepsDone[2][3], 'Type the destination URL the ad should open.'],
      [microStepsDone[2][4], 'Tap Publish (top right) to launch the simulated campaign.'],
      [microStepsDone[3][0], 'Tap Publish (top right) to launch the simulated campaign.'],
      [microStepsDone[3][1], 'Open Results in the Ads Manager menu to see delivery.'],
      [microStepsDone[3][2], 'Publish, then open Results and read ROAS and cost per result.'],
      [microStepsDone[4][0], 'Open A/B Test and tick "Run A/B test".'],
      [microStepsDone[4][1], `Ads: ${ws.ads.length}/2 — in Ads & Creative tap "+ Add ad variant" for variant B.`],
      [microStepsDone[4][2], `Ad ${incompleteAd + 1} primary text is ${ws.ads[incompleteAd]?.primary_text.trim().length ?? 0}/15 characters${ws.ads[incompleteAd]?.headline.trim() ? '' : ' and its headline is empty'} — both ads need a 15+ character hook + headline (change only the hook for Ad B).`],
      [microStepsDone[4][3], ws.published
        ? 'Open Results with the A/B test on and check the winner (lowest cost per result) in A/B Test.'
        : 'Publish with the A/B test on, then open Results to check the winner.'],
    ];
    const microFeedback = fixes.find(([d]) => !d)?.[1] ?? '';
    const microDone = microStepsDone.flat().filter(Boolean).length;
    emitScenarioProgress({ toolId: 'metalab', stepsDone: done,
      microStepsDone, microFeedback,
      detail: `${done.filter(Boolean).length}/5 done · micro ${microDone}/21 · objective ${ws.campaign.objective || 'not set'} · budget ₹${total.toLocaleString('en-IN')} · ads ${ws.ads.length} · ${ws.published ? `published, ROAS ${sim.agg.roas}x` : 'not published'} · A/B ${ws.ab_test.enabled ? 'on' : 'off'}` });
  }, [ws, guideTouched, guideVisited, resultsAfterPublish, resultsWithAb, actual]); // eslint-disable-line
  useEffect(() => {
    if (actual) return;
    api('/simulators/metalab/tasks/').then((d: any) => {
      if (d?.tasks?.length) { setTasks(d.tasks);
        setPassed(d.tasks.filter((t: Task) => t.status === 'passed').map((t: Task) => t.id)); }
    }).catch(() => {});
  }, []);
  const upd = (fn: (w: WS) => WS) => { setWs(w => fn(structuredClone(w))); setGrade(null); };
  const adset = ws.adsets[Math.min(selAdset, ws.adsets.length - 1)];
  const ad = ws.ads[Math.min(selAd, ws.ads.length - 1)];

  const publish = async () => {
    upd(w => { w.published = true; return w; });
    setSection('results');
    try { await post('/simulators/metalab/simulate/', { workspace: { ...ws, published: true } }); } catch {}
    setNotice(sim.crit.length ? 'Published in simulation — fix criticals to improve delivery.'
      : 'Campaign published (SIMULATED). Learning phase started.');
  };
  const gradeTask = async (t: Task) => {
    try {
      const g: Grade = await post('/simulators/metalab/tasks/grade/',
        { task_id: t.id, workspace: ws, attempt_id: `metalab-${t.id}-${Date.now()}` });
      setGrade(g);
      if (g.passed) setPassed(p => [...new Set([...p, t.id])]);
    } catch (e: any) { setNotice(e.message || 'Grade failed — backend offline?'); }
  };
  const menu = [['campaigns', 'Campaigns'], ['create', '1 · Campaign'],
    ['audiences', '2 · Ad Sets & Audiences'], ['creative', '3 · Ads & Creative'],
    ['abtest', 'A/B Test'], ['results', 'Results'], ['tasks', 'Student Tasks']];
  const statusOf = (t: Task) => passed.includes(t.id) ? 'passed'
    : t.id === 1 || passed.includes(t.id - 1) ? 'available' : 'locked';

  return <div className="metalab">
    <header className="mt-top">
      <div><strong>MetaLab</strong> Ads Manager <span className="mt-sim">SIMULATED</span>
        <div className="mt-sub">Module 7 · Meta Ads & Social Media Advertising · {scenario
          ? `${scenario.business.name} · ${scenario.business.city} · ${scenario.business.category}`
          : 'Kavya Clothing (fictional)'}</div></div>
      <div className="mt-top-r">
        {!scenario && <select value={ws.mode} onChange={e => upd(w => { w.mode = e.target.value as any; return w; })}>
          <option value="guided">Guided</option><option value="independent">Independent</option></select>}
        <button className="mt-create" data-guide="meta-create" data-guide-label="Tap + Create to start your campaign" onClick={() => setSection('create')}>+ Create</button>
        <button className="mt-publish" data-guide="meta-publish" data-guide-label="Publish your campaign here" onClick={publish}>Publish</button>
      </div>
    </header>
    {notice && <div className="mt-notice">{notice}</div>}
    <div className="mt-layout">
      <main className="mt-main">
        {section === 'campaigns' && <>
          <div className="mt-kpis">
            {[['Amount spent', inr(sim.agg.spend)], ['Reach', sim.agg.reach.toLocaleString('en-IN')],
              ['Impressions', sim.agg.impressions.toLocaleString('en-IN')],
              ['Results (purchases)', sim.agg.conversions], ['Cost / result', inr(sim.agg.cpa)],
              ['ROAS', sim.agg.roas + 'x'], ['CTR', sim.agg.ctr + '%'],
              ...(actual || !hasWork ? [] : [['Quality', sim.score + '/100']] as [string, string][])]
              .map(([k, v]) => <div key={k} className="mt-kpi"><span>{k}</span><strong>{v}</strong></div>)}
          </div>
          <div className="mt-card"><div className="mt-card-h"><h3>Campaigns</h3>
            <span>{ws.published ? '● Active (simulated)' : '○ Draft — not published'}</span></div>
            <div className="mt-table-wrap" tabIndex={0} aria-label="Table — scroll sideways for more columns"><table className="mt-table"><thead><tr><th>On/Off</th><th>Campaign</th><th>Objective</th>
              <th>Budget</th><th>Results</th><th>Reach</th><th>Impressions</th><th>CTR</th>
              <th>CPC</th><th>Amount spent</th></tr></thead>
              <tbody><tr>
                <td><button className={ws.published ? 'mt-toggle on' : 'mt-toggle'}
                  onClick={() => upd(w => { w.published = !w.published; return w; })}>
                  {ws.published ? 'ON' : 'OFF'}</button></td>
                <td><button className="mt-link" onClick={() => setSection('create')}>{ws.campaign.name}</button></td>
                <td>{ws.campaign.objective || '—'}</td>
                <td>{inr(ws.campaign.budget)}/{ws.campaign.budget_type === 'daily' ? 'day' : 'lifetime'}</td>
                <td>{sim.agg.conversions}</td><td>{sim.agg.reach.toLocaleString('en-IN')}</td>
                <td>{sim.agg.impressions.toLocaleString('en-IN')}</td><td>{sim.agg.ctr}%</td>
                <td>{inr(sim.agg.cpc)}</td><td>{inr(sim.agg.spend)}</td></tr></tbody></table></div>
            {!actual && <p className="mt-hint">Like real Ads Manager: Campaign → Ad set → Ad. Click + Create, build each level, Publish, read Results. Optimise by cost per result, not clicks.</p>}
          </div>
          {!actual && hasWork && sim.crit.length > 0 && <div className="mt-crit"><strong>Critical — fix before scaling</strong>
            {sim.crit.map(c => <div key={c.code}>• {c.detail}</div>)}</div>}
        </>}

        {section === 'create' && <div className="mt-card"><h3>1 · Campaign — choose objective</h3>
          <div className="mt-objectives" data-guide="meta-objective" data-guide-label="Choose your campaign objective">{OBJECTIVES.map(o =>
            <button key={o.id} className={ws.campaign.objective === o.id ? 'mt-obj sel' : 'mt-obj'}
              onClick={() => upd(w => { w.campaign.objective = o.id; return w; })}>
              <strong>{o.title}</strong><span>{o.detail}</span></button>)}</div>
          <label>Campaign name<input data-guide="meta-campaign-name" data-guide-label="Name your campaign" placeholder="e.g. Kavya Festival Sale — Sales" value={ws.campaign.name}
            onChange={e => upd(w => { w.campaign.name = e.target.value; return w; })} /></label>
          <div className="mt-grid2">
            <label>Budget type<select value={ws.campaign.budget_type}
              onChange={e => upd(w => { w.campaign.budget_type = e.target.value; return w; })}>
              <option value="daily">Daily budget</option><option value="lifetime">Lifetime budget</option></select></label>
            <label>Budget ₹<input data-guide="meta-budget" data-guide-label="Set budget: at least ₹100/day, total within ₹20,000" type="number" value={ws.campaign.budget}
              onChange={e => upd(w => { w.campaign.budget = +e.target.value; return w; })} /></label>
            <label>Days<input type="number" min={1} max={30} value={ws.campaign.days}
              onChange={e => upd(w => { w.campaign.days = +e.target.value; return w; })} /></label>
            <label className="mt-check"><input type="checkbox" checked={ws.campaign.cbo}
              onChange={e => upd(w => { w.campaign.cbo = e.target.checked; return w; })} />
              Advantage campaign budget (CBO)</label>
          </div>
          <p className="mt-hint">Total simulated spend: <strong>{inr(sim.totalBudget)}</strong>{actual ? '' : ' (cap ₹20,000). Sales objective needs pixel + purchase event in the ad set.'}</p>
          <button className="mt-next" data-guide="meta-next-audience" data-guide-label="Next: build your audience" onClick={() => setSection('audiences')}>Next: Ad set & audience →</button>
        </div>}

        {section === 'audiences' && adset && <div className="mt-card">
          <h3>2 · Ad sets & audiences</h3>
          <div className="mt-chips">{ws.adsets.map((a, i) =>
            <button key={i} className={i === selAdset ? 'mt-chip sel' : 'mt-chip'}
              onClick={() => setSelAdset(i)}>{a.name || `Ad set ${i + 1}`}</button>)}
            <button className="mt-chip" onClick={() => { upd(w => { w.adsets.push(
              blankAdset(scenario?.business.city || 'Coimbatore', 'lookalike')); return w; });
              setSelAdset(ws.adsets.length); }}>+ Lookalike</button>
            <button className="mt-chip" onClick={() => { upd(w => { w.adsets.push(
              blankAdset(scenario?.business.city || 'Coimbatore', 'retargeting')); return w; });
              setSelAdset(ws.adsets.length); }}>+ Retargeting</button>
          </div>
          <div className="mt-grid2">
            <label>Ad set name<input placeholder="e.g. Women 22-40 Interest" value={adset.name} onChange={e => upd(w => {
              w.adsets[selAdset].name = e.target.value; return w; })} /></label>
            <label data-guide={adset.audience_type !== 'interest' ? 'meta-interests' : undefined} data-guide-label={adset.audience_type !== 'interest' ? 'Switch to Interest targeting, then pick 2+ interests' : undefined}>Audience type<select value={adset.audience_type} onChange={e => upd(w => {
              w.adsets[selAdset].audience_type = e.target.value; return w; })}>
              <option value="interest">Interest targeting</option>
              <option value="lookalike">Lookalike audience</option>
              <option value="retargeting">Retargeting (custom audience)</option>
              <option value="broad">Broad / Advantage+</option></select></label>
            <label>Location<input data-guide="meta-location" data-guide-label="Set the ad set location" value={adset.location} onChange={e => upd(w => {
              w.adsets[selAdset].location = e.target.value; return w; })} /></label>
            <label>Gender<select value={adset.gender} onChange={e => upd(w => {
              w.adsets[selAdset].gender = e.target.value; return w; })}>
              <option value="women">Women</option><option value="men">Men</option>
              <option value="all">All</option></select></label>
            <label>Age min<input type="number" value={adset.age_min} onChange={e => upd(w => {
              w.adsets[selAdset].age_min = +e.target.value; return w; })} /></label>
            <label>Age max<input type="number" value={adset.age_max} onChange={e => upd(w => {
              w.adsets[selAdset].age_max = +e.target.value; return w; })} /></label>
          </div>
          {adset.audience_type === 'interest' && <>
            <label>Detailed targeting — search interests<input value={interestSearch}
              placeholder="Search interests…" onChange={e => setInterestSearch(e.target.value)} /></label>
            <div className="mt-chips" data-guide="meta-interests" data-guide-label="Pick at least 2 interests">{INTERESTS.filter(i =>
              i.toLowerCase().includes(interestSearch.toLowerCase())).map(i =>
              <button key={i} className={adset.interests.includes(i) ? 'mt-chip sel' : 'mt-chip'}
                onClick={() => upd(w => { const a = w.adsets[selAdset];
                  a.interests = a.interests.includes(i)
                    ? a.interests.filter(x => x !== i) : [...a.interests, i]; return w; })}>
                {adset.interests.includes(i) ? '✓ ' : '+ '}{i}</button>)}</div></>}
          {adset.audience_type === 'lookalike' && <div className="mt-grid2">
            <label>Source audience<select value={adset.lookalike_source} onChange={e => upd(w => {
              w.adsets[selAdset].lookalike_source = e.target.value; return w; })}>
              <option value="">Select source…</option><option>Purchasers 180 days</option>
              <option>Instagram engagers 365 days</option><option>Website visitors 180 days</option></select></label>
            <label>Lookalike % ({adset.lookalike_percent}%)
              <input type="range" min={1} max={5} value={adset.lookalike_percent}
                onChange={e => upd(w => { w.adsets[selAdset].lookalike_percent = +e.target.value; return w; })} />
              {!actual && <span className="mt-hint">1% = most similar, best quality</span>}</label></div>}
          {adset.audience_type === 'retargeting' && <label>Website visitors — last days
            <select value={adset.retarget_days} onChange={e => upd(w => {
              w.adsets[selAdset].retarget_days = +e.target.value; return w; })}>
              <option value={7}>7 days (hottest)</option><option value={30}>30 days</option>
              <option value={60}>60 days</option><option value={180}>180 days</option></select></label>}
          <label>Placements</label>
          <div className="mt-chips" data-guide="meta-placements" data-guide-label="Tick at least one placement">{PLACEMENTS.map(p =>
            <button key={p} className={adset.placements.includes(p) ? 'mt-chip sel' : 'mt-chip'}
              onClick={() => upd(w => { const a = w.adsets[selAdset];
                a.placements = a.placements.includes(p)
                  ? a.placements.filter(x => x !== p) : [...a.placements, p]; return w; })}>
              {adset.placements.includes(p) ? '✓ ' : ''}{p}</button>)}</div>
          <div className="mt-grid2">
            <label>Optimisation event<select value={adset.optimization_event}
              onChange={e => upd(w => { w.adsets[selAdset].optimization_event = e.target.value; return w; })}>
              <option value="purchase">Purchase</option><option value="lead">Lead</option>
              <option value="link_click">Link click</option></select></label>
            <label className="mt-check" data-guide="meta-pixel" data-guide-label="Turn the pixel on for purchase tracking"><input type="checkbox" checked={adset.pixel}
              onChange={e => upd(w => { w.adsets[selAdset].pixel = e.target.checked; return w; })} />
              Pixel installed (website events)</label>
          </div>
          <div className="mt-gauge"><span>Audience definition</span>
            <div className="mt-gauge-bar"><div style={{ width:
              Math.min(100, audienceSize(adset) / 10000) + '%' }} /></div>
            <strong>{audienceSize(adset).toLocaleString('en-IN')} people</strong>
            {!actual && <span className="mt-hint">{audienceSize(adset) < 50000 && adset.audience_type !== 'retargeting'
              ? 'Too narrow — widen age/location' : 'Broad enough to deliver'}</span>}</div>
          <button className="mt-next" data-guide="meta-next-creative" data-guide-label="Next: write your ad creative" onClick={() => setSection('creative')}>Next: Ad creative →</button>
        </div>}

        {section === 'creative' && ad && <div className="mt-creative-wrap">
          <div className="mt-card"><h3>3 · Ads & creative</h3>
            <div className="mt-chips">{ws.ads.map((a, i) =>
              <button key={i} className={i === selAd ? 'mt-chip sel' : 'mt-chip'}
                onClick={() => setSelAd(i)}>{a.name || `Ad ${i + 1}`}</button>)}
              <button className="mt-chip" data-guide="meta-add-ad" data-guide-label="Add a second ad variant for the A/B test" onClick={() => { upd(w => { w.ads.push(blankAd()); return w; });
                setSelAd(ws.ads.length); }}>+ Add ad variant</button></div>
            <label>Ad name<input value={ad.name} onChange={e => upd(w => {
              w.ads[selAd].name = e.target.value; return w; })} /></label>
            <label>Format<select value={ad.format} onChange={e => upd(w => {
              w.ads[selAd].format = e.target.value; return w; })}>
              <option value="image">Single image</option><option value="video">Video / Reel</option>
              <option value="carousel">Carousel</option></select></label>
            <label>Primary text (hook first line)<textarea data-guide="meta-primary-text" data-guide-label="Write primary text: 15+ characters, hook first" rows={3} placeholder="e.g. Festival kurtis from ₹999 — soft cotton, COD available" value={ad.primary_text}
              onChange={e => upd(w => { w.ads[selAd].primary_text = e.target.value; return w; })} /></label>
            <label>Headline<input data-guide="meta-headline" data-guide-label="Write the ad headline" placeholder="e.g. Festival Kurtis ₹999 Onwards" value={ad.headline} onChange={e => upd(w => {
              w.ads[selAd].headline = e.target.value; return w; })} /></label>
            <label>Description<input value={ad.description} onChange={e => upd(w => {
              w.ads[selAd].description = e.target.value; return w; })} /></label>
            <div className="mt-grid2">
              <label>Call to action<select data-guide="meta-cta" data-guide-label="Pick a call to action, e.g. Shop Now" value={ad.cta} onChange={e => upd(w => {
                w.ads[selAd].cta = e.target.value; return w; })}>
                <option value="">Select…</option>{CTAS.map(c => <option key={c}>{c}</option>)}</select></label>
              <label>Destination URL<input data-guide="meta-url" data-guide-label="Type the destination URL" value={ad.url} onChange={e => upd(w => {
                w.ads[selAd].url = e.target.value; return w; })} /></label>
            </div>
            <label className="mt-check"><input type="checkbox" checked={ad.utm}
              onChange={e => upd(w => { w.ads[selAd].utm = e.target.checked; return w; })} />
              Add UTM parameters (verify in GA4)</label>
            {!actual && (ad.primary_text.trim() || ad.headline.trim()) && <p className="mt-hint">Creative quality {creativeQuality(ad)}/100. No guaranteed/miracle claims — real ads get rejected.</p>}
            <button className="mt-next" onClick={() => setSection('abtest')}>Next: A/B test →</button>
          </div>
          <div className="mt-phone"><div className="mt-phone-h">{scenario ? scenario.business.name : 'kavya.clothing'} · Sponsored</div>
            <div className="mt-phone-text">{ad.primary_text || 'Primary text…'}</div>
            <div className={'mt-phone-media ' + ad.format}>
              {ad.format === 'video' ? '▶ Reel creative' : ad.format === 'carousel'
                ? '▦ Carousel · 5 cards' : '▣ Image creative'}</div>
            <div className="mt-phone-foot"><div><strong>{ad.headline || 'Headline'}</strong>
              <span>{ad.description}</span></div>
              <button>{ad.cta}</button></div>
            <div className="mt-phone-actions">♡ Like&nbsp;&nbsp;💬 Comment&nbsp;&nbsp;↗ Share</div>
          </div>
        </div>}

        {section === 'abtest' && <div className="mt-card"><h3>A/B test</h3>
          <label className="mt-check" data-guide="meta-ab-toggle" data-guide-label="Turn the A/B test on"><input type="checkbox" checked={ws.ab_test.enabled}
            onChange={e => upd(w => { w.ab_test.enabled = e.target.checked; return w; })} />
            Run A/B test</label>
          <div className="mt-grid2">
            <label>Variable (one only)<select value={ws.ab_test.variable}
              onChange={e => upd(w => { w.ab_test.variable = e.target.value; return w; })}>
              <option value="creative">Creative</option><option value="audience">Audience</option></select></label>
            <label>Winner metric<select value={ws.ab_test.winner_metric}
              onChange={e => upd(w => { w.ab_test.winner_metric = e.target.value; return w; })}>
              <option value="cpa">Cost per result (CPA)</option><option value="ctr">CTR</option>
              <option value="roas">ROAS</option></select></label>
            <label>Split A/B ({ws.ab_test.split}/{100 - ws.ab_test.split})
              <input type="range" min={20} max={80} step={10} value={ws.ab_test.split}
                onChange={e => upd(w => { w.ab_test.split = +e.target.value; return w; })} /></label>
          </div>
          {ws.ab_test.enabled && !ws.published && <p className="mt-hint">A/B test is set up — publish the campaign to run it and see the winner. No results before you publish.</p>}
          {ws.ab_test.enabled && ws.published && <div className="mt-ab">
            <div><strong>Variant A</strong><span>CTR {sim.agg.ctr}% · CPA {inr(sim.agg.cpa)}</span></div>
            <div className="win"><strong>Variant B ★ Winner</strong>
              <span>CTR {(sim.agg.ctr * 1.28).toFixed(2)}% · CPA {inr(sim.agg.cpa * 0.82)}</span></div>
            {!actual && <p className="mt-hint">After publishing: move budget to B, keep A record. Test one variable at a time.</p>}</div>}
          <button className="mt-publish big" onClick={publish}>Publish campaign</button>
        </div>}

        {section === 'results' && <>
          <div className="mt-kpis">
            {[['Results', sim.agg.conversions + ' purchases'], ['Cost / result', inr(sim.agg.cpa)],
              ['ROAS', sim.agg.roas + 'x'], ['Revenue', inr(sim.agg.revenue)],
              ['Reach', sim.agg.reach.toLocaleString('en-IN')], ['Frequency', sim.agg.frequency],
              ['CTR', sim.agg.ctr + '%'], ['CPC', inr(sim.agg.cpc)]]
              .map(([k, v]) => <div key={k} className="mt-kpi"><span>{k}</span><strong>{v}</strong></div>)}
          </div>
          <div className="mt-card"><h3>Ad set breakdown</h3>
            <div className="mt-table-wrap" tabIndex={0} aria-label="Table — scroll sideways for more columns"><table className="mt-table"><thead><tr><th>Ad set</th><th>Audience</th><th>Delivery</th>
              <th>Reach</th><th>Impressions</th><th>CTR</th><th>Results</th><th>CPA</th>
              <th>ROAS</th><th>Spent</th></tr></thead><tbody>
              {sim.rows.map(r => <tr key={r.name}><td>{r.name}</td><td>{r.audience_type}</td>
                <td>{r.learning}</td><td>{r.reach.toLocaleString('en-IN')}</td>
                <td>{r.impressions.toLocaleString('en-IN')}</td><td>{r.ctr}%</td>
                <td>{r.conversions}</td><td>{inr(r.cpa)}</td><td>{r.roas}x</td>
                <td>{inr(r.spend)}</td></tr>)}</tbody></table></div>
            <h4>Daily conversions (learning curve)</h4>
            <div className="mt-bars">{Array.from({ length: ws.campaign.days }, (_, d) => {
              const v = sim.agg.conversions / ws.campaign.days * (0.75 + 0.5 * (1 - Math.exp(-(d + 1) / 3)));
              return <div key={d} className="mt-bar-wrap">
                <div className="mt-bar" style={{ height: Math.max(6, v * 4) + 'px' }} />
                <span>D{d + 1}</span></div>; })}</div>
            {!actual && <p className="mt-hint">Retargeting usually lowest CPA, lookalike scales, interest finds new buyers.
              Frequency above 3 = refresh creative. Scale winner 20% steps.</p>}
          </div>
          {!actual && hasWork && sim.crit.length > 0 && <div className="mt-crit"><strong>Critical</strong>
            {sim.crit.map(c => <div key={c.code}>• {c.detail}</div>)}</div>}
        </>}

        {section === 'tasks' && <div className="mt-card"><h3>Student tasks — Module 7</h3>
          {tasks.map(t => { const st = statusOf(t); return <div key={t.id} className="mt-task">
            <div><strong>{t.id}. {t.title}</strong> <span className="mt-xp">{t.xp} XP</span>
              <span className={'mt-status ' + st}>{st}</span>
              <p>{t.brief}</p><p className="mt-hint">{t.criteria.join(' · ')}</p></div>
            <button disabled={st === 'locked'} onClick={() => gradeTask(t)}>Check my work</button>
          </div>; })}
          {grade && <div className={grade.passed ? 'mt-grade pass' : 'mt-grade'}>
            <strong>{grade.passed ? `Passed +${grade.xp} XP` : 'Not yet'} · Quality {grade.quality_score}/100</strong>
            {grade.criteria.map(c => <div key={c.label}>{c.met ? '✓' : '✗'} {c.label}:
              target {c.target}, achieved {String(c.achieved)} {!c.met && <em>— {c.hint}</em>}</div>)}
            {grade.critical_failures.map(c => <div key={c.code}>⚠ {c.detail}</div>)}
            {grade.feedback.map((f, i) => <p key={i} className="mt-hint">{f}</p>)}
          </div>}
        </div>}
      </main>

      <aside className="mt-side">
        <div className="mt-side-title">Ads Manager</div>
        {menu.filter(([id]) => !actual || id !== 'tasks').map(([id, label]) =>
          <button key={id} data-guide={id === 'results' ? 'meta-results' : undefined} data-guide-label={id === 'results' ? 'Open Results and read ROAS' : undefined} className={section === id ? 'mt-menu sel' : 'mt-menu'}
            onClick={() => setSection(id)}>{label}</button>)}
        {!actual && hasWork && <div className="mt-score"><span>Quality score</span><strong>{sim.score}/100</strong>
          {Object.entries(sim.parts).map(([k, v]) =>
            <div key={k} className="mt-part"><span>{k.replace('_', ' ')}</span><b>{v}</b></div>)}
          <span>ROAS {sim.agg.roas}x · CPA {inr(sim.agg.cpa)}</span>
          <span>{sim.crit.length} critical failure(s)</span></div>}
      </aside>
    </div>
  </div>;
}
