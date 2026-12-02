export interface Player {
  id: string;
  name: string;
  nickname?: string | null;
  avatar_color: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Team {
  id: string;
  session_id: string;
  name: string;
  player1: Player;
  player2?: Player | null;
}

export interface Match {
  id: string;
  session_id: string;
  match_number: number;
  round_number: number;
  team1: Team;
  team2: Team;
  winner_team_id?: string | null;
  status: "scheduled" | "completed";
  played_at?: string | null;
}

export interface SessionSummary {
  id: string;
  session_date: string;
  session_number: number;
  status: "draft" | "teams_generated" | "active" | "completed";
}

export interface DailySession {
  id: string;
  session_date: string;
  session_number: number;
  status: "draft" | "teams_generated" | "active" | "completed";
  selected_players: Player[];
  teams: Team[];
  matches: Match[];
}

export interface LeaderboardEntry {
  rank: number;
  player_id: string;
  player_name: string;
  nickname?: string | null;
  avatar_color: string;
  is_active: boolean;
  matches_played: number;
  wins: number;
  losses: number;
  total_points: number;
  win_percentage: number;
}

export interface LeaderboardResponse {
  scope: "daily" | "overall";
  session_date?: string | null;
  entries: LeaderboardEntry[];
}

export interface AuthStatus {
  authenticated: boolean;
  is_admin: boolean;
  email?: string | null;
  user_id?: string | null;
}

export interface DashboardResponse {
  auth: AuthStatus;
  players: Player[];
  session: DailySession | null;
  day_sessions: SessionSummary[];
  daily_leaderboard: LeaderboardResponse;
  overall_leaderboard: LeaderboardResponse;
}
