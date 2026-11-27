import { supabase } from "./supabase";
import type {
  AuthStatus,
  DailySession,
  LeaderboardResponse,
  Match,
  Player,
} from "./types";

const API_BASE =
  (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/$/, "");

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
  }
  return headers;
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
  getCurrentSession: (sessionDate?: string) =>
    request<DailySession | null>(
      `/api/sessions/current${sessionDate ? `?session_date=${sessionDate}` : ""}`
    ),
  getSessionHistory: (limit = 14) =>
    request<DailySession[]>(`/api/sessions/history?limit=${limit}`),
  selectPlayers: (playerIds: string[], sessionDate?: string) =>
    request<DailySession>("/api/sessions/select-players", {
      method: "POST",
      body: JSON.stringify({ player_ids: playerIds, session_date: sessionDate }),
    }),
  generateTeams: (playerIds?: string[], sessionDate?: string) =>
    request<DailySession>("/api/sessions/generate-teams", {
      method: "POST",
      body: JSON.stringify({ player_ids: playerIds, session_date: sessionDate }),
    }),
  confirmSchedule: (sessionDate?: string) =>
    request<DailySession>("/api/sessions/confirm-schedule", {
      method: "POST",
      body: JSON.stringify({ session_date: sessionDate }),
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
