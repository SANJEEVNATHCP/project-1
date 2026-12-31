import { useEffect, useMemo, useState } from 'react';
import { api, post } from '../api';
import './brandlab.css';

/* BrandLab M1 — Brand Setup & Market Research, actual-app style.
   Student registers a practice business, researches competitors/customers,
   builds buyer personas, configures objectives/KPIs in a brand workspace
   dashboard. Own branding, SIMULATED. API-first, local mirror scoring. */

type Competitor = { name: string; price_level: string; rating: number;
  strengths: string[]; weaknesses: string[]; channels: string[] };
type Persona = { name: string; age_range: string; occupation: string;
  city: string; goals: string[]; pains: string[]; budget_inr: number;
  channels: string[] };
type Objective = { goal: string; kpi: string; target: number; unit: string;
  timeframe_days: number };
type Workspace = {
  mode: 'guided' | 'independent';
  business: { name: string; owner: string; category: string; city: string;
    tagline: string; usp: string; target_market: string; website: string;
    email: string; phone: string; gst_registered: boolean;
    udyam_registered: boolean; logo_text: string; brand_colors: string[];
    monthly_budget_inr: number };
  competitors: Competitor[];
  customer_research: { survey_responses: number; interviews: number;
    pain_points: string[]; buying_factors: string[];
    discovery_channels: string[] };
  personas: Persona[]; objectives: Objective[];
};
type Task = { id: number; title: string; xp: number; brief: string;
  criteria: string[]; status?: string };
type Grade = { passed: boolean; xp: number; quality_score: number;
  criteria: { label: string; target: string; achieved: any; met: boolean;
    hint: string }[];
  critical_failures: { code: string; detail: string }[]; feedback: string[] };

const CATEGORIES = ['Clothing & Fashion', 'Restaurant & Cafe', 'Salon & Beauty',
  'Education & Training', 'Electronics', 'Grocery & Kirana', 'Fitness & Gym',
  'Home Services', 'Jewellery', 'Other'];
const CITIES = ['Coimbatore', 'Chennai', 'Madurai', 'Salem', 'Trichy',
  'Bengaluru', 'Hyderabad', 'Mumbai', 'Delhi', 'Other'];
const CHANNELS = ['Instagram', 'WhatsApp', 'Google Search', 'Google Maps',
  'YouTube', 'Facebook', 'Walk-in / Offline', 'Referral',
  'Marketplace (Amazon/Meesho)', 'Website'];
const PAINS = ['Price too high', 'Quality not trusted', 'No home delivery',
  'Sizes/fit confusion', 'Slow response on WhatsApp', 'No offers/discounts',
  'Shop far from home', 'No online payment', 'Limited variety',
  'Poor after-sales'];
const FACTORS = ['Price', 'Quality', 'Reviews & ratings', 'Offers',
  'Location / delivery speed', 'Brand trust', 'Variety', 'Staff behaviour',
  'Return/exchange ease'];
const KPIS = ['Monthly orders', 'Monthly revenue (₹)', 'New leads',
  'Instagram followers', 'WhatsApp enquiries', 'Website visits',
  'Conversion rate (%)', 'Repeat customers (%)', 'Average order value (₹)',
  'Cost per lead (₹)'];
const SEED_COMPETITORS: Competitor[] = [
  { name: 'StyleKart Fashion', price_level: 'Mid', rating: 4.3,
    strengths: ['Strong Instagram reels', 'Festival offers'],
    weaknesses: ['Slow WhatsApp replies'], channels: ['Instagram', 'Walk-in / Offline'] },
  { name: 'Trendy Threads', price_level: 'Budget', rating: 3.9,
    strengths: ['Low prices', 'Marketplace presence'],
    weaknesses: ['Quality complaints', 'No returns'],
    channels: ['Marketplace (Amazon/Meesho)', 'Facebook'] },
  { name: 'Ethnic Roots Boutique', price_level: 'Premium', rating: 4.7,
    strengths: ['Premium fabric quality', 'Loyal repeat customers'],
    weaknesses: ['High prices', 'No online store'],
    channels: ['Walk-in / Offline', 'Referral'] },
];
const STARTER: Workspace = {
  mode: 'guided',
  business: { name: 'Kavya Clothing', owner: 'Kavya',
    category: 'Clothing & Fashion', city: 'Coimbatore',
    tagline: 'Everyday ethnic wear, honest prices',
    usp: 'Cotton ethnic wear stitched in Coimbatore, easy exchange within 7 days',
    target_market: 'Women 22-45, Coimbatore', website: '',
    email: 'hello@kavyaclothing.example', phone: '', gst_registered: false,
    udyam_registered: true, logo_text: 'KC',
    brand_colors: ['#7c3aed', '#f59e0b'], monthly_budget_inr: 15000 },
  competitors: [SEED_COMPETITORS[0]],
  customer_research: { survey_responses: 20, interviews: 2,
    pain_points: ['Sizes/fit confusion'], buying_factors: ['Price', 'Quality'],
    discovery_channels: ['Instagram', 'WhatsApp'] },
  personas: [{ name: 'Priya, Working Professional', age_range: '25-34',
    occupation: 'IT employee', city: 'Coimbatore',
    goals: ['Comfortable office ethnic wear'],
    pains: ['Sizes/fit confusion', 'Slow response on WhatsApp'],
    budget_inr: 3000, channels: ['Instagram', 'WhatsApp'] }],
  objectives: [{ goal: 'Grow monthly orders', kpi: 'Monthly orders',
    target: 300, unit: 'orders', timeframe_days: 90 }],
};
const BLANK: Workspace = {
  mode: 'independent',
  business: { name: '', owner: '', category: '', city: '', tagline: '',
    usp: '', target_market: '', website: '', email: '', phone: '',
    gst_registered: false, udyam_registered: false, logo_text: '',
    brand_colors: [], monthly_budget_inr: 0 },
  competitors: [], personas: [], objectives: [],
  customer_research: { survey_responses: 0, interviews: 0, pain_points: [],
    buying_factors: [], discovery_channels: [] },
};
const LOCAL_TASKS: Task[] = [
  { id: 1, xp: 50, title: 'Register the practice business', brief: 'Name, category, city, tagline, USP, brand colours, GST/Udyam.', criteria: ['Name+category+city', 'USP 15+ chars', '2+ brand colours'] },
  { id: 2, xp: 60, title: 'Research 3 competitors', brief: 'Rating, strengths, weaknesses, channels. Weaknesses are your ad angles.', criteria: ['3+ competitors', 'Weakness for 3', 'Channels for 3'] },
  { id: 3, xp: 70, title: 'Run customer research', brief: '50+ survey responses, 5+ interviews, pain points and buying factors from evidence.', criteria: ['50+ survey', '5+ interviews', '3+ pains', '3+ factors'] },
  { id: 4, xp: 80, title: 'Create 2 buyer personas', brief: 'Age, occupation, goals, pains, budget, channels. Every ad targets one persona.', criteria: ['2+ personas', '2 complete', 'Budgets set'] },
  { id: 5, xp: 120, title: 'Brand foundation capstone', brief: '3 measurable objectives, budget ₹5,000+, brand score 85+, zero criticals.', criteria: ['3 measurable objectives', 'Budget ₹5,000+', 'Score 85+'] },
];
const SECTIONS = [
  { id: 'dashboard', label: 'Brand Dashboard' },
  { id: 'register', label: '1 · Business Registration' },
  { id: 'competitors', label: '2 · Competitor Research' },
  { id: 'customers', label: '3 · Customer Research' },
  { id: 'personas', label: '4 · Buyer Personas' },
  { id: 'objectives', label: '5 · Objectives & KPIs' },
  { id: 'tasks', label: 'Student Tasks' },
];

function compute(ws: Workspace) {
  const b = ws.business, cr = ws.customer_research;
  const comps = ws.competitors.filter(c => c.name.trim());
  const personas = ws.personas.filter(p => p.name.trim());
  const objs = ws.objectives.filter(o => o.goal.trim());
  const complete = personas.filter(p => p.goals.length && p.pains.length && p.channels.length).length;
  const measurable = objs.filter(o => o.kpi && o.target > 0 && o.timeframe_days > 0).length;
  const parts = {
    registration: Math.min(20, (b.name ? 4 : 0) + (b.category ? 3 : 0) + (b.city ? 3 : 0)
      + (b.usp.length >= 15 ? 4 : b.usp ? 2 : 0) + (b.tagline ? 2 : 0)
      + (b.gst_registered || b.udyam_registered ? 2 : 0)
      + (b.brand_colors.length >= 2 ? 2 : b.brand_colors.length ? 1 : 0)),
    competitor_research: Math.min(20,
      (comps.length >= 3 ? 8 : comps.length === 2 ? 5 : comps.length === 1 ? 2 : 0)
      + Math.min(6, 2 * comps.filter(c => c.weaknesses.length).length)
      + Math.min(6, 2 * comps.filter(c => c.channels.length).length)),
    customer_research: Math.min(20,
      (cr.survey_responses >= 50 ? 6 : cr.survey_responses >= 25 ? 4 : cr.survey_responses > 0 ? 2 : 0)
      + (cr.interviews >= 5 ? 4 : cr.interviews > 0 ? 2 : 0)
      + Math.min(5, cr.pain_points.length >= 3 ? 5 : 2 * cr.pain_points.length)
      + Math.min(5, cr.buying_factors.length >= 3 ? 5 : 2 * cr.buying_factors.length)),
    personas: Math.min(20, (personas.length >= 2 ? 8 : personas.length === 1 ? 4 : 0)
      + Math.min(8, 4 * complete)
      + (personas.length && personas.every(p => p.budget_inr > 0) ? 4 : 0)),
    objectives_kpi: Math.min(20,
      (objs.length >= 3 ? 8 : objs.length === 2 ? 5 : objs.length === 1 ? 2 : 0)
      + Math.min(8, measurable >= 3 ? 8 : 3 * measurable)
      + (b.monthly_budget_inr >= 5000 ? 4 : b.monthly_budget_inr > 0 ? 2 : 0)),
  };
  const score = Math.min(100, Object.values(parts).reduce((a, x) => a + x, 0));
  const crit: { code: string; detail: string }[] = [];
  if (!b.name.trim()) crit.push({ code: 'no_business_name', detail: 'Business not registered: add a business name first.' });
  if (b.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(b.email))
    crit.push({ code: 'invalid_email', detail: 'Business email format is invalid.' });
  const names = comps.map(c => c.name.trim().toLowerCase());
  if (b.name && names.includes(b.name.trim().toLowerCase()))
    crit.push({ code: 'self_as_competitor', detail: 'Your own business is listed as a competitor.' });
  if (new Set(names).size !== names.length)
    crit.push({ code: 'duplicate_competitor', detail: 'Duplicate competitor entries. Merge them.' });
  const noPain = personas.find(p => !p.pains.length);
  if (noPain) crit.push({ code: 'persona_no_pains', detail: `Persona '${noPain.name}' has no pain points. Ads speak to pains.` });
  const noTarget = objs.find(o => o.target <= 0);
  if (noTarget) crit.push({ code: 'kpi_no_target', detail: `Objective '${noTarget.goal}' has no numeric KPI target.` });
  if (objs.length && !b.monthly_budget_inr)
    crit.push({ code: 'objectives_no_budget', detail: 'Objectives set with zero marketing budget.' });
  const avgRating = comps.length
    ? Math.round(100 * comps.reduce((a, c) => a + (+c.rating || 0), 0) / comps.length) / 100 : 0;
  return { parts, score, crit, comps, personas, objs, complete, measurable,
    demand: Math.min(100, 30 + Math.min(30, Math.floor(cr.survey_responses / 2))
      + 5 * cr.pain_points.length + 5 * cr.buying_factors.length),
    competition: Math.min(100, 25 * comps.length + Math.floor(avgRating * 5)),
    avgRating };
}

const toggle = (list: string[], v: string) =>
  list.includes(v) ? list.filter(x => x !== v) : [...list, v];
const splitList = (v: string) => v.split(',').map(s => s.trim()).filter(Boolean);

export default function BrandLab() {
  const [section, setSection] = useState('dashboard');
  const [ws, setWs] = useState<Workspace>(() => {
    try {
      const raw = localStorage.getItem('brandlab-guided');
      return raw ? JSON.parse(raw) : STARTER;
    } catch { return STARTER; }
  });
  const [tasks, setTasks] = useState<Task[]>(LOCAL_TASKS);
  const [xp, setXp] = useState(0);
  const [grade, setGrade] = useState<Grade | null>(null);
  const [msg, setMsg] = useState('');
  const [newComp, setNewComp] = useState<Competitor>({ name: '', price_level: 'Mid',
    rating: 4, strengths: [], weaknesses: [], channels: [] });
  const [newPersona, setNewPersona] = useState<Persona>({ name: '', age_range: '25-34',
    occupation: '', city: 'Coimbatore', goals: [], pains: [], budget_inr: 3000,
    channels: [] });
  const [newObj, setNewObj] = useState<Objective>({ goal: '', kpi: KPIS[0],
    target: 0, unit: '', timeframe_days: 90 });
  const c = useMemo(() => compute(ws), [ws]);
  const b = ws.business;

  useEffect(() => {
    localStorage.setItem(`brandlab-${ws.mode}`, JSON.stringify(ws));
  }, [ws]);
  useEffect(() => {
    api('/simulators/brandlab/tasks/').then((d: any) => {
      if (d?.tasks) { setTasks(d.tasks); setXp(d.xp_earned || 0); }
    }).catch(() => { /* local tasks */ });
  }, []);

  const setMode = (mode: 'guided' | 'independent') => {
    try {
      const raw = localStorage.getItem(`brandlab-${mode}`);
      setWs(raw ? JSON.parse(raw) : mode === 'guided' ? STARTER : BLANK);
    } catch { setWs(mode === 'guided' ? STARTER : BLANK); }
    setGrade(null);
  };
  const setB = (patch: Partial<Workspace['business']>) =>
    setWs(w => ({ ...w, business: { ...w.business, ...patch } }));
  const setCR = (patch: Partial<Workspace['customer_research']>) =>
    setWs(w => ({ ...w, customer_research: { ...w.customer_research, ...patch } }));

  const submitTask = async (task: Task) => {
    setMsg('');
    try {
      const g = await post<Grade>('/simulators/brandlab/tasks/grade/',
        { task_id: task.id, workspace: ws,
          attempt_id: `${Date.now()}-${task.id}` });
      setGrade(g);
      if (g.passed) {
        setMsg(`Task ${task.id} passed +${g.xp} XP`);
        const d: any = await api('/simulators/brandlab/tasks/');
        if (d?.tasks) { setTasks(d.tasks); setXp(d.xp_earned || 0); }
      }
    } catch (e: any) {
      setMsg(e?.message || 'Backend unavailable — local score shown.');
      setGrade(null);
    }
  };

  const chipRow = (options: string[], selected: string[],
                   onPick: (v: string) => void) => (
    <div className="bl-chips">{options.map(o => (
      <button key={o} type="button"
        className={selected.includes(o) ? 'bl-chip on' : 'bl-chip'}
        onClick={() => onPick(o)}>{o}</button>))}</div>
  );
  const bar = (label: string, value: number, max: number) => (
    <div className="bl-bar-row" key={label}><span>{label}</span>
      <div className="bl-bar"><i style={{ width: `${Math.min(100, 100 * value / max)}%` }} /></div>
      <b>{value}/{max}</b></div>
  );

  return (
    <div className="bl-root">
      <header className="bl-top">
        <div className="bl-logo" style={{ background: b.brand_colors[0] || '#7c3aed' }}>
          {b.logo_text || 'BL'}</div>
        <div>
          <h1>BrandLab <span className="bl-sim">SIMULATED</span></h1>
          <p>Module 1 · Brand Setup &amp; Market Research — {b.name || 'your practice business'}</p>
        </div>
        <div className="bl-score"><b>{c.score}</b><span>Brand score /100</span></div>
      </header>

      <div className="bl-layout">
        <main className="bl-main">
          {msg && <div className="bl-msg">{msg}</div>}
          {c.crit.length > 0 && (
            <div className="bl-crit">{c.crit.map(x => <p key={x.code}>⚠ {x.detail}</p>)}</div>)}

          {section === 'dashboard' && (<>
            <div className="bl-kpis">
              <div className="bl-kpi"><span>Business</span><b>{b.name || 'Not registered'}</b>
                <small>{b.category || '—'} · {b.city || '—'}</small></div>
              <div className="bl-kpi"><span>Competitors researched</span><b>{c.comps.length}</b>
                <small>Avg rating {c.avgRating || '—'} ★</small></div>
              <div className="bl-kpi"><span>Survey responses</span>
                <b>{ws.customer_research.survey_responses}</b>
                <small>{ws.customer_research.interviews} interviews</small></div>
              <div className="bl-kpi"><span>Buyer personas</span><b>{c.personas.length}</b>
                <small>{c.complete} complete</small></div>
              <div className="bl-kpi"><span>Monthly budget</span>
                <b>₹{b.monthly_budget_inr.toLocaleString('en-IN')}</b>
                <small>{c.measurable} measurable KPIs</small></div>
            </div>
            <section className="bl-card"><h2>Brand foundation</h2>
              {bar('Registration', c.parts.registration, 20)}
              {bar('Competitor research', c.parts.competitor_research, 20)}
              {bar('Customer research', c.parts.customer_research, 20)}
              {bar('Buyer personas', c.parts.personas, 20)}
              {bar('Objectives & KPIs', c.parts.objectives_kpi, 20)}
              <p className="bl-note">{c.score >= 85
                ? 'Brand foundation ready — next: Website (M2), then Ads (M6/M7) for this business.'
                : 'Complete each section in order. Score 85+ = ready to market this brand.'}</p>
            </section>
            <section className="bl-card"><h2>Market snapshot (simulated)</h2>
              {bar('Demand score', c.demand, 100)}
              {bar('Competition intensity', c.competition, 100)}
              <p className="bl-note">Top pains: {ws.customer_research.pain_points.slice(0, 3).join(', ') || '—'}
                {' · '}Buying factors: {ws.customer_research.buying_factors.slice(0, 3).join(', ') || '—'}</p>
            </section>
            <section className="bl-card"><h2>Brand identity preview</h2>
              <div className="bl-brand-preview"
                style={{ borderColor: b.brand_colors[0] || '#ddd' }}>
                <div className="bl-logo big" style={{ background: b.brand_colors[0] || '#7c3aed' }}>
                  {b.logo_text || 'BL'}</div>
                <div><b>{b.name || 'Business name'}</b>
                  <p>{b.tagline || 'Your tagline here'}</p>
                  <small>{b.usp || 'Your USP — why customers choose you'}</small></div>
                <div className="bl-swatches">{b.brand_colors.map(col => (
                  <span key={col} style={{ background: col }} title={col} />))}</div>
              </div>
            </section>
          </>)}

          {section === 'register' && (
            <section className="bl-card"><h2>Business registration</h2>
              <div className="bl-grid">
                <label>Business name<input value={b.name}
                  onChange={e => setB({ name: e.target.value })} /></label>
                <label>Owner name<input value={b.owner}
                  onChange={e => setB({ owner: e.target.value })} /></label>
                <label>Category<select value={b.category}
                  onChange={e => setB({ category: e.target.value })}>
                  <option value="">Select category</option>
                  {CATEGORIES.map(x => <option key={x}>{x}</option>)}</select></label>
                <label>City<select value={b.city}
                  onChange={e => setB({ city: e.target.value })}>
                  <option value="">Select city</option>
                  {CITIES.map(x => <option key={x}>{x}</option>)}</select></label>
                <label>Tagline<input value={b.tagline}
                  onChange={e => setB({ tagline: e.target.value })} /></label>
                <label>Target market<input value={b.target_market}
                  onChange={e => setB({ target_market: e.target.value })} /></label>
                <label className="wide">USP — why customers choose you
                  <input value={b.usp} onChange={e => setB({ usp: e.target.value })} /></label>
                <label>Business email<input value={b.email}
                  onChange={e => setB({ email: e.target.value })} /></label>
                <label>Phone / WhatsApp<input value={b.phone}
                  onChange={e => setB({ phone: e.target.value })} /></label>
                <label>Website<input value={b.website} placeholder="Built in Module 2"
                  onChange={e => setB({ website: e.target.value })} /></label>
                <label>Logo initials<input value={b.logo_text} maxLength={3}
                  onChange={e => setB({ logo_text: e.target.value })} /></label>
                <label>Monthly marketing budget (₹)<input type="number" min={0}
                  value={b.monthly_budget_inr}
                  onChange={e => setB({ monthly_budget_inr: +e.target.value })} /></label>
                <label>Primary brand colour<input type="color"
                  value={b.brand_colors[0] || '#7c3aed'}
                  onChange={e => setB({ brand_colors: [e.target.value, b.brand_colors[1] || '#f59e0b'] })} /></label>
                <label>Accent brand colour<input type="color"
                  value={b.brand_colors[1] || '#f59e0b'}
                  onChange={e => setB({ brand_colors: [b.brand_colors[0] || '#7c3aed', e.target.value] })} /></label>
              </div>
              <label className="bl-check"><input type="checkbox" checked={b.udyam_registered}
                onChange={e => setB({ udyam_registered: e.target.checked })} />
                Udyam (MSME) registration done</label>
              <label className="bl-check"><input type="checkbox" checked={b.gst_registered}
                onChange={e => setB({ gst_registered: e.target.checked })} />
                GST registration done</label>
              <p className="bl-note">Practice registration only — no real GST/Udyam filing happens here.</p>
            </section>)}

          {section === 'competitors' && (<>
            <section className="bl-card"><h2>Competitors ({c.comps.length})</h2>
              <table className="bl-table"><thead><tr><th>Competitor</th><th>Price</th>
                <th>Rating</th><th>Strengths</th><th>Weaknesses = your angle</th>
                <th>Channels</th><th /></tr></thead>
                <tbody>{ws.competitors.map((x, i) => (
                  <tr key={i}><td><b>{x.name}</b></td><td>{x.price_level}</td>
                    <td>{x.rating} ★</td><td>{x.strengths.join(', ')}</td>
                    <td>{x.weaknesses.join(', ')}</td><td>{x.channels.join(', ')}</td>
                    <td><button type="button" onClick={() => setWs(w => ({
                      ...w, competitors: w.competitors.filter((_, j) => j !== i) }))}>
                      Delete</button></td></tr>))}</tbody></table>
              {!c.comps.length && <p className="bl-note">No competitors yet — add 3 below.</p>}
            </section>
            <section className="bl-card"><h2>Add competitor</h2>
              <div className="bl-grid">
                <label>Name<input value={newComp.name}
                  onChange={e => setNewComp({ ...newComp, name: e.target.value })} /></label>
                <label>Price level<select value={newComp.price_level}
                  onChange={e => setNewComp({ ...newComp, price_level: e.target.value })}>
                  <option>Budget</option><option>Mid</option><option>Premium</option>
                </select></label>
                <label>Google rating (1–5)<input type="number" min={1} max={5} step={0.1}
                  value={newComp.rating}
                  onChange={e => setNewComp({ ...newComp, rating: +e.target.value })} /></label>
                <label>Strengths (comma separated)<input
                  onChange={e => setNewComp({ ...newComp, strengths: splitList(e.target.value) })} /></label>
                <label>Weaknesses (comma separated)<input
                  onChange={e => setNewComp({ ...newComp, weaknesses: splitList(e.target.value) })} /></label>
              </div>
              <p className="bl-label">Their channels</p>
              {chipRow(CHANNELS, newComp.channels,
                v => setNewComp({ ...newComp, channels: toggle(newComp.channels, v) }))}
              <div className="bl-actions">
                <button type="button" className="bl-primary" disabled={!newComp.name.trim()}
                  onClick={() => { setWs(w => ({ ...w, competitors: [...w.competitors, newComp] }));
                    setNewComp({ name: '', price_level: 'Mid', rating: 4,
                      strengths: [], weaknesses: [], channels: [] }); }}>
                  Add competitor</button>
                {SEED_COMPETITORS.filter(s => !ws.competitors.some(x => x.name === s.name))
                  .map(s => <button key={s.name} type="button"
                    onClick={() => setWs(w => ({ ...w, competitors: [...w.competitors, s] }))}>
                    + {s.name}</button>)}
              </div>
            </section>
          </>)}

          {section === 'customers' && (
            <section className="bl-card"><h2>Customer research</h2>
              <label className="bl-slider">Survey responses: <b>{ws.customer_research.survey_responses}</b>
                <input type="range" min={0} max={200} step={5}
                  value={ws.customer_research.survey_responses}
                  onChange={e => setCR({ survey_responses: +e.target.value })} /></label>
              <label className="bl-slider">Customer interviews: <b>{ws.customer_research.interviews}</b>
                <input type="range" min={0} max={20}
                  value={ws.customer_research.interviews}
                  onChange={e => setCR({ interviews: +e.target.value })} /></label>
              <p className="bl-label">Top pain points (from survey)</p>
              {chipRow(PAINS, ws.customer_research.pain_points,
                v => setCR({ pain_points: toggle(ws.customer_research.pain_points, v) }))}
              <p className="bl-label">Buying factors</p>
              {chipRow(FACTORS, ws.customer_research.buying_factors,
                v => setCR({ buying_factors: toggle(ws.customer_research.buying_factors, v) }))}
              <p className="bl-label">Where customers discover brands</p>
              {chipRow(CHANNELS, ws.customer_research.discovery_channels,
                v => setCR({ discovery_channels: toggle(ws.customer_research.discovery_channels, v) }))}
              <p className="bl-note">Demand score {c.demand}/100 — more responses and
                sharper pains = ads that speak to real problems.</p>
            </section>)}

          {section === 'personas' && (<>
            <div className="bl-personas">{ws.personas.map((p, i) => (
              <section className="bl-card" key={i}>
                <div className="bl-avatar">{p.name.slice(0, 1) || '?'}</div>
                <h2>{p.name}</h2>
                <p className="bl-note">{p.age_range} · {p.occupation} · {p.city}
                  {' · '}Budget ₹{p.budget_inr.toLocaleString('en-IN')}/month</p>
                <p><b>Goals:</b> {p.goals.join(', ') || '—'}</p>
                <p><b>Pains:</b> {p.pains.join(', ') || '—'}</p>
                <p><b>Channels:</b> {p.channels.join(', ') || '—'}</p>
                <button type="button" onClick={() => setWs(w => ({
                  ...w, personas: w.personas.filter((_, j) => j !== i) }))}>Delete</button>
              </section>))}</div>
            <section className="bl-card"><h2>Create buyer persona</h2>
              <div className="bl-grid">
                <label>Name + type<input value={newPersona.name}
                  placeholder="Meena, Homemaker"
                  onChange={e => setNewPersona({ ...newPersona, name: e.target.value })} /></label>
                <label>Age range<select value={newPersona.age_range}
                  onChange={e => setNewPersona({ ...newPersona, age_range: e.target.value })}>
                  <option>18-24</option><option>25-34</option><option>35-44</option>
                  <option>45-54</option><option>55+</option></select></label>
                <label>Occupation<input value={newPersona.occupation}
                  onChange={e => setNewPersona({ ...newPersona, occupation: e.target.value })} /></label>
                <label>City<select value={newPersona.city}
                  onChange={e => setNewPersona({ ...newPersona, city: e.target.value })}>
                  {CITIES.map(x => <option key={x}>{x}</option>)}</select></label>
                <label>Goals (comma separated)<input
                  onChange={e => setNewPersona({ ...newPersona, goals: splitList(e.target.value) })} /></label>
                <label>Monthly budget (₹)<input type="number" min={0}
                  value={newPersona.budget_inr}
                  onChange={e => setNewPersona({ ...newPersona, budget_inr: +e.target.value })} /></label>
              </div>
              <p className="bl-label">Pain points</p>
              {chipRow(PAINS, newPersona.pains,
                v => setNewPersona({ ...newPersona, pains: toggle(newPersona.pains, v) }))}
              <p className="bl-label">Channels they use</p>
              {chipRow(CHANNELS, newPersona.channels,
                v => setNewPersona({ ...newPersona, channels: toggle(newPersona.channels, v) }))}
              <div className="bl-actions">
                <button type="button" className="bl-primary" disabled={!newPersona.name.trim()}
                  onClick={() => { setWs(w => ({ ...w, personas: [...w.personas, newPersona] }));
                    setNewPersona({ name: '', age_range: '25-34', occupation: '',
                      city: 'Coimbatore', goals: [], pains: [], budget_inr: 3000,
                      channels: [] }); }}>Add persona</button>
              </div>
            </section>
          </>)}

          {section === 'objectives' && (<>
            <section className="bl-card"><h2>Marketing objectives &amp; KPIs</h2>
              <table className="bl-table"><thead><tr><th>Objective</th><th>KPI</th>
                <th>Target</th><th>Timeframe</th><th /></tr></thead>
                <tbody>{ws.objectives.map((o, i) => (
                  <tr key={i}><td><b>{o.goal}</b></td><td>{o.kpi}</td>
                    <td>{o.target.toLocaleString('en-IN')} {o.unit}</td>
                    <td>{o.timeframe_days} days</td>
                    <td><button type="button" onClick={() => setWs(w => ({
                      ...w, objectives: w.objectives.filter((_, j) => j !== i) }))}>
                      Delete</button></td></tr>))}</tbody></table>
              <p className="bl-note">Monthly budget ₹{b.monthly_budget_inr.toLocaleString('en-IN')}
                {' — '}change it in Business Registration. KPI = number + timeframe.</p>
            </section>
            <section className="bl-card"><h2>Add objective</h2>
              <div className="bl-grid">
                <label>Objective<input value={newObj.goal}
                  placeholder="Grow monthly orders"
                  onChange={e => setNewObj({ ...newObj, goal: e.target.value })} /></label>
                <label>KPI<select value={newObj.kpi}
                  onChange={e => setNewObj({ ...newObj, kpi: e.target.value })}>
                  {KPIS.map(x => <option key={x}>{x}</option>)}</select></label>
                <label>Numeric target<input type="number" min={0} value={newObj.target}
                  onChange={e => setNewObj({ ...newObj, target: +e.target.value })} /></label>
                <label>Unit<input value={newObj.unit} placeholder="orders"
                  onChange={e => setNewObj({ ...newObj, unit: e.target.value })} /></label>
                <label>Timeframe (days)<input type="number" min={1}
                  value={newObj.timeframe_days}
                  onChange={e => setNewObj({ ...newObj, timeframe_days: +e.target.value })} /></label>
              </div>
              <div className="bl-actions">
                <button type="button" className="bl-primary" disabled={!newObj.goal.trim()}
                  onClick={() => { setWs(w => ({ ...w, objectives: [...w.objectives, newObj] }));
                    setNewObj({ goal: '', kpi: KPIS[0], target: 0, unit: '',
                      timeframe_days: 90 }); }}>Add objective</button>
              </div>
            </section>
          </>)}

          {section === 'tasks' && (<>
            {tasks.map(t => (
              <section className="bl-card" key={t.id}>
                <h2>Task {t.id}: {t.title} <span className="bl-xp">{t.xp} XP</span>
                  {t.status && <span className="bl-status">{t.status}</span>}</h2>
                <p>{t.brief}</p>
                <ul>{t.criteria.map(x => <li key={x}>{x}</li>)}</ul>
                <button type="button" className="bl-primary"
                  disabled={t.status === 'locked'}
                  onClick={() => submitTask(t)}>Submit for grading</button>
              </section>))}
            {grade && (
              <section className="bl-card"><h2>{grade.passed ? 'Passed' : 'Not yet'}
                {' · '}Brand score {grade.quality_score}/100</h2>
                <table className="bl-table"><thead><tr><th>Check</th><th>Target</th>
                  <th>You</th><th>Result</th><th>Hint</th></tr></thead>
                  <tbody>{grade.criteria.map(x => (
                    <tr key={x.label}><td>{x.label}</td><td>{x.target}</td>
                      <td>{String(x.achieved)}</td><td>{x.met ? '✓' : '✗'}</td>
                      <td>{x.hint}</td></tr>))}</tbody></table>
                {grade.feedback.map(f => <p className="bl-note" key={f}>{f}</p>)}
              </section>)}
          </>)}
        </main>

        <aside className="bl-side">
          <p className="bl-side-title">BrandLab menu</p>
          {SECTIONS.map(s => (
            <button key={s.id} type="button"
              className={section === s.id ? 'bl-menu on' : 'bl-menu'}
              onClick={() => setSection(s.id)}>{s.label}</button>))}
          <p className="bl-side-title">Mode</p>
          <select value={ws.mode} onChange={e => setMode(e.target.value as any)}>
            <option value="guided">Guided — Kavya Clothing</option>
            <option value="independent">Independent — blank business</option>
          </select>
          <div className="bl-side-box">
            <p>Brand score <b>{c.score}/100</b></p>
            <p>Competitors <b>{c.comps.length}/3</b></p>
            <p>Personas <b>{c.personas.length}/2</b></p>
            <p>Measurable KPIs <b>{c.measurable}/3</b></p>
            <p>Task XP <b>{xp}</b></p>
          </div>
          <p className="bl-note">This business is used in every later module —
            website, SEO, ads, email, analytics, capstone.</p>
        </aside>
      </div>
    </div>
  );
}
