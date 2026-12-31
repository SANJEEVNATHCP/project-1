import { useEffect, useMemo, useRef, useState } from 'react';
import { emitScenarioProgress, type ScenarioContext } from '../scenario-contract';
import { api } from '../api';
import './promptlibrary.css';

/* Personal Prompt Library — Tool 20, Module 11. Own branding, SIMULATED.
   Save prompts in folders with tags, star favorites, keep version history,
   search/reuse with {{variables}}, export a portfolio. API-first with a
   local mirror so it also works before parent wiring. */

type Folder = { id: string; name: string; color: string };
type Version = { version: number; body: string; note: string };
type Prompt = {
  id: string; title: string; body: string; folder_id: string;
  tags: string[]; favorite: boolean; module: string; purpose: string;
  example_output: string; rating: number; use_count: number;
  versions: Version[];
};
type Workspace = {
  mode: 'guided' | 'independent'; folders: Folder[]; prompts: Prompt[];
  export: { format: string; portfolio_title: string; bio: string;
    include_versions: boolean; include_examples: boolean;
    selected_ids: string[] };
};
/* Auto-guide interaction flags: seeded folders/prompts/tags/versions must
   never pre-complete a step, so each step needs a real student action
   (recorded here) plus the matching live state. Persisted per scenario so
   a reload keeps earned ticks; no timer, no manual checkbox. */
type GuideFlags = {
  createdFolder: boolean; taggedPromptIds: string[];
  addedPromptIds: string[]; savedVersion: boolean;
  searched: boolean; exported: boolean;
};
const EMPTY_GUIDE: GuideFlags = { createdFolder: false, taggedPromptIds: [],
  addedPromptIds: [], savedVersion: false, searched: false, exported: false };
type Task = { id: number; title: string; xp: number; brief: string;
  criteria: string[]; status?: string };
type Grade = { passed: boolean; xp: number; quality_score: number;
  criteria: { label: string; target: string; achieved: any; met: boolean;
    hint: string }[];
  critical_failures: { code: string; detail: string }[];
  feedback: string[] };

const MODULES = ['M03 SEO', 'M04 Content', 'M05 Social', 'M06 Google Ads',
  'M07 Meta Ads', 'M08 Email/WhatsApp', 'M09 GA4 Analytics',
  'M11 Prompt Engineering', 'M12 Agents', 'M13 Automation', 'M14B CRM', 'M14C Security', 'M15 Capstone'];
const uid = () => Math.random().toString(36).slice(2, 9);
const vars = (b: string) =>
  [...new Set([...(b || '').matchAll(/\{\{\s*([a-zA-Z]\w*)\s*\}\}/g)].map(m => m[1]))];

function quality(p: Prompt) {
  const b = (p.body || '').toLowerCase(); let s = 0;
  if (/you are|act as|role:/.test(b)) s += 15;
  if (/context|brand|audience|business/.test(b)) s += 15;
  if (/write|create|generate|analyse|analyze|list|draft/.test(b)) s += 20;
  if (/format|table|bullet|headings|json|characters/.test(b)) s += 15;
  if (/do not|avoid|only|must|tone|limit/.test(b)) s += 15;
  s += Math.min(20, vars(p.body).length * 7);
  return p.body.length < 60 ? Math.min(s, 30) : s;
}

const STARTER: Workspace = {
  mode: 'guided',
  folders: [
    { id: 'seo', name: 'SEO & Content', color: '#0f766e' },
    { id: 'ads', name: 'Paid Ads', color: '#1d4ed8' },
    { id: 'social', name: 'Social Media', color: '#be185d' },
    { id: 'email', name: 'Email & WhatsApp', color: '#b45309' },
    { id: 'analytics', name: 'Analytics & CRM', color: '#6d28d9' },
  ],
  prompts: [{
    id: 'p1', title: 'Instagram caption writer', folder_id: 'social',
    tags: ['caption', 'instagram'], favorite: false, module: 'M05 Social',
    purpose: 'Daily captions in minutes', example_output: '', rating: 0,
    use_count: 0,
    body: 'You are a social media copywriter. Context: {{brand}} sells to {{audience}}. Write 3 captions for {{product}}. Format: bullet list, under 40 words each. Tone: friendly. Do not use fake claims.',
    versions: [{ version: 1, note: 'First saved version',
      body: 'You are a social media copywriter. Context: {{brand}} sells to {{audience}}. Write 3 captions for {{product}}. Format: bullet list, under 40 words each. Tone: friendly. Do not use fake claims.' }],
  }],
  export: { format: 'markdown', portfolio_title: '', bio: '',
    include_versions: true, include_examples: true, selected_ids: [] },
};

const LOCAL_TASKS: Task[] = [
  { id: 1, xp: 50, title: 'Save your first 3 prompts',
    brief: 'Save 3+ prompts, each in a folder with 2+ tags.',
    criteria: ['3+ prompts', 'All filed', '2+ tags each'] },
  { id: 2, xp: 60, title: 'Organise like a professional',
    brief: '5+ prompts across 3+ folders, star 2 favorites.',
    criteria: ['5+ prompts', '3+ folders used', '2+ favorites'] },
  { id: 3, xp: 70, title: 'Version and improve one prompt',
    brief: 'One prompt through 3 versions with notes; latest uses {{variables}} + format.',
    criteria: ['3+ versions', 'Notes written', 'Variables + format'] },
  { id: 4, xp: 70, title: 'Make prompts reusable',
    brief: '3+ prompts with {{variables}}, 5+ total uses, favorites rated 4+.',
    criteria: ['3+ with variables', '5+ uses', 'Favorites rated 4+'] },
  { id: 5, xp: 100, title: 'Export your prompt portfolio',
    brief: '8+ prompts, 4+ folders, 3+ modules, title + bio, export selected, score 85+.',
    criteria: ['8+ prompts', '4+ folders', '3+ modules', 'Title + bio', 'Score 85+'] },
];

function localGrade(taskId: number, ws: Workspace): Grade {
  const ps = ws.prompts;
  const foldersUsed = new Set(ps.map(p => p.folder_id).filter(Boolean)).size;
  const modules = new Set(ps.map(p => p.module).filter(Boolean)).size;
  const favs = ps.filter(p => p.favorite);
  const best = [...ps].sort((a, b) => b.versions.length - a.versions.length)[0];
  const avgQ = ps.length ? ps.reduce((a, p) => a + quality(p), 0) / ps.length : 0;
  const score = Math.min(100, Math.round(
    Math.min(20, ps.length * 2) + (ps.length && ps.every(p => p.folder_id) ? 20 : 8)
    + avgQ * 0.25 + Math.min(15, ps.filter(p => vars(p.body).length).length * 3)
    + (best && best.versions.length >= 3 ? 10 : 4)
    + (ws.export.portfolio_title && ws.export.bio ? 10 : 0)));
  const crit = ps.filter(p => /[\w.+-]+@[\w-]+\.[\w.]+/.test(p.body)
    || /fake reviews|buy followers/i.test(p.body))
    .map(p => ({ code: 'unsafe', detail: `"${p.title}" contains personal data or a deceptive request.` }));
  const c = (label: string, target: string, achieved: any, met: boolean, hint: string) =>
    ({ label, target, achieved, met, hint });
  const checks: Record<number, Grade['criteria']> = {
    1: [c('Prompts saved', '3+', ps.length, ps.length >= 3, '+ New prompt'),
      c('All filed', '0 uncategorised', ps.filter(p => !p.folder_id).length,
        ps.length >= 3 && ps.every(p => p.folder_id), 'Pick a folder'),
      c('2+ tags each', 'all', ps.filter(p => p.tags.length < 2).length,
        ps.length >= 3 && ps.every(p => p.tags.length >= 2), 'Task + channel tags')],
    2: [c('Prompts', '5+', ps.length, ps.length >= 5, 'Save more'),
      c('Folders used', '3+', foldersUsed, foldersUsed >= 3, 'Spread across folders'),
      c('Favorites', '2+', favs.length, favs.length >= 2, 'Star best prompts')],
    3: [c('Versions', '3+', best?.versions.length || 0,
        (best?.versions.length || 0) >= 3, 'Save version after edits'),
      c('Notes', 'all noted', best?.versions.filter(v => v.note).length || 0,
        !!best && best.versions.length >= 3 && best.versions.every(v => v.note),
        'Note what changed'),
      c('Variables + format', 'yes', vars(best?.body || '').join(', '),
        !!best && vars(best.body).length > 0 && /format|bullet|table/i.test(best.body),
        'Add {{brand}} + format line')],
    4: [c('With {{variables}}', '3+', ps.filter(p => vars(p.body).length).length,
        ps.filter(p => vars(p.body).length).length >= 3, 'Use {{brand}}'),
      c('Total uses', '5+', ps.reduce((a, p) => a + p.use_count, 0),
        ps.reduce((a, p) => a + p.use_count, 0) >= 5, 'Copy/use prompts'),
      c('Favorites rated 4+', 'all', favs.filter(p => p.rating >= 4).length,
        favs.length > 0 && favs.every(p => p.rating >= 4), 'Rate favorites')],
    5: [c('Prompts', '8+', ps.length, ps.length >= 8, 'Full module set'),
      c('Folders used', '4+', foldersUsed, foldersUsed >= 4, 'Cover channels'),
      c('Modules', '3+', modules, modules >= 3, 'Tag by module'),
      c('Title + bio', 'both', !!(ws.export.portfolio_title && ws.export.bio),
        !!(ws.export.portfolio_title && ws.export.bio), 'Export panel'),
      c('Score 85+', '85+', score, score >= 85 && !crit.length,
        'Role, context, format, variables')],
  };
  const rows = checks[taskId];
  const passed = rows.every(r => r.met) && !crit.length;
  return { passed, xp: passed ? LOCAL_TASKS[taskId - 1].xp : 0,
    quality_score: score, criteria: rows, critical_failures: crit,
    feedback: passed ? ['Task passed. Next task unlocked.']
      : ['Fix the unmet criteria, then grade again.'] };
}

export default function PromptLibrary({ scenario }: { scenario?: ScenarioContext } = {}) {
  const actual = scenario?.mode === 'actual';
  const freshWs = (): Workspace => actual
    ? { mode: 'independent', folders: STARTER.folders, prompts: [],
        export: { format: 'markdown', portfolio_title: '', bio: '',
          include_versions: true, include_examples: true, selected_ids: [] } }
    : { mode: 'guided', folders: [], prompts: [],
        export: { format: 'markdown', portfolio_title: '', bio: '',
          include_versions: true, include_examples: true, selected_ids: [] } };
  const [ws, setWs] = useState<Workspace>(() => {
    try {
      const saved = localStorage.getItem(scenario ? scenario.storageKey('draft') : 'promptlibrary-ws');
      if (saved) { const d = JSON.parse(saved);
        if (!actual && JSON.stringify(d) === JSON.stringify(STARTER)) return freshWs();
        return d; }
      return freshWs();
    } catch { return freshWs(); }
  });
  const [folderFilter, setFolderFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [tagFilter, setTagFilter] = useState('');
  const [favOnly, setFavOnly] = useState(false);
  const [selectedId, setSelectedId] = useState(ws.prompts[0]?.id || '');
  const [tab, setTab] = useState<'library' | 'export' | 'tasks'>('library');
  const [tasks, setTasks] = useState<Task[]>(LOCAL_TASKS);
  const [passed, setPassed] = useState<number[]>(() => {
    try { return JSON.parse(localStorage.getItem(scenario ? scenario.storageKey('passed') : 'promptlibrary-passed') || '[]'); }
    catch { return []; }
  });
  const [grade, setGrade] = useState<Grade | null>(null);
  const [toast, setToast] = useState('');
  const [newFolder, setNewFolder] = useState('');
  const [versionNote, setVersionNote] = useState('');
  const guideKey = scenario ? scenario.storageKey('guide') : 'promptlibrary-guide';
  const [guide, setGuide] = useState<GuideFlags>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(guideKey) || '{}');
      return { ...EMPTY_GUIDE, ...saved,
        taggedPromptIds: Array.isArray(saved.taggedPromptIds) ? saved.taggedPromptIds : [],
        addedPromptIds: Array.isArray(saved.addedPromptIds) ? saved.addedPromptIds : [] };
    } catch { return EMPTY_GUIDE; }
  });
  const markGuide = (part: Partial<GuideFlags>) =>
    setGuide(g => ({ ...g, ...part }));
  const markGuideId = (key: 'taggedPromptIds' | 'addedPromptIds', id: string) =>
    setGuide(g => g[key].includes(id) ? g : { ...g, [key]: [...g[key], id] });

  useEffect(() => { try { localStorage.setItem(scenario ? scenario.storageKey('draft') : 'promptlibrary-ws', JSON.stringify(ws)); } catch { /* ignore */ } }, [ws]); // eslint-disable-line react-hooks/exhaustive-deps
  const reportRef = useRef(scenario?.report); reportRef.current = scenario?.report;
  useEffect(() => { reportRef.current?.({ workspace: ws, score: grade?.quality_score ?? (!actual && !ws.prompts.length ? null : localGrade(5, ws).quality_score) }); }, [ws, grade, actual]);
  useEffect(() => {
    api('/simulators/promptlibrary/tasks/').then(d => {
      if (d?.tasks?.length) {
        setTasks(d.tasks);
        setPassed(d.tasks.filter((t: Task) => t.status === 'passed')
          .map((t: Task) => t.id));
      }
    }).catch(() => { /* local fallback */ });
  }, []);

  const selected = ws.prompts.find(p => p.id === selectedId) || ws.prompts[0];
  const allTags = useMemo(() =>
    [...new Set(ws.prompts.flatMap(p => p.tags))].sort(), [ws]);
  const visible = ws.prompts.filter(p =>
    (folderFilter === 'all' || p.folder_id === folderFilter)
    && (!favOnly || p.favorite)
    && (!tagFilter || p.tags.includes(tagFilter))
    && (!search || `${p.title} ${p.body} ${p.tags.join(' ')}`
      .toLowerCase().includes(search.toLowerCase())));

  useEffect(() => { try { localStorage.setItem(guideKey, JSON.stringify(guide)); } catch { /* ignore */ } }, [guide]); // eslint-disable-line react-hooks/exhaustive-deps
  // Auto-guide: emit on mount (even all-false) and on every real change.
  // ScenarioFlow ticks steps itself and shows the next one. Actual mode is
  // unguided, so it emits nothing and behaves exactly as before.
  useEffect(() => {
    if (actual) return;
    const tagged = ws.prompts.some(p =>
      guide.taggedPromptIds.includes(p.id) && p.tags.length >= 2);
    const added = ws.prompts.filter(p => guide.addedPromptIds.includes(p.id));
    const bestQuality = added.length
      ? Math.max(...added.map(p => quality(p))) : 0;
    const maxVersions = ws.prompts.length
      ? Math.max(...ws.prompts.map(p => p.versions.length)) : 0;
    const favourites = ws.prompts.filter(p => p.favorite).length;
    const rawSteps = [
      // 1 Create folders and tags: own folder added + tags edited on a
      // prompt that still carries 2+ tags (seeded ones don't count).
      guide.createdFolder && ws.folders.length >= 1 && tagged,
      // 2 Add prompt with quality check: a student-added prompt whose
      // live quality score passes 60/100.
      added.length > 0 && bestQuality >= 60,
      // 3 Save versions: Save-version clicked and a prompt really has v2+.
      guide.savedVersion && maxVersions >= 2,
      // 4 Search and favourite: a real search typed + a prompt starred now.
      guide.searched && favourites > 0,
      // 5 Export portfolio: portfolio downloaded/copied with prompts in it.
      guide.exported && ws.prompts.length > 0,
    ];
    const stepsDone = rawSteps.map((d, i) => d && rawSteps.slice(0, i).every(Boolean));
    const progress = { toolId: 'promptlibrary', stepsDone,
      detail: `${stepsDone.filter(Boolean).length}/5 · `
        + `folder ${guide.createdFolder ? 'created' : 'create one'} · `
        + `tags ${tagged ? 'done' : 'edit a prompt to 2+ tags'} · `
        + `new prompt quality ${bestQuality}/100 (need 60+) · `
        + `versions up to v${maxVersions} · `
        + `search ${guide.searched ? 'done' : 'try the search box'} · `
        + `favourites ${favourites} · `
        + `export ${guide.exported ? 'done' : 'not yet'}` };
    emitScenarioProgress(progress);
    queueMicrotask(() => emitScenarioProgress(progress)); // parent listener registers after child mount effect
  }, [ws, guide, actual]);

  const patch = (id: string, part: Partial<Prompt>) =>
    setWs(w => ({ ...w, prompts: w.prompts.map(p =>
      p.id === id ? { ...p, ...part } : p) }));

  const addPrompt = () => {
    const p: Prompt = { id: uid(), title: 'New prompt', folder_id: '',
      tags: [], favorite: false, module: 'M11 Prompt Engineering',
      purpose: '', example_output: '', rating: 0, use_count: 0,
      body: '', versions: [] };
    p.versions = [{ version: 1, body: p.body, note: 'First saved version' }];
    setWs(w => ({ ...w, prompts: [p, ...w.prompts] }));
    markGuideId('addedPromptIds', p.id);
    setSelectedId(p.id); setTab('library');
  };

  const saveVersion = () => {
    if (!selected) return;
    patch(selected.id, { versions: [...selected.versions, {
      version: selected.versions.length + 1, body: selected.body,
      note: versionNote || 'Improved version' }] });
    markGuide({ savedVersion: true });
    setVersionNote(''); flash('Version saved');
  };

  const usePrompt = async (p: Prompt) => {
    patch(p.id, { use_count: p.use_count + 1 });
    try { await navigator.clipboard.writeText(p.body); flash('Copied — use logged'); }
    catch { flash('Use logged (clipboard blocked)'); }
  };

  const flash = (m: string) => { setToast(m); setTimeout(() => setToast(''), 2600); };

  const portfolio = useMemo(() => {
    const sel = new Set(ws.export.selected_ids);
    const list = ws.prompts.filter(p => !sel.size || sel.has(p.id));
    if (ws.export.format === 'json') return JSON.stringify({
      title: ws.export.portfolio_title || 'My Prompt Portfolio',
      bio: ws.export.bio, prompts: list }, null, 2);
    const fname = (id: string) =>
      ws.folders.find(f => f.id === id)?.name || 'Uncategorised';
    return [`# ${ws.export.portfolio_title || 'My Prompt Portfolio'}`, '',
      ws.export.bio, '',
      ...list.flatMap(p => [`## ${p.title}`,
        `**Folder:** ${fname(p.folder_id)} · **Module:** ${p.module} · **Tags:** ${p.tags.join(', ')}`,
        '', '```', p.body, '```', '',
        ...(ws.export.include_examples && p.example_output
          ? [`**Example output:** ${p.example_output}`, ''] : []),
        ...(ws.export.include_versions && p.versions.length
          ? ['**Versions:** ' + p.versions.map(v => `v${v.version} ${v.note}`).join(' · '), '']
          : [])])].join('\n');
  }, [ws]);

  const download = () => {
    const ext = ws.export.format === 'json' ? 'json' : 'md';
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([portfolio], { type: 'text/plain' }));
    a.download = `prompt-portfolio.${ext}`; a.click();
    URL.revokeObjectURL(a.href);
    if (ws.prompts.length) markGuide({ exported: true });
    flash('Portfolio downloaded');
  };

  const gradeTask = async (task: Task) => {
    let result: Grade;
    try {
      result = await api('/simulators/promptlibrary/tasks/grade/', {
        method: 'POST',
        body: JSON.stringify({ task_id: task.id, workspace: ws,
          attempt_id: `${Date.now()}` }) });
    } catch { result = localGrade(task.id, ws); }
    setGrade(result);
    if (result.passed && !passed.includes(task.id)) {
      const next = [...passed, task.id];
      setPassed(next);
      try { localStorage.setItem(scenario ? scenario.storageKey('passed') : 'promptlibrary-passed', JSON.stringify(next)); } catch { /* ignore */ }
    }
  };

  const xp = tasks.filter(t => passed.includes(t.id))
    .reduce((a, t) => a + t.xp, 0);

  return (
    <div className="promptlibrary">
      <header className="pl-head">
        <div>
          <h2>📚 Personal Prompt Library</h2>
          <p>Tool 20 · Module 11 Prompt Engineering{scenario ? ` · ${scenario.business.name} (${scenario.business.category}, ${scenario.business.city})` : ''} ·{' '}
            <span className="pl-badge">SIMULATED educational data</span></p>
        </div>
        <div className="pl-head-actions">
          {!actual && <span className="pl-xp">{xp} XP</span>}
          {!scenario && <button onClick={() => setWs({ ...freshWs(),
            mode: ws.mode === 'guided' ? 'independent' : 'guided' })}>
            {ws.mode === 'guided' ? 'Guided' : 'Independent'} mode</button>}
          <button className="pl-primary" onClick={addPrompt}>+ New prompt</button>
        </div>
      </header>
      {toast && <div className="pl-toast">{toast}</div>}
      <div className="pl-workspace"><div className="pl-main">

      {tab === 'library' && (
        <div className="pl-grid">
          <aside className="pl-side"><div className="pl-workspace"><span className="pl-ws-avatar">P</span><div><strong>Prompt Library</strong><span>Private workspace</span></div></div><div className="pl-side-label">Search</div>
            <input placeholder="🔍 Search title, body, tags…" value={search}
              onChange={e => { setSearch(e.target.value);
                if (e.target.value.trim().length >= 2)
                  markGuide({ searched: true }); }} />
            <button className={folderFilter === 'all' ? 'active' : ''}
              onClick={() => setFolderFilter('all')}>
              📄 All prompts ({ws.prompts.length})</button>
            {ws.folders.map(f => (
              <button key={f.id}
                className={folderFilter === f.id ? 'active' : ''}
                onClick={() => setFolderFilter(f.id)}>
                <span className="pl-dot" style={{ background: f.color }} />
                {f.name} ({ws.prompts.filter(p => p.folder_id === f.id).length})
              </button>))}
            <div className="pl-newfolder">
              <input placeholder="New folder name" value={newFolder}
                onChange={e => setNewFolder(e.target.value)} />
              <button onClick={() => {
                if (!newFolder.trim()) return;
                setWs(w => ({ ...w, folders: [...w.folders,
                  { id: uid(), name: newFolder.trim(), color: '#334155' }] }));
                markGuide({ createdFolder: true });
                setNewFolder('');
              }}>Add</button>
            </div>
            <label className="pl-check">
              <input type="checkbox" checked={favOnly}
                onChange={e => setFavOnly(e.target.checked)} /> ★ Favorites only
            </label>
            <div className="pl-tags">
              {allTags.map(t => (
                <button key={t} className={tagFilter === t ? 'active' : ''}
                  onClick={() => setTagFilter(tagFilter === t ? '' : t)}>
                  #{t}</button>))}
            </div>
            {!actual && <p className="pl-hint">Folders by channel, tags by task.
              {'{{variables}}'} make a prompt reusable for any client.
              Never save personal data or deceptive prompts.</p>}
          </aside>

          <section className="pl-list">
            {visible.length === 0 && <p className="pl-empty">
              Empty library — create a folder, then + New prompt and write it yourself (role, context, {'{{variables}}'}, format).</p>}
            {visible.map(p => (
              <article key={p.id}
                className={`pl-card ${selected?.id === p.id ? 'sel' : ''}`}
                onClick={() => setSelectedId(p.id)}>
                <div className="pl-card-top">
                  <strong><span className="pl-page-icon">📄</span>{p.title}</strong>
                  <button className="pl-star" title="Favorite"
                    onClick={e => { e.stopPropagation();
                      patch(p.id, { favorite: !p.favorite }); }}>
                    {p.favorite ? '★' : '☆'}</button>
                </div>
                <p>{p.body.slice(0, 130)}…</p>
                <div className="pl-meta">
                  <span>{ws.folders.find(f => f.id === p.folder_id)?.name
                    || 'Uncategorised'}</span>
                  <span>{p.module}</span>
                  {!actual && <span>Quality {quality(p)}/100</span>}
                  <span>Used {p.use_count}×</span>
                  <span>v{p.versions.length}</span>
                </div>
                <div className="pl-chips">
                  {p.tags.map(t => <span key={t}>#{t}</span>)}
                  {vars(p.body).map(v => <span key={v} className="var">
                    {`{{${v}}}`}</span>)}
                </div>
              </article>))}
          </section>

          {selected && (
            <section className="pl-editor"><div className="pl-breadcrumb">Prompt Library <span>/</span> {ws.folders.find(f => f.id === selected.folder_id)?.name || 'Uncategorised'} <span>/</span> {selected.title}</div><div className="pl-doc-icon">📄</div><div className="pl-props-label">Properties</div>
              <label>Title<input value={selected.title}
                onChange={e => patch(selected.id, { title: e.target.value })} /></label>
              <div className="pl-row">
                <label>Folder<select value={selected.folder_id}
                  onChange={e => patch(selected.id, { folder_id: e.target.value })}>
                  <option value="">Uncategorised</option>
                  {ws.folders.map(f => <option key={f.id} value={f.id}>
                    {f.name}</option>)}
                </select></label>
                <label>Module<select value={selected.module}
                  onChange={e => patch(selected.id, { module: e.target.value })}>
                  {MODULES.map(m => <option key={m}>{m}</option>)}
                </select></label>
              </div>
              <label>Tags (comma separated)
                <input value={selected.tags.join(', ')}
                  onChange={e => { markGuideId('taggedPromptIds', selected.id);
                    patch(selected.id, { tags: e.target.value
                      .split(',').map(t => t.trim().toLowerCase()).filter(Boolean) }); }} />
              </label>
              <label>Purpose<input value={selected.purpose}
                placeholder="What job does this prompt do?"
                onChange={e => patch(selected.id, { purpose: e.target.value })} /></label>
              <label>Prompt body{actual ? '' : ` — quality ${quality(selected)}/100`}
                <textarea rows={8} value={selected.body}
                  onChange={e => patch(selected.id, { body: e.target.value })} />
              </label>
              <div className="pl-chips">
                {vars(selected.body).map(v =>
                  <span key={v} className="var">{`{{${v}}}`}</span>)}
                {!actual && !vars(selected.body).length &&
                  <span className="pl-warn">No {'{{variables}}'} yet — add {'{{brand}}'} {'{{audience}}'}</span>}
              </div>
              <label>Example output
                <textarea rows={3} value={selected.example_output}
                  onChange={e => patch(selected.id,
                    { example_output: e.target.value })} /></label>
              <div className="pl-row">
                <label>Rating (0–5)
                  <input type="number" min={0} max={5} step={1}
                    value={selected.rating}
                    onChange={e => patch(selected.id,
                      { rating: Number(e.target.value) })} /></label>
                <div className="pl-actions">
                  <button onClick={() => usePrompt(selected)}>
                    Use / copy ({selected.use_count})</button>
                  <button onClick={() => {
                    setWs(w => ({ ...w, prompts:
                      w.prompts.filter(p => p.id !== selected.id) }));
                    flash('Prompt deleted');
                  }}>Delete</button>
                </div>
              </div>
              <div className="pl-versions">
                <h4>Version history</h4>
                {selected.versions.map(v => (
                  <div key={v.version} className="pl-version">
                    <strong>v{v.version}</strong> {v.note}
                    <button onClick={() => patch(selected.id, { body: v.body })}>
                      Restore</button>
                    <p>{v.body.slice(0, 160)}…</p>
                  </div>))}
                <div className="pl-row">
                  <input placeholder="What changed in this version?"
                    value={versionNote}
                    onChange={e => setVersionNote(e.target.value)} />
                  <button className="pl-primary" onClick={saveVersion}>
                    Save as v{selected.versions.length + 1}</button>
                </div>
              </div>
            </section>)}
        </div>)}

      {tab === 'export' && (
        <div className="pl-export">
          <section>
            <h3>Portfolio export</h3>
            <label>Portfolio title
              <input value={ws.export.portfolio_title}
                placeholder="Your name — Digital Marketing Prompt Portfolio"
                onChange={e => setWs(w => ({ ...w, export:
                  { ...w.export, portfolio_title: e.target.value } }))} /></label>
            <label>Bio (1–2 lines)
              <textarea rows={3} value={ws.export.bio}
                onChange={e => setWs(w => ({ ...w, export:
                  { ...w.export, bio: e.target.value } }))} /></label>
            <label>Format<select value={ws.export.format}
              onChange={e => setWs(w => ({ ...w, export:
                { ...w.export, format: e.target.value } }))}>
              <option value="markdown">Markdown</option>
              <option value="json">JSON</option>
              <option value="text">Text</option></select></label>
            <label className="pl-check"><input type="checkbox"
              checked={ws.export.include_versions}
              onChange={e => setWs(w => ({ ...w, export:
                { ...w.export, include_versions: e.target.checked } }))} />
              Include version history</label>
            <label className="pl-check"><input type="checkbox"
              checked={ws.export.include_examples}
              onChange={e => setWs(w => ({ ...w, export:
                { ...w.export, include_examples: e.target.checked } }))} />
              Include example outputs</label>
            <h4>Select prompts ({ws.export.selected_ids.length} selected)</h4>
            {ws.prompts.map(p => (
              <label key={p.id} className="pl-check">
                <input type="checkbox"
                  checked={ws.export.selected_ids.includes(p.id)}
                  onChange={e => setWs(w => ({ ...w, export: { ...w.export,
                    selected_ids: e.target.checked
                      ? [...w.export.selected_ids, p.id]
                      : w.export.selected_ids.filter(id => id !== p.id) } }))} />
                {p.title} <span className="pl-dim">({p.module})</span>
              </label>))}
            <div className="pl-actions">
              <button className="pl-primary" onClick={download}>Download portfolio</button>
              <button onClick={async () => {
                try { await navigator.clipboard.writeText(portfolio);
                  if (ws.prompts.length) markGuide({ exported: true });
                  flash('Portfolio copied'); } catch { flash('Clipboard blocked'); }
              }}>Copy</button>
            </div>
          </section>
          <pre className="pl-preview">{portfolio}</pre>
        </div>)}

      {!actual && tab === 'tasks' && (
        <div className="pl-tasks">
          {tasks.map((t, i) => {
            const locked = i > 0 && !passed.includes(tasks[i - 1].id);
            return (
              <article key={t.id} className="pl-task">
                <div className="pl-card-top">
                  <strong>{passed.includes(t.id) ? '✅' : locked ? '🔒' : '🎯'}{' '}
                    Task {t.id}: {t.title}</strong>
                  <span>{t.xp} XP</span>
                </div>
                <p>{t.brief}</p>
                <ul>{t.criteria.map(cn => <li key={cn}>{cn}</li>)}</ul>
                <button className="pl-primary" disabled={locked}
                  onClick={() => gradeTask(t)}>
                  {locked ? 'Locked' : 'Grade my library'}</button>
              </article>);
          })}
          {grade && (
            <section className="pl-grade">
              <h3>{grade.passed ? '✅ Passed' : 'Not yet'} — score{' '}
                {grade.quality_score}/100{grade.passed ? ` · +${grade.xp} XP` : ''}</h3>
              <table><thead><tr><th>Criterion</th><th>Target</th>
                <th>You</th><th>Met</th></tr></thead>
                <tbody>{grade.criteria.map(r => (
                  <tr key={r.label}><td>{r.label}<br />
                    <span className="pl-dim">{r.hint}</span></td>
                    <td>{r.target}</td><td>{String(r.achieved)}</td>
                    <td>{r.met ? '✅' : '❌'}</td></tr>))}</tbody></table>
              {grade.critical_failures.map(cf => (
                <p key={cf.code} className="pl-crit">⛔ {cf.detail}</p>))}
              {grade.feedback.map(f => <p key={f}>{f}</p>)}
            </section>)}
        </div>)}
      </div>
      <aside className="pl-rightpanel" aria-label="Navigation panel">
        <div className="pl-navhead">Navigate</div>
        <div className="pl-menu-label">Menu</div>
        <div className="pl-menu" role="navigation" aria-label="Workspace menu">
          <button type="button" className={tab === 'library' ? 'active' : ''} aria-current={tab === 'library' ? 'page' : undefined} onClick={() => setTab('library')}>📚 Library</button>
          <button type="button" className={tab === 'export' ? 'active' : ''} aria-current={tab === 'export' ? 'page' : undefined} onClick={() => setTab('export')}>🎓 Export portfolio</button>
          {!actual && <button type="button" className={tab === 'tasks' ? 'active' : ''} aria-current={tab === 'tasks' ? 'page' : undefined} onClick={() => setTab('tasks')}>🎯 Tasks ({passed.length}/5)</button>}
        </div>
        <p className="pl-navnote">{ws.prompts.length} prompts{actual ? '' : ` · ${xp} XP · ${passed.length}/5 tasks passed`}</p>
      </aside>
      </div>
    </div>
  );
}
