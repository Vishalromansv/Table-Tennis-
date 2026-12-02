-- Table Tennis (TT) League Management - Supabase PostgreSQL Schema
-- Run this in your Supabase SQL Editor to initialize the database.

-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Players table (never hard-deleted so historical records remain intact)
CREATE TABLE IF NOT EXISTS public.players (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    nickname TEXT,
    avatar_color TEXT NOT NULL DEFAULT '#7A9E7E',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Daily sessions table (supports multiple sessions/tournaments per date)
CREATE TABLE IF NOT EXISTS public.daily_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_date DATE NOT NULL,
    session_number INTEGER NOT NULL DEFAULT 1,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'teams_generated', 'active', 'completed')),
    created_by UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (session_date, session_number)
);

-- 3. Players selected for a specific daily session
CREATE TABLE IF NOT EXISTS public.session_players (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES public.daily_sessions(id) ON DELETE CASCADE,
    player_id UUID NOT NULL REFERENCES public.players(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (session_id, player_id)
);

-- 4. Teams formed for a daily session (doubles = 2 players)
CREATE TABLE IF NOT EXISTS public.teams (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES public.daily_sessions(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    player1_id UUID NOT NULL REFERENCES public.players(id) ON DELETE RESTRICT,
    player2_id UUID REFERENCES public.players(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Scheduled and completed matches
CREATE TABLE IF NOT EXISTS public.matches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES public.daily_sessions(id) ON DELETE CASCADE,
    match_number INTEGER NOT NULL,
    round_number INTEGER NOT NULL DEFAULT 1,
    team1_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE RESTRICT,
    team2_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE RESTRICT,
    winner_team_id UUID REFERENCES public.teams(id) ON DELETE RESTRICT,
    status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'completed')),
    played_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (team1_id <> team2_id)
);

-- 6. Per-player match results (+1 win, -1 loss) for fast, auditable leaderboards
CREATE TABLE IF NOT EXISTS public.match_player_results (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    match_id UUID NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
    session_id UUID NOT NULL REFERENCES public.daily_sessions(id) ON DELETE CASCADE,
    player_id UUID NOT NULL REFERENCES public.players(id) ON DELETE RESTRICT,
    team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE RESTRICT,
    is_winner BOOLEAN NOT NULL,
    points_delta INTEGER NOT NULL CHECK (points_delta IN (-1, 1)),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (match_id, player_id)
);

-- Helpful indexes
CREATE INDEX IF NOT EXISTS idx_session_players_session ON public.session_players(session_id);
CREATE INDEX IF NOT EXISTS idx_teams_session ON public.teams(session_id);
CREATE INDEX IF NOT EXISTS idx_matches_session ON public.matches(session_id);
CREATE INDEX IF NOT EXISTS idx_mpr_player ON public.match_player_results(player_id);
CREATE INDEX IF NOT EXISTS idx_mpr_session ON public.match_player_results(session_id);

-- Row Level Security (RLS)
-- Public read-only access for players; writes only via service_role / authenticated admin
ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.session_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_player_results ENABLE ROW LEVEL SECURITY;

-- Read-only policies for everyone (anon & authenticated)
CREATE POLICY "Public read players" ON public.players FOR SELECT USING (true);
CREATE POLICY "Public read daily_sessions" ON public.daily_sessions FOR SELECT USING (true);
CREATE POLICY "Public read session_players" ON public.session_players FOR SELECT USING (true);
CREATE POLICY "Public read teams" ON public.teams FOR SELECT USING (true);
CREATE POLICY "Public read matches" ON public.matches FOR SELECT USING (true);
CREATE POLICY "Public read match_player_results" ON public.match_player_results FOR SELECT USING (true);
