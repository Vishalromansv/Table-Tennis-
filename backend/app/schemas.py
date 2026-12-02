from datetime import date, datetime
from typing import List, Optional

from pydantic import BaseModel, Field


class PlayerBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    nickname: Optional[str] = Field(default=None, max_length=80)
    avatar_color: str = Field(default="#7A9E7E", max_length=20)


class PlayerCreate(PlayerBase):
    pass


class PlayerUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=120)
    nickname: Optional[str] = Field(default=None, max_length=80)
    avatar_color: Optional[str] = Field(default=None, max_length=20)
    is_active: Optional[bool] = None


class PlayerOut(PlayerBase):
    id: str
    is_active: bool
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class TeamOut(BaseModel):
    id: str
    session_id: str
    name: str
    player1: PlayerOut
    player2: Optional[PlayerOut] = None

    model_config = {"from_attributes": True}


class MatchOut(BaseModel):
    id: str
    session_id: str
    match_number: int
    round_number: int
    team1: TeamOut
    team2: TeamOut
    winner_team_id: Optional[str] = None
    status: str
    played_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


class SessionSummaryOut(BaseModel):
    id: str
    session_date: date
    session_number: int
    status: str

    model_config = {"from_attributes": True}


class DailySessionOut(BaseModel):
    id: str
    session_date: date
    session_number: int = 1
    status: str
    selected_players: List[PlayerOut]
    teams: List[TeamOut]
    matches: List[MatchOut]


class SelectPlayersRequest(BaseModel):
    session_date: Optional[date] = None
    session_id: Optional[str] = None
    player_ids: List[str] = Field(..., min_length=4)


class GenerateTeamsRequest(BaseModel):
    session_date: Optional[date] = None
    session_id: Optional[str] = None
    player_ids: Optional[List[str]] = None


class ConfirmScheduleRequest(BaseModel):
    session_date: Optional[date] = None
    session_id: Optional[str] = None


class NewSessionRequest(BaseModel):
    session_date: Optional[date] = None


class SubmitMatchResultRequest(BaseModel):
    winner_team_id: str
    is_correction: bool = False


class LeaderboardEntry(BaseModel):
    rank: int
    player_id: str
    player_name: str
    nickname: Optional[str] = None
    avatar_color: str
    is_active: bool
    matches_played: int
    wins: int
    losses: int
    total_points: int
    win_percentage: float


class LeaderboardResponse(BaseModel):
    scope: str  # "daily" or "overall"
    session_date: Optional[date] = None
    entries: List[LeaderboardEntry]


class AuthStatusOut(BaseModel):
    authenticated: bool
    is_admin: bool
    email: Optional[str] = None
    user_id: Optional[str] = None


class DashboardOut(BaseModel):
    auth: AuthStatusOut
    players: List[PlayerOut]
    session: Optional[DailySessionOut] = None
    day_sessions: List[SessionSummaryOut] = []
    daily_leaderboard: LeaderboardResponse
    overall_leaderboard: LeaderboardResponse
