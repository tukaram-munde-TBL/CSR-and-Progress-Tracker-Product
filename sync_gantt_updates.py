"""Non-destructive incremental sync from Old Gantt DB to Merged DB.

Usage (PowerShell):
  $env:SUPABASE_SERVICE_ROLE_KEY_AMFNKKDMZICQZYKCPDKK = "<old_gantt_service_role_key>"
  $env:SUPABASE_SERVICE_ROLE_KEY = "<merged_service_role_key>"
  python sync_gantt_updates.py             # upsert all rows (preserves un-conflicting merged data)
  python sync_gantt_updates.py --only-missing  # insert only rows missing in merged DB
  python sync_gantt_updates.py --dry-run       # inspect row counts without writing
"""
import argparse
import json
import os
import re
import sys
import urllib.error
import urllib.request

OLD_GANTT_URL = "https://amfnkkdmzicqzykcpdkk.supabase.co"
OLD_GANTT_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY_AMFNKKDMZICQZYKCPDKK", "")
NEW_STG_URL = "https://cjtiikzjqxvsokysqcmd.supabase.co"
NEW_STG_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")

GANTT_TABLE_MAP = [
    ("projects", "gantt_projects"),
    ("tasks", "gantt_tasks"),
    ("time_logs", "gantt_time_logs"),
    ("expenses", "gantt_expenses"),
    ("client_bg_images", "gantt_client_bg_images"),
    ("map_markers", "gantt_map_markers"),
    ("client_evolutions", "gantt_client_evolutions"),
    ("mom_meetings", "gantt_mom_meetings"),
    ("mom_action_items", "gantt_mom_action_items"),
    ("mom_dropdown_options", "gantt_mom_dropdown_options"),
    ("client_roadmap", "gantt_client_roadmap"),
]


def clean_url(url: str) -> str:
    url = url.strip().rstrip("/")
    if url.endswith("/rest/v1"):
        url = url[:-8]
    return url


def fetch_all(url: str, key: str, table: str, select: str = "*") -> list:
    base = clean_url(url)
    rows = []
    page_size = 1000
    offset = 0
    while True:
        req = urllib.request.Request(f"{base}/rest/v1/{table}?select={select}")
        req.add_header("apikey", key)
        req.add_header("Authorization", f"Bearer {key}")
        req.add_header("Range-Unit", "items")
        req.add_header("Range", f"{offset}-{offset + page_size - 1}")
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                batch = json.loads(resp.read().decode())
                if not batch:
                    break
                rows.extend(batch)
                if len(batch) < page_size:
                    break
                offset += page_size
        except urllib.error.HTTPError as e:
            body = e.read().decode("utf-8", "replace")
            print(f"[WARN] Could not fetch {table} at offset {offset} ({e.code}): {body[:160]}")
            break
    return rows


def upsert_rows(url: str, key: str, table: str, rows: list, only_missing: bool = False) -> int:
    if not rows:
        return 0
    base = clean_url(url)
    prefer = "return=minimal, resolution=ignore-duplicates" if only_missing else "return=minimal, resolution=merge-duplicates"
    written = 0
    for idx, row in enumerate(rows):
        payload = dict(row)
        while True:
            req = urllib.request.Request(f"{base}/rest/v1/{table}", method="POST")
            req.add_header("apikey", key)
            req.add_header("Authorization", f"Bearer {key}")
            req.add_header("Content-Type", "application/json")
            req.add_header("Prefer", prefer)
            try:
                urllib.request.urlopen(req, data=json.dumps([payload]).encode(), timeout=20)
                written += 1
                break
            except urllib.error.HTTPError as e:
                err_body = e.read().decode("utf-8", "replace")
                try:
                    err_json = json.loads(err_body)
                    if err_json.get("code") == "PGRST204" and "Could not find the" in err_json.get("message", ""):
                        m = re.search(r"Could not find the '(.*?)' column", err_json["message"])
                        if m and m.group(1) in payload:
                            del payload[m.group(1)]
                            continue
                except Exception:
                    pass
                print(f"[ERROR] {table} row {idx + 1} (id={payload.get('id')}): {err_body[:200]}")
                break
    return written


def normalize_company_name(name: str) -> str:
    s = str(name or "").lower().strip()
    s = re.sub(r"\bfy\s*\d{2,4}\s*[-/]?\s*\d{2,4}\b", "", s)
    s = re.sub(r"\b(private\s+limited|pvt\.?\s*ltd\.?|limited|ltd\.?)\b", "", s)
    s = re.sub(r"[^a-z0-9]+", " ", s).strip()
    # Singularize simple trailing 's' on words (e.g. Konvertors -> konvertor)
    return " ".join(w[:-1] if len(w) > 3 and w.endswith("s") else w for w in s.split())


def main():
    parser = argparse.ArgumentParser(description="Incremental non-destructive Gantt data sync")
    parser.add_argument("--dry-run", action="store_true", help="Report counts only without writing")
    parser.add_argument("--only-missing", action="store_true", help="Insert only rows whose ID is not yet in merged DB")
    args = parser.parse_args()

    if not OLD_GANTT_KEY or not NEW_STG_KEY:
        print("ERROR: Set SUPABASE_SERVICE_ROLE_KEY_AMFNKKDMZICQZYKCPDKK and SUPABASE_SERVICE_ROLE_KEY env vars first.")
        sys.exit(1)

    old_clients = fetch_all(OLD_GANTT_URL, OLD_GANTT_KEY, "clients", "id,name")
    new_companies = fetch_all(NEW_STG_URL, NEW_STG_KEY, "companies", "id,name")

    by_name = {str(c.get("name", "")).strip().lower(): c["id"] for c in new_companies if c.get("name")}
    client_to_company = {}

    # 1. Exact ID or exact name match
    for c in old_clients:
        cname = str(c.get("name", "")).strip().lower()
        if any(nc["id"] == c["id"] for nc in new_companies):
            client_to_company[c["id"]] = c["id"]
        elif cname in by_name:
            client_to_company[c["id"]] = by_name[cname]

    # 2. Dynamic ground-truth match via shared row IDs already migrated into merged DB
    #    (Handles companies renamed during CSR+Gantt merge without any hardcoded names)
    id_bridge_tables = [
        ("projects", "gantt_projects"),
        ("tasks", "gantt_tasks"),
        ("time_logs", "gantt_time_logs"),
        ("mom_action_items", "gantt_mom_action_items"),
    ]
    for old_tbl, new_tbl in id_bridge_tables:
        if len(client_to_company) == len(old_clients):
            break
        old_links = {r["id"]: r.get("client_id") for r in fetch_all(OLD_GANTT_URL, OLD_GANTT_KEY, old_tbl, "id,client_id") if r.get("client_id")}
        for nr in fetch_all(NEW_STG_URL, NEW_STG_KEY, new_tbl, "id,client_id"):
            old_cid = old_links.get(nr.get("id"))
            new_cid = nr.get("client_id")
            if old_cid and new_cid and old_cid not in client_to_company:
                client_to_company[old_cid] = new_cid

    # 3. Normalized company name fallback (handles FY suffixes / Pvt Ltd / plurals dynamically)
    by_norm = {normalize_company_name(c["name"]): c["id"] for c in new_companies if c.get("name")}
    for c in old_clients:
        if c["id"] not in client_to_company:
            norm = normalize_company_name(c.get("name", ""))
            if norm in by_norm:
                client_to_company[c["id"]] = by_norm[norm]

    for c in old_clients:
        if c["id"] not in client_to_company:
            print(f"[WARN] Old client not matched in merged companies: {c.get('name')} ({c.get('id')})")

    print(f"Mapped {len(client_to_company)}/{len(old_clients)} old Gantt clients -> merged companies.")

    task_client_map = {}
    for t in fetch_all(OLD_GANTT_URL, OLD_GANTT_KEY, "tasks", "id,client_id"):
        cid = client_to_company.get(t.get("client_id"))
        if cid:
            task_client_map[t["id"]] = cid

    for old_tbl, new_tbl in GANTT_TABLE_MAP:
        old_rows = fetch_all(OLD_GANTT_URL, OLD_GANTT_KEY, old_tbl)
        existing_rows = fetch_all(NEW_STG_URL, NEW_STG_KEY, new_tbl, "id")
        existing_ids = {r["id"] for r in existing_rows if "id" in r}

        prepared = []
        skipped_unmapped = 0
        for r in old_rows:
            row = dict(r)
            old_cid = row.get("client_id")
            if old_cid:
                mapped_cid = client_to_company.get(old_cid)
                if not mapped_cid:
                    skipped_unmapped += 1
                    continue
                row["client_id"] = mapped_cid
            elif row.get("task_id") and row["task_id"] in task_client_map:
                row["client_id"] = task_client_map[row["task_id"]]

            if args.only_missing and row.get("id") in existing_ids:
                continue
            prepared.append(row)

        if args.dry_run:
            missing_cnt = sum(1 for r in prepared if r.get("id") not in existing_ids)
            print(f"{old_tbl} -> {new_tbl}: old={len(old_rows)}, merged={len(existing_rows)}, missing={missing_cnt}, skipped_unmapped={skipped_unmapped}")
        else:
            written = upsert_rows(NEW_STG_URL, NEW_STG_KEY, new_tbl, prepared, only_missing=args.only_missing)
            print(f"{old_tbl} -> {new_tbl}: old={len(old_rows)}, synced={written}, skipped_unmapped={skipped_unmapped}")


if __name__ == "__main__":
    main()
