import os
import uuid
from datetime import date, timedelta
from typing import Optional

import jwt
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

# Configure test environment before importing app
os.environ["DATABASE_URL"] = "sqlite:///./test_tt_league.db"
os.environ["SUPABASE_JWT_SECRET"] = "test-super-secret-jwt-key-1234567890"
os.environ["ADMIN_EMAILS"] = "admin@ttclub.com"
os.environ["LOCAL_DEV_AUTH_BYPASS"] = "false"

from app.config import get_settings  # noqa: E402
from app.database import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402

get_settings.cache_clear()

TEST_DB_URL = "sqlite:///./test_tt_league.db"
test_engine = create_engine(TEST_DB_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db


def make_token(email: str, role: str = "authenticated", app_role: Optional[str] = None) -> str:
    payload = {
        "sub": str(uuid.uuid5(uuid.NAMESPACE_DNS, email)),
        "email": email,
        "role": role,
        "app_metadata": {"role": app_role} if app_role else {},
    }
    return jwt.encode(payload, "test-super-secret-jwt-key-1234567890", algorithm="HS256")


ADMIN_HEADERS = {"Authorization": f"Bearer {make_token('admin@ttclub.com')}"}
PLAYER_HEADERS = {"Authorization": f"Bearer {make_token('player@ttclub.com')}"}


@pytest.fixture(autouse=True)
def clean_db():
    Base.metadata.drop_all(bind=test_engine)
    Base.metadata.create_all(bind=test_engine)
    yield
    Base.metadata.drop_all(bind=test_engine)


client = TestClient(app)


def test_permissions_enforced():
    # Public read works
    assert client.get("/api/players").status_code == 200
    assert client.get("/api/leaderboards/overall").status_code == 200

    # Unauthenticated write -> 401
    res = client.post("/api/players", json={"name": "Alice"})
    assert res.status_code == 401

    # Non-admin player write -> 403
    res = client.post("/api/players", json={"name": "Alice"}, headers=PLAYER_HEADERS)
    assert res.status_code == 403

    # Admin write -> 201
    res = client.post("/api/players", json={"name": "Alice"}, headers=ADMIN_HEADERS)
    assert res.status_code == 201


def test_full_league_lifecycle_and_leaderboards():
    # 1. Create 6 players
    names = ["Alice", "Bob", "Charlie", "Diana", "Evan", "Fiona"]
    player_ids = []
    for name in names:
        r = client.post("/api/players", json={"name": name}, headers=ADMIN_HEADERS)
        assert r.status_code == 201
        player_ids.append(r.json()["id"])

    # Edit a player
    r = client.patch(
        f"/api/players/{player_ids[0]}",
        json={"nickname": "Ace"},
        headers=ADMIN_HEADERS,
    )
    assert r.status_code == 200
    assert r.json()["nickname"] == "Ace"

    day1 = date(2026, 11, 27)
    day1_str = day1.isoformat()

    # 2. Select 6 players for Day 1 and generate teams
    r = client.post(
        "/api/sessions/select-players",
        json={"session_date": day1_str, "player_ids": player_ids},
        headers=ADMIN_HEADERS,
    )
    assert r.status_code == 200
    assert len(r.json()["selected_players"]) == 6

    r = client.post(
        "/api/sessions/generate-teams",
        json={"session_date": day1_str},
        headers=ADMIN_HEADERS,
    )
    assert r.status_code == 200
    assert len(r.json()["teams"]) == 3
    assert r.json()["status"] == "teams_generated"

    # Reshuffle before confirming
    r = client.post(
        "/api/sessions/generate-teams",
        json={"session_date": day1_str},
        headers=ADMIN_HEADERS,
    )
    assert r.status_code == 200
    assert len(r.json()["teams"]) == 3

    # 3. Confirm & schedule matches (3 teams -> 3 round-robin matches, 2 per team/player)
    r = client.post(
        "/api/sessions/confirm-schedule",
        json={"session_date": day1_str},
        headers=ADMIN_HEADERS,
    )
    assert r.status_code == 200
    session_data = r.json()
    assert session_data["status"] == "active"
    matches = session_data["matches"]
    assert len(matches) == 3

    # Verify every player plays an equal number of matches (2 each)
    counts = {pid: 0 for pid in player_ids}
    for m in matches:
        for t in (m["team1"], m["team2"]):
            counts[t["player1"]["id"]] += 1
            counts[t["player2"]["id"]] += 1
    assert all(c == 2 for c in counts.values())

    # 4. Submit result for Match 1
    m1 = matches[0]
    r = client.post(
        f"/api/matches/{m1['id']}/result",
        json={"winner_team_id": m1["team1"]["id"], "is_correction": False},
        headers=ADMIN_HEADERS,
    )
    assert r.status_code == 200
    assert r.json()["winner_team_id"] == m1["team1"]["id"]

    # Duplicate submission without is_correction -> 409
    r = client.post(
        f"/api/matches/{m1['id']}/result",
        json={"winner_team_id": m1["team2"]["id"], "is_correction": False},
        headers=ADMIN_HEADERS,
    )
    assert r.status_code == 409

    # Correcting the result -> 200 and updates points
    r = client.post(
        f"/api/matches/{m1['id']}/result",
        json={"winner_team_id": m1["team2"]["id"], "is_correction": True},
        headers=ADMIN_HEADERS,
    )
    assert r.status_code == 200
    assert r.json()["winner_team_id"] == m1["team2"]["id"]

    # Complete remaining matches (team1 wins match 2 and 3)
    for m in matches[1:]:
        r = client.post(
            f"/api/matches/{m['id']}/result",
            json={"winner_team_id": m["team1"]["id"]},
            headers=ADMIN_HEADERS,
        )
        assert r.status_code == 200

    # Check Daily Leaderboard for Day 1
    dl = client.get(f"/api/leaderboards/daily?session_date={day1_str}").json()
    assert len(dl["entries"]) == 6
    total_points_sum = sum(e["total_points"] for e in dl["entries"])
    assert total_points_sum == 0  # Zero-sum: +1 winners, -1 losers

    # 5. Start Day 2 with only 4 players (Evan & Fiona sit out)
    day2 = day1 + timedelta(days=1)
    day2_str = day2.isoformat()

    # Daily leaderboard for Day 2 before matches is empty
    dl2 = client.get(f"/api/leaderboards/daily?session_date={day2_str}").json()
    assert dl2["entries"] == []

    # Overall leaderboard still has all Day 1 stats intact
    ol = client.get("/api/leaderboards/overall").json()
    assert len(ol["entries"]) == 6
    assert all(e["matches_played"] == 2 for e in ol["entries"])

    # Deactivate a player (Evan) and verify historical record is preserved on Overall Leaderboard
    r = client.delete(f"/api/players/{player_ids[4]}", headers=ADMIN_HEADERS)
    assert r.status_code == 200
    assert r.json()["is_active"] is False

    ol_after = client.get("/api/leaderboards/overall").json()
    evan_entry = next(e for e in ol_after["entries"] if e["player_id"] == player_ids[4])
    assert evan_entry["matches_played"] == 2
    assert evan_entry["is_active"] is False


def test_odd_players_rotating_doubles_equal_matches():
    for n_players, session_day in [(5, date(2026, 11, 28)), (7, date(2026, 11, 29))]:
        player_ids = []
        for i in range(n_players):
            r = client.post(
                "/api/players",
                json={"name": f"OddPlayer-{n_players}-{i}"},
                headers=ADMIN_HEADERS,
            )
            assert r.status_code == 201
            player_ids.append(r.json()["id"])

        day_str = session_day.isoformat()
        r = client.post(
            "/api/sessions/generate-teams",
            json={"session_date": day_str, "player_ids": player_ids},
            headers=ADMIN_HEADERS,
        )
        assert r.status_code == 200
        assert len(r.json()["teams"]) == n_players * 2

        r = client.post(
            "/api/sessions/confirm-schedule",
            json={"session_date": day_str},
            headers=ADMIN_HEADERS,
        )
        assert r.status_code == 200
        matches = r.json()["matches"]
        assert len(matches) == n_players

        counts = {pid: 0 for pid in player_ids}
        for m in matches:
            match_players = [
                m["team1"]["player1"]["id"],
                m["team1"]["player2"]["id"],
                m["team2"]["player1"]["id"],
                m["team2"]["player2"]["id"],
            ]
            # No player appears twice in the same match
            assert len(set(match_players)) == 4
            for pid in match_players:
                counts[pid] += 1

        # Every single player gets an equal number of matches (4 each)
        assert all(c == 4 for c in counts.values())

        # Record a result on match 1 and check daily leaderboard
        m1 = matches[0]
        r = client.post(
            f"/api/matches/{m1['id']}/result",
            json={"winner_team_id": m1["team1"]["id"]},
            headers=ADMIN_HEADERS,
        )
        assert r.status_code == 200
        dl = client.get(f"/api/leaderboards/daily?session_date={day_str}").json()
        assert len(dl["entries"]) == n_players
        assert sum(e["total_points"] for e in dl["entries"]) == 0


def test_multiple_tournaments_same_day_and_dashboard():
    player_ids = []
    for i in range(4):
        r = client.post("/api/players", json={"name": f"MultiP-{i}"}, headers=ADMIN_HEADERS)
        assert r.status_code == 201
        player_ids.append(r.json()["id"])

    day_str = date(2026, 12, 2).isoformat()

    # Tournament 1
    r = client.post(
        "/api/sessions/generate-teams",
        json={"session_date": day_str, "player_ids": player_ids},
        headers=ADMIN_HEADERS,
    )
    assert r.status_code == 200
    assert r.json()["session_number"] == 1
    s1 = client.post(
        "/api/sessions/confirm-schedule",
        json={"session_date": day_str},
        headers=ADMIN_HEADERS,
    ).json()
    m1 = s1["matches"][0]
    client.post(
        f"/api/matches/{m1['id']}/result",
        json={"winner_team_id": m1["team1"]["id"]},
        headers=ADMIN_HEADERS,
    )

    # Start Tournament 2 on the same day
    s2_new = client.post(
        "/api/sessions/new",
        json={"session_date": day_str},
        headers=ADMIN_HEADERS,
    )
    assert s2_new.status_code == 201
    s2_id = s2_new.json()["id"]
    assert s2_new.json()["session_number"] == 2

    client.post(
        "/api/sessions/generate-teams",
        json={"session_date": day_str, "session_id": s2_id, "player_ids": player_ids},
        headers=ADMIN_HEADERS,
    )
    s2 = client.post(
        "/api/sessions/confirm-schedule",
        json={"session_date": day_str, "session_id": s2_id},
        headers=ADMIN_HEADERS,
    ).json()
    m2 = s2["matches"][0]
    client.post(
        f"/api/matches/{m2['id']}/result",
        json={"winner_team_id": m2["team1"]["id"]},
        headers=ADMIN_HEADERS,
    )

    # Combined dashboard returns both day_sessions and aggregated daily leaderboard (2 matches each)
    dash = client.get(f"/api/dashboard?session_date={day_str}").json()
    assert len(dash["day_sessions"]) == 2
    assert all(e["matches_played"] == 2 for e in dash["daily_leaderboard"]["entries"])


