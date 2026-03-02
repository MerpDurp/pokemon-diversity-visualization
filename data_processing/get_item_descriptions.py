import json
import requests
from pathlib import Path

# Constants
PROCESSED_DATA_DIR = Path("../processed_data")
POKEAPI_ITEM_BASE = "https://pokeapi.co/api/v2/item/"

with open(PROCESSED_DATA_DIR / "item_names.txt", "r") as f:
    lines = f.readlines()
    items = [i.strip() for i in lines]


items_dict = {}

for i in items:
    try:
        response = requests.get(f"{POKEAPI_ITEM_BASE}{i}")
    except Exception as e:
        print(f"Error fetching data for item {i}: {e}")
        continue

    if response.status_code == 200:
        print(f"item: {i}")
        item_data = response.json()

        description = ""
        entries = item_data.get("flavor_text_entries", [])

        for entry in entries:
            if entry["language"]["name"] == "en":
                description = entry["text"].replace("\n", " ").replace("\f", " ")
                break

        if description:
            print(f"description: {description}")
            items_dict[i] = description
        else:
            items_dict[i] = "No description available"

    else:
        print(f"Failed to fetch data for item {i}, status code: {response.status_code}")


with open(PROCESSED_DATA_DIR / "item_descriptions.json", "w", encoding="utf-8") as f:
    json.dump(items_dict, f, indent=2)
