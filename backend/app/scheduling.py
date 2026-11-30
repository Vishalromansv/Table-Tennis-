import random
from typing import Dict, List, Optional, Tuple

TEAM_NAMES = [
    "Sage Smashers",
    "Cream Spinners",
    "Amber Aces",
    "Forest Flyers",
    "Terracotta Titans",
    "Ochre Owls",
    "Moss Masters",
    "Golden Grips",
    "Pebble Paddles",
    "Cedar Chargers",
    "Honey Hitters",
    "Pine Pioneers",
]


def pair_key(p1: str, p2: str) -> Tuple[str, str]:
    return (p1, p2) if p1 <= p2 else (p2, p1)


def generate_balanced_teams(
    player_ids: List[str],
    teammate_history: Optional[Dict[Tuple[str, str], int]] = None,
    trials: int = 250,
) -> List[Tuple[str, str, str]]:
    """
    Randomly divide an even list of players into teams of two while minimizing
    repeated historical teammate pairings.

    Returns a list of (team_name, player1_id, player2_id).
    """
    if len(player_ids) < 4 or len(player_ids) % 2 != 0:
        raise ValueError("Doubles requires an even number of players (at least 4).")

    history = teammate_history or {}
    best_pairs: Optional[List[Tuple[str, str]]] = None
    best_score = float("inf")

    for _ in range(trials):
        shuffled = list(player_ids)
        random.shuffle(shuffled)
        pairs = [(shuffled[i], shuffled[i + 1]) for i in range(0, len(shuffled), 2)]
        # Add small random jitter so reshuffling among equally good pairings stays fresh
        score = sum(history.get(pair_key(a, b), 0) ** 2 for a, b in pairs) + random.uniform(0, 0.25)
        if score < best_score:
            best_score = score
            best_pairs = pairs

    assert best_pairs is not None
    names = list(TEAM_NAMES)
    random.shuffle(names)

    result: List[Tuple[str, str, str]] = []
    for idx, (p1, p2) in enumerate(best_pairs):
        name = names[idx] if idx < len(names) else f"Team {idx + 1}"
        result.append((name, p1, p2))
    return result


def generate_balanced_schedule(
    team_ids: List[str],
) -> List[Tuple[int, int, str, str]]:
    """
    Generate a balanced round-robin match schedule using the Circle Method.
    Every team plays every other team once, guaranteeing an equal number of matches
    per team (and per player) while spacing out rounds.

    Returns a list of (match_number, round_number, team1_id, team2_id).
    """
    if len(team_ids) < 2:
        raise ValueError("At least 2 teams are required to generate a match schedule.")

    teams: List[Optional[str]] = list(team_ids)
    random.shuffle(teams)

    if len(teams) % 2 == 1:
        teams.append(None)  # Bye slot for odd number of teams

    n = len(teams)
    num_rounds = n - 1
    half = n // 2

    scheduled: List[Tuple[int, int, str, str]] = []
    match_number = 1

    rotation = list(teams)
    for round_idx in range(1, num_rounds + 1):
        for i in range(half):
            t1 = rotation[i]
            t2 = rotation[n - 1 - i]
            if t1 is not None and t2 is not None:
                # Alternate home/away for fairness
                if round_idx % 2 == 0 and i == 0:
                    scheduled.append((match_number, round_idx, t2, t1))
                else:
                    scheduled.append((match_number, round_idx, t1, t2))
                match_number += 1

        # Rotate all except index 0
        rotation = [rotation[0]] + [rotation[-1]] + rotation[1:-1]

    return scheduled


def generate_odd_rotating_schedule(
    player_ids: List[str],
    teammate_history: Optional[Dict[Tuple[str, str], int]] = None,
    trials: int = 300,
) -> List[Tuple[int, str, str, str, str, str, str]]:
    """
    For an odd number of players (N >= 5), generate N rotating doubles matches
    where every player plays exactly 4 matches (1 match = 4 players, 2v2),
    minimizing repeated teammates and opponents.

    Returns a list of:
      (match_number, team1_name, t1_p1, t1_p2, team2_name, t2_p1, t2_p2)
    """
    n = len(player_ids)
    if n < 5 or n % 2 == 0:
        raise ValueError("Rotating doubles requires an odd number of players (at least 5).")

    history = teammate_history or {}
    # Spread offsets mod N so players don't always sit out in clumps
    offsets = (0, 1, 2, 4 % n) if n >= 7 else (0, 1, 2, 3)

    best_matches: Optional[List[Tuple[Tuple[str, str], Tuple[str, str]]]] = None
    best_score = float("inf")

    for _ in range(trials):
        shuffled = list(player_ids)
        random.shuffle(shuffled)

        candidate_matches: List[Tuple[Tuple[str, str], Tuple[str, str]]] = []
        local_teammates: Dict[Tuple[str, str], int] = dict(history)
        local_opponents: Dict[Tuple[str, str], int] = {}
        total_score = 0.0

        for i in range(n):
            group = [shuffled[(i + off) % n] for off in offsets]
            a, b, c, d = group
            splits = [
                ((a, b), (c, d)),
                ((a, c), (b, d)),
                ((a, d), (b, c)),
            ]
            random.shuffle(splits)

            best_split = splits[0]
            best_split_score = float("inf")
            for t1, t2 in splits:
                tm_pen = (
                    local_teammates.get(pair_key(*t1), 0) ** 2
                    + local_teammates.get(pair_key(*t2), 0) ** 2
                )
                opp_pen = sum(
                    local_opponents.get(pair_key(x, y), 0) ** 2
                    for x in t1
                    for y in t2
                )
                s = tm_pen * 2.0 + opp_pen + random.uniform(0, 0.15)
                if s < best_split_score:
                    best_split_score = s
                    best_split = (t1, t2)

            t1, t2 = best_split
            candidate_matches.append((t1, t2))
            total_score += best_split_score

            for team in (t1, t2):
                k = pair_key(*team)
                local_teammates[k] = local_teammates.get(k, 0) + 1
            for x in t1:
                for y in t2:
                    k = pair_key(x, y)
                    local_opponents[k] = local_opponents.get(k, 0) + 1

        if total_score < best_score:
            best_score = total_score
            best_matches = candidate_matches

    assert best_matches is not None
    # Shuffle match order so no player plays all 4 matches consecutively if avoidable
    random.shuffle(best_matches)

    names = list(TEAM_NAMES)
    result: List[Tuple[int, str, str, str, str, str, str]] = []
    for idx, ((p1, p2), (p3, p4)) in enumerate(best_matches, start=1):
        t1_name = f"{names[(idx * 2 - 2) % len(names)]} (M{idx})"
        t2_name = f"{names[(idx * 2 - 1) % len(names)]} (M{idx})"
        result.append((idx, t1_name, p1, p2, t2_name, p3, p4))

    return result

