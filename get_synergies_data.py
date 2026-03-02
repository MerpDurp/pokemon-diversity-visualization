import pandas as pd
import json
import random
from itertools import combinations
from collections import defaultdict

# SAMPLE JSON FORMAT: *note: link source/target are INDICES in nodes, NOT pokemon ids*
# {
#   "nodes": [
#     { "id": 6, "name": "Charizard", "usage": 123, "group": 1 },
#     { "id": 25, "name": "Pikachu", "usage": 500, "group": 1}
#   ],
#   "links": [
#     { "source": 0, "target": 1, "value": 3 }
#   ]
# }

# TODO: add the clustering logic here
def assign_group(pokemon_id, pokemon_name):
    """ Return an integer for clustering logic """
    
    # placeholder
    return random.randint(1, 100)

node_count = 0
df = pd.read_csv("processed_data/pokemon_data.csv")

# create team identifier (player-tournament-category) and group data frame by team id
df["team_id"] = (
    df["player_name"].astype(str) + "_" +
    df["tournament_name"].astype(str) + "_" +
    df["category"].astype(str)
)

teams = df.groupby("team_id")

node_usage = defaultdict(int)
link_counts = defaultdict(int)

# for each team, get pokemon ids and usage counts
for team_id, team_data in teams:
    
    pokemon_ids = team_data["pokemon_id"].unique()

    for pid in pokemon_ids:
        node_usage[pid] += 1

    for pair in combinations(sorted(pokemon_ids), 2):
        link_counts[pair] += 1

# map of id -> name
pokemon_names = (
    df[["pokemon_id", "pokemon_name"]]
    .drop_duplicates()
    .set_index("pokemon_id")["pokemon_name"]
    .to_dict()
)

# nodes list
nodes = []

for pid, usage in node_usage.items():
    name = pokemon_names.get(pid, "")
    group = assign_group(pid, name)
    
    nodes.append({"id": int(pid), "name": name, "usage": usage, "group": group})
    node_count += 1

# Create mapping from pokemon_id to index in nodes list
id_to_index = { node["id"]: i for i, node in enumerate(nodes) }

# links list
links = []
for (source, target), value in link_counts.items():
    links.append({"source": id_to_index[int(source)], "target": id_to_index[int(target)], "value": value})

network_json = {
    "nodes": nodes,
    "links": links
}

with open("processed_data/pokemon_synergies.json", "w", encoding="utf-8") as f:
    json.dump(network_json, f, indent=2)

print(f"JSON synergies SUCCESS: node count = {node_count}")