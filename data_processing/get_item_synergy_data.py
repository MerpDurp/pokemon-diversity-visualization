from __future__ import annotations

import csv
from collections import defaultdict
from pathlib import Path


REPO_ROOT = Path(__file__).resolve().parents[1]
PROCESSED_DIR = REPO_ROOT / "processed_data"
INPUT_PATH = PROCESSED_DIR / "pokemon_data.csv"
COUNTS_OUTPUT_PATH = PROCESSED_DIR / "pokemon_item_co_occurrence_pairs.csv"
MATRIX_OUTPUT_PATH = PROCESSED_DIR / "pokemon_item_co_occurrence_matrix.csv"


def clean(value: str | None) -> str:
    return (value or "").strip()


def compute_counts() -> tuple[dict[tuple[str, str], int], list[str], list[str]]:
    counts: dict[tuple[str, int, str], int] = defaultdict(int)
    pokemon_set: dict[str, int] = {} 
    item_set: set[str] = set()

    with INPUT_PATH.open("r", newline="", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            pokemon = clean(row.get("pokemon_name"))
            item = clean(row.get("item"))
            pokemon_id = clean(row.get("pokemon_id"))

            if not pokemon or not item or item == "None":
                continue

            counts[(pokemon, int(pokemon_id), item)] += 1
            pokemon_set[pokemon] = int(pokemon_id)
            item_set.add(item)

    return counts, sorted(pokemon_set.items()), sorted(item_set)


def write_counts(counts: dict[tuple[str, str], int]) -> None:
    COUNTS_OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    with COUNTS_OUTPUT_PATH.open("w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(["pokemon_name", "pokemon_id", "item", "co_occurrence"])
        for (pokemon, pokemon_id, item), value in sorted(counts.items()):
            writer.writerow([pokemon, pokemon_id, item, value])


def write_matrix(
    counts: dict[tuple[str, str], int], pokemon_names: list[str], item_names: list[str]
) -> None:
    MATRIX_OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    with MATRIX_OUTPUT_PATH.open("w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(["pokemon_name", "pokemon_id", *item_names])
        for pokemon, pokemon_id in pokemon_names:
            row = [pokemon, pokemon_id]
            row.extend(counts.get((pokemon, pokemon_id, item), 0) for item in item_names)
            writer.writerow(row)


def main() -> None:
    counts, pokemon_names, item_names = compute_counts()
    write_counts(counts)
    write_matrix(counts, pokemon_names, item_names)

    print(f"Wrote {len(counts)} pokemon-item pairs to {COUNTS_OUTPUT_PATH}")
    print(
        "Wrote "
        f"{len(pokemon_names)} x {len(item_names)} pokemon-item matrix to {MATRIX_OUTPUT_PATH}"
    )


if __name__ == "__main__":
    main()