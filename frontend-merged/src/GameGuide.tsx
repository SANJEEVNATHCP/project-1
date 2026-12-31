import { useEffect, useMemo, useRef, useState } from 'react';
import './gameguide.css';

/**
 * GameGuide — immersive, game-like student guidance.
 *
 * Layout: Milo is DOCKED IN FLOW (never a fixed overlay), so he can never
 * cover Next / Complete / Submit, the right menu, or the workspace.
 *  - variant="dock"  : side panel on desktop, collapsible bottom strip on
 *                      mobile (collapsed by default there, tap to expand).
 *                      The parent reserves the space; content shrinks.
 *  - variant="brief" : compact mascot + speech block under the scenario
 *                      brief card, in its own reserved area.
 *
 * Drop-in replacement for a static instruction/checklist panel:
 * an animated mascot ("Milo") speaks in short bubbles, shows ONLY the
 * current mission, a level-map of checkpoints, XP + badges, and celebrates
 * when real work is detected complete (the parent feeds `stepsDone` from
 * actual tool state — e.g. the scenario-progress auto-detect events).
 *
 * Typical use from ScenarioFlow's guided stage:
 *   <GameGuide
 *     moduleLabel={`${sim.module} · ${sim.label}`}
 *     missions={sim.steps}
 *     stepsDone={effectiveDone}
 *     detail={autoDetail}
 *     highlightSelector="[data-guide-target]"
 *   />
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
  /** Short mission name, e.g. "Create Your Business". */
  title: string;
  /** What Milo says, e.g. "Let's create your business profile first!" */
  speech?: string;
  /** One short hint shown under the mission title. */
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
  /** Missions in order. Plain strings are treated as mission titles/hints. */
  missions?: Array<GameMission | string>;
  /** Alias for `missions` when the parent already has a steps array. */
  steps?: string[];
  /** Which steps are really done, from actual student work. */
  stepsDone?: boolean[];
  /** Index of the current mission. Defaults to the first unfinished step. */
  currentMissionIndex?: number;
  /** Alias for currentMissionIndex. */
  currentStep?: number;
  /** Overrides for parents that only track counts. */
  doneCount?: number;
  total?: number;
  /** Live detail from the tool, e.g. "2/3 competitors selected". */
  detail?: string;
  /** Mistake feedback: Milo switches to "oops" and explains briefly. */
  feedback?: string;
  /** Force a mood; otherwise derived from progress/paused/feedback. */
  mood?: GameGuideMood;
  /** XP already earned. Defaults to sum of completed mission XP. */
  xp?: number;
  /** XP needed for the level bar to fill. Defaults to total mission XP. */
  totalXp?: number;
  /** Badges to display. Defaults to one per completed mission. */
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
   * CSS selector of the workspace element the student must use now.
   * It gets a glowing highlight + animated pointer. Cleaned up on change.
   */
  highlightSelector?: string;
  /**
   * Docked layout (in-flow, reserved space — never an overlay).
   * 'dock' = guided-stage side panel / mobile bottom strip.
   * 'brief' = compact block under the practice-brief card.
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
      // Long step sentences become the hint; title stays game-short.
      const short = m.length <= 42 ? m : `Mission ${i + 1}`;
      return { title: short, hint: m.length <= 42 ? undefined : m, xp: DEFAULT_XP };
    }
    return { xp: DEFAULT_XP, ...m };
  });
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
    detail,
    feedback,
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
  const [lastXpGain, setLastXpGain] = useState(0);
  const prevDoneRef = useRef(doneCount);
  const prevFlagsRef = useRef<boolean[]>(doneFlags);
  const celebratedAllRef = useRef(false);
  const celebrateTimerRef = useRef<number | undefined>(undefined);

  // Detect real completion -> celebrate, award XP, then introduce next mission.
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
      if (celebrateTimerRef.current) window.clearTimeout(celebrateTimerRef.current);
      celebrateTimerRef.current = window.setTimeout(() => setCelebrating(false), 2600);
      prevDoneRef.current = doneCount;
      prevFlagsRef.current = doneFlags;
    }
    prevDoneRef.current = doneCount;
    prevFlagsRef.current = doneFlags;
  }, [doneCount, doneFlags, missions, onMissionComplete]);

  useEffect(() => {
    if (allDone && !celebratedAllRef.current) {
      celebratedAllRef.current = true;
      onAllComplete?.();
    }
    if (!allDone) celebratedAllRef.current = false;
  }, [allDone, onAllComplete]);

  // Celebrations / mistakes / finishing always pop Milo open so the
  // student sees the reward even from the mobile compact strip.
  useEffect(() => {
    if (celebrating || allDone || feedback) setExpanded(true);
  }, [celebrating, allDone, feedback]);

  // Glow-highlight the workspace element the student must use now.
  // The "Do it here" label sits ABOVE the target (below it only when
  // there is no room above) with a clear gap, so it never overlaps or
  // clips the highlighted element's own text.
  const [pointer, setPointer] = useState<{ x: number; y: number; mode: 'above' | 'below' | 'left' } | null>(null);
  useEffect(() => {
    if (!highlightSelector || paused || allDone) {
      setPointer(null);
      return;
    }
    const el = document.querySelector<HTMLElement>(highlightSelector);
    if (!el) {
      setPointer(null);
      return;
    }
    el.classList.add('gg-highlight-target');
    const LABEL_W = 150;
    const LABEL_H = 52; // label pill + arrow + gap
    const place = () => {
      const r = el.getBoundingClientRect();
      // Whole-workspace fallback target: outline only, no label on top of work.
      if (r.width > 620 && r.height > 420) { setPointer(null); return; }
      if (r.bottom < 0 || r.top > window.innerHeight) { setPointer(null); return; }
      // Form fields have their label text directly ABOVE the field, so
      // the badge needs extra clearance or it covers that label.
      const isField = /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName);
      const clear = isField ? 28 : 6;
      const aboveY = r.top - LABEL_H - clear;
      const x = Math.min(Math.max(8, r.left), Math.max(8, window.innerWidth - LABEL_W - 8));
      if (aboveY >= 70) {
        setPointer({ x, y: aboveY, mode: 'above' });
      } else if (!isField && r.left >= 280) {
        // No room above (e.g. +Create under the topbar): sit to the
        // left of the target instead of covering the bar above it.
        setPointer({ x: r.left - 108, y: r.top + r.height / 2 - 14, mode: 'left' });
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
  }, [highlightSelector, paused, allDone, currentIndex, expanded]);

  const earnedXp =
    props.xp ??
    missions.reduce((sum, m, i) => sum + (doneFlags[i] ? m.xp ?? DEFAULT_XP : 0), 0);
  const totalXp =
    props.totalXp ??
    missions.reduce((sum, m) => sum + (m.xp ?? DEFAULT_XP), 0);
  const xpPct = totalXp > 0 ? Math.min(100, Math.round((earnedXp / totalXp) * 100)) : 0;
  const level = 1 + Math.floor(doneCount / 2);

  const badges: GameBadge[] = useMemo(() => {
    if (props.badges && props.badges.length > 0) {
      return props.badges.map(b =>
        typeof b === 'string' ? { label: b, earned: true } : b,
      );
    }
    return missions
      .map((m, i) => ({ label: m.badge ?? m.title, earned: !!doneFlags[i] }))
      .filter(b => b.earned);
  }, [props.badges, missions, doneFlags]);

  const mood: GameGuideMood =
    props.mood ??
    (paused
      ? 'paused'
      : celebrating || allDone
        ? 'celebrating'
        : feedback
          ? 'oops'
          : doneCount === 0 && currentIndex === 0
            ? 'welcome'
            : 'pointing');

  const speech = paused
    ? 'Paused. Tap resume when you are ready!'
    : celebrating && !allDone
      ? `Yes! Mission complete! +${lastXpGain} XP. Next mission unlocked!`
      : allDone
        ? 'You did it! Every mission complete. Amazing work!'
        : feedback
          ? feedback
          : mission?.speech ??
            (currentIndex === 0 && doneCount === 0
              ? `Hi! I'm ${guideName}. Let's start your first mission!`
              : `Now let's do: ${mission?.title ?? 'the next mission'}!`);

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

  return (
    <div
      className={`gg-root gg-variant-${variant} ${expanded ? 'gg-expanded' : 'gg-collapsed'} ${paused ? 'gg-is-paused' : ''} ${className}`}
      aria-label={`${guideName}, your game guide`}
    >
      {pointer && !paused && (
        <div
          className={`gg-pointer gg-pointer-${pointer.mode}`}
          style={{ left: pointer.x, top: pointer.y }}
          aria-hidden="true"
        >
          {pointer.mode === 'below' && <span className="gg-pointer-arrow">▲</span>}
          <span className="gg-pointer-label">Do it here</span>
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
        {/* Dock strip: always visible. Collapsed = compact mascot + speech +
            mission (mobile default); expanded = slim header over the card. */}
        <div className="gg-strip">
          {!expanded && (
            <div className="gg-strip-mascot" aria-hidden="true">
              <Mascot mood={mood} />
            </div>
          )}
          <div className="gg-strip-text" aria-live="polite">
            <strong>
              {variant === 'dock' ? '' : `${guideName} · `}
              {allDone
                ? 'Quest complete 🏆'
                : mission
                  ? `Mission ${currentIndex + 1} of ${total}: ${mission.title}`
                  : guideName}
            </strong>
            {!expanded && <span>{speech}</span>}
            {expanded && <span>{earnedXp}/{totalXp} XP · Lv {level}</span>}
          </div>
          <button
            type="button"
            className="gg-strip-toggle"
            onClick={() => setExpanded(e => !e)}
            aria-expanded={expanded}
            aria-label={expanded ? `Hide ${guideName} guide panel` : `Show ${guideName} guide panel`}
          >
            {expanded ? 'Hide ▾' : 'Guide ▴'}
          </button>
        </div>

        {expanded && (
        <>
        {/* Level map: checkpoints, current glowing, future locked */}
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
                  title={
                    state === 'done'
                      ? `${m.title} — completed`
                      : state === 'current'
                        ? `${m.title} — current mission`
                        : `${m.title} — locked`
                  }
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

        <div className="gg-main">
          <div className="gg-mascot-wrap" key={`mascot-${replayKey}`}>
            <Mascot mood={mood} />
            <span className="gg-guide-name">{guideName}</span>
          </div>

          <div className="gg-body">
            <div className="gg-bubble" key={`bubble-${currentIndex}-${replayKey}-${paused}`} aria-live="polite">
              {speech}
            </div>

            {!allDone && mission && (
              <div className="gg-mission" key={`mission-${currentIndex}-${replayKey}`}>
                <div className="gg-mission-kicker">
                  {moduleLabel ? `${moduleLabel} · ` : ''}Mission {currentIndex + 1} of {total}
                  <span className="gg-mission-xp">+{mission.xp ?? DEFAULT_XP} XP</span>
                </div>
                <div className="gg-mission-title">{mission.title}</div>
                {mission.hint && <p className="gg-mission-hint">{mission.hint}</p>}
                {detail && !paused && <p className="gg-detail">⏳ {detail}</p>}
                {!paused && !feedback && (
                  <p className="gg-waiting">Do it in the workspace — I'll spot it and cheer you on!</p>
                )}
              </div>
            )}

            {allDone && (
              <div className="gg-mission gg-mission-complete">
                <div className="gg-mission-kicker">Quest complete</div>
                <div className="gg-mission-title">🏆 All {total} missions done!</div>
              </div>
            )}

            <div className="gg-progress-row">
              <span className="gg-level">Lv {level}</span>
              <div
                className="gg-xp-bar"
                role="progressbar"
                aria-valuenow={earnedXp}
                aria-valuemin={0}
                aria-valuemax={totalXp}
                aria-label={`XP ${earnedXp} of ${totalXp}`}
              >
                <span style={{ width: `${xpPct}%` }} />
              </div>
              <span className="gg-xp-text">{earnedXp}/{totalXp} XP</span>
            </div>

            {badges.length > 0 && (
              <div className="gg-badges" aria-label="Earned badges">
                {badges.map((b, i) => (
                  <span key={i} className={`gg-badge ${b.earned ? 'gg-badge-earned' : 'gg-badge-locked'}`} title={b.label}>
                    ★ {b.label}
                  </span>
                ))}
              </div>
            )}

            <div className="gg-controls">
              <button type="button" className="gg-btn" onClick={togglePause} aria-pressed={paused}>
                {paused ? '▶ Resume guide' : '⏸ Pause guide'}
              </button>
              <button type="button" className="gg-btn" onClick={replay}>
                ↻ Replay guidance
              </button>
            </div>
          </div>
        </div>
        </>
        )}
      </div>
    </div>
  );
}
