"""Build the local USDA food index from official FoodData Central CSV archives."""

import csv
import io
import json
import sys
import zipfile
from pathlib import Path


NUTRIENTS = {
    "1008": "kcal",
    "1003": "protein",
    "1005": "carbs",
    "1004": "fat",
    "1079": "fiber",
    "2000": "sugar",
    "1093": "sodium",
    "208": "kcal",
    "203": "protein",
    "205": "carbs",
    "204": "fat",
    "291": "fiber",
    "269": "sugar",
    "307": "sodium",
}
REQUIRED = ("kcal", "protein", "carbs", "fat")
SOURCE_TYPES = {"sr_legacy_food": "sr", "survey_fndds_food": "survey"}
COMMON_FOODS = {173944, 168878, 172421, 173424}


def rows(archive, member):
    path = next((name for name in archive.namelist() if Path(name).name == member), None)
    if path:
        with archive.open(path) as stream:
            yield from csv.DictReader(io.TextIOWrapper(stream, encoding="utf-8-sig"))


def parse_float(value):
    try:
        return round(float(value), 3)
    except (TypeError, ValueError):
        return None


def read_archive(path):
    with zipfile.ZipFile(path) as archive:
        foods = {
            row["fdc_id"]: {
                "id": int(row["fdc_id"]),
                "name": row["description"].strip(),
                "source": SOURCE_TYPES[row["data_type"]],
            }
            for row in rows(archive, "food.csv")
            if row["data_type"] in SOURCE_TYPES and row["description"].strip()
        }

        for row in rows(archive, "food_nutrient.csv"):
            food = foods.get(row["fdc_id"])
            key = NUTRIENTS.get(row["nutrient_id"])
            amount = parse_float(row["amount"])
            if food is not None and key and amount is not None and 0 <= amount:
                food.setdefault(key, amount)

        for row in rows(archive, "food_portion.csv"):
            food = foods.get(row["fdc_id"])
            grams = parse_float(row.get("gram_weight"))
            if food is None or grams is None or grams <= 0:
                continue
            description = (row.get("portion_description") or "").strip()
            modifier = (row.get("modifier") or "").strip()
            amount = (row.get("amount") or "").strip()
            if not description and modifier and not modifier.isdigit():
                description = f"{amount} {modifier}".strip()
            if not description or len(description) > 40 or description.isdigit():
                continue
            portions = food.setdefault("portions", [])
            if len(portions) < 3 and all(previous[0] != description for previous in portions):
                portions.append([description, grams])

        return [
            food for food in foods.values()
            if all(key in food for key in REQUIRED)
            and 0 <= food["kcal"] <= 1000
            and all(0 <= food[key] <= 100 for key in ("protein", "carbs", "fat"))
        ]


def ascii_rows(archive, member):
    path = next((name for name in archive.namelist() if Path(name).name.upper() == member), None)
    if path:
        with archive.open(path) as stream:
            yield from csv.reader(io.TextIOWrapper(stream, encoding="latin-1"), delimiter="^", quotechar="~")


def ascii_archive(path):
    nutrient_ids = {
        "208": "kcal", "203": "protein", "205": "carbs", "204": "fat",
        "291": "fiber", "269": "sugar", "307": "sodium",
    }
    aliases = {
        "Bananas, raw": 173944,
        "Rice, white, long-grain, regular, enriched, cooked": 168878,
        "Lentils, mature seeds, cooked, boiled, without salt": 172421,
        "Egg, whole, cooked, hard-boiled": 173424,
    }
    with zipfile.ZipFile(path) as archive:
        foods = {}
        for row in ascii_rows(archive, "FOOD_DES.TXT"):
            code, _, name, *_ = row
            foods[code] = {"id": aliases.get(name, 1_000_000 + int(code)), "name": name, "source": "legacy"}
        for row in ascii_rows(archive, "NUT_DATA.TXT"):
            code, nutrient, value, *_ = row
            key = nutrient_ids.get(nutrient)
            if code in foods and key:
                amount = parse_float(value)
                if amount is not None and amount >= 0:
                    foods[code].setdefault(key, amount)
        for row in ascii_rows(archive, "WEIGHT.TXT"):
            code, _, amount, description, weight, *_ = row
            grams = parse_float(weight)
            if code in foods and grams and grams > 0 and len(description) < 35:
                portions = foods[code].setdefault("portions", [])
                label = ("%g " % float(amount)) + description if amount else description
                if len(portions) < 3 and all(part[0] != label for part in portions):
                    portions.append([label, grams])
        return [food for food in foods.values() if all(key in food for key in REQUIRED)]


def import_archive(path):
    with zipfile.ZipFile(path) as archive:
        ascii_format = any(Path(name).name.upper() == "FOOD_DES.TXT" for name in archive.namelist())
    return ascii_archive(path) if ascii_format else read_archive(path)


def main():
    if len(sys.argv) < 3:
        raise SystemExit("Usage: python scripts/import-food.py OUTPUT ARCHIVE [ARCHIVE ...]")
    output = Path(sys.argv[1])
    indexed = {food["id"]: food for path in sys.argv[2:] for food in import_archive(path)}
    if not COMMON_FOODS <= indexed.keys():
        raise SystemExit("Expected USDA starter records are missing.")
    foods = sorted(indexed.values(), key=lambda food: (food["source"], food["name"].lower(), food["id"]))
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(foods, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Wrote {len(foods):,} USDA records to {output}.")


if __name__ == "__main__":
    main()

