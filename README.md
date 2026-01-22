# CSC316-Final-Project
Repository for Winter 2026 CSC316 final project. 

## Team Members
Herman Vuong, James Tavares-Pitts, Sean Zhang, Declan Lim, Tiare Mar, Henry Ren



## Data Preprocessing
JSON data for Pokemon VGC tournaments scraped from [here](https://www.pokedata.ovh/standingsVGC/).

Preprocessed data is available here: 
- [combined_tournament_data.csv](https://drive.google.com/file/d/1RyIV-j-fg-82yRO5SqHXMpQwmXeea90b/view?usp=sharing) (31.1 MB)
- [pokemon_data.csv](https://drive.google.com/file/d/1pyvo7VHKENz4wBgrpYB4OP0oYxExQtTW/view?usp=sharing) (41.5 MB)

Processed files are included in the `processed_data/` directory


To reproduce the data preprocessing steps, run `get_data.py`. The script requires the `polars` library to be installed.
 
### Steps
1. All tournaments on the website are discovered by parsing the static HTML for the tournament listings. 

2. For every tournament, JSON files for all available categories (masters, seniors, juniors) are downloaded. 
    - Files are not downloaded if they already exist.

3. JSON files are cleaned and parsed to extract tournament data into a Polars dataframe.
    - Some files have invalid JSON when byes are used in rounds. 
    - Schemas for the data are located in the file. 
    - Duplicated player entries within a tournament file are removed. Some of these errors are stated on the HTML page, while others are not. All duplicates are treated as errors and removed, with the highest placed entry kept in the dataset. 
    - Players with empty decks are removed from the dataset as we cannot extract any useful information from them. 
4. Tournament dataframes are combined into a single dataframe. 
    - Nested columns are removed to allow writing to CSV.

5. Pokemon decks are expanded for each player-tournament entry to create a Pokemon level dataset. 
    - Allows use to explore Pokemon stats across the data.

6. Final datasets are exported to CSV files in the `processed_data/` directory. 
    - Statistics on data processing are saved to get_data.log.



