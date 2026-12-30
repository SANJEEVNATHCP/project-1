import { useEffect, useMemo, useRef, useState } from 'react';
import { api, post } from '../api';
import './aichat.css';

/* AI Chat Assistant — Module 10, tool 14. Standalone component.
   Parent wiring: import AiChatAssistant from './tools/AiChatAssistant'
   and render it in App.tsx nav. Simulated deterministic AI: no real
   model/API key. Backend: api/v1/simulators/aichat/* (local mirror
   fallback keeps it usable before urls wiring). */

type Msg = { role: 'user' | 'assistant'; content: string; template_id?: string };
type Task = { id: number; title: string; xp: number; brief: string;
  criteria: string[]; status?: string; best_score?: number };

const MODELS = [
  { id: 'swift', name: 'Swift (fast)', best_for: 'captions, short copy' },
  { id: 'balanced', name: 'Balanced', best_for: 'ad copy, email, outlines' },
  { id: 'creative', name: 'Creative (deep)', best_for: 'ideas, analysis' },
];
const TEMPLATES = [
  { id: 'ad_copy', name: '📣 Ad copy', prompt: 'Write 3 Google Ads headlines (max 30 characters each) and 2 descriptions for Kavya Clothing cotton kurtis, festive offer 30% off, free shipping in India, for women aged 25-40 in Coimbatore. Format as a numbered list.' },
  { id: 'blog_outline', name: '📝 Blog outline', prompt: 'Create a blog outline titled \'How to choose cotton kurtis for Coimbatore summer\' for Kavya Clothing. Audience: working women. Include H2 headings, one FAQ section and a call to action.' },
  { id: 'caption', name: '📸 Social caption', prompt: 'Write an Instagram caption in a friendly tone for Kavya Clothing\'s new festive kurti collection. Hook in the first line, one call to action, and 8 hashtags.' },
  { id: 'email', name: '✉️ Email draft', prompt: 'Draft a short email for Kavya Clothing cart abandoners: subject line, preheader, 3 short paragraphs, one CTA button text. Offer: free shipping above Rs 999.' },
  { id: 'seo_meta', name: '🔎 SEO meta', prompt: 'Write an SEO title (max 60 characters) and meta description (max 155 characters) for keyword \'buy cotton kurtis online\' for Kavya Clothing, Coimbatore.' },
  { id: 'competitor', name: '🧭 Competitor analysis', prompt: 'Compare Kavya Clothing with two typical local ethnic-wear competitors on price, range, delivery and returns. Use a table. Do not invent statistics; mark anything to verify.' },
];
const LOCAL_TASKS: Task[] = [
  { id: 1, title: 'First marketing chat', xp: 50, brief: 'System prompt with role + brand, use any template, send, tick fact-check.', criteria: ['System prompt has role + brand', 'Template used and reply received', 'Fact-check box ticked'] },
  { id: 2, title: 'Ad copy that fits', xp: 60, brief: 'Ad copy template, audience + offer + format, temperature ≤ 0.7.', criteria: ['Ad copy template used', 'Audience + offer + format in prompt', 'Temperature ≤ 0.7', 'Reply received'] },
  { id: 3, title: 'Caption with hashtags', xp: 60, brief: 'Caption template with a tone word; reply has hashtags + CTA.', criteria: ['Caption template used', 'Tone named in prompt', 'Hashtags in reply'] },
  { id: 4, title: 'SEO title + meta', xp: 70, brief: 'SEO template with keyword and character limits.', criteria: ['SEO template used', 'Keyword in prompt', 'Character limits in prompt', 'Reply received'] },
  { id: 5, title: 'Responsible competitor analysis', xp: 90, brief: 'Competitor template, temperature ≤ 0.5, no fake claims, fact-check + export.', criteria: ['Competitor template used', 'Temperature ≤ 0.5', 'No critical failure', 'Fact-check + exported'] },
];
const REPLIES: Record<string, string> = {
  ad_copy: 'Headlines (≤30 chars):\n1. Cotton Kurtis Sale\n2. Festive Kurtis 30% Off\n3. Free Shipping India\n\nDescriptions:\n1. Soft cotton kurtis for festive days. 30% off + free shipping across India. Shop Kavya Clothing.\n2. Breathable fits for Coimbatore weather, sizes S–XXL. Easy returns.\n\n⚠ Verify offer/price before publishing.',
  caption: 'Festive mornings, sorted ✨\nOur new cotton kurti collection is breathable, bright and made for Coimbatore days.\nTap the link in bio to shop — free shipping above ₹999.\n\n#KavyaClothing #CottonKurtis #Coimbatore #EthnicWear #FestiveLook #KurtiLove #IndianFashion #ShopLocal',
  email: 'Subject: Your kurti is waiting 💛\nPreheader: Free shipping above ₹999\n\nHi {{first_name}}, you left a cotton kurti in your cart. Order today for free shipping above ₹999 and easy 7-day returns.\n\nCTA: Complete My Order',
  seo_meta: 'SEO title (52 chars): Buy Cotton Kurtis Online | Kavya Clothing\nMeta description (148 chars): Shop breathable cotton kurtis online from Kavya Clothing, Coimbatore. Festive styles, free shipping above ₹999 and easy 7-day returns.',
  blog_outline: 'Title: How to Choose Cotton Kurtis for Coimbatore Summer\nH2: Why cotton works in humid weather\nH2: Fit and length for office vs festive\nH2: Colours that stay fresh\nH2: FAQ — sizing, returns, delivery\nCTA: Shop Kavya Clothing summer kurtis',
  competitor: '| Factor | Kavya Clothing | Competitor A | Competitor B |\n|---|---|---|---|\n| Price | ₹999–₹1,999 (verify) | To verify | To verify |\n| Delivery | Free above ₹999 (verify) | To verify | To verify |\n| Returns | 7 days (verify) | To verify | To verify |\n\nNo invented statistics — fill from real competitor pages.',
  general: 'For Kavya Clothing, start with one audience, one offer, one call to action. Tell me the channel (ad, caption, email, blog) and I will draft it. Fact-check prices before use.',
};
const DEFAULT_SYSTEM = 'You are an expert digital marketer for Kavya Clothing, a cotton kurti brand in Coimbatore. Write clear, honest copy. Never invent prices or statistics.';

function localReply(templateId: string, message: string, temperature: number) {
  const text = message.toLowerCase();
  const intent = templateId || (text.includes('caption') || text.includes('hashtag') ? 'caption'
    : text.includes('headline') || text.includes('ad ') ? 'ad_copy'
    : text.includes('seo') || text.includes('meta') ? 'seo_meta'
    : text.includes('email') ? 'email'
    : text.includes('blog') ? 'blog_outline'
    : text.includes('competitor') ? 'competitor' : 'general');
  let reply = `Draft for Kavya Clothing — edit before use:\n\n${REPLIES[intent]}`;
  if (temperature >= 1.1) reply += '\n\n🎲 High temperature: more varied, less predictable — check facts.';
  if (temperature <= 0.3) reply += '\n\n🎯 Low temperature: focused and repeatable.';
  const tokens = Math.round((message.length + reply.length) / 4);
  return { reply, intent, total_tokens: tokens, estimated_cost_inr: Math.round(tokens * 0.0012 * 10000) / 10000 };
}

export default function AiChatAssistant() {
  const [model, setModel] = useState('balanced');
  const [temperature, setTemperature] = useState(0.7);
  const [systemPrompt, setSystemPrompt] = useState(DEFAULT_SYSTEM);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [templateId, setTemplateId] = useState('');
  const [busy, setBusy] = useState(false);
  const [tokens, setTokens] = useState(0);
  const [cost, setCost] = useState(0);
  const [factChecked, setFactChecked] = useState(false);
  const [exported, setExported] = useState(false);
  const [tasks, setTasks] = useState<Task[]>(LOCAL_TASKS);
  const [activeTask, setActiveTask] = useState(1);
  const [grade, setGrade] = useState<any>(null);
  const [toast, setToast] = useState('');
  const [theme, setTheme] = useState<'dark'|'light'>(() => (localStorage.getItem('aichat-theme') as any) || 'dark');
  const [panel, setPanel] = useState<'none'|'settings'|'tasks'>('none');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [history, setHistory] = useState<{ title: string; messages: Msg[] }[]>(
    () => { try { return JSON.parse(localStorage.getItem('aichat-history') || '[]'); } catch { return []; } });
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);
  useEffect(() => {
    api('/simulators/aichat/tasks/').then((d: any) => {
      if (d?.tasks?.length) setTasks(d.tasks);
    }).catch(() => { /* local fallback */ });
  }, []);

  const workspace = useMemo(() => ({
    model, temperature, system_prompt: systemPrompt, messages,
    last_template_id: templateId, fact_checked: factChecked, exported,
  }), [model, temperature, systemPrompt, messages, templateId, factChecked, exported]);

  const allText = messages.map(m => m.content).join(' ').toLowerCase();
  const hasReply = messages.some(m => m.role === 'assistant');
  const checklist = (id: number): boolean[] => {
    const sys = systemPrompt.toLowerCase();
    if (id === 1) return [/(you are|expert|copywriter|marketer)/.test(sys) && sys.includes('kavya'), !!templateId && hasReply, factChecked];
    if (id === 2) return [templateId === 'ad_copy', /(women|audience|age)/.test(allText) && /(off|free shipping|offer)/.test(allText) && /(headline|list|characters)/.test(allText), temperature <= 0.7, hasReply];
    if (id === 3) return [templateId === 'caption', /(tone|friendly|fun|festive|premium)/.test(allText), messages.some(m => m.content.includes('#'))];
    if (id === 4) return [templateId === 'seo_meta', allText.includes('kurtis online') || allText.includes('keyword'), /(60|155|characters)/.test(allText), hasReply];
    return [templateId === 'competitor', temperature <= 0.5, !/(fake review|guaranteed sales)/.test(allText), factChecked && exported];
  };

  async function send() {
    const message = input.trim();
    if (!message || busy) return;
    setBusy(true);
    const userMsg: Msg = { role: 'user', content: message, template_id: templateId || undefined };
    setMessages(m => [...m, userMsg]);
    setInput('');
    try {
      const d: any = await post('/simulators/aichat/chat/', {
        model, temperature, system_prompt: systemPrompt, message,
        template_id: templateId, history: messages,
      });
      setMessages(m => [...m, { role: 'assistant', content: d.reply }]);
      setTokens(t => t + (d.total_tokens || 0));
      setCost(c => Math.round((c + (d.estimated_cost_inr || 0)) * 10000) / 10000);
      if (d.criticals?.length) setToast('⚠ ' + d.criticals.map((c: any) => c.label).join(', '));
    } catch {
      const d = localReply(templateId, message, temperature);
      setMessages(m => [...m, { role: 'assistant', content: d.reply }]);
      setTokens(t => t + d.total_tokens);
      setCost(c => Math.round((c + d.estimated_cost_inr) * 10000) / 10000);
    } finally { setBusy(false); }
  }

  function useTemplate(t: typeof TEMPLATES[0]) {
    setTemplateId(t.id); setInput(t.prompt);
  }

  function saveChat() {
    if (!messages.length) return;
    const title = messages.find(m => m.role === 'user')?.content.slice(0, 42) || 'Chat';
    const next = [{ title, messages }, ...history].slice(0, 10);
    setHistory(next);
    localStorage.setItem('aichat-history', JSON.stringify(next));
    setToast('Chat saved to history.');
  }

  async function copyExport() {
    const text = messages.map(m => `${m.role === 'user' ? 'You' : 'AI'}: ${m.content}`).join('\n\n');
    try { await navigator.clipboard.writeText(text); } catch { /* clipboard may be blocked */ }
    setExported(true); setToast('Copied / exported. Edit and fact-check before use.');
  }

  async function gradeActive() {
    try {
      const d: any = await post('/simulators/aichat/tasks/grade/', {
        task_id: activeTask, workspace,
        attempt_id: `${Date.now()}`,
      });
      setGrade(d);
      if (d.passed) {
        setTasks(ts => ts.map(t => t.id === activeTask ? { ...t, status: 'passed' }
          : t.id === activeTask + 1 ? { ...t, status: 'available' } : t));
        setToast(`✅ Task ${activeTask} passed +${d.xp_earned} XP`);
      }
    } catch (e: any) {
      const checks = checklist(activeTask);
      const passed = checks.every(Boolean);
      setGrade({ score: Math.round(100 * checks.filter(Boolean).length / checks.length),
        passed, xp_earned: passed ? tasks[activeTask - 1].xp : 0,
        criteria: tasks[activeTask - 1].criteria.map((label, i) => ({ label, met: checks[i] })),
        note: e?.message || 'Local grading (backend not wired yet)' });
      if (passed) setToast(`✅ Task ${activeTask} passed (local grading)`);
    }
  }

  const task = tasks.find(t => t.id === activeTask) || tasks[0];
  const checks = checklist(activeTask);

  const modelName = MODELS.find(m => m.id === model)?.name || model;
  return (
    <div className={`aichat ${theme} ${sidebarOpen ? '' : 'collapsed'}`}>
      <aside className="cg-sidebar">
        <div className="cg-side-top">
          <span className="cg-logo" aria-hidden>✦</span>
          <button className="cg-icon" title="Toggle sidebar" onClick={() => setSidebarOpen(o => !o)}>◧</button>
        </div>
        <button className="cg-nav" onClick={() => { setMessages([]); setTemplateId(''); setGrade(null); }}>
          <span>✎</span> New chat
        </button>
        <button className="cg-nav" onClick={() => setPanel(panel === 'tasks' ? 'none' : 'tasks')}><span>🎓</span> Mini tasks (5)</button>
        <button className="cg-nav" onClick={() => setPanel(panel === 'settings' ? 'none' : 'settings')}><span>⚙</span> Settings</button>
        <div className="cg-side-label">Templates</div>
        {TEMPLATES.map(t => (
          <button key={t.id} className={`cg-nav small ${templateId === t.id ? 'active' : ''}`} onClick={() => useTemplate(t)}>{t.name}</button>
        ))}
        <div className="cg-side-label">Chats</div>
        <div className="cg-history">
          {history.length === 0 && <p className="cg-muted">No saved chats yet</p>}
          {history.map((h, i) => (
            <button key={i} className="cg-nav small" onClick={() => setMessages(h.messages)}>{h.title}…</button>
          ))}
        </div>
        <div className="cg-side-foot">
          <button className="cg-nav" onClick={saveChat}><span>💾</span> Save chat</button>
          <button className="cg-nav" onClick={() => { const t = theme === 'dark' ? 'light' : 'dark'; setTheme(t); localStorage.setItem('aichat-theme', t); }}>
            <span>{theme === 'dark' ? '☀' : '☾'}</span> {theme === 'dark' ? 'Light mode' : 'Dark mode'}
          </button>
          <div className="cg-user"><span className="cg-avatar">S</span><div><b>Student</b><small>Module 10 · Tool 14</small></div></div>
        </div>
      </aside>

      <main className="cg-main">
        <header className="cg-topbar">
          <div className="cg-model-wrap">
            <select aria-label="Model" value={model} onChange={e => setModel(e.target.value)}>
              {MODELS.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
            <span className="cg-model-sub">{MODELS.find(m => m.id === model)?.best_for}</span>
          </div>
          <span className="badge">SIMULATED</span>
          <div className="cg-top-actions">
            <button className="cg-pill" disabled={!hasReply} onClick={copyExport}>Share / Export</button>
            <button className="cg-icon" title="Tasks" onClick={() => setPanel(panel === 'tasks' ? 'none' : 'tasks')}>🎓</button>
          </div>
        </header>

        <div className="cg-scroll">
          <div className="cg-column">
            {messages.length === 0 ? (
              <div className="cg-empty">
                <h2>What can I help with?</h2>
                <p>Kavya Clothing practice brand · pick a template or type below</p>
                <div className="cg-suggest">
                  {TEMPLATES.map(t => (
                    <button key={t.id} onClick={() => useTemplate(t)}>{t.name}</button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="msgs">
                {messages.map((m, i) => (
                  <div key={i} className={`msg ${m.role}`}>
                    {m.role === 'assistant' && <span className="cg-ava" aria-hidden>✦</span>}
                    <div className="cg-bubble">{m.content}
                      {m.role === 'assistant' && <div className="cg-actions"><button onClick={copyExport} title="Copy">⧉</button><span>Simulated reply</span></div>}
                    </div>
                  </div>
                ))}
                {busy && <div className="msg assistant"><span className="cg-ava">✦</span><div className="cg-bubble cg-typing"><i/><i/><i/></div></div>}
                <div ref={endRef} />
              </div>
            )}
          </div>
        </div>

        <div className="cg-composer-wrap">
          <div className="cg-column">
            <div className="cg-composer">
              <button className="cg-plus" title="Templates" onClick={() => setPanel('settings')}>+</button>
              <textarea rows={1} value={input} placeholder="Message AI Assistant…"
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
              <button className="cg-send" disabled={busy || !input.trim()} onClick={send} title="Send">↑</button>
            </div>
            <div className="cg-under">
              <label><input type="checkbox" checked={factChecked} onChange={e => setFactChecked(e.target.checked)} /> I fact-checked prices/claims</label>
              <span>Tokens {tokens} · ₹{cost.toFixed(4)} · {modelName} · temp {temperature.toFixed(1)}</span>
            </div>
            <p className="cg-disclaimer">Simulated AI can make mistakes. Check important info. Never paste customer phone/email.</p>
            {toast && <div className="toast">{toast}</div>}
          </div>
        </div>
      </main>

      <aside className="cg-panel">
          <div className="cg-panel-head">
            <h3>Workspace</h3>
          </div>
          <div className="cg-menu-label">Menu</div>
          <div className="cg-menu" role="navigation" aria-label="Workspace menu">
            <button type="button" className={panel === 'none' ? 'active' : ''} aria-current={panel === 'none' ? 'page' : undefined} onClick={() => setPanel('none')}>💬 Chat</button>
            <button type="button" className={panel === 'tasks' ? 'active' : ''} aria-current={panel === 'tasks' ? 'page' : undefined} onClick={() => setPanel('tasks')}>🎓 Mini tasks (5)</button>
            <button type="button" className={panel === 'settings' ? 'active' : ''} aria-current={panel === 'settings' ? 'page' : undefined} onClick={() => setPanel('settings')}>⚙ Settings</button>
          </div>
          {panel === 'none' ? (
            <div>
              <label>Model</label>
              <select value={model} onChange={e => setModel(e.target.value)}>
                {MODELS.map(m => <option key={m.id} value={m.id}>{m.name} — {m.best_for}</option>)}
              </select>
              <label>Template</label>
              <select value={templateId} onChange={e => { const t = TEMPLATES.find(x => x.id === e.target.value); if (t) useTemplate(t); }}>
                <option value="">Choose a template…</option>
                {TEMPLATES.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <p className="stat">Tokens used: <b>{tokens}</b> · Est. cost: <b>₹{cost.toFixed(4)}</b></p>
              <p className="stat">Use the dropdown above to open Mini tasks or Settings without leaving the chat.</p>
            </div>
          ) : panel === 'settings' ? (
            <div>
              <label>Model</label>
              <select value={model} onChange={e => setModel(e.target.value)}>
                {MODELS.map(m => <option key={m.id} value={m.id}>{m.name} — {m.best_for}</option>)}
              </select>
              <label>Temperature: {temperature.toFixed(1)} {temperature <= 0.3 ? '(focused)' : temperature >= 1.1 ? '(creative/risky)' : '(balanced)'}</label>
              <input type="range" min={0} max={1.5} step={0.1} value={temperature}
                onChange={e => setTemperature(Number(e.target.value))} style={{ width: '100%' }} />
              <label>System prompt (role + brand + rules)</label>
              <textarea rows={6} value={systemPrompt} onChange={e => setSystemPrompt(e.target.value)} />
              <p className="stat">Tokens used: <b>{tokens}</b> · Est. cost: <b>₹{cost.toFixed(4)}</b></p>
              <div className="warn">⚠ <b>Responsible AI:</b> AI can invent facts — fact-check before use. No fake reviews or copied copyrighted text.</div>
            </div>
          ) : (
            <div>
              {tasks.map(t => (
                <div key={t.id} className={`task ${t.id === activeTask ? 'active' : ''}`}>
                  <div className="t"><span>{t.id}. {t.title}</span><span>{t.xp} XP</span></div>
                  <p>{t.brief}</p>
                  <button className="ghost" disabled={t.status === 'locked'}
                    onClick={() => { setActiveTask(t.id); setGrade(null); }}>
                    {t.status === 'passed' ? '✅ Passed — retry' : t.status === 'locked' ? '🔒 Locked' : 'Start'}
                  </button>
                </div>
              ))}
              <h3 style={{ marginTop: 14 }}>Checklist — Task {task.id}</h3>
              {task.criteria.map((c, i) => (
                <div key={c} className="check">{checks[i] ? '✅' : '⬜'} {c}</div>
              ))}
              <div className="meter" style={{ marginTop: 8 }}>
                <div style={{ width: `${100 * checks.filter(Boolean).length / checks.length}%` }} />
              </div>
              <button className="primary" style={{ marginTop: 12, width: '100%' }} onClick={gradeActive}>
                Grade Task {task.id}
              </button>
              {grade && (
                <div className={grade.passed ? 'toast' : 'warn'}>
                  Score {grade.score}/100 — {grade.passed ? `Passed +${grade.xp_earned} XP` : 'Not yet, fix ⬜ items'}
                  {grade.note && <div>{grade.note}</div>}
                  {(grade.criteria || []).map((c: any) => (
                    <div key={c.label} className="check">{c.met ? '✅' : '⬜'} {c.label}</div>
                  ))}
                </div>
              )}
            </div>
          )}
        </aside>
    </div>
  );
}
