import pandas as pd
import numpy as np
import json
import random
from itertools import combinations
from collections import defaultdict
import networkx as nx
from networkx.algorithms import community

# SAMPLE JSON FORMAT: *note: link source/target are INDICES in nodes, NOT pokemon ids*
# {
#   "nodes": [
#     { "id": 6, "name": "Charizard", "usage": 123, "group_1": 1, "group_2": 3, "group_3": 0 },
#     { "id": 25, "name": "Pikachu", "usage": 500, "group_1": 1, "group_2": 3, "group_3": 4 }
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
    
    nodes.append({"id": int(pid), "name": name, "usage": usage})
    node_count += 1

# Create mapping from pokemon_id to index in nodes list
id_to_index = { node["id"]: i for i, node in enumerate(nodes) }

# links list
links = []
for (source, target), value in link_counts.items():
    links.append({"source": id_to_index[int(source)], "target": id_to_index[int(target)], "value": value})

n = len(nodes)
matrix = np.zeros((n, n), dtype=int)

for link in links:
    i, j, v = link["source"], link["target"], link["value"]
    matrix[i, j] = v
    matrix[j, i] = v


print("generating communities")
G = nx.from_numpy_array(matrix)
communities_1 = community.greedy_modularity_communities(G)
communities_2 = community.louvain_communities(G)
communities_3  = community.asyn_fluidc(G, k=10)  # max number of distinc colours in d3 scale

node_to_group_1 = {node_idx: group_idx for group_idx, comm in enumerate(communities_1) for node_idx in comm}
node_to_group_2 = {node_idx: group_idx for group_idx, comm in enumerate(communities_2) for node_idx in comm}
node_to_group_3 = {node_idx: group_idx for group_idx, comm in enumerate(communities_3) for node_idx in comm}

for i, node in enumerate(nodes):
    node["group_1"] = node_to_group_1.get(i, -1)
    node["group_2"] = node_to_group_2.get(i, -1)
    node["group_3"] = node_to_group_3.get(i, -1)
    

network_json = {
    "nodes": nodes,
    "links": links
}

with open("processed_data/pokemon_synergies.json", "w", encoding="utf-8") as f:
    json.dump(network_json, f, indent=2)

print(f"JSON synergies SUCCESS: node count = {node_count}")