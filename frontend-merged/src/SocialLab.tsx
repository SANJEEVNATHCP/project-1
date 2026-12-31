import { useEffect, useMemo, useRef, useState } from 'react';
import { emitScenarioProgress, type ScenarioContext } from './scenario-contract';
import { api, post } from './api';
import './sociallab.css';
/* SocialLab Simulator — social media management console (own branding).
   Workflow inspired by real social schedulers (connect accounts -> plan
   pillars -> compose -> approve -> schedule -> inbox -> listen -> report);
   name, UI and all data are our own SIMULATED educational material.
   Platforms are text labels only — no logos, no real accounts or posts.
   Backend contract: GET /simulators/sociallab/scenario/ + tasks/,
   POST /simulators/sociallab/simulate/ {workspace},
   POST /simulators/sociallab/tasks/grade/ {task_id, workspace, attempt_id}.
   API tried first; a local mirror engine keeps the lab usable unwired. */
type View = 'dashboard'|'accounts'|'composer'|'calendar'|'inbox'|'listening'|'analytics'|'tasks';
type Mode = 'guided' | 'independent';
type PlatformId = 'instagram' | 'facebook' | 'linkedin' | 'youtube' | 'x';
interface Account { connected: boolean; handle: string; bio_link: string; profile_complete: boolean }
interface Pillar { name: string; share_pct: number }
interface Post {
  id: string; caption: string; hashtags: string[]; first_comment: string;
  media_type: string; platforms: string[]; pillar: string;
  scheduled_day: string; scheduled_hour: number; status: string;
  copyrighted_media: boolean; adapted_per_platform: boolean;
}
interface Workspace {
  mode: Mode; team_mode: boolean;
  accounts: Record<PlatformId, Account>;
  pillars: Pillar[]; posts: Post[];
  inbox_actions: { replied_ids: string[]; hidden_spam_ids: string[]; assigned_ids: string[] };
  report: { best_platform: string; worst_pillar: string; recommendation: string; engagement_rate_pct: number };
  plan_30d: { posts_per_week: number };
}
interface Criterion { key: string; label: string; target: string; section: string; hint: string; weight: number; critical: boolean }
interface TaskDef {
  id: number; xp: number; title: string; client: string; brief: string;
  section: string; starter: Workspace; criteria: Criterion[];
  status?: string; passed?: boolean; best_score?: number; xp_earned?: number;
}
interface GradeResult {
  task_id: number; score: number; passed: boolean; feedback: string;
  xp_earned: number; next_task_id: number | null;
  criteria_results: { key: string; label: string; target: string; achieved: string; met: boolean; feedback: string }[];
  critical_failures?: { key: string; label: string; fix: string }[];
}
const num = (n: number) => Math.round(n).toLocaleString('en-IN');
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
let uid = 100;
const nextId = (p: string) => `${p}-${++uid}`;
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const MEDIA_TYPES = ['image', 'carousel', 'reel', 'video', 'text', 'live'];
const STATUSES = ['draft', 'review', 'approved', 'scheduled', 'published'];
const PILLAR_COLORS = ['#0f766e', '#e05252', '#d97706', '#2563eb', '#9333ea', '#db2777', '#0891b2'];
const PLATFORMS: Record<PlatformId, {
  label: string; followers: number; reachRate: number; engRate: number;
  charLimit: number; bestDay: string; bestHour: number; format: string; color: string;
}> = {
  instagram: { label: 'Instagram', followers: 12480, reachRate: 0.38, engRate: 0.058, charLimit: 2200, bestDay: 'Wednesday', bestHour: 19, format: 'Reels + carousels; links only work in bio / first comment', color: '#db2777' },
  facebook: { label: 'Facebook', followers: 8230, reachRate: 0.22, engRate: 0.031, charLimit: 5000, bestDay: 'Thursday', bestHour: 13, format: 'Video + link posts; community comments matter', color: '#2563eb' },
  linkedin: { label: 'LinkedIn', followers: 2140, reachRate: 0.18, engRate: 0.042, charLimit: 3000, bestDay: 'Tuesday', bestHour: 9, format: 'Document carousels + founder stories; weekday mornings', color: '#0e7490' },
  youtube: { label: 'YouTube', followers: 5670, reachRate: 0.30, engRate: 0.049, charLimit: 5000, bestDay: 'Saturday', bestHour: 11, format: 'Needs video / Shorts — image or text posts do not fit', color: '#dc2626' },
  x: { label: 'X', followers: 1890, reachRate: 0.25, engRate: 0.021, charLimit: 280, bestDay: 'Friday', bestHour: 12, format: '280 characters max; 1–2 hashtags, fast replies', color: '#374151' },
};
const PLATFORM_IDS = Object.keys(PLATFORMS) as PlatformId[];
const HASHTAG_IDEAS: Record<string, string[]> = {
  default: ['#KavyaClothing', '#Coimbatore', '#EthnicWear', '#KurtiLove', '#ShopLocal', '#FestiveLook'],
  Education: ['#StyleTips', '#FabricGuide', '#CottonCare', '#HowToStyle', '#WardrobeBasics'],
  'Product showcase': ['#NewArrival', '#KurtiOfTheDay', '#FestiveCollection', '#Under999', '#ShopNow'],
  'Behind the scenes': ['#BehindTheSeams', '#MadeInCoimbatore', '#MeetTheMaker', '#SmallBusinessIndia'],
  'Community / UGC': ['#MyKavyaLook', '#CustomerLove', '#CommunityStyle', '#RealWomenRealStyle'],
  Offers: ['#FestiveOffer', '#SaleAlert', '#FreeShipping', '#LimitedPeriod'],
};
/* ---- seeded (fictional) history: inbox, listening, analytics ---- */
interface InboxItem { id: string; platform: PlatformId; kind: 'comment' | 'dm'; author: string; text: string; sentiment: 'positive' | 'neutral' | 'negative' | 'spam'; ageH: number }
const INBOX: InboxItem[] = [
  { id: 'in1', platform: 'instagram', kind: 'comment', author: '@priya.styles', text: 'Loved the cotton kurti reel! Is size L in stock?', sentiment: 'positive', ageH: 0.5 },
  { id: 'in2', platform: 'instagram', kind: 'dm', author: '@anitha_r', text: 'My order shows delivered but I have not received it. Please help.', sentiment: 'negative', ageH: 5.2 },
  { id: 'in3', platform: 'facebook', kind: 'comment', author: 'Divya M', text: 'Price of the maroon set please?', sentiment: 'neutral', ageH: 1.4 },
  { id: 'in4', platform: 'instagram', kind: 'comment', author: '@spammy.deals99', text: 'Earn money fast!!! Click my profile link now', sentiment: 'spam', ageH: 2.1 },
  { id: 'in5', platform: 'x', kind: 'comment', author: '@meena_k', text: 'Delivery took 9 days. Not happy.', sentiment: 'negative', ageH: 7.8 },
  { id: 'in6', platform: 'youtube', kind: 'comment', author: 'Kavitha N', text: 'The stitching tutorial was so clear. More please!', sentiment: 'positive', ageH: 3.0 },
  { id: 'in7', platform: 'facebook', kind: 'dm', author: 'Rahul V', text: 'Do you take bulk orders for a college fest?', sentiment: 'neutral', ageH: 0.8 },
  { id: 'in8', platform: 'instagram', kind: 'comment', author: '@free.followers.bot', text: 'Buy 10k followers cheap, DM me', sentiment: 'spam', ageH: 4.6 },
  { id: 'in9', platform: 'linkedin', kind: 'comment', author: 'Suresh P (HR)', text: 'Great to see a local brand hiring stitching talent.', sentiment: 'positive', ageH: 6.3 },
  { id: 'in10', platform: 'instagram', kind: 'dm', author: '@deepa.m', text: 'Can I exchange the size? Tags are still on.', sentiment: 'neutral', ageH: 2.7 },
];
const MENTIONS = [
  { id: 'm1', platform: 'instagram', author: '@coimbatore.eats.and.style', text: 'Spotted @kavyaclothing at the RS Puram pop-up — cotton kurtis from ₹999', sentiment: 'positive', reach: 4200 },
  { id: 'm2', platform: 'x', author: '@tn_textile_watch', text: 'Small Coimbatore labels like Kavya Clothing are winning on Reels, not ads', sentiment: 'positive', reach: 2600 },
  { id: 'm3', platform: 'facebook', author: 'Coimbatore Moms Group', text: 'Anyone tried Kavya Clothing? Sizing runs small, order one up', sentiment: 'neutral', reach: 1800 },
  { id: 'm4', platform: 'instagram', author: '@fashion.on.a.budget', text: 'Their festive offer posts feel repetitive every week', sentiment: 'negative', reach: 950 },
  { id: 'm5', platform: 'youtube', author: 'Style With Shruti', text: 'Haul: 3 kurtis under ₹1,000 — Kavya Clothing included', sentiment: 'positive', reach: 12400 },
];
const HASHTAG_TRENDS = [
  { tag: '#MyKavyaLook', posts: 342, growth: '+18%', sentiment: 'positive' },
  { tag: '#CoimbatoreFashion', posts: 5210, growth: '+6%', sentiment: 'positive' },
  { tag: '#KurtiLove', posts: 18400, growth: '+3%', sentiment: 'neutral' },
  { tag: '#FestiveOffer', posts: 9700, growth: '-9%', sentiment: 'negative' },
];
const COMPETITORS = [
  { name: 'EthnicNest (fictional)', followers: 28900, postsPerWeek: 7, engRate: 4.1, topFormat: 'Reels', sov: 38 },
  { name: 'KurtiKart (fictional)', followers: 19750, postsPerWeek: 5, engRate: 3.4, topFormat: 'Carousels', sov: 27 },
  { name: 'SareeStory (fictional)', followers: 15320, postsPerWeek: 4, engRate: 5.2, topFormat: 'Live + UGC', sov: 21 },
  { name: 'Kavya Clothing (you)', followers: 30410, postsPerWeek: 3, engRate: 4.6, topFormat: 'Reels', sov: 14 },
];
const PUBLISHED_SEED = [
  { id: 'h1', caption: '3 ways to style one cotton kurti', platform: 'instagram', pillar: 'Education', media: 'reel', reach: 18240, engagements: 1312 },
  { id: 'h2', caption: 'Festive kurtis from ₹999 — new drop', platform: 'instagram', pillar: 'Product showcase', media: 'carousel', reach: 11980, engagements: 764 },
  { id: 'h3', caption: 'Meet Lakshmi, who stitches every sleeve', platform: 'facebook', pillar: 'Behind the scenes', media: 'video', reach: 8640, engagements: 521 },
  { id: 'h4', caption: 'Your festive looks, reposted', platform: 'instagram', pillar: 'Community / UGC', media: 'image', reach: 9320, engagements: 688 },
  { id: 'h5', caption: 'SALE ends tonight!!!', platform: 'facebook', pillar: 'Offers', media: 'image', reach: 4210, engagements: 118 },
  { id: 'h6', caption: 'How we hire and train local stitching talent', platform: 'linkedin', pillar: 'Behind the scenes', media: 'carousel', reach: 1980, engagements: 164 },
  { id: 'h7', caption: 'Cotton vs rayon: 60-second fabric guide', platform: 'youtube', pillar: 'Education', media: 'video', reach: 14650, engagements: 842 },
  { id: 'h8', caption: 'New colours just landed', platform: 'x', pillar: 'Product showcase', media: 'text', reach: 1120, engagements: 19 },
];
const PILLAR_PERF: Record<string, number> = {
  Education: 6.4, 'Community / UGC': 5.9, 'Behind the scenes': 5.1, 'Product showcase': 4.3, Offers: 2.1,
};
const DEMOGRAPHICS = {
  age: [['18–24', 34], ['25–34', 41], ['35–44', 16], ['45+', 9]] as [string, number][],
  city: [['Coimbatore', 38], ['Chennai', 17], ['Madurai', 11], ['Salem', 8], ['Bengaluru', 7]] as [string, number][],
};
function blankPost(pillar = 'Education'): Post {
  return {
    id: nextId('post'), caption: '', hashtags: [], first_comment: '',
    media_type: 'image', platforms: ['instagram'], pillar,
    scheduled_day: 'Wednesday', scheduled_hour: 19, status: 'draft',
    copyrighted_media: false, adapted_per_platform: false,
  };
}
function emptyWorkspace(mode: Mode): Workspace {
  const acc = (handle: string): Account => ({ connected: false, handle, bio_link: '', profile_complete: false });
  return {
    mode, team_mode: false,
    accounts: {
      instagram: acc('@kavyaclothing'), facebook: acc('Kavya Clothing'),
      linkedin: acc('Kavya Clothing'), youtube: acc('@KavyaClothing'), x: acc('@kavyaclothing'),
    },
    pillars: [], posts: [],
    inbox_actions: { replied_ids: [], hidden_spam_ids: [], assigned_ids: [] },
    report: { best_platform: '', worst_pillar: '', recommendation: '', engagement_rate_pct: 0 },
    plan_30d: { posts_per_week: 3 },
  };
}
function guidedFresh(): Workspace {
  const ws = emptyWorkspace('guided');
  ws.plan_30d.posts_per_week = 0;
  return ws;
}
function guidedWorkspace(): Workspace {
  const ws = emptyWorkspace('guided');
  ws.team_mode = true;
  const on = (id: PlatformId, bio: string, complete = true) => {
    ws.accounts[id].connected = true; ws.accounts[id].bio_link = bio; ws.accounts[id].profile_complete = complete;
  };
  on('instagram', 'kavyaclothing.example.in/shop');
  on('facebook', 'kavyaclothing.example.in/shop');
  on('youtube', 'kavyaclothing.example.in');
  on('linkedin', '', false);
  ws.pillars = [
    { name: 'Education', share_pct: 30 }, { name: 'Product showcase', share_pct: 25 },
    { name: 'Behind the scenes', share_pct: 20 }, { name: 'Community / UGC', share_pct: 15 },
    { name: 'Offers', share_pct: 10 },
  ];
  const mk = (p: Partial<Post>): Post => ({ ...blankPost(), ...p });
  ws.posts = [
    mk({ id: 'p1', caption: '3 ways to style one cotton kurti for office, evening and festive days. Save this for your next outfit plan!', hashtags: ['#StyleTips', '#KurtiLove', '#KavyaClothing', '#Coimbatore'], first_comment: 'Shop link in bio — cotton kurtis from ₹999', media_type: 'reel', platforms: ['instagram', 'youtube'], pillar: 'Education', scheduled_day: 'Wednesday', scheduled_hour: 19, status: 'scheduled', adapted_per_platform: true }),
    mk({ id: 'p2', caption: 'New festive colours just landed. Which one is your pick — maroon, teal or mustard? Comment below!', hashtags: ['#NewArrival', '#FestiveCollection', '#KavyaClothing'], media_type: 'carousel', platforms: ['instagram', 'facebook'], pillar: 'Product showcase', scheduled_day: 'Thursday', scheduled_hour: 13, status: 'approved', adapted_per_platform: true }),
    mk({ id: 'p3', caption: 'Behind the seams: Lakshmi akka has stitched with us for 6 years. Every sleeve is checked by hand.', hashtags: ['#BehindTheSeams', '#MadeInCoimbatore', '#MeetTheMaker'], media_type: 'video', platforms: ['facebook', 'linkedin'], pillar: 'Behind the scenes', scheduled_day: 'Tuesday', scheduled_hour: 9, status: 'review', adapted_per_platform: true }),
    mk({ id: 'p4', caption: 'Your festive looks made our week. Tag #MyKavyaLook to be featured next Sunday!', hashtags: ['#MyKavyaLook', '#CustomerLove', '#CommunityStyle'], media_type: 'image', platforms: ['instagram'], pillar: 'Community / UGC', scheduled_day: 'Sunday', scheduled_hour: 18, status: 'draft' }),
    mk({ id: 'p5', caption: 'Cotton vs rayon in 60 seconds — which fabric suits Coimbatore summers? Watch till the end.', hashtags: ['#FabricGuide', '#CottonCare', '#StyleTips'], media_type: 'video', platforms: ['youtube', 'instagram'], pillar: 'Education', scheduled_day: 'Saturday', scheduled_hour: 11, status: 'published', adapted_per_platform: true }),
  ];
  ws.plan_30d.posts_per_week = 5;
  return ws;
}
/* Guided seed captions: guide progress must come from the student's own
   work, so an unchanged seed caption never counts as a post they created. */
const GUIDED_SEED_CAPTIONS: Record<string, string> = Object.fromEntries(
  guidedWorkspace().posts.map(p => [p.id, p.caption]));
function actualWorkspace(b: ScenarioContext['business']): Workspace {
  const ws = emptyWorkspace('independent');
  const handle = '@' + b.name.toLowerCase().replace(/[^a-z0-9]+/g, '');
  ws.accounts.instagram.handle = handle;
  ws.accounts.facebook.handle = b.name;
  ws.accounts.linkedin.handle = b.name;
  ws.accounts.youtube.handle = handle;
  ws.accounts.x.handle = handle;
  ws.plan_30d.posts_per_week = 0;
  return ws;
}
/* ---- local mirror engine (deterministic; backend mirrors these rules) ---- */
function captionQuality(p: Post) {
  const c = p.caption.trim(); const issues: string[] = []; let score = 35;
  if (!c) return { score: 0, issues: ['Caption is empty'] };
  if (c.length >= 40 && c.length <= 220) score += 18;
  else if (c.length > 220) { score += 6; issues.push('Long caption — hook must land in the first line'); }
  else issues.push('Caption under 40 chars — add a hook + value');
  if (/(save|comment|share|shop|tag|link in bio|watch|swipe|tell us|which)/i.test(c)) score += 16;
  else issues.push('No call to action (save / comment / shop / tag)');
  if (c.includes('?')) score += 8;
  if (/(kurti|cotton|festive|coimbatore|stitch|fabric|colour|color|saree)/i.test(c)) score += 12;
  if ((c.match(/!/g) || []).length >= 3) { score -= 10; issues.push('Too many exclamation marks reads as spammy'); }
  if (c === c.toUpperCase() && /[A-Z]/.test(c)) { score -= 12; issues.push('ALL CAPS caption'); }
  const tags = p.hashtags.length;
  if (tags >= 3 && tags <= 10) score += 11;
  else if (tags === 0) issues.push('No hashtags — discovery suffers');
  else if (tags > 15) { score -= 8; issues.push(`${tags} hashtags — looks spammy, aim 3–10`); }
  return { score: Math.max(0, Math.min(100, score)), issues };
}
function postWarnings(p: Post): string[] {
  const w: string[] = [];
  p.platforms.forEach(id => {
    const meta = PLATFORMS[id as PlatformId]; if (!meta) return;
    const full = p.caption.length + p.hashtags.join(' ').length;
    if (full > meta.charLimit) w.push(`${meta.label}: ${full}/${meta.charLimit} characters — over the limit`);
    if (id === 'youtube' && !['video', 'reel', 'live'].includes(p.media_type))
      w.push('YouTube: needs video / Shorts — image or text will not publish well');
    if (id === 'instagram' && p.media_type === 'text')
      w.push('Instagram: text-only posts get very low reach — use reel/carousel');
    if (id === 'x' && p.hashtags.length > 2)
      w.push('X: more than 2 hashtags cuts engagement');
    if (id === 'instagram' && /https?:\/\//.test(p.caption))
      w.push('Instagram: links in captions are not clickable — use bio link / first comment');
    if (id === 'linkedin' && p.media_type === 'reel')
      w.push('LinkedIn: document carousel or story video fits better than a reel');
  });
  if (p.copyrighted_media) w.push('Copyrighted media flagged — platforms can mute/remove and strike the account');
  if (p.platforms.length > 2 && !p.adapted_per_platform)
    w.push('Same copy on 3+ platforms without adapting — each platform reads differently');
  return w;
}
const MEDIA_FACTOR: Record<string, number> = { reel: 1.6, video: 1.45, live: 1.35, carousel: 1.25, image: 1, text: 0.55 };
function simulatePost(p: Post, ws: Workspace) {
  const cq = captionQuality(p);
  let reach = 0; let engagements = 0;
  p.platforms.forEach(id => {
    const meta = PLATFORMS[id as PlatformId]; if (!meta) return;
    if (!ws.accounts[id as PlatformId]?.connected) return;
    const bestF = Math.abs(p.scheduled_hour - meta.bestHour) <= 1 ? 1.15
      : p.scheduled_hour < 6 || p.scheduled_hour > 23 ? 0.68 : 1;
    const dayF = p.scheduled_day === meta.bestDay ? 1.08 : 1;
    const adaptF = p.adapted_per_platform ? 1.12 : p.platforms.length > 2 ? 0.92 : 1;
    const r = meta.followers * meta.reachRate * (MEDIA_FACTOR[p.media_type] || 1)
      * (0.45 + 0.75 * cq.score / 100) * bestF * dayF * adaptF
      * (p.copyrighted_media ? 0.3 : 1)
      * (p.caption.length + p.hashtags.join(' ').length > meta.charLimit ? 0.35 : 1);
    reach += r;
    engagements += r * meta.engRate * (0.6 + 0.7 * cq.score / 100);
  });
  const hasCta = /(shop|link in bio|order|buy)/i.test(p.caption + p.first_comment);
  return {
    reach: Math.round(reach), engagements: Math.round(engagements),
    engRate: reach ? engagements / reach * 100 : 0,
    linkClicks: Math.round(engagements * (hasCta ? 0.16 : 0.05)),
    quality: cq,
  };
}
function criticalFailures(ws: Workspace) {
  const crit: { key: string; label: string; fix: string }[] = [];
  ws.posts.forEach(p => {
    if (p.copyrighted_media && ['scheduled', 'published', 'approved'].includes(p.status))
      crit.push({ key: 'copyright', label: `Copyrighted media in ${p.status} post`, fix: 'Use your own / licensed media only.' });
    if (p.platforms.includes('x') && ['scheduled', 'published'].includes(p.status)
      && p.caption.length + p.hashtags.join(' ').length > 280)
      crit.push({ key: 'x_over_limit', label: 'X post over 280 characters scheduled', fix: 'Shorten the X version — adapt per platform.' });
  });
  if (ws.pillars.length && ws.pillars.reduce((s, x) => s + x.share_pct, 0) > 120)
    crit.push({ key: 'pillar_overflow', label: 'Pillar shares total over 120%', fix: 'Pillars must add up to 100%.' });
  return crit;
}
function simulate(ws: Workspace) {
  const connected = PLATFORM_IDS.filter(id => ws.accounts[id].connected);
  const followers = connected.reduce((s, id) => s + PLATFORMS[id].followers, 0);
  const live = ws.posts.filter(p => ['scheduled', 'approved', 'published'].includes(p.status) && p.caption.trim());
  const postResults = ws.posts.map(p => ({ post: p, ...simulatePost(p, ws) }));
  const liveReach = live.reduce((s, p) => s + simulatePost(p, ws).reach, 0);
  const liveEng = live.reduce((s, p) => s + simulatePost(p, ws).engagements, 0);
  const seedReach = PUBLISHED_SEED.reduce((s, r) => s + r.reach, 0);
  const seedEng = PUBLISHED_SEED.reduce((s, r) => s + r.engagements, 0);
  const reach30 = Math.round(seedReach * 2.1 * (connected.length / 5 || 0.2) + liveReach * 2);
  const engRate = (seedReach + liveReach) ? (seedEng + liveEng) / (seedReach + liveReach) * 100 : 0;
  const linkClicks = 3210 + live.reduce((s, p) => s + simulatePost(p, ws).linkClicks, 0);
  const profileVisits = Math.round(9840 * (connected.length / 5 || 0.2) + liveReach * 0.06);
  const best = [...postResults].filter(r => r.post.caption.trim()).sort((a, b) => b.reach - a.reach)[0];
  const pillarSum = ws.pillars.reduce((s, x) => s + x.share_pct, 0);
  const complete = connected.filter(id => ws.accounts[id].profile_complete && ws.accounts[id].bio_link.trim()).length;
  const avgQuality = ws.posts.length
    ? ws.posts.reduce((s, p) => s + captionQuality(p).score, 0) / ws.posts.length : 0;
  const scheduled = ws.posts.filter(p => ['scheduled', 'published'].includes(p.status)).length;
  const approvedFlow = ws.posts.filter(p => ['approved', 'scheduled', 'published'].includes(p.status)).length;
  const inboxHandled = ws.inbox_actions.replied_ids.length + ws.inbox_actions.hidden_spam_ids.length;
  const parts = {
    'Profiles & accounts': Math.min(15, connected.length * 2 + complete * 1.25),
    'Content pillars': Math.min(15, (ws.pillars.length >= 4 ? 7 : ws.pillars.length * 1.5)
      + (pillarSum === 100 ? 8 : Math.max(0, 8 - Math.abs(100 - pillarSum) / 5))),
    'Content quality': Math.round(25 * avgQuality / 100),
    'Scheduling & approval': Math.min(15, scheduled * 2.5 + approvedFlow * 1),
    'Inbox & community': Math.min(15, inboxHandled * 2 + ws.inbox_actions.assigned_ids.length),
    'Analytics & 30-day plan': Math.min(15,
      (ws.report.best_platform ? 3 : 0) + (ws.report.worst_pillar ? 3 : 0)
      + (ws.report.recommendation.trim().length >= 40 ? 4 : 0)
      + (ws.plan_30d.posts_per_week >= 4 && ws.plan_30d.posts_per_week <= 7 ? 5 : 2)),
  };
  const max: Record<string, number> = {
    'Profiles & accounts': 15, 'Content pillars': 15, 'Content quality': 25,
    'Scheduling & approval': 15, 'Inbox & community': 15, 'Analytics & 30-day plan': 15,
  };
  const total = Math.round(Object.values(parts).reduce((a, b) => a + b, 0));
  const crit = criticalFailures(ws);
  const feedback: string[] = [];
  if (connected.length < 4) feedback.push(`Only ${connected.length}/5 accounts connected — every missing platform is missing reach.`);
  if (pillarSum !== 100 && ws.pillars.length) feedback.push(`Pillar shares total ${pillarSum}% — they must add up to 100%.`);
  if (!ws.posts.some(p => p.media_type === 'reel' || p.media_type === 'video'))
    feedback.push('No reel/video in the plan — short video is the top reach format right now.');
  if (ws.posts.some(p => p.platforms.length > 2 && !p.adapted_per_platform))
    feedback.push('Identical copy pasted across platforms — adapt length, hashtags and CTA per platform.');
  const unrepliedOld = INBOX.filter(i => i.ageH > 4 && i.sentiment !== 'spam'
    && !ws.inbox_actions.replied_ids.includes(i.id));
  if (unrepliedOld.length) feedback.push(`${unrepliedOld.length} inbox item(s) waiting over 4 hours — SLA breach hurts trust and reach.`);
  if (ws.plan_30d.posts_per_week < 4) feedback.push('Under 4 posts/week is below competitor pace (EthnicNest posts 7/week).');
  return {
    connected, followers, reach30, engRate, linkClicks, profileVisits,
    best, postResults, pillarSum, parts, max, total, crit, feedback,
    bestPlatform: 'instagram', worstPillar: 'Offers',
    mastery: total >= 70 && crit.length === 0,
  };
}
type Sim = ReturnType<typeof simulate>;
/* ---- local task fallback (mirrors backend sociallab tasks) ---- */
const C = (key: string, label: string, target: string, section: string, hint: string, weight: number, critical = false): Criterion =>
  ({ key, label, target, section, hint, weight, critical });
function starterFor(id: number): Workspace {
  const ws = guidedWorkspace();
  if (id === 1) {
    const e = emptyWorkspace('guided'); e.pillars = ws.pillars;
    e.accounts.instagram.connected = true; return e;
  }
  if (id === 2) ws.pillars = [
    { name: 'Offers', share_pct: 60 }, { name: 'Product showcase', share_pct: 40 },
    { name: 'Education', share_pct: 30 },
  ];
  if (id === 3) ws.posts = [{ ...blankPost(), caption: '', media_type: 'text', platforms: ['instagram'] }];
  if (id === 4) ws.posts = [{
    ...blankPost(), media_type: 'image', adapted_per_platform: false,
    platforms: ['instagram', 'facebook', 'linkedin', 'youtube', 'x'],
    caption: 'Our brand new festive cotton kurti collection has finally arrived in store with beautiful maroon teal and mustard colours for every celebration this season and we would love for you to visit our Coimbatore store or shop online today to grab your favourite before stocks run out completely this week hurry now',
    hashtags: HASHTAG_IDEAS.default.concat(HASHTAG_IDEAS.Education, HASHTAG_IDEAS.Offers),
  }];
  if (id === 5) ws.posts = ws.posts.map(p => ({ ...p, status: 'draft', scheduled_day: 'Monday', scheduled_hour: 3 }));
  if (id === 6) ws.posts = ws.posts.map(p => ({ ...p, media_type: p.id === 'p4' ? 'text' : 'image' }));
  if (id === 10) return emptyWorkspace('independent');
  return ws;
}
const LOCAL_TASKS: TaskDef[] = [
  { id: 1, xp: 50, title: 'Connect & complete every profile', client: 'Kavya (brand owner)', section: 'accounts', starter: starterFor(1),
    brief: 'Only Instagram is half-connected. Connect at least 4 platforms, complete profiles and add a bio link so posts can send people to the shop.',
    criteria: [C('connected_4', 'At least 4 accounts connected', '≥4/5', 'accounts', 'Connect Instagram, Facebook, YouTube, LinkedIn.', 35), C('profiles_complete', 'At least 3 profiles complete', '≥3', 'accounts', 'Photo, bio, category, contact.', 30),
      C('bio_links', 'Bio link on at least 3 accounts', '≥3', 'accounts', 'kavyaclothing.example.in/shop', 35, true)] },
  { id: 2, xp: 60, title: 'Fix the content pillar mix', client: 'Kavya (brand owner)', section: 'calendar', starter: starterFor(2),
    brief: 'The plan is 60% offers and totals 130%. Rebuild 4–5 pillars that add to 100%, with offers kept small — value first, selling second.',
    criteria: [C('pillars_4', 'At least 4 content pillars', '≥4', 'calendar', 'Education, product, behind scenes, community, offers.', 30), C('pillar_sum_100', 'Pillar shares total exactly 100%', '100%', 'calendar', 'Adjust shares in Calendar → Pillars.', 35, true),
      C('offers_small', 'Offers pillar ≤15%', '≤15%', 'calendar', 'Constant selling kills engagement.', 20), C('education_big', 'Education/value pillar ≥20%', '≥20%', 'calendar', 'Teach first — saves and shares follow.', 15)] },
  { id: 3, xp: 70, title: 'Write your first strong post', client: 'Kavya (brand owner)', section: 'composer', starter: starterFor(3),
    brief: 'One blank draft. Write a caption with a hook and call to action, add 3–10 hashtags, pick a visual format and a first comment with the shop link.',
    criteria: [C('caption_quality', 'Caption quality ≥70', '≥70/100', 'composer', 'Hook + kurti/cotton value + save/comment/shop CTA.', 35), C('hashtags_3_10', '3–10 hashtags', '3–10', 'composer', 'Use the suggestion chips.', 20),
      C('visual_format', 'Visual format (not text-only)', 'image/carousel/reel/video', 'composer', 'Reel or carousel reaches furthest.', 20), C('first_comment', 'First comment written', 'Non-empty', 'composer', 'Put the shop link there.', 25)] },
  { id: 4, xp: 70, title: 'Adapt one post per platform', client: 'Kavya (brand owner)', section: 'composer', starter: starterFor(4),
    brief: 'The same long post is pasted on all 5 platforms — over the X limit and wrong format for YouTube. Trim, fix formats and mark it adapted.',
    criteria: [C('no_warnings', 'No platform format/length warnings', '0 warnings', 'composer', 'X ≤280 chars, YouTube needs video.', 35, true), C('adapted', 'Marked adapted per platform', 'Adapted ON', 'composer', 'Different length/CTA per platform.', 25),
      C('hashtags_sane', 'Hashtags ≤10', '≤10', 'composer', '14 tags reads as spam.', 20), C('caption_quality', 'Caption quality ≥70', '≥70/100', 'composer', 'Keep the hook and CTA while trimming.', 20)] },
  { id: 5, xp: 90, title: 'Schedule a week, with approval', client: 'Kavya (brand owner)', section: 'calendar', starter: starterFor(5),
    brief: 'Team mode is ON and everything is an unapproved 3 AM draft. Move posts to sensible hours, spread across days, and push them through review → approved → scheduled.',
    criteria: [C('scheduled_4', 'At least 4 posts scheduled/published', '≥4', 'calendar', 'Use Composer workflow buttons.', 35), C('spread_days', 'Posts spread over ≥4 days', '≥4 days', 'calendar', 'Move posts with −/+ day in Calendar.', 25),
      C('sensible_hours', 'No posts scheduled 12 AM–5 AM', '0 overnight', 'calendar', 'Best-time button helps.', 20), C('approval_flow', 'At least 4 posts approved or beyond', '≥4', 'composer', 'draft → review → approved → scheduled.', 20, true)] },
  { id: 6, xp: 90, title: 'Fix the media mix', client: 'Kavya (brand owner)', section: 'composer', starter: starterFor(6),
    brief: 'Every post is a plain image or text. Short video drives reach — rebuild the mix with reels/video and a carousel, no copyrighted media.',
    criteria: [C('has_reel', 'At least 1 reel/video post', '≥1', 'composer', 'Reels get ~1.6× reach.', 30), C('has_carousel', 'At least 1 carousel post', '≥1', 'composer', 'Carousels earn saves.', 25),
      C('media_variety', 'At least 3 media types used', '≥3 types', 'composer', 'Reel + carousel + image/video.', 25), C('no_copyright', 'No copyrighted media anywhere', '0 flagged', 'composer', 'Own or licensed media only.', 20, true)] },
  { id: 7, xp: 100, title: 'Inbox SLA: reply, assign, hide spam', client: 'Kavya (brand owner)', section: 'inbox', starter: starterFor(7),
    brief: 'Complaints are waiting over 4 hours and spam sits in comments. Reply to real people, assign follow-ups and hide every spam item.',
    criteria: [C('replied_4', 'Replied to at least 4 people', '≥4 replies', 'inbox', 'Start with negative/oldest first.', 35), C('negatives_replied', 'Both negative messages replied', '2/2', 'inbox', 'Order + delivery complaints.', 25, true),
      C('spam_hidden', 'All spam hidden', '2/2 hidden', 'inbox', 'Never leave spam visible.', 25), C('assigned_2', 'At least 2 items assigned', '≥2', 'inbox', 'Assign order issues to support.', 15)] },
  { id: 8, xp: 90, title: 'Listening: read the market', client: 'Kavya (brand owner)', section: 'listening', starter: starterFor(8),
    brief: 'Study mentions, hashtag trends and competitors, then record in Analytics which platform performs best, which pillar is weakest, and what to change.',
    criteria: [C('best_platform', 'Best platform identified correctly', 'Correct platform', 'analytics', 'Compare engagement rates, not followers.', 30), C('worst_pillar', 'Weakest pillar identified correctly', 'Correct pillar', 'analytics', 'Check pillar performance bars.', 30),
      C('recommendation', 'Recommendation uses listening evidence', '≥40 chars + evidence', 'analytics', 'Mention a competitor, hashtag, reel or community.', 40)] },
  { id: 9, xp: 100, title: 'Analytics report + 30-day plan', client: 'Kavya (brand owner)', section: 'analytics', starter: starterFor(9),
    brief: 'Report the real engagement rate, keep pillars at 100%, set a competitive posting pace and keep at least 4 posts queued.',
    criteria: [C('eng_rate_accurate', 'Reported engagement rate matches simulation (±1.5)', '±1.5 pts', 'analytics', 'Read the Analytics KPI, then fill the report.', 35), C('plan_pace', '30-day plan: 4–7 posts/week', '4–7/week', 'calendar', 'Competitors post 4–7/week.', 25),
      C('pillar_sum_100', 'Pillar shares total 100%', '100%', 'calendar', 'Calendar → Pillars.', 20), C('queue_4', 'At least 4 posts approved/scheduled/published', '≥4', 'calendar', 'A queue beats daily panic.', 20)] },
  { id: 10, xp: 150, title: '30-day social plan capstone', client: 'Kavya (brand owner)', section: 'dashboard', starter: starterFor(10),
    brief: 'Independent, from scratch: connect accounts, build pillars to 100%, create and schedule 5+ adapted posts, clear the inbox and file the report. Rubric ≥85, zero criticals.',
    criteria: [C('rubric_85', 'Rubric ≥85/100', '≥85', 'dashboard', 'Every area strong.', 30, true), C('no_critical', 'Zero critical failures', '0 critical', 'dashboard', 'No copyrighted media / over-limit X posts.', 15, true),
      C('capstone_accounts', '≥4 accounts connected + complete with bio link', '≥4', 'accounts', 'Profiles first.', 15), C('capstone_posts', '≥5 posts approved/scheduled/published', '≥5', 'calendar', 'Spread across the week.', 20),
      C('capstone_inbox_report', 'Inbox handled + report complete', 'Replies, spam, report', 'inbox', 'Reply ≥3, hide spam, fill report.', 20)] },
];
function localCheck(key: string, ws: Workspace, sim: Sim): { met: boolean; achieved: string } {
  const connected = PLATFORM_IDS.filter(id => ws.accounts[id].connected);
  const complete = connected.filter(id => ws.accounts[id].profile_complete);
  const bioLinks = connected.filter(id => ws.accounts[id].bio_link.trim());
  const offers = ws.pillars.find(p => /offer/i.test(p.name));
  const education = ws.pillars.find(p => /education|value|tips/i.test(p.name));
  const bestCaption = Math.max(0, ...ws.posts.map(p => captionQuality(p).score));
  const first = ws.posts[0];
  const scheduled = ws.posts.filter(p => ['scheduled', 'published'].includes(p.status));
  const approvedPlus = ws.posts.filter(p => ['approved', 'scheduled', 'published'].includes(p.status));
  const daysUsed = new Set(scheduled.map(p => p.scheduled_day));
  const mediaTypes = new Set(ws.posts.map(p => p.media_type));
  const negatives = INBOX.filter(i => i.sentiment === 'negative');
  const spam = INBOX.filter(i => i.sentiment === 'spam');
  const rec = ws.report.recommendation;
  const map: Record<string, { met: boolean; achieved: string }> = {
    connected_4: { met: connected.length >= 4, achieved: `${connected.length}/5 connected` }, profiles_complete: { met: complete.length >= 3, achieved: `${complete.length} complete` },
    bio_links: { met: bioLinks.length >= 3, achieved: `${bioLinks.length} bio links` }, pillars_4: { met: ws.pillars.length >= 4, achieved: `${ws.pillars.length} pillars` },
    pillar_sum_100: { met: sim.pillarSum === 100, achieved: `${sim.pillarSum}% total` }, offers_small: { met: !!offers && offers.share_pct <= 15, achieved: offers ? `Offers ${offers.share_pct}%` : 'no offers pillar' },
    education_big: { met: !!education && education.share_pct >= 20, achieved: education ? `${education.name} ${education.share_pct}%` : 'no education pillar' }, caption_quality: { met: bestCaption >= 70, achieved: `best ${bestCaption}/100` },
    hashtags_3_10: { met: !!first && first.hashtags.length >= 3 && first.hashtags.length <= 10, achieved: `${first?.hashtags.length ?? 0} hashtags` }, visual_format: { met: !!first && first.media_type !== 'text', achieved: first?.media_type || 'none' },
    first_comment: { met: !!first && first.first_comment.trim().length > 0, achieved: first?.first_comment ? 'written' : 'empty' },
    no_warnings: { met: ws.posts.length > 0 && ws.posts.every(p => postWarnings(p).length === 0), achieved: `${ws.posts.reduce((s, p) => s + postWarnings(p).length, 0)} warning(s)` },
    adapted: { met: ws.posts.length > 0 && ws.posts.every(p => p.adapted_per_platform || p.platforms.length <= 2), achieved: ws.posts[0]?.adapted_per_platform ? 'adapted' : 'not adapted' },
    hashtags_sane: { met: ws.posts.every(p => p.hashtags.length <= 10), achieved: `max ${Math.max(0, ...ws.posts.map(p => p.hashtags.length))} hashtags` }, scheduled_4: { met: scheduled.length >= 4, achieved: `${scheduled.length} scheduled/published` },
    spread_days: { met: daysUsed.size >= 4, achieved: `${daysUsed.size} day(s) used` }, sensible_hours: { met: ws.posts.every(p => p.scheduled_hour >= 6), achieved: ws.posts.some(p => p.scheduled_hour < 6) ? 'overnight post found' : 'all daytime/evening' },
    approval_flow: { met: approvedPlus.length >= 4, achieved: `${approvedPlus.length} approved+` }, has_reel: { met: ws.posts.some(p => p.media_type === 'reel' || p.media_type === 'video'), achieved: ws.posts.filter(p => p.media_type === 'reel' || p.media_type === 'video').length + ' reel/video' },
    has_carousel: { met: ws.posts.some(p => p.media_type === 'carousel'), achieved: ws.posts.filter(p => p.media_type === 'carousel').length + ' carousel(s)' }, media_variety: { met: mediaTypes.size >= 3, achieved: `${mediaTypes.size} media type(s)` },
    no_copyright: { met: !ws.posts.some(p => p.copyrighted_media), achieved: ws.posts.some(p => p.copyrighted_media) ? 'copyrighted media present' : 'clean' }, replied_4: { met: ws.inbox_actions.replied_ids.length >= 4, achieved: `${ws.inbox_actions.replied_ids.length} replies` },
    negatives_replied: { met: negatives.every(i => ws.inbox_actions.replied_ids.includes(i.id)), achieved: `${negatives.filter(i => ws.inbox_actions.replied_ids.includes(i.id)).length}/${negatives.length} negatives` },
    spam_hidden: { met: spam.every(i => ws.inbox_actions.hidden_spam_ids.includes(i.id)), achieved: `${spam.filter(i => ws.inbox_actions.hidden_spam_ids.includes(i.id)).length}/${spam.length} spam hidden` },
    assigned_2: { met: ws.inbox_actions.assigned_ids.length >= 2, achieved: `${ws.inbox_actions.assigned_ids.length} assigned` }, best_platform: { met: ws.report.best_platform === sim.bestPlatform, achieved: ws.report.best_platform || 'not set' },
    worst_pillar: { met: ws.report.worst_pillar === sim.worstPillar, achieved: ws.report.worst_pillar || 'not set' },
    recommendation: { met: rec.trim().length >= 40 && /(ethnicnest|kurtikart|sareestory|competitor|hashtag|reel|video|community|ugc|mykavyalook)/i.test(rec), achieved: `${rec.trim().length} chars` },
    eng_rate_accurate: { met: ws.report.engagement_rate_pct > 0 && Math.abs(ws.report.engagement_rate_pct - sim.engRate) <= 1.5, achieved: `reported ${ws.report.engagement_rate_pct}% vs sim ${sim.engRate.toFixed(1)}%` },
    plan_pace: { met: ws.plan_30d.posts_per_week >= 4 && ws.plan_30d.posts_per_week <= 7, achieved: `${ws.plan_30d.posts_per_week}/week` }, queue_4: { met: approvedPlus.length >= 4, achieved: `${approvedPlus.length} in queue` },
    rubric_85: { met: sim.total >= 85, achieved: `${sim.total}/100` }, no_critical: { met: sim.crit.length === 0, achieved: `${sim.crit.length} critical` },
    capstone_accounts: { met: connected.filter(id => ws.accounts[id].profile_complete && ws.accounts[id].bio_link.trim()).length >= 4, achieved: `${connected.filter(id => ws.accounts[id].profile_complete && ws.accounts[id].bio_link.trim()).length} complete` },
    capstone_posts: { met: approvedPlus.length >= 5, achieved: `${approvedPlus.length} approved+ posts` },
    capstone_inbox_report: { met: ws.inbox_actions.replied_ids.length >= 3 && ws.inbox_actions.hidden_spam_ids.length >= 1 && !!ws.report.best_platform && !!ws.report.worst_pillar && rec.trim().length >= 40, achieved: `${ws.inbox_actions.replied_ids.length} replies, report ${ws.report.best_platform ? 'started' : 'empty'}` },
  };
  return map[key] || { met: false, achieved: '—' };
}
/* ---------------- component ---------------- */
const VIEWS: { id: View; label: string }[] = [
  { id: 'dashboard', label: 'Dashboard' }, { id: 'accounts', label: 'Accounts' }, { id: 'composer', label: 'Composer' }, { id: 'calendar', label: 'Calendar' },
  { id: 'inbox', label: 'Inbox' }, { id: 'listening', label: 'Listening' }, { id: 'analytics', label: 'Analytics' }, { id: 'tasks', label: 'Tasks (10)' },
];
const loadDraft = (m: Mode): Workspace => {
  try {
    const saved = localStorage.getItem(`sociallab-draft-${m}`);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && parsed.accounts && Array.isArray(parsed.posts)) return parsed;
    }
  } catch { /* ignore */ }
  return m === 'guided' ? guidedFresh() : emptyWorkspace('independent');
};

// Backend uses short platform keys (ig/fb) and numeric plan days.
const toBackend = (w: Workspace) => {
  const key = (x: string) => x === 'instagram' ? 'ig' : x === 'facebook' ? 'fb' : x;
  const days: Record<string, number> = { Monday: 1, Tuesday: 2, Wednesday: 3, Thursday: 4, Friday: 5, Saturday: 6, Sunday: 7 };
  const accounts: Record<string, unknown> = {};
  Object.entries(w.accounts).forEach(([k, v]) => { accounts[key(k)] = v; });
  return { ...w, accounts,
    posts: w.posts.map(post => ({ ...post,
      platforms: post.platforms.map(key),
      media_type: post.media_type === 'video' ? 'reel' : post.media_type,
      scheduled_day: typeof post.scheduled_day === 'number' ? post.scheduled_day : (days[post.scheduled_day as string] || 1),
      approved: ['approved', 'scheduled', 'published'].includes(post.status),
    })),
    report: { ...w.report, best_platform: key(w.report.best_platform || '') },
  };
};

export default function SocialLab({ scenario }: { scenario?: ScenarioContext } = {}) {
  const actual = scenario?.mode === 'actual';
  const [view, setView] = useState<View>('dashboard');
  const [mode, setMode] = useState<Mode>(actual ? 'independent' : 'guided');
  const [ws, setWs] = useState<Workspace>(() => {
    if (!scenario) return loadDraft('guided');
    try {
      const raw = localStorage.getItem(scenario.storageKey('draft'));
      if (raw) { const d = JSON.parse(raw);
        if (d?.accounts && Array.isArray(d.posts))
          return { ...d, mode: actual ? 'independent' : 'guided' }; }
    } catch { /* fresh */ }
    return actual ? actualWorkspace(scenario.business) : guidedFresh();
  });
  const [tasks, setTasks] = useState<TaskDef[]>(LOCAL_TASKS);
  const [activeTask, setActiveTask] = useState<TaskDef | null>(null);
  const [grade, setGrade] = useState<GradeResult | null>(null);
  const [passedLocal, setPassedLocal] = useState<Record<number, boolean>>(() => {
    if (scenario) return {};
    try { return JSON.parse(localStorage.getItem('sociallab-passed') || '{}'); } catch { return {}; }
  });
  const [toast, setToast] = useState('');
  const [editId, setEditId] = useState<string>('');
  const [previewPlatform, setPreviewPlatform] = useState<PlatformId>('instagram');
  const [publishResult, setPublishResult] = useState<{ postId: string; text: string } | null>(null);
  const [confirmPublish, setConfirmPublish] = useState(false);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [inboxFilter, setInboxFilter] = useState('all');
  const [sortKey, setSortKey] = useState<'reach' | 'engagements' | 'rate'>('reach');
  const [serverNote, setServerNote] = useState('');
  /* Views the student has actually opened this session — audit/read guide
     steps are evidenced by visiting, not by the seeded workspace alone. */
  const [visitedViews, setVisitedViews] = useState<ReadonlySet<View>>(
    () => new Set<View>(['dashboard']));
  const sim = useMemo(() => simulate(ws), [ws]);
  const hasWork = sim.connected.length > 0 || ws.pillars.length > 0
    || ws.posts.length > 0 || ws.inbox_actions.replied_ids.length > 0
    || !!ws.report.best_platform;
  const editing = ws.posts.find(p => p.id === editId) || ws.posts[0];
  useEffect(() => {
    if (actual) return;
    api('/simulators/sociallab/tasks/').then((d: any) => {
      if (d?.tasks?.length) {
        setTasks(d.tasks.map((t: any) => {
          const local = LOCAL_TASKS.find(x => x.id === t.id);
          return { ...local, ...t, starter: t.starter || local?.starter, criteria: t.criteria?.length ? t.criteria : local?.criteria };
        }));
      }
    }).catch(() => { /* local fallback tasks */ });
    if (!scenario) api('/simulators/sociallab/scenario/').then((d: any) => {
      if (d?.workspace?.accounts && !localStorage.getItem('sociallab-draft-guided')) {
        setWs(d.workspace);
      }
      if (d?.business || d?.name) setServerNote(`Scenario loaded: ${d.business || d.name}`);
    }).catch(() => { /* local seeded scenario */ });
  }, []);
  useEffect(() => {
    try { localStorage.setItem(
      scenario ? scenario.storageKey('draft') : `sociallab-draft-${mode}`,
      JSON.stringify(ws)); } catch { /* ignore */ }
  }, [ws, mode]); // eslint-disable-line
  const reportRef = useRef(scenario?.report);
  reportRef.current = scenario?.report;
  useEffect(() => {
    reportRef.current?.({ workspace: toBackend(ws),
      score: actual || hasWork ? sim.total : null });
  }, [ws]); // eslint-disable-line
  useEffect(() => {
    setVisitedViews(prev => prev.has(view) ? prev : new Set(prev).add(view));
  }, [view]);
  /* Auto-detect guide (guided only): the student performs, this reads their
     real work/interactions and ScenarioFlow ticks + advances. No checkbox.
     The guided seed alone ticks nothing: audit/read steps need the relevant
     views opened, hook captions must be written/edited by the student
     (unchanged seed captions excluded), and best-time scheduling needs 3
     posts where the seed queues only 2. */
  useEffect(() => {
    if (actual || mode !== 'guided') return;
    const connected = PLATFORM_IDS.filter(id => ws.accounts[id].connected);
    const completeWithBio = connected.filter(id =>
      ws.accounts[id].profile_complete && ws.accounts[id].bio_link.trim()).length;
    const audited = visitedViews.has('accounts') && visitedViews.has('calendar');
    // 1 Audit accounts and pillars
    const step1 = audited && connected.length >= 4 && completeWithBio >= 3
      && ws.pillars.length >= 4 && sim.pillarSum === 100;
    // 2 Create posts with hook captions (student-written/edited, quality + CTA/hook)
    const hookPosts = ws.posts.filter(p => p.caption.trim()
      && p.caption !== GUIDED_SEED_CAPTIONS[p.id]
      && captionQuality(p).score >= 70
      && /(save|comment|share|shop|tag|link in bio|watch|swipe|tell us|which|\?)/i.test(p.caption));
    const step2 = hookPosts.length >= 2;
    // 3 Schedule calendar at best times (scheduled/published at a platform's
    //    best day, within 1h of its best hour; seed alone has only 2)
    const bestTimeScheduled = ws.posts.filter(p =>
      ['scheduled', 'published'].includes(p.status)
      && p.platforms.some(id => {
        const meta = PLATFORMS[id as PlatformId];
        return !!meta && p.scheduled_day === meta.bestDay
          && Math.abs(p.scheduled_hour - meta.bestHour) <= 1;
      }));
    const step3 = bestTimeScheduled.length >= 3;
    // 4 Reply inbox within SLA (clear every non-spam item already past 4h)
    const overdue = INBOX.filter(i => i.ageH > 4 && i.sentiment !== 'spam');
    const overdueReplied = overdue.filter(i =>
      ws.inbox_actions.replied_ids.includes(i.id));
    const step4 = overdue.length > 0 && overdueReplied.length === overdue.length;
    // 5 Read analytics and competitor posts (both views opened, and the
    //    report conclusions drawn from them are correct + evidenced)
    const readBoth = visitedViews.has('analytics') && visitedViews.has('listening');
    const reportParts = [
      ws.report.best_platform === sim.bestPlatform,
      ws.report.worst_pillar === sim.worstPillar,
      ws.report.recommendation.trim().length >= 40
        && /(ethnicnest|kurtikart|sareestory|competitor|hashtag|reel|video|community|ugc|mykavyalook)/i
          .test(ws.report.recommendation),
    ];
    const step5 = readBoth && reportParts.every(Boolean);
    emitScenarioProgress({
      toolId: 'sociallab',
      stepsDone: [step1, step2, step3, step4, step5],
      detail: `Audit: ${audited ? 'Accounts + Calendar seen' : 'open Accounts, then Calendar (pillars)'}`
        + ` · ${connected.length}/5 accounts, pillars ${sim.pillarSum}%`
        + ` · hook posts you wrote/edited ${Math.min(hookPosts.length, 2)}/2`
        + ` · best-time scheduled ${Math.min(bestTimeScheduled.length, 3)}/3`
        + ` · overdue inbox replied ${overdueReplied.length}/${overdue.length}`
        + ` · Analytics + Listening ${readBoth ? 'read' : 'open both'},`
        + ` report ${reportParts.filter(Boolean).length}/3`,
    });
  }, [actual, mode, ws, sim, visitedViews]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 3400);
    return () => clearTimeout(t);
  }, [toast]);
  const upd = (fn: (w: Workspace) => void) => setWs(prev => { const w = clone(prev); fn(w); return w; });
  const switchMode = (m: Mode) => {
    if (scenario) return;
    setMode(m); setActiveTask(null); setGrade(null); setEditId('');
    setWs(loadDraft(m));
  };
  const isPassed = (t: TaskDef) => !!(t.passed || passedLocal[t.id]);
  const isUnlocked = (t: TaskDef) => t.id === 1 || isPassed(tasks.find(x => x.id === t.id - 1) || LOCAL_TASKS[t.id - 2]);
  const xpEarned = tasks.filter(isPassed).reduce((s, t) => s + t.xp, 0);
  const markPassed = (id: number) => {
    const next = { ...passedLocal, [id]: true };
    setPassedLocal(next);
    if (!scenario) try { localStorage.setItem('sociallab-passed', JSON.stringify(next)); } catch { /* ignore */ }
  };
  const startTask = (t: TaskDef) => {
    if (actual) return;
    setActiveTask(t); setGrade(null); setPublishResult(null);
    setWs(clone(t.starter)); setMode(t.id === 10 ? 'independent' : 'guided');
    setEditId(t.starter.posts[0]?.id || '');
    setView((t.section as View) || 'dashboard');
    setToast(`Task ${t.id} started — ${t.title}`);
  };
  const gradeActive = async () => {
    if (!activeTask) return;
    try {
      const r = await post('/simulators/sociallab/tasks/grade/', {
        task_id: activeTask.id, workspace: toBackend(ws),
        attempt_id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      });
      setGrade(r);
      if (r.passed) markPassed(activeTask.id);
    } catch {
      const results = activeTask.criteria.map(c => {
        const chk = localCheck(c.key, ws, sim);
        return { key: c.key, label: c.label, target: c.target, achieved: chk.achieved, met: chk.met, feedback: chk.met ? `Correct — ${chk.achieved}` : c.hint };
      });
      const score = activeTask.criteria.reduce((s, c, i) => s + (results[i].met ? c.weight : 0), 0);
      const threshold = activeTask.id === 10 ? 85 : 70;
      const criticalOk = activeTask.criteria.every((c, i) => !c.critical || results[i].met);
      const passed = score >= threshold && criticalOk && sim.crit.length === 0;
      setGrade({
        task_id: activeTask.id, score, passed,
        feedback: passed ? `Task passed — +${activeTask.xp} XP. Next task is unlocked.`
          : `Not yet (${score}/100, need ${threshold}, every critical criterion, zero critical failures).`,
        xp_earned: passed ? activeTask.xp : 0,
        next_task_id: passed && activeTask.id < 10 ? activeTask.id + 1 : null,
        criteria_results: results, critical_failures: sim.crit,
      });
      if (passed) markPassed(activeTask.id);
    }
    setView('tasks');
  };
  const runServerSim = async () => {
    try {
      const r = await post('/simulators/sociallab/simulate/', { workspace: toBackend(ws) });
      const summary = r?.summary || r?.feedback || (r?.reach30 ? `Server reach (30d): ${num(r.reach30)}` : 'Server simulation saved');
      setServerNote(String(Array.isArray(summary) ? summary.join(' · ') : summary));
      setToast('Server simulation complete');
    } catch {
      setServerNote('Local simulation shown (backend not reachable yet)');
      setToast('Local simulation shown (backend not reachable)');
    }
  };
  const updPost = (id: string, fn: (p: Post) => void) => upd(w => {
    const p = w.posts.find(x => x.id === id); if (p) fn(p);
  });
  const setStatus = (p: Post, status: string) => {
    if (status === 'published' && ws.team_mode && ['draft', 'review'].includes(p.status) && !confirmPublish) {
      setConfirmPublish(true);
      setToast('Team mode: this post has no approval yet. Click Publish again to publish anyway.');
      return;
    }
    setConfirmPublish(false);
    updPost(p.id, x => { x.status = status; });
    if (status === 'published') {
      const r = simulatePost(p, ws);
      setPublishResult({
        postId: p.id,
        text: `Published (simulated) on ${p.platforms.map(id => PLATFORMS[id as PlatformId]?.label || id).join(', ')}: `
          + `${num(r.reach)} reach · ${num(r.engagements)} engagements (${r.engRate.toFixed(1)}%) · ${num(r.linkClicks)} link clicks.`,
      });
    }
    setToast(`Post moved to ${status}`);
  };
  const newPost = () => {
    const p = blankPost(ws.pillars[0]?.name || 'Education');
    upd(w => { w.posts.push(p); });
    setEditId(p.id); setView('composer');
  };
  const pillarColor = (name: string) => {
    const i = ws.pillars.findIndex(p => p.name === name);
    return PILLAR_COLORS[(i >= 0 ? i : name.length) % PILLAR_COLORS.length];
  };
  const toggle = (label: string, value: boolean, onChange: (v: boolean) => void, help?: string) => (
    <label className="sl-toggle">
      <input type="checkbox" checked={value} onChange={e => onChange(e.target.checked)} />
      <span><strong>{label}</strong>{help && <small>{help}</small>}</span>
    </label>
  );
  const kpi = (label: string, value: string, sub?: string, warn = false) => (
    <div className={`sl-kpi${warn ? ' warn' : ''}`} key={label}>
      <small>{label}</small><strong>{value}</strong>{sub && <span>{sub}</span>}
    </div>
  );
  const bar = (label: string, pct: number, right: string, color = '#0f766e') => (
    <div className="sl-bar-row" key={label}>
      <span>{label}</span>
      <div className="sl-bar"><i style={{ width: `${Math.min(100, Math.max(0, pct))}%`, background: color }} /></div>
      <strong>{right}</strong>
    </div>
  );
  /* 30-day deterministic reach series for the dashboard chart */
  const series = Array.from({ length: 30 }, (_, i) =>
    Math.round((4200 + i * 95 + Math.sin(i / 3.1) * 900 + (i % 7 === 2 ? 1600 : 0))
      * (0.35 + 0.65 * sim.connected.length / 5) + sim.reach30 / 900));
  const chartMax = Math.max(...series);
  const chartPts = series.map((v, i) => `${(i / 29) * 560 + 20},${150 - (v / chartMax) * 125}`).join(' ');
  return (
    <div className="sociallab">
      <div className="sl-topbar">
        <div className="sl-brand">
          <div className="sl-logo">S</div>
          <div><strong>SocialLab Simulator</strong><small>Social Media Management · {scenario
            ? `${scenario.business.name} · ${scenario.business.city} · ${scenario.business.category}`
            : 'Kavya Clothing (fictional)'}</small></div>
          <span className="sl-sim-pill">SIMULATED — no real posts are published</span>
        </div>
        <div className="sl-topbar-right">
          {!actual && <span className="sl-xp">{xpEarned} / 870 XP</span>}
          {!scenario && <div className="sl-mode">
            <button className={mode === 'guided' ? 'on' : ''} onClick={() => switchMode('guided')}>Guided</button>
            <button className={mode === 'independent' ? 'on' : ''} onClick={() => switchMode('independent')}>Independent</button>
          </div>}
        </div>
      </div>
      <div className="sl-layout">
        <nav className="sl-nav sl-right-panel" aria-label="Section navigation">
          <div className="sl-nav-label">Menu</div>
          <div className="sl-menu-list">
            {VIEWS.filter(v => !actual || v.id !== 'tasks').map(v => (
              <button key={v.id} type="button" className={view === v.id ? 'on' : ''} aria-current={view === v.id ? 'page' : undefined} onClick={() => setView(v.id)}>{v.label}</button>
            ))}
          </div>
          {!actual && <div className="sl-nav-score">
            <small>Rubric score</small><strong>{hasWork ? `${sim.total}/100` : '—'}</strong>
            <div className="sl-bar"><i style={{ width: `${hasWork ? sim.total : 0}%` }} /></div>
            <small>{sim.crit.length ? `${sim.crit.length} critical failure(s)` : sim.mastery ? 'Mastery ✓' : 'Mastery needs 70+ & zero criticals'}</small>
            {Object.entries(sim.parts).map(([k, v]) => (
              <small key={k}>{k}: {Math.round(v)}/{sim.max[k]}</small>
            ))}
          </div>}
        </nav>
        <main className="sl-main">
          {toast && <div className="sl-toast">{toast}</div>}
          {activeTask && (
            <section className="sl-card sl-task-panel">
              <div className="sl-row-between">
                <h3>Task {activeTask.id}: {activeTask.title} <span className="sl-chip">+{activeTask.xp} XP</span></h3>
                <div>
                  <button className="sl-btn ghost" onClick={() => { setActiveTask(null); setGrade(null); }}>Exit task</button>
                  <button className="sl-btn primary" onClick={gradeActive}>Grade my work</button>
                </div>
              </div>
              <p><strong>Client brief — {activeTask.client}:</strong> {activeTask.brief}</p>
              <ul className="sl-checklist">
                {activeTask.criteria.map(c => {
                  const chk = localCheck(c.key, ws, sim);
                  return (
                    <li key={c.key} className={chk.met ? 'met' : ''}>
                      <span>{chk.met ? '✓' : '○'}</span> {c.label}
                      <small> target {c.target} · now {chk.achieved}</small>
                      <button className="sl-link" onClick={() => setView(c.section as View)}>Go to {c.section}</button>
                      {!chk.met && mode === 'guided' && <em> Hint: {c.hint}</em>}
                    </li>
                  );
                })}
              </ul>
              {sim.crit.length > 0 && <div className="sl-alert">⚠ Critical: {sim.crit.map(c => c.label).join(' · ')}</div>}
            </section>
          )}
          {view === 'dashboard' && (
            <>
              <h2>Dashboard — last 30 days (simulated)</h2>
              <div className="sl-kpis">
                {kpi('Followers (connected)', num(sim.followers), `${sim.connected.length}/5 accounts connected`, sim.connected.length < 4)}
                {kpi('Reach (30d)', hasWork ? num(sim.reach30) : '0', 'unique people who saw posts')}
                {kpi('Engagement rate', hasWork ? sim.engRate.toFixed(1) + '%' : '0%', 'engagements ÷ reach · healthy 3–7%')}
                {kpi('Link clicks', hasWork ? num(sim.linkClicks) : '0', 'bio link + first comments')}
                {kpi('Profile visits', hasWork ? num(sim.profileVisits) : '0', 'people checking the profile')}
                {kpi('Posts in queue', String(ws.posts.filter(p => ['approved', 'scheduled'].includes(p.status)).length), `${ws.plan_30d.posts_per_week}/week planned`)}
              </div>
              <div className="sl-grid2">
                <section className="sl-card">
                  <h3>Followers by platform</h3>
                  {PLATFORM_IDS.map(id => bar(
                    `${PLATFORMS[id].label}${ws.accounts[id].connected ? '' : ' (not connected)'}`,
                    PLATFORMS[id].followers / 130,
                    num(PLATFORMS[id].followers),
                    ws.accounts[id].connected ? PLATFORMS[id].color : '#c9c2d4',
                  ))}
                  <h3>Content pillars</h3>
                  {ws.pillars.length ? ws.pillars.map(p => bar(p.name, p.share_pct * 2.4, `${p.share_pct}%`, pillarColor(p.name)))
                    : <p className="sl-muted">No pillars yet — add them in Calendar.</p>}
                  <small className={sim.pillarSum === 100 ? 'sl-ok-text' : 'sl-warn'}>
                    Total {sim.pillarSum}% {sim.pillarSum === 100 ? '✓' : '— must total 100%'}
                  </small>
                </section>
                <section className="sl-card">
                  <h3>Reach — 30 days</h3>
                  <svg viewBox="0 0 600 170" className="sl-chart" role="img" aria-label="30 day reach chart">
                    <polygon points={`20,150 ${chartPts} 580,150`} fill="#0f766e22" />
                    <polyline points={chartPts} fill="none" stroke="#0f766e" strokeWidth="2.5" />
                    {series.map((v, i) => i % 7 === 2 && (
                      <circle key={i} cx={(i / 29) * 560 + 20} cy={150 - (v / chartMax) * 125} r="3.5" fill="#e05252" />
                    ))}
                    <text x="20" y="166">30 days ago</text><text x="520" y="166">today</text>
                  </svg>
                  <small className="sl-muted">Red dots = reel days. Short video spikes reach; consistency keeps it.</small>
                  {sim.best && (
                    <>
                      <h3>Best post in your plan</h3>
                      <p><strong>{sim.best.post.caption.slice(0, 90)}…</strong></p>
                      <p className="sl-muted">{num(sim.best.reach)} predicted reach · {num(sim.best.engagements)} engagements
                        · {sim.best.post.media_type} · {sim.best.post.pillar} · {sim.best.post.status}</p>
                    </>
                  )}
                </section>
              </div>
              <section className="sl-card">
                {!actual && <><h3>Coach feedback</h3>
                {sim.feedback.length
                  ? <ul className="sl-list">{sim.feedback.map((f, i) => <li key={i}>{f}</li>)}</ul>
                  : <p className="sl-ok-text">No warnings — accounts, pillars, media mix, inbox and pace all look healthy.</p>}</>}
                {serverNote && <p className="sl-muted">{serverNote}</p>}
                <button className="sl-btn primary" onClick={runServerSim}>Run simulation</button>
                {!actual && <button className="sl-btn" onClick={() => setView('tasks')}>Open 10 student tasks</button>}
                <button className="sl-btn" onClick={newPost}>+ New post</button>
              </section>
            </>
          )}
          {view === 'accounts' && (
            <>
              <h2>Accounts</h2>
              <p className="sl-muted">Connect each platform, complete the profile and add the shop bio link. Platform names are text labels in this simulator — no real logins.</p>
              <div className="sl-grid2">
                {PLATFORM_IDS.map(id => {
                  const meta = PLATFORMS[id]; const acc = ws.accounts[id];
                  return (
                    <section className="sl-card" key={id}>
                      <div className="sl-row-between">
                        <h3><span className="sl-dot" style={{ background: meta.color }} /> {meta.label}</h3>
                        <span className={`sl-badge ${acc.connected ? 'green' : 'grey'}`}>{acc.connected ? 'Connected' : 'Not connected'}</span>
                      </div>
                      <p className="sl-muted">{num(meta.followers)} followers · {(meta.engRate * 100).toFixed(1)}% avg engagement
                        · best {meta.bestDay} {meta.bestHour}:00</p>
                      <p className="sl-muted">{meta.format}</p>
                      <label>Handle
                        <input value={acc.handle} onChange={e => upd(w => { w.accounts[id].handle = e.target.value; })} />
                      </label>
                      <label>Bio link <small>(where posts send shoppers)</small>
                        <input value={acc.bio_link} placeholder="kavyaclothing.example.in/shop"
                          onChange={e => upd(w => { w.accounts[id].bio_link = e.target.value; })} />
                      </label>
                      {toggle('Profile complete (photo, bio, category, contact)', acc.profile_complete,
                        v => upd(w => { w.accounts[id].profile_complete = v; }))}
                      <button className={`sl-btn ${acc.connected ? '' : 'primary'}`}
                        onClick={() => upd(w => { w.accounts[id].connected = !w.accounts[id].connected; })}>
                        {acc.connected ? 'Disconnect' : `Connect ${meta.label} (simulated)`}
                      </button>
                    </section>
                  );
                })}
              </div>
            </>
          )}
          {view === 'composer' && (
            <>
              <h2>Composer</h2>
              <div className="sl-chips">
                {ws.posts.map(p => (
                  <button key={p.id} className={`sl-chip-btn ${editing?.id === p.id ? 'on' : ''}`}
                    onClick={() => { setEditId(p.id); setConfirmPublish(false); }}>
                    {(p.caption || 'Untitled draft').slice(0, 26)} · {p.status}
                  </button>
                ))}
                <button className="sl-chip-btn" onClick={newPost}>+ New post</button>
              </div>
              {!editing && <section className="sl-card"><p>No posts yet.</p>
                <button className="sl-btn primary" onClick={newPost}>Create your first post</button></section>}
              {editing && (() => {
                const p = editing;
                const cq = captionQuality(p);
                const warnings = postWarnings(p);
                const result = simulatePost(p, ws);
                const ideas = actual ? [] : [...(HASHTAG_IDEAS[p.pillar] || []), ...HASHTAG_IDEAS.default]
                  .filter((t, i, a) => a.indexOf(t) === i);
                const previewMeta = PLATFORMS[previewPlatform];
                return (
                  <div className="sl-grid2">
                    <section className="sl-card">
                      <div className="sl-row-between">
                        <h3>Edit post</h3>
                        <span className={`sl-badge st-${p.status}`}>{p.status}</span>
                      </div>
                      <label>Caption <small>({p.caption.length} chars · quality {cq.score}/100)</small>
                        <textarea rows={4} value={p.caption}
                          placeholder="Hook first line… value… call to action (save / comment / shop)"
                          onChange={e => updPost(p.id, x => { x.caption = e.target.value; })} />
                      </label>
                      {cq.issues.map((i, ix) => <p className="sl-warn" key={ix}>• {i}</p>)}
                      <label>Hashtags <small>({p.hashtags.length} — aim 3–10; click a suggestion to add)</small></label>
                      <div className="sl-chips">
                        {p.hashtags.map(t => (
                          <button key={t} className="sl-chip-btn on" title="Click to remove"
                            onClick={() => updPost(p.id, x => { x.hashtags = x.hashtags.filter(h => h !== t); })}>{t} ×</button>
                        ))}
                        {ideas.filter(t => !p.hashtags.includes(t)).map(t => (
                          <button key={t} className="sl-chip-btn"
                            onClick={() => updPost(p.id, x => { x.hashtags.push(t); })}>+ {t}</button>
                        ))}
                      </div>
                      <label>First comment <small>(shop link lives here on Instagram)</small>
                        <input value={p.first_comment} placeholder="Shop link in bio — kurtis from ₹999"
                          onChange={e => updPost(p.id, x => { x.first_comment = e.target.value; })} />
                      </label>
                      <div className="sl-grid2 tight">
                        <label>Media type
                          <select value={p.media_type} onChange={e => updPost(p.id, x => { x.media_type = e.target.value; })}>
                            {MEDIA_TYPES.map(m => <option key={m} value={m}>{m}</option>)}
                          </select>
                        </label>
                        <label>Content pillar
                          <select value={p.pillar} onChange={e => updPost(p.id, x => { x.pillar = e.target.value; })}>
                            {(ws.pillars.length ? ws.pillars.map(x => x.name) : ['Education']).map(n =>
                              <option key={n} value={n}>{n}</option>)}
                          </select>
                        </label>
                        <label>Scheduled day
                          <select value={p.scheduled_day} onChange={e => updPost(p.id, x => { x.scheduled_day = e.target.value; })}>
                            {DAYS.map(d => <option key={d} value={d}>{d}</option>)}
                          </select>
                        </label>
                        <label>Scheduled hour (0–23)
                          <input type="number" min={0} max={23} value={p.scheduled_hour}
                            onChange={e => updPost(p.id, x => { x.scheduled_hour = Math.max(0, Math.min(23, Number(e.target.value) || 0)); })} />
                        </label>
                      </div>
                      <button className="sl-btn" onClick={() => {
                        const firstPlat = PLATFORMS[(p.platforms[0] as PlatformId) || 'instagram'];
                        updPost(p.id, x => { x.scheduled_day = firstPlat.bestDay; x.scheduled_hour = firstPlat.bestHour; });
                        setToast(`Best time applied: ${firstPlat.bestDay} ${firstPlat.bestHour}:00 for ${firstPlat.label}`);
                      }}>Use best-time suggestion</button>
                      <h3>Publish to</h3>
                      {PLATFORM_IDS.map(id => {
                        const meta = PLATFORMS[id];
                        const used = p.caption.length + p.hashtags.join(' ').length;
                        return (
                          <label className="sl-toggle" key={id}>
                            <input type="checkbox" checked={p.platforms.includes(id)}
                              onChange={e => updPost(p.id, x => {
                                x.platforms = e.target.checked
                                  ? [...x.platforms, id] : x.platforms.filter(y => y !== id);
                              })} />
                            <span><strong>{meta.label}</strong>
                              <small>{used}/{meta.charLimit} chars{used > meta.charLimit ? ' — OVER LIMIT' : ''}
                                {ws.accounts[id].connected ? '' : ' · account not connected'}</small></span>
                          </label>
                        );
                      })}
                      {toggle('Adapted per platform (length / hashtags / CTA adjusted)', p.adapted_per_platform,
                        v => updPost(p.id, x => { x.adapted_per_platform = v; }))}
                      {toggle('Uses copyrighted media (music / photos I do not own)', p.copyrighted_media,
                        v => updPost(p.id, x => { x.copyrighted_media = v; }),
                        'Copyrighted media can be muted, removed or strike the account')}
                      {warnings.length > 0 && (
                        <div className="sl-alert">⚠ {warnings.join(' · ')}</div>
                      )}
                      <h3>Approval workflow</h3>
                      <p className="sl-muted">draft → review → approved → scheduled → published
                        {ws.team_mode ? ' · Team mode ON: publishing without approval warns first.' : ''}</p>
                      {toggle('Team mode (posts need approval before publishing)', ws.team_mode,
                        v => upd(w => { w.team_mode = v; }))}
                      <div>
                        <button className="sl-btn" onClick={() => setStatus(p, 'draft')}>Save draft</button>
                        <button className="sl-btn" onClick={() => setStatus(p, 'review')}>Send for review</button>
                        <button className="sl-btn" onClick={() => setStatus(p, 'approved')}>Approve</button>
                        <button className="sl-btn" onClick={() => setStatus(p, 'scheduled')}>Schedule</button>
                        <button className="sl-btn primary" onClick={() => setStatus(p, 'published')}>
                          {confirmPublish && ws.team_mode && ['draft', 'review'].includes(p.status)
                            ? 'Publish anyway (no approval)' : 'Publish now (simulate)'}
                        </button>
                        <button className="sl-btn ghost" onClick={() => {
                          upd(w => { w.posts = w.posts.filter(x => x.id !== p.id); }); setEditId('');
                        }}>Delete post</button>
                      </div>
                      {publishResult?.postId === p.id && <div className="sl-ok">{publishResult.text}</div>}
                      <p className="sl-muted">Predicted: {num(result.reach)} reach · {num(result.engagements)} engagements
                        ({result.engRate.toFixed(1)}%) · {num(result.linkClicks)} link clicks</p>
                    </section>
                    <section className="sl-card">
                      <h3>Per-platform preview</h3>
                      <div className="sl-chips">
                        {PLATFORM_IDS.map(id => (
                          <button key={id} className={`sl-chip-btn ${previewPlatform === id ? 'on' : ''}`}
                            onClick={() => setPreviewPlatform(id)}>{PLATFORMS[id].label}</button>
                        ))}
                      </div>
                      <div className="sl-preview">
                        <div className="sl-preview-head">
                          <span className="sl-avatar">K</span>
                          <div><strong>{ws.accounts[previewPlatform].handle || 'Kavya Clothing'}</strong>
                            <small>{previewMeta.label} · {p.scheduled_day} {p.scheduled_hour}:00 · simulated preview</small></div>
                        </div>
                        <div className="sl-preview-media" style={{ borderColor: pillarColor(p.pillar) }}>
                          {p.media_type === 'text' ? 'Text post' : `${p.media_type} · ${p.pillar}`}
                          <small>{previewMeta.format}</small>
                        </div>
                        <p>{previewPlatform === 'x'
                          ? (p.caption + ' ' + p.hashtags.slice(0, 2).join(' ')).slice(0, 280)
                          : p.caption || 'Your caption will appear here…'}</p>
                        {previewPlatform !== 'x' && p.hashtags.length > 0 &&
                          <p className="sl-hashtags">{p.hashtags.join(' ')}</p>}
                        {p.first_comment && <p className="sl-muted">First comment: {p.first_comment}</p>}
                        <p className="sl-muted">
                          {p.caption.length + p.hashtags.join(' ').length}/{previewMeta.charLimit} characters
                          {p.platforms.includes(previewPlatform) ? '' : ' · not selected for this post'}
                        </p>
                      </div>
                      <h3>Format rules that matter</h3>
                      <ul className="sl-list">
                        <li>X: 280 characters, 1–2 hashtags.</li>
                        <li>YouTube: video/Shorts only. Instagram: reel/carousel beats text.</li>
                        <li>Instagram caption links are not clickable — bio link + first comment.</li>
                        <li>Adapt copy per platform; identical pasting underperforms.</li>
                      </ul>
                    </section>
                  </div>
                );
              })()}
            </>
          )}
          {view === 'calendar' && (
            <>
              <h2>Content calendar</h2>
              <section className="sl-card">
                <div className="sl-row-between">
                  <h3>Content pillars</h3>
                  <span className={sim.pillarSum === 100 ? 'sl-ok-text' : 'sl-warn'}>
                    Total {sim.pillarSum}%{sim.pillarSum === 100 ? ' ✓' : ' — must total 100%'}
                  </span>
                </div>
                {ws.pillars.map((pillar, i) => (
                  <div className="sl-pillar-row" key={i}>
                    <span className="sl-dot" style={{ background: PILLAR_COLORS[i % PILLAR_COLORS.length] }} />
                    <input value={pillar.name} aria-label="Pillar name"
                      onChange={e => upd(w => { w.pillars[i].name = e.target.value; })} />
                    <input type="number" min={0} max={100} value={pillar.share_pct} aria-label="Share percent"
                      onChange={e => upd(w => { w.pillars[i].share_pct = Math.max(0, Math.min(100, Number(e.target.value) || 0)); })} />
                    <span>%</span>
                    <button className="sl-btn ghost" onClick={() => upd(w => { w.pillars.splice(i, 1); })}>Remove</button>
                  </div>
                ))}
                <button className="sl-btn" onClick={() => upd(w => { w.pillars.push({ name: 'New pillar', share_pct: 0 }); })}>
                  + Add pillar</button>
                <label>30-day plan — posts per week
                  <input type="number" min={1} max={21} value={ws.plan_30d.posts_per_week}
                    onChange={e => upd(w => { w.plan_30d.posts_per_week = Math.max(1, Math.min(21, Number(e.target.value) || 1)); })} />
                  <small>≈ {ws.plan_30d.posts_per_week * 4} posts in 30 days · competitors post 4–7/week</small>
                </label>
              </section>
              <div className="sl-week">
                {DAYS.map(day => (
                  <div className="sl-day" key={day}>
                    <h4>{day.slice(0, 3)}</h4>
                    {ws.posts.filter(p => p.scheduled_day === day)
                      .sort((a, b) => a.scheduled_hour - b.scheduled_hour)
                      .map(p => (
                        <div className="sl-cal-post" key={p.id}
                          style={{ borderLeftColor: pillarColor(p.pillar) }}>
                          <strong>{p.scheduled_hour}:00</strong>
                          <p>{(p.caption || 'Untitled').slice(0, 60)}</p>
                          <small>{p.pillar} · {p.media_type} · {p.platforms.map(id => PLATFORMS[id as PlatformId]?.label || id).join(', ')}</small>
                          <span className={`sl-badge st-${p.status}`}>{p.status}</span>
                          <div className="sl-cal-actions">
                            <button title="Move one day earlier" onClick={() => updPost(p.id, x => {
                              x.scheduled_day = DAYS[(DAYS.indexOf(x.scheduled_day) + 6) % 7];
                            })}>− day</button>
                            <button title="Move one day later" onClick={() => updPost(p.id, x => {
                              x.scheduled_day = DAYS[(DAYS.indexOf(x.scheduled_day) + 1) % 7];
                            })}>+ day</button>
                            <button onClick={() => { setEditId(p.id); setView('composer'); }}>Edit</button>
                          </div>
                        </div>
                      ))}
                    {!ws.posts.some(p => p.scheduled_day === day) && <small className="sl-muted">No posts</small>}
                  </div>
                ))}
              </div>
              <section className="sl-card">
                <div className="sl-row-between"><h3>Queue (all posts)</h3>
                  <button className="sl-btn primary" onClick={newPost}>+ New post</button></div>
                {ws.posts.length === 0 && <p className="sl-muted">Queue is empty — create a post in Composer.</p>}
                <table className="sl-table">
                  <thead><tr><th>When</th><th>Post</th><th>Pillar</th><th>Platforms</th><th>Status</th><th>Next step</th></tr></thead>
                  <tbody>
                    {[...ws.posts].sort((a, b) => DAYS.indexOf(a.scheduled_day) - DAYS.indexOf(b.scheduled_day)
                      || a.scheduled_hour - b.scheduled_hour).map(p => {
                      const next = STATUSES[STATUSES.indexOf(p.status) + 1];
                      return (
                        <tr key={p.id}>
                          <td>{p.scheduled_day.slice(0, 3)} {p.scheduled_hour}:00</td>
                          <td>{(p.caption || 'Untitled').slice(0, 48)}</td>
                          <td><span className="sl-dot" style={{ background: pillarColor(p.pillar) }} /> {p.pillar}</td>
                          <td>{p.platforms.map(id => PLATFORMS[id as PlatformId]?.label || id).join(', ')}</td>
                          <td><span className={`sl-badge st-${p.status}`}>{p.status}</span></td>
                          <td>{next
                            ? <button className="sl-btn ghost" onClick={() => setStatus(p, next)}>→ {next}</button>
                            : 'Done'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </section>
            </>
          )}
          {view === 'inbox' && (
            <>
              <h2>Social inbox</h2>
              <p className="sl-muted">SLA: reply within 4 hours. Negative messages first, spam hidden, order issues assigned to support.</p>
              <div className="sl-chips">
                {[['all', 'All'], ['comment', 'Comments'], ['dm', 'DMs'], ['spam', 'Spam'], ['unreplied', 'Unreplied']]
                  .map(([id, label]) => (
                    <button key={id} className={`sl-chip-btn ${inboxFilter === id ? 'on' : ''}`}
                      onClick={() => setInboxFilter(id)}>{label}</button>
                  ))}
              </div>
              {INBOX.filter(i => inboxFilter === 'all' ? true
                : inboxFilter === 'unreplied' ? !ws.inbox_actions.replied_ids.includes(i.id)
                  && !ws.inbox_actions.hidden_spam_ids.includes(i.id)
                : inboxFilter === 'spam' ? i.sentiment === 'spam' : i.kind === inboxFilter)
                .map(item => {
                  const replied = ws.inbox_actions.replied_ids.includes(item.id);
                  const hidden = ws.inbox_actions.hidden_spam_ids.includes(item.id);
                  const assigned = ws.inbox_actions.assigned_ids.includes(item.id);
                  const sla = replied || hidden ? ['Done', 'green']
                    : item.ageH > 4 ? ['SLA breached', 'red']
                    : item.ageH > 1 ? ['Due soon', 'amber'] : ['Within SLA', 'green'];
                  return (
                    <section className={`sl-card sl-inbox-item ${hidden ? 'hidden-item' : ''}`} key={item.id}>
                      <div className="sl-row-between">
                        <strong>{item.author} <small className="sl-muted">
                          {PLATFORMS[item.platform].label} · {item.kind === 'dm' ? 'DM' : 'Comment'} · {item.ageH}h ago</small></strong>
                        <span>
                          <span className={`sl-badge sent-${item.sentiment}`}>{item.sentiment}</span>{' '}
                          <span className={`sl-badge ${sla[1]}`}>{sla[0]}</span>
                          {assigned && <> <span className="sl-badge grey">assigned</span></>}
                        </span>
                      </div>
                      <p>{hidden ? '(hidden as spam)' : item.text}</p>
                      {!hidden && (
                        <>
                          <div className="sl-reply-row">
                            <input placeholder={replied ? 'Replied ✓ — add a follow-up…' : 'Write a reply…'}
                              value={replyDrafts[item.id] || ''}
                              onChange={e => setReplyDrafts({ ...replyDrafts, [item.id]: e.target.value })} />
                            <button className="sl-btn primary" onClick={() => {
                              if (!(replyDrafts[item.id] || '').trim()) { setToast('Write a reply first'); return; }
                              upd(w => {
                                if (!w.inbox_actions.replied_ids.includes(item.id))
                                  w.inbox_actions.replied_ids.push(item.id);
                              });
                              setReplyDrafts({ ...replyDrafts, [item.id]: '' });
                              setToast(`Replied to ${item.author} (simulated)`);
                            }}>Reply</button>
                            <button className="sl-btn" disabled={assigned} onClick={() => upd(w => {
                              if (!w.inbox_actions.assigned_ids.includes(item.id))
                                w.inbox_actions.assigned_ids.push(item.id);
                            })}>{assigned ? 'Assigned' : 'Assign to support'}</button>
                            {item.sentiment === 'spam' && (
                              <button className="sl-btn" onClick={() => upd(w => {
                                if (!w.inbox_actions.hidden_spam_ids.includes(item.id))
                                  w.inbox_actions.hidden_spam_ids.push(item.id);
                              })}>Hide spam</button>
                            )}
                          </div>
                          {item.sentiment !== 'spam' && (
                            <button className="sl-link" onClick={() => upd(w => {
                              if (!w.inbox_actions.hidden_spam_ids.includes(item.id))
                                w.inbox_actions.hidden_spam_ids.push(item.id);
                            })}>Hide as spam</button>
                          )}
                        </>
                      )}
                    </section>
                  );
                })}
              <p className="sl-muted">{ws.inbox_actions.replied_ids.length} replied · {ws.inbox_actions.hidden_spam_ids.length} spam hidden
                · {ws.inbox_actions.assigned_ids.length} assigned</p>
            </>
          )}
          {view === 'listening' && (
            <>
              <h2>Listening & competitors</h2>
              <div className="sl-grid2">
                <section className="sl-card">
                  <h3>Mentions of Kavya Clothing</h3>
                  {MENTIONS.map(m => (
                    <div className="sl-mention" key={m.id}>
                      <div className="sl-row-between">
                        <strong>{m.author}</strong>
                        <span className={`sl-badge sent-${m.sentiment}`}>{m.sentiment}</span>
                      </div>
                      <p>{m.text}</p>
                      <small className="sl-muted">{PLATFORMS[m.platform as PlatformId].label} · {num(m.reach)} reach</small>
                    </div>
                  ))}
                </section>
                <section className="sl-card">
                  <h3>Hashtag trends</h3>
                  <table className="sl-table">
                    <thead><tr><th>Hashtag</th><th>Posts</th><th>Growth</th><th>Sentiment</th></tr></thead>
                    <tbody>
                      {HASHTAG_TRENDS.map(h => (
                        <tr key={h.tag}><td>{h.tag}</td><td>{num(h.posts)}</td><td>{h.growth}</td>
                          <td><span className={`sl-badge sent-${h.sentiment}`}>{h.sentiment}</span></td></tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="sl-muted">Your branded tag #MyKavyaLook is growing fastest (+18%) —
                    UGC/community content feeds it. #FestiveOffer is falling: offer fatigue.</p>
                  <button className="sl-btn" onClick={() => {
                    upd(w => {
                      w.report.recommendation = 'Grow #MyKavyaLook community/UGC reels (competitor SareeStory wins on live + UGC) and cut repetitive offer posts.';
                    });
                    setToast('Recommendation drafted in Analytics report — edit it there');
                  }}>Draft recommendation from this evidence</button>
                </section>
              </div>
              <section className="sl-card">
                <h3>Competitor table (fictional competitors)</h3>
                <table className="sl-table">
                  <thead><tr><th>Brand</th><th>Followers</th><th>Posts/week</th><th>Engagement</th><th>Top format</th><th>Share of voice</th></tr></thead>
                  <tbody>
                    {COMPETITORS.map(c => (
                      <tr key={c.name} className={c.name.includes('(you)') ? 'you' : ''}>
                        <td>{c.name}</td><td>{num(c.followers)}</td><td>{c.postsPerWeek}</td>
                        <td>{c.engRate}%</td><td>{c.topFormat}</td>
                        <td><div className="sl-bar inline"><i style={{ width: `${c.sov * 2.4}%` }} /></div> {c.sov}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="sl-muted">You have the followers but the lowest share of voice — you post 3/week
                  while EthnicNest posts 7/week. Pace + reels + community is the gap to close.</p>
              </section>
            </>
          )}
          {view === 'analytics' && (() => {
            const rows = [
              ...PUBLISHED_SEED.map(r => ({ ...r, rate: r.engagements / r.reach * 100 })),
              ...sim.postResults.filter(r => r.post.status === 'published').map(r => ({
                id: r.post.id, caption: r.post.caption, platform: r.post.platforms[0] || 'instagram',
                pillar: r.post.pillar, media: r.post.media_type, reach: r.reach,
                engagements: r.engagements, rate: r.engRate,
              })),
            ].sort((a, b) => b[sortKey] - a[sortKey]);
            const hours = [6, 9, 12, 15, 18, 20, 22];
            const heat = (d: number, h: number) => {
              const peak = h === 19 || h === 20 ? 0.95 : h === 12 || h === 18 ? 0.75 : h === 9 ? 0.6 : 0.35;
              const weekend = d >= 5 ? 1.15 : 1;
              return Math.min(1, peak * weekend * (0.8 + ((d * 7 + h) % 5) * 0.08));
            };
            return (
              <>
                <h2>Analytics</h2>
                <p className="sl-muted">Published history to analyse — existing account data, not results from your work yet.</p>
                <div className="sl-kpis">
                  {kpi('Engagement rate', sim.engRate.toFixed(1) + '%', 'use this in your report below')}
                  {kpi('Reach (30d)', num(sim.reach30), 'all connected platforms')}
                  {kpi('Link clicks', num(sim.linkClicks), 'shop visits from social')}
                  {kpi('Profile visits', num(sim.profileVisits), 'discovery → profile')}
                </div>
                <section className="sl-card">
                  <h3>Post performance <small className="sl-muted">(click Reach / Engagements / Rate to sort)</small></h3>
                  <table className="sl-table">
                    <thead><tr>
                      <th>Post</th><th>Platform</th><th>Pillar</th><th>Media</th>
                      <th><button className="sl-link" onClick={() => setSortKey('reach')}>Reach {sortKey === 'reach' ? '↓' : ''}</button></th>
                      <th><button className="sl-link" onClick={() => setSortKey('engagements')}>Engagements {sortKey === 'engagements' ? '↓' : ''}</button></th>
                      <th><button className="sl-link" onClick={() => setSortKey('rate')}>Rate {sortKey === 'rate' ? '↓' : ''}</button></th>
                    </tr></thead>
                    <tbody>
                      {rows.map(r => (
                        <tr key={r.id}>
                          <td>{r.caption.slice(0, 52)}</td>
                          <td>{PLATFORMS[r.platform as PlatformId]?.label || r.platform}</td>
                          <td>{r.pillar}</td><td>{r.media}</td>
                          <td>{num(r.reach)}</td><td>{num(r.engagements)}</td><td>{r.rate.toFixed(1)}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>
                <div className="sl-grid2">
                  <section className="sl-card">
                    <h3>Pillar performance (engagement rate)</h3>
                    {Object.entries(PILLAR_PERF).sort((a, b) => b[1] - a[1])
                      .map(([name, rate]) => bar(name, rate * 13, rate.toFixed(1) + '%', pillarColor(name)))}
                    <h3>Platform engagement</h3>
                    {PLATFORM_IDS.map(id => bar(PLATFORMS[id].label, PLATFORMS[id].engRate * 1400,
                      (PLATFORMS[id].engRate * 100).toFixed(1) + '%', PLATFORMS[id].color))}
                    <h3>Follower growth (12 weeks)</h3>
                    <div className="sl-growth">
                      {Array.from({ length: 12 }, (_, i) => (
                        <div key={i} className="sl-growth-col">
                          <i style={{ height: `${28 + i * 6 + (i % 3) * 5}%` }} />
                          <small>W{i + 1}</small>
                        </div>
                      ))}
                    </div>
                  </section>
                  <section className="sl-card">
                    <h3>Audience demographics</h3>
                    <h4>Age</h4>
                    {DEMOGRAPHICS.age.map(([label, pct]) => bar(label, pct * 2.2, pct + '%'))}
                    <h4>Top cities</h4>
                    {DEMOGRAPHICS.city.map(([label, pct]) => bar(label, pct * 2.2, pct + '%', '#e05252'))}
                    <h3>When followers are active</h3>
                    <table className="sl-heat">
                      <thead><tr><th></th>{hours.map(h => <th key={h}>{h}:00</th>)}</tr></thead>
                      <tbody>
                        {DAYS.map((day, d) => (
                          <tr key={day}><td>{day.slice(0, 3)}</td>
                            {hours.map(h => (
                              <td key={h} title={`${day} ${h}:00`}
                                style={{ background: `rgba(15,118,110,${heat(d, h).toFixed(2)})` }} />
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <small className="sl-muted">Darker = more active. Evenings (18–20) and weekends peak for this audience.</small>
                  </section>
                </div>
                <section className="sl-card">
                  <h3>Monthly report</h3>
                  <div className="sl-grid2 tight">
                    <label>Best platform
                      <select value={ws.report.best_platform}
                        onChange={e => upd(w => { w.report.best_platform = e.target.value; })}>
                        <option value="">— choose —</option>
                        {PLATFORM_IDS.map(id => <option key={id} value={id}>{PLATFORMS[id].label}</option>)}
                      </select>
                    </label>
                    <label>Weakest pillar
                      <select value={ws.report.worst_pillar}
                        onChange={e => upd(w => { w.report.worst_pillar = e.target.value; })}>
                        <option value="">— choose —</option>
                        {Object.keys(PILLAR_PERF).map(n => <option key={n} value={n}>{n}</option>)}
                      </select>
                    </label>
                    <label>Engagement rate % {!actual && <small>(simulated: {sim.engRate.toFixed(1)}%)</small>}
                      <input type="number" step="0.1" value={ws.report.engagement_rate_pct || ''}
                        onChange={e => upd(w => { w.report.engagement_rate_pct = Number(e.target.value) || 0; })} />
                    </label>
                    {!actual && <div>
                      <button className="sl-btn" onClick={() => upd(w => {
                        w.report.engagement_rate_pct = Math.round(sim.engRate * 10) / 10;
                      })}>Fill from simulation</button>
                    </div>}
                  </div>
                  <label>Recommendation <small>(use listening evidence: competitor, hashtag, format)</small>
                    <textarea rows={3} value={ws.report.recommendation}
                      placeholder="e.g. Post 5×/week with more community reels…"
                      onChange={e => upd(w => { w.report.recommendation = e.target.value; })} />
                  </label>
                </section>
              </>
            );
          })()}
          {view === 'tasks' && (
            <>
              <h2>Student tasks — 10 missions, 870 XP</h2>
              <p className="sl-muted">Tasks unlock in order. Guided mode shows hints; the capstone is independent.
                Guided and independent drafts are saved separately in this browser.</p>
              {grade && (
                <section className={`sl-card ${grade.passed ? 'sl-pass' : 'sl-fail'}`}>
                  <h3>{grade.passed ? '✓ Passed' : 'Not yet'} — Task {grade.task_id}: {grade.score}/100
                    {grade.xp_earned ? ` · +${grade.xp_earned} XP` : ''}</h3>
                  <p>{grade.feedback}</p>
                  <table className="sl-table">
                    <thead><tr><th>Criterion</th><th>Target</th><th>Achieved</th><th>Result</th></tr></thead>
                    <tbody>
                      {grade.criteria_results.map(r => (
                        <tr key={r.key}>
                          <td>{r.label}<br /><small className="sl-muted">{r.feedback}</small></td>
                          <td>{r.target}</td><td>{r.achieved}</td>
                          <td>{r.met ? '✓ Met' : '○ Not met'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {!!grade.critical_failures?.length && (
                    <div className="sl-alert">⚠ Critical: {grade.critical_failures.map(c => `${c.label} — ${c.fix}`).join(' · ')}</div>
                  )}
                  {grade.next_task_id && (
                    <button className="sl-btn primary" onClick={() => {
                      const next = tasks.find(t => t.id === grade.next_task_id);
                      if (next) startTask(next);
                    }}>Start Task {grade.next_task_id}</button>
                  )}
                </section>
              )}
              <div className="sl-tasks">
                {tasks.map(t => {
                  const passed = isPassed(t); const unlocked = isUnlocked(t);
                  return (
                    <section key={t.id} className={`sl-card sl-task ${passed ? 'passed' : ''} ${unlocked ? '' : 'locked'}`}>
                      <div className="sl-row-between">
                        <h3>Task {t.id}: {t.title}</h3>
                        <span className="sl-chip">{t.xp} XP</span>
                      </div>
                      <p className="sl-muted">{t.brief}</p>
                      <p>{passed ? '✓ Passed' : unlocked ? 'Unlocked' : `🔒 Pass Task ${t.id - 1} first`}
                        {t.best_score ? ` · best ${t.best_score}/100` : ''}</p>
                      <button className="sl-btn primary" disabled={!unlocked} onClick={() => startTask(t)}>
                        {passed ? 'Retry task' : 'Start task'}</button>
                    </section>
                  );
                })}
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
