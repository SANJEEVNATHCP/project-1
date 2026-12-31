import { useEffect, useMemo, useRef, useState } from 'react';
import { emitScenarioProgress, type ScenarioContext } from './scenario-contract';
import './posterteach.css';

/* PosterTeach — VISUAL TEACHING for poster / social post design (Modules 04-05).
   This is a lesson, NOT a simulator: no tasks, no grading, no XP.
   Students look, tap, slide and compare to learn element placement,
   visual hierarchy and catchy elements. All posters are CSS-built with our
   own fictional practice brand. Simple English for beginners. */

const SECTIONS = [
  { id: 'goodbad', label: '1 · Good vs Bad' },
  { id: 'placement', label: '2 · Element Placement' },
  { id: 'hierarchy', label: '3 · Visual Hierarchy' },
  { id: 'catchy', label: '4 · Catchy Elements' },
  { id: 'typecolor', label: '5 · Type, Colour, Alignment' },
  { id: 'sizes', label: '6 · Platform Sizes' },
  { id: 'course', label: '7 · Course Connection' },
  { id: 'checklist', label: '8 · Before You Post' },
] as const;
type SectionId = (typeof SECTIONS)[number]['id'];

/* ---------- small helpers ---------- */
function luminance(hex: string): number {
  const c = hex.replace('#', '');
  const rgb = [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}
function contrastRatio(fg: string, bg: string): number {
  const a = luminance(fg); const b = luminance(bg);
  const [hi, lo] = a > b ? [a, b] : [b, a];
  return (hi + 0.05) / (lo + 0.05);
}

/* ---------- CSS posters ---------- */
function GoodPoster({ notes }: { notes: boolean }) {
  return (
    <div className="pt-poster pt-good" aria-label="Good poster example">
      <div className="pt-good-top">
        <span className="pt-logo">KAVYA&nbsp;KURTIS</span>
        <span className="pt-good-badge">40% OFF</span>
      </div>
      <div className="pt-good-img" aria-hidden="true">
        <span className="pt-kurti">👗</span>
        <span className="pt-good-face">😊 Happy customer, Coimbatore</span>
      </div>
      <h3 className="pt-good-head">Festive Kurtis<br />from ₹999 only</h3>
      <p className="pt-good-sub">Cotton · Sizes S–XXL · Free shipping in TN</p>
      <button type="button" className="pt-good-cta">Shop Now →</button>
      <p className="pt-good-proof">★★★★★ 4.8 · 2,300+ happy customers</p>
      {notes && (
        <>
          <span className="pt-note" style={{ top: '4%', left: '52%' }}>1 Logo small, top corner</span>
          <span className="pt-note" style={{ top: '16%', right: '2%' }}>2 Offer badge pops</span>
          <span className="pt-note" style={{ top: '38%', left: '2%' }}>3 One big product image</span>
          <span className="pt-note" style={{ top: '66%', right: '2%' }}>4 Headline: benefit + price</span>
          <span className="pt-note" style={{ top: '83%', left: '2%' }}>5 One clear CTA button</span>
          <span className="pt-note" style={{ top: '93%', right: '2%' }}>6 Trust: rating + number</span>
        </>
      )}
    </div>
  );
}

function BadPoster({ notes }: { notes: boolean }) {
  return (
    <div className="pt-poster pt-bad" aria-label="Bad poster example">
      <p className="pt-bad-logo">KAVYA KURTIS BEST SHOP IN COIMBATORE SINCE 2015!!!</p>
      <p className="pt-bad-line1">SALE SALE SALE NEW COLLECTION ARRIVED FESTIVE OFFER</p>
      <div className="pt-bad-imgs" aria-hidden="true"><span>👗</span><span>🥻</span><span>👕</span><span>🩳</span><span>🧣</span><span>👚</span></div>
      <p className="pt-bad-small">
        kurtis sarees tops leggings dupatta cotton silk rayon georgette all sizes all colours
        wholesale retail export quality best price guaranteed visit our shop near bus stand
        open all days 9am to 10pm parking available alteration free*
      </p>
      <p className="pt-bad-price">₹999 ₹1499 ₹1999 ₹2499 onwards*</p>
      <p className="pt-bad-cta">CALL / WHATSAPP / VISIT / DM / ORDER ONLINE</p>
      {notes && (
        <>
          <span className="pt-note pt-note-bad" style={{ top: '2%', right: '2%' }}>✕ Logo = full sentence</span>
          <span className="pt-note pt-note-bad" style={{ top: '20%', left: '2%' }}>✕ Everything shouting</span>
          <span className="pt-note pt-note-bad" style={{ top: '42%', right: '2%' }}>✕ 6 small images, no hero</span>
          <span className="pt-note pt-note-bad" style={{ top: '60%', left: '2%' }}>✕ Tiny unreadable text</span>
          <span className="pt-note pt-note-bad" style={{ top: '88%', right: '2%' }}>✕ 5 actions = no action</span>
        </>
      )}
    </div>
  );
}

/* ---------- placement explorer data ---------- */
const ELEMENTS = [
  { id: 'headline', name: 'Headline', icon: '🔠', where: 'Top third, biggest text', rule: 'Eye reads top first. Headline = benefit + hook in 3–6 words. “Festive Kurtis from ₹999” beats “New Collection Arrived”.', course: 'M05 hook idea: first 3 seconds decide scroll or stop.' },
  { id: 'image', name: 'Hero image', icon: '🖼️', where: 'Centre, 50–60% of poster', rule: 'One big clear product/person. Faces looking at camera stop the scroll. Never 6 tiny photos.', course: 'M04 visual storytelling: show the result, not only the product.' },
  { id: 'logo', name: 'Logo', icon: '🏷️', where: 'Top corner, small', rule: 'Logo is signature, not headline. Same corner every post = brand memory. Never stretch it.', course: 'M05 brand consistency: same look builds recognition.' },
  { id: 'offer', name: 'Price / Offer', icon: '💰', where: 'Near headline or badge corner', rule: 'Number + benefit together. “40% OFF” badge in accent colour. One offer only — two offers confuse.', course: 'M04 content for conversion stage of the funnel.' },
  { id: 'cta', name: 'CTA button', icon: '👆', where: 'Bottom, full-width or centre', rule: 'One action, verb first: Shop Now, DM “KURTI”, Book Free Trial. Last thing eye sees = first thing finger does.', course: 'M05 CTA in caption and creative must match.' },
  { id: 'proof', name: 'Social proof', icon: '⭐', where: 'Just above / below CTA', rule: 'Rating, customer count, one short quote. Trust removes fear before clicking.', course: 'M04 trust content: reviews and testimonials.' },
  { id: 'space', name: 'Whitespace', icon: '⬜', where: 'Around every element', rule: 'Empty space is not wasted space. It makes headline and CTA pop. Crowded poster = skipped poster.', course: 'Design production gap from M04/M05 — taught here visually.' },
] as const;
type ElementId = (typeof ELEMENTS)[number]['id'];

const HOOKS = [
  { formula: 'Number + Benefit', example: '“3 Kurtis Every Office Girl Needs”', why: 'Brain loves lists. Easy to finish reading.' },
  { formula: 'Price Shock', example: '“Festive Kurti at ₹999? Yes, really.”', why: 'Price surprise stops price-sensitive scrollers.' },
  { formula: 'Question', example: '“Still wearing boring kurtis to office?”', why: 'Question makes mind answer — attention locked.' },
  { formula: 'Mistake / Warning', example: '“Stop buying kurtis without checking this”', why: 'Fear of mistake = curiosity click.' },
  { formula: 'Before → After', example: '“Plain look → Festive ready in 2 minutes”', why: 'Transformation is the strongest visual story.' },
  { formula: 'Local Pride', example: '“Coimbatore girls, this one is for you 💛”', why: 'Place name = “this is for me” feeling.' },
  { formula: 'Time Limit', example: '“Pongal Sale ends Sunday night!”', why: 'Deadline pushes today-action, not someday.' },
  { formula: 'Curiosity Gap', example: '“The colour everyone asked us about…”', why: 'Half information makes brain want the rest.' },
];

const COLOURS = [
  { name: 'Red / Orange', hex: '#e4572e', feel: 'Energy, sale, food, urgency', use: 'Offer badges, CTA, food posters' },
  { name: 'Yellow', hex: '#f2b705', feel: 'Happy, festive, attention', use: 'Festival, kids, price highlight' },
  { name: 'Green', hex: '#1e8e5a', feel: 'Fresh, health, money, WhatsApp', use: 'Organic, clinic, finance trust' },
  { name: 'Blue', hex: '#1d5fb8', feel: 'Trust, calm, technology', use: 'Education, IT, bank, clinic' },
  { name: 'Purple / Pink', hex: '#8e3a9e', feel: 'Beauty, fashion, premium', use: 'Salon, boutique, cosmetics' },
  { name: 'Black + Gold', hex: '#191919', feel: 'Premium, luxury, exclusive', use: 'Jewellery, premium launch' },
];

const CHECKLIST = [
  'One message only? Can I say it in 5 words?',
  'Headline readable in 1 second at phone size?',
  'One big hero image / face, not many small photos?',
  'Contrast strong? (dark text on light, or light on dark)',
  'Maximum 2 fonts, maximum 3 colours?',
  'Logo small in same corner, not stretched?',
  'One CTA only — Shop / DM / Call / Book?',
  'Price or offer clear, only one offer?',
  'Whitespace around elements, nothing touching edges?',
  'Correct size for platform, text inside safe zone?',
  'Caption hook first line + CTA + hashtags ready? (M05)',
  'Alt text written for the image? (accessibility)',
  'Image is mine / licensed / AI-labelled — not copied from Google?',
  'Brand colours and style match my last posts?',
];

export default function PosterTeach({ scenario }: { scenario?: ScenarioContext } = {}) {
  /* Visual teaching only: never graded. Report a null workspace so the
     scenario flow knows there is nothing to submit from this lesson. */
  const reportRef = useRef(scenario?.report); reportRef.current = scenario?.report;
  useEffect(() => { reportRef.current?.({ workspace: null, score: null }); }, []);
  const [section, setSection] = useState<SectionId>('goodbad');
  const [visited, setVisited] = useState<Set<SectionId>>(new Set(['goodbad']));
  const [notes, setNotes] = useState(true);
  const [element, setElement] = useState<ElementId>('headline');
  const [overlay, setOverlay] = useState<'none' | 'z' | 'f' | 'thirds' | 'safe'>('z');
  const [headSize, setHeadSize] = useState(34);
  const [headWeight, setHeadWeight] = useState(800);
  const [bgDark, setBgDark] = useState(70);
  const [gap, setGap] = useState(14);
  const [fg, setFg] = useState('#ffffff');
  const [bg, setBg] = useState('#8e3a9e');
  const [checked, setChecked] = useState<boolean[]>(CHECKLIST.map(() => false));
  const [copied, setCopied] = useState(false);
  /* Actual interactions, latched: defaults alone must never tick the guide
     (notes start on, overlay starts on Z, sliders/colours start "good"). */
  const [notesTouched, setNotesTouched] = useState(false);
  const [elementsTapped, setElementsTapped] = useState<Set<ElementId>>(new Set());
  const [thirdsSeen, setThirdsSeen] = useState(false);
  const [slidersTouched, setSlidersTouched] = useState<Set<string>>(new Set());
  const [contrastTouched, setContrastTouched] = useState(false);
  const markSlider = (id: string) =>
    setSlidersTouched((prev) => (prev.has(id) ? prev : new Set(prev).add(id)));

  const idx = SECTIONS.findIndex((s) => s.id === section);
  const go = (id: SectionId) => { setSection(id); setVisited((v) => new Set(v).add(id)); };
  const ratio = useMemo(() => contrastRatio(fg, bg), [fg, bg]);
  const active = ELEMENTS.find((e) => e.id === element) ?? ELEMENTS[0];
  const doneCount = checked.filter(Boolean).length;

  /* Auto-detect guide (teachingOnly, guided): the student performs, the
     guide reads real state and moves to the next step — no guide checkbox.
     Steps: 1 compare good vs bad · 2 place elements with rule of thirds ·
     3 set hierarchy: hook, offer, CTA · 4 check contrast and platform
     size · 5 run before-you-post checklist. */
  useEffect(() => {
    if (scenario?.mode === 'actual') return;
    const stepsDone = [
      // Landed on the comparison, then toggled teacher notes or moved on.
      visited.has('goodbad') && (notesTouched || visited.size > 1),
      // Visited placement, switched the rule-of-thirds overlay on and
      // tapped at least two elements to see where they belong.
      visited.has('placement') && thirdsSeen && elementsTapped.size >= 2,
      // Moved at least two hierarchy sliders and left the hook headline
      // (benefit + offer price, above the fixed CTA) big and bold.
      visited.has('hierarchy') && slidersTouched.size >= 2
        && headSize >= 30 && headWeight >= 700,
      // Actually used the contrast checker and reached a readable ratio,
      // and opened the platform-sizes section.
      visited.has('typecolor') && contrastTouched && ratio >= 4.5
        && visited.has('sizes'),
      // Ran the whole before-you-post checklist.
      visited.has('checklist') && doneCount === CHECKLIST.length,
    ];
    emitScenarioProgress({
      toolId: 'posterteach',
      stepsDone,
      detail: `${stepsDone.filter(Boolean).length}/5 steps · elements tapped ${Math.min(elementsTapped.size, 2)}/2 · rule of thirds ${thirdsSeen ? 'seen' : 'not yet'} · sliders moved ${Math.min(slidersTouched.size, 2)}/2 · contrast ${contrastTouched ? ratio.toFixed(2) + ':1' : 'not checked yet'} · sizes ${visited.has('sizes') ? 'seen' : 'not yet'} · checklist ${doneCount}/${CHECKLIST.length}`,
    });
  }, [scenario?.mode, visited, notesTouched, thirdsSeen, elementsTapped,
    slidersTouched, headSize, headWeight, contrastTouched, ratio, doneCount]);

  const copyChecklist = async () => {
    const text = 'POSTER CHECKLIST — before you post\n' + CHECKLIST.map((c, i) => `${checked[i] ? '☑' : '☐'} ${c}`).join('\n');
    try { await navigator.clipboard.writeText(text); setCopied(true); } catch { setCopied(false); }
  };

  return (
    <div className="posterteach">
      <header className="pt-hero">
        <div>
          <span className="pt-tag">VISUAL TEACHING · MODULES 04–05 · NOT A SIMULATOR</span>
          <h2>Poster Design — See It, Learn It 🎨</h2>
          <p>No tasks. No marks. Just look at posters, tap elements, move sliders — and understand
            <strong> where to place elements</strong>, <strong>how eyes move</strong>, and
            <strong> what makes users stop scrolling</strong>.</p>
        </div>
        <div className="pt-progress" aria-label="Lesson progress">
          <strong>{visited.size}/{SECTIONS.length}</strong><span>sections seen</span>
          <div className="pt-dots">{SECTIONS.map((s) => (
            <button key={s.id} type="button" title={s.label} aria-label={s.label}
              className={s.id === section ? 'on' : visited.has(s.id) ? 'seen' : ''}
              onClick={() => go(s.id)} />
          ))}</div>
        </div>
      </header>

      <div className="pt-layout">
      <div className="pt-main">

      {section === 'goodbad' && (
        <section className="pt-card">
          <div className="pt-row-between">
            <div><h3>Good poster vs Bad poster — same shop, same offer</h3>
            <p className="pt-muted">Both posters sell Kavya Kurtis festive sale. One stops the scroll. One is skipped. See why.</p></div>
            <label className="pt-switch"><input type="checkbox" checked={notes} onChange={(e) => { setNotes(e.target.checked); setNotesTouched(true); }} /> Show teacher notes</label>
          </div>
          <div className="pt-two">
            <figure><GoodPoster notes={notes} /><figcaption>✅ GOOD — one message, one image, one action</figcaption></figure>
            <figure><BadPoster notes={notes} /><figcaption>❌ BAD — everything shouting = nothing heard</figcaption></figure>
          </div>
          <div className="pt-rule">📌 <strong>Golden rule:</strong> A poster is read in <strong>1 second</strong> while scrolling.
            If the user cannot understand offer + action in 1 second, the poster failed — however much information it contains.</div>
        </section>
      )}

      {section === 'placement' && (
        <section className="pt-card">
          <h3>Element placement — tap an element, learn its place</h3>
          <p className="pt-muted">Every element has a home. Tap below, see it glow on the poster.</p>
          <div className="pt-chips">
            {ELEMENTS.map((e) => (
              <button key={e.id} type="button" className={element === e.id ? 'on' : ''} onClick={() => { setElement(e.id); setElementsTapped((prev) => (prev.has(e.id) ? prev : new Set(prev).add(e.id))); }}>{e.icon} {e.name}</button>
            ))}
          </div>
          <div className="pt-chips pt-overlays" aria-label="Eye pattern overlays">
            <span>Eye pattern:</span>
            {([['none', 'Off'], ['z', 'Z-pattern'], ['f', 'F-pattern'], ['thirds', 'Rule of thirds'], ['safe', 'Safe zone']] as const).map(([v, l]) => (
              <button key={v} type="button" className={overlay === v ? 'on' : ''} onClick={() => { setOverlay(v); if (v === 'thirds') setThirdsSeen(true); }}>{l}</button>
            ))}
          </div>
          <div className="pt-two pt-place-grid">
            <div className={`pt-poster pt-place overlay-${overlay}`}>
              <div className={`pt-zone z-logo ${element === 'logo' ? 'glow' : ''}`}>KAVYA KURTIS</div>
              <div className={`pt-zone z-offer ${element === 'offer' ? 'glow' : ''}`}>40% OFF</div>
              <div className={`pt-zone z-headline ${element === 'headline' ? 'glow' : ''}`}>Festive Kurtis from ₹999</div>
              <div className={`pt-zone z-image ${element === 'image' ? 'glow' : ''}`} aria-hidden="true">👗</div>
              <div className={`pt-zone z-proof ${element === 'proof' ? 'glow' : ''}`}>★★★★★ 4.8 · 2,300+ customers</div>
              <div className={`pt-zone z-cta ${element === 'cta' ? 'glow' : ''}`}>Shop Now →</div>
              {element === 'space' && <div className="pt-space-glow" aria-hidden="true" />}
              {overlay === 'z' && <svg className="pt-eye-svg" viewBox="0 0 100 125" preserveAspectRatio="none" aria-hidden="true"><polyline points="8,8 92,8 8,112 92,112" /></svg>}
              {overlay === 'f' && <svg className="pt-eye-svg" viewBox="0 0 100 125" preserveAspectRatio="none" aria-hidden="true"><polyline points="8,8 92,8 8,8 8,55 70,55 8,55 8,112" /></svg>}
              {overlay === 'thirds' && <div className="pt-thirds" aria-hidden="true" />}
              {overlay === 'safe' && <div className="pt-safe" aria-hidden="true"><span>Keep text inside this safe area</span></div>}
            </div>
            <div className="pt-explain">
              <h4>{active.icon} {active.name}</h4>
              <p><strong>Where:</strong> {active.where}</p>
              <p><strong>Rule:</strong> {active.rule}</p>
              <p className="pt-course">📘 {active.course}</p>
              <div className="pt-rule">
                {overlay === 'z' && '👁️ Z-pattern: eyes go top-left → top-right → diagonal → bottom-right. Put logo top-left, offer top-right, CTA bottom-right.'}
                {overlay === 'f' && '👁️ F-pattern: eyes scan top line, shorter second line, then down the left. Left-align text blocks for information posters.'}
                {overlay === 'thirds' && '📐 Rule of thirds: place face/product on a crossing point, not dead centre — poster feels alive.'}
                {overlay === 'safe' && '🛡️ Safe zone: platform buttons and captions cover edges. Keep headline, face and CTA inside.'}
                {overlay === 'none' && '👁️ Choose Z, F, thirds or safe zone above to see how eyes travel.'}
              </div>
            </div>
          </div>
        </section>
      )}

      {section === 'hierarchy' && (
        <section className="pt-card">
          <h3>Visual hierarchy — move sliders, watch eyes obey</h3>
          <p className="pt-muted">Hierarchy = what eye sees 1st, 2nd, 3rd. Size, weight, contrast and space control it. Try making everything same size — poster dies.</p>
          <div className="pt-two pt-place-grid">
            <div className="pt-poster pt-hier" style={{ background: `hsl(285 45% ${100 - bgDark}%)`, gap: `${gap}px` }}>
              <span className="pt-hier-logo">KAVYA KURTIS</span>
              <span className="pt-hier-eye e1">1</span><span className="pt-hier-eye e2">2</span><span className="pt-hier-eye e3">3</span>
              <h3 style={{ fontSize: `${headSize}px`, fontWeight: headWeight, color: bgDark > 45 ? '#fff' : '#2b1035' }}>Festive Kurtis from ₹999</h3>
              <p style={{ color: bgDark > 45 ? '#f3e8ff' : '#5b3a6e' }}>Cotton · S–XXL · Free shipping</p>
              <button type="button" className="pt-good-cta">Shop Now →</button>
            </div>
            <div className="pt-sliders">
              <label>Headline size <strong>{headSize}px</strong>
                <input type="range" min={16} max={52} value={headSize} onChange={(e) => { setHeadSize(+e.target.value); markSlider('headSize'); }} /></label>
              <label>Headline weight <strong>{headWeight}</strong>
                <input type="range" min={400} max={900} step={100} value={headWeight} onChange={(e) => { setHeadWeight(+e.target.value); markSlider('headWeight'); }} /></label>
              <label>Background darkness (contrast) <strong>{bgDark}%</strong>
                <input type="range" min={5} max={95} value={bgDark} onChange={(e) => { setBgDark(+e.target.value); markSlider('bgDark'); }} /></label>
              <label>Space between elements <strong>{gap}px</strong>
                <input type="range" min={2} max={36} value={gap} onChange={(e) => { setGap(+e.target.value); markSlider('gap'); }} /></label>
              <div className="pt-rule">👁️ Number badges show eye order: <strong>1 headline → 2 image/offer → 3 CTA</strong>.
                If your eye goes anywhere else first, hierarchy is broken. Fix with size + contrast, not more colours.</div>
              <button type="button" className="pt-btn" onClick={() => { setHeadSize(18); setHeadWeight(400); setBgDark(20); setGap(3); }}>😵 Make it bad</button>
              <button type="button" className="pt-btn pt-btn-main" onClick={() => { setHeadSize(38); setHeadWeight(900); setBgDark(78); setGap(18); }}>✨ Make it good</button>
            </div>
          </div>
        </section>
      )}

      {section === 'catchy' && (
        <section className="pt-card">
          <h3>User attraction — catchy elements that stop the scroll</h3>
          <p className="pt-muted">Users do not read posters. They <em>notice</em> them. These 8 hook formulas + colour feelings create the notice. (M05: hook first, always.)</p>
          <div className="pt-grid">
            {HOOKS.map((h) => (
              <article key={h.formula} className="pt-mini">
                <span className="pt-mini-tag">{h.formula}</span>
                <p className="pt-mini-example">{h.example}</p>
                <p className="pt-muted">{h.why}</p>
              </article>
            ))}
          </div>
          <h4 className="pt-subhead">Colour psychology — colour speaks before words</h4>
          <div className="pt-grid">
            {COLOURS.map((c) => (
              <article key={c.name} className="pt-mini">
                <span className="pt-swatch" style={{ background: c.hex }} />
                <strong>{c.name}</strong><p>{c.feel}</p><p className="pt-muted">Use: {c.use}</p>
              </article>
            ))}
          </div>
          <div className="pt-grid pt-catchy-extra">
            <article className="pt-mini"><span className="pt-big-emoji">😊👀</span><strong>Face + eye contact</strong><p>Human face looking at camera = strongest scroll-stopper. Happy customer beats product-only photo.</p></article>
            <article className="pt-mini"><span className="pt-big-emoji">₹999</span><strong>Big number</strong><p>Price, %, days, count — numbers are read even without reading words. Make number biggest after headline.</p></article>
            <article className="pt-mini"><span className="pt-big-emoji">⭐4.8</span><strong>Social proof badge</strong><p>Rating + customer count near CTA removes fear: “others already bought”.</p></article>
            <article className="pt-mini"><span className="pt-big-emoji">⏰</span><strong>Urgency, honestly</strong><p>Real deadline or limited stock. Fake urgency every day destroys trust.</p></article>
          </div>
        </section>
      )}

      {section === 'typecolor' && (
        <section className="pt-card">
          <h3>Typography, colour, alignment — do / don’t pairs</h3>
          <div className="pt-pairs">
            <div className="pt-pair"><div className="pt-demo good"><p className="pt-demo-head">Festive Kurtis ₹999</p><p>One bold font for headline, one clean font for details.</p></div><p>✅ Max 2 fonts</p></div>
            <div className="pt-pair"><div className="pt-demo bad"><p style={{ fontFamily: 'cursive' }}>Festive</p><p style={{ fontFamily: 'monospace' }}>KURTIS</p><p style={{ fontFamily: 'serif', fontStyle: 'italic' }}>only ₹999 hurry</p></div><p>❌ 4 fonts = circus</p></div>
            <div className="pt-pair"><div className="pt-demo good left"><p><strong>Left aligned</strong></p><p>Every line starts</p><p>at same edge.</p><p>Easy to scan.</p></div><p>✅ One alignment axis</p></div>
            <div className="pt-pair"><div className="pt-demo bad"><p style={{ textAlign: 'left' }}>Left line</p><p style={{ textAlign: 'center' }}>Centre line</p><p style={{ textAlign: 'right' }}>Right line</p></div><p>❌ Mixed alignment = messy</p></div>
            <div className="pt-pair"><div className="pt-demo good brand"><p><strong>60-30-10 colour</strong></p><p>60% background · 30% brand · 10% accent CTA</p></div><p>✅ Brand palette only</p></div>
            <div className="pt-pair"><div className="pt-demo bad rainbow"><p><strong>RAINBOW SALE</strong></p><p>Every word different colour, nothing stands out.</p></div><p>❌ All colours = no colour</p></div>
          </div>
          <h4 className="pt-subhead">Contrast checker — try it</h4>
          <p className="pt-muted">Text must pass <strong>4.5:1</strong> (normal) or <strong>3:1</strong> (big headline). Pick colours:</p>
          <div className="pt-contrast">
            <label>Text <input type="color" value={fg} onChange={(e) => { setFg(e.target.value); setContrastTouched(true); }} /> {fg}</label>
            <label>Background <input type="color" value={bg} onChange={(e) => { setBg(e.target.value); setContrastTouched(true); }} /> {bg}</label>
            <div className="pt-contrast-demo" style={{ color: fg, background: bg }}>Festive Kurtis ₹999 — Shop Now</div>
            <strong className={ratio >= 4.5 ? 'pt-pass' : ratio >= 3 ? 'pt-warn' : 'pt-fail'}>
              {ratio.toFixed(2)}:1 {ratio >= 4.5 ? '✅ Pass — readable' : ratio >= 3 ? '⚠️ Big headline only' : '❌ Fail — users cannot read'}
            </strong>
          </div>
        </section>
      )}

      {section === 'sizes' && (
        <section className="pt-card">
          <h3>Platform sizes — right shape, safe zones</h3>
          <p className="pt-muted">Same design, different canvas. Grey bands = platform buttons/caption covering your poster. Keep face, headline, CTA out of grey.</p>
          <div className="pt-sizes">
            {[
              { name: 'IG Portrait Post', px: '1080 × 1350', ratio: '4 / 5', note: 'Most feed space. Default choice.', safe: 'Grid crops sides — keep subject centre' },
              { name: 'IG Square Post', px: '1080 × 1080', ratio: '1 / 1', note: 'Safe everywhere.', safe: 'No crop surprise' },
              { name: 'Story / Reel', px: '1080 × 1920', ratio: '9 / 16', note: 'Hook text in middle band.', safe: 'Top 14% + bottom 35% covered' },
              { name: 'LinkedIn Post', px: '1200 × 627', ratio: '1.91 / 1', note: 'Wide, professional, less text.', safe: 'Logo + headline left' },
              { name: 'YouTube Thumbnail', px: '1280 × 720', ratio: '16 / 9', note: '3–4 big words only.', safe: 'Readable at tiny size; face right' },
            ].map((s) => (
              <figure key={s.name} className="pt-size">
                <div className="pt-size-box" style={{ aspectRatio: s.ratio }}>
                  <span className="pt-size-grey top" /><span className="pt-size-face">👗</span>
                  <strong>₹999</strong><span className="pt-size-grey bottom" />
                </div>
                <figcaption><strong>{s.name}</strong><br />{s.px}<br /><span className="pt-muted">{s.note}<br />🛡️ {s.safe}</span></figcaption>
              </figure>
            ))}
          </div>
          <div className="pt-rule">📌 Design once in portrait 4:5, then resize variants. Never stretch one square image into story size — blurry + cropped CTA.</div>
        </section>
      )}

      {section === 'course' && (
        <section className="pt-card">
          <h3>Course connection — Modules 04 &amp; 05 in the poster</h3>
          <div className="pt-grid">
            <article className="pt-mini"><span className="pt-mini-tag">M04 · Content pillars</span><p><strong>Educate / Entertain / Sell / Trust</strong> — rotate poster types. Every poster only “SALE” = audience tired. 4 pillars, balanced calendar.</p></article>
            <article className="pt-mini"><span className="pt-mini-tag">M04 · Funnel stage</span><p>Awareness poster = hook + story. Consideration = comparison/proof. Conversion = price + CTA. Match poster to stage.</p></article>
            <article className="pt-mini"><span className="pt-mini-tag">M05 · Hook in 3 seconds</span><p>Reel cover and poster headline do same job: stop scroll instantly. Big words, face, number, question.</p></article>
            <article className="pt-mini"><span className="pt-mini-tag">M05 · Caption + hashtags</span><p>Poster stops, caption sells: hook line first, benefit, CTA, then hashtag mix — broad + niche + location (#Coimbatore) + branded.</p></article>
            <article className="pt-mini"><span className="pt-mini-tag">M05 · Brand consistency</span><p>Same colours, fonts, logo corner every post. User recognises your post before reading name.</p></article>
            <article className="pt-mini"><span className="pt-mini-tag">M04 · Repurposing</span><p>One design → post, story, reel cover, WhatsApp status, ad creative. Resize, don’t redesign from zero.</p></article>
          </div>
          <div className="pt-rule">🎯 <strong>Practice brand example:</strong> BrewBox Café, RS Puram — Monday educate (“3 coffee myths”), Wednesday entertain (barista reel cover),
            Friday sell (“Buy 1 Get 1, ₹199”), Sunday trust (customer photo + ⭐4.9). Same brown-cream brand kit in all four.</div>
        </section>
      )}

      {section === 'checklist' && (
        <section className="pt-card pt-print">
          <h3>Before you post — self-check list</h3>
          <p className="pt-muted">Not graded. Tick honestly before publishing any poster. {doneCount}/{CHECKLIST.length} done{doneCount === CHECKLIST.length ? ' — ready to post! 🚀' : ''}</p>
          <div className="pt-checks">
            {CHECKLIST.map((c, i) => (
              <label key={c} className={checked[i] ? 'done' : ''}>
                <input type="checkbox" checked={checked[i]}
                  onChange={(e) => setChecked((prev) => prev.map((v, j) => (j === i ? e.target.checked : v)))} />
                {c}
              </label>
            ))}
          </div>
          <div className="pt-row">
            <button type="button" className="pt-btn pt-btn-main" onClick={copyChecklist}>{copied ? '✅ Copied' : '📋 Copy checklist'}</button>
            <button type="button" className="pt-btn" onClick={() => window.print()}>🖨️ Print checklist</button>
            <button type="button" className="pt-btn" onClick={() => setChecked(CHECKLIST.map(() => false))}>Reset</button>
          </div>
        </section>
      )}

      <footer className="pt-footer">
        <button type="button" className="pt-btn" disabled={idx === 0} onClick={() => go(SECTIONS[idx - 1].id)}>← Previous</button>
        <span>{SECTIONS[idx].label}</span>
        <button type="button" className="pt-btn pt-btn-main" disabled={idx === SECTIONS.length - 1}
          onClick={() => go(SECTIONS[idx + 1].id)}>Next lesson →</button>
      </footer>
      </div>
      <nav className="pt-nav pt-right-panel" aria-label="Lesson sections">
        <div className="pt-nav-label">Menu</div>
        <div className="pt-menu-list">
          {SECTIONS.map((s) => (
            <button key={s.id} type="button" className={s.id === section ? 'on' : visited.has(s.id) ? 'seen' : ''} aria-current={s.id === section ? 'page' : undefined} onClick={() => go(s.id)}>
              <span>{s.label}</span>{visited.has(s.id) && <span aria-hidden="true">✓</span>}
            </button>
          ))}
        </div>
      </nav>
      </div>
    </div>
  );
}
