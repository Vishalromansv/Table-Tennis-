from contextlib import asynccontextmanager
from datetime import date
from typing import List, Optional

from fastapi import Depends, FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from app import services
from app.auth import AuthUser, get_optional_user, require_admin
from app.config import get_settings
from app.database import Base, engine, get_db
from app.schemas import (
    AuthStatusOut,
    ConfirmScheduleRequest,
    DailySessionOut,
    GenerateTeamsRequest,
    LeaderboardResponse,
    MatchOut,
    PlayerCreate,
    PlayerOut,
    PlayerUpdate,
    SelectPlayersRequest,
    SubmitMatchResultRequest,
)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield


settings = get_settings()

app = FastAPI(
    title="TT League Management API",
    description="Backend API for Table Tennis Daily Doubles League Management",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list or ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health_check():
    return {"status": "ok"}


@app.get("/api/auth/me", response_model=AuthStatusOut)
def get_auth_status(user: Optional[AuthUser] = Depends(get_optional_user)):
    if user is None:
        return AuthStatusOut(authenticated=False, is_admin=False)
    return AuthStatusOut(
        authenticated=True,
        is_admin=user.is_admin,
        email=user.email,
        user_id=user.user_id,
    )


# --- Players ---
@app.get("/api/players", response_model=List[PlayerOut])
def list_players(
    include_inactive: bool = Query(default=False),
    db: Session = Depends(get_db),
):
    return services.list_players(db, include_inactive=include_inactive)


@app.post("/api/players", response_model=PlayerOut, status_code=201)
def create_player(
    payload: PlayerCreate,
    db: Session = Depends(get_db),
    _admin: AuthUser = Depends(require_admin),
):
    return services.create_player(db, payload)


@app.patch("/api/players/{player_id}", response_model=PlayerOut)
def update_player(
    player_id: str,
    payload: PlayerUpdate,
    db: Session = Depends(get_db),
    _admin: AuthUser = Depends(require_admin),
):
    return services.update_player(db, player_id, payload)


@app.delete("/api/players/{player_id}", response_model=PlayerOut)
def deactivate_player(
    player_id: str,
    db: Session = Depends(get_db),
    _admin: AuthUser = Depends(require_admin),
):
    return services.deactivate_player(db, player_id)


# --- Daily Sessions ---
@app.get("/api/sessions/current", response_model=Optional[DailySessionOut])
def get_current_session(
    session_date: Optional[date] = Query(default=None),
    db: Session = Depends(get_db),
):
    return services.get_session_by_date(db, session_date or date.today())


@app.get("/api/sessions/history", response_model=List[DailySessionOut])
def get_session_history(
    limit: int = Query(default=14, ge=1, le=60),
    db: Session = Depends(get_db),
):
    return services.list_recent_sessions(db, limit=limit)


@app.post("/api/sessions/select-players", response_model=DailySessionOut)
def select_players(
    payload: SelectPlayersRequest,
    db: Session = Depends(get_db),
    admin: AuthUser = Depends(require_admin),
):
    return services.select_players_for_session(
        db,
        target_date=payload.session_date or date.today(),
        player_ids=payload.player_ids,
        user_id=admin.user_id,
    )


@app.post("/api/sessions/generate-teams", response_model=DailySessionOut)
def generate_teams(
    payload: GenerateTeamsRequest,
    db: Session = Depends(get_db),
    admin: AuthUser = Depends(require_admin),
):
    return services.generate_teams_for_session(
        db,
        target_date=payload.session_date or date.today(),
        player_ids_override=payload.player_ids,
        user_id=admin.user_id,
    )


@app.post("/api/sessions/confirm-schedule", response_model=DailySessionOut)
def confirm_schedule(
    payload: ConfirmScheduleRequest,
    db: Session = Depends(get_db),
    _admin: AuthUser = Depends(require_admin),
):
    return services.confirm_and_schedule_session(
        db,
        target_date=payload.session_date or date.today(),
    )


# --- Matches ---
@app.post("/api/matches/{match_id}/result", response_model=MatchOut)
def submit_match_result(
    match_id: str,
    payload: SubmitMatchResultRequest,
    db: Session = Depends(get_db),
    _admin: AuthUser = Depends(require_admin),
):
    return services.submit_match_result(
        db,
        match_id=match_id,
        winner_team_id=payload.winner_team_id,
        is_correction=payload.is_correction,
    )


# --- Leaderboards ---
@app.get("/api/leaderboards/daily", response_model=LeaderboardResponse)
def get_daily_leaderboard(
    session_date: Optional[date] = Query(default=None),
    db: Session = Depends(get_db),
):
    return services.get_leaderboard(db, scope="daily", target_date=session_date)


@app.get("/api/leaderboards/overall", response_model=LeaderboardResponse)
def get_overall_leaderboard(db: Session = Depends(get_db)):
    return services.get_leaderboard(db, scope="overall")
