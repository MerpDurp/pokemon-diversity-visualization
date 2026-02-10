const MIN_APPEARANCES = 10;

Promise.all([
    // Load tournament CSV file
    d3.csv("../../processed_data/combined_tournament_data.csv", row => {
        row.drop = +row.drop;
        row.losses = +row.losses;
        row.opp = +row.opp;
        row.oppopp = +row.oppopp;
        row.placing = +row.placing;
        row.self = +row.self;
        row.ties = +row.ties;
        row.wins = +row.wins;
        return row;
    }),
    // Load pokemon CSV file
    d3.csv("../../processed_data/pokemon_data.csv", row => {
        row.pokemon_id = +row.pokemon_id
        return row;
    })
]).then(([tourneyData, pokemonData]) => {
    console.log(tourneyData);
    console.log(pokemonData);

    let aggregatedPokemonData = aggregateData(tourneyData, pokemonData);
    drawchart(aggregatedPokemonData)
});


function aggregateData(tourneyData, pokemonData) {
    let tourneyIndex = new Map();

    tourneyData.forEach(d => {
    let key = `${d.name}|${d.tournament_name}`;
    tourneyIndex.set(key, {
        wins: +d.wins,
        losses: +d.losses,
        ties: +d.ties,
        category: d.category
    });
    });
    console.log(tourneyIndex);


    let aggregatedPokemonDataMap = new Map()

    pokemonData.forEach(d => {
        let key = d.pokemon_id;
        let tourneyKey = `${d.player_name}|${d.tournament_name}`;
        let record = tourneyIndex.get(tourneyKey);

        if (!record) return; //rip, no data for this player and tournament

        if (!aggregatedPokemonDataMap.has(key)) {
            aggregatedPokemonDataMap.set(key, {
                pokemon_id: d.pokemon_id,
                pokemon_name: d.pokemon_name,
                appearances: 0,
                wins: 0,
                losses: 0,
                ties: 0,
                tournaments: new Map(),
                categories: new Map()
            });
        }

        let pokemon = aggregatedPokemonDataMap.get(key);

        pokemon.wins += record.wins;
        pokemon.losses += record.losses;
        pokemon.ties += record.ties;
        // pokemon.appearances could just be +1 here if we count appearances as one per tournament
        pokemon.appearances += record.wins + record.losses + record.ties; 

        // If we want to filter on tournament or bracket afterwards we need these
        pokemon.tournaments.set(
            d.tournament_name,
            (pokemon.tournaments.get(d.tournament_name) || 0) + 1
        );
        pokemon.categories.set(
            record.category,
            (pokemon.categories.get(record.category) || 0) + 1
        );
    });

    let aggregatedPokemonData = Array.from(aggregatedPokemonDataMap.values())
        .map(d => ({
            ...d,
            winrate: d.wins / Math.max(1, d.wins + d.losses + d.ties)
        })); // Note that this includes 1 appearance 1 win 100% winrate pokemon. Filter later for d.appearances >= MIN_APPEARANCES

    console.log(aggregatedPokemonData);
    return aggregatedPokemonData;
}

function drawchart(aggregatedPokemonData) {
    let width = 1000;
    let height = 1000;

    let filteredData = aggregatedPokemonData.filter(d => d.appearances >= MIN_APPEARANCES)
    let sizeScale = d3.scaleLinear()
        .domain(d3.extent(filteredData, d => d.winrate))
        .range([10, 200]); // Pixel radius range
    const colourScale = d3.scaleSequential(d3.interpolateViridis)
        .domain(d3.extent(filteredData, d => d.appearances).reverse());

    let packData = {
        name: "pokemon",
        children: filteredData.map(d => ({
            pokemon_name: d.pokemon_name,
            value: sizeScale(d.winrate), // Bubble size is winrate, scaled up for visibility
            winrate: d.winrate,
            appearances: d.appearances,
            wins: d.wins,
            losses: d.losses,
            ties: d.ties
        }))
    };

    let svg = d3.select("#chart-area").append("svg")
        .attr("width", width)
        .attr("height", height);

    let pack = d3.pack()
        .size([width, height])
        .padding(5);

    let root = d3.hierarchy(packData) // d3 pack needs this hierarchy thing
        .sum(d => d.value)
        .sort((a, b) => b.value - a.value);

    pack(root);

    let nodes = svg.selectAll("g")
        .data(root.leaves())
        .enter()
        .append("g")
        .attr("transform", d => `translate(${d.x}, ${d.y})`)

    nodes.append("circle")
        .attr("r", d => d.r)
        .attr("fill", d => colourScale(d.data.appearances));
    nodes.append("text")
        .attr("text-anchor", "middle")
        .attr("dy", "0.35em")
        .style("font-size", d => Math.min(12, d.r / 2))
        .style("pointer-events", "none")
        .text(d => d.data.pokemon_name);
}