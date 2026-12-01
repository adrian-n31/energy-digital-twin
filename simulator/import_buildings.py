
import csv
import os
from pathlib import Path
import psycopg2

# 5 cladiri pt test
buildings = [
    "Hog_office_Almeda",
    "Hog_education_Casandra",
    "Hog_lodging_Francisco",
    "Hog_public_Crystal",
    "Hog_assembly_Colette"
]

csv_path = Path(__file__).resolve().parents[2] / "building-data-genome-project-2" / "data" / "metadata" / "metadata.csv"

# conectare db PostgreSQL
conn = psycopg2.connect(
    host="localhost",
    database="energy_digital_twin",
    user="postgres",
    password=os.environ["DB_PASSWORD"]
)

cursor = conn.cursor()

# citire csv
with open(csv_path, newline="", encoding="utf-8-sig") as file:
    reader = csv.DictReader(file)

    for row in reader:
        if row["building_id"] in buildings:

            # introducre cladire
            cursor.execute("""
                INSERT INTO buildings
                    (building_id, building_type, floor_area, eui)
                VALUES (%s, %s, %s, %s)
                ON CONFLICT (building_id) DO NOTHING
            """, (
                row["building_id"],
                row["primaryspaceusage"],
                float(row["sqm"]) if row["sqm"] else None,
                float(row["eui"]) if row["eui"] else None
            ))

            # id cladrie introdusa
            cursor.execute(
                "SELECT id FROM buildings WHERE building_id = %s",
                (row["building_id"],)
            )

            building_id = cursor.fetchone()[0]

            # contor virtual pt cladire
            cursor.execute("""
                INSERT INTO meters (building_id)
                SELECT %s
                WHERE NOT EXISTS (
                    SELECT 1 FROM meters WHERE building_id = %s
                )
            """, (building_id, building_id))

            print("Procesata:", row["building_id"])

conn.commit()
cursor.close()
conn.close()

print("Import finalizat!")
