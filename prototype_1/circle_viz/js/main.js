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


    let aggregatedPokemonData = new Map()

    pokemonData.forEach(d => {
        let key = d.pokemon_id;
        let tourneyKey = `${d.player_name}|${d.tournament_name}`;
        let record = tourneyIndex.get(tourneyKey);

        if (!record) return; //rip, no data for this player and tournament

        if (!aggregatedPokemonData.has(key)) {
            aggregatedPokemonData.set(key, {
                pokemon_id: d.pokemon_id,
                pokemon_name: d.pokemon_name,
                appearances: 0,
                wins: 0,
                losses: 0,
                ties: 0
            });
        }

        let pokemon = aggregatedPokemonData.get(key);

        pokemon.wins += record.wins;
        pokemon.losses += record.losses;
        pokemon.ties += record.ties;
        // pokemon.appearances could just be +1 here if we count appearances as one per tournament
        pokemon.appearances += record.wins + record.losses + record.ties; 
    });

    console.log(aggregatedPokemonData);
    return aggregatedPokemonData;
}

function drawchart(aggregatedPokemonData) {
    let width = 600;
    let height = 600;

    let svg = d3.select("#chart-area")
        .attr("width", width)
        .attr("height", height);

}