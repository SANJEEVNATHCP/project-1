import { useEffect, useMemo, useRef, useState } from 'react';
import { emitScenarioProgress, type ScenarioContext } from '../scenario-contract';
import { post } from '../api';
import './brandlab.css';
import StageBusiness from './brandlab/StageBusiness';
import StageCompetitor, { competitorDataset, competitorScore } from './brandlab/StageCompetitor';
import StageSurvey, { type SurveyData } from './brandlab/StageSurvey';
import StagePersona from './brandlab/StagePersona';
import StageObjectives from './brandlab/StageObjectives';
import { businessScore, emptyBusiness, missingBusinessFields, normalizeBusiness, type Module1State, type Persona } from './brandlab/types';
import { brandLabMicro } from './brandlab/micro';

/* Module 1 shell: left sidebar 5 practical stages + assessment,
   connected state across stages, save/continue in localStorage,
   right panel summary (platform rule), adaptive assessment via
   backend /simulators/brandlab/simulate/ extended shape, mastery 80%. */

type StageId = 'dashboard' | 1 | 2 | 3 | 4 | 5 | 'assessment';
type Saved = { state: Module1State; stage: StageId; attempt: number;
  completed: number[]; savedAt: string; unlockedModule2?: boolean;
  competitorSearched?: boolean };
const KEY = 'brandlab-module1-v2';
const STAGES = [
  { id: 1 as const, label: '1 · Lab 1: Practice Brand', tool: 'Brand workspace' },
  { id: 2 as const, label: '2 · Competitor Research', tool: 'Google Search simulation' },
  { id: 3 as const, label: '3 · Customer Research', tool: 'Google Forms simulation' },
  { id: 4 as const, label: '4 · Buyer Persona', tool: 'ChatGPT simulation' },
  { id: 5 as const, label: '5 · Objectives & KPIs', tool: 'Objective workspace' },
];
export const PRACTICE_BRAND_KEY = 'lasak-practice-brand-v1';
const starter = (): Module1State => ({
  // Lab 1: student chooses the practice brand carried through the
  // whole course — nothing prefilled, zero work scores 0%.
  business: emptyBusiness(),
  competitors: [],
  survey: { title: 'Customer Survey', questions: [],
    previewed: false, published: false, responses: [],
    insights: ['', '', '', '', ''] },
  persona: null, objective: null,
});
const actualStarter = (b: ScenarioContext['business']): Module1State => ({
  business: { ...emptyBusiness(), name: b.name, category: b.category,
    location: b.city, products: '', priceRange: '', description: '' },
  competitors: [],
  survey: { title: `${b.name} Customer Survey`, questions: [],
    previewed: false, published: false, responses: [],
    insights: ['', '', '', '', ''] },
  persona: null, objective: null,
});
function load(scenario?: ScenarioContext): Saved {
  const guided = scenario?.mode !== 'actual';
  try {
    const raw = localStorage.getItem(scenario ? scenario.storageKey('draft') : KEY);
    if (raw) { const d = JSON.parse(raw); if (d?.state?.business) {
      d.state.business = normalizeBusiness(d.state.business);
      // Guided opens on the Stage 1 form Milo asks for, not the dashboard,
      // until the business profile is complete.
      if (guided && d.stage === 'dashboard'
        && businessScore(d.state.business) < 100) d.stage = 1;
      return d; } }
  } catch { /* fresh */ }
  return { state: scenario?.mode === 'actual'
      ? actualStarter(scenario.business) : starter(),
    stage: 1, attempt: 1, completed: [], savedAt: '' }; // guided + actual both open Lab 1 form fresh
}
const split = (v: string) => v.split(',').map(s => s.trim()).filter(Boolean);

function stageProgress(s: Module1State): number[] {
  const all = competitorDataset(s.business);
  const surveyQ = s.survey.questions.length;
  const types = new Set(s.survey.questions.map(q => q.type));
  const survey = Math.round(
    (Math.min(surveyQ, 5) / 5) * 30 + (types.size / 3) * 20
    + (s.survey.previewed ? 10 : 0) + (s.survey.published ? 10 : 0)
    + (Math.min(s.survey.responses.length, 10) / 10) * 15
    + (s.survey.insights.filter(x => x.trim().length >= 3).length / 5) * 15);
  const persona = s.persona
    ? Math.round(Object.values(s.persona).filter(v =>
        Array.isArray(v) ? v.length : String(v).trim()).length / 9 * 100) : 0;
  const o = s.objective;
  const objective = o ? Math.round(
    ([o.objective, o.audience].filter(x => x.trim()).length / 2) * 30
    + (o.target > 0 ? 20 : 0) + (o.periodDays > 0 ? 15 : 0)
    + (Math.min(o.kpis.filter(k => k.name && k.target > 0).length, 2) / 2) * 35) : 0;
  return [businessScore(s.business), competitorScore(s.competitors, all),
    survey, persona, objective];
}

function extendedWorkspace(s: Module1State, attempt: number, mode = 'guided') {
  const all = competitorDataset(s.business);
  const competitors = s.competitors.map(sel => {
    const c = all.find(x => x.id === sel.competitorId);
    if (!c) return null;
    return { ...c, selected: true, pricing: c.priceRange,
      price_level: c.priceRange, notes: sel.notes,
      opportunity: sel.opportunity,
      reviews_text: c.reviewSnippets };
  }).filter(Boolean);
  const ins = s.survey.insights;
  const insights = {
    preferences: split(ins[0] || ''), problems: split(ins[1] || ''),
    preferred_products: split(ins[2] || ''),
    budget_preferences: split(ins[3] || ''),
    expectations: split(ins[4] || ''),
    pain_points: split(ins[1] || ''),
    discovery_channels: ['Instagram', 'WhatsApp', 'Google Search'],
  };
  const qtype = (t: string) => t === 'multiple' ? 'multiple_choice'
    : t === 'short' ? 'short_answer' : 'rating';
  const persona = s.persona ? {
    ...s.persona, age_range: s.persona.ageGroup, city: s.persona.location,
    challenges: s.persona.challenges, pains: s.persona.challenges,
    buying_behaviour: s.persona.buyingBehaviour,
    preferred_platforms: s.persona.platforms,
    channels: s.persona.platforms,
  } : null;
  return {
    mode, attempt_number: attempt,
    business: { ...s.business, location: s.business.location,
      city: s.business.location,
      products_services: split(s.business.products),
      products: split(s.business.products),
      price_range: s.business.priceRange,
      description: s.business.description,
      positioning: s.business.positioning || '',
      positioning_statement: s.business.positioning || '',
      channels: s.business.channels || [],
      selected_channels: s.business.channels || [] },
    competitors,
    competitor_research: { selected: competitors },
    survey: { title: s.survey.title, previewed: !!s.survey.previewed,
      published: s.survey.published, responses: s.survey.responses,
      questions: s.survey.questions.map(q => ({ ...q, type: qtype(q.type) })) },
    customer_research: { survey_responses: s.survey.responses.length,
      responses: s.survey.responses, insights,
      pain_points: insights.problems,
      discovery_channels: insights.discovery_channels },
    research_analysis: insights, insights,
    persona, personas: persona ? [persona] : [],
    marketing_objective: s.objective ? {
      objective: s.objective.objective, target_audience: s.objective.audience,
      audience: s.objective.audience, target: s.objective.target,
      period_days: s.objective.periodDays,
      timeframe_days: s.objective.periodDays, kpis: s.objective.kpis } : null,
    objectives: s.objective ? [{ goal: s.objective.objective,
      kpi: s.objective.kpis[0]?.name || '', target: s.objective.target,
      timeframe_days: s.objective.periodDays }] : [],
    kpis: s.objective?.kpis || [],
  };
}

export default function BrandLab({ scenario }: { scenario?: ScenarioContext } = {}) {
  const actual = scenario?.mode === 'actual';
  const [saved, setSaved] = useState<Saved>(() => load(scenario));
  const [result, setResult] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  // Lifted micro-guide signals that live inside a stage component:
  // competitor search is persisted in Saved; persona prompt readiness
  // is transient (the prompt itself is prefilled on every stage open).
  const [personaPromptReady, setPersonaPromptReady] = useState(false);
  const [err, setErr] = useState('');
  const { state, stage, attempt, completed } = saved;
  const progress = useMemo(() => stageProgress(state), [state]);
  const overall = Math.round(progress.reduce((a, x) => a + x, 0) / 5);

  useEffect(() => {
    localStorage.setItem(scenario ? scenario.storageKey('draft') : KEY,
      JSON.stringify(saved));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved]);
  // Field-by-field micro-guide state from REAL workspace state
  // (missions [7,5,6,4,6]); name/title/prompt are prefilled, so those
  // micros emit done=true and the guide starts at the first real field.
  const micro = useMemo(() => brandLabMicro(state, completed, {
    searched: !!saved.competitorSearched, personaPromptReady }),
    [state, completed, saved.competitorSearched, personaPromptReady]);
  // Auto-detect guide: report REAL stage completion from state.
  // Guide ticks itself and shows next step; no manual checkbox.
  useEffect(() => {
    if (actual) return; // guided only: actual mode stays unguided
    // A mission ticks only when its Save step is really done, so Milo
    // shows every micro-step including "Tap Save" before advancing.
    const done = progress.map((_, i) => completed.includes(i + 1));
    const missing = missingBusinessFields(state.business);
    emitScenarioProgress({ toolId: 'brandlab', stepsDone: done,
      microStepsDone: micro.microStepsDone,
      microFeedback: micro.microFeedback,
      detail: `${done.filter(Boolean).length}/5 stages done · business ${progress[0]}%${missing.length ? ` · missing: ${missing.join(', ')}` : ''} · competitors ${state.competitors.length}/3 · responses ${state.survey.responses.length}` });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progress, completed, actual, micro, state]);
  const reportRef = useRef(scenario?.report);
  reportRef.current = scenario?.report;
  useEffect(() => {
    reportRef.current?.({
      workspace: extendedWorkspace(state, attempt, actual ? 'independent' : 'guided'),
      score: actual || progress[0] > 0 || state.competitors.length
        || state.survey.questions.length || state.persona || state.objective
        ? overall : null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, attempt]);

  const patch = (p: Partial<Saved>) => setSaved(s => ({
    ...s, ...p, savedAt: new Date().toLocaleTimeString() }));
  const setState = (state: Module1State) => patch({ state });
  const go = (stage: StageId) => { patch({ stage }); window.scrollTo(0, 0); };
  const completeAndGo = (n: number, next: StageId) => {
    patch({ stage: next,
      completed: [...new Set([...completed, n])].sort() });
    window.scrollTo(0, 0);
  };

  const runAssessment = async () => {
    setBusy(true); setErr('');
    try {
      const d: any = await post('/simulators/brandlab/simulate/',
        { workspace: extendedWorkspace(state, attempt, actual ? 'independent' : 'guided') });
      setResult(d);
      if (d?.assessment?.mastery || d?.mastery) {
        patch({ unlockedModule2: true });
        if (!scenario) localStorage.setItem('brandlab-module2-unlocked', '1');
      }
    } catch (e: any) {
      setErr(e?.message || 'Backend unavailable — start Django and retry assessment.');
      setResult(null);
    } finally { setBusy(false); }
  };
  useEffect(() => {
    if (stage === 'assessment' && !result && !busy) runAssessment();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  const startRetry = () => {
    const r = result?.assessment?.retry_scenario || result?.retry_scenario;
    const fresh = actual && scenario ? actualStarter(scenario.business) : starter();
    if (r && !actual) fresh.business = { ...emptyBusiness(), name: r.business,
      category: r.category, location: r.city, products: '',
      description: '' };
      if (!actual) fresh.survey.title = `${r.business} Customer Survey`;
    setResult(null); setErr(''); setPersonaPromptReady(false);
    patch({ state: fresh, stage: 1, attempt: attempt + 1, completed: [],
      competitorSearched: false });
  };
  const resetAll = () => {
    setResult(null); setPersonaPromptReady(false);
    patch({ state: actual && scenario ? actualStarter(scenario.business) : starter(),
      stage: 1, attempt: 1, completed: [], unlockedModule2: false,
      competitorSearched: false });
  };

  const a = result?.assessment || result;
  const weakStage = (id: string) =>
    ({ business_profile: 1, competitor_research: 2, survey_quality: 3,
       research_analysis: 3, buyer_persona: 4, objectives_kpi: 5 } as any)[id];

  return (
    <div className="bl-root">
      <header className="bl-top">
        <div className="bl-logo" style={{ background: '#7c3aed' }}>
          {(state.business.name || 'BL').slice(0, 2).toUpperCase()}</div>
        <div>
          <h1>BrandLab <span className="bl-sim">SIMULATED</span></h1>
          <p>Module 1 · Brand Setup &amp; Market Research — {state.business.name || 'practice business'}{actual && scenario ? ` · ${scenario.business.city} · ${scenario.business.category}` : ''} · Attempt {attempt}</p>
        </div>
        {!actual && <div className="bl-score"><b>{overall}%</b><span>Module progress</span></div>}
      </header>
      {!actual && <div className="bl-progressbar"><i style={{ width: `${overall}%` }} /></div>}

      <div className="bl-shell">
        <aside className="bl-left">
          <p className="bl-side-title">Student dashboard</p>
          <button type="button" className={stage === 'dashboard' ? 'bl-menu on' : 'bl-menu'}
            onClick={() => go('dashboard')}>🏠 Module Dashboard</button>
          <p className="bl-side-title">Practical stages</p>
          {STAGES.map((s, i) => (
            <button key={s.id} type="button" data-guide={`brandlab-stage-${s.id}`}
              data-guide-label={`Open stage ${s.id}`}
              className={stage === s.id ? 'bl-menu on' : 'bl-menu'}
              onClick={() => go(s.id)}>
              <span>{!actual && (completed.includes(s.id) || progress[i] >= 80) ? '✅ ' : ''}{s.label}</span>
              <small>{s.tool}{actual ? '' : ` · ${progress[i]}%`}</small>
            </button>))}
          {!actual && <><p className="bl-side-title">Assessment</p>
          <button type="button" className={stage === 'assessment' ? 'bl-menu on' : 'bl-menu'}
            onClick={() => { setResult(null); go('assessment'); }}>
            📊 Assessment Results<small>Mastery threshold 80%</small></button></>}
          <div className="bl-side-box">
            <p>Saved <b>{saved.savedAt || 'auto'}</b></p>
            {!actual && <><p>Overall <b>{overall}%</b></p>
            <p>Module 2 <b>{saved.unlockedModule2 ? '🔓 Unlocked' : '🔒 Locked'}</b></p></>}
          </div>
          <button type="button" className="bl-menu" onClick={resetAll}>↺ Reset module</button>
        </aside>

        <main className="bl-main">
          {stage === 'dashboard' && (<>
            <section className="bl-card">
              <h2>Module 1: Brand Setup &amp; Market Research</h2>
              {actual && scenario
                ? <p><b>{scenario.business.name}</b> · {scenario.business.city} · {scenario.business.category}</p>
                : <><p>Perform the work in simulated tools: create the business,
                research competitors in Google Search simulation, collect
                customer responses in Google Forms simulation, generate a
                buyer persona in ChatGPT simulation, then set objectives
                and KPIs. Same business data flows through every stage.</p>
              <p className="bl-note">Mastery: <b>80%</b>. Below 80% you get
                feedback and a new retry scenario. 80%+ unlocks Module 2:
                Website &amp; Landing Page Development.</p></>}
              <div className="bl-actions">
                <button type="button" className="bl-primary" data-guide="brandlab-start"
                  data-guide-label="Start your first mission here"
                  onClick={() => go(completed.length && overall < 100
                    ? (Math.min(5, completed.length + 1) as StageId) : 1)}>
                  {overall > 0 ? '▶ Save & Continue' : '▶ Start Stage 1'}</button>
                {!actual && <button type="button" onClick={() => { setResult(null); go('assessment'); }}>
                  View assessment</button>}
              </div>
            </section>
            <div className="bl-kpis">
              {STAGES.map((s, i) => (
                <button key={s.id} type="button" className="bl-kpi bl-stage-card"
                  onClick={() => go(s.id)}>
                  <span>{s.tool}</span>{!actual && <b>{progress[i]}%</b>}
                  <small>{s.label}</small>
                </button>))}
            </div>
            <section className="bl-card"><h2>Connected workspace</h2>
              <p><b>Business:</b> {state.business.name || '—'} · {state.business.category} · {state.business.location}</p>
              <p><b>Competitors selected:</b> {state.competitors.length}/3 ·
                {' '}<b>Survey responses:</b> {state.survey.responses.length} ·
                {' '}<b>Persona:</b> {state.persona?.name || 'not generated'} ·
                {' '}<b>Objective:</b> {state.objective?.objective || 'not set'}</p>
            </section>
          </>)}

          {stage === 1 && (
            <section className="bl-card">
              <StageBusiness value={state.business}
                onChange={business => setState({ ...state, business })}
                onSave={() => {
                  if (!actual) {
                    // Practice brand carried to later modules/capstone.
                    try { localStorage.setItem(PRACTICE_BRAND_KEY,
                      JSON.stringify({ ...state.business,
                        savedAt: new Date().toISOString() })); } catch { /* storage full/blocked */ }
                    if (!state.survey.title || state.survey.title === 'Customer Survey')
                      setState({ ...state,
                        survey: { ...state.survey,
                          title: `${state.business.name} Customer Survey` } });
                  }
                  completeAndGo(1, 2);
                }} />
            </section>)}
          {stage === 2 && (
            <section className="bl-card">
              <StageCompetitor business={state.business}
                value={state.competitors}
                initialSearched={!!saved.competitorSearched}
                onSearched={() => { if (!saved.competitorSearched)
                  patch({ competitorSearched: true }); }}
                onChange={competitors => setState({ ...state, competitors })}
                onSave={() => completeAndGo(2, 3)} />
            </section>)}
          {stage === 3 && (
            <section className="bl-card">
              <StageSurvey key={`survey-${attempt}`} business={state.business}
                value={state.survey as SurveyData}
                onChange={survey => setState({ ...state, survey })}
                onComplete={survey => {
                  setState({ ...state, survey }); completeAndGo(3, 4); }} />
            </section>)}
          {stage === 4 && (
            <section className="bl-card">
              <StagePersona key={`persona-${attempt}`} business={state.business}
                research={state.survey} value={state.persona}
                onPromptReady={setPersonaPromptReady}
                onChange={(persona: Persona) => setState({ ...state, persona })}
                onComplete={(persona: Persona) => {
                  setState({ ...state, persona }); completeAndGo(4, 5); }} />
            </section>)}
          {stage === 5 && (
            <section className="bl-card">
              <StageObjectives key={`obj-${attempt}-${state.persona?.name || ''}`}
                business={state.business} persona={state.persona}
                value={state.objective}
                onChange={objective => setState({ ...state, objective })}
                onComplete={objective => {
                  setState({ ...state, objective });
                  setResult(null); completeAndGo(5, 'assessment'); }} />
            </section>)}

          {stage === 'assessment' && (
            <section className="bl-card">
              <h2>📊 Adaptive Assessment Results</h2>
              {busy && <p>Assessing your practical work…</p>}
              {err && <div className="bl-crit"><p>{err}</p>
                <button type="button" className="bl-primary" data-guide="brandlab-start"
                  data-guide-label="Start your first mission here" onClick={runAssessment}>
                  Retry assessment</button></div>}
              {a && !busy && (<>
                <div className="bl-kpis">
                  <div className="bl-kpi"><span>Overall score</span>
                    <b>{a.overall_score ?? a.quality_score}%</b>
                    {!actual && <small>Mastery threshold 80%</small>}</div>
                  <div className="bl-kpi"><span>Completion</span>
                    <b>{a.overall_completion_percentage ?? a.completion_percentage}%</b>
                    <small>Checklist completion</small></div>
                  <div className="bl-kpi"><span>Result</span>
                    <b>{a.mastery ? '✅ Mastery' : '↻ Retry'}</b>
                    <small>{a.mastery ? 'Module 2 unlocked' : 'Fix weak activities'}</small></div>
                </div>
                {a.module_completion_message &&
                  <p className="bl-msg">{a.module_completion_message}</p>}
                <h3>Individual activity scores</h3>
                {(a.activity_scores || []).map((x: any) => (
                  <div key={x.id} className="bl-assess-row">
                    <div><b>{x.title}</b>
                      <small> Stage {x.stage} · {x.status}</small>
                      <div className="bl-bar"><i style={{ width: `${x.percentage}%` }} /></div>
                    </div>
                    <b>{x.score}/{x.max} ({x.percentage}%)</b>
                    {x.percentage < 80 && weakStage(x.id) &&
                      <button type="button" onClick={() => go(weakStage(x.id))}>
                        Fix Stage {weakStage(x.id)}</button>}
                  </div>))}
                {!!a.mistakes?.length && (<><h3>Mistakes</h3>
                  <ul>{a.mistakes.map((m: any, i: number) =>
                    <li key={i}>{m.detail || m}</li>)}</ul></>)}
                {!!a.missing_information?.length && (<><h3>Missing information</h3>
                  <ul>{a.missing_information.map((m: any, i: number) =>
                    <li key={i}>{m.detail || m}</li>)}</ul></>)}
                <h3>Feedback &amp; improvement suggestions</h3>
                <ul>{(a.improvement_suggestions?.length
                  ? a.improvement_suggestions : a.feedback || [])
                  .map((f: string, i: number) => <li key={i}>{f}</li>)}</ul>
                {!actual && !a.mastery && a.retry_scenario && (
                  <div className="bl-retry">
                    <h3>New practical retry scenario</h3>
                    <p><b>{a.retry_scenario.business}</b> · {a.retry_scenario.category} · {a.retry_scenario.city}</p>
                    <p>{a.retry_scenario.brief}</p>
                    <p>{a.retry_scenario.instruction}</p>
                    <div className="bl-actions">
                      <button type="button" className="bl-primary" data-guide="brandlab-start"
                  data-guide-label="Start your first mission here" onClick={startRetry}>
                        ↻ Start retry scenario</button>
                      <button type="button" onClick={() => go(1)}>
                        Improve current attempt</button>
                    </div>
                  </div>)}
                {!actual && a.mastery && (
                  <div className="bl-retry">
                    <h3>🎉 Module 1 complete</h3>
                    <p>Module 2: Website &amp; Landing Page Development is unlocked.
                      Use SiteLab (M02) from the platform menu for the same business.</p>
                  </div>)}
                <div className="bl-actions">
                  <button type="button" onClick={runAssessment}>Re-run assessment</button>
                  <button type="button" onClick={() => go('dashboard')}>Module dashboard</button>
                </div>
              </>)}
            </section>)}
        </main>

        <aside className="bl-side">
          <p className="bl-side-title">Module 1 summary</p>
          {STAGES.map((s, i) => (
            <button key={s.id} type="button" data-guide={`brandlab-stage-${s.id}`}
              data-guide-label={`Open stage ${s.id}`}
              className={stage === s.id ? 'bl-menu on' : 'bl-menu'}
              onClick={() => go(s.id)}>{s.label}{actual ? '' : ` — ${progress[i]}%`}</button>))}
          {!actual && <button type="button"
            className={stage === 'assessment' ? 'bl-menu on' : 'bl-menu'}
            onClick={() => { setResult(null); go('assessment'); }}>
            Assessment — mastery 80%</button>}
          <div className="bl-side-box">
            <p>Business <b>{state.business.name || '—'}</b></p>
            <p>Competitors <b>{state.competitors.length}/3</b></p>
            <p>Responses <b>{state.survey.responses.length}</b></p>
            <p>Persona <b>{state.persona?.name || '—'}</b></p>
            <p>KPIs <b>{state.objective?.kpis.length || 0}</b></p>
            {!actual && <p>Progress <b>{overall}%</b></p>}
            <p>Auto-saved <b>{saved.savedAt || 'yes'}</b></p>
          </div>
          {!actual && <p className="bl-note">Only 3 external tools simulated: Google Search,
            Google Forms, ChatGPT. No external account or real publishing.</p>}
        </aside>
      </div>
    </div>
  );
}
