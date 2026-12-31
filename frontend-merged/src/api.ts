export const API = (import.meta.env.VITE_API_URL as string | undefined) || 'http://127.0.0.1:8000/api/v1';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}

export function getToken() { return localStorage.getItem('access'); }
export function setTokens(access: string, refresh: string) {
  localStorage.setItem('access', access); localStorage.setItem('refresh', refresh);
}
export function clearTokens() { localStorage.removeItem('access'); localStorage.removeItem('refresh'); }

async function tryRefresh(): Promise<boolean> {
  const refresh = localStorage.getItem('refresh');
  if (!refresh) return false;
  try {
    const r = await fetch(`${API}/auth/refresh/`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh }),
    });
    if (!r.ok) return false;
    const d = await r.json();
    if (d.access) { localStorage.setItem('access', d.access); return true; }
  } catch { /* ignore */ }
  return false;
}

export async function api<T = any>(path: string, options: RequestInit = {}, retry = true): Promise<T> {
  const headers: Record<string, string> = { ...(options.headers as Record<string, string> || {}) };
  const token = getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (options.body && !(options.body instanceof FormData)) headers['Content-Type'] = 'application/json';
  let res: Response;
  try {
    res = await fetch(`${API}${path}`, { ...options, headers });
  } catch {
    throw new ApiError(0, `Cannot reach backend at ${API}. Is Django running on port 8000?`);
  }
  if (res.status === 401 && retry && await tryRefresh()) return api(path, options, false);
  const text = await res.text();
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) {
    const msg = (data && (data.detail || data.message)) ||
      (data && typeof data === 'object' ? JSON.stringify(data) : `Request failed (${res.status})`);
    throw new ApiError(res.status, Array.isArray(msg) ? msg.join(' ') : String(msg));
  }
  return data as T;
}

export const post = <T = any>(path: string, body: unknown) =>
  api<T>(path, { method: 'POST', body: JSON.stringify(body) });
export const patch = <T = any>(path: string, body: unknown) =>
  api<T>(path, { method: 'PATCH', body: JSON.stringify(body) });

export type User = { id: number; email: string; username: string; role: string; college_name: string; leaderboard_opt_in: boolean };
export type ModuleSummary = { number: number; title: string; phase: number; boss_pass_score: number; status: string; best_score: number; topics: { id: number; title: string; order: number }[] };

export type CertificateBadge = { id: string; label: string; earned: boolean };
export type Certificate = {
  eligible: boolean;
  student_email: string;
  xp: number;
  badges: CertificateBadge[];
  modules_mastered: number;
  chapters_completed: number;
  /** Best simulator scores: map of simulator id -> score, or list of entries. */
  simulator_best: Record<string, number> | { id?: string; simulator?: string; label?: string; score?: number; best_score?: number }[] | null;
  career_summary: string;
  issued_date: string | null;
};

/** Certificate/progress summary. Returns null (never throws) when the
 *  endpoint is not available yet, so the UI can fall back to module data. */
export async function getCertificate(): Promise<Certificate | null> {
  try {
    const d = await api<Certificate>('/progress/certificate/');
    return d && typeof d === 'object' ? d : null;
  } catch { return null; }
}

/** Normalise simulator_best (map or list) to { simulatorId: bestScore }. */
export function simulatorBestMap(cert: Certificate | null): Record<string, number> {
  const out: Record<string, number> = {};
  const raw = cert?.simulator_best;
  if (!raw) return out;
  if (Array.isArray(raw)) {
    for (const e of raw) {
      const id = e.id || e.simulator;
      const score = e.best_score ?? e.score;
      if (id && typeof score === 'number') out[id] = score;
    }
  } else {
    for (const [id, score] of Object.entries(raw)) if (typeof score === 'number') out[id] = score;
  }
  return out;
}
