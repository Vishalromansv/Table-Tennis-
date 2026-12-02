import { supabase } from "./supabase";
import type {
  AuthStatus,
  DailySession,
  DashboardResponse,
  LeaderboardResponse,
  Match,
  Player,
} from "./types";

const API_BASE =
  (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/$/, "");

let cachedToken: string | null = null;
let authListenerInitialized = false;

function initTokenCache() {
  if (authListenerInitialized || !supabase) return;
  authListenerInitialized = true;
  supabase.auth.getSession().then(({ data }) => {
    cachedToken = data.session?.access_token ?? null;
  });
  supabase.auth.onAuthStateChange((_event, session) => {
    cachedToken = session?.access_token ?? null;
  });
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (supabase) {
    initTokenCache();
    if (!cachedToken) {
      const { data } = await supabase.auth.getSession();
      cachedToken = data.session?.access_token ?? null;
    }
    if (cachedToken) {
      headers["Authorization"] = `Bearer ${cachedToken}`;
    }
  }
  return headers;
}

export function clearAuthTokenCache() {
  cachedToken = null;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...authHeaders,
      ...(options.headers || {}),
    },
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.detail) {
        message = typeof body.detail === "string" ? body.detail : JSON.stringify(body.detail);
      }
    } catch {
      // ignore json parse error
    }
    throw new Error(message);
  }

  return res.json() as Promise<T>;
}

export const api = {
  getDashboard: (sessionDate?: string, sessionId?: string | null) => {
    const params = new URLSearchParams();
    if (sessionDate) params.set("session_date", sessionDate);
    if (sessionId) params.set("session_id", sessionId);
    const qs = params.toString();
    return request<DashboardResponse>(`/api/dashboard${qs ? `?${qs}` : ""}`);
  },
  getAuthStatus: () => request<AuthStatus>("/api/auth/me"),

  // Players
  listPlayers: (includeInactive = false) =>
    request<Player[]>(`/api/players?include_inactive=${includeInactive}`),
  createPlayer: (data: { name: string; nickname?: string; avatar_color: string }) =>
    request<Player>("/api/players", { method: "POST", body: JSON.stringify(data) }),
  updatePlayer: (
    id: string,
    data: { name?: string; nickname?: string; avatar_color?: string; is_active?: boolean }
  ) =>
    request<Player>(`/api/players/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  deactivatePlayer: (id: string) =>
    request<Player>(`/api/players/${id}`, { method: "DELETE" }),

  // Daily Sessions
  createNewSession: (sessionDate?: string) =>
    request<DailySession>("/api/sessions/new", {
      method: "POST",
      body: JSON.stringify({ session_date: sessionDate }),
    }),
  generateTeams: (playerIds?: string[], sessionDate?: string, sessionId?: string | null) =>
    request<DailySession>("/api/sessions/generate-teams", {
      method: "POST",
      body: JSON.stringify({
        player_ids: playerIds,
        session_date: sessionDate,
        session_id: sessionId || undefined,
      }),
    }),
  confirmSchedule: (sessionDate?: string, sessionId?: string | null) =>
    request<DailySession>("/api/sessions/confirm-schedule", {
      method: "POST",
      body: JSON.stringify({
        session_date: sessionDate,
        session_id: sessionId || undefined,
      }),
    }),

  // Matches
  submitMatchResult: (matchId: string, winnerTeamId: string, isCorrection = false) =>
    request<Match>(`/api/matches/${matchId}/result`, {
      method: "POST",
      body: JSON.stringify({ winner_team_id: winnerTeamId, is_correction: isCorrection }),
    }),

  // Leaderboards
  getDailyLeaderboard: (sessionDate?: string) =>
    request<LeaderboardResponse>(
      `/api/leaderboards/daily${sessionDate ? `?session_date=${sessionDate}` : ""}`
    ),
  getOverallLeaderboard: () =>
    request<LeaderboardResponse>("/api/leaderboards/overall"),
};
