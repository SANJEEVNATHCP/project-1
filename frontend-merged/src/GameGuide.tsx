import { useEffect, useMemo, useRef, useState } from 'react';
import './gameguide.css';

/**
 * GameGuide — Milo, the micro-guide.
 *
 * No repetition: the mission title appears ONCE (small kicker), ONE
 * speech bubble carries ONLY the current micro instruction, an example
 * chip sits under it, then "Step n of m" dots/bar, small XP text and a
 * small level map. No duplicate mission card, no hint/detail/waiting
 * paragraphs. Pause/Replay are small icon buttons.
 *
 * Layout: Milo is DOCKED IN FLOW (never a fixed overlay), so he can
 * never cover Next / Complete / Submit, the right menu, or the field
 * being worked on.
 *  - variant="dock"  : ~300px side panel on desktop; on mobile a
 *                      collapsible bottom strip whose collapsed state
 *                      still shows the current micro instruction text.
 *  - variant="brief" : compact welcome only (mascot + one bubble).
 *
 * The parent (ScenarioFlow) feeds real progress: `stepsDone` from
 * actual tool state, plus the current micro-step props below.
 */

export type GameGuideMood =
  | 'welcome'
  | 'pointing'
  | 'waiting'
  | 'thinking'
  | 'celebrating'
  | 'oops'
  | 'paused';

export interface GameMission {
  id?: string;
  /** Short mission name, e.g. "Create Your Business". Shown once, in the kicker. */
  title: string;
  /** Fallback speech when no micro instruction is supplied. */
  speech?: string;
  /** @deprecated No longer rendered (no hint paragraph in the dock). */
  hint?: string;
  /** XP awarded for this mission (default 50). */
  xp?: number;
  /** Badge name earned on completion. */
  badge?: string;
}

export interface GameBadge {
  label: string;
  earned?: boolean;
}

export interface GameGuideProps {
  /** Missions in order. Plain strings are treated as mission titles. */
  missions?: Array<GameMission | string>;
  /** Alias for `missions` when the parent already has a steps array. */
  steps?: string[];
  /** Which missions are really done, from actual student work. */
  stepsDone?: boolean[];
  /** Index of the current mission. Defaults to the first unfinished step. */
  currentMissionIndex?: number;
  /** Alias for currentMissionIndex. */
  currentStep?: number;
  /** Overrides for parents that only track counts. */
  doneCount?: number;
  total?: number;
  /** Current micro instruction — the ONE thing in the speech bubble. */
  microSay?: string;
  /** Example for the current micro-step, shown as a chip under the bubble. */
  microExample?: string;
  /** Index of the current micro-step within the mission (0-based). */
  microStepIndex?: number;
  /** Total micro-steps in the current mission. */
  microStepTotal?: number;
  /** Which micro-steps of the current mission are really done. */
  microDone?: boolean[];
  /** Exact fix for a mistake: Milo switches to "oops" and shows it verbatim. */
  feedback?: string;
  /** Shown after the student has been idle on this micro-step. */
  idleHint?: string;
  /** @deprecated Detail/waiting text is no longer rendered in the dock. */
  detail?: string;
  /** Force a mood; otherwise derived from progress/paused/feedback. */
  mood?: GameGuideMood;
  /** XP already earned. Defaults to sum of completed mission XP. */
  xp?: number;
  /** XP needed for the level bar to fill. Defaults to total mission XP. */
  totalXp?: number;
  /** Badges (count shown as small text). Defaults to one per completed mission. */
  badges?: Array<GameBadge | string>;
  moduleLabel?: string;
  guideName?: string;
  /** Controlled pause state. Omit for internal pause handling. */
  paused?: boolean;
  onPause?: () => void;
  onResume?: () => void;
  onTogglePause?: (paused: boolean) => void;
  /** Called when the student taps Replay; guidance re-animates either way. */
  onReplay?: () => void;
  /** Called once each time a mission flips to done. */
  onMissionComplete?: (index: number) => void;
  /** Called when every mission is done. */
  onAllComplete?: () => void;
  /**
   * CSS selector of the workspace element the student must use now
   * (the current micro-step target). It gets a glowing highlight + a
   * small "👉 Here" pointer that never covers its label/value.
   */
  highlightSelector?: string;
  /**
   * Docked layout (in-flow, reserved space — never an overlay).
   * 'dock' = guided-stage side panel / mobile bottom strip.
   * 'brief' = compact welcome under the practice-brief card.
   */
  variant?: 'dock' | 'brief';
  /** @deprecated Milo no longer floats in a corner; kept for API compat. */
  position?: 'bottom-right' | 'bottom-left';
  className?: string;
}

const DEFAULT_XP = 50;

function normaliseMissions(
  missions?: Array<GameMission | string>,
  steps?: string[],
): GameMission[] {
  const raw = missions && missions.length > 0 ? missions : steps ?? [];
  return raw.map((m, i) => {
    if (typeof m === 'string') {
      const short = m.length <= 42 ? m : `Mission ${i + 1}`;
      return { title: short, xp: DEFAULT_XP };
    }
    return { xp: DEFAULT_XP, ...m };
  });
}

/** Example chip text: values get a "Type:" prefix, instructions stay as-is. */
function exampleChip(example: string, say?: string): string {
  const ex = example.trim();
  if (/^(type|try|e\.g\.|example|select|click|tap|choose|pick|write|enter|add|set|open|drag|tick|check)\b/i.test(ex)) {
    return ex;
  }
  const verb = (say ?? '').trim().toLowerCase();
  if (/^(select|choose|pick)\b/.test(verb)) return `Pick: ${ex}`;
  if (/^(tap|click|open|press)\b/.test(verb)) return `Tap: ${ex}`;
  if (/^set\b/.test(verb)) return `Set: ${ex}`;
  if (/^(check|review|read)\b/.test(verb)) return ex;
  return `Type: ${ex}`;
}

function Mascot({ mood }: { mood: GameGuideMood }) {
  const celebrating = mood === 'celebrating';
  const paused = mood === 'paused';
  const oops = mood === 'oops';
  return (
    <svg
      className={`gg-mascot gg-mascot-${mood}`}
      viewBox="0 0 120 128"
      role="img"
      aria-label={paused ? 'Milo the guide, paused' : 'Milo the guide'}
    >
      {/* antenna */}
      <line x1="60" y1="26" x2="60" y2="12" stroke="#0f766e" strokeWidth="4" strokeLinecap="round" />
      <path
        className="gg-antenna-star"
        d="M60 2l2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6-4.5-4.2 6.1-.7z"
        fill="#fbbf24"
        stroke="#d97706"
        strokeWidth="1"
      />
      {/* pointing arm (behind body, reaches toward the workspace) */}
      <g className="gg-arm gg-arm-point">
        <path d="M34 78 Q14 72 8 58" fill="none" stroke="#0f766e" strokeWidth="9" strokeLinecap="round" />
        <circle cx="8" cy="56" r="7" fill="#14b8a6" />
      </g>
      {/* waving / celebrating arm */}
      <g className="gg-arm gg-arm-wave">
        <path
          d={celebrating ? 'M86 74 Q104 60 106 42' : 'M86 78 Q102 84 104 96'}
          fill="none"
          stroke="#0f766e"
          strokeWidth="9"
          strokeLinecap="round"
        />
        <circle cx={celebrating ? 106 : 104} cy={celebrating ? 40 : 98} r="7" fill="#14b8a6" />
      </g>
      {/* body */}
      <rect x="28" y="26" width="64" height="66" rx="26" fill="#14b8a6" />
      <rect x="28" y="26" width="64" height="66" rx="26" fill="url(#gg-body-shade)" />
      <defs>
        <linearGradient id="gg-body-shade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.35" />
          <stop offset="55%" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="100%" stopColor="#042f2e" stopOpacity="0.18" />
        </linearGradient>
      </defs>
      {/* belly badge */}
      <circle cx="60" cy="80" r="9" fill="#f0fdfa" opacity="0.9" />
      <path d="M60 74.5l1.7 3.6 3.9.5-2.9 2.7.8 3.9-3.5-2-3.5 2 .8-3.9-2.9-2.7 3.9-.5z" fill="#f59e0b" />
      {/* face */}
      {paused ? (
        <>
          <path d="M42 54q5 4 10 0" fill="none" stroke="#042f2e" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M68 54q5 4 10 0" fill="none" stroke="#042f2e" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="60" cy="66" r="3" fill="none" stroke="#042f2e" strokeWidth="3" />
          <text x="88" y="34" fontSize="15" fontWeight="800" fill="#0f766e" className="gg-zzz">z</text>
          <text x="98" y="24" fontSize="11" fontWeight="800" fill="#0f766e" className="gg-zzz gg-zzz-2">z</text>
        </>
      ) : (
        <>
          <g className="gg-eyes">
            <circle cx="47" cy="52" r="6.5" fill="#ffffff" />
            <circle cx="73" cy="52" r="6.5" fill="#ffffff" />
            <circle cx={oops ? 47 : 45.5} cy={oops ? 50 : 53} r="3.4" fill="#042f2e" />
            <circle cx={oops ? 73 : 71.5} cy={oops ? 50 : 53} r="3.4" fill="#042f2e" />
            <circle cx="46.6" cy="51.6" r="1.2" fill="#ffffff" />
            <circle cx="72.6" cy="51.6" r="1.2" fill="#ffffff" />
          </g>
          {oops ? (
            <path d="M52 69q8-6 16 0" fill="none" stroke="#042f2e" strokeWidth="3.5" strokeLinecap="round" />
          ) : celebrating ? (
            <path d="M49 63q11 11 22 0q-2 9-11 9t-11-9z" fill="#042f2e" />
          ) : (
            <path d="M50 64q10 8 20 0" fill="none" stroke="#042f2e" strokeWidth="3.5" strokeLinecap="round" />
          )}
          <circle cx="38" cy="62" r="4.5" fill="#fda4af" opacity="0.75" />
          <circle cx="82" cy="62" r="4.5" fill="#fda4af" opacity="0.75" />
        </>
      )}
      {/* feet */}
      <ellipse cx="46" cy="100" rx="11" ry="6" fill="#0f766e" />
      <ellipse cx="74" cy="100" rx="11" ry="6" fill="#0f766e" />
      {/* ground shadow */}
      <ellipse className="gg-shadow" cx="60" cy="114" rx="30" ry="6" fill="#042f2e" opacity="0.16" />
    </svg>
  );
}

const CONFETTI = Array.from({ length: 22 }, (_, i) => ({
  left: (i * 47) % 100,
  delay: (i % 7) * 0.09,
  hue: [174, 43, 262, 340, 199][i % 5],
  round: i % 3 === 0,
}));

export default function GameGuide(props: GameGuideProps) {
  const {
    stepsDone,
    feedback,
    idleHint,
    microSay,
    microExample,
    microDone,
    moduleLabel,
    guideName = 'Milo',
    onPause,
    onResume,
    onTogglePause,
    onReplay,
    onMissionComplete,
    onAllComplete,
    highlightSelector,
    variant = 'dock',
    className = '',
  } = props;

  const missions = useMemo(
    () => normaliseMissions(props.missions, props.steps),
    [props.missions, props.steps],
  );
  const total = props.total ?? missions.length;
  const doneFlags = useMemo(
    () => missions.map((_, i) => !!stepsDone?.[i]),
    [missions, stepsDone],
  );
  const doneCount =
    props.doneCount ?? doneFlags.filter(Boolean).length;
  const allDone = total > 0 && doneCount >= total;
  const firstOpen = doneFlags.findIndex(d => !d);
  const currentIndex = Math.min(
    Math.max(0, props.currentMissionIndex ?? props.currentStep ?? (firstOpen === -1 ? total - 1 : firstOpen)),
    Math.max(0, total - 1),
  );
  const mission = missions[currentIndex];

  // --- Micro-step progress (current mission only) ---
  const microTotal = Math.max(0, props.microStepTotal ?? microDone?.length ?? 0);
  const microDoneFlags = useMemo(
    () => Array.from({ length: microTotal }, (_, i) => !!microDone?.[i]),
    [microTotal, microDone],
  );
  const microDoneCount = microDoneFlags.filter(Boolean).length;
  const firstOpenMicro = microDoneFlags.findIndex(d => !d);
  const microIndex = microTotal === 0
    ? 0
    : Math.min(
        Math.max(0, props.microStepIndex ?? (firstOpenMicro === -1 ? microTotal - 1 : firstOpenMicro)),
        microTotal - 1,
      );

  const [internalPaused, setInternalPaused] = useState(false);
  const paused = props.paused ?? internalPaused;
  // Collapsible dock: expanded on desktop, compact strip on mobile.
  // Expanding/collapsing only resizes Milo's reserved area — the
  // workspace shrinks/grows in flow, nothing is ever covered.
  const [expanded, setExpanded] = useState<boolean>(
    () => variant === 'brief' ||
      typeof window === 'undefined' ||
      !window.matchMedia('(max-width: 1100px)').matches,
  );
  const [replayKey, setReplayKey] = useState(0);
  const [celebrating, setCelebrating] = useState(false);
  const [microCheer, setMicroCheer] = useState(false);
  const [lastXpGain, setLastXpGain] = useState(0);
  const prevDoneRef = useRef(doneCount);
  const prevFlagsRef = useRef<boolean[]>(doneFlags);
  const prevMicroRef = useRef({ mission: currentIndex, done: microDoneCount });
  const mountedAtRef = useRef(Date.now());
  const celebratedAllRef = useRef(false);
  const celebrateTimerRef = useRef<number | undefined>(undefined);
  const cheerTimerRef = useRef<number | undefined>(undefined);

  // Mission complete -> confetti + XP, then introduce the next mission.
  useEffect(() => {
    const prev = prevDoneRef.current;
    if (doneCount > prev) {
      const newlyDone = doneFlags
        .map((d, i) => (d && !prevFlagsRef.current[i] ? i : -1))
        .filter(i => i >= 0);
      const gain = newlyDone.reduce((sum, i) => sum + (missions[i]?.xp ?? DEFAULT_XP), 0);
      setLastXpGain(gain || DEFAULT_XP);
      newlyDone.forEach(i => onMissionComplete?.(i));
      setCelebrating(true);
      setMicroCheer(false);
      if (celebrateTimerRef.current) window.clearTimeout(celebrateTimerRef.current);
      celebrateTimerRef.current = window.setTimeout(() => setCelebrating(false), 2600);
    }
    prevDoneRef.current = doneCount;
    prevFlagsRef.current = doneFlags;
  }, [doneCount, doneFlags, missions, onMissionComplete]);

  // Micro-step tick -> brief "✓ Yes! Next:" cheer, then the next
  // instruction on its own. Already-done (auto-skipped) steps present
  // on first render never cheer: the ref starts from current values,
  // and a mission change resets the baseline without cheering.
  useEffect(() => {
    const prev = prevMicroRef.current;
    // Suppress the cheer during the initial settle (tool emit + first
    // DOM probe auto-skip already-done steps on arrival).
    if (prev.mission === currentIndex && microDoneCount > prev.done && !allDone
      && Date.now() - mountedAtRef.current > 1500) {
      setMicroCheer(true);
      if (cheerTimerRef.current) window.clearTimeout(cheerTimerRef.current);
      cheerTimerRef.current = window.setTimeout(() => setMicroCheer(false), 1700);
    }
    prevMicroRef.current = { mission: currentIndex, done: microDoneCount };
  }, [currentIndex, microDoneCount, allDone]);

  useEffect(() => () => {
    if (celebrateTimerRef.current) window.clearTimeout(celebrateTimerRef.current);
    if (cheerTimerRef.current) window.clearTimeout(cheerTimerRef.current);
  }, []);

  useEffect(() => {
    if (allDone && !celebratedAllRef.current) {
      celebratedAllRef.current = true;
      onAllComplete?.();
    }
    if (!allDone) celebratedAllRef.current = false;
  }, [allDone, onAllComplete]);

  // Mission celebrations pop Milo open so the reward is seen even from
  // the mobile strip. Feedback/micro ticks do NOT auto-expand: that
  // would yank the layout while the student is typing (the collapsed
  // strip already shows the instruction + fix).
  useEffect(() => {
    if (celebrating || allDone) setExpanded(true);
  }, [celebrating, allDone]);

  // Glow-highlight the current micro target. The small "👉 Here" label
  // sits ABOVE the target (below/left only when there is no room) with
  // clearance for the field's own label, so it never covers the label
  // or the value being typed.
  const [pointer, setPointer] = useState<{ x: number; y: number; mode: 'above' | 'below' | 'left' } | null>(null);
  useEffect(() => {
    if (!highlightSelector || paused || allDone || variant !== 'dock') {
      setPointer(null);
      return;
    }
    const el = document.querySelector<HTMLElement>(highlightSelector);
    if (!el) {
      setPointer(null);
      return;
    }
    el.classList.add('gg-highlight-target');
    const LABEL_W = 84;
    const LABEL_H = 34; // small pill + arrow + gap
    const place = () => {
      const r = el.getBoundingClientRect();
      // Whole-workspace fallback target: outline only, no label on top of work.
      if (r.width > 620 && r.height > 420) { setPointer(null); return; }
      if (r.bottom < 0 || r.top > window.innerHeight) { setPointer(null); return; }
      // Form fields have their label text directly ABOVE the field, so
      // the badge needs extra clearance or it covers that label.
      const isField = /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName);
      const clear = isField ? 30 : 6;
      const aboveY = r.top - LABEL_H - clear;
      const x = Math.min(Math.max(8, r.left), Math.max(8, window.innerWidth - LABEL_W - 8));
      if (aboveY >= 64) {
        setPointer({ x, y: aboveY, mode: 'above' });
      } else if (!isField && r.left >= 150) {
        // No room above (e.g. +Create under the topbar): sit to the
        // left of the target instead of covering the bar above it.
        setPointer({ x: r.left - 92, y: r.top + r.height / 2 - 13, mode: 'left' });
      } else {
        setPointer({ x, y: r.bottom + 8, mode: 'below' });
      }
    };
    place();
    const t = window.setInterval(place, 500);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      el.classList.remove('gg-highlight-target');
      window.clearInterval(t);
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [highlightSelector, paused, allDone, variant, currentIndex, microIndex, expanded]);

  const earnedXp =
    props.xp ??
    missions.reduce((sum, m, i) => sum + (doneFlags[i] ? m.xp ?? DEFAULT_XP : 0), 0);
  const totalXp =
    props.totalXp ??
    missions.reduce((sum, m) => sum + (m.xp ?? DEFAULT_XP), 0);
  const level = 1 + Math.floor(doneCount / 2);
  const badgeCount = useMemo(() => {
    if (props.badges && props.badges.length > 0) {
      return props.badges.filter(b => typeof b === 'string' || b.earned).length;
    }
    return doneFlags.filter(Boolean).length;
  }, [props.badges, doneFlags]);

  const mood: GameGuideMood =
    props.mood ??
    (paused
      ? 'paused'
      : celebrating || allDone || microCheer
        ? 'celebrating'
        : feedback
          ? 'oops'
          : doneCount === 0 && currentIndex === 0 && microIndex === 0
            ? 'welcome'
            : 'pointing');

  // ONE speech bubble = current micro instruction only (celebration /
  // paused / all-done states replace it briefly). Feedback and idle
  // hints are separate small lines, never extra bubble text.
  const instruction =
    microSay ??
    mission?.speech ??
    (currentIndex === 0 && doneCount === 0
      ? `Hi! I'm ${guideName}. Let's start your first mission!`
      : `Now let's do: ${mission?.title ?? 'the next mission'}!`);
  const speech = paused
    ? 'Paused. Tap ▶ when you are ready!'
    : celebrating && !allDone
      ? `Yes! Mission complete! +${lastXpGain} XP. Next mission unlocked!`
      : allDone
        ? 'You did it! Every mission complete. Amazing work! 🏆'
        : microCheer
          ? `✓ Yes! Next: ${instruction}`
          : instruction;

  function togglePause() {
    const next = !paused;
    if (props.paused === undefined) setInternalPaused(next);
    onTogglePause?.(next);
    if (next) onPause?.();
    else onResume?.();
  }

  function replay() {
    setReplayKey(k => k + 1);
    if (paused) togglePause();
    onReplay?.();
  }

  if (total === 0) return null;

  const iconButtons = (
    <span className="gg-icon-btns">
      <button
        type="button"
        className="gg-icon-btn"
        onClick={togglePause}
        aria-pressed={paused}
        aria-label={paused ? 'Resume guide' : 'Pause guide'}
        title={paused ? 'Resume guide' : 'Pause guide'}
      >
        {paused ? '▶' : '⏸'}
      </button>
      <button
        type="button"
        className="gg-icon-btn"
        onClick={replay}
        aria-label="Replay guidance"
        title="Replay guidance"
      >
        ↻
      </button>
    </span>
  );

  const alertLine = !paused && !allDone && (feedback || idleHint) ? (
    feedback
      ? <p className="gg-feedback" role="alert">⚠️ {feedback}</p>
      : <p className="gg-idle" aria-live="polite">💡 {idleHint}</p>
  ) : null;

  // Brief variant: compact welcome only — no mission card, no map,
  // no repetition of the brief's step list.
  if (variant === 'brief') {
    return (
      <div
        className={`gg-root gg-variant-brief ${paused ? 'gg-is-paused' : ''} ${className}`}
        aria-label={`${guideName}, your game guide`}
      >
        <div className="gg-card gg-brief-card">
          <div className="gg-mascot-wrap" aria-hidden="true">
            <Mascot mood={mood === 'pointing' ? 'welcome' : mood} />
            <span className="gg-guide-name">{guideName}</span>
          </div>
          <div className="gg-body">
            {moduleLabel && <div className="gg-kicker">{moduleLabel}</div>}
            <div className="gg-bubble" aria-live="polite">
              {microSay ?? `Hi! I'm ${guideName} 👋 Tap Next and I'll guide you step by step — one small step at a time, and I'll cheer when each one is done!`}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`gg-root gg-variant-dock ${expanded ? 'gg-expanded' : 'gg-collapsed'} ${paused ? 'gg-is-paused' : ''} ${className}`}
      aria-label={`${guideName}, your game guide`}
    >
      {pointer && !paused && (
        <div
          className={`gg-pointer gg-pointer-${pointer.mode}`}
          style={{ left: pointer.x, top: pointer.y }}
          aria-hidden="true"
        >
          {pointer.mode === 'below' && <span className="gg-pointer-arrow">▲</span>}
          <span className="gg-pointer-label">👉 Here</span>
          {pointer.mode === 'above' && <span className="gg-pointer-arrow">▼</span>}
          {pointer.mode === 'left' && <span className="gg-pointer-arrow">▶</span>}
        </div>
      )}

      {celebrating && (
        <div className="gg-confetti" aria-hidden="true">
          {CONFETTI.map((c, i) => (
            <span
              key={i}
              className={c.round ? 'gg-confetti-dot' : ''}
              style={{
                left: `${c.left}%`,
                animationDelay: `${c.delay}s`,
                background: `hsl(${c.hue} 85% 58%)`,
              }}
            />
          ))}
          <div className="gg-xp-pop">+{lastXpGain} XP</div>
        </div>
      )}

      <div className="gg-card">
        {/* Header/strip: mascot + mission kicker (title ONCE) + small XP
            + icon buttons. Collapsed (mobile) it also carries the
            current micro instruction text, never just the title. */}
        <div className="gg-strip">
          <div className="gg-strip-mascot" aria-hidden="true">
            <Mascot mood={mood} />
          </div>
          <div className="gg-strip-text" aria-live="polite">
            <span className="gg-kicker">
              {allDone
                ? 'Quest complete 🏆'
                : mission
                  ? `Mission ${currentIndex + 1} of ${total} · ${mission.title}`
                  : guideName}
            </span>
            {!expanded && <strong className="gg-strip-say">{speech}</strong>}
            {expanded && (
              <span className="gg-xp-small">
                ⭐ {earnedXp}/{totalXp} XP · Lv {level}
                {badgeCount > 0 ? ` · 🏅 ${badgeCount}` : ''}
                {mission && !allDone ? ` · +${mission.xp ?? DEFAULT_XP} XP` : ''}
              </span>
            )}
          </div>
          {expanded && iconButtons}
          <button
            type="button"
            className="gg-strip-toggle"
            onClick={() => setExpanded(e => !e)}
            aria-expanded={expanded}
            aria-label={expanded ? `Hide ${guideName} guide panel` : `Show ${guideName} guide panel`}
            title={expanded ? 'Collapse guide' : 'Expand guide'}
          >
            {expanded ? '▾' : 'Guide ▴'}
          </button>
        </div>

        {!expanded && alertLine}

        {expanded && (
          <div className="gg-body">
            {/* Level map, small: checkpoints, current glowing, future locked */}
            <div className="gg-map" role="list" aria-label="Mission level map">
              {missions.map((m, i) => {
                const state = doneFlags[i] || (i < doneCount && !stepsDone)
                  ? 'done'
                  : i === currentIndex && !allDone
                    ? 'current'
                    : 'locked';
                return (
                  <div key={m.id ?? i} className="gg-map-slot" role="listitem">
                    {i > 0 && (
                      <span className={`gg-map-path ${state === 'locked' ? '' : 'gg-map-path-done'}`} aria-hidden="true" />
                    )}
                    <span
                      className={`gg-node gg-node-${state}`}
                      aria-label={
                        state === 'done'
                          ? `Level ${i + 1} completed`
                          : state === 'current'
                            ? `Level ${i + 1}, current mission`
                            : `Level ${i + 1} locked`
                      }
                    >
                      {state === 'done' ? '✓' : state === 'current' ? '★' : '🔒'}
                    </span>
                    <span className="gg-node-label">{i + 1}</span>
                  </div>
                );
              })}
            </div>

            {/* ONE bubble: current micro instruction only */}
            <div
              className="gg-bubble"
              key={`bubble-${currentIndex}-${microIndex}-${replayKey}-${paused}-${microCheer}`}
              aria-live="polite"
            >
              {speech}
            </div>

            {!paused && !allDone && !celebrating && microExample && (
              <div className="gg-example-chip">💡 {exampleChip(microExample, microSay)}</div>
            )}

            {alertLine}

            {/* Micro progress: Step n of m + dots + thin bar */}
            {microTotal > 0 && (
              <div className="gg-micro-progress">
                <span className="gg-step-text">
                  {allDone ? `Step ${microTotal} of ${microTotal}` : `Step ${microIndex + 1} of ${microTotal}`}
                </span>
                <span className="gg-dots" aria-hidden="true">
                  {microDoneFlags.map((d, i) => (
                    <span
                      key={i}
                      className={`gg-dot ${d ? 'gg-dot-done' : i === microIndex && !allDone ? 'gg-dot-current' : ''}`}
                    >
                      {d ? '✓' : ''}
                    </span>
                  ))}
                </span>
                <span
                  className="gg-micro-bar"
                  role="progressbar"
                  aria-valuenow={microDoneCount}
                  aria-valuemin={0}
                  aria-valuemax={microTotal}
                  aria-label={`Micro-steps ${microDoneCount} of ${microTotal} done in this mission`}
                >
                  <span style={{ width: `${Math.round((microDoneCount / microTotal) * 100)}%` }} />
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
