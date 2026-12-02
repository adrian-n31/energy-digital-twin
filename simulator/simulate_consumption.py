import csv
import time
from pathlib import Path

buildings = [
    "Hog_office_Almeda",
    "Hog_education_Casandra",
    "Hog_lodging_Francisco",
    "Hog_public_Crystal",
    "Hog_assembly_Colette"
]

# secunde reale intre doua ore simulate
INTERVAL = 5

csv_path = (Path(__file__).resolve().parents[2]
            / "building-data-genome-project-2" / "data" / "meters"
            / "cleaned" / "electricity_cleaned.csv")

# citire csv
with open(csv_path, newline="", encoding="utf-8-sig") as file:
    reader = csv.reader(file)
    header = next(reader)

    # coloana fiecarei cladiri din fisier
    positions = {name: header.index(name) for name in buildings}

    # fiecare rand -> o ora 
    for row in reader:
        timestamp = row[0]
        print(f"\n=== {timestamp} ===")

        # afsare consum pt fiecare cladire
        for name, pos in positions.items():
            value = row[pos]

            # valoare lipsa in csv
            if value == "":
                print(f"{name}: lipsa masuratoare")
            else:
                print(f"{name}: {float(value):.2f} kWh")

        # pauza pana la urmatoarea ora simulata
        time.sleep(INTERVAL)