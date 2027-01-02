// Field-by-field micro-guide detection for BrandLab (guided mode only).
// Counts MUST match microguide-data definitions: missions [9,5,6,4,6].
// Every boolean is read from REAL workspace state; microFeedback names
// the exact fix for the current (first incomplete) micro field when it
// is partially filled. An untouched/empty field yields '' so the guide
// instruction shows instead.
import type { Module1State } from './types';
import { competitorDataset } from './StageCompetitor';

export interface BrandLabMicro {
  microStepsDone: boolean[][]; // [9,5,6,4,6]
  microFeedback: string;
}

const INSIGHT_LABELS = ['Customer preferences', 'Customer problems',
  'Preferred products/services', 'Budget preferences',
  'Customer expectations'];
const PERSONA_LABELS: Record<string, string> = {
  name: 'Customer name', ageGroup: 'Age group', occupation: 'Occupation',
  location: 'Location', interests: 'Interests', goals: 'Goals',
  challenges: 'Challenges', buyingBehaviour: 'Buying behaviour',
  platforms: 'Preferred digital platforms',
};
// StageObjectives stores objective as "<text> — <target> <unit>" and KPI
// names as "<name> (<unit>)"; strip those suffixes before judging text.
const objectiveText = (v?: string) =>
  (v || '').replace(/\s+—\s+.*$/, '').trim();
const kpiName = (v?: string) =>
  (v || '').replace(/\s*\(.*\)\s*$/, '').trim();

export function brandLabMicro(
  s: Module1State,
  completed: number[],
  opts: { searched: boolean; personaPromptReady: boolean },
): BrandLabMicro {
  const b = s.business;
  const m1 = [
    b.name.trim().length >= 3,            // name filled (given in brief)
    !!b.category.trim(),                  // category
    b.products.trim().length >= 3,        // products >= 3 chars
    b.location.trim().length >= 3,        // location
    !!b.priceRange.trim(),                // price range
    b.description.trim().length >= 20,    // description >= 20 chars
    (b.positioning||'').trim().length >= 10, // positioning statement
    (b.channels||[]).length >= 3,         // 3 digital channels chosen
    completed.includes(1),                // stage 1 saved/completed
  ];

  const sel = s.competitors;
  const all = competitorDataset(b);
  const compName = (id: string) =>
    all.find(c => c.id === id)?.name || 'Competitor';
  const notesOk = sel.length === 3
    && sel.every(x => x.notes.trim().length >= 10);
  const oppOk = sel.length === 3
    && sel.every(x => x.opportunity.trim().length >= 10);
  const m2 = [
    // searched: lifted from StageCompetitor; selections/completion also
    // prove a search happened (e.g. an older saved draft).
    opts.searched || sel.length > 0 || completed.includes(2),
    sel.length >= 3,                      // 3 competitors selected
    notesOk,                              // comparison notes all >= 10
    oppOk,                                // opportunity all >= 10
    completed.includes(2),                // stage 2 completed
  ];

  const sv = s.survey;
  const qWritten = sv.questions.filter(q => q.text.trim()).length;
  const insights = [...sv.insights, '', '', '', '', ''].slice(0, 5);
  const m3 = [
    !!sv.title.trim(),                    // survey title (prefilled)
    qWritten >= 3,                        // >= 3 questions with text
    sv.published,                         // published
    sv.responses.length > 0,              // responses received
    insights.every(x => x.trim().length >= 3), // all 5 insights filled
    completed.includes(3),                // stage 3 completed
  ];

  const p = s.persona;
  const personaEmptyFields = p
    ? Object.entries(p)
        .filter(([, v]) => Array.isArray(v) ? !v.length : !String(v).trim())
        .map(([k]) => PERSONA_LABELS[k] || k)
    : [];
  const m4 = [
    opts.personaPromptReady || !!p,       // prompt ready/edited or generated
    !!p,                                  // persona generated
    !!p && personaEmptyFields.length === 0, // persona fields complete
    completed.includes(4),                // stage 4 saved/completed
  ];

  const o = s.objective;
  const kpiOk = (i: number) =>
    !!kpiName(o?.kpis[i]?.name) && (o?.kpis[i]?.target ?? 0) > 0;
  const m5 = [
    !!objectiveText(o?.objective),        // objective text
    !!o?.audience.trim(),                 // audience
    !!o && o.target > 0 && o.periodDays > 0, // measurable target + period
    kpiOk(0),                             // KPI 1 complete (name + target)
    kpiOk(1),                             // KPI 2 complete (name + target)
    completed.includes(5),                // stage 5 completed/assessment
  ];

  const microStepsDone = [m1, m2, m3, m4, m5];

  // --- Feedback for the current (first incomplete) micro field only ---
  let microFeedback = '';
  const cur = (() => {
    for (let m = 0; m < 5; m++) {
      const i = microStepsDone[m].indexOf(false);
      if (i >= 0) return [m, i] as const;
    }
    return null;
  })();

  if (cur) {
    const [m, i] = cur;
    if (m === 0) {
      const n = (v: string) => v.trim().length;
      if (i === 0 && n(b.name) > 0)
        microFeedback = `Business name needs 3+ characters (now ${n(b.name)}/3)`;
      else if (i === 2 && n(b.products) > 0)
        microFeedback = `Products/services needs 3+ characters — list what you sell (now ${n(b.products)}/3)`;
      else if (i === 3 && n(b.location) > 0)
        microFeedback = `Location needs 3+ characters — write your city/area (now ${n(b.location)}/3)`;
      else if (i === 5 && n(b.description) > 0)
        microFeedback = `Description needs 20+ characters — add who it is for (now ${n(b.description)}/20)`;
      else if (i === 6 && n(b.positioning||'') > 0)
        microFeedback = `Positioning needs 10+ characters — one line: for whom, what, why you (now ${n(b.positioning||'')}/10)`;
      else if (i === 7 && (b.channels||[]).length > 0)
        microFeedback = `Choose ${3-(b.channels||[]).length} more channel(s) — now ${(b.channels||[]).length}/3 selected`;
      // category / price range are selects and save is a tap: no partial.
    } else if (m === 1) {
      if (i === 1 && sel.length > 0) {
        const left = 3 - sel.length;
        microFeedback = `Select ${left} more competitor${left === 1 ? '' : 's'} — now ${sel.length}/3 selected`;
      } else if (i === 2 || i === 3) {
        const key = i === 2 ? 'notes' : 'opportunity';
        const label = i === 2 ? 'notes' : 'opportunity';
        const short = sel.filter(x => {
          const len = x[key].trim().length;
          return len > 0 && len < 10;
        });
        const missing = sel.filter(x => !x[key].trim());
        const doneCount = sel.length - short.length - missing.length;
        const parts = short.map(x =>
          `${compName(x.competitorId)} ${label} need${i === 3 ? 's' : ''} 10+ characters (now ${x[key].trim().length}/10)`);
        // Name the still-empty ones only once the student has started
        // this field; all-empty means the instruction shows instead.
        if (missing.length && (doneCount > 0 || short.length))
          parts.push(`${i === 2 ? 'Comparison notes' : 'Opportunity'} still missing for ${missing.map(x => compName(x.competitorId)).join(', ')} — write 10+ characters each`);
        microFeedback = parts.join('; ');
      }
    } else if (m === 2) {
      if (i === 1 && qWritten > 0) {
        const blank = sv.questions.length - qWritten;
        microFeedback = `${qWritten}/3 questions written — add ${3 - qWritten} more question${3 - qWritten === 1 ? '' : 's'} with text`
          + (blank > 0 ? ` (${blank} question${blank === 1 ? ' is' : 's are'} still blank)` : '');
      } else if (i === 4) {
        const short = insights
          .map((x, j) => ({ x: x.trim(), label: INSIGHT_LABELS[j] }))
          .filter(x => x.x.length > 0 && x.x.length < 3);
        const missing = insights
          .map((x, j) => ({ x: x.trim(), label: INSIGHT_LABELS[j] }))
          .filter(x => !x.x);
        const filled = 5 - short.length - missing.length;
        const parts = short.map(x =>
          `"${x.label}" insight is too short (now ${x.x.length}/3 characters)`);
        if (missing.length && (filled > 0 || short.length))
          parts.push(`Insights still missing: ${missing.map(x => x.label).join(', ')}`);
        microFeedback = parts.join('; ');
      }
      // title/publish/responses/save have no partial state to name.
    } else if (m === 3) {
      if (i === 2 && personaEmptyFields.length)
        microFeedback = `Persona fields still empty: ${personaEmptyFields.join(', ')} — fill them on the persona card`;
      // prompt empty = instruction shows; generate/save are taps.
    } else if (m === 4) {
      if (i === 2 && o && (o.target > 0) !== (o.periodDays > 0)) {
        microFeedback = o.target > 0
          ? 'Target number is set — now add the completion period in days'
          : 'Completion period is set — now add a measurable target number above 0';
      } else if (i === 3 || i === 4) {
        const idx = i - 3;
        const k = o?.kpis[idx];
        if (!k) {
          microFeedback = idx === 1
            ? 'Tap + Add KPI to add a second KPI, then give it a name and a target'
            : 'Tap + Add KPI to add a KPI, then give it a name and a target';
        } else if (!kpiName(k.name) && k.target > 0) {
          microFeedback = `KPI ${idx + 1} has a target but no name — name what you will measure`;
        } else if (kpiName(k.name) && !(k.target > 0)) {
          microFeedback = `KPI ${idx + 1} "${kpiName(k.name)}" needs a target number above 0`;
        }
        // both empty = untouched field, instruction shows instead.
      }
    }
  }

  return { microStepsDone, microFeedback };
}
