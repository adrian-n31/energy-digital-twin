import csv
import json
import time
import urllib.error
import urllib.request
from pathlib import Path

API_BASE_URL = "http://localhost:8080/api"

# secunde reale intre doua ore simulate
INTERVAL = 5

csv_path = (
    Path(__file__).resolve().parents[2]
    / "building-data-genome-project-2"
    / "data"
    / "meters"
    / "cleaned"
    / "electricity_cleaned.csv"
)


def get_active_meters():
    """Preia din backend maparea building_id -> meter_id pentru contoarele active."""
    with urllib.request.urlopen(f"{API_BASE_URL}/meters/active") as response:
        meters = json.loads(response.read().decode("utf-8"))
        return {m["building"]["buildingId"]: m["id"] for m in meters}


def send_reading(meter_id, timestamp, consumption_kwh):
    """Trimite o masuratoare orara catre backend."""
    payload = json.dumps({
        "meterId": meter_id,
        "timestamp": timestamp,
        "consumptionKwh": consumption_kwh
    }).encode("utf-8")

    req = urllib.request.Request(
        f"{API_BASE_URL}/readings",
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST"
    )

    with urllib.request.urlopen(req) as response:
        return response.status


def run_simulation():
    meters_map = get_active_meters()
    print(f"Contoare active preluate din backend: {meters_map}")

    with open(csv_path, newline="", encoding="utf-8-sig") as file:
        reader = csv.reader(file)
        header = next(reader)

        # pozitia coloanei din CSV pentru fiecare cladire activa
        positions = {
            building_id: (header.index(building_id), meter_id)
            for building_id, meter_id in meters_map.items()
            if building_id in header
        }

        for row in reader:
            timestamp = row[0]
            print(f"\n=== {timestamp} ===")

            for building_id, (pos, meter_id) in positions.items():
                value = row[pos]

                if value == "" or value == "NA":
                    print(f"{building_id}: lipsa masuratoare")
                else:
                    kwh = float(value)
                    status = send_reading(meter_id, timestamp, kwh)
                    stare = "salvat" if status == 201 else "exista deja"
                    print(f"{building_id} (meter {meter_id}): {kwh:.2f} kWh -> {stare} ({status})")

            time.sleep(INTERVAL)


if __name__ == "__main__":
    try:
        run_simulation()
    except urllib.error.URLError as e:
        print(f"Eroare de conexiune la backend ({API_BASE_URL}): {e}")
    except KeyboardInterrupt:
        print("\nSimulator oprit.")