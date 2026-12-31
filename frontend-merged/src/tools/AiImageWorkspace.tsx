import { useEffect, useMemo, useRef, useState } from 'react';
import { emitScenarioProgress, type ScenarioContext } from '../scenario-contract';
import { post } from '../api';
import './aiimage.css';

type GalleryItem = { aspect: string; seed: number; style: string; title: string };
type WS = {
  prompt: string; subject: string; style: string; lighting: string; composition: string;
  aspect: string; negative_prompt: string; seed: number; variations: number;
  brand_colors: string[]; use_case: string; headline_space: boolean;
  copyright_checked: boolean; ai_labelled: boolean; gallery: GalleryItem[];
  selected_variation: number | null; mode: string;
};
const GUIDED: WS = {
  prompt: 'young woman wearing mustard cotton kurti smiling in a bright Coimbatore boutique, fabric texture visible, festive marigold background',
  subject: 'woman in mustard cotton kurti', style: 'product photography', lighting: 'soft daylight',
  composition: 'centered hero', aspect: '4:5',
  negative_prompt: 'blurry, extra fingers, distorted hands, watermark, text, logo',
  seed: 2026, variations: 4, brand_colors: ['#b45309', '#fef3c7', '#065f46'],
  use_case: 'instagram post', headline_space: false, copyright_checked: true,
  ai_labelled: true, gallery: [], selected_variation: 0, mode: 'guided',
};
const TASKS = [
  { id: 1, title: 'Product hero image', xp: 50, brief: '4:5, detailed prompt, style+lighting, negative prompt, 4 variations, checks on.' },
  { id: 2, title: 'Reel cover with headline space', xp: 60, brief: '9:16 reel cover, negative space top, headline space on.' },
  { id: 3, title: 'Brand-consistent set', xp: 70, brief: 'Same seed/style, 2+ brand colours, save 3+ to gallery.' },
  { id: 4, title: 'Copyright-safe rewrite', xp: 70, brief: 'Original subject, negative has watermark+logo, copyright checked.' },
  { id: 5, title: 'Campaign image set capstone', xp: 100, brief: 'Gallery 3+ aspect ratios, score 85+, zero criticals.' },
];
function hash(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return Math.abs(h); }

export function SimulatedArt({ ws, index, small }: { ws: WS; index: number; small?: boolean }) {
  const seed = ws.seed + index;
  const h = hash(`${seed}:${ws.prompt}:${index}`);
  const pal = ws.brand_colors.length >= 2 ? ws.brand_colors : ['#7c3aed', '#ede9fe', '#065f46'];
  const ratio: Record<string, number> = { '1:1': 1, '4:5': 0.8, '9:16': 0.5625, '16:9': 1.78, '3:2': 1.5 };
  const w = 300, ht = Math.round(w / (ratio[ws.aspect] || 1));
  const circles = Array.from({ length: 7 }, (_, i) => ({
    cx: (hash(`${h}-${i}`) % 260) + 20, cy: (hash(`${h}x${i}`) % Math.max(40, ht - 40)) + 20,
    r: 14 + (hash(`${h}r${i}`) % 42),
  }));
  return (
    <svg viewBox={`0 0 ${w} ${ht}`} width="100%" role="img" aria-label="Simulated AI illustration"
      style={{ display: 'block', width: '100%', height: 'auto', maxHeight: small ? 150 : undefined }}>
      <defs><linearGradient id={`g${h % 9999}-${index}`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor={pal[1]} /><stop offset="100%" stopColor={pal[0]} />
      </linearGradient></defs>
      <rect width={w} height={ht} fill={`url(#g${h % 9999}-${index})`} />
      {circles.map((c, i) => <circle key={i} cx={c.cx} cy={c.cy} r={c.r} fill={i % 2 ? pal[2] : pal[0]} opacity={0.28 + (i % 3) * 0.18} />)}
      <ellipse cx={150} cy={ht * 0.46} rx={52} ry={ht * 0.3} fill={pal[0]} opacity="0.9" />
      <circle cx={150} cy={ht * 0.24} r={26} fill="#f2c9a0" />
      <path d={`M98 ${ht * 0.82} Q150 ${ht * 0.42} 202 ${ht * 0.82} Z`} fill={pal[2]} opacity="0.92" />
      {ws.headline_space && <rect x={18} y={14} width={264} height={ht * 0.2} rx={10} fill="#ffffff" opacity="0.75" />}
      <text x={150} y={ht - 14} textAnchor="middle" fontSize="13" fontWeight="700" fill="#fff">
        {(ws.subject || 'AI illustration').slice(0, 34)}
      </text>
    </svg>
  );
}

const EMPTY_WS: WS = {
  prompt: '', subject: '', style: '', lighting: '', composition: '',
  aspect: '1:1', negative_prompt: '', seed: 0, variations: 4,
  brand_colors: [], use_case: '', headline_space: false,
  copyright_checked: false, ai_labelled: false, gallery: [],
  selected_variation: null, mode: 'independent',
};

export default function AiImageWorkspace({ scenario }: { scenario?: ScenarioContext } = {}) {
  const actual = scenario?.mode === 'actual';
  const base = actual ? EMPTY_WS : { ...EMPTY_WS, mode: 'guided' };
  const [ws, setWs] = useState<WS>(() => {
    try { const d = JSON.parse(localStorage.getItem(scenario ? scenario.storageKey('draft') : 'aiimage-draft') || '{}');
      // Discard an untouched old guided starter saved as a draft.
      if (!actual && d.prompt === GUIDED.prompt && d.subject === GUIDED.subject && !(d.gallery || []).length) return base;
      return { ...base, ...d }; }
    catch { return base; }
  });
  const [generated, setGenerated] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [taskId, setTaskId] = useState(1);
  const [view, setView] = useState<'create'|'gallery'|'tasks'>('create');
  const [passed, setPassed] = useState<number[]>(() => {
    try { return JSON.parse(localStorage.getItem(scenario ? scenario.storageKey('passed') : 'aiimage-passed') || '[]'); }
    catch { return []; }
  });
  // Guide auto-detection: guided defaults pre-fill prompt/style/checks/
  // selection, so a step counts only when the student actually performed
  // it. Every workspace edit flows through set(), so record which fields
  // the student touched; untouched defaults never pre-complete a step.
  const [touched, setTouched] = useState<ReadonlySet<keyof WS>>(new Set());
  const set = (patch: Partial<WS>) => {
    setTouched(prev => {
      const keys = Object.keys(patch) as (keyof WS)[];
      if (keys.every(k => prev.has(k))) return prev;
      const next = new Set(prev); keys.forEach(k => next.add(k)); return next;
    });
    setWs(prev => {
      const next = { ...prev, ...patch };
      try { localStorage.setItem(scenario ? scenario.storageKey('draft') : 'aiimage-draft', JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  };
  const score = useMemo(() => {
    let s = Math.min(25, ws.prompt.split(/\s+/).filter(Boolean).length * 1.2 + (ws.subject ? 5 : 0));
    s += (ws.style ? 10 : 0) + (ws.lighting ? 10 : 0) + (ws.composition ? 10 : 0) + 10;
    s += Math.min(15, ws.negative_prompt.split(',').filter(x => x.trim()).length * 3);
    s += (ws.brand_colors.length >= 2 ? 5 : 0) + (ws.copyright_checked ? 5 : 0) + (ws.ai_labelled ? 5 : 0);
    s += Math.min(10, ws.variations + ws.gallery.length * 2);
    return Math.round(s);
  }, [ws]);
  const copyrightHit = /mickey|disney|marvel|pokemon|harry potter|nike logo|celebrity face/i.test(ws.prompt);
  const reportRef = useRef(scenario?.report); reportRef.current = scenario?.report;
  useEffect(() => { reportRef.current?.({ workspace: ws, score: !actual && touched.size === 0 && !generated ? null : score }); }, [ws, score, actual, touched, generated]);

  // Auto-guide progress, read from real work — never a timer or checkbox.
  // Steps tick in order (each requires the previous), so the guide always
  // shows the next thing to perform:
  //  1 subject+style prompt: student edited subject/prompt AND chose a
  //    style, with a real subject and a prompt of 4+ words.
  //  2 composition+aspect: student set both controls themselves.
  //  3 generate: student pressed Generate with 2+ variations.
  //  4 copyright+AI label: student toggled both checks on and the prompt
  //    contains no copyrighted term.
  //  5 pick final: student selected a variation (grid/heart/U) or saved
  //    the selected image to the gallery.
  const guide = useMemo(() => {
    const words = ws.prompt.split(/\s+/).filter(Boolean).length;
    const raw = [
      (touched.has('subject') || touched.has('prompt')) && touched.has('style')
        && ws.subject.trim().length >= 3 && words >= 4 && !!ws.style,
      touched.has('composition') && touched.has('aspect')
        && !!ws.composition && !!ws.aspect,
      generated && ws.variations >= 2,
      touched.has('copyright_checked') && touched.has('ai_labelled')
        && ws.copyright_checked && ws.ai_labelled && !copyrightHit,
      (touched.has('selected_variation') || touched.has('gallery'))
        && ws.selected_variation !== null,
    ];
    const stepsDone = raw.map((done, i) => done && raw.slice(0, i).every(Boolean));
    const detail = `${stepsDone.filter(Boolean).length}/5 · prompt ${words} words`
      + ` · style ${ws.style || 'not chosen'} · ${ws.composition || 'no composition'} ${ws.aspect}`
      + ` · ${generated ? `${ws.variations} variations generated` : 'not generated yet'}`
      + ` · copyright ${!touched.has('copyright_checked') ? 'toggle to confirm' : ws.copyright_checked ? 'checked' : 'unchecked'}`
      + `, AI label ${!touched.has('ai_labelled') ? 'toggle to confirm' : ws.ai_labelled ? 'on' : 'off'}`
      + ` · final ${ws.selected_variation !== null && (touched.has('selected_variation') || touched.has('gallery')) ? `variation ${ws.selected_variation + 1}` : 'not picked'}`
      + ` · gallery ${ws.gallery.length}`;
    return { stepsDone, detail };
  }, [ws, touched, generated, copyrightHit]);
  // Emit on mount (even all-false, so manual checkboxes never show) and on
  // every relevant change. The microtask re-emit only ensures delivery:
  // ScenarioFlow registers its listener in a parent effect, which runs
  // after this child's mount effect, so the first emit can be missed.
  useEffect(() => {
    const progress = { toolId: 'aiimage', stepsDone: guide.stepsDone, detail: guide.detail };
    emitScenarioProgress(progress);
    let cancelled = false;
    queueMicrotask(() => { if (!cancelled) emitScenarioProgress(progress); });
    return () => { cancelled = true; };
  }, [guide]);

  async function generate() {
    setGenerated(true);
    try { setResult(await post('/simulators/aiimage/simulate/', { workspace: ws, attempt_id: `ui-${Date.now()}` })); }
    catch { setResult({ score, feedback: ['Backend offline — local simulated score shown.'] }); }
  }
  function saveToGallery() {
    set({ gallery: [...ws.gallery, { aspect: ws.aspect, seed: ws.seed, style: ws.style, title: ws.subject || 'AI image' }] });
  }
  async function grade() {
    try {
      const r: any = await post('/simulators/aiimage/tasks/grade/', { task_id: taskId, workspace: ws, attempt_id: `ui-${Date.now()}` });
      setResult(r);
      if (r.passed) { const p = [...new Set([...passed, taskId])]; setPassed(p); try { localStorage.setItem(scenario ? scenario.storageKey('passed') : 'aiimage-passed', JSON.stringify(p)); } catch { /* ignore */ } }
    } catch (e: any) { setResult({ feedback: [e.message || 'Grade failed — pass previous task first / backend offline.'] }); }
  }
  const sel = (label: string, key: keyof WS, options: string[]) => (
    <div><label>{label}</label><select value={String(ws[key])} onChange={e => set({ [key]: e.target.value } as Partial<WS>)}>
      <option value="">Select…</option>{options.map(o => <option key={o}>{o}</option>)}</select></div>
  );
  return (
    <div className="aiimage">
      <header className="topbar">
        <div className="brand"><span className="orb" /> ImageLab <span className="sim">SIMULATED · Module 10{scenario ? ` · ${scenario.business.name} (${scenario.business.category}, ${scenario.business.city})` : ''}</span></div>
        {!actual && <div className="scorepill">{touched.size || generated ? <>Prompt score <strong>{score}</strong>/100</> : 'No score yet — write your prompt first'}</div>}
      </header>
      <p className="sub">Imagine → grid → upscale / vary → gallery. Art is simulated SVG from prompt + seed, not a real image model.</p>
      <div className="warn">Copyright: never prompt copyrighted characters, brand logos, or a real person's face. Label saved images “AI-generated illustration”.
        {copyrightHit && <strong> ⚠ Copyrighted term in prompt — rewrite it.</strong>}</div>

      <div className="ai-layout"><div className="ai-main">
      {view === 'create' && <section id="ai-create" className="feed">
        <div className="feedhead"><span className="avatar">You</span><p><strong>/imagine</strong> {ws.prompt} <span className="params">--ar {ws.aspect} --seed {ws.seed} --style {ws.style || 'raw'} --v {ws.variations}</span></p></div>
        {!actual && !generated && <p className="hint">Empty workspace — no images yet. Write subject, style, composition and aspect in Parameters below, then press ↑ Generate. Reference styles are in the Parameters menu.</p>}
        <div className="vars">
          {(actual || generated ? Array.from({ length: ws.variations }, (_, i) => i) : []).map((i) => (
            <figure key={i} className={`var ${ws.selected_variation === i ? 'sel' : ''}`} onClick={() => set({ selected_variation: i })}>
              <SimulatedArt ws={ws} index={i} />
              <div className="actions">
                <button title="Upscale / save selected" onClick={e => { e.stopPropagation(); set({ selected_variation: i }); saveToGallery(); }}>U{i + 1}</button>
                <button title="Vary / new seed" onClick={e => { e.stopPropagation(); set({ seed: ws.seed + 100 + i }); }}>V{i + 1}</button>
                <button title="Select" onClick={e => { e.stopPropagation(); set({ selected_variation: i }); }}>{ws.selected_variation === i ? '♥' : '♡'}</button>
              </div>
              <figcaption>seed {ws.seed + i} · {ws.aspect} · AI-generated illustration (simulated)</figcaption>
            </figure>))}
        </div>
        {!actual && !generated && <p className="hint">Press ↑ Generate in the prompt bar below.</p>}
        {result?.feedback?.map((f: string, i: number) => <p key={i} className="unmet">{f}</p>)}
        {result?.critical_failures?.map((c: any, i: number) => <p key={i} className="unmet">Critical: {c.message}</p>)}
      </section>}

      {view === 'gallery' && <section id="ai-gallery" className="panel"><h3>Gallery ({ws.gallery.length})</h3>
        <div className="gallery">{ws.gallery.map((g, i) => (
          <div className="gitem" key={i}><SimulatedArt ws={{ ...ws, aspect: g.aspect, seed: g.seed, style: g.style }} index={0} small />
            <div>{g.title}<br />{g.aspect} · seed {g.seed}</div></div>))}
          {!ws.gallery.length && <p className="hint">No saved images yet. Hover a grid image and press U to save.</p>}</div>
      </section>}

      {!actual && view === 'tasks' && <section id="ai-tasks" className="panel"><h3>Mini tasks — 5 missions, 350 XP</h3>
        <div className="tasks">{TASKS.map(t => (
          <div className={`task ${taskId === t.id ? 'active' : ''}`} key={t.id} onClick={() => setTaskId(t.id)}>
            <strong>{t.id}. {t.title}</strong> · {t.xp} XP {passed.includes(t.id) ? '✅ Passed' : ''}
            <div>{t.brief}</div>
          </div>))}</div>
        <button className="primary" onClick={grade}>Grade task {taskId}</button>
        {result?.checks?.map((c: any, i: number) => (
          <p key={i} className={c.met ? 'met' : 'unmet'}>{c.met ? '✓' : '✗'} {c.criterion} — target {String(c.target)}, achieved {String(c.achieved)}</p>))}
        {result?.passed && <p className="met"><strong>Passed! +{result.xp} XP</strong></p>}
      </section>}
      </div>
      <aside className="ai-rail">
        <h3>Workspace</h3>
        <div className="ai-menu-label">Menu</div>
        <div className="ai-menu" role="navigation" aria-label="Workspace menu">
          <button type="button" className={view === 'create' ? 'active' : ''} aria-current={view === 'create' ? 'page' : undefined} onClick={() => setView('create')}>🎨 Create</button>
          <button type="button" className={view === 'gallery' ? 'active' : ''} aria-current={view === 'gallery' ? 'page' : undefined} onClick={() => setView('gallery')}>🖼 Gallery ({ws.gallery.length})</button>
          {!actual && <button type="button" className={view === 'tasks' ? 'active' : ''} aria-current={view === 'tasks' ? 'page' : undefined} onClick={() => setView('tasks')}>🎓 Tasks (5)</button>}
        </div>
        {!scenario && <><label>Mode</label>
        <select aria-label="Mode" value={ws.mode} onChange={e => set({ mode: e.target.value })}>
          <option value="guided">Guided</option>
          <option value="independent">Independent</option>
        </select></>}
        {!actual && <><label>Task</label>
        <select aria-label="Active task" value={taskId} onChange={e => { setTaskId(Number(e.target.value)); setView('tasks'); }}>
          {TASKS.map(t => <option key={t.id} value={t.id}>{t.id}. {t.title} · {t.xp} XP{passed.includes(t.id) ? ' ✅' : ''}</option>)}
        </select></>}
        {!actual && <div className="rail-stat">{touched.size || generated ? <>Prompt score <strong>{score}</strong>/100</> : 'Prompt score — after you write'}</div>}
        <div className="rail-stat">Gallery <strong>{ws.gallery.length}</strong> saved</div>
        <button className="primary" onClick={generate}>↑ Generate</button>
        <button className="ghost" onClick={saveToGallery}>Save selected</button>
      </aside>
      </div>

      <div className="promptdock">
        <details className="params-panel">
          <summary>Parameters — subject, style, lighting, composition, negative, seed, brand</summary>
          <div className="paramgrid">
            <div><label>Subject</label><input value={ws.subject} onChange={e => set({ subject: e.target.value })} /></div>
            {sel('Style', 'style', ['product photography', 'lifestyle photography', 'flat illustration', '3d render', 'minimal poster', 'festive campaign'])}
            {sel('Lighting', 'lighting', ['soft daylight', 'studio softbox', 'golden hour', 'bright ecommerce', 'moody rim light'])}
            {sel('Composition', 'composition', ['centered hero', 'rule of thirds', 'flat lay', 'close-up detail', 'negative space top for headline', 'negative space left for copy'])}
            {sel('Use case', 'use_case', ['instagram post', 'reel cover', 'ad creative', 'website banner', 'product listing', 'story'])}
            <div><label>Variations</label><input type="number" min={1} max={8} value={ws.variations} onChange={e => set({ variations: Number(e.target.value) })} /></div>
            <div><label>Negative prompt</label><input value={ws.negative_prompt} onChange={e => set({ negative_prompt: e.target.value })} placeholder={actual ? '' : 'blurry, extra fingers, watermark, text, logo'} /></div>
            <div><label>Seed</label><input type="number" value={ws.seed} onChange={e => set({ seed: Number(e.target.value) })} /></div>
            <div><label>Brand colours (comma hex)</label><input value={ws.brand_colors.join(',')} onChange={e => set({ brand_colors: e.target.value.split(',').map(x => x.trim()).filter(Boolean) })} /></div>
          </div>
          <div className="checks">
            <label className="check"><input type="checkbox" checked={ws.headline_space} onChange={e => set({ headline_space: e.target.checked })} /> Headline space</label>
            <label className="check"><input type="checkbox" checked={ws.copyright_checked} onChange={e => set({ copyright_checked: e.target.checked })} /> Copyright checked</label>
            <label className="check"><input type="checkbox" checked={ws.ai_labelled} onChange={e => set({ ai_labelled: e.target.checked })} /> Label AI-generated</label>
            <button className="ghost" onClick={() => set({ seed: ws.seed + 100 })}>New seed</button>
            <button className="ghost" onClick={saveToGallery}>Save selected</button>
          </div>
        </details>
        <div className="promptbar">
          <span className="slash">/imagine</span>
          <textarea rows={2} value={ws.prompt} onChange={e => set({ prompt: e.target.value })} placeholder="Describe the image you want to create…" />
          <select aria-label="Aspect ratio" value={ws.aspect} onChange={e => set({ aspect: e.target.value })}>
            {['1:1', '4:5', '9:16', '16:9', '3:2'].map(o => <option key={o}>{o}</option>)}
          </select>
          <button className="generate" onClick={generate} title="Generate variations">↑</button>
        </div>
        <div className="chips"><span>--ar {ws.aspect}</span><span>--seed {ws.seed}</span><span>--style {ws.style || 'raw'}</span>{!actual && touched.size > 0 && <span>{score >= 70 ? 'mastery prompt' : 'add detail / style / negative'}</span>}</div>
      </div>
    </div>
  );
}
