import uuid
from datetime import date, datetime, timezone
from typing import Optional

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    String,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def new_uuid() -> str:
    return str(uuid.uuid4())


class Player(Base):
    __tablename__ = "players"

    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=new_uuid)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    nickname: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    avatar_color: Mapped[str] = mapped_column(String(20), nullable=False, default="#7A9E7E")
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow
    )


class DailySession(Base):
    __tablename__ = "daily_sessions"
    __table_args__ = (
        CheckConstraint(
            "status IN ('draft', 'teams_generated', 'active', 'completed')",
            name="ck_daily_sessions_status",
        ),
        UniqueConstraint("session_date", "session_number", name="uq_session_date_number"),
    )

    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=new_uuid)
    session_date: Mapped[date] = mapped_column(Date, nullable=False)
    session_number: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="draft")
    created_by: Mapped[Optional[str]] = mapped_column(Uuid(as_uuid=False), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow
    )

    session_players: Mapped[list["SessionPlayer"]] = relationship(
        back_populates="session", cascade="all, delete-orphan"
    )
    teams: Mapped[list["Team"]] = relationship(
        back_populates="session", cascade="all, delete-orphan"
    )
    matches: Mapped[list["Match"]] = relationship(
        back_populates="session", cascade="all, delete-orphan"
    )


class SessionPlayer(Base):
    __tablename__ = "session_players"
    __table_args__ = (
        UniqueConstraint("session_id", "player_id", name="uq_session_player"),
    )

    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=new_uuid)
    session_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False), ForeignKey("daily_sessions.id", ondelete="CASCADE"), nullable=False
    )
    player_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False), ForeignKey("players.id", ondelete="RESTRICT"), nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)

    session: Mapped["DailySession"] = relationship(back_populates="session_players")
    player: Mapped["Player"] = relationship()


class Team(Base):
    __tablename__ = "teams"

    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=new_uuid)
    session_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False), ForeignKey("daily_sessions.id", ondelete="CASCADE"), nullable=False
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    player1_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False), ForeignKey("players.id", ondelete="RESTRICT"), nullable=False
    )
    player2_id: Mapped[Optional[str]] = mapped_column(
        Uuid(as_uuid=False), ForeignKey("players.id", ondelete="RESTRICT"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)

    session: Mapped["DailySession"] = relationship(back_populates="teams")
    player1: Mapped["Player"] = relationship(foreign_keys=[player1_id])
    player2: Mapped[Optional["Player"]] = relationship(foreign_keys=[player2_id])


class Match(Base):
    __tablename__ = "matches"
    __table_args__ = (
        CheckConstraint("status IN ('scheduled', 'completed')", name="ck_matches_status"),
        CheckConstraint("team1_id <> team2_id", name="ck_matches_distinct_teams"),
    )

    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=new_uuid)
    session_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False), ForeignKey("daily_sessions.id", ondelete="CASCADE"), nullable=False
    )
    match_number: Mapped[int] = mapped_column(Integer, nullable=False)
    round_number: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    team1_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False), ForeignKey("teams.id", ondelete="RESTRICT"), nullable=False
    )
    team2_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False), ForeignKey("teams.id", ondelete="RESTRICT"), nullable=False
    )
    winner_team_id: Mapped[Optional[str]] = mapped_column(
        Uuid(as_uuid=False), ForeignKey("teams.id", ondelete="RESTRICT"), nullable=True
    )
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="scheduled")
    played_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow
    )

    session: Mapped["DailySession"] = relationship(back_populates="matches")
    team1: Mapped["Team"] = relationship(foreign_keys=[team1_id])
    team2: Mapped["Team"] = relationship(foreign_keys=[team2_id])
    winner_team: Mapped[Optional["Team"]] = relationship(foreign_keys=[winner_team_id])


class MatchPlayerResult(Base):
    __tablename__ = "match_player_results"
    __table_args__ = (
        UniqueConstraint("match_id", "player_id", name="uq_match_player_result"),
        CheckConstraint("points_delta IN (-1, 1)", name="ck_mpr_points_delta"),
    )

    id: Mapped[str] = mapped_column(Uuid(as_uuid=False), primary_key=True, default=new_uuid)
    match_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False), ForeignKey("matches.id", ondelete="CASCADE"), nullable=False
    )
    session_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False), ForeignKey("daily_sessions.id", ondelete="CASCADE"), nullable=False
    )
    player_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False), ForeignKey("players.id", ondelete="RESTRICT"), nullable=False
    )
    team_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False), ForeignKey("teams.id", ondelete="RESTRICT"), nullable=False
    )
    is_winner: Mapped[bool] = mapped_column(Boolean, nullable=False)
    points_delta: Mapped[int] = mapped_column(Integer, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
