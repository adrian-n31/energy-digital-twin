import csv
import io
import math
import os
import time
from pathlib import Path
import psycopg2

TARGET_SITES = {"Hog", "Bear", "Robin"}
TARGET_YEAR = "2016"
MIN_COMPLETENESS = 0.90
CHUNK_SIZE = 50_000

DATA_DIR = (
    Path(__file__).resolve().parents[2]
    / "building-data-genome-project-2"
    / "data"
)
META_PATH = DATA_DIR / "metadata" / "metadata.csv"
ELEC_PATH = DATA_DIR / "meters" / "cleaned" / "electricity_cleaned.csv"


def parse_float(value):
    if value is None:
        return None
    text = value.strip()
    if text == "" or text.lower() in ("nan", "na", "null"):
        return None
    try:
        num = float(text)
    except ValueError:
        return None
    if math.isnan(num) or math.isinf(num):
        return None
    return num


def parse_text(value):
    if value is None:
        return None
    text = value.strip()
    if text == "" or text.lower() in ("nan", "na", "null"):
        return None
    return text


def main():
    start_time = time.time()

    if "DB_PASSWORD" not in os.environ:
        raise RuntimeError(
            'Seteaza intai parola: $env:DB_PASSWORD="add27"'
        )

    print(f"Citesc metadatele din: {META_PATH}")
    meta = {}
    with META_PATH.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            b_id = parse_text(row.get("building_id"))
            if not b_id:
                continue
            site_id = parse_text(row.get("site_id")) or b_id.split("_")[0]
            if site_id not in TARGET_SITES:
                continue
            meta[b_id] = {
                "site_id": site_id,
                "building_type": parse_text(row.get("primaryspaceusage")),
                "floor_area": parse_float(row.get("sqm")),
                "eui": parse_float(row.get("eui")),
            }

    print(f"Cladiri gasite in metadata pentru {sorted(TARGET_SITES)}: {len(meta)}")

    print(f"Verific completitudinea pentru anul {TARGET_YEAR}...")
    with ELEC_PATH.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.reader(f)
        header = [col.strip() for col in next(reader)]

        candidate_cols = [
            (idx, b_id)
            for idx, b_id in enumerate(header[1:], start=1)
            if b_id in meta
        ]
        valid_counts = [0] * len(candidate_cols)
        hours_in_year = 0

        for row in reader:
            if not row:
                continue
            ts = row[0].strip()
            if not ts.startswith(TARGET_YEAR + "-"):
                continue
            hours_in_year += 1
            row_len = len(row)
            for pos, (col_idx, _) in enumerate(candidate_cols):
                if col_idx < row_len and parse_float(row[col_idx]) is not None:
                    valid_counts[pos] += 1

    if hours_in_year == 0:
        raise RuntimeError(f"Nu am gasit randuri pentru anul {TARGET_YEAR} in CSV.")

    selected = []
    skipped_low_completeness = 0
    for (col_idx, b_id), count in zip(candidate_cols, valid_counts):
        if count / hours_in_year >= MIN_COMPLETENESS:
            selected.append((col_idx, b_id))
        else:
            skipped_low_completeness += 1

    print(
        f"Ore gasite in {TARGET_YEAR}: {hours_in_year} | "
        f"Cladiri selectate (>={int(MIN_COMPLETENESS * 100)}%): {len(selected)} | "
        f"Respinse: {skipped_low_completeness}"
    )

    missing_area = sum(1 for _, b_id in selected if meta[b_id]["floor_area"] is None)
    missing_eui = sum(1 for _, b_id in selected if meta[b_id]["eui"] is None)
    print(f"Din cele selectate: fara sqm={missing_area}, fara eui={missing_eui}")

    conn = psycopg2.connect(
        host="localhost",
        database="energy_digital_twin",
        user="postgres",
        password=os.environ["DB_PASSWORD"],
    )

    try:
        cursor = conn.cursor()

        selected_ids = {b_id for _, b_id in selected}
        cursor.execute("SELECT building_id FROM buildings")
        existing_all = {r[0] for r in cursor.fetchall()}
        outside = sorted(existing_all - selected_ids)
        if outside:
            print(
                f"Atentie: urmatoarele cladiri exista deja in DB dar nu au intrat "
                f"in filtrul de {int(MIN_COMPLETENESS * 100)}%: {outside}"
            )

        print("Inserez cladirile si contoarele in PostgreSQL...")
        col_to_meter = []

        for col_idx, b_id in selected:
            info = meta[b_id]
            cursor.execute(
                """
                INSERT INTO buildings (building_id, building_type, floor_area, eui)
                VALUES (%s, %s, %s, %s)
                ON CONFLICT (building_id) DO NOTHING
                """,
                (b_id, info["building_type"], info["floor_area"], info["eui"]),
            )
            cursor.execute(
                "SELECT id FROM buildings WHERE building_id = %s",
                (b_id,),
            )
            db_building_id = cursor.fetchone()[0]

            cursor.execute(
                """
                INSERT INTO meters (building_id, meter_type, is_active)
                SELECT %s, 'electricity', TRUE
                WHERE NOT EXISTS (
                    SELECT 1 FROM meters
                    WHERE building_id = %s AND meter_type = 'electricity'
                )
                """,
                (db_building_id, db_building_id),
            )
            cursor.execute(
                """
                SELECT id FROM meters
                WHERE building_id = %s AND meter_type = 'electricity'
                ORDER BY id LIMIT 1
                """,
                (db_building_id,),
            )
            meter_id = cursor.fetchone()[0]
            col_to_meter.append((col_idx, meter_id))

        print("Pregatesc importul rapid (COPY) pentru masuratorile din 2016...")
        cursor.execute(
            """
            CREATE TEMP TABLE temp_readings (
                meter_id INT NOT NULL,
                timestamp TIMESTAMP NOT NULL,
                consumption_kwh FLOAT NOT NULL
            )
            """
        )

        buf = io.StringIO()
        buffered_rows = 0
        total_staged = 0
        skipped_missing = 0
        skipped_negative = 0

        with ELEC_PATH.open("r", encoding="utf-8-sig", newline="") as f:
            reader = csv.reader(f)
            next(reader)  # sarim header-ul

            for row in reader:
                if not row:
                    continue
                ts = row[0].strip()
                if not ts.startswith(TARGET_YEAR + "-"):
                    continue
                row_len = len(row)

                for col_idx, meter_id in col_to_meter:
                    if col_idx >= row_len:
                        skipped_missing += 1
                        continue
                    kwh = parse_float(row[col_idx])
                    if kwh is None:
                        skipped_missing += 1
                        continue
                    if kwh < 0:
                        skipped_negative += 1
                        continue

                    buf.write(f"{meter_id},{ts},{kwh}\n")
                    buffered_rows += 1

                    if buffered_rows >= CHUNK_SIZE:
                        buf.seek(0)
                        cursor.copy_from(
                            buf,
                            "temp_readings",
                            sep=",",
                            columns=("meter_id", "timestamp", "consumption_kwh"),
                        )
                        total_staged += buffered_rows
                        print(f"  Copiate in staging: {total_staged:,} randuri...")
                        buf = io.StringIO()
                        buffered_rows = 0

        if buffered_rows > 0:
            buf.seek(0)
            cursor.copy_from(
                buf,
                "temp_readings",
                sep=",",
                columns=("meter_id", "timestamp", "consumption_kwh"),
            )
            total_staged += buffered_rows

        print(
            f"Total in staging: {total_staged:,} | "
            f"Lipsa/NaN sarite: {skipped_missing:,} | "
            f"Negative sarite: {skipped_negative:,}"
        )

        print("Mut masuratorile in energy_readings (ignorand eventualele duplicate)...")
        cursor.execute(
            """
            INSERT INTO energy_readings (meter_id, timestamp, consumption_kwh)
            SELECT meter_id, timestamp, consumption_kwh
            FROM temp_readings
            ON CONFLICT (meter_id, timestamp) DO NOTHING
            """
        )
        inserted_rows = cursor.rowcount
        print(f"Masuratori noi inserate: {inserted_rows:,}")

        conn.commit()

        print("Creez indexul pe timestamp si actualizez statisticile PostgreSQL...")
        cursor.execute(
            """
            CREATE INDEX IF NOT EXISTS idx_energy_readings_timestamp
            ON energy_readings (timestamp)
            """
        )
        cursor.execute("ANALYZE buildings")
        cursor.execute("ANALYZE meters")
        cursor.execute("ANALYZE energy_readings")
        conn.commit()

        print("\n--- REZUMAT BAZA DE DATE ---")
        cursor.execute(
            """
            SELECT split_part(building_id, '_', 1) AS site, COUNT(*)
            FROM buildings
            GROUP BY site
            ORDER BY site
            """
        )
        for site, cnt in cursor.fetchall():
            print(f"Cladiri in {site}: {cnt}")

        cursor.execute("SELECT COUNT(*) FROM meters")
        print(f"Total contoare: {cursor.fetchone()[0]:,}")

        cursor.execute(
            "SELECT COUNT(*), MIN(timestamp), MAX(timestamp) FROM energy_readings"
        )
        total_r, min_ts, max_ts = cursor.fetchone()
        print(f"Total masuratori: {total_r:,} (interval: {min_ts} -> {max_ts})")

        cursor.close()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()

    elapsed = time.time() - start_time
    print(f"\nImport finalizat in {elapsed:.1f} secunde!")


if __name__ == "__main__":
    main()