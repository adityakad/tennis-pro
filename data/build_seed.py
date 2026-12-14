"""Build the API's seed data from Jeff Sackmann's open tennis datasets.

Usage:
    python data/build_seed.py <folder with the CSVs>

Needs, for each tour (atp, wta):
    {tour}_rankings_current.csv, {tour}_players.csv, {tour}_matches_{year}.csv

Writes api/TennisPro.Api/Data/Seed/{players,matches,meta}.json

Data: Jeff Sackmann / Tennis Abstract, CC BY-NC-SA 4.0
(https://github.com/JeffSackmann). Mirror used: Aneeshers/tennis-sackmann-archive.
"""
import csv
import json
import sys
from datetime import datetime
from pathlib import Path

TOURS = ("atp", "wta")
YEARS = (2025, 2026)
TOP_N = 200
OUT = Path(__file__).resolve().parent.parent / "api" / "TennisPro.Api" / "Data" / "Seed"

SURFACES = {"Hard", "Clay", "Grass", "Carpet"}

# Fix capitalisation quirks in the source data
NAME_FIXES = {"Us Open": "US Open", "Atp Finals": "ATP Finals", "Wta Finals": "WTA Finals"}


def read(path):
    with open(path, newline="", encoding="utf-8", errors="replace") as f:
        return list(csv.DictReader(f))


def to_int(v):
    try:
        return int(float(v))
    except (TypeError, ValueError):
        return None


def iso(yyyymmdd):
    try:
        return datetime.strptime(yyyymmdd, "%Y%m%d").date().isoformat()
    except (TypeError, ValueError):
        return None


def build(src: Path):
    players, matches, meta = [], [], {"rankingDates": {}}
    next_match_id = 1

    for tour in TOURS:
        rankings = read(src / f"{tour}_rankings_current.csv")
        latest = max(r["ranking_date"] for r in rankings)
        top = sorted(
            (r for r in rankings if r["ranking_date"] == latest and to_int(r["rank"])),
            key=lambda r: to_int(r["rank"]),
        )[:TOP_N]
        meta["rankingDates"][tour] = iso(latest)

        info = {p["player_id"]: p for p in read(src / f"{tour}_players.csv")}
        ids = set()
        for r in top:
            p = info.get(r["player"])
            if not p:
                continue
            pid = f"{tour}-{r['player']}"
            ids.add(r["player"])
            players.append({
                "id": pid,
                "tour": tour.upper(),
                "firstName": p.get("name_first", "").strip(),
                "lastName": p.get("name_last", "").strip(),
                "country": p.get("ioc", "").strip(),
                "hand": (p.get("hand") or "U").strip() or "U",
                "birthDate": iso(p.get("dob")),
                "heightCm": to_int(p.get("height")),
                "rank": to_int(r["rank"]),
                "points": to_int(r["points"]) or 0,
            })

        for year in YEARS:
            path = src / f"{tour}_matches_{year}.csv"
            if not path.exists():
                continue
            for m in read(path):
                if m["winner_id"] not in ids or m["loser_id"] not in ids:
                    continue
                if m["surface"] not in SURFACES or not m["score"].strip():
                    continue
                matches.append({
                    "id": next_match_id,
                    "tour": tour.upper(),
                    "tournament": NAME_FIXES.get(m["tourney_name"].strip(), m["tourney_name"].strip()),
                    "tournamentLevel": m["tourney_level"],
                    "surface": m["surface"],
                    "date": iso(m["tourney_date"]),
                    "round": m["round"],
                    "bestOf": to_int(m["best_of"]) or 3,
                    "score": m["score"].strip(),
                    "minutes": to_int(m["minutes"]),
                    "winnerId": f"{tour}-{m['winner_id']}",
                    "loserId": f"{tour}-{m['loser_id']}",
                    "winnerRank": to_int(m["winner_rank"]),
                    "loserRank": to_int(m["loser_rank"]),
                    "winnerAces": to_int(m["w_ace"]),
                    "loserAces": to_int(m["l_ace"]),
                })
                next_match_id += 1

    meta.update({
        "source": "Jeff Sackmann / Tennis Abstract",
        "sourceUrl": "https://github.com/JeffSackmann",
        "license": "CC BY-NC-SA 4.0",
        "players": len(players),
        "matches": len(matches),
    })
    return players, matches, meta


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    players, matches, meta = build(Path(sys.argv[1]))
    OUT.mkdir(parents=True, exist_ok=True)
    for name, data in (("players", players), ("matches", matches), ("meta", meta)):
        with open(OUT / f"{name}.json", "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    print(f"{meta['players']} players, {meta['matches']} matches, rankings {meta['rankingDates']}")


if __name__ == "__main__":
    main()
