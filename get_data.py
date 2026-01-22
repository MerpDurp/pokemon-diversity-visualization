import requests
import polars as pl
from pathlib import Path
import re
import json
import logging

# configure logging to file
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s',
    handlers=[
        logging.FileHandler('get_data.log', mode='w'),
    ]
)
logger = logging.getLogger(__name__)

RECORD_SCHEMA = pl.Struct({
    "wins": pl.Int64,
    "losses": pl.Int64,
    "ties": pl.Int64,
})

RESISTANCES_SCHEMA = pl.Struct({
    "self": pl.Float64,
    "opp": pl.Float64,
    "oppopp": pl.Float64,
})

# single pokemon in a deck (6 pokemon)
POKEMON_SCHEMA = pl.Struct({
    "id": pl.Int64, # may be stored as string in the json
    "name": pl.String,
    "teratype": pl.String,
    "ability": pl.String,
    "item": pl.String,
    "moves": pl.List(pl.String), # badges in the json
})

PLAYER_SCHEMA = pl.Schema({
    "name": pl.String,
    "placing": pl.Int64,
    "record": RECORD_SCHEMA,
    "resistances": RESISTANCES_SCHEMA,
    "decklist": pl.List(POKEMON_SCHEMA),
    "drop": pl.Int64,
    "rounds": pl.String,  # cannot use struct for dynamic keys
})



def download_data():
    """Download all available Pokemon VGC tournament data.
    """
    # copied from https://www.pokedata.ovh/standingsVGC/
    data_page = """
    <body>
    <div class="topnav">
    <a href="https://www.pokedata.ovh">Home</a>
    <a href="https://www.pokedata.ovh/standings">TCG Standings</a>
    <a class="active" href="https://www.pokedata.ovh/standingsVGC">VG Standings</a>
    <a href="https://www.pokedata.ovh/events">Pokémon Events</a>
    </div><br><br><br>
    <h2>VGC Tournaments' Standings</h2>


    <div class="flex-parent jc-center"><button onclick="location.href='0000165/'" type="button" style="width:90%">Toronto Pokémon VGC Challenge #1
    - January 16-18, 2026</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000164/'" type="button" style="width:90%">2026 Toronto Pokémon VGC Regional Championships
    - January 16-18, 2026</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000163/'" type="button" style="width:90%">2026 Stuttgart Pokémon VGC Regional Championships
    - November 29-30, 2025</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000162/'" type="button" style="width:90%">2026 Latin America Pokémon VGC International Championships
    - November 21-23, 2025</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000161/'" type="button" style="width:90%">Buenos Aires Special Championships 2026 - VG
    - November 15-16, 2025</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000160/'" type="button" style="width:90%">2026 Las Vegas Pokémon VGC Regional Championships
    - November 14-16, 2025</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000159/'" type="button" style="width:90%">2026 Gdańsk Pokémon VGC Regional Championships
    - November 1-2, 2025</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000158/'" type="button" style="width:90%">2026 Brisbane Pokémon VGC Regional Championships
    - November 1-2, 2025</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000157/'" type="button" style="width:90%">2026 Lille Pokémon VGC Regional Championships
    - October 25-26, 2025</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000156/'" type="button" style="width:90%">2026 Fall Pokémon Professor VGC Online Cup
    - October 18, 2025</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000154/'" type="button" style="width:90%">2026 Belo Horizonte Pokémon VGC Regional Championships
    - October 11-12, 2025</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000155/'" type="button" style="width:90%">2026 Milwaukee Pokémon VGC Regional Championships
    - October 10-12, 2025</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000153/'" type="button" style="width:90%">2026 Pittsburgh Pokémon VGC Regional Championships
    - September 19-21, 2025</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000152/'" type="button" style="width:90%">2026 Monterrey Pokémon VGC Regional Championships
    - September 13-14, 2025</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000151/'" type="button" style="width:90%">2026 Frankfurt Pokémon VGC Regional Championships
    - September 13-14, 2025</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000150/'" type="button" style="width:90%">Pokémon VGC World Championship 2025
    - August 15-17, 2025</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000149/'" type="button" style="width:90%">North America Pokémon VGC International Championship 2025
    - June 13-15, 2025</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000148/'" type="button" style="width:90%">Bologna Pokémon VGC Special Event 2025
    - May 31-June 1, 2025</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000147/'" type="button" style="width:90%">Portland Pokémon VGC Regional Championship 2025
    - May 23-25, 2025</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000146/'" type="button" style="width:90%">Santiago Pokémon VGC Regional Championship 2025
    - May 17-18, 2025</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000145/'" type="button" style="width:90%">Utrecht Pokémon VGC Special Event 2025
    - May 17-18, 2025</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000144/'" type="button" style="width:90%">Melbourne Pokémon VGC Regional Championship 2025
    - May 17-18, 2025</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000143/'" type="button" style="width:90%">Milwaukee Pokémon VGC Regional Championship 2025
    - May 2-4, 2025</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000142/'" type="button" style="width:90%">Seville Pokémon VGC Special Event 2025
    - April 26-27, 2025</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000141/'" type="button" style="width:90%">Monterrey Pokémon VGC Regional Championship 2025
    - April 19-20, 2025</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000140/'" type="button" style="width:90%">Atlanta Pokémon VGC Regional Championship 2025
    - April 11-13, 2025</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000139/'" type="button" style="width:90%">Brisbane Pokémon VGC Regional Championship 2025
    - March 29-30, 2025</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000138/'" type="button" style="width:90%">Stockholm Pokémon VGC Regional Championship 2025
    - March 22-23, 2025</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000136/'" type="button" style="width:90%">Fortaleza Pokémon VGC Regional Championship 2025
    - March 8-9, 2025</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000137/'" type="button" style="width:90%">Vancouver Pokémon VGC Regional Championship 2025
    - March 7-9, 2025</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000135/'" type="button" style="width:90%">Europe Pokémon VGC International Championship 2025
    - February 21-23, 2025</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000134/'" type="button" style="width:90%">2025 Puerto Rico VG Special Event
    - February 15-16, 2025</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000133/'" type="button" style="width:90%">Merida Pokémon VGC Regional Championship 2025
    - February 8-9, 2025</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000132/'" type="button" style="width:90%">San Antonio Pokémon VGC Regional Championship 2025
    - January 24-26, 2025</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000131/'" type="button" style="width:90%">Rio de Janeiro Pokémon VGC Regional Championship 2025
    - January 18-19, 2025</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000130/'" type="button" style="width:90%">Birmingham Pokémon VGC Regional Championship 2025
    - January 18-19, 2025</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000082/'" type="button" style="width:90%">Pokémon VGC Professor Cup Online Winter 2025
    - January 4, 2025</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000129/'" type="button" style="width:90%">Toronto Pokémon VGC Regional Championship 2025
    - December 13-15, 2024</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000128/'" type="button" style="width:90%">2025 Bogotá VG Special Event - Masters
    - December 7-8, 2024</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000127/'" type="button" style="width:90%">Perth Pokémon VGC Regional Championship 2025
    - December 7-8, 2024</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000126/'" type="button" style="width:90%">Stuttgart Pokémon VGC Regional Championship 2025
    - November 30-December 1, 2024</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000125/'" type="button" style="width:90%">Sacramento Pokémon VGC Regional Championship 2025
    - November 22-24, 2024</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000124/'" type="button" style="width:90%">Latin America Pokémon VGC International Championship 2025
    - November 15-17, 2024</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000123/'" type="button" style="width:90%">2025 Buenos Aires VG Special Event
    - November 9-10, 2024</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000122/'" type="button" style="width:90%">Gdansk Pokémon VGC Regional Championship 2025
    - November 2-3, 2024</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000121/'" type="button" style="width:90%">Lille Pokémon VGC Cup
    - October 19-20, 2024</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000120/'" type="button" style="width:90%">Lille Pokémon VGC Regional Championship 2025
    - October 19-20, 2024</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000119/'" type="button" style="width:90%">Louisville Pokémon VGC Regional Championship 2025
    - October 11-13, 2024</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000118/'" type="button" style="width:90%">2025 Lima VG Special Event - Masters
    - October 4-5, 2024</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000117/'" type="button" style="width:90%">Joinville Pokémon VGC Regional Championship 2025
    - September 28-29, 2024</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000116/'" type="button" style="width:90%">Dortmund Pokémon VGC Regional Championship 2025
    - September 28-29, 2024</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000115/'" type="button" style="width:90%">Baltimore Pokémon VGC Regional Championship 2025
    - September 13-15, 2024</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000114/'" type="button" style="width:90%">2024 Pokémon VGC World Championship
    - August 16-18, 2024</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000113/'" type="button" style="width:90%">North America Pokémon VGC International Championship 2024
    - June 7-9, 2024</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000112/'" type="button" style="width:90%">Bologna Pokémon VGC Special Event 2024
    - June 1-2, 2024</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000111/'" type="button" style="width:90%">Los Angeles Pokémon VGC Regional Championship 2024
    - May 24-26, 2024</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000110/'" type="button" style="width:90%">Santiago Pokémon VGC Regional Championship 2024
    - May 18-19, 2024</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000109/'" type="button" style="width:90%">Stockholm Pokémon VGC Regional Championships 2024
    - May 11-12, 2024</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000108/'" type="button" style="width:90%">Indianapolis Pokémon VGC Regional Championship 2024
    - May 3-5, 2024</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000107/'" type="button" style="width:90%">São Paulo Pokémon VGC Regional Championship 2024
    - April 20-21, 2024</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000105/'" type="button" style="width:90%">Perth Pokémon VGC Regional Championship 2024
    - April 13-14, 2024</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000106/'" type="button" style="width:90%">Orlando Pokémon VGC Regional Championships 2024
    - April 12-14, 2024</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000100/'" type="button" style="width:90%">Europe Pokémon VGC International Championship 2024
    - April 5-7, 2024</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000104/'" type="button" style="width:90%">Vancouver Pokémon VGC Regional Championship 2024
    - March 22-24, 2024</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000103/'" type="button" style="width:90%">Goiânia Pokémon VGC Regional Championship 2024
    - March 9-10, 2024</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000102/'" type="button" style="width:90%">Utrecht Pokémon VGC Special Event 2024
    - March 2-3, 2024</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000101/'" type="button" style="width:90%">Dortmund Pokémon VGC Regional Championship 2024
    - February 10-11, 2024</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000098/'" type="button" style="width:90%">Melbourne Pokémon VGC Regional Championship 2024
    - February 3-4, 2024</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000099/'" type="button" style="width:90%">Knoxville Pokémon VGC Regional Championship 2024
    - February 2-4, 2024</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000097/'" type="button" style="width:90%">Liverpool Pokémon VGC MSS
    - January 27-28, 2024</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000096/'" type="button" style="width:90%">Liverpool Pokémon VGC Regional Championships 2024
    - January 27-28, 2024</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000095/'" type="button" style="width:90%">Charlotte Pokémon VGC Regional Championships 2024
    - January 19-21, 2024</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000094/'" type="button" style="width:90%">Portland Pokémon VGC Regional Championship 2024
    - January 5-7, 2024</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000043/'" type="button" style="width:90%">San Antonio Pokémon VGC Regional Championship 2024
    - December 15-17, 2023</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000088/'" type="button" style="width:90%">Stuttgart Pokémon VGC MSS
    - December 9-10, 2023</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000044/'" type="button" style="width:90%">Stuttgart Pokémon VGC Regional Championship 2024
    - December 9-10, 2023</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000091/'" type="button" style="width:90%">Brisbane Pokémon TCG Regional Championship 2024
    - November 25-26, 2023</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000049/'" type="button" style="width:90%">Gdansk Pokémon VGC MSS
    - November 25-26, 2023</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000048/'" type="button" style="width:90%">Gdansk Pokémon VGC Regional Championship 2024
    - November 25-26, 2023</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000047/'" type="button" style="width:90%">Brisbane Pokémon VGC Regional Championship 2024
    - November 25-26, 2023</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000046/'" type="button" style="width:90%">LAIC 2024 Pokémon VGC Challenge #2
    - November 17-19, 2023</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000042/'" type="button" style="width:90%">Latin America Pokémon VGC International Championship 2024
    - November 17-19, 2023</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000045/'" type="button" style="width:90%">Toronto Pokémon VGC Regional Championships 2024
    - October 27-29, 2023</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000041/'" type="button" style="width:90%">Lille Pokémon VGC Regional Championships 2024
    - October 21-22, 2023</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000040/'" type="button" style="width:90%">Sacramento Pokémon VGC Regional Championship 2024
    - October 13-15, 2023</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000039/'" type="button" style="width:90%">Peoria Pokémon VGC Regional Championship 2024
    - October 6-8, 2023</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000087/'" type="button" style="width:90%">Curitiba Pokémon VGC Regional Championship 2024
    - September 23-24, 2023</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000086/'" type="button" style="width:90%">Barcelona Pokémon VGC Special Event 2024
    - September 16-17, 2023</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000085/'" type="button" style="width:90%">Pittsburgh Pokémon VGC Cup
    - September 8-10, 2023</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000084/'" type="button" style="width:90%">Pittsburgh Pokémon VGC Regional Championships 2024
    - September 8-10, 2023</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000089/'" type="button" style="width:90%">2023 Pokémon VGC World Championships
    - August 11–13, 2023</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000083/'" type="button" style="width:90%">2023 Pokémon VGC World Championships
    - August 11–13, 2023</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000081/'" type="button" style="width:90%">North America Pokémon VGC International Championship
    - June 30–July 2, 2023</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000080/'" type="button" style="width:90%">Team Island: Tournament of Champions 2023 - VG
    - June 24–24, 2023</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000092/'" type="button" style="width:90%">Fresno Pokémon VGC Challenge
    - June 10–11, 2023</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000079/'" type="button" style="width:90%">Fresno Pokémon VGC Regional Championship
    - June 10–11, 2023</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000077/'" type="button" style="width:90%">Santiago Pokémon VGC Regional Championship
    - June 3–4, 2023</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000076/'" type="button" style="width:90%">Torino Pokémon VGC Special Event
    - June 3–4, 2023</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000090/'" type="button" style="width:90%">Milwaukee Pokémon VGC Challenge
    - June 2–4, 2023</button></div><br><div class="flex-parent jc-center"><button onclick="location.href='0000078/'" type="button" style="width:90%">Milwaukee Pokémon VGC Regional Championship
    - June 2–4, 2023</button></div><br></body>
    """

    # json files of individual tournament data follow the same pattern:
    # https://www.pokedata.ovh/standingsVGC/{tournament_id}/{category}/{tournament_id}_{category}.json

    tournament_pattern = r'<button onclick="location\.href=\'([^\']+)\'" type="button" style="width:90%">([^<]+?)\s*-\s*([^<]+?)</button>'
    matches = re.findall(tournament_pattern, data_page)

    tournaments = []
    for m in matches:
        tournament_id = m[0]
        name = m[1].strip()
        name = name.lower().replace('é', 'e')
        name = re.sub(r"[^\w]+", "_", name).strip("_")
        date_str = m[2].strip()

        tournaments.append({
            'id': tournament_id[:-1], 
            'name': name,
            'date_str': date_str
        })

    base_link = "https://www.pokedata.ovh/standingsVGC"
    data_dir = Path("./data")
    data_dir.mkdir(exist_ok=True)

    logger.info(f"Found {len(tournaments)} tournaments")
    for t in tournaments:
        t_id = t['id']
        # tournament id 0000083 is a malformed version of 0000089
        # has the same tournament name and date, but fewer players and no decks
        if t_id == "0000083":
            continue

        name = t['name']
        masters_url = f"{base_link}/{t_id}/masters/{t_id}_Masters.json"
        seniors_url = f"{base_link}/{t_id}/seniors/{t_id}_Seniors.json"
        juniors_url = f"{base_link}/{t_id}/juniors/{t_id}_Juniors.json"

        links = {
            'masters': masters_url,
            'seniors': seniors_url,
            'juniors': juniors_url
        }

        # Team Island: Tournament of Champions 2023 has no junior category
        for category, url in links.items():
            file_path = data_dir / f"{name}_{category}.json"

            if file_path.exists():
                logger.info(f"Skipping {file_path}, already exists")
                continue

            try:
                response = requests.get(url, timeout=30)
                if response.status_code == 200:
                    with open(file_path, 'wb') as f:
                        f.write(response.content)
                    logger.info(f"Downloaded {file_path}")
                else:
                    logger.warning(f"Failed to download {url} - Status code: {response.status_code}")
            except requests.exceptions.Timeout:
                logger.error(f"Timeout downloading {url}")
            except requests.exceptions.RequestException as e:
                logger.error(f"Error downloading {url}: {e}")

        

def sanitize_json(raw_json: str) -> str:
    """Fix JSON tournamnet issues with byes.

    Replaces byes with 0 for tournament data.

    Data from some tournaments are invalid JSON as they have byes:
        - 2025_puerto_rico_vg_special_event_juniors.json
        - 2025_puerto_rico_vg_special_event_seniors.json
        - buenos_aires_special_championships_2026_masters.json
    """
    return re.sub(r'"table"\s*:\s*Bye', '"table":0', raw_json)


def normalize_decklist(decklist) -> list:
    """Normalize decklist to match POKEMON_SCHEMA.

    renames badges to moves
    """
    if not decklist or decklist == "":
        return []

    normalized = []
    for pokemon in decklist:
        raw_id = pokemon.get("id", 0)
        pokemon_id = int(raw_id) if raw_id else 0

        normalized.append({
            "id": pokemon_id,
            "name": pokemon["name"],
            "teratype": pokemon["teratype"],
            "ability": pokemon["ability"],
            "item": pokemon["item"],
            "moves": pokemon["badges"],
        })
    return normalized


def normalize_player(player: dict) -> dict:
    """Normalize a single player's data to match PLAYER_SCHEMA."""
    return {
        "name": player["name"],
        "placing": player["placing"],
        "record": player["record"],
        "resistances": player["resistances"],
        "decklist": normalize_decklist(player["decklist"]),
        "drop": player["drop"],
        "rounds": json.dumps(player["rounds"]),
    }


def load_tournament_data(path: Path) -> pl.LazyFrame:
    """Load the provided tournament data json file into Polars.
    """
    with open(path, 'r', encoding='utf-8') as f:
        raw_json = f.read()

    clean_json = sanitize_json(raw_json)
    data = json.loads(clean_json)

    normalized_data = [normalize_player(player) for player in data]

    # files named by "{name}_{category}.json"
    stem = path.stem
    category = stem.split('_')[-1]
    tournament_name = '_'.join(stem.split('_')[:-1])

    tournament_df = pl.DataFrame(normalized_data, schema=PLAYER_SCHEMA).rename({"decklist": "deck"})
    duplicate_rows = tournament_df.filter(tournament_df.select(["name", "deck"]).is_duplicated())
    if duplicate_rows.height > 0:
        logger.info(
            f"Found {duplicate_rows.height} duplicate rows in {tournament_name} ({category})"
        )
        for row in (
            duplicate_rows
            .group_by("name")
            .len()
            .sort("len", descending=True)
            .iter_rows(named=True)
        ):
            logger.info(
                f"  Dropped duplicates for player: {row['name']} "
                f"({row['len']} rows)"
            )

    tournament_data = (
        tournament_df
        .unique(subset=["name", "deck"], keep="first")
        .lazy()
        .with_columns([
            pl.lit(tournament_name).alias("tournament_name"),
            pl.lit(category).alias("category"),
        ])
    )
    return tournament_data

def combine_datasets() -> None:
    """Read all datasets and combine into a single dataframe.

    Each json object represents a single player and contains their record and
    team.
    """
    data_dir = Path("./data")
    processed_data = Path("./processed_data")
    
    data_dir.mkdir(exist_ok=True)
    processed_data.mkdir(exist_ok=True)

    all_files = list(data_dir.glob("*.json"))

    combined = []
    for file_path in all_files:
        lf = load_tournament_data(file_path)
        combined.append(lf)

    logger.info(f"Combining {len(combined)} datasets")
    combined_df = pl.concat(combined)

    # filter out rows with empty decks and log removals
    total_before = combined_df.select(pl.len()).collect().item()

    # find rows with empty decks for logging
    empty_deck_rows = (
        combined_df
        .filter(pl.col("deck").list.len() == 0)
        .select(["name", "tournament_name", "category"])
        .collect()
    )

    # log each removed row
    for row in empty_deck_rows.iter_rows(named=True):
        logger.info(
            f"Removed player with empty deck: {row['name']} "
            f"from {row['tournament_name']} ({row['category']})"
        )

    # collect unique tournaments with removed players
    affected_tournaments = (
        empty_deck_rows
        .select(["tournament_name", "category"])
        .unique()
        .sort(["tournament_name", "category"])
    )

    # log summary list of affected tournaments
    logger.info("=" * 60)
    logger.info("TOURNAMENTS WITH INCOMPLETE DATA (players removed due to empty decks):")
    logger.info("=" * 60)
    for row in affected_tournaments.iter_rows(named=True):
        # count how many were removed from this tournament/category
        count = empty_deck_rows.filter(
            (pl.col("tournament_name") == row["tournament_name"]) &
            (pl.col("category") == row["category"])
        ).height
        logger.info(f"  {row['tournament_name']} ({row['category']}): {count} players removed")
    logger.info(f"Total affected tournaments: {affected_tournaments.height}")
    logger.info("=" * 60)

    # filter to keep only rows with non-empty decks
    combined_df = combined_df.filter(pl.col("deck").list.len() > 0)

    total_after = combined_df.select(pl.len()).collect().item()
    logger.info(f"Removed {total_before - total_after} rows with empty decks")
    logger.info(f"Total rows after filtering: {total_after}")

    # make flat for csv export
    combined_df = combined_df.unnest(["record", "resistances"])

    # extract pokemon data to separate dataframe
    pokemon_df = extract_pokemon_df(combined_df)

    # log pokemon dataframe stats
    pokemon_collected = pokemon_df.collect()
    total_pokemon_rows = len(pokemon_collected)
    unique_pokemon = pokemon_collected.select("pokemon_name").n_unique()
    unique_items = pokemon_collected.select("item").n_unique()
    unique_abilities = pokemon_collected.select("ability").n_unique()
    unique_teratypes = pokemon_collected.select("teratype").n_unique()

    logger.info("=" * 60)
    logger.info("POKEMON DATAFRAME STATS:")
    logger.info("=" * 60)
    logger.info(f"  Total rows: {total_pokemon_rows}")
    logger.info(f"  Unique Pokemon: {unique_pokemon}")
    logger.info(f"  Unique items: {unique_items}")
    logger.info(f"  Unique abilities: {unique_abilities}")
    logger.info(f"  Unique tera types: {unique_teratypes}")
    logger.info("=" * 60)

    pokemon_file = processed_data / "pokemon_data.csv"
    pokemon_df.sink_csv(pokemon_file)
    logger.info(f"Saved pokemon dataset to {pokemon_file}")

    # drop deck column to allow saving to csv
    combined_df = combined_df.drop("deck")
    combined_file = processed_data / "combined_tournament_data.csv"
    combined_df.sink_csv(combined_file)
    logger.info(f"Saved combined dataset to {combined_file}")


def extract_pokemon_df(df: pl.LazyFrame) -> pl.LazyFrame:
    """Extract Pokemon data into a separate dataframe.
    """
    pokemon_df = (
        df
        .select([
            pl.col("name").alias("player_name"),
            "tournament_name",
            "category",
            "deck",
        ])
        .explode("deck")
        # .filter(pl.col("deck").is_not_null())
        .with_columns([
            pl.col("deck").struct.field("id").alias("pokemon_id"),
            pl.col("deck").struct.field("name").alias("pokemon_name"),
            pl.col("deck").struct.field("teratype").alias("teratype"),
            pl.col("deck").struct.field("ability").alias("ability"),
            pl.col("deck").struct.field("item").alias("item"),
            pl.col("deck").struct.field("moves").list.join("|").alias("moves"),
        ])
        .drop("deck")
    )

    return pokemon_df


if __name__ == "__main__":
    download_data()
    combine_datasets()
