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
}).then( data => {
	console.log(data);
	let tourneyData = data;
});

// Load team CSV file
d3.csv("../../processed_data/pokemon_data.csv", row => {
    row.pokemon_id = +row.pokemon_id
	return row;
}).then( data => {
	console.log(data);
	let pokemonData = data;
});

