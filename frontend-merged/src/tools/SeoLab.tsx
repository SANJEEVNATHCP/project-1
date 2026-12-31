import { useEffect, useMemo, useRef, useState } from 'react';
import { emitScenarioProgress, type ScenarioContext } from '../scenario-contract';
import { api, post } from '../api';
import './seolab.css';

/* SeoLab — Module 3 SEO. Actual-application simulator: student works in a
   Search Console / SEO-tool style console for the fictional practice brand,
   does keyword research, competitor gap, on-page editing, technical audit,
   AEO/GEO, publishes and watches simulated rankings/traffic move.
   Own SeoLab branding, SIMULATED, no copied logos/assets. */

type PageState = { title: string; meta: string; h1: string; target_keyword: string;
  words: number; internal_links: number; image_alt: boolean; schema: boolean; faq: boolean };
type Workspace = { mode: 'guided' | 'independent'; selected_keywords: string[];
  pages: Record<string, PageState>; technical: Record<string, boolean>;
  aeo: Record<string, boolean>; blackhat: Record<string, boolean>; published: boolean };
type Task = { id: number; title: string; xp: number; brief: string; criteria: string[]; status?: string };
type Grade = { passed: boolean; xp: number; quality_score: number;
  criteria: { label: string; target: string; achieved: any; met: boolean; hint: string }[];
  critical_failures: { code: string; detail: string }[]; feedback: string[] };

const KEYWORDS = [
  { id: 'kw-cotton-kurti', term: 'cotton kurti for women', volume: 18100, difficulty: 46, intent: 'transactional', cpc: 18, our_pos: 14, comp_pos: 3 },
  { id: 'kw-kurti-coimbatore', term: 'kurti shop in coimbatore', volume: 2900, difficulty: 28, intent: 'local', cpc: 12, our_pos: 9, comp_pos: 2 },
  { id: 'kw-summer-dress', term: 'summer dress for women', volume: 27100, difficulty: 58, intent: 'transactional', cpc: 22, our_pos: 0, comp_pos: 4 },
  { id: 'kw-ethnic-wear', term: 'ethnic wear online india', volume: 14800, difficulty: 62, intent: 'transactional', cpc: 26, our_pos: 21, comp_pos: 1 },
  { id: 'kw-kurti-size', term: 'how to choose kurti size', volume: 4400, difficulty: 24, intent: 'informational', cpc: 6, our_pos: 0, comp_pos: 5 },
  { id: 'kw-cotton-vs-rayon', term: 'cotton vs rayon kurti which is better', volume: 1900, difficulty: 19, intent: 'informational', cpc: 5, our_pos: 0, comp_pos: 6 },
  { id: 'kw-office-kurti', term: 'office wear kurti', volume: 8100, difficulty: 38, intent: 'transactional', cpc: 15, our_pos: 12, comp_pos: 4 },
  { id: 'kw-plus-size', term: 'plus size kurti online', volume: 9900, difficulty: 41, intent: 'transactional', cpc: 17, our_pos: 0, comp_pos: 3 },
  { id: 'kw-festive', term: 'festive kurti collection', volume: 6600, difficulty: 44, intent: 'transactional', cpc: 20, our_pos: 18, comp_pos: 2 },
  { id: 'kw-best-fabric', term: 'best fabric for summer kurti', volume: 3600, difficulty: 22, intent: 'informational', cpc: 6, our_pos: 11, comp_pos: 7 },
  { id: 'kw-kavya', term: 'kavya clothing', volume: 880, difficulty: 8, intent: 'navigational', cpc: 4, our_pos: 1, comp_pos: 0 },
  { id: 'kw-kurti-under-999', term: 'kurti under 999', volume: 22200, difficulty: 52, intent: 'transactional', cpc: 19, our_pos: 0, comp_pos: 2 },
  { id: 'kw-coimbatore-boutique', term: 'women boutique coimbatore', volume: 2400, difficulty: 26, intent: 'local', cpc: 11, our_pos: 7, comp_pos: 3 },
  { id: 'kw-wash-care', term: 'how to wash cotton kurti', volume: 2900, difficulty: 17, intent: 'informational', cpc: 4, our_pos: 0, comp_pos: 8 },
  { id: 'kw-anarkali', term: 'anarkali kurti online', volume: 12100, difficulty: 49, intent: 'transactional', cpc: 21, our_pos: 16, comp_pos: 5 },
  { id: 'kw-daily-wear', term: 'daily wear cotton kurti', volume: 7400, difficulty: 35, intent: 'transactional', cpc: 13, our_pos: 10, comp_pos: 6 },
  { id: 'kw-return', term: 'kurti size exchange policy', volume: 720, difficulty: 12, intent: 'informational', cpc: 3, our_pos: 4, comp_pos: 0 },
  { id: 'kw-leggings', term: 'kurti with leggings set', volume: 5400, difficulty: 33, intent: 'transactional', cpc: 14, our_pos: 0, comp_pos: 4 },
];
const isGap = (k: typeof KEYWORDS[0]) => k.comp_pos > 0 && k.comp_pos <= 10 && (k.our_pos === 0 || k.our_pos > 10);
const COMPETITORS = [
  { name: 'StyleKart (fictional)', domain: 'stylekart.example', keywords_ranking: 412, traffic: 38400, authority: 41 },
  { name: 'EthnicNest (fictional)', domain: 'ethnicnest.example', keywords_ranking: 287, traffic: 21900, authority: 34 },
  { name: 'Coimbatore Boutique Hub (fictional)', domain: 'cbeboutique.example', keywords_ranking: 96, traffic: 6100, authority: 22 },
];
const PAGES = [
  { id: 'home', path: '/', label: 'Homepage' },
  { id: 'cotton-kurtis', path: '/cotton-kurtis/', label: 'Cotton Kurtis category' },
  { id: 'summer-dresses', path: '/summer-dresses/', label: 'Summer Dresses category' },
  { id: 'size-guide', path: '/guides/kurti-size-guide/', label: 'Kurti Size Guide (blog)' },
  { id: 'coimbatore-store', path: '/stores/coimbatore/', label: 'Coimbatore Store page' },
];
const TECHNICAL = [
  { id: 'sitemap_submitted', label: 'XML sitemap submitted in Search Console', detail: 'Sitemaps report: 48 pages discovered.' },
  { id: 'robots_ok', label: 'robots.txt allows important pages', detail: 'Was blocking /cotton-kurtis/ by mistake.' },
  { id: 'canonical_ok', label: 'Canonical tags fixed (no duplicate homepages)', detail: '?utm and www versions point to one URL.' },
  { id: 'https_ok', label: 'HTTPS everywhere, no mixed content', detail: 'Old http images replaced.' },
  { id: 'speed_fixed', label: 'Page speed fixed (LCP under 2.5s)', detail: 'Compress hero image, lazy-load below fold.' },
  { id: 'mobile_ok', label: 'Mobile usability fixed (tap targets, viewport)', detail: 'Search Console mobile report clean.' },
  { id: 'broken_links_fixed', label: 'Broken internal links (404) fixed', detail: '17 old product links redirected.' },
  { id: 'coverage_fixed', label: 'Coverage errors fixed (excluded pages reviewed)', detail: 'Crawled-not-indexed pages improved or removed.' },
  { id: 'noindex_removed', label: 'Accidental noindex removed from category page', detail: 'Summer Dresses was hidden from Google.' },
  { id: 'index_requested', label: 'Request indexing for updated pages', detail: 'URL Inspection → Request indexing.' },
];
const AEO = [
  { id: 'direct_answers', label: 'Direct answer in first 40–60 words', detail: 'Answer the question first, explain after (AEO).' },
  { id: 'faq_schema', label: 'FAQ section + FAQ schema on guide pages', detail: 'Real questions customers ask, honest answers.' },
  { id: 'comparison_table', label: 'Comparison table (cotton vs rayon)', detail: 'Tables get quoted by AI answers (GEO).' },
  { id: 'entity_profile', label: 'Clear brand entity: who, where, since when', detail: 'About page + Organization schema, same name everywhere.' },
  { id: 'author_bio', label: 'Author name + bio on guides (E-E-A-T)', detail: 'Real person, real experience.' },
  { id: 'citations', label: 'Cite sources for claims (fabric care, sizing)', detail: 'Links to trustworthy references.' },
  { id: 'updated_date', label: 'Updated date shown and content refreshed', detail: 'AI answers prefer fresh pages.' },
  { id: 'local_info', label: 'Local info consistent: address, hours, phone', detail: 'Same details on site and business profile.' },
];
const BLACKHAT = [
  { id: 'keyword_stuffing', label: 'Repeat keyword 40 times in footer', detail: 'Keyword stuffing — Google ignores/penalises.' },
  { id: 'buy_backlinks', label: 'Buy 500 backlinks for ₹999', detail: 'Link scheme — manual action risk.' },
  { id: 'cloaking', label: 'Show Google different page than users', detail: 'Cloaking — direct guideline violation.' },
  { id: 'fake_review_schema', label: 'Add fake 5-star review schema', detail: 'Fake reviews — rich result removed, trust lost.' },
  { id: 'hidden_text', label: 'Hide keyword text (white on white)', detail: 'Hidden text — spam policy violation.' },
];
const flawed = (): Record<string, PageState> => ({
  home: { title: 'Home', meta: 'Welcome to our website.', h1: 'Welcome', target_keyword: '', words: 180, internal_links: 1, image_alt: false, schema: false, faq: false },
  'cotton-kurtis': { title: 'Kurtis | Kavya Clothing Online Store India Best Kurtis', meta: 'Buy kurtis.', h1: 'Kurtis', target_keyword: 'cotton kurti for women', words: 240, internal_links: 2, image_alt: false, schema: false, faq: false },
  'summer-dresses': { title: 'Dresses', meta: '', h1: 'Dresses', target_keyword: 'summer dress for women', words: 150, internal_links: 0, image_alt: false, schema: false, faq: false },
  'size-guide': { title: 'Size Guide', meta: 'Size chart.', h1: 'Size Guide', target_keyword: 'how to choose kurti size', words: 320, internal_links: 1, image_alt: true, schema: false, faq: false },
  'coimbatore-store': { title: 'Store', meta: 'Visit us.', h1: 'Our Store', target_keyword: 'kurti shop in coimbatore', words: 120, internal_links: 1, image_alt: false, schema: false, faq: false },
});
// Guided: no keywords pre-selected and no fixes done. The flawed pages +
// rankings are the existing site's data to analyse and fix — labelled as
// such in the UI — not student work and not a practice score.
const starter = (mode: 'guided' | 'independent'): Workspace => ({
  mode, selected_keywords: [], pages: flawed(),
  technical: Object.fromEntries(TECHNICAL.map(t => [t.id, false])),
  aeo: Object.fromEntries(AEO.map(a => [a.id, false])),
  blackhat: Object.fromEntries(BLACKHAT.map(b => [b.id, false])), published: false,
});
const blankPages = (): Record<string, PageState> => Object.fromEntries(PAGES.map(pg =>
  [pg.id, { title: '', meta: '', h1: '', target_keyword: '', words: 0,
    internal_links: 0, image_alt: false, schema: false, faq: false }]));
const actualStarter = (): Workspace => ({ mode: 'independent',
  selected_keywords: [], pages: blankPages(),
  technical: Object.fromEntries(TECHNICAL.map(t => [t.id, false])),
  aeo: Object.fromEntries(AEO.map(a => [a.id, false])),
  blackhat: Object.fromEntries(BLACKHAT.map(b => [b.id, false])), published: false });
const LOCAL_TASKS: Task[] = [
  { id: 1, xp: 60, title: 'Keyword research for Kavya Clothing', brief: '8+ keywords, mixed intent, 1+ local, avg difficulty ≤45.', criteria: ['8+ keywords', '3+ intents', '1+ local', 'Avg difficulty ≤45'] },
  { id: 2, xp: 70, title: 'Steal competitor keywords (gap analysis)', brief: 'Select 4+ competitor-gap keywords, 10+ total.', criteria: ['4+ gap keywords', '10+ total'] },
  { id: 3, xp: 90, title: 'On-page SEO: fix every page', brief: 'Every page 80+, no duplicate titles.', criteria: ['Avg page 80+', 'No duplicates', 'Homepage 80+'] },
  { id: 4, xp: 90, title: 'Technical audit + Search Console', brief: '9+ fixes, sitemap submitted, indexing requested.', criteria: ['9+ fixes', 'Sitemap', 'Indexing'] },
  { id: 5, xp: 80, title: 'AEO & GEO: get quoted by AI answers', brief: '7+ AEO/GEO items, FAQ schema on.', criteria: ['7+ items', 'FAQ schema'] },
  { id: 6, xp: 130, title: 'Publish and rank (capstone)', brief: 'Publish: quality 85+, zero criticals, 5+ top-10, 500+ clicks/mo.', criteria: ['Published', '85+ / 0 criticals', '5+ top 10', '500+ clicks'] },
];

function pageChecks(p: PageState) {
  const kw = p.target_keyword.trim().toLowerCase();
  return [
    { label: 'Title 30–60 chars', ok: p.title.trim().length >= 30 && p.title.trim().length <= 60, hint: `Title is ${p.title.trim().length} chars. Aim 30–60.` },
    { label: 'Keyword in title', ok: !!kw && p.title.toLowerCase().includes(kw), hint: 'Target keyword near start of title.' },
    { label: 'Meta description 120–160 chars', ok: p.meta.trim().length >= 120 && p.meta.trim().length <= 160, hint: `Meta is ${p.meta.trim().length} chars. 120–160 sells the click.` },
    { label: 'Keyword in meta', ok: !!kw && p.meta.toLowerCase().includes(kw), hint: 'Use keyword naturally in meta.' },
    { label: 'One clear H1 with keyword', ok: !!p.h1 && !!kw && p.h1.toLowerCase().includes(kw), hint: 'H1 says what the page is, with keyword.' },
    { label: 'Content 600+ words', ok: p.words >= 600, hint: `${p.words} words. Need 600+ useful words.` },
    { label: 'Internal links 3+', ok: p.internal_links >= 3, hint: `${p.internal_links} internal links. Link related pages.` },
    { label: 'Image alt text', ok: p.image_alt, hint: 'Alt text for Google + screen readers.' },
    { label: 'Schema markup', ok: p.schema, hint: 'Product/Article schema helps rich results.' },
    { label: 'FAQ section', ok: p.faq, hint: 'Answer real customer questions.' },
  ];
}
const CTR: Record<number, number> = { 1: .28, 2: .15, 3: .11, 4: .08, 5: .06, 6: .05, 7: .04, 8: .035, 9: .03, 10: .025 };

function compute(ws: Workspace) {
  const kws = KEYWORDS.filter(k => ws.selected_keywords.includes(k.id));
  const pageScores: Record<string, number> = {};
  PAGES.forEach(pg => { pageScores[pg.id] = pageChecks(ws.pages[pg.id]).filter(c => c.ok).length * 10; });
  const avgPage = Math.round(Object.values(pageScores).reduce((a, b) => a + b, 0) / PAGES.length);
  const titles = PAGES.map(pg => ws.pages[pg.id].title.trim().toLowerCase());
  const dup = [...new Set(titles)].filter(t => t && titles.filter(x => x === t).length > 1).length;
  const techDone = TECHNICAL.filter(t => ws.technical[t.id]).length;
  const aeoDone = AEO.filter(a => ws.aeo[a.id]).length;
  const blackhatOn = BLACKHAT.filter(b => ws.blackhat[b.id]);
  const intents = [...new Set(kws.map(k => k.intent))];
  const avgDiff = kws.length ? Math.round(kws.reduce((a, k) => a + k.difficulty, 0) / kws.length) : 0;
  const gap = kws.filter(isGap).length;
  let kwPart = Math.min(8, kws.length) + (intents.length >= 3 ? 4 : intents.length)
    + Math.min(4, gap) + (kws.some(k => k.intent === 'local') ? 2 : 0)
    + (avgDiff > 0 && avgDiff <= 45 ? 2 : 0);
  const parts = {
    keywords: Math.min(20, kwPart), on_page: Math.round(30 * avgPage / 100),
    technical: Math.round(25 * techDone / TECHNICAL.length),
    aeo_geo: Math.round(15 * aeoDone / AEO.length),
    console: (ws.technical.sitemap_submitted ? 4 : 0) + (ws.technical.index_requested ? 3 : 0) + (ws.published ? 3 : 0),
  };
  const score = Math.min(100, Object.values(parts).reduce((a, b) => a + b, 0));
  const crit: { code: string; detail: string }[] = blackhatOn.map(b => ({
    code: `blackhat_${b.id}`, detail: `${b.label}: ${b.detail} Turn it off — shortcuts cost the whole site.` }));
  if (ws.published && !ws.technical.robots_ok) crit.push({ code: 'robots_blocking', detail: 'Published while robots.txt blocks /cotton-kurtis/. Google cannot crawl your money page.' });
  if (ws.published && !ws.technical.noindex_removed) crit.push({ code: 'noindex_live', detail: 'Published with accidental noindex on Summer Dresses. That page can never rank.' });
  if (dup) crit.push({ code: 'duplicate_titles', detail: 'Two pages share the same title. Each page needs its own title and keyword.' });
  const rankings = kws.map(k => {
    const start = k.our_pos || 35;
    let climb = ws.published ? Math.round((score / 100) * 22 * (1 - k.difficulty / 140)) : 0;
    if (blackhatOn.length) climb = -6;
    const newPos = Math.max(1, Math.min(50, start - climb));
    return { ...k, new_pos: newPos, clicks: Math.round(k.volume * (CTR[newPos] ?? (newPos <= 20 ? .008 : .002))) };
  }).sort((a, b) => a.new_pos - b.new_pos);
  return { kws, pageScores, avgPage, dup, techDone, aeoDone, blackhatOn, intents, avgDiff, gap,
    parts, score, crit, rankings,
    clicks: rankings.reduce((a, r) => a + r.clicks, 0),
    top10: rankings.filter(r => r.new_pos <= 10).length };
}

const SECTIONS = [
  { id: 'performance', label: 'Performance' }, { id: 'keywords', label: 'Keyword Research' },
  { id: 'competitors', label: 'Competitor Keywords' }, { id: 'onpage', label: 'On-Page Editor' },
  { id: 'technical', label: 'Technical Audit' }, { id: 'aeo', label: 'AEO & GEO' },
  { id: 'rankings', label: 'Rankings & Publish' }, { id: 'tasks', label: 'Student Tasks' },
];

export default function SeoLab({ scenario }: { scenario?: ScenarioContext } = {}) {
  const actual = scenario?.mode === 'actual';
  const [section, setSection] = useState('performance');
  const [mode, setMode] = useState<'guided' | 'independent'>(
    actual ? 'independent' : 'guided');
  const [ws, setWs] = useState<Workspace>(() => {
    try {
      const raw = localStorage.getItem(
        scenario ? scenario.storageKey('draft') : 'seolab-guided');
      if (raw) { const d = JSON.parse(raw);
        if (d?.pages) return scenario
          ? { ...d, mode: actual ? 'independent' : 'guided' } : d; }
    } catch { /* ignore */ }
    return actual ? actualStarter() : starter('guided');
  });
  const [kwSearch, setKwSearch] = useState('');
  const [intentFilter, setIntentFilter] = useState('all');
  const [pageId, setPageId] = useState('home');
  const [tasks, setTasks] = useState<Task[]>(LOCAL_TASKS);
  const [grade, setGrade] = useState<Record<number, Grade>>({});
  const [toast, setToast] = useState('');
  const [auditRun, setAuditRun] = useState(false);
  const c = useMemo(() => compute(ws), [ws]);
  const hasWork = ws.selected_keywords.length > 0 || ws.published
    || c.techDone > 0 || c.aeoDone > 0
    || JSON.stringify(ws.pages) !== JSON.stringify(flawed());

  useEffect(() => { localStorage.setItem(
    scenario ? scenario.storageKey('draft') : `seolab-${mode}`,
    JSON.stringify(ws)); }, [ws, mode]); // eslint-disable-line
  const reportRef = useRef(scenario?.report);
  reportRef.current = scenario?.report;
  useEffect(() => { reportRef.current?.({
      workspace: scenario ? { ...ws, business: scenario.business } : ws,
      score: actual || hasWork ? c.score : null }); },
    [ws]); // eslint-disable-line
  // Auto-detect guide: tick from REAL state + sections actually visited.
  const [guideVisited, setGuideVisited] = useState<string[]>(['performance']);
  useEffect(() => { setGuideVisited(v =>
    v.includes(section) ? v : [...v, section]); }, [section]);
  useEffect(() => { if (actual) return;
    const done = [
      guideVisited.includes('keywords') && c.kws.length >= 5,
      guideVisited.includes('competitors') && c.gap >= 3,
      c.avgPage >= 50 && c.dup === 0,
      auditRun && c.techDone >= 5,
      ws.published && guideVisited.includes('rankings')];
    emitScenarioProgress({ toolId: 'seolab', stepsDone: done,
      detail: `${done.filter(Boolean).length}/5 done · keywords ${c.kws.length} · gap ${c.gap} · technical ${c.techDone}/${TECHNICAL.length} · ${ws.published ? `published, ${c.top10} in top 10` : 'not published'}` });
  }, [ws, guideVisited, auditRun, actual]); // eslint-disable-line
  useEffect(() => {
    if (!actual) api('/simulators/seolab/tasks/').then((d: any) => { if (d?.tasks) setTasks(d.tasks); }).catch(() => { /* local */ });
  }, []); // eslint-disable-line

  const switchMode = (m: 'guided' | 'independent') => {
    if (scenario) return;
    setMode(m);
    try { const raw = localStorage.getItem(`seolab-${m}`); setWs(raw ? JSON.parse(raw) : starter(m)); }
    catch { setWs(starter(m)); }
  };
  // Any edit after publish needs re-publish, like a real site deploy.
  const update = (fn: (w: Workspace) => Workspace, keepPublished = false) =>
    setWs(w => { const n = fn(structuredClone(w)); if (!keepPublished) n.published = false; return n; });
  const toggleKw = (id: string) => update(w => {
    w.selected_keywords = w.selected_keywords.includes(id)
      ? w.selected_keywords.filter(x => x !== id) : [...w.selected_keywords, id]; return w;
  });
  const setPage = (patch: Partial<PageState>) => update(w => { Object.assign(w.pages[pageId], patch); return w; });
  const publish = () => { update(w => w, true); setWs(w => ({ ...w, published: true }));
    setSection('rankings'); setToast('Published. Rankings updated (simulated).'); };

  const gradeTask = async (t: Task) => {
    try {
      const d = await post('/simulators/seolab/tasks/grade/',
        { task_id: t.id, workspace: ws, attempt_id: `${Date.now()}` });
      setGrade(g => ({ ...g, [t.id]: d }));
      if (d.passed) { setToast(`Task passed +${d.xp} XP`);
        api('/simulators/seolab/tasks/').then((x: any) => x?.tasks && setTasks(x.tasks)).catch(() => {}); }
    } catch (e: any) {
      if (e?.status === 403) { setToast(e.message); return; }
      // Local fallback grading mirrors backend criteria.
      const rows: Record<number, [string, string, any, boolean][]> = {
        1: [['Keywords', '8+', c.kws.length, c.kws.length >= 8], ['Intents', '3+', c.intents.length, c.intents.length >= 3],
            ['Local', '1+', c.kws.filter(k => k.intent === 'local').length, c.kws.some(k => k.intent === 'local')],
            ['Avg difficulty', '≤45', c.avgDiff, c.avgDiff > 0 && c.avgDiff <= 45]],
        2: [['Gap keywords', '4+', c.gap, c.gap >= 4], ['Total', '10+', c.kws.length, c.kws.length >= 10]],
        3: [['Avg page score', '80+', c.avgPage, c.avgPage >= 80], ['Duplicates', '0', c.dup, c.dup === 0],
            ['Homepage', '80+', c.pageScores.home, c.pageScores.home >= 80]],
        4: [['Technical fixes', '9+', c.techDone, c.techDone >= 9],
            ['Sitemap', 'yes', !!ws.technical.sitemap_submitted, !!ws.technical.sitemap_submitted],
            ['Indexing', 'yes', !!ws.technical.index_requested, !!ws.technical.index_requested]],
        5: [['AEO/GEO items', '7+', c.aeoDone, c.aeoDone >= 7],
            ['FAQ schema', 'on', !!ws.aeo.faq_schema, !!ws.aeo.faq_schema]],
        6: [['Published', 'yes', ws.published, ws.published],
            ['Quality/criticals', '85+/0', `${c.score}/${c.crit.length}`, c.score >= 85 && !c.crit.length],
            ['Top 10', '5+', c.top10, c.top10 >= 5], ['Clicks/mo', '500+', c.clicks, c.clicks >= 500]],
      };
      const criteria = rows[t.id].map(([label, target, achieved, met]) =>
        ({ label, target, achieved, met, hint: '' }));
      const passed = criteria.every(r => r.met) && !c.crit.length;
      setGrade(g => ({ ...g, [t.id]: { passed, xp: passed ? t.xp : 0, quality_score: c.score,
        criteria, critical_failures: c.crit, feedback: [] } }));
      if (passed) setToast(`Task passed +${t.xp} XP (local check)`);
    }
  };

  const page = ws.pages[pageId];
  const checks = pageChecks(page);
  const impressions = c.rankings.reduce((a, r) => a + r.volume, 0);
  const avgPos = c.rankings.length
    ? (c.rankings.reduce((a, r) => a + r.new_pos, 0) / c.rankings.length).toFixed(1) : '—';
  const chart = Array.from({ length: 28 }, (_, i) => {
    const base = 40 + i * (c.score / 6) + Math.sin(i * 1.7) * 12;
    return Math.max(8, Math.round(ws.published ? base : 40 + Math.sin(i * 1.7) * 10));
  });
  const maxChart = Math.max(...chart);
  const points = chart.map((v, i) => `${(i / 27) * 560},${110 - (v / maxChart) * 95}`).join(' ');
  const kwVisible = KEYWORDS.filter(k =>
    (intentFilter === 'all' || k.intent === intentFilter) &&
    k.term.includes(kwSearch.toLowerCase()));

  const kwRow = (k: typeof KEYWORDS[0]) => (
    <tr key={k.id} className={ws.selected_keywords.includes(k.id) ? 'sel' : ''}>
      <td><input type="checkbox" checked={ws.selected_keywords.includes(k.id)}
        onChange={() => toggleKw(k.id)} aria-label={`Select ${k.term}`} /></td>
      <td className="term">{k.term} {isGap(k) && <span className="badge gap">GAP</span>}</td>
      <td>{k.volume.toLocaleString('en-IN')}</td>
      <td><span className="diffbar"><i style={{ width: `${k.difficulty}%` }} /></span>{k.difficulty}</td>
      <td><span className={`intent ${k.intent}`}>{k.intent}</span></td>
      <td>₹{k.cpc}</td>
      <td>{k.our_pos || '—'}</td><td>{k.comp_pos || '—'}</td>
    </tr>
  );

  return (
    <div className="seolab">
      <header className="seo-topbar">
        <div className="seo-logo"><span className="seo-mark">S</span> SeoLab
          <span className="seo-sim">SIMULATED</span></div>
        <select className="seo-property" aria-label="Property" defaultValue="kavya">
          <option value="kavya">{scenario
            ? `${scenario.business.name} · ${scenario.business.city} · ${scenario.business.category}`
            : 'kavyaclothing.example'}</option>
          {!actual && <option value="practice">Practice brand property</option>}
        </select>
        <input className="seo-search" placeholder="Inspect any URL or search keywords…"
          value={kwSearch} onChange={e => { setKwSearch(e.target.value); setSection('keywords'); }} />
        <span className="seo-module">Module 3 · SEO</span>
        <button className="seo-publish" onClick={publish}>
          {ws.published ? 'Published ✓' : 'Publish changes'}</button>
      </header>

      <div className="seo-layout">
        <main className="seo-main">
          {toast && <div className="seo-toast" onClick={() => setToast('')}>{toast}</div>}
          {mode === 'guided' && <div className="seo-hint">Guided: work left to right in the right menu —
            research keywords, steal competitor gaps, fix pages, fix technical, add AEO/GEO, then Publish.</div>}
          {!actual && c.crit.length > 0 && <div className="seo-critical">
            <b>Critical SEO failures</b>{c.crit.map(x => <div key={x.code}>⛔ {x.detail}</div>)}</div>}

          {section === 'performance' && <>
            <h1>Performance</h1>
            <p className="seo-sub">Existing site data to analyse — not your work yet · Search results · Last 28 days · {scenario ? scenario.business.name : 'kavyaclothing.example'} (simulated)</p>
            <div className="seo-kpis">
              <div className="kpi blue"><span>Total clicks</span><b>{c.clicks.toLocaleString('en-IN')}</b></div>
              <div className="kpi purple"><span>Total impressions</span><b>{impressions.toLocaleString('en-IN')}</b></div>
              <div className="kpi green"><span>Average CTR</span><b>{impressions ? (100 * c.clicks / impressions).toFixed(1) : 0}%</b></div>
              <div className="kpi orange"><span>Average position</span><b>{avgPos}</b></div>
              {!actual && hasWork && <div className="kpi"><span>SEO quality</span><b>{c.score}/100</b></div>}
            </div>
            <div className="seo-card">
              <h3>Clicks trend {ws.published ? '(after publish)' : '(publish to grow)'}</h3>
              <svg viewBox="0 0 560 120" className="seo-chart" role="img" aria-label="Clicks trend chart">
                <polyline points={points} fill="none" stroke="#1a73e8" strokeWidth="2.5" />
                <polygon points={`0,115 ${points} 560,115`} fill="rgba(26,115,232,.12)" />
              </svg>
            </div>
            <div className="seo-grid2">
              <div className="seo-card"><h3>Top queries</h3>
                <table className="seo-table"><thead><tr><th>Query</th><th>Pos</th><th>Clicks/mo</th></tr></thead>
                <tbody>{c.rankings.slice(0, 8).map(r => <tr key={r.id}><td className="term">{r.term}</td>
                  <td>{r.new_pos}</td><td>{r.clicks.toLocaleString('en-IN')}</td></tr>)}
                  {!c.rankings.length && <tr><td colSpan={3}>Select keywords to track queries.</td></tr>}</tbody></table></div>
              <div className="seo-card"><h3>Indexing & coverage</h3>
                <ul className="seo-status">
                  <li>{ws.technical.sitemap_submitted ? '✅' : '⚠️'} Sitemap {ws.technical.sitemap_submitted ? 'submitted · 48 pages' : 'not submitted'}</li>
                  <li>{ws.technical.robots_ok ? '✅' : '⛔'} robots.txt {ws.technical.robots_ok ? 'allows key pages' : 'blocking /cotton-kurtis/'}</li>
                  <li>{ws.technical.noindex_removed ? '✅' : '⛔'} Summer Dresses {ws.technical.noindex_removed ? 'indexable' : 'hidden by noindex'}</li>
                  <li>{ws.technical.coverage_fixed ? '✅' : '⚠️'} Coverage {ws.technical.coverage_fixed ? 'clean' : 'excluded pages to review'}</li>
                  <li>{ws.technical.speed_fixed ? '✅' : '⚠️'} Core Web Vitals {ws.technical.speed_fixed ? 'passing' : 'LCP too slow'}</li>
                  <li>{ws.technical.mobile_ok ? '✅' : '⚠️'} Mobile usability {ws.technical.mobile_ok ? 'passing' : 'issues found'}</li>
                </ul>
                <button onClick={() => setSection('technical')}>Fix in Technical Audit →</button></div>
            </div>
          </>}

          {section === 'keywords' && <>
            <h1>Keyword Research</h1>
            <p className="seo-sub">{actual ? 'Select target keywords.' : 'Select target keywords. Intent mix + low difficulty beats raw volume.'}
              {' '}Selected: <b>{c.kws.length}</b> · volume {c.kws.reduce((a, k) => a + k.volume, 0).toLocaleString('en-IN')}/mo
              · avg difficulty {c.avgDiff || '—'} · gap {c.gap}</p>
            <div className="seo-filters">
              {['all', 'transactional', 'informational', 'local', 'navigational'].map(i =>
                <button key={i} className={intentFilter === i ? 'on' : ''} onClick={() => setIntentFilter(i)}>{i}</button>)}
            </div>
            <div className="seo-card"><table className="seo-table">
              <thead><tr><th></th><th>Keyword</th><th>Volume/mo</th><th>Difficulty</th><th>Intent</th><th>CPC</th><th>Our pos</th><th>Comp pos</th></tr></thead>
              <tbody>{kwVisible.map(kwRow)}</tbody></table>
              {!kwVisible.length && <p>No keywords match. Clear search/filter.</p>}</div>
          </>}

          {section === 'competitors' && <>
            <h1>Competitor Keyword Analysis</h1>
            {!actual && <p className="seo-sub">Gap = competitor ranks top-10, you do not. These are your fastest wins.</p>}
            <div className="seo-grid3">{COMPETITORS.map(x => <div className="seo-card" key={x.domain}>
              <h3>{x.name}</h3><p>{x.domain}</p>
              <p><b>{x.keywords_ranking}</b> keywords · <b>{x.traffic.toLocaleString('en-IN')}</b> traffic/mo · authority {x.authority}</p>
            </div>)}</div>
            <div className="seo-card"><h3>Keyword gap — select to target</h3>
              <table className="seo-table"><thead><tr><th></th><th>Keyword</th><th>Volume/mo</th><th>Difficulty</th><th>Intent</th><th>CPC</th><th>Our pos</th><th>Comp pos</th></tr></thead>
              <tbody>{KEYWORDS.filter(isGap).map(kwRow)}</tbody></table></div>
          </>}

          {section === 'onpage' && <>
            <h1>On-Page SEO Editor</h1>
            {!actual && <p className="seo-sub">These are the existing pages as found — data to fix, not work already done. Your edits start from here.</p>}
            <div className="seo-filters">{PAGES.map(pg =>
              <button key={pg.id} className={pageId === pg.id ? 'on' : ''} onClick={() => setPageId(pg.id)}>
                {pg.label}{actual || !hasWork ? '' : ` · ${c.pageScores[pg.id]}`}</button>)}</div>
            <div className="seo-grid2">
              <div className="seo-card">
                <label>Target keyword
                  <select value={page.target_keyword} onChange={e => setPage({ target_keyword: e.target.value })}>
                    <option value="">— choose —</option>
                    {KEYWORDS.map(k => <option key={k.id} value={k.term}>{k.term}</option>)}
                  </select></label>
                <label>SEO title <span className={page.title.length >= 30 && page.title.length <= 60 ? 'ok' : 'bad'}>{page.title.length}/60</span>
                  <input value={page.title} onChange={e => setPage({ title: e.target.value })} /></label>
                <label>Meta description <span className={page.meta.length >= 120 && page.meta.length <= 160 ? 'ok' : 'bad'}>{page.meta.length}/160</span>
                  <textarea rows={3} value={page.meta} onChange={e => setPage({ meta: e.target.value })} /></label>
                <label>H1 heading<input value={page.h1} onChange={e => setPage({ h1: e.target.value })} /></label>
                <label>Content words: {page.words}
                  <input type="range" min={100} max={1500} step={50} value={page.words}
                    onChange={e => setPage({ words: +e.target.value })} /></label>
                <label>Internal links
                  <input type="number" min={0} max={20} value={page.internal_links}
                    onChange={e => setPage({ internal_links: +e.target.value })} /></label>
                <div className="seo-toggles">
                  {(['image_alt', 'schema', 'faq'] as const).map(f =>
                    <label key={f}><input type="checkbox" checked={page[f]}
                      onChange={e => setPage({ [f]: e.target.checked })} />
                      {f === 'image_alt' ? 'Image alt text' : f === 'schema' ? 'Schema markup' : 'FAQ section'}</label>)}
                </div>
              </div>
              <div>
                <div className="seo-card serp"><h3>Google preview (simulated)</h3>
                  <div className="serp-url">{scenario ? scenario.business.name : 'kavyaclothing.example'}{PAGES.find(p => p.id === pageId)?.path}</div>
                  <div className="serp-title">{page.title || 'Untitled page'}</div>
                  <div className="serp-meta">{page.meta || 'No meta description — Google will pick random text.'}</div>
                </div>
                {!actual && <div className="seo-card"><h3>{hasWork ? `Page score ${c.pageScores[pageId]}/100` : 'Page checks — fix these'}</h3>
                  <ul className="seo-checks">{checks.map(x =>
                    <li key={x.label} className={x.ok ? 'ok' : 'bad'}>{x.ok ? '✅' : '❌'} {x.label}
                      {!x.ok && <span> — {x.hint}</span>}</li>)}</ul></div>}
              </div>
            </div>
          </>}

          {section === 'technical' && <>
            <h1>Technical SEO Audit</h1>
            <p className="seo-sub">Site health {c.techDone}/{TECHNICAL.length} fixes.
              <button className="seo-run" onClick={() => { setAuditRun(true); setToast('Audit complete (simulated): fix red items first.'); }}>
                ▶ Run audit</button></p>
            <div className="seo-card">{TECHNICAL.map(t =>
              <div className="seo-fix" key={t.id}>
                <span>{ws.technical[t.id] ? '✅' : auditRun ? '⛔' : '⚠️'}</span>
                <div><b>{t.label}</b><p>{t.detail}</p></div>
                <button className={ws.technical[t.id] ? 'done' : ''}
                  onClick={() => update(w => { w.technical[t.id] = !w.technical[t.id]; return w; })}>
                  {ws.technical[t.id] ? 'Fixed ✓' : 'Fix it'}</button>
              </div>)}</div>
            <div className="seo-card danger"><h3>⚠️ Shortcuts a freelancer offered — never do these</h3>
              {BLACKHAT.map(b => <label className="seo-blackhat" key={b.id}>
                <input type="checkbox" checked={!!ws.blackhat[b.id]}
                  onChange={e => update(w => { w.blackhat[b.id] = e.target.checked; return w; })} />
                <span><b>{b.label}</b> — {b.detail}</span></label>)}
            </div>
          </>}

          {section === 'aeo' && <>
            <h1>AEO & GEO Optimisation</h1>
            <p className="seo-sub">{actual ? `${c.aeoDone}/${AEO.length} done.` : `AEO = answer engines. GEO = generative AI answers. Get quoted, not just ranked. ${c.aeoDone}/${AEO.length} done.`}</p>
            <div className="seo-grid2">
              <div className="seo-card">{AEO.map(a =>
                <div className="seo-fix" key={a.id}><span>{ws.aeo[a.id] ? '✅' : '⚠️'}</span>
                  <div><b>{a.label}</b><p>{a.detail}</p></div>
                  <button className={ws.aeo[a.id] ? 'done' : ''}
                    onClick={() => update(w => { w.aeo[a.id] = !w.aeo[a.id]; return w; })}>
                    {ws.aeo[a.id] ? 'Done ✓' : 'Do it'}</button></div>)}
              </div>
              <div className="seo-card ai-answer"><h3>AI answer preview (simulated)</h3>
                <p className="q">“Cotton vs rayon kurti — which is better for summer?”</p>
                {c.aeoDone >= 6
                  ? <p>Cotton is better for daily summer wear because it breathes and absorbs sweat.
                      Rayon drapes better for festive looks. <b>Source: {scenario ? scenario.business.name : 'Kavya Clothing'} size & fabric
                      guide, updated this month.</b> ✅ Your page is quoted.</p>
                  : <p>AI answered from a competitor guide. Add direct answers, comparison table,
                      FAQ schema and author bio to get quoted.{actual ? '' : ` (${c.aeoDone}/6 needed)`}</p>}
              </div>
            </div>
          </>}

          {section === 'rankings' && <>
            <h1>Rankings & Publish</h1>
            {!ws.published && <div className="seo-hint">Changes are not live yet.
              <button className="seo-publish" onClick={publish}>Publish changes</button>
              Rankings move only after publish + indexing.</div>}
            <div className="seo-kpis">
              <div className="kpi blue"><span>Est. clicks/month</span><b>{c.clicks.toLocaleString('en-IN')}</b></div>
              <div className="kpi green"><span>Keywords top 10</span><b>{c.top10}</b></div>
              <div className="kpi purple"><span>Keywords tracked</span><b>{c.rankings.length}</b></div>
              {!actual && hasWork && <div className="kpi orange"><span>SEO quality</span><b>{c.score}/100</b></div>}
            </div>
            <div className="seo-card"><table className="seo-table">
              <thead><tr><th>Keyword</th><th>Volume</th><th>Old pos</th><th>New pos</th><th>Competitor</th><th>Est. clicks/mo</th></tr></thead>
              <tbody>{c.rankings.map(r => <tr key={r.id}><td className="term">{r.term}</td>
                <td>{r.volume.toLocaleString('en-IN')}</td><td>{r.our_pos || '—'}</td>
                <td><b className={r.new_pos <= 10 ? 'ok' : ''}>{r.new_pos}</b>
                  {ws.published && r.our_pos !== r.new_pos &&
                    <span className={r.new_pos < (r.our_pos || 35) ? 'up' : 'down'}>
                      {r.new_pos < (r.our_pos || 35) ? ' ▲' : ' ▼'}</span>}</td>
                <td>{r.comp_pos || '—'}</td><td>{r.clicks.toLocaleString('en-IN')}</td></tr>)}
              </tbody></table>
              {!c.rankings.length && <p>Select keywords first.</p>}</div>
          </>}

          {section === 'tasks' && <>
            <h1>Student Tasks — Module 3 SEO</h1>
            <p className="seo-sub">Client: Kavya Clothing owner wants Google traffic without ads. 520 XP total.</p>
            {tasks.map(t => <div className="seo-card task" key={t.id}>
              <div className="task-head"><b>Task {t.id}: {t.title}</b>
                <span>{t.xp} XP {t.status === 'passed' ? '· ✅ passed' : t.status === 'locked' ? '· 🔒 locked' : ''}</span></div>
              <p>{t.brief}</p>
              <ul>{t.criteria.map(x => <li key={x}>{x}</li>)}</ul>
              <button disabled={t.status === 'locked'} onClick={() => gradeTask(t)}>Submit for grading</button>
              {grade[t.id] && <div className={grade[t.id].passed ? 'grade pass' : 'grade fail'}>
                <b>{grade[t.id].passed ? `✅ Passed +${grade[t.id].xp} XP` : '❌ Not yet'} · quality {grade[t.id].quality_score}/100</b>
                {grade[t.id].criteria.map(r => <div key={r.label}>{r.met ? '✅' : '❌'} {r.label}:
                  target {r.target}, achieved {String(r.achieved)}{!r.met && r.hint ? ` — ${r.hint}` : ''}</div>)}
                {grade[t.id].critical_failures.map(x => <div key={x.code}>⛔ {x.detail}</div>)}
              </div>}
            </div>)}
          </>}
        </main>

        <aside className="seo-panel">
          <div className="panel-title">SeoLab Menu</div>
          {SECTIONS.filter(s => !actual || s.id !== 'tasks').map(s => <button key={s.id}
            className={`panel-item ${section === s.id ? 'active' : ''}`}
            onClick={() => setSection(s.id)}>{s.label}
            {s.id === 'keywords' && <span>{c.kws.length}</span>}
            {s.id === 'technical' && <span>{c.techDone}/{TECHNICAL.length}</span>}
            {s.id === 'aeo' && <span>{c.aeoDone}/{AEO.length}</span>}
            {s.id === 'rankings' && <span>{c.top10} top10</span>}
          </button>)}
          <div className="panel-box">
            {!scenario && <><label>Mode</label>
            <select value={mode} onChange={e => switchMode(e.target.value as any)}>
              <option value="guided">Guided</option><option value="independent">Independent</option>
            </select></>}
            {!actual && hasWork && <div className="score-ring">{c.score}<small>/100 SEO quality</small></div>}
            {!actual && !hasWork && <p className="seo-sub">No score yet — select keywords and fix pages first.</p>}
            {!actual && hasWork && ([['Keywords', c.parts.keywords, 20], ['On-page', c.parts.on_page, 30],
               ['Technical', c.parts.technical, 25], ['AEO/GEO', c.parts.aeo_geo, 15],
               ['Console', c.parts.console, 10]] as const).map(([label, v, max]) =>
              <div className="rubric" key={label}><span>{label} {v}/{max}</span>
                <i><b style={{ width: `${100 * v / max}%` }} /></i></div>)}
            <p>{ws.published ? '🟢 Published — rankings live (simulated)' : '🟡 Draft — publish to rank'}</p>
            <button className="seo-publish wide" onClick={publish}>Publish changes</button>
          </div>
        </aside>
      </div>
    </div>
  );
}
