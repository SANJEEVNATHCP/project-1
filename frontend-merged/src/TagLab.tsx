import { useEffect, useMemo, useRef, useState } from 'react';
import { emitScenarioProgress, type ScenarioContext } from './scenario-contract';
import { api, post } from './api';
import './adlab.css';
import './taglab.css';

/* TagLab Simulator — tag-manager workflow practice.
   Workflow cloned from a real tag manager; branding, name and all data are
   our own simulated educational material. No Google logo/assets.
   Custom HTML/JS entered here is NEVER executed — textarea + label only. */

type Mode = 'guided' | 'independent';
type View = 'overview' | 'tags' | 'triggers' | 'variables' | 'preview' | 'versions' | 'tasks';
type TagType = 'google_tag' | 'ga4_event' | 'ads_conversion' | 'conversion_linker' | 'remarketing' | 'custom_html';
type TriggerType = 'consent_init' | 'init' | 'page_view' | 'dom_ready' | 'window_loaded' | 'click_all' |
  'click_links' | 'form_submit' | 'scroll_depth' | 'element_visibility' | 'custom_event' | 'timer';
type VarType = 'data_layer' | 'constant' | 'lookup' | 'url';

interface TagScenario {
  brand: string; container_id: string; ga4_id: string; ads_id: string;
  conversion_label: string; aov: number;
  pages?: unknown; builtin_variables?: unknown; tag_types?: unknown; trigger_types?: unknown;
}
interface TagFields {
  destination_id: string; event_name: string; conversion_id: string; conversion_label: string;
  value: string; currency: string; transaction_id: string; html: string;
  parameters: Record<string, string>;
}
interface Tag {
  id: string; name: string; type: TagType; paused: boolean; fields: TagFields;
  firing_triggers: string[]; exception_triggers: string[]; consent_required: string;
}
interface Condition { variable: string; operator: string; value: string }
interface Trigger {
  id: string; name: string; type: TriggerType; event_name: string;
  thresholds: number[]; conditions: Condition[];
}
interface Variable {
  id: string; name: string; type: VarType; key: string; value: string;
  default: string; rows: { input: string; output: string }[]; input_variable: string;
}
interface Container {
  name: string; container_id: string; mode: Mode; previewed: boolean;
  published_version: { name: string; description: string } | null;
  consent: { defaults: { ad_storage: string; analytics_storage: string }; mode: string };
  builtin_variables: string[]; tags: Tag[]; triggers: Trigger[]; variables: Variable[];
}
interface SimEvent {
  type: string; page: string; path: string; event_name?: string; event?: string;
  click?: { text: string; url: string; classes: string; id: string };
  form?: { id: string }; scroll_threshold?: number;
  data?: Record<string, unknown>; consent?: Record<string, string>;
}
interface TimelineEntry {
  label: string; type: string; raw: any; tags_fired: any[]; tags_not_fired: any[];
  variables: any; data_model: any; consent_state: any; local?: boolean;
}
interface TaskDef {
  id: number; title: string; brief: string; xp: number; mode: Mode;
  status?: string; best_score?: number; passed?: boolean;
}
interface Version { id: string; name: string; description: string; ts: string; mode: Mode; container: Container }

const FALLBACK_SCENARIO: TagScenario = {
  brand: 'Practice Brand — Kurtis Store (simulated)', container_id: 'GTM-TAGLAB1',
  ga4_id: 'G-TAGLAB01', ads_id: 'AW-123456789', conversion_label: 'purchase_label_sim', aov: 1499,
};

const TAG_TYPES: { key: TagType; label: string; desc: string }[] = [
  { key: 'google_tag', label: 'Google tag', desc: 'Base tag for a GA4 / Ads destination. Fire on Initialization.' },
  { key: 'ga4_event', label: 'GA4 Event', desc: 'Send a named event + parameters to GA4.' },
  { key: 'ads_conversion', label: 'Ads Conversion Tracking', desc: 'Record a conversion with ID, label, value, transaction ID.' },
  { key: 'conversion_linker', label: 'Conversion Linker', desc: 'Stores ad-click info in first-party cookies. Fire on All Pages.' },
  { key: 'remarketing', label: 'Ads Remarketing', desc: 'Build remarketing audiences from page activity.' },
  { key: 'custom_html', label: 'Custom HTML', desc: 'Last resort. Stored as text here — never executed in TagLab.' },
];
const TRIGGER_GROUPS: { group: string; items: { key: TriggerType; label: string }[] }[] = [
  { group: 'Page View', items: [
    { key: 'consent_init', label: 'Consent Initialization' }, { key: 'init', label: 'Initialization' },
    { key: 'page_view', label: 'Page View (All Pages)' }, { key: 'dom_ready', label: 'DOM Ready' },
    { key: 'window_loaded', label: 'Window Loaded' }] },
  { group: 'Click', items: [
    { key: 'click_all', label: 'Click — All Elements' }, { key: 'click_links', label: 'Click — Just Links' }] },
  { group: 'User Engagement', items: [
    { key: 'form_submit', label: 'Form Submission' }, { key: 'scroll_depth', label: 'Scroll Depth' },
    { key: 'element_visibility', label: 'Element Visibility' }] },
  { group: 'Other', items: [
    { key: 'custom_event', label: 'Custom Event' }, { key: 'timer', label: 'Timer' }] },
];
const triggerLabel = (t: string) =>
  TRIGGER_GROUPS.flatMap(g => g.items).find(i => i.key === t)?.label || t;
const tagTypeLabel = (t: string) => TAG_TYPES.find(i => i.key === t)?.label || t;

const BUILTIN_GROUPS: { group: string; vars: string[] }[] = [
  { group: 'Pages', vars: ['Page URL', 'Page Hostname', 'Page Path', 'Referrer'] },
  { group: 'Utilities', vars: ['Event', 'Container ID', 'Container Version', 'Environment Name', 'Random Number', 'HTML ID'] },
  { group: 'Clicks', vars: ['Click Element', 'Click Classes', 'Click ID', 'Click Target', 'Click URL', 'Click Text'] },
  { group: 'Forms', vars: ['Form Element', 'Form Classes', 'Form ID', 'Form Target', 'Form URL', 'Form Text'] },
  { group: 'Scroll', vars: ['Scroll Depth Threshold', 'Scroll Depth Units', 'Scroll Depth Direction'] },
  { group: 'Videos', vars: ['Video Provider', 'Video Status', 'Video Title', 'Video Duration', 'Video Current Time', 'Video Percent', 'Video Visible'] },
  { group: 'Visibility', vars: ['Percent Visible', 'On-Screen Duration'] },
  { group: 'Errors', vars: ['Error Message', 'Error URL', 'Error Line'] },
];
const ALL_BUILTINS = BUILTIN_GROUPS.flatMap(g => g.vars);
const OPERATORS = ['equals', 'does_not_equal', 'contains', 'does_not_contain', 'starts_with', 'ends_with', 'matches_regex', 'greater_than', 'less_than'];

const STORE_PAGES = [
  { id: 'home', label: 'Home', path: '/' },
  { id: 'product', label: 'Product', path: '/product/cotton-kurti' },
  { id: 'checkout', label: 'Checkout', path: '/checkout' },
  { id: 'thankyou', label: 'Thank-you', path: '/thank-you' },
  { id: 'lead', label: 'Lead form', path: '/enquiry' },
  { id: 'blog', label: 'Blog', path: '/blog/kurti-care-guide' },
];
const pagePath = (id: string) => STORE_PAGES.find(p => p.id === id)?.path || '/';

const FALLBACK_TASKS: TaskDef[] = [
  { id: 1, title: 'Install + Google tag', xp: 50, mode: 'guided', brief: 'Install the container snippet, add the Google tag (GA4 ID via a Constant variable) on Initialization and the Conversion Linker on All Pages. Preview: both fire once per page.' },
  { id: 2, title: 'Track the WhatsApp click', xp: 60, mode: 'guided', brief: 'Enable click built-ins, add a Just Links trigger (Click URL contains wa.me) and a GA4 Event whatsapp_click with a link_url parameter. It must not fire on other clicks.' },
  { id: 3, title: 'CTA button clicks', xp: 60, mode: 'guided', brief: 'All Elements click trigger filtered by Click Classes, GA4 cta_click with button_text from Click Text. Trap: an unfiltered All Clicks trigger fails.' },
  { id: 4, title: 'Lead form (the AJAX lesson)', xp: 80, mode: 'guided', brief: 'The enquiry form submits via AJAX, so a native Form Submission trigger never fires. Diagnose in Preview, then use a Custom Event trigger for generate_lead.' },
  { id: 5, title: 'Scroll + engagement', xp: 70, mode: 'guided', brief: 'Scroll Depth 25/50/75/100 on the blog, GA4 scroll event with the threshold as a parameter.' },
  { id: 6, title: 'Ecommerce dataLayer', xp: 100, mode: 'guided', brief: 'Data Layer Variables for ecommerce.transaction_id / value / currency, Custom Event purchase trigger, GA4 purchase tag with those parameters.' },
  { id: 7, title: 'Google Ads conversion', xp: 100, mode: 'guided', brief: 'Ads Conversion tag with ID, label, value and transaction_id from DLVs, Conversion Linker verified, no duplicate firing. Passing feeds AdLab tracking.' },
  { id: 8, title: 'Fix the broken container', xp: 120, mode: 'guided', brief: 'Seeded mess: conversion on All Pages, duplicate Google tag, Purchase case mismatch, undefined DLV, Custom HTML pixel with PII. Diagnose via Preview, fix everything, publish clean.' },
  { id: 9, title: 'Consent mode', xp: 80, mode: 'guided', brief: 'Consent defaults denied, a Consent Initialization trigger, banner Accept/Reject changes firing correctly, ads tags require ad_storage.' },
  { id: 10, title: 'Capstone tracking plan', xp: 150, mode: 'independent', brief: 'Independent, empty container: GA4 + Ads conversion + lead + purchase + remarketing, naming convention, preview proof for every tag, named published version, score ≥85, zero critical failures.' },
];

/* ---------- helpers ---------- */
let uidCounter = 0;
const uid = (p = 'id') => `${p}-${Date.now().toString(36)}-${(++uidCounter).toString(36)}`;
const clone = <T,>(v: T): T => structuredClone(v);
const asArray = (v: any): any[] => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : []);
const str = (v: any, fallback = '') => (v === null || v === undefined ? fallback : String(v));
const errText = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong');

function emptyFields(): TagFields {
  return { destination_id: '', event_name: '', conversion_id: '', conversion_label: '',
    value: '', currency: '', transaction_id: '', html: '', parameters: {} };
}
function makeTag(partial: Partial<Tag> = {}): Tag {
  const { fields, ...rest } = partial;
  return { id: uid('tag'), name: 'Untitled tag', type: 'ga4_event', paused: false,
    firing_triggers: [], exception_triggers: [], consent_required: '', ...rest,
    fields: { ...emptyFields(), ...(fields || {}) } };
}
function makeTrigger(partial: Partial<Trigger> = {}): Trigger {
  return { id: uid('trg'), name: 'Untitled trigger', type: 'page_view', event_name: '',
    thresholds: [], conditions: [], ...partial };
}
function makeVariable(partial: Partial<Variable> = {}): Variable {
  return { id: uid('var'), name: 'Untitled variable', type: 'data_layer', key: '', value: '',
    default: '', rows: [], input_variable: '', ...partial };
}

/** Defensive normalisation: backend / old drafts may vary slightly in shape. */
function normalizeContainer(raw: any, mode: Mode, tagScenario: TagScenario): Container {
  const c = raw && typeof raw === 'object' ? raw : {};
  const base = cleanContainer(mode, tagScenario);
  return {
    name: str(c.name, base.name), container_id: str(c.container_id, tagScenario.container_id),
    mode: c.mode === 'independent' || c.mode === 'guided' ? c.mode : mode,
    previewed: Boolean(c.previewed),
    published_version: c.published_version && typeof c.published_version === 'object'
      ? { name: str(c.published_version.name), description: str(c.published_version.description) } : null,
    consent: {
      defaults: {
        ad_storage: str(c.consent?.defaults?.ad_storage, 'denied'),
        analytics_storage: str(c.consent?.defaults?.analytics_storage, 'denied'),
      },
      mode: str(c.consent?.mode, 'basic'),
    },
    builtin_variables: asArray(c.builtin_variables).map(v => str(v?.name ?? v)).filter(Boolean),
    tags: asArray(c.tags).map((t: any) => makeTag({
      id: str(t.id, uid('tag')), name: str(t.name, 'Untitled tag'),
      type: (TAG_TYPES.some(x => x.key === t.type) ? t.type : 'ga4_event') as TagType,
      paused: Boolean(t.paused),
      fields: { ...emptyFields(), ...(t.fields || {}),
        parameters: t.fields?.parameters && typeof t.fields.parameters === 'object' ? t.fields.parameters : {} },
      firing_triggers: asArray(t.firing_triggers).map(String),
      exception_triggers: asArray(t.exception_triggers).map(String),
      consent_required: typeof t.consent_required === 'string' ? t.consent_required
        : t.consent_required ? 'ad_storage' : '',
    })),
    triggers: asArray(c.triggers).map((t: any) => makeTrigger({
      id: str(t.id, uid('trg')), name: str(t.name, 'Untitled trigger'),
      type: (TRIGGER_GROUPS.flatMap(g => g.items).some(x => x.key === t.type) ? t.type : 'page_view') as TriggerType,
      event_name: str(t.event_name), thresholds: asArray(t.thresholds).map(Number).filter(n => !Number.isNaN(n)),
      conditions: asArray(t.conditions).map((x: any) => ({
        variable: str(x.variable), operator: str(x.operator, 'equals'), value: str(x.value) })),
    })),
    variables: asArray(c.variables).map((v: any) => makeVariable({
      id: str(v.id, uid('var')), name: str(v.name, 'Untitled variable'),
      type: (['data_layer', 'constant', 'lookup', 'url'].includes(v.type) ? v.type : 'data_layer') as VarType,
      key: str(v.key), value: str(v.value), default: str(v.default),
      rows: asArray(v.rows).map((r: any) => Array.isArray(r)
        ? { input: str(r[0]), output: str(r[1]) } : { input: str(r?.input ?? r?.key), output: str(r?.output ?? r?.value) }),
      input_variable: str(v.input_variable),
    })),
  };
}

function cleanContainer(mode: Mode, s: TagScenario): Container {
  return { name: 'Practice Brand — Web', container_id: s.container_id, mode, previewed: false,
    published_version: null,
    consent: { defaults: { ad_storage: 'denied', analytics_storage: 'denied' }, mode: 'basic' },
    builtin_variables: ['Page URL', 'Page Path', 'Event'], tags: [], triggers: [], variables: [] };
}

function actualContainer(b: ScenarioContext['business'], s: TagScenario): Container {
  const c = cleanContainer('independent', s);
  c.name = `${b.name} — Web`;
  return c;
}
/** Guided starter: Google tag + Conversion Linker prebuilt, with hints in UI. */
function guidedStarter(s: TagScenario): Container {
  const c = cleanContainer('guided', s);
  const init = makeTrigger({ name: 'Initialization - All Pages', type: 'init' });
  const allPages = makeTrigger({ name: 'All Pages', type: 'page_view' });
  c.triggers = [init, allPages];
  c.variables = [makeVariable({ name: 'CONST - GA4 ID', type: 'constant', value: s.ga4_id })];
  c.tags = [
    makeTag({ name: 'Google tag - GA4', type: 'google_tag', firing_triggers: [init.id],
      fields: { ...emptyFields(), destination_id: '{{CONST - GA4 ID}}' } }),
    makeTag({ name: 'Conversion Linker - All Pages', type: 'conversion_linker', firing_triggers: [allPages.id] }),
  ];
  return c;
}

function dlvSet(): Variable[] {
  return [
    makeVariable({ name: 'DLV - ecommerce.transaction_id', type: 'data_layer', key: 'ecommerce.transaction_id' }),
    makeVariable({ name: 'DLV - ecommerce.value', type: 'data_layer', key: 'ecommerce.value' }),
    makeVariable({ name: 'DLV - ecommerce.currency', type: 'data_layer', key: 'ecommerce.currency' }),
  ];
}

function brokenContainer(s: TagScenario): Container {
  const c = guidedStarter(s);
  const allPages = c.triggers.find(t => t.type === 'page_view')!;
  const init = c.triggers.find(t => t.type === 'init')!;
  // Duplicate Google tag, no Conversion Linker, conversion on All Pages,
  // capital-Purchase custom event, wrong DLV key, Custom HTML with PII.
  c.tags = c.tags.filter(t => t.type !== 'conversion_linker');
  c.tags.push(makeTag({ name: 'Google tag - GA4 (copy)', type: 'google_tag', firing_triggers: [init.id],
    fields: { ...emptyFields(), destination_id: s.ga4_id } }));
  c.tags.push(makeTag({ name: 'Ads - Purchase conversion', type: 'ads_conversion', firing_triggers: [allPages.id],
    fields: { ...emptyFields(), conversion_id: s.ads_id.replace('AW-', ''), conversion_label: s.conversion_label,
      value: '{{DLV - ecommerce.total}}', currency: 'INR', transaction_id: '{{DLV - ecommerce.transaction_id}}' } }));
  const ce = makeTrigger({ name: 'CE - Purchase', type: 'custom_event', event_name: 'Purchase' });
  c.triggers.push(ce);
  c.tags.push(makeTag({ name: 'GA4 - Purchase', type: 'ga4_event', firing_triggers: [ce.id],
    fields: { ...emptyFields(), destination_id: '{{CONST - GA4 ID}}', event_name: 'purchase',
      parameters: { value: '{{DLV - ecommerce.total}}', currency: '{{DLV - ecommerce.currency}}' } } }));
  c.tags.push(makeTag({ name: 'Custom HTML - pixel', type: 'custom_html', firing_triggers: [allPages.id],
    fields: { ...emptyFields(), html: '<script>/* pixel sending {{DLV - user.email}} */</script>',
      parameters: { email: '{{DLV - user.email}}' } } }));
  c.variables.push(...dlvSet().filter(v => !v.key.endsWith('value')),
    makeVariable({ name: 'DLV - ecommerce.total', type: 'data_layer', key: 'ecommerce.total' }));
  return c;
}

/** Starter container per task: prerequisites built, the task's own piece missing. */
function taskStarter(taskId: number, s: TagScenario): Container {
  if (taskId === 10) return cleanContainer('independent', s);
  if (taskId === 8) return brokenContainer(s);
  if (taskId === 1) {
    const c = cleanContainer('guided', s);
    c.triggers = [makeTrigger({ name: 'Initialization - All Pages', type: 'init' }),
      makeTrigger({ name: 'All Pages', type: 'page_view' })];
    c.variables = [makeVariable({ name: 'CONST - GA4 ID', type: 'constant', value: s.ga4_id })];
    return c;
  }
  const c = guidedStarter(s);
  if (taskId === 2 || taskId === 3) {
    c.builtin_variables = [...new Set([...c.builtin_variables,
      'Click URL', 'Click Text', 'Click Classes', 'Click ID', 'Click Element'])];
  }
  if (taskId === 5) c.builtin_variables = [...new Set([...c.builtin_variables, 'Scroll Depth Threshold'])];
  if (taskId === 7) {
    const ce = makeTrigger({ name: 'CE - purchase', type: 'custom_event', event_name: 'purchase' });
    c.triggers.push(ce); c.variables.push(...dlvSet());
    c.tags.push(makeTag({ name: 'GA4 - Purchase', type: 'ga4_event', firing_triggers: [ce.id],
      fields: { ...emptyFields(), destination_id: '{{CONST - GA4 ID}}', event_name: 'purchase',
        parameters: { transaction_id: '{{DLV - ecommerce.transaction_id}}',
          value: '{{DLV - ecommerce.value}}', currency: '{{DLV - ecommerce.currency}}' } } }));
  }
  if (taskId === 9) {
    c.consent = { defaults: { ad_storage: 'granted', analytics_storage: 'granted' }, mode: 'advanced' };
  }
  return c;
}

function loadDraft(mode: Mode, s: TagScenario): Container {
  try {
    const raw = localStorage.getItem(`taglab-draft-${mode}-v1`);
    if (raw) return normalizeContainer(JSON.parse(raw), mode, s);
  } catch { /* ignore */ }
  return cleanContainer(mode, s); // guided also starts empty
}

/* ---------- client-side health + task checklists (simple checks only) ---------- */
const hasTag = (c: Container, type: TagType) => c.tags.some(t => t.type === type && !t.paused);
const tagOnTriggerType = (c: Container, type: TagType, tt: TriggerType) =>
  c.tags.some(t => t.type === type && !t.paused &&
    t.firing_triggers.some(id => c.triggers.find(tr => tr.id === id)?.type === tt));

function healthChecks(c: Container): { label: string; ok: boolean; points: number }[] {
  const pii = c.tags.some(t => /email|phone/i.test(JSON.stringify(t.fields.parameters) + t.fields.html));
  return [
    { label: 'Google tag on Initialization', ok: tagOnTriggerType(c, 'google_tag', 'init'), points: 20 },
    { label: 'Conversion Linker on All Pages', ok: tagOnTriggerType(c, 'conversion_linker', 'page_view'), points: 15 },
    { label: 'No duplicate Google tag', ok: c.tags.filter(t => t.type === 'google_tag' && !t.paused).length <= 1, points: 10 },
    { label: 'Every active tag has a firing trigger', ok: c.tags.length > 0 && c.tags.every(t => t.paused || t.firing_triggers.length > 0), points: 15 },
    { label: 'Conversion tag not on every page view', ok: !tagOnTriggerType(c, 'ads_conversion', 'page_view'), points: 15 },
    { label: 'No PII (email/phone) in tag fields', ok: !pii, points: 10 },
    { label: 'Preview run on current draft', ok: c.previewed, points: 10 },
    { label: 'Named published version', ok: Boolean(c.published_version?.name), points: 5 },
  ];
}
const healthScore = (c: Container) => healthChecks(c).reduce((a, x) => a + (x.ok ? x.points : 0), 0);

function taskChecks(taskId: number, c: Container, events: SimEvent[]): { label: string; met: boolean }[] {
  const ga4Event = (name: string) => c.tags.some(t => t.type === 'ga4_event' && t.fields.event_name === name);
  const ceTrigger = (name: string) => c.triggers.some(t => t.type === 'custom_event' && t.event_name === name);
  const dlv = (key: string) => c.variables.some(v => v.type === 'data_layer' && v.key === key);
  const previewed = c.previewed;
  const published = Boolean(c.published_version?.name);
  switch (taskId) {
    case 1: return [
      { label: 'Constant variable holds the GA4 ID', met: c.variables.some(v => v.type === 'constant' && /^G-/.test(v.value)) },
      { label: 'Google tag fires on Initialization', met: tagOnTriggerType(c, 'google_tag', 'init') },
      { label: 'Conversion Linker fires on All Pages', met: tagOnTriggerType(c, 'conversion_linker', 'page_view') },
      { label: 'Preview run', met: previewed }, { label: 'Version published', met: published }];
    case 2: return [
      { label: 'Click built-ins enabled', met: c.builtin_variables.includes('Click URL') },
      { label: 'Just Links trigger filtered to wa.me', met: c.triggers.some(t => t.type === 'click_links' &&
        t.conditions.some(x => /wa\.me/.test(x.value))) },
      { label: 'GA4 whatsapp_click tag', met: ga4Event('whatsapp_click') },
      { label: 'WhatsApp click tested in Preview store', met: events.some(e => e.click?.url.includes('wa.me')) },
      { label: 'Preview run', met: previewed }];
    case 3: return [
      { label: 'All Elements trigger with a filter (not unfiltered)', met: c.triggers.some(t => t.type === 'click_all' && t.conditions.length > 0) },
      { label: 'GA4 cta_click tag', met: ga4Event('cta_click') },
      { label: 'button_text parameter uses {{Click Text}}', met: c.tags.some(t => Object.values(t.fields.parameters).some(v => v.includes('Click Text'))) },
      { label: 'CTA click tested in Preview store', met: events.some(e => e.click?.classes.includes('cta')) },
      { label: 'Preview run', met: previewed }];
    case 4: return [
      { label: 'Custom Event trigger: generate_lead', met: ceTrigger('generate_lead') },
      { label: 'GA4 generate_lead tag on that trigger', met: ga4Event('generate_lead') },
      { label: 'Lead form submitted in Preview store', met: events.some(e => e.data?.event === 'generate_lead') },
      { label: 'Preview run', met: previewed }];
    case 5: return [
      { label: 'Scroll Depth trigger with thresholds', met: c.triggers.some(t => t.type === 'scroll_depth' && t.thresholds.length >= 2) },
      { label: 'GA4 scroll tag', met: ga4Event('scroll') },
      { label: 'Threshold parameter passed', met: c.tags.some(t => Object.values(t.fields.parameters).some(v => v.includes('Scroll Depth'))) },
      { label: 'Blog scrolled in Preview store', met: events.some(e => e.type === 'scroll_depth') },
      { label: 'Preview run', met: previewed }];
    case 6: return [
      { label: 'DLVs for transaction_id / value / currency', met: dlv('ecommerce.transaction_id') && dlv('ecommerce.value') && dlv('ecommerce.currency') },
      { label: 'Custom Event trigger: purchase (lowercase)', met: ceTrigger('purchase') },
      { label: 'GA4 purchase tag with parameters', met: ga4Event('purchase') },
      { label: 'Order placed in Preview store', met: events.some(e => e.data?.event === 'purchase') },
      { label: 'Preview run', met: previewed }];
    case 7: return [
      { label: 'Ads Conversion tag present', met: hasTag(c, 'ads_conversion') },
      { label: 'Value + transaction_id from DLVs', met: c.tags.some(t => t.type === 'ads_conversion' &&
        t.fields.value.includes('{{') && t.fields.transaction_id.includes('{{')) },
      { label: 'Conversion Linker on All Pages', met: tagOnTriggerType(c, 'conversion_linker', 'page_view') },
      { label: 'Conversion NOT on every page view', met: !tagOnTriggerType(c, 'ads_conversion', 'page_view') },
      { label: 'Preview run', met: previewed }];
    case 8: return [
      { label: 'Only one Google tag', met: c.tags.filter(t => t.type === 'google_tag' && !t.paused).length === 1 },
      { label: 'Conversion Linker restored', met: hasTag(c, 'conversion_linker') },
      { label: 'Conversion off All Pages', met: !tagOnTriggerType(c, 'ads_conversion', 'page_view') },
      { label: 'purchase trigger lowercase (case-sensitive!)', met: ceTrigger('purchase') && !ceTrigger('Purchase') },
      { label: 'No PII / Custom HTML pixel removed or paused', met: !c.tags.some(t => t.type === 'custom_html' && !t.paused) },
      { label: 'Preview run + clean version published', met: previewed && published }];
    case 9: return [
      { label: 'Consent defaults denied', met: c.consent.defaults.ad_storage === 'denied' && c.consent.defaults.analytics_storage === 'denied' },
      { label: 'Consent Initialization trigger exists', met: c.triggers.some(t => t.type === 'consent_init') },
      { label: 'Ads tag requires ad_storage consent', met: c.tags.some(t => t.type === 'ads_conversion' && t.consent_required === 'ad_storage') || !hasTag(c, 'ads_conversion') },
      { label: 'Banner Accept/Reject tested', met: events.some(e => e.type === 'consent_update') },
      { label: 'Preview run', met: previewed }];
    default: return [
      { label: 'Google tag + Conversion Linker', met: hasTag(c, 'google_tag') && hasTag(c, 'conversion_linker') },
      { label: 'GA4 purchase + Ads conversion', met: ga4Event('purchase') && hasTag(c, 'ads_conversion') },
      { label: 'Lead tracking (generate_lead)', met: ga4Event('generate_lead') || ceTrigger('generate_lead') },
      { label: 'Remarketing tag', met: hasTag(c, 'remarketing') },
      { label: 'Preview run + named version published', met: previewed && published }];
  }
}

/* ---------- defensive response normalisation ---------- */
function normalizeTimeline(raw: any, events: SimEvent[]): TimelineEntry[] {
  const list = asArray(raw?.timeline ?? raw?.events ?? raw);
  return list.map((e: any, i: number) => {
    const ev = e?.event ?? events[i] ?? {};
    const label = typeof ev === 'string' ? ev
      : str(ev.event_name || ev.data?.event || ev.type, `event ${i + 1}`);
    return {
      label, type: typeof ev === 'object' ? str(ev.type, label) : label,
      raw: typeof ev === 'object' ? ev : { type: ev },
      tags_fired: asArray(e?.tags_fired ?? e?.fired),
      tags_not_fired: asArray(e?.tags_not_fired ?? e?.not_fired),
      variables: e?.variables ?? {}, data_model: e?.data_model ?? e?.dataLayer ?? e?.data_layer ?? {},
      consent_state: e?.consent_state ?? e?.consent ?? {},
    };
  });
}
const tagEntryLabel = (t: any) => typeof t === 'string' ? t : str(t?.name || t?.tag_name || t?.tag || t?.id, 'tag');
const tagEntryReason = (t: any) => typeof t === 'object' && t ? str(t.reason || t.detail || t.message) : '';

function normalizeTasks(raw: any): TaskDef[] {
  const list = asArray(raw?.tasks ?? raw);
  const progress = asArray(raw?.progress);
  return list.map((t: any, i: number) => {
    const id = Number(t.id ?? t.task_id ?? t.number ?? i + 1);
    const pr = progress.find((p: any) => Number(p.task_id ?? p.id) === id) || {};
    return {
      id, title: str(t.title || t.name, `Task ${id}`),
      brief: str(t.brief || t.description || t.objective),
      xp: Number(t.xp ?? t.xp_reward ?? 0) || 0,
      mode: (t.mode === 'independent' ? 'independent' : 'guided') as Mode,
      status: str(t.status || pr.status) || undefined,
      best_score: Number(t.best_score ?? pr.best_score ?? t.progress?.best_score ?? NaN) || undefined,
      passed: Boolean(t.passed ?? pr.passed ?? t.progress?.passed ?? t.status === 'passed'),
    };
  }).sort((a, b) => a.id - b.id);
}

/* ---------- small shared controls ---------- */
function VarPicker({ options, onInsert }: { options: string[]; onInsert: (v: string) => void }) {
  const [pick, setPick] = useState('');
  return (
    <span className="tl-varpicker">
      <select aria-label="Insert variable" value={pick} onChange={e => setPick(e.target.value)}>
        <option value="">{'{{ variable }}'}</option>
        {options.map(o => <option key={o} value={o}>{`{{${o}}}`}</option>)}
      </select>
      <button type="button" className="al-btn small" disabled={!pick}
        onClick={() => { onInsert(`{{${pick}}}`); setPick(''); }}>Insert</button>
    </span>
  );
}
function FieldWithPicker({ label, value, onChange, options, placeholder }: {
  label: string; value: string; onChange: (v: string) => void; options: string[]; placeholder?: string;
}) {
  return (
    <label>{label}
      <span className="tl-fieldrow">
        <input value={value} placeholder={placeholder} onChange={e => onChange(e.target.value)} />
        <VarPicker options={options} onInsert={v => onChange(value ? `${value}${v}` : v)} />
      </span>
    </label>
  );
}
function JsonBlock({ title, data }: { title: string; data: any }) {
  const empty = !data || (typeof data === 'object' && Object.keys(data).length === 0);
  return (
    <div className="tl-json"><h4>{title}</h4>
      {empty ? <p className="al-muted">—</p> : <pre>{JSON.stringify(data, null, 2)}</pre>}
    </div>
  );
}

/* ---------- main component ---------- */
export default function TagLab({ scenario }: { scenario?: ScenarioContext } = {}) {
  const actual = scenario?.mode === 'actual';
  const [tagScenario, setTagScenario] = useState<TagScenario>(FALLBACK_SCENARIO);
  const [tagScenarioLive, setTagScenarioLive] = useState(false);
  const [mode, setMode] = useState<Mode>(() => scenario
    ? (actual ? 'independent' : 'guided')
    : localStorage.getItem('taglab-mode') === 'independent' ? 'independent' : 'guided');
  const [container, setContainer] = useState<Container>(() => {
    if (!scenario) return loadDraft(
      localStorage.getItem('taglab-mode') === 'independent' ? 'independent' : 'guided',
      FALLBACK_SCENARIO);
    try {
      const raw = localStorage.getItem(scenario.storageKey('draft'));
      if (raw) return { ...normalizeContainer(JSON.parse(raw),
        actual ? 'independent' : 'guided', FALLBACK_SCENARIO),
        mode: actual ? 'independent' as Mode : 'guided' as Mode };
    } catch { /* fresh */ }
    return actual ? actualContainer(scenario.business, FALLBACK_SCENARIO)
      : cleanContainer('guided', FALLBACK_SCENARIO);
  });
  const [view, setView] = useState<View>('overview');
  const [toast, setToast] = useState('');
  const [busy, setBusy] = useState('');
  const [selTag, setSelTag] = useState<string | null>(null);
  /* Tags the student actually opened in the editor this session. The guided
     starter prebuilds a GA4 tag, so its mere presence must not tick the
     guide step — opening/configuring it (or building a non-seed one) does. */
  const [visitedTagIds, setVisitedTagIds] = useState<string[]>([]);
  const [selTrigger, setSelTrigger] = useState<string | null>(null);
  const [selVar, setSelVar] = useState<string | null>(null);
  const [tagSearch, setTagSearch] = useState('');
  const [installed, setInstalled] = useState(() =>
    !scenario && localStorage.getItem('taglab-installed') === '1');
  const [showSnippet, setShowSnippet] = useState(false);

  /* preview store session */
  const [storePage, setStorePage] = useState('home');
  const [consent, setConsent] = useState<Record<string, string>>(() => ({ ...container.consent.defaults }));
  const [bannerChoice, setBannerChoice] = useState<string | null>(null);
  const [events, setEvents] = useState<SimEvent[]>([]);
  const [timeline, setTimeline] = useState<TimelineEntry[]>([]);
  const [selEvent, setSelEvent] = useState(0);
  const [previewNotes, setPreviewNotes] = useState<{ critical: any[]; warnings: any[] }>({ critical: [], warnings: [] });
  /* Tags seen firing in the last successful Preview evaluation this session.
     container.previewed alone is not proof any tag actually fired. */
  const [previewFiredCount, setPreviewFiredCount] = useState(0);
  const [submitResult, setSubmitResult] = useState<any>(null);
  const orderCount = useRef(0);

  /* versions + publish */
  const [versions, setVersions] = useState<Version[]>(() => {
    if (scenario) return [];
    try { const r = JSON.parse(localStorage.getItem('taglab-versions-v1') || '[]'); if (Array.isArray(r)) return r; } catch { /* ignore */ }
    return [];
  });
  const [publishOpen, setPublishOpen] = useState(false);
  const [pubName, setPubName] = useState('');
  const [pubDesc, setPubDesc] = useState('');
  const [pubAck, setPubAck] = useState(false);

  /* tasks */
  const [tasks, setTasks] = useState<TaskDef[]>(FALLBACK_TASKS);
  const [tasksLive, setTasksLive] = useState(false);
  const [activeTaskId, setActiveTaskId] = useState<number | null>(() => {
    if (scenario) return null;
    const n = Number(localStorage.getItem('taglab-active-task')); return n > 0 ? n : null;
  });
  const [progress, setProgress] = useState<Record<number, { passed: boolean; best_score: number; xp: number }>>(() => {
    if (scenario) return {};
    try { return JSON.parse(localStorage.getItem('taglab-task-progress-v1') || '{}'); } catch { return {}; }
  });
  const [gradeResult, setGradeResult] = useState<any>(null);

  const health = useMemo(() => healthScore(container), [container]);
  const hasWork = container.tags.length > 0 || container.triggers.length > 0
    || container.variables.length > 0 || container.previewed
    || Boolean(container.published_version);
  const varOptions = useMemo(() => [...new Set([
    ...container.variables.map(v => v.name), ...container.builtin_variables])], [container]);
  const activeTask = tasks.find(t => t.id === activeTaskId) || null;

  /* ----- effects ----- */
  useEffect(() => {
    api<any>('/simulators/taglab/scenario/')
      .then(d => {
        const s: TagScenario = { ...FALLBACK_SCENARIO,
          brand: str(d?.brand || d?.business, FALLBACK_SCENARIO.brand),
          container_id: str(d?.container_id, FALLBACK_SCENARIO.container_id),
          ga4_id: str(d?.ga4_id || d?.measurement_id, FALLBACK_SCENARIO.ga4_id),
          ads_id: str(d?.ads_id || d?.conversion_id, FALLBACK_SCENARIO.ads_id),
          conversion_label: str(d?.conversion_label, FALLBACK_SCENARIO.conversion_label),
          aov: Number(d?.aov ?? d?.aov_inr) || FALLBACK_SCENARIO.aov,
          pages: d?.pages, builtin_variables: d?.builtin_variables,
          tag_types: d?.tag_types, trigger_types: d?.trigger_types };
        setTagScenario(s); setTagScenarioLive(true);
        /* swap fallback fictional IDs in the current draft for scenario IDs */
        setContainer(prev => {
          let text = JSON.stringify(prev);
          const swaps: [string, string][] = [
            [FALLBACK_SCENARIO.ga4_id, s.ga4_id], [FALLBACK_SCENARIO.ads_id, s.ads_id],
            [FALLBACK_SCENARIO.conversion_label, s.conversion_label],
            [FALLBACK_SCENARIO.container_id, s.container_id]];
          swaps.forEach(([a, b]) => { if (a !== b) text = text.split(a).join(b); });
          return normalizeContainer(JSON.parse(text), prev.mode, s);
        });
      })
      .catch(() => setTagScenarioLive(false));
  }, []);
  useEffect(() => {
    if (scenario) return;
    api<any>('/simulators/taglab/tasks/')
      .then(d => {
        const list = normalizeTasks(d);
        if (list.length) { setTasks(list); setTasksLive(true); }
        setProgress(prev => {
          const next = { ...prev };
          list.forEach(t => {
            const old = next[t.id];
            next[t.id] = { passed: Boolean(old?.passed || t.passed),
              best_score: Math.max(old?.best_score || 0, t.best_score || 0),
              xp: Math.max(old?.xp || 0, t.passed ? t.xp : 0) };
          });
          return next;
        });
      })
      .catch(() => setTasksLive(false));
  }, []);
  useEffect(() => {
    try { localStorage.setItem(
      scenario ? scenario.storageKey('draft') : `taglab-draft-${mode}-v1`,
      JSON.stringify(container)); } catch { /* ignore */ }
  }, [container, mode]); // eslint-disable-line
  const reportRef = useRef(scenario?.report);
  reportRef.current = scenario?.report;
  useEffect(() => {
    reportRef.current?.({ workspace: { ...container, events },
      score: actual || hasWork ? health : null });
  }, [container, events]); // eslint-disable-line

  /* ----- auto-guide progress: read real work, no manual checkboxes -----
     Guide steps: 1 GA4 configuration tag · 2 cart + purchase triggers ·
     3 dataLayer variables · 4 Preview verifies tags fire ·
     5 publish version with consent settings.
     Guided starts with an empty container, so every step is proven by
     real student-built state (incl. a restored draft). Steps 2/3/5 are
     likewise absent from the starter, so real
     container state (incl. restored student work) proves them. Step 4
     needs a successful Preview this session where a tag actually fired;
     any later edit clears container.previewed, so it un-ticks until the
     student re-previews. */
  useEffect(() => {
    if (selTag) setVisitedTagIds(prev => (prev.includes(selTag) ? prev : [...prev, selTag]));
  }, [selTag]);
  useEffect(() => {
    if (scenario?.mode !== 'guided') return;
    const c = container;
    const triggerType = (id: string) => c.triggers.find(t => t.id === id)?.type;
    const ga4Tags = c.tags.filter(t => t.type === 'google_tag' && !t.paused &&
      t.fields.destination_id.trim() !== '' &&
      t.firing_triggers.some(id => triggerType(id) === 'init' || triggerType(id) === 'page_view'));
    const isSeedGa4Tag = (t: Tag) => t.name === 'Google tag - GA4' &&
      (t.fields.destination_id === '{{CONST - GA4 ID}}' ||
        t.fields.destination_id === tagScenario.ga4_id ||
        t.fields.destination_id === FALLBACK_SCENARIO.ga4_id) &&
      t.firing_triggers.length === 1 && triggerType(t.firing_triggers[0]) === 'init';
    const step1 = ga4Tags.length > 0;
    const cartTrigger = c.triggers.some(t => t.type === 'custom_event' && t.event_name === 'add_to_cart');
    const purchaseTrigger = c.triggers.some(t => t.type === 'custom_event' && t.event_name === 'purchase');
    const dlvCount = c.variables.filter(v => v.type === 'data_layer' && v.key.trim() !== '').length;
    const consentOk = ['denied', 'granted'].includes(c.consent.defaults.ad_storage) &&
      ['denied', 'granted'].includes(c.consent.defaults.analytics_storage);
    const stepsDone = [
      step1,
      cartTrigger && purchaseTrigger,
      dlvCount >= 2,
      c.previewed && previewFiredCount > 0,
      Boolean(c.published_version?.name) && consentOk,
    ];
    emitScenarioProgress({ toolId: 'taglab', stepsDone,
      detail: `${stepsDone.filter(Boolean).length}/5 done · GA4 tag ${step1 ? 'configured ✓' : 'not yet'} · ` +
        `triggers add_to_cart ${cartTrigger ? '✓' : '○'} purchase ${purchaseTrigger ? '✓' : '○'} · ` +
        `${dlvCount} dataLayer variable${dlvCount === 1 ? '' : 's'} · ` +
        (c.previewed ? `preview fired ${previewFiredCount} tag${previewFiredCount === 1 ? '' : 's'}` : 'not previewed') +
        (c.published_version?.name
          ? ` · published “${c.published_version.name}” (consent ad=${c.consent.defaults.ad_storage}, analytics=${c.consent.defaults.analytics_storage})`
          : ' · not published') });
  }, [scenario?.mode, container, visitedTagIds, previewFiredCount, tagScenario.ga4_id]);
  useEffect(() => {
    if (!scenario) try { localStorage.setItem('taglab-versions-v1', JSON.stringify(versions)); } catch { /* ignore */ }
  }, [versions]); // eslint-disable-line
  useEffect(() => {
    if (!scenario) try { localStorage.setItem('taglab-task-progress-v1', JSON.stringify(progress)); } catch { /* ignore */ }
  }, [progress]); // eslint-disable-line

  /* ----- container editing ----- */
  /** Any container edit invalidates the previous preview proof. */
  const update = (fn: (c: Container) => Container) =>
    setContainer(prev => { const next = fn(clone(prev)); next.previewed = false; next.mode = prev.mode; return next; });
  const updateKeepPreview = (fn: (c: Container) => Container) =>
    setContainer(prev => { const next = fn(clone(prev)); next.mode = prev.mode; return next; });

  function switchMode(m: Mode) {
    if (scenario || m === mode) return;
    try { localStorage.setItem(`taglab-draft-${mode}-v1`, JSON.stringify(container)); } catch { /* ignore */ }
    localStorage.setItem('taglab-mode', m);
    const next = loadDraft(m, tagScenario);
    setMode(m); setContainer(next); setConsent({ ...next.consent.defaults });
    setSelTag(null); setSelTrigger(null); setSelVar(null); setSubmitResult(null);
    setToast(m === 'guided'
      ? 'Guided mode: empty container, hints on. Build the GA4 tag yourself.'
      : 'Independent mode: clean container, brief only. Publishing without Preview is a critical failure.');
  }
  function resetDraft() {
    const fresh = actual && scenario
      ? actualContainer(scenario.business, tagScenario)
      : mode === 'guided' ? cleanContainer('guided', tagScenario)
      : cleanContainer('independent', tagScenario);
    setContainer(fresh); setConsent({ ...fresh.consent.defaults });
    setSelTag(null); setSelTrigger(null); setSelVar(null); setSubmitResult(null);
    setToast('Container cleared to empty.');
  }

  /* ----- simulated store events ----- */
  function localEntry(ev: SimEvent): TimelineEntry {
    return { label: ev.event_name || str(ev.data?.event) || ev.type, type: ev.type, raw: ev,
      tags_fired: [], tags_not_fired: [], variables: {}, data_model: ev.data || {},
      consent_state: ev.consent || consent, local: true };
  }
  function appendEvents(evs: SimEvent[]) {
    setEvents(prev => [...prev, ...evs]);
    setTimeline(prev => { setSelEvent(prev.length + evs.length - 1); return [...prev, ...evs.map(localEntry)]; });
  }
  function lifecycle(page: string, consentState: Record<string, string>): SimEvent[] {
    return ['consent_init', 'init', 'page_view', 'dom_ready', 'window_loaded'].map(type => ({
      type, page, path: pagePath(page), consent: { ...consentState },
      data: { event: type === 'page_view' ? 'gtm.js' : type === 'dom_ready' ? 'gtm.dom' : type === 'window_loaded' ? 'gtm.load' : type },
    }));
  }
  function gotoPage(page: string) {
    setStorePage(page);
    appendEvents(lifecycle(page, consent));
  }
  function resetSession() {
    const defaults = { ...container.consent.defaults };
    setConsent(defaults); setBannerChoice(null); setStorePage('home');
    const evs = lifecycle('home', defaults);
    setEvents(evs); setTimeline(evs.map(localEntry)); setSelEvent(0);
    setPreviewNotes({ critical: [], warnings: [] });
    setToast('Preview session reset — Home page loaded, consent back to container defaults.');
  }
  /* first visit: load Home so the timeline is never empty */
  useEffect(() => { if (events.length === 0) resetSession(); /* eslint-disable-next-line */ }, []);

  function clickEvent(text: string, url: string, classes: string, id: string) {
    appendEvents([{ type: url ? 'click_links' : 'click_all', page: storePage, path: pagePath(storePage),
      event_name: 'gtm.click', event: 'gtm.click', click: { text, url, classes, id }, consent: { ...consent },
      data: { event: 'gtm.click' } }]);
  }
  function customEvent(name: string, data: Record<string, unknown> = {}, extra: Partial<SimEvent> = {}) {
    appendEvents([{ type: 'custom_event', page: storePage, path: pagePath(storePage),
      event_name: name, event: name, consent: { ...consent },
      data: { event: name, ...data }, ...extra }]);
  }
  function chooseConsent(choice: 'accept' | 'reject') {
    const next = choice === 'accept'
      ? { ad_storage: 'granted', analytics_storage: 'granted' }
      : { ad_storage: 'denied', analytics_storage: 'denied' };
    setConsent(next); setBannerChoice(choice);
    appendEvents([{ type: 'consent_update', page: storePage, path: pagePath(storePage),
      event_name: 'consent_update', consent: { ...next }, data: { event: 'consent_update', ...next } },
      // consent choice applies from next page load in basic mode: reload current page
      ...lifecycle(storePage, next)]);
    setToast(choice === 'accept'
      ? 'Consent granted — page reloaded so tags can fire with granted consent.'
      : 'Consent denied — page reloaded; consent-blocked tags stay blocked.');
  }
  function placeOrder() {
    orderCount.current += 1;
    const txn = `ORD-${1041 + orderCount.current}`;
    setStorePage('thankyou');
    appendEvents([
      ...lifecycle('thankyou', consent),
      { type: 'custom_event', page: 'thankyou', path: pagePath('thankyou'),
        event_name: 'purchase', event: 'purchase', consent: { ...consent },
        data: { event: 'purchase', ecommerce: { transaction_id: txn, value: tagScenario.aov,
          currency: 'INR', items: [{ item_id: 'KURTI-01', item_name: 'Cotton Kurti', price: tagScenario.aov, quantity: 1 }] } } },
    ]);
    setToast(`Order ${txn} placed — dataLayer purchase push sent (₹${tagScenario.aov}).`);
  }

  /* ----- backend calls ----- */
  async function runPreview() {
    const evs = events.length ? events : lifecycle('home', consent);
    setBusy('preview');
    try {
      const r = await post('/simulators/taglab/preview/', { container, events: evs });
      const tl = normalizeTimeline(r, evs);
      if (tl.length) { setTimeline(tl); setSelEvent(tl.length - 1); }
      setPreviewFiredCount(tl.reduce((a, e) => a + e.tags_fired.length, 0));
      setPreviewNotes({ critical: asArray(r?.critical_failures), warnings: asArray(r?.warnings) });
      updateKeepPreview(c => ({ ...c, previewed: true }));
      setView('preview');
      setToast('Preview complete — click any timeline event to see tags fired / not fired.');
      return r;
    } catch (e) {
      setToast(`Preview failed: ${errText(e)} Your container and timeline are unchanged — keep building, then retry.`);
      return null;
    } finally { setBusy(''); }
  }

  async function publish() {
    if (mode === 'independent' && !container.previewed) {
      setToast('Critical: publishing without Preview in Independent mode is blocked. Run Preview first.');
      return;
    }
    if (mode === 'guided' && !container.previewed && !pubAck) {
      setToast('Guided warning: you have not previewed this draft. Tick “publish anyway” or run Preview first.');
      return;
    }
    const name = pubName.trim() || `Version ${versions.length + 1}`;
    const published: Container = { ...clone(container),
      published_version: { name, description: pubDesc.trim() } };
    setBusy('publish');
    let result: any = null; let apiError = '';
    try {
      result = await post('/simulators/taglab/submit/', { container: published, events });
      const tl = normalizeTimeline(result, events);
      if (tl.length) setTimeline(tl);
      setPreviewNotes({ critical: asArray(result?.critical_failures), warnings: asArray(result?.warnings) });
    } catch (e) { apiError = errText(e); }
    setContainer(published);
    setVersions(prev => [{ id: uid('ver'), name, description: pubDesc.trim(),
      ts: new Date().toISOString(), mode, container: clone(published) }, ...prev]);
    setSubmitResult(result);
    setPublishOpen(false); setPubAck(false); setBusy('');
    setToast(apiError
      ? `Version “${name}” saved locally, but scoring failed: ${apiError}`
      : `Published “${name}” — see rubric below.`);
    setView('versions');
  }

  function startTask(t: TaskDef) {
    if (scenario) return;
    const m: Mode = t.id === 10 ? 'independent' : t.mode;
    localStorage.setItem('taglab-mode', m); setMode(m);
    const starter = taskStarter(t.id, tagScenario);
    setContainer(starter); setConsent({ ...starter.consent.defaults });
    setActiveTaskId(t.id); localStorage.setItem('taglab-active-task', String(t.id));
    setGradeResult(null); setSubmitResult(null);
    setSelTag(null); setSelTrigger(null); setSelVar(null);
    const evs = lifecycle('home', starter.consent.defaults);
    setEvents(evs); setTimeline(evs.map(localEntry)); setSelEvent(0);
    setBannerChoice(null); setStorePage('home');
    setView(t.id === 8 ? 'preview' : 'overview');
    setToast(`Task ${t.id} started: ${t.title} (+${t.xp} XP)`);
  }

  async function gradeTask() {
    if (!activeTask) return;
    setBusy('grade');
    try {
      const r = await post('/simulators/taglab/tasks/grade/',
        { task_id: activeTask.id, container, events });
      setGradeResult(r);
      const passed = Boolean(r?.passed);
      if (passed && activeTask.id === 7) {
        try { localStorage.setItem('taglab_ads_conversion_ok', '1'); } catch { /* ignore */ }
      }
      setProgress(prev => ({ ...prev, [activeTask.id]: {
        passed: Boolean(prev[activeTask.id]?.passed || passed),
        best_score: Math.max(prev[activeTask.id]?.best_score || 0, Number(r?.score) || 0),
        xp: Math.max(prev[activeTask.id]?.xp || 0, Number(r?.xp_earned ?? r?.xp) || (passed ? activeTask.xp : 0)),
      } }));
      setToast(passed
        ? `🎉 Task ${activeTask.id} passed — +${Number(r?.xp_earned ?? r?.xp) || activeTask.xp} XP!${activeTask.id === 7 ? ' AdLab tracking flag set.' : ''}`
        : `Task ${activeTask.id} not passed yet — check target vs achieved below.`);
    } catch (e) {
      setToast(`Grading failed: ${errText(e)} Your work is saved as a draft — retry when the backend is up.`);
    } finally { setBusy(''); }
  }

  const taskLocked = (t: TaskDef) => {
    if (t.status === 'locked') return true;
    if (t.status === 'available' || t.status === 'passed' || t.status === 'in_progress') return false;
    return t.id > 1 && !progress[t.id - 1]?.passed && !tasks.find(x => x.id === t.id - 1)?.passed;
  };
  const xpEarned = tasks.reduce((a, t) => a + (progress[t.id]?.passed ? (progress[t.id].xp || t.xp) : 0), 0);
  const totalXp = tasks.reduce((a, t) => a + t.xp, 0);

  const snippet = `<!-- TagLab (SIMULATED) container snippet: ${container.container_id} -->
<script>
  window.dataLayer = window.dataLayer || [];
  /* simulated loader — no real tracking code */
</script>
<noscript><!-- simulated fallback pixel --></noscript>`;

  const navItems: { key: View; label: string }[] = [
    { key: 'overview', label: 'Overview / Containers' }, { key: 'tags', label: `Tags (${container.tags.length})` },
    { key: 'triggers', label: `Triggers (${container.triggers.length})` },
    { key: 'variables', label: `Variables (${container.variables.length})` },
    { key: 'preview', label: 'Preview (store)' }, { key: 'versions', label: `Versions (${versions.length})` },
    ...(scenario ? [] : [{ key: 'tasks' as View,
      label: `Tasks (${tasks.filter(t => progress[t.id]?.passed).length}/${tasks.length})` }]),
  ];

  /* ---------- sub-views ---------- */
  function renderOverview() {
    return (<>
      <div className="al-pagehead"><div>
        <h2>Containers</h2>
        <p>Account: <strong>{scenario ? scenario.business.name : 'Practice Brand'}</strong> · {scenario
          ? `${scenario.business.city} · ${scenario.business.category}` : tagScenario.brand}</p>
      </div>
      <div className="al-head-actions">
        <button className="al-btn" onClick={resetDraft}>{mode === 'guided' ? 'Reset to empty container' : 'Clear container'}</button>
      </div></div>

      {!actual && <div className="al-banner info">
        <strong>Tag = DO. Trigger = WHEN. Variable = WHAT.</strong> dataLayer = the website tells
        TagLab something happened. <strong>Preview = prove it before publish.</strong>
        {mode === 'guided' && <> Guided, empty container: first create an Initialization
        trigger, then the GA4 Google tag on it — build every piece yourself, hints on.</>}
      </div>}
      {!tagScenarioLive && <div className="al-banner warn">Scenario service not reachable — using built-in
        simulated IDs ({FALLBACK_SCENARIO.container_id}, {FALLBACK_SCENARIO.ga4_id}). Everything still works locally.</div>}

      <div className="al-kpis">
        {!actual && <div className="al-kpi"><span>Tracking health</span><strong>{hasWork ? `${health}/100` : '—'}</strong>
          <small>{hasWork ? (health >= 80 ? 'Healthy' : health >= 50 ? 'Needs work' : 'Broken / empty') : 'build a tag first'}</small></div>}
        <div className="al-kpi"><span>Tags</span><strong>{container.tags.length}</strong>
          <small>{container.tags.filter(t => t.paused).length} paused</small></div>
        <div className="al-kpi"><span>Triggers</span><strong>{container.triggers.length}</strong></div>
        <div className="al-kpi"><span>Variables</span><strong>{container.variables.length} + {container.builtin_variables.length} built-in</strong></div>
        <div className="al-kpi"><span>Previewed</span><strong>{container.previewed ? 'Yes ✓' : 'Not yet'}</strong>
          <small>{container.published_version ? `Published: ${container.published_version.name}` : 'Nothing published'}</small></div>
      </div>

      <div className="tl-containers">
        <div className="al-card tl-container-card">
          <div className="tl-cardhead"><strong>{container.name}</strong>
            <span className="al-pill blue">Web</span></div>
          <p className="al-muted">Container ID <code>{container.container_id}</code> · GA4 <code>{tagScenario.ga4_id}</code> ·
            Ads <code>{tagScenario.ads_id}</code> · label <code>{tagScenario.conversion_label}</code> · AOV ₹{tagScenario.aov}</p>
          <p>{installed
            ? <span className="al-pill green">Snippet installed ✓ (simulated check)</span>
            : <span className="al-pill amber">Snippet not verified yet</span>}</p>
          <div className="al-rowactions">
            <button className="al-btn small" onClick={() => setShowSnippet(v => !v)}>
              {showSnippet ? 'Hide install snippet' : 'View install snippet'}</button>
            <button className="al-btn small" onClick={() => {
              setInstalled(true); if (!scenario) localStorage.setItem('taglab-installed', '1');
              setToast(`Simulated install check: container ${container.container_id} found on the practice store ✓`);
            }}>Run installed check</button>
            <button className="al-btn small" onClick={() => setView('preview')}>Open Preview store</button>
          </div>
          {showSnippet && <pre className="tl-snippet">{snippet}</pre>}
        </div>
        <div className="al-card tl-container-card tl-greyed" aria-disabled="true">
          <div className="tl-cardhead"><strong>Practice Brand — Server</strong>
            <span className="al-pill grey">Server · P1</span></div>
          <p className="al-muted">Server-side tagging container (own cloud endpoint, clients → server tags).
            Concept only in this phase — coming in P1.</p>
          <button className="al-btn small" disabled>Open (P1)</button>
        </div>
      </div>

      {!actual && <div className="al-card">
        <h3>Tracking health checks</h3>
        <ul className="al-checklist">
          {healthChecks(container).map(ch => (
            <li key={ch.label} className={ch.ok ? 'met' : 'unmet'}>
              <span>{ch.ok ? '✓' : '○'}</span>
              <div><strong>{ch.label}</strong><small>{hasWork ? `${ch.points} pts` : 'not checked yet'}</small></div>
            </li>))}
        </ul>
      </div>}

      <div className="al-card">
        <h3>Consent settings</h3>
        <p className="al-muted">Defaults are set before any tag fires (Consent Initialization).
          The banner in Preview updates them. Simulated mechanics only — not legal guidance.</p>
        <div className="tl-grid2">
          {(['ad_storage', 'analytics_storage'] as const).map(k => (
            <label key={k}>Default {k}
              <select value={container.consent.defaults[k]} onChange={e => update(c => {
                c.consent.defaults[k] = e.target.value; return c; })}>
                <option value="denied">denied</option><option value="granted">granted</option>
              </select></label>))}
          <label>Consent mode
            <select value={container.consent.mode} onChange={e => update(c => { c.consent.mode = e.target.value; return c; })}>
              <option value="basic">Basic — tags wait for consent</option>
              <option value="advanced">Advanced — cookieless pings before consent</option>
            </select></label>
          <label>Container name
            <input value={container.name} onChange={e => update(c => { c.name = e.target.value; return c; })} /></label>
        </div>
      </div>

      <div className="al-card">
        <h3>Workspace changes</h3>
        {container.tags.length + container.triggers.length + container.variables.length === 0
          ? <p className="al-empty">Empty workspace. 'Create your first trigger, then a tag.'</p>
          : <ul className="tl-changes">
              {container.tags.map(t => <li key={t.id}>Tag — <strong>{t.name}</strong> ({tagTypeLabel(t.type)}){t.paused ? ' · paused' : ''}</li>)}
              {container.triggers.map(t => <li key={t.id}>Trigger — <strong>{t.name}</strong> ({triggerLabel(t.type)})</li>)}
              {container.variables.map(v => <li key={v.id}>Variable — <strong>{v.name}</strong> ({v.type})</li>)}
            </ul>}
      </div>
    </>);
  }

  function renderTags() {
    const tag = container.tags.find(t => t.id === selTag) || null;
    const setTag = (fn: (t: Tag) => void) => update(c => {
      const t = c.tags.find(x => x.id === selTag); if (t) fn(t); return c; });
    const setField = (k: keyof TagFields, v: string) => setTag(t => { (t.fields as any)[k] = v; });
    const rows = container.tags.filter(t =>
      !tagSearch || `${t.name} ${tagTypeLabel(t.type)}`.toLowerCase().includes(tagSearch.toLowerCase()));
    return (<>
      <div className="al-pagehead"><div><h2>Tags</h2><p>The DO — what runs when a trigger fires.</p></div>
        <button className="al-btn primary" onClick={() => {
          const t = makeTag({ name: `GA4 - New tag ${container.tags.length + 1}` });
          update(c => { c.tags.push(t); return c; }); setSelTag(t.id);
        }}>+ New tag</button></div>
      <input className="al-search" placeholder="Search tags…" value={tagSearch}
        onChange={e => setTagSearch(e.target.value)} />
      <div className="al-card"><div className="al-tablewrap"><table className="al-table">
        <thead><tr><th>Name</th><th>Type</th><th>Firing triggers</th><th>Status</th><th /></tr></thead>
        <tbody>
          {rows.map(t => (
            <tr key={t.id} className={t.id === selTag ? 'picked' : ''}>
              <td><button className="al-linkbtn" onClick={() => setSelTag(t.id)}>{t.name}</button></td>
              <td>{tagTypeLabel(t.type)}</td>
              <td className="al-wrapcell">{t.firing_triggers.length
                ? t.firing_triggers.map(id => container.triggers.find(x => x.id === id)?.name || id).join(', ')
                : <span className="al-warn-text">none — never fires</span>}</td>
              <td>{t.paused ? <span className="al-pill amber">Paused</span> : <span className="al-pill green">Active</span>}</td>
              <td><div className="al-rowactions">
                <button className="al-btn small" onClick={() => update(c => {
                  const x = c.tags.find(y => y.id === t.id); if (x) x.paused = !x.paused; return c; })}>
                  {t.paused ? 'Resume' : 'Pause'}</button>
                <button className="al-btn small danger" onClick={() => {
                  update(c => { c.tags = c.tags.filter(y => y.id !== t.id); return c; });
                  if (selTag === t.id) setSelTag(null);
                }}>Delete</button>
              </div></td>
            </tr>))}
          {rows.length === 0 && <tr><td colSpan={5} className="al-empty">No tags yet. Create one with “+ New tag”.</td></tr>}
        </tbody></table></div></div>

      {tag && (
        <div className="al-card" key={tag.id}>
          <div className="al-panelhead"><h3>Edit tag</h3>
            <label className="al-check"><input type="checkbox" checked={tag.paused}
              onChange={e => setTag(t => { t.paused = e.target.checked; })} /> Paused</label></div>
          <div className="tl-grid2">
            <label>Tag name<input value={tag.name} onChange={e => setTag(t => { t.name = e.target.value; })} />
              <small className="al-muted">Convention: GA4 - Purchase · Ads - Purchase · Click - WhatsApp</small></label>
            <label>Tag type
              <select value={tag.type} onChange={e => setTag(t => { t.type = e.target.value as TagType; })}>
                {TAG_TYPES.map(x => <option key={x.key} value={x.key}>{x.label}</option>)}
              </select>
              <small className="al-muted">{TAG_TYPES.find(x => x.key === tag.type)?.desc}</small></label>
          </div>

          {(tag.type === 'google_tag' || tag.type === 'ga4_event') && (
            <FieldWithPicker label={tag.type === 'google_tag' ? 'Destination ID (GA4 G-… or Ads AW-…)' : 'Measurement ID'}
              value={tag.fields.destination_id} options={varOptions} placeholder={tagScenario.ga4_id}
              onChange={v => setField('destination_id', v)} />)}
          {tag.type === 'ga4_event' && (
            <FieldWithPicker label="Event name (case-sensitive)" value={tag.fields.event_name}
              options={varOptions} placeholder="purchase" onChange={v => setField('event_name', v)} />)}
          {(tag.type === 'ads_conversion' || tag.type === 'remarketing') && (<>
            <div className="tl-grid2">
              <FieldWithPicker label="Conversion ID (numeric)" value={tag.fields.conversion_id}
                options={varOptions} placeholder={tagScenario.ads_id.replace('AW-', '')}
                onChange={v => setField('conversion_id', v)} />
              <FieldWithPicker label="Conversion label" value={tag.fields.conversion_label}
                options={varOptions} placeholder={tagScenario.conversion_label}
                onChange={v => setField('conversion_label', v)} />
              <FieldWithPicker label="Conversion value" value={tag.fields.value} options={varOptions}
                placeholder="{{DLV - ecommerce.value}}" onChange={v => setField('value', v)} />
              <FieldWithPicker label="Currency" value={tag.fields.currency} options={varOptions}
                placeholder="INR" onChange={v => setField('currency', v)} />
            </div>
            {tag.type === 'ads_conversion' && (
              <FieldWithPicker label="Transaction ID (deduplicates conversions)" value={tag.fields.transaction_id}
                options={varOptions} placeholder="{{DLV - ecommerce.transaction_id}}"
                onChange={v => setField('transaction_id', v)} />)}
          </>)}
          {tag.type === 'conversion_linker' && (
            <p className="al-note">No fields needed. Fire it on <strong>All Pages</strong> so ad-click
              info is stored before any conversion happens. Without it, Ads conversions undercount.</p>)}
          {tag.type === 'custom_html' && (
            <label>Custom HTML / JS — <span className="al-warn-text">stored as text, NEVER executed in TagLab</span>
              <textarea rows={6} className="tl-code" value={tag.fields.html}
                placeholder="<!-- paste simulated code; it will not run -->"
                onChange={e => setField('html', e.target.value)} />
              <small className="al-muted">Prefer a template tag. Never send PII (email/phone) from Custom HTML.</small>
            </label>)}

          {(tag.type === 'ga4_event' || tag.type === 'ads_conversion' || tag.type === 'remarketing') && (
            <ParamEditor key={`${tag.id}-params`} params={tag.fields.parameters} options={varOptions}
              onChange={p => setTag(t => { t.fields.parameters = p; })} />)}

          <label>Additional consent required
            <select value={tag.consent_required} onChange={e => setTag(t => { t.consent_required = e.target.value; })}>
              <option value="">None (built-in checks only)</option>
              <option value="ad_storage">ad_storage granted</option>
              <option value="analytics_storage">analytics_storage granted</option>
            </select></label>

          <fieldset><legend>Triggering — firing triggers</legend>
            {container.triggers.length === 0 && <p className="al-empty">No triggers yet — create one in Triggers first.</p>}
            {container.triggers.map(tr => (
              <label key={tr.id} className="al-check">
                <input type="checkbox" checked={tag.firing_triggers.includes(tr.id)}
                  onChange={e => setTag(t => { t.firing_triggers = e.target.checked
                    ? [...t.firing_triggers, tr.id] : t.firing_triggers.filter(x => x !== tr.id); })} />
                {tr.name} <small>({triggerLabel(tr.type)})</small></label>))}
          </fieldset>
          <fieldset><legend>Exception triggers (blocking — exception beats firing)</legend>
            {container.triggers.map(tr => (
              <label key={tr.id} className="al-check">
                <input type="checkbox" checked={tag.exception_triggers.includes(tr.id)}
                  onChange={e => setTag(t => { t.exception_triggers = e.target.checked
                    ? [...t.exception_triggers, tr.id] : t.exception_triggers.filter(x => x !== tr.id); })} />
                {tr.name} <small>({triggerLabel(tr.type)})</small></label>))}
          </fieldset>
        </div>)}
    </>);
  }

  function renderTriggers() {
    const trg = container.triggers.find(t => t.id === selTrigger) || null;
    const setTrg = (fn: (t: Trigger) => void) => update(c => {
      const t = c.triggers.find(x => x.id === selTrigger); if (t) fn(t); return c; });
    return (<>
      <div className="al-pagehead"><div><h2>Triggers</h2><p>The WHEN — a tag never fires alone.</p></div>
        <button className="al-btn primary" onClick={() => {
          const t = makeTrigger({ name: `New trigger ${container.triggers.length + 1}` });
          update(c => { c.triggers.push(t); return c; }); setSelTrigger(t.id);
        }}>+ New trigger</button></div>
      <div className="al-card"><div className="al-tablewrap"><table className="al-table">
        <thead><tr><th>Name</th><th>Type</th><th>Detail</th><th>Used by</th><th /></tr></thead>
        <tbody>
          {container.triggers.map(t => (
            <tr key={t.id} className={t.id === selTrigger ? 'picked' : ''}>
              <td><button className="al-linkbtn" onClick={() => setSelTrigger(t.id)}>{t.name}</button></td>
              <td>{triggerLabel(t.type)}</td>
              <td className="al-wrapcell">{t.type === 'custom_event' ? `event = ${t.event_name || '—'}`
                : t.type === 'scroll_depth' ? `${t.thresholds.join(', ') || '—'}%`
                : t.conditions.length ? t.conditions.map(x => `${x.variable} ${x.operator} ${x.value}`).join(' AND ')
                : 'all matching events'}</td>
              <td>{container.tags.filter(tag => tag.firing_triggers.includes(t.id)).length} tag(s)</td>
              <td><button className="al-btn small danger" onClick={() => {
                update(c => { c.triggers = c.triggers.filter(y => y.id !== t.id);
                  c.tags.forEach(tag => { tag.firing_triggers = tag.firing_triggers.filter(x => x !== t.id);
                    tag.exception_triggers = tag.exception_triggers.filter(x => x !== t.id); }); return c; });
                if (selTrigger === t.id) setSelTrigger(null);
              }}>Delete</button></td>
            </tr>))}
          {container.triggers.length === 0 && <tr><td colSpan={5} className="al-empty">No triggers yet.</td></tr>}
        </tbody></table></div></div>

      {trg && (
        <div className="al-card" key={trg.id}>
          <h3>Edit trigger</h3>
          <div className="tl-grid2">
            <label>Trigger name<input value={trg.name} onChange={e => setTrg(t => { t.name = e.target.value; })} />
              <small className="al-muted">Convention: CE - purchase · Click - WhatsApp</small></label>
            <label>Trigger type
              <select value={trg.type} onChange={e => setTrg(t => { t.type = e.target.value as TriggerType; })}>
                {TRIGGER_GROUPS.map(g => (
                  <optgroup key={g.group} label={g.group}>
                    {g.items.map(i => <option key={i.key} value={i.key}>{i.label}</option>)}
                  </optgroup>))}
              </select></label>
          </div>
          {trg.type === 'custom_event' && (
            <label>Event name (exact, case-sensitive — purchase ≠ Purchase)
              <input value={trg.event_name} placeholder="purchase"
                onChange={e => setTrg(t => { t.event_name = e.target.value; })} /></label>)}
          {trg.type === 'form_submit' && (
            <p className="al-banner warn">Native form submits only. AJAX forms (like the practice
              enquiry form) never fire this — use a Custom Event trigger for generate_lead instead.</p>)}
          {trg.type === 'scroll_depth' && (
            <fieldset><legend>Vertical thresholds (%)</legend>
              <div className="al-chips">{[25, 50, 75, 100].map(n => (
                <button key={n} type="button"
                  className={`al-chip ${trg.thresholds.includes(n) ? 'on' : ''}`}
                  onClick={() => setTrg(t => { t.thresholds = t.thresholds.includes(n)
                    ? t.thresholds.filter(x => x !== n) : [...t.thresholds, n].sort((a, b) => a - b); })}>
                  {n}%</button>))}</div>
            </fieldset>)}
          {trg.type === 'timer' && (
            <label>Interval (seconds, stored as first threshold)
              <input type="number" min={1} value={trg.thresholds[0] ?? 30}
                onChange={e => setTrg(t => { t.thresholds = [Number(e.target.value) || 30]; })} /></label>)}
          <fieldset><legend>Filter conditions (all must match)</legend>
            {trg.conditions.map((cond, i) => (
              <div key={i} className="tl-condrow">
                <select aria-label="Condition variable" value={cond.variable}
                  onChange={e => setTrg(t => { t.conditions[i].variable = e.target.value; })}>
                  <option value="">Choose variable…</option>
                  {[...new Set([...container.variables.map(v => v.name), ...ALL_BUILTINS])].map(v =>
                    <option key={v} value={v}>{v}</option>)}
                </select>
                <select aria-label="Operator" value={cond.operator}
                  onChange={e => setTrg(t => { t.conditions[i].operator = e.target.value; })}>
                  {OPERATORS.map(o => <option key={o} value={o}>{o.replace(/_/g, ' ')}</option>)}
                </select>
                <input aria-label="Condition value" value={cond.value} placeholder="wa.me"
                  onChange={e => setTrg(t => { t.conditions[i].value = e.target.value; })} />
                <button type="button" className="al-btn small danger"
                  onClick={() => setTrg(t => { t.conditions.splice(i, 1); })}>✕</button>
              </div>))}
            <button type="button" className="al-btn small" onClick={() => setTrg(t => {
              t.conditions.push({ variable: 'Click URL', operator: 'contains', value: '' }); })}>
              + Add condition</button>
            {(trg.type === 'click_all' || trg.type === 'click_links') && trg.conditions.length === 0 && (
              <p className="al-warn-text">Unfiltered click trigger fires on every click — add a tight filter.</p>)}
          </fieldset>
        </div>)}
    </>);
  }

  function renderVariables() {
    const v = container.variables.find(x => x.id === selVar) || null;
    const setVar = (fn: (x: Variable) => void) => update(c => {
      const x = c.variables.find(y => y.id === selVar); if (x) fn(x); return c; });
    return (<>
      <div className="al-pagehead"><div><h2>Variables</h2>
        <p>The WHAT — referenced as {'{{Variable Name}}'}, evaluated at event time.</p></div>
        <button className="al-btn primary" onClick={() => {
          const x = makeVariable({ name: `DLV - new.variable` });
          update(c => { c.variables.push(x); return c; }); setSelVar(x.id);
        }}>+ New variable</button></div>

      <div className="al-card"><h3>Built-in variables</h3>
        <p className="al-muted">Enable the ones your triggers/tags need (click & form built-ins are off by default).</p>
        {BUILTIN_GROUPS.map(g => (
          <fieldset key={g.group}><legend>{g.group}</legend>
            <div className="tl-builtins">{g.vars.map(name => (
              <label key={name} className="al-check">
                <input type="checkbox" checked={container.builtin_variables.includes(name)}
                  onChange={e => update(c => { c.builtin_variables = e.target.checked
                    ? [...c.builtin_variables, name] : c.builtin_variables.filter(x => x !== name); return c; })} />
                {name}</label>))}</div>
          </fieldset>))}
      </div>

      <div className="al-card"><h3>User-defined variables</h3>
        <div className="al-tablewrap"><table className="al-table">
          <thead><tr><th>Name</th><th>Type</th><th>Detail</th><th /></tr></thead>
          <tbody>
            {container.variables.map(x => (
              <tr key={x.id} className={x.id === selVar ? 'picked' : ''}>
                <td><button className="al-linkbtn" onClick={() => setSelVar(x.id)}>{x.name}</button></td>
                <td>{x.type.replace(/_/g, ' ')}</td>
                <td className="al-wrapcell">{x.type === 'data_layer' ? x.key : x.type === 'constant' ? x.value
                  : x.type === 'lookup' ? `${x.rows.length} row(s) from {{${x.input_variable}}}` : `${x.key} ${x.value}`}</td>
                <td><button className="al-btn small danger" onClick={() => {
                  update(c => { c.variables = c.variables.filter(y => y.id !== x.id); return c; });
                  if (selVar === x.id) setSelVar(null);
                }}>Delete</button></td>
              </tr>))}
            {container.variables.length === 0 && <tr><td colSpan={4} className="al-empty">No user-defined variables yet.</td></tr>}
          </tbody></table></div></div>

      {v && (
        <div className="al-card" key={v.id}><h3>Edit variable</h3>
          <div className="tl-grid2">
            <label>Variable name<input value={v.name} onChange={e => setVar(x => { x.name = e.target.value; })} />
              <small className="al-muted">Convention: DLV - ecommerce.value · CONST - GA4 ID</small></label>
            <label>Variable type
              <select value={v.type} onChange={e => setVar(x => { x.type = e.target.value as VarType; })}>
                <option value="data_layer">Data Layer Variable</option>
                <option value="constant">Constant</option>
                <option value="lookup">Lookup Table</option>
                <option value="url">URL</option>
              </select></label>
          </div>
          {v.type === 'data_layer' && (<div className="tl-grid2">
            <label>Data Layer key (dot notation)<input value={v.key} placeholder="ecommerce.value"
              onChange={e => setVar(x => { x.key = e.target.value; })} /></label>
            <label>Default value (if undefined)<input value={v.default}
              onChange={e => setVar(x => { x.default = e.target.value; })} /></label>
          </div>)}
          {v.type === 'constant' && (
            <label>Constant value<input value={v.value} placeholder={tagScenario.ga4_id}
              onChange={e => setVar(x => { x.value = e.target.value; })} /></label>)}
          {v.type === 'url' && (<div className="tl-grid2">
            <label>URL component
              <select value={v.key || 'query'} onChange={e => setVar(x => { x.key = e.target.value; })}>
                <option value="query">Query parameter</option><option value="hostname">Hostname</option>
                <option value="path">Path</option><option value="fragment">Fragment</option>
              </select></label>
            <label>Query parameter name<input value={v.value} placeholder="utm_campaign"
              onChange={e => setVar(x => { x.value = e.target.value; })} /></label>
          </div>)}
          {v.type === 'lookup' && (<>
            <label>Input variable
              <select value={v.input_variable} onChange={e => setVar(x => { x.input_variable = e.target.value; })}>
                <option value="">Choose…</option>
                {varOptions.filter(o => o !== v.name).map(o => <option key={o} value={o}>{`{{${o}}}`}</option>)}
              </select></label>
            <fieldset><legend>Lookup rows (input → output)</legend>
              {v.rows.map((r, i) => (
                <div key={i} className="tl-condrow">
                  <input aria-label="Lookup input" value={r.input} placeholder="input"
                    onChange={e => setVar(x => { x.rows[i].input = e.target.value; })} />
                  <input aria-label="Lookup output" value={r.output} placeholder="output"
                    onChange={e => setVar(x => { x.rows[i].output = e.target.value; })} />
                  <button type="button" className="al-btn small danger"
                    onClick={() => setVar(x => { x.rows.splice(i, 1); })}>✕</button>
                </div>))}
              <button type="button" className="al-btn small"
                onClick={() => setVar(x => { x.rows.push({ input: '', output: '' }); })}>+ Add row</button>
              <label>Default output<input value={v.default}
                onChange={e => setVar(x => { x.default = e.target.value; })} /></label>
            </fieldset>
          </>)}
          <p className="al-muted">Use it anywhere as <code>{`{{${v.name}}}`}</code> — the variable picker in tag fields inserts it for you.</p>
        </div>)}
    </>);
  }

  function renderStore() {
    return (
      <div className="tl-store">
        <div className="tl-storebar">
          <strong>🛍️ Practice Brand store</strong><span className="al-sim-pill">SIMULATED site</span>
          <code>{pagePath(storePage)}</code>
        </div>
        <nav className="tl-storenav">
          {STORE_PAGES.map(p => (
            <button key={p.id} className={storePage === p.id ? 'on' : ''}
              onClick={() => gotoPage(p.id)}>{p.label}</button>))}
        </nav>
        <div className="tl-storebody">
          {storePage === 'home' && (<>
            <h3>Festive Kurtis, honest prices</h3>
            <p>Cotton, office-wear and festive kurtis from ₹799. COD available, easy 7-day returns.</p>
            <div className="tl-storeactions">
              <button className="tl-cta" onClick={() => {
                clickEvent('Shop Kurtis', '/product/cotton-kurti', 'cta-btn shop-kurtis', 'shop-kurtis-cta');
                gotoPage('product');
              }}>Shop Kurtis</button>
              <button className="tl-whatsapp" onClick={() =>
                clickEvent('Chat on WhatsApp', 'https://wa.me/919999999999', 'whatsapp-btn', 'whatsapp-cta')}>
                Chat on WhatsApp</button>
            </div>
            <div className="tl-video">
              <span>▶ Kurti styling video (simulated player)</span>
              <button className="al-btn small" onClick={() =>
                customEvent('video_start', { video_title: 'Kurti styling', video_provider: 'simulated' })}>
                Play video</button>
            </div>
            <p className="al-muted">Every action here streams an event into the Preview timeline →</p>
          </>)}
          {storePage === 'product' && (<>
            <h3>Cotton Kurti — ₹{tagScenario.aov}</h3>
            <p>Breathable cotton, sizes S–3XL. Free shipping in India.</p>
            <label>Size<select defaultValue="M"><option>S</option><option>M</option><option>L</option><option>XL</option></select></label>
            <div className="tl-storeactions">
              <button className="tl-cta" onClick={() => customEvent('add_to_cart', {
                ecommerce: { value: tagScenario.aov, currency: 'INR',
                  items: [{ item_id: 'KURTI-01', item_name: 'Cotton Kurti', price: tagScenario.aov, quantity: 1 }] } })}>
                Add to Cart</button>
              <button className="al-btn" onClick={() => {
                clickEvent('Chat on WhatsApp', 'https://wa.me/919999999999', 'whatsapp-btn', 'whatsapp-cta');
              }}>Ask on WhatsApp</button>
              <button className="al-btn" onClick={() => gotoPage('checkout')}>Go to Checkout</button>
            </div>
          </>)}
          {storePage === 'checkout' && (<>
            <h3>Checkout</h3>
            <p>Cotton Kurti × 1 — <strong>₹{tagScenario.aov}</strong> (COD available)</p>
            <label>Name<input placeholder="Your name" /></label>
            <label>Phone<input placeholder="10-digit mobile" /></label>
            <label>Email<input placeholder="you@example.com" /></label>
            <p className="al-muted">Checkout details stay on this simulated page — never put PII in the dataLayer.</p>
            <button className="tl-cta" onClick={placeOrder}>Place Order</button>
          </>)}
          {storePage === 'thankyou' && (<>
            <h3>🎉 Thank you — order confirmed!</h3>
            <p>The website just pushed <code>{`{event: 'purchase', ecommerce: {transaction_id, value: ${tagScenario.aov}, currency: 'INR', items}}`}</code> to the dataLayer. Check the timeline: did your purchase tags fire exactly once?</p>
            <button className="al-btn" onClick={() => gotoPage('home')}>Continue shopping</button>
          </>)}
          {storePage === 'lead' && (<>
            <h3>Enquire about bulk / festive orders</h3>
            <label>Name<input placeholder="Your name" /></label>
            <label>Phone<input placeholder="10-digit mobile" /></label>
            <div className="tl-storeactions">
              <button className="tl-cta" onClick={() => customEvent('generate_lead',
                { form_id: 'lead-ajax', method: 'ajax' }, { form: { id: 'lead-ajax' } })}>
                Submit enquiry (AJAX form)</button>
              <button className="al-btn" onClick={() => appendEvents([{
                type: 'form_submit', page: storePage, path: pagePath(storePage),
                event_name: 'gtm.formSubmit', form: { id: 'lead-native' },
                consent: { ...consent }, data: { event: 'gtm.formSubmit', form_id: 'lead-native' } }])}>
                Submit native form variant</button>
            </div>
            <p className="al-muted">Lesson: the AJAX form pushes <code>generate_lead</code> to the dataLayer —
              a native Form Submission trigger never sees it. The native variant fires <code>gtm.formSubmit</code>.</p>
          </>)}
          {storePage === 'blog' && (<>
            <h3>How to care for cotton kurtis</h3>
            <p>Wash cold, dry in shade, iron inside-out… (long simulated article)</p>
            <p className="al-muted">Scroll the article:</p>
            <div className="al-chips">{[25, 50, 75, 100].map(n => (
              <button key={n} className="al-chip" onClick={() => appendEvents([{
                type: 'scroll_depth', page: storePage, path: pagePath(storePage),
                event_name: 'gtm.scrollDepth', scroll_threshold: n,
                consent: { ...consent }, data: { event: 'gtm.scrollDepth', percent: n } }])}>
                Scroll {n}%</button>))}</div>
            <div className="tl-video"><span>▶ Fabric care video (simulated)</span>
              <button className="al-btn small" onClick={() =>
                customEvent('video_start', { video_title: 'Fabric care', video_provider: 'simulated' })}>
                Play video</button></div>
          </>)}
        </div>
        <div className="tl-consent">
          {bannerChoice
            ? <><span>Consent: ad_storage=<strong>{consent.ad_storage}</strong> ·
                analytics_storage=<strong>{consent.analytics_storage}</strong></span>
                <button className="al-btn small" onClick={() => setBannerChoice(null)}>Show banner again</button></>
            : <><span>🍪 We use cookies for analytics and ads (simulated banner).</span>
                <button className="al-btn small primary" onClick={() => chooseConsent('accept')}>Accept</button>
                <button className="al-btn small" onClick={() => chooseConsent('reject')}>Reject</button></>}
        </div>
      </div>
    );
  }

  function renderPreview() {
    const entry = timeline[Math.min(selEvent, Math.max(0, timeline.length - 1))];
    return (<>
      <div className="al-pagehead"><div><h2>Preview</h2>
        <p>Act on the simulated store (left); events stream into the timeline (right).
          Press <strong>Preview</strong> to evaluate your container against this exact event stream.</p></div>
        <div className="al-head-actions">
          <button className="al-btn" onClick={resetSession}>Reset session</button>
          <button className="al-btn primary" disabled={busy === 'preview'} onClick={runPreview}>
            {busy === 'preview' ? 'Evaluating…' : '▶ Run Preview'}</button>
        </div></div>
      {!actual && previewNotes.critical.length > 0 && (
        <div className="al-banner error"><strong>Critical failures</strong>
          <ul>{previewNotes.critical.map((x, i) => <li key={i}>{str(x?.message || x?.detail || x)}</li>)}</ul></div>)}
      {!actual && previewNotes.warnings.length > 0 && (
        <div className="al-banner warn"><strong>Warnings</strong>
          <ul>{previewNotes.warnings.map((x, i) => <li key={i}>{str(x?.message || x?.detail || x)}</li>)}</ul></div>)}
      <div className="tl-preview">
        {renderStore()}
        <div className="tl-debug">
          <div className="tl-timeline">
            <h3>Event timeline ({timeline.length})</h3>
            <ol>
              {timeline.map((e, i) => (
                <li key={i}>
                  <button className={i === selEvent ? 'on' : ''} onClick={() => setSelEvent(i)}>
                    <span className="tl-evnum">{i + 1}</span>
                    <span className="tl-evlabel">{e.label}
                      <small>{e.raw?.path || e.type}{e.local ? ' · not evaluated yet' : ''}</small></span>
                    {!e.local && <span className="al-pill green">{e.tags_fired.length} fired</span>}
                  </button>
                </li>))}
            </ol>
            {timeline.length === 0 && <p className="al-empty">No events yet — open a store page.</p>}
          </div>
          <div className="tl-eventdetail">
            {entry ? (<>
              <h3>{entry.label}</h3>
              {entry.local
                ? <p className="al-banner info">Local event — press <strong>Run Preview</strong> to see which tags fire on it.</p>
                : (<>
                    <h4>Tags fired ({entry.tags_fired.length})</h4>
                    {entry.tags_fired.length === 0 ? <p className="al-muted">None</p>
                      : <ul className="tl-taglist">{entry.tags_fired.map((t, i) => (
                          <li key={i}><span className="al-pill green">fired</span> {tagEntryLabel(t)}
                            {tagEntryReason(t) && <small> — {tagEntryReason(t)}</small>}</li>))}</ul>}
                    <h4>Tags not fired ({entry.tags_not_fired.length})</h4>
                    {entry.tags_not_fired.length === 0 ? <p className="al-muted">None</p>
                      : <ul className="tl-taglist">{entry.tags_not_fired.map((t, i) => (
                          <li key={i}><span className="al-pill grey">not fired</span> {tagEntryLabel(t)}
                            {tagEntryReason(t) && <small> — {tagEntryReason(t)}</small>}</li>))}</ul>}
                  </>)}
              <JsonBlock title="Variables at this event" data={entry.variables} />
              <JsonBlock title="Data layer (merged model)" data={entry.data_model} />
              <JsonBlock title="Consent state" data={entry.consent_state} />
              <JsonBlock title="Event payload" data={entry.raw} />
            </>) : <p className="al-empty">Select an event.</p>}
          </div>
        </div>
      </div>
    </>);
  }

  function renderVersions() {
    const rubric = submitResult?.rubric;
    const rubricRows: { label: string; score: any; max: any; note: string }[] = Array.isArray(rubric)
      ? rubric.map((r: any) => ({ label: str(r.label || r.area || r.name), score: r.score ?? r.points,
          max: r.max ?? r.weight, note: str(r.feedback || r.note) }))
      : rubric && typeof rubric === 'object'
        ? Object.entries(rubric).map(([k, v]: [string, any]) => ({
            label: k.replace(/_/g, ' '), score: typeof v === 'object' ? v.score ?? v.points : v,
            max: typeof v === 'object' ? v.max ?? v.weight : undefined,
            note: typeof v === 'object' ? str(v.feedback || v.note) : '' }))
        : [];
    return (<>
      <div className="al-pagehead"><div><h2>Versions</h2>
        <p>Publish = freeze a named version and make it live for everyone. Preview first.</p></div>
        <button className="al-btn primary" onClick={() => { setPublishOpen(true); setPubAck(false); }}>
          Submit / Publish</button></div>
      {!actual && submitResult && (
        <div className="al-card">
          <h3>Last submission result</h3>
          <p>Mastery: <strong>{submitResult.mastery === true ? 'Mastered ✓'
            : typeof submitResult.mastery === 'number' ? `${submitResult.mastery}/100`
            : submitResult.score !== undefined ? `${submitResult.score}/100` : 'see rubric'}</strong>
            {' '}(mastery needs ≥70 and zero critical failures)</p>
          {rubricRows.length > 0 && (
            <div className="al-tablewrap"><table className="al-table">
              <thead><tr><th>Area</th><th>Score</th><th>Feedback</th></tr></thead>
              <tbody>{rubricRows.map((r, i) => (
                <tr key={i}><td>{r.label}</td><td>{str(r.score)}{r.max !== undefined ? ` / ${str(r.max)}` : ''}</td>
                  <td className="al-wrapcell">{r.note}</td></tr>))}</tbody></table></div>)}
          {asArray(submitResult.critical_failures).map((x, i) => (
            <div key={i} className="al-critical">⛔ {str(x?.message || x?.detail || x)}</div>))}
          {asArray(submitResult.feedback).length > 0 && (
            <ul className="al-feedback">{asArray(submitResult.feedback).map((f, i) =>
              <li key={i}>{str(f?.message || f)}</li>)}</ul>)}
        </div>)}
      <div className="al-card">
        {versions.length === 0
          ? <p className="al-empty">No versions yet. Run Preview, then Submit / Publish with a name like “v1 - GA4 + linker”.</p>
          : <div className="al-tablewrap"><table className="al-table">
              <thead><tr><th>Version</th><th>Published</th><th>Mode</th><th>Contents</th><th /></tr></thead>
              <tbody>{versions.map(v => (
                <tr key={v.id}>
                  <td><strong>{v.name}</strong>{v.description && <small>{v.description}</small>}
                    {container.published_version?.name === v.name && <span className="al-pill green">live</span>}</td>
                  <td>{new Date(v.ts).toLocaleString()}</td><td>{v.mode}</td>
                  <td>{v.container.tags.length} tags · {v.container.triggers.length} triggers</td>
                  <td><div className="al-rowactions">
                    <button className="al-btn small" onClick={() => {
                      const snap = normalizeContainer(clone(v.container), mode, tagScenario);
                      setContainer(snap); setConsent({ ...snap.consent.defaults });
                      setToast(`Rolled back to “${v.name}”. Preview again before re-publishing.`);
                    }}>Rollback</button>
                    <button className="al-btn small danger" onClick={() =>
                      setVersions(prev => prev.filter(x => x.id !== v.id))}>Delete</button>
                  </div></td>
                </tr>))}</tbody></table></div>}
      </div>
    </>);
  }

  function renderTasks() {
    const nextId = Number(gradeResult?.next_task_id) || null;
    const nextTask = nextId ? tasks.find(t => t.id === nextId) : null;
    return (<>
      <div className="al-pagehead"><div><h2>Student tasks</h2>
        <p>Client: the Practice Brand owner. Brief → build → preview on the store → publish → grade.</p></div>
        <span className="al-pill blue">{xpEarned} / {totalXp} XP</span></div>
      {!tasksLive && <div className="al-banner warn">Tasks service not reachable — showing the built-in
        task list. Grading needs the backend; your drafts still save locally.</div>}
      <div className="al-progresswrap"><div className="al-meter">
        <div className="good" style={{ width: `${totalXp ? (xpEarned / totalXp) * 100 : 0}%` }} /></div></div>

      {activeTask && (
        <div className="al-card al-taskpanel">
          <div className="al-taskhead"><strong>Active: Task {activeTask.id} — {activeTask.title}</strong>
            <span className="al-pill blue">+{activeTask.xp} XP</span>
            <span className="al-pill grey">{activeTask.mode}</span></div>
          <p>{activeTask.brief}</p>
          <ul className="al-checklist">
            {taskChecks(activeTask.id, container, events).map(ch => (
              <li key={ch.label} className={ch.met ? 'met' : 'unmet'}>
                <span>{ch.met ? '✓' : '○'}</span><div><strong>{ch.label}</strong>
                <small>live client check — server grading is final</small></div></li>))}
          </ul>
          <div className="al-rowactions tl-taskactions">
            <button className="al-btn" onClick={() => setView('preview')}>Open Preview store</button>
            <button className="al-btn" disabled={busy === 'preview'} onClick={runPreview}>Run Preview</button>
            <button className="al-btn primary" disabled={busy === 'grade'} onClick={gradeTask}>
              {busy === 'grade' ? 'Grading…' : 'Grade task'}</button>
            {nextTask && gradeResult?.passed && (
              <button className="al-btn primary" onClick={() => startTask(nextTask)}>
                Start Task {nextTask.id}: {nextTask.title} →</button>)}
          </div>
          {gradeResult && (
            <div className="tl-graderesult">
              <p><strong>{gradeResult.passed ? '🎉 Passed' : 'Not yet'}</strong> — score{' '}
                <strong>{str(gradeResult.score, '—')}/100</strong>
                {gradeResult.xp_earned !== undefined && <> · +{str(gradeResult.xp_earned)} XP</>}</p>
              {asArray(gradeResult.criteria).length > 0 && (
                <div className="al-tablewrap"><table className="al-table al-taskreport">
                  <thead><tr><th>Criterion</th><th>Target</th><th>Achieved</th><th>Met</th></tr></thead>
                  <tbody>{asArray(gradeResult.criteria).map((cr: any, i: number) => (
                    <tr key={i}><td className="al-wrapcell">{str(cr.label || cr.name)}
                      {(cr.feedback || cr.hint) && <small>{str(cr.feedback || cr.hint)}</small>}</td>
                      <td>{str(cr.target)}</td><td>{str(cr.achieved)}</td>
                      <td>{cr.met ? <span className="al-pill green">✓</span> : <span className="al-pill red">✕</span>}</td></tr>))}
                  </tbody></table></div>)}
              {asArray(gradeResult.critical_failures).map((x, i) => (
                <div key={i} className="al-critical">⛔ {str(x?.message || x?.detail || x)}</div>))}
            </div>)}
        </div>)}

      <div className="al-tasklist">
        {tasks.map(t => {
          const passed = Boolean(progress[t.id]?.passed || t.passed);
          const locked = !passed && taskLocked(t);
          return (
            <div key={t.id} className={`al-card al-taskcard ${locked ? 'locked' : ''} ${passed ? 'passed' : ''}`}>
              <div className="al-tasknum">{passed ? '✓' : t.id}</div>
              <div className="al-taskbody">
                <div className="al-taskhead"><strong>{t.title}</strong>
                  <span className="al-pill blue">+{t.xp} XP</span>
                  <span className="al-pill grey">{t.mode}</span>
                  {passed && <span className="al-pill green">Passed{progress[t.id]?.best_score ? ` · ${progress[t.id].best_score}/100` : ''}</span>}
                  {locked && <span className="al-pill grey">🔒 Locked</span>}
                  {activeTaskId === t.id && !passed && <span className="al-pill amber">In progress</span>}
                </div>
                <p>{t.brief}</p>
                <button className="al-btn small" disabled={locked} onClick={() => startTask(t)}>
                  {passed ? 'Redo task' : activeTaskId === t.id ? 'Restart task (reset starter)' : 'Start task'}</button>
              </div>
            </div>);
        })}
      </div>
    </>);
  }

  return (
    <div className="adlab taglab">
      <header className="al-topbar">
        <div className="al-brand">
          <span className="al-logo tl-logo" aria-hidden="true">T</span>
          <div>
            <strong>TagLab Simulator</strong>
            <small>{scenario
              ? `${scenario.business.name} · ${scenario.business.city} · ${scenario.business.category}`
              : tagScenario.brand} · {container.container_id}</small>
          </div>
          <span className="al-sim-pill">SIMULATED educational data</span>
        </div>
        <div className="al-topbar-right">
          {!actual && <span className={`al-pill ${health >= 80 ? 'green' : health >= 50 ? 'amber' : 'red'}`}
            title="Tracking health score">Health {health}/100</span>}
          {!scenario && <div className="al-segment" role="tablist" aria-label="Mode">
            <button className={mode === 'guided' ? 'on' : ''} onClick={() => switchMode('guided')}>Guided</button>
            <button className={mode === 'independent' ? 'on' : ''} onClick={() => switchMode('independent')}>Independent</button>
          </div>}
          <button className="al-btn" disabled={busy === 'preview'} onClick={runPreview}>
            {busy === 'preview' ? 'Evaluating…' : '▶ Preview'}</button>
          <button className="al-btn primary" onClick={() => { setPublishOpen(true); setPubAck(false); }}>
            Submit / Publish</button>
        </div>
      </header>

      <div className="al-shell">
        <aside className="al-rail al-rightpanel">
          <nav className="al-navmenu" aria-label="Section">
            <span className="al-navlabel">Section</span>
            {navItems.map(n => (
              <button key={n.key} type="button" className={view === n.key ? 'on' : ''}
                aria-current={view === n.key ? 'page' : undefined}
                onClick={() => setView(n.key)}>{n.label}</button>))}
          </nav>
          <div className="al-brief">
            <h4>Workspace</h4>
            <p><strong>{container.name}</strong><span>{container.container_id} · {mode}</span></p>
            <p>{container.previewed ? '✓ Previewed current draft' : '○ Not previewed yet'}
              <span>{container.published_version
                ? `Live: ${container.published_version.name}` : 'Nothing published'}</span></p>
            {activeTask && <p>Task {activeTask.id}: {activeTask.title}<span>+{activeTask.xp} XP · see Tasks</span></p>}
          </div>
          {!actual && <p className="al-rail-note">Tag = DO · Trigger = WHEN · Variable = WHAT.
            Custom code is never executed here.</p>}
        </aside>
        <main className="al-main">
          {toast && <div className="al-toast"><span>{toast}</span>
            <button aria-label="Dismiss" onClick={() => setToast('')}>✕</button></div>}
          {view === 'overview' && renderOverview()}
          {view === 'tags' && renderTags()}
          {view === 'triggers' && renderTriggers()}
          {view === 'variables' && renderVariables()}
          {view === 'preview' && renderPreview()}
          {view === 'versions' && renderVersions()}
          {view === 'tasks' && renderTasks()}
        </main>
      </div>

      {publishOpen && (
        <div className="tl-modal-backdrop" role="dialog" aria-modal="true" aria-label="Publish version">
          <div className="tl-modal">
            <h3>Publish and create version</h3>
            {!container.previewed && (mode === 'independent'
              ? <p className="al-banner error">{actual
                  ? '⛔ Run Preview before publishing.'
                  : '⛔ Independent mode: publishing without Preview is a critical failure and is blocked. Run Preview first.'}</p>
              : <p className="al-banner warn">Guided warning: this draft has not been previewed.
                  Preview proves tags fire before everyone sees them.</p>)}
            <label>Version name<input value={pubName} placeholder={`Version ${versions.length + 1} - GA4 + linker`}
              onChange={e => setPubName(e.target.value)} /></label>
            <label>Description<textarea rows={3} value={pubDesc}
              placeholder="What changed and how you proved it in Preview"
              onChange={e => setPubDesc(e.target.value)} /></label>
            {mode === 'guided' && !container.previewed && (
              <label className="al-check"><input type="checkbox" checked={pubAck}
                onChange={e => setPubAck(e.target.checked)} />
                Publish anyway (guided mode only)</label>)}
            <div className="al-rowactions tl-taskactions">
              <button className="al-btn" onClick={() => setPublishOpen(false)}>Cancel</button>
              <button className="al-btn" disabled={busy === 'preview'} onClick={async () => {
                const r = await runPreview(); if (r) setPublishOpen(true); }}>Run Preview first</button>
              <button className="al-btn primary" disabled={busy === 'publish' ||
                (mode === 'independent' && !container.previewed)} onClick={publish}>
                {busy === 'publish' ? 'Publishing…' : 'Publish'}</button>
            </div>
          </div>
        </div>)}
    </div>
  );
}

/** Event-parameter key/value rows with a variable picker per value. */
function ParamEditor({ params, options, onChange }: {
  params: Record<string, string>; options: string[];
  onChange: (p: Record<string, string>) => void;
}) {
  const [rows, setRows] = useState<{ k: string; v: string }[]>(() =>
    Object.entries(params).map(([k, v]) => ({ k, v: String(v) })));
  const emit = (next: { k: string; v: string }[]) => {
    setRows(next);
    const obj: Record<string, string> = {};
    next.forEach(r => { if (r.k.trim()) obj[r.k.trim()] = r.v; });
    onChange(obj);
  };
  return (
    <fieldset><legend>Event parameters</legend>
      {rows.map((r, i) => (
        <div key={i} className="tl-condrow">
          <input aria-label="Parameter name" value={r.k} placeholder="value"
            onChange={e => emit(rows.map((x, j) => j === i ? { ...x, k: e.target.value } : x))} />
          <span className="tl-fieldrow">
            <input aria-label="Parameter value" value={r.v} placeholder="{{DLV - ecommerce.value}}"
              onChange={e => emit(rows.map((x, j) => j === i ? { ...x, v: e.target.value } : x))} />
            <VarPicker options={options}
              onInsert={v => emit(rows.map((x, j) => j === i ? { ...x, v: x.v ? `${x.v}${v}` : v } : x))} />
          </span>
          <button type="button" className="al-btn small danger"
            onClick={() => emit(rows.filter((_, j) => j !== i))}>✕</button>
        </div>))}
      <button type="button" className="al-btn small"
        onClick={() => setRows([...rows, { k: '', v: '' }])}>+ Add parameter</button>
    </fieldset>
  );
}
