#!/usr/bin/env python3
"""Build the dashboard data and the static API from the dataset's release files.

Reads   <release>/cbi_interference_events.csv, cbi_interference_monthly.csv, codebook.md, README.md
Writes  docs/api/v1/   the API: JSON and CSV files
        docs/assets/data.js   the same data, compact, for the dashboard

Only the columns listed below are ever written, so a new column in the release (article text, say)
cannot reach the repository by accident. Needs Python 3.8+ and nothing else.

Usage: python3 build.py [--release ~/Dropbox/cb_pressure/release] [--repo crauh8/cbi-interference] [--status public]
"""
import argparse
import csv
import datetime
import json
import os
import re
import shutil
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
DOCS = os.path.join(HERE, "docs")
API = os.path.join(DOCS, "api", "v1")

TYPES = ["pressure", "dismissal", "legal_curb", "independence_granted"]
GROUPS = ["interference", "pressure", "pressure_ease", "pressure_tighten", "dismissal", "legal_curb",
          "legal_grant", "cb_resists", "cb_succumbs"]
DATED = ["interference", "pressure", "dismissal", "legal_curb", "legal_grant"]
EVENT_TEXT = ["event_id", "iso3", "country_name", "region", "dominant_type", "start", "end", "peak"]
EVENT_INT = ["duration_months", "cb_articles_at_start"]
EVENT_NUM = ["expected_articles", "articles_pressure", "articles_dismissal", "articles_legal_curb"]
EVENT_COLS = EVENT_TEXT + EVENT_INT + EVENT_NUM
MONTHLY_ID = ["iso3", "country_name", "region", "year", "month"]
MONTHLY_INT = ["cb_articles"] + [f"{p}_{g}" for p in ("event", "onset") for g in DATED]
MONTHLY_NUM = [f"{p}_{g}" for p in ("idx", "expected") for g in GROUPS]
MONTHLY_COLS = MONTHLY_ID + ["cb_articles"] + MONTHLY_NUM + MONTHLY_INT[1:]

# Names as shown in the dashboard; the API keeps the release's country_name as well.
CITATION = ('Rauh, Christopher (2026). "Measuring Political Pressure on Central Banks with News Text and Rules." '
            "Working paper.")
LICENSE = "CC BY 4.0"

SHORT = {"BOL": "Bolivia", "COD": "DR Congo", "IRN": "Iran", "KOR": "South Korea", "PRK": "North Korea",
         "LAO": "Laos", "MDA": "Moldova", "RUS": "Russia", "SYR": "Syria", "TWN": "Taiwan", "TZA": "Tanzania",
         "VEN": "Venezuela", "VNM": "Vietnam", "EMU": "Euro area", "WAEMU": "WAEMU", "CEMAC": "CEMAC",
         "ECCU": "ECCU", "BIH": "Bosnia & Herzegovina"}


def read(path):
    with open(path, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def num(x):
    if x == "":
        return None
    v = float(x)
    return int(v) if v == int(v) else v


def dump(obj, *path):
    p = os.path.join(API, *path)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, separators=(",", ":"), allow_nan=False)


def write_csv(rows, cols, *path):
    with open(os.path.join(API, *path), "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, cols, extrasaction="ignore", lineterminator="\n")
        w.writeheader()
        w.writerows(rows)


def check_columns(rows, cols, name):
    have = set(rows[0])
    missing = [c for c in cols if c not in have]
    if missing:
        sys.exit(f"{name}: missing columns {missing}. Nothing was written.")
    extra = sorted(have - set(cols))
    if extra:
        print(f"  note: {name} has columns that are not published: {', '.join(extra)}")


def codebook(path):
    """Variable definitions from the release codebook: {'monthly': [[name, text], ...], 'events': [...]}."""
    out, key = {"events": [], "monthly": []}, None
    for line in open(path, encoding="utf-8"):
        if line.startswith("## "):
            key = "events" if "events" in line else "monthly"
        m = re.match(r"\| ([^|]+?) \| (.+) \|\s*$", line)
        if m and key and m.group(1) != "Variable" and not m.group(1).startswith("---"):
            out[key].append([m.group(1), m.group(2)])
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--release", default="~/Dropbox/cb_pressure/release")
    ap.add_argument("--repo", default="crauh8/cbi-interference", help="GitHub owner/name, used in the API examples")
    ap.add_argument("--status", default="public", help='"public", or e.g. "private draft" (shown next to the version)')
    a = ap.parse_args()
    a.release = os.path.expanduser(a.release)

    ev = read(os.path.join(a.release, "cbi_interference_events.csv"))
    mo = read(os.path.join(a.release, "cbi_interference_monthly.csv"))
    check_columns(ev, EVENT_COLS, "events")
    check_columns(mo, MONTHLY_COLS, "monthly")
    book = codebook(os.path.join(a.release, "codebook.md"))
    head = open(os.path.join(a.release, "README.md"), encoding="utf-8").read()
    v = re.search(r"\((v[\w.]+)\)", head)
    version = v.group(1) if v else "unversioned"

    # Events. A legal curb and a grant that start in the same month share an id in the release, so grants get
    # the suffix "gra" here.
    for r in ev:
        if r["dominant_type"] == "independence_granted":
            r["event_id"] = f"{r['iso3']}-{r['start']}-gra"
    ids = [r["event_id"] for r in ev]
    if len(ids) != len(set(ids)):
        sys.exit("events: event_id is not unique. Nothing was written.")
    unknown = {r["dominant_type"] for r in ev} - set(TYPES)
    if unknown:
        sys.exit(f"events: unknown types {sorted(unknown)}. Nothing was written.")
    events = [{**{c: r[c] for c in EVENT_TEXT}, **{c: num(r[c]) for c in EVENT_INT + EVENT_NUM}} for r in ev]
    events.sort(key=lambda r: (r["start"], r["iso3"], r["event_id"]))

    # Monthly panel, by jurisdiction.
    by = {}
    for r in mo:
        r["ym"] = f"{int(r['year'])}-{int(r['month']):02d}"
        by.setdefault(r["iso3"], []).append(r)
    total = {}
    for iso, rows in by.items():
        rows.sort(key=lambda r: r["ym"])
        t = [int(r["year"]) * 12 + int(r["month"]) for r in rows]
        if t != list(range(t[0], t[0] + len(t))):
            sys.exit(f"monthly: {iso} has gaps or repeated months. Nothing was written.")
        for r in rows:
            total[r["ym"]] = total.get(r["ym"], 0) + int(float(r["cb_articles"]))
    missing = {r["iso3"] for r in events} - set(by)
    if missing:
        sys.exit(f"events: jurisdictions not in the monthly panel: {sorted(missing)}. Nothing was written.")

    # The last month is partial if it has under a quarter of the usual number of articles.
    months = sorted(total)
    usual = sorted(total[m] for m in months[-13:-1])[6]
    partial = total[months[-1]] < 0.25 * usual
    last_full = months[-2] if partial else months[-1]

    owner, name = a.repo.split("/")
    pages = f"https://{owner.lower()}.github.io/{name}/"

    # Clear the old API only now that every check has passed.
    shutil.rmtree(API, ignore_errors=True)
    os.makedirs(os.path.join(API, "countries"), exist_ok=True)

    inter = [r for r in events if r["dominant_type"] != "independence_granted"]
    counts = {"events": len(events), "interference": len(inter),
              **{t: sum(r["dominant_type"] == t for r in events) for t in TYPES},
              "jurisdictions": len(by), "jurisdictions_with_interference": len({r["iso3"] for r in inter}),
              "jurisdiction_months": len(mo)}
    meta = {"dataset": "Political interference with central banks", "author": "Christopher Rauh",
            "version": version, "status": a.status, "built": datetime.date.today().isoformat(),
            "license": LICENSE, "citation": CITATION, "url": pages,
            "first_month": months[0], "last_complete_month": last_full,
            "partial_month": months[-1] if partial else None}

    countries = []
    for iso in sorted(by):
        rows = by[iso]
        mine = [r for r in events if r["iso3"] == iso]
        info = {"iso3": iso, "name": SHORT.get(iso, rows[0]["country_name"]), "country_name": rows[0]["country_name"],
                "region": rows[0]["region"], "first_month": rows[0]["ym"], "last_month": rows[-1]["ym"],
                "cb_articles": sum(int(float(r["cb_articles"])) for r in rows),
                "episodes": {t: sum(r["dominant_type"] == t for r in mine) for t in TYPES}}
        countries.append(info)
        monthly = {"month": [r["ym"] for r in rows]}
        for c in MONTHLY_COLS[5:]:
            monthly[c] = [num(r[c]) for r in rows]
        dump({"meta": meta, "country": info, "events": mine, "monthly": monthly}, "countries", f"{iso}.json")

    dump({"meta": meta, "data": events}, "events.json")
    dump({"meta": meta, "data": countries}, "countries.json")
    dump({"meta": meta, **{k: [{"variable": n, "description": d} for n, d in t] for k, t in book.items()}},
         "codebook.json")
    write_csv(events, EVENT_COLS, "events.csv")
    write_csv(sorted(mo, key=lambda r: (r["iso3"], r["ym"])), MONTHLY_COLS, "monthly.csv")
    dump({**meta, "api": "v1", "counts": counts,
          "endpoints": {"events": ["events.json", "events.csv"], "countries": "countries.json",
                        "country": "countries/{iso3}.json", "monthly": "monthly.csv",
                        "codebook": "codebook.json"}}, "index.json")

    def r2(x):
        v = round(float(x), 2)
        return int(v) if v == int(v) else v
    series = {}
    for iso, rows in by.items():
        series[iso] = {"s": rows[0]["ym"], "n": [int(float(r["cb_articles"])) for r in rows],
                       **{k: [r2(r[f"expected_{g}"]) for r in rows] for k, g in
                          (("p", "pressure"), ("d", "dismissal"), ("l", "legal_curb"))}}
    data = {"meta": {**meta, "repo": a.repo, "counts": counts}, "countries": countries, "events": events,
            "codebook": book, "series": series}
    with open(os.path.join(DOCS, "assets", "data.js"), "w", encoding="utf-8") as f:
        f.write("window.CBI=" + json.dumps(data, ensure_ascii=False, separators=(",", ":"), allow_nan=False) + ";\n")

    size = sum(os.path.getsize(os.path.join(d, f)) for d, _, fs in os.walk(DOCS) for f in fs) / 1e6
    print(f"{version}: {counts['events']} events ({counts['interference']} interference in "
          f"{counts['jurisdictions_with_interference']} jurisdictions, {counts['independence_granted']} grants), "
          f"{len(by)} jurisdictions, {len(mo)} jurisdiction-months, {months[0]} to {last_full}"
          + (f" ({months[-1]} is partial)" if partial else "") + f". docs/ is {size:.1f} MB.")


if __name__ == "__main__":
    main()
