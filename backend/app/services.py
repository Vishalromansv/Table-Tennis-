from datetime import date, timedelta
from typing import Dict, List, Optional, Tuple

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.models import DailySession, Match, MatchPlayerResult, Player, SessionPlayer, Team, utcnow
from app.scheduling import (
    generate_balanced_schedule,
    generate_balanced_teams,
    generate_odd_rotating_schedule,
    pair_key,
)
from app.schemas import (
    AuthStatusOut,
    DailySessionOut,
    DashboardOut,
    LeaderboardEntry,
    LeaderboardResponse,
    MatchOut,
    PlayerCreate,
    PlayerOut,
    PlayerUpdate,
    SessionSummaryOut,
    TeamOut,
)


def _session_to_out(db: Session, session: DailySession) -> DailySessionOut:
    session_players = (
        db.execute(
            select(Player)
            .join(SessionPlayer, SessionPlayer.player_id == Player.id)
            .where(SessionPlayer.session_id == session.id)
            .order_by(Player.name.asc())
        )
        .scalars()
        .all()
    )
    teams = (
        db.execute(
            select(Team)
            .options(joinedload(Team.player1), joinedload(Team.player2))
            .where(Team.session_id == session.id)
            .order_by(Team.created_at.asc())
        )
        .scalars()
        .all()
    )
    matches = (
        db.execute(
            select(Match)
            .options(
                joinedload(Match.team1).joinedload(Team.player1),
                joinedload(Match.team1).joinedload(Team.player2),
                joinedload(Match.team2).joinedload(Team.player1),
                joinedload(Match.team2).joinedload(Team.player2),
            )
            .where(Match.session_id == session.id)
            .order_by(Match.match_number.asc())
        )
        .scalars()
        .all()
    )

    return DailySessionOut(
        id=session.id,
        session_date=session.session_date,
        session_number=session.session_number,
        status=session.status,
        selected_players=[PlayerOut.model_validate(p) for p in session_players],
        teams=[TeamOut.model_validate(t) for t in teams],
        matches=[MatchOut.model_validate(m) for m in matches],
    )


def list_players(db: Session, include_inactive: bool = False) -> List[PlayerOut]:
    stmt = select(Player).order_by(Player.is_active.desc(), Player.name.asc())
    if not include_inactive:
        stmt = stmt.where(Player.is_active.is_(True))
    players = db.execute(stmt).scalars().all()
    return [PlayerOut.model_validate(p) for p in players]


def create_player(db: Session, payload: PlayerCreate) -> PlayerOut:
    player = Player(
        name=payload.name.strip(),
        nickname=payload.nickname.strip() if payload.nickname else None,
        avatar_color=payload.avatar_color,
        is_active=True,
    )
    db.add(player)
    db.commit()
    db.refresh(player)
    return PlayerOut.model_validate(player)


def update_player(db: Session, player_id: str, payload: PlayerUpdate) -> PlayerOut:
    player = db.get(Player, player_id)
    if not player:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Player not found.")

    if payload.name is not None:
        player.name = payload.name.strip()
    if payload.nickname is not None:
        player.nickname = payload.nickname.strip() or None
    if payload.avatar_color is not None:
        player.avatar_color = payload.avatar_color
    if payload.is_active is not None:
        player.is_active = payload.is_active

    db.commit()
    db.refresh(player)
    return PlayerOut.model_validate(player)


def deactivate_player(db: Session, player_id: str) -> PlayerOut:
    player = db.get(Player, player_id)
    if not player:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Player not found.")
    player.is_active = False
    db.commit()
    db.refresh(player)
    return PlayerOut.model_validate(player)


def _resolve_session(
    db: Session, target_date: date, session_id: Optional[str] = None
) -> Optional[DailySession]:
    if session_id:
        session = db.get(DailySession, session_id)
        if not session:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found.")
        return session
    return (
        db.execute(
            select(DailySession)
            .where(DailySession.session_date == target_date)
            .order_by(DailySession.session_number.desc())
            .limit(1)
        )
        .scalar_one_or_none()
    )


def list_day_sessions(db: Session, target_date: date) -> List[SessionSummaryOut]:
    sessions = (
        db.execute(
            select(DailySession)
            .where(DailySession.session_date == target_date)
            .order_by(DailySession.session_number.asc())
        )
        .scalars()
        .all()
    )
    return [SessionSummaryOut.model_validate(s) for s in sessions]


def create_new_session(
    db: Session, target_date: date, user_id: Optional[str]
) -> DailySessionOut:
    max_num = db.execute(
        select(func.coalesce(func.max(DailySession.session_number), 0)).where(
            DailySession.session_date == target_date
        )
    ).scalar_one()
    session = DailySession(
        session_date=target_date,
        session_number=max_num + 1,
        status="draft",
        created_by=user_id,
    )
    db.add(session)
    db.commit()
    db.refresh(session)
    return _session_to_out(db, session)


def get_session_by_date(
    db: Session, target_date: date, session_id: Optional[str] = None
) -> Optional[DailySessionOut]:
    session = _resolve_session(db, target_date, session_id=session_id)
    if not session:
        return None
    return _session_to_out(db, session)


def list_recent_sessions(db: Session, limit: int = 14) -> List[DailySessionOut]:
    sessions = (
        db.execute(
            select(DailySession)
            .order_by(DailySession.session_date.desc(), DailySession.session_number.desc())
            .limit(limit)
        )
        .scalars()
        .all()
    )
    return [_session_to_out(db, s) for s in sessions]


def _get_or_create_session(
    db: Session, target_date: date, user_id: Optional[str], session_id: Optional[str] = None
) -> DailySession:
    session = _resolve_session(db, target_date, session_id=session_id)
    if session is None:
        session = DailySession(
            session_date=target_date,
            session_number=1,
            status="draft",
            created_by=user_id,
        )
        db.add(session)
        db.flush()
    elif session_id is None and session.status == "completed":
        # Auto-start next tournament of the day if the previous one finished
        session = DailySession(
            session_date=target_date,
            session_number=session.session_number + 1,
            status="draft",
            created_by=user_id,
        )
        db.add(session)
        db.flush()
    return session


def _ensure_no_completed_matches(db: Session, session_id: str) -> None:
    completed_count = db.execute(
        select(func.count(Match.id)).where(
            Match.session_id == session_id, Match.status == "completed"
        )
    ).scalar_one()
    if completed_count > 0:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot modify players or reshuffle teams after matches have been completed.",
        )


def select_players_for_session(
    db: Session,
    target_date: date,
    player_ids: List[str],
    user_id: Optional[str],
    session_id: Optional[str] = None,
) -> DailySessionOut:
    unique_ids = list(dict.fromkeys(player_ids))
    if len(unique_ids) < 4:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Select at least 4 players for doubles matches.",
        )

    players = (
        db.execute(select(Player).where(Player.id.in_(unique_ids), Player.is_active.is_(True)))
        .scalars()
        .all()
    )
    if len(players) != len(unique_ids):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="One or more selected players were not found or are inactive.",
        )

    session = _get_or_create_session(db, target_date, user_id, session_id=session_id)
    _ensure_no_completed_matches(db, session.id)

    db.query(Match).filter(Match.session_id == session.id).delete()
    db.query(Team).filter(Team.session_id == session.id).delete()
    db.query(SessionPlayer).filter(SessionPlayer.session_id == session.id).delete()

    for pid in unique_ids:
        db.add(SessionPlayer(session_id=session.id, player_id=pid))

    session.status = "draft"
    db.commit()
    db.refresh(session)
    return _session_to_out(db, session)


def generate_teams_for_session(
    db: Session,
    target_date: date,
    player_ids_override: Optional[List[str]],
    user_id: Optional[str],
    session_id: Optional[str] = None,
) -> DailySessionOut:
    if player_ids_override is not None:
        out = select_players_for_session(
            db, target_date, player_ids_override, user_id, session_id=session_id
        )
        session = db.get(DailySession, out.id)
    else:
        session = _resolve_session(db, target_date, session_id=session_id)

    if not session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No session found for this date. Select players first.",
        )

    _ensure_no_completed_matches(db, session.id)

    selected_ids = (
        db.execute(
            select(SessionPlayer.player_id).where(SessionPlayer.session_id == session.id)
        )
        .scalars()
        .all()
    )
    if len(selected_ids) < 4:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Select at least 4 players for doubles matches.",
        )

    # Gather historical teammate counts from all other sessions
    past_teams = (
        db.execute(
            select(Team.player1_id, Team.player2_id).where(
                Team.session_id != session.id, Team.player2_id.is_not(None)
            )
        )
        .all()
    )
    teammate_history: Dict[Tuple[str, str], int] = {}
    for p1, p2 in past_teams:
        if p1 and p2:
            key = pair_key(p1, p2)
            teammate_history[key] = teammate_history.get(key, 0) + 1

    db.query(Match).filter(Match.session_id == session.id).delete()
    db.query(Team).filter(Team.session_id == session.id).delete()

    base_time = utcnow()
    if len(selected_ids) % 2 == 0:
        generated = generate_balanced_teams(list(selected_ids), teammate_history=teammate_history)
        for idx, (team_name, p1, p2) in enumerate(generated):
            db.add(
                Team(
                    session_id=session.id,
                    name=team_name,
                    player1_id=p1,
                    player2_id=p2,
                    created_at=base_time + timedelta(milliseconds=idx),
                )
            )
    else:
        rotating = generate_odd_rotating_schedule(
            list(selected_ids), teammate_history=teammate_history
        )
        for idx, (_m_num, t1_name, t1_p1, t1_p2, t2_name, t2_p1, t2_p2) in enumerate(rotating):
            db.add(
                Team(
                    session_id=session.id,
                    name=t1_name,
                    player1_id=t1_p1,
                    player2_id=t1_p2,
                    created_at=base_time + timedelta(milliseconds=idx * 2),
                )
            )
            db.add(
                Team(
                    session_id=session.id,
                    name=t2_name,
                    player1_id=t2_p1,
                    player2_id=t2_p2,
                    created_at=base_time + timedelta(milliseconds=idx * 2 + 1),
                )
            )

    session.status = "teams_generated"
    db.commit()
    db.refresh(session)
    return _session_to_out(db, session)


def confirm_and_schedule_session(
    db: Session, target_date: date, session_id: Optional[str] = None
) -> DailySessionOut:
    session = _resolve_session(db, target_date, session_id=session_id)
    if not session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No session found for this date.",
        )

    _ensure_no_completed_matches(db, session.id)

    selected_count = db.execute(
        select(func.count(SessionPlayer.id)).where(SessionPlayer.session_id == session.id)
    ).scalar_one()

    team_ids = (
        db.execute(
            select(Team.id)
            .where(Team.session_id == session.id)
            .order_by(Team.created_at.asc())
        )
        .scalars()
        .all()
    )
    if len(team_ids) < 2:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Generate at least 2 teams before confirming the match schedule.",
        )

    if selected_count % 2 == 1 and len(team_ids) == selected_count * 2:
        schedule = [
            (i + 1, i + 1, team_ids[i * 2], team_ids[i * 2 + 1])
            for i in range(len(team_ids) // 2)
        ]
    else:
        schedule = generate_balanced_schedule(list(team_ids))

    db.query(Match).filter(Match.session_id == session.id).delete()
    for match_number, round_number, t1_id, t2_id in schedule:
        db.add(
            Match(
                session_id=session.id,
                match_number=match_number,
                round_number=round_number,
                team1_id=t1_id,
                team2_id=t2_id,
                status="scheduled",
            )
        )

    session.status = "active"
    db.commit()
    db.refresh(session)
    return _session_to_out(db, session)


def submit_match_result(
    db: Session, match_id: str, winner_team_id: str, is_correction: bool = False
) -> MatchOut:
    match = db.execute(
        select(Match)
        .options(
            joinedload(Match.team1).joinedload(Team.player1),
            joinedload(Match.team1).joinedload(Team.player2),
            joinedload(Match.team2).joinedload(Team.player1),
            joinedload(Match.team2).joinedload(Team.player2),
        )
        .where(Match.id == match_id)
    ).scalar_one_or_none()

    if not match:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Match not found.")

    if winner_team_id not in (match.team1_id, match.team2_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Winner team must be one of the two teams in this match.",
        )

    if match.status == "completed" and not is_correction:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Result already submitted for this match. Enable correction mode to update it.",
        )

    # Clear previous results if correcting
    db.query(MatchPlayerResult).filter(MatchPlayerResult.match_id == match.id).delete()

    for team in (match.team1, match.team2):
        won = team.id == winner_team_id
        delta = 1 if won else -1
        for pid in (team.player1_id, team.player2_id):
            if pid:
                db.add(
                    MatchPlayerResult(
                        match_id=match.id,
                        session_id=match.session_id,
                        player_id=pid,
                        team_id=team.id,
                        is_winner=won,
                        points_delta=delta,
                    )
                )

    match.winner_team_id = winner_team_id
    match.status = "completed"
    match.played_at = utcnow()
    db.flush()

    remaining = db.execute(
        select(func.count(Match.id)).where(
            Match.session_id == match.session_id, Match.status != "completed"
        )
    ).scalar_one()

    session = db.get(DailySession, match.session_id)
    if session:
        session.status = "completed" if remaining == 0 else "active"

    db.commit()
    db.refresh(match)
    return MatchOut.model_validate(match)


def get_leaderboard(
    db: Session, scope: str, target_date: Optional[date] = None
) -> LeaderboardResponse:
    if scope not in ("daily", "overall"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid leaderboard scope.")

    if scope == "daily":
        effective_date = target_date or date.today()
        day_session_ids = (
            db.execute(
                select(DailySession.id).where(DailySession.session_date == effective_date)
            )
            .scalars()
            .all()
        )
        if not day_session_ids:
            return LeaderboardResponse(scope="daily", session_date=effective_date, entries=[])

        participants = (
            db.execute(
                select(Player)
                .join(SessionPlayer, SessionPlayer.player_id == Player.id)
                .where(SessionPlayer.session_id.in_(day_session_ids))
                .distinct()
            )
            .scalars()
            .all()
        )
        results = (
            db.execute(
                select(MatchPlayerResult).where(
                    MatchPlayerResult.session_id.in_(day_session_ids)
                )
            )
            .scalars()
            .all()
        )
        players_map: Dict[str, Player] = {p.id: p for p in participants}
        # Ensure any player in results is also included
        for r in results:
            if r.player_id not in players_map:
                p = db.get(Player, r.player_id)
                if p:
                    players_map[p.id] = p

        return LeaderboardResponse(
            scope="daily",
            session_date=effective_date,
            entries=_build_ranked_entries(players_map, results),
        )

    # Overall leaderboard: all active players + any inactive players with historical matches
    all_players = db.execute(select(Player)).scalars().all()
    all_results = db.execute(select(MatchPlayerResult)).scalars().all()
    players_with_history = {r.player_id for r in all_results}
    players_map = {
        p.id: p for p in all_players if p.is_active or p.id in players_with_history
    }

    return LeaderboardResponse(
        scope="overall",
        session_date=None,
        entries=_build_ranked_entries(players_map, all_results),
    )


def _build_ranked_entries(
    players_map: Dict[str, Player], results: List[MatchPlayerResult]
) -> List[LeaderboardEntry]:
    stats: Dict[str, Dict[str, int]] = {
        pid: {"matches": 0, "wins": 0, "losses": 0, "points": 0}
        for pid in players_map
    }

    for r in results:
        if r.player_id not in stats:
            continue
        s = stats[r.player_id]
        s["matches"] += 1
        if r.is_winner:
            s["wins"] += 1
        else:
            s["losses"] += 1
        s["points"] += r.points_delta

    raw_entries: List[LeaderboardEntry] = []
    for pid, p in players_map.items():
        s = stats[pid]
        matches = s["matches"]
        wins = s["wins"]
        losses = s["losses"]
        points = wins - losses
        win_pct = round((wins / matches) * 100.0, 1) if matches > 0 else 0.0
        raw_entries.append(
            LeaderboardEntry(
                rank=0,
                player_id=pid,
                player_name=p.name,
                nickname=p.nickname,
                avatar_color=p.avatar_color,
                is_active=p.is_active,
                matches_played=matches,
                wins=wins,
                losses=losses,
                total_points=points,
                win_percentage=win_pct,
            )
        )

    raw_entries.sort(
        key=lambda e: (-e.total_points, -e.win_percentage, -e.wins, e.player_name.lower())
    )
    for idx, entry in enumerate(raw_entries, start=1):
        entry.rank = idx

    return raw_entries


def get_dashboard(
    db: Session,
    target_date: date,
    session_id: Optional[str],
    auth_status: AuthStatusOut,
) -> DashboardOut:
    players = list_players(db, include_inactive=True)
    day_sessions = list_day_sessions(db, target_date)
    session = get_session_by_date(db, target_date, session_id=session_id)
    daily_lb = get_leaderboard(db, scope="daily", target_date=target_date)
    overall_lb = get_leaderboard(db, scope="overall")
    return DashboardOut(
        auth=auth_status,
        players=players,
        session=session,
        day_sessions=day_sessions,
        daily_leaderboard=daily_lb,
        overall_leaderboard=overall_lb,
    )
