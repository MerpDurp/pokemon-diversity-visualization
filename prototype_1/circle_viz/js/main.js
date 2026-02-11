const MIN_APPEARANCES = 100;
const CIRCLE_VIZ_LEGEND_WIDTH = 300;
const CIRCLE_VIZ_LEGEND_HEIGHT = 15;
const CIRCLE_VIZ_LEGEND_MARGIN = 150;
const CIRCLE_VIZ_WIDTH = 1000 + CIRCLE_VIZ_LEGEND_MARGIN;
const CIRCLE_VIZ_HEIGHT = 1000;

// SVG creation once for the entire thing
let svg = d3.select("#chart-area")
    .append("svg")
    .attr("width", CIRCLE_VIZ_WIDTH)
    .attr("height", CIRCLE_VIZ_HEIGHT);

let pack = d3.pack()
    .size([CIRCLE_VIZ_WIDTH - CIRCLE_VIZ_LEGEND_MARGIN, CIRCLE_VIZ_HEIGHT])
    .padding(5);

// Section for the tooltips that appear when hovering over bubbles, logic happens later in render
let tooltip = d3.select("body")
    .append("div")
    .attr("class", "tooltip")
    .attr("class", "tooltip bs-tooltip-auto fade show")
    .attr("role", "tooltip")
    .style("position", "absolute")
    .style("pointer-events", "none")
    .style("opacity", 0);

tooltip.append("div").attr("class", "tooltip-arrow");
tooltip.append("div").attr("class", "tooltip-inner");

// Section for the legend of the circle viz
let legendGroup = svg.append("g")
    .attr("class", "legend")
    .attr("transform", `translate(${CIRCLE_VIZ_WIDTH - CIRCLE_VIZ_LEGEND_MARGIN + 20}, 60)`);

let defs = svg.append("defs");

let gradient = defs.append("linearGradient")
    .attr("id", "winrate-gradient")
    .attr("x1", "0%")
    .attr("y1", "100%")
    .attr("x2", "0%")
    .attr("y2", "0%");

gradient.selectAll("stop")
    .data(d3.range(0, 1.01, 0.01))
    .enter()
    .append("stop")
    .attr("offset", d => `${d * 100}%`)
    .attr("stop-color", d => d3.interpolateYlOrRd(1 - d)); // 1-d if reverse in colourScale, otherwise d

legendGroup.append("rect")
    .attr("width", CIRCLE_VIZ_LEGEND_HEIGHT) // These are swapped so it is a vertical legend
    .attr("height", CIRCLE_VIZ_LEGEND_WIDTH)
    .style("fill", "url(#winrate-gradient)");

legendGroup.append("text")
    .attr("x", 25)
    .attr("y", CIRCLE_VIZ_LEGEND_WIDTH)
    .attr("text-anchor", "start")
    .attr("dominant-baseline", "middle")
    .style("font-size", "12px")
    .text("Low winrate");

legendGroup.append("text")
    .attr("x", 25)
    .attr("y", 0)
    .attr("text-anchor", "start")
    .attr("dominant-baseline", "middle")
    .style("font-size", "12px")
    .text("High winrate");

// Section for the button that toggles so that it also is inside the SVG area
let uiGroup = svg.append("g")
    .attr("class", "chart-ui")
    .attr("transform", "translate(20, 20)");

let buttonFO = uiGroup.append("foreignObject")
    .attr("width", 180)
    .attr("height", 100);

buttonFO.append("xhtml:div")
    .attr("class", "d-flex")
    .html(`
        <button
            id="chartFocusToggle"
            class="btn btn-outline-danger"
            type="button"
        >
            Toggle Appearance Focus
        </button>
    `);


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
]).then(([tourney_data, pokemon_data]) => {
    console.log(tourney_data);
    console.log(pokemon_data);

    // Aggregate the data received from the CSVs and start drawing the circle viz
    let aggregated_pokemon_data = aggregateData(tourney_data, pokemon_data);
    drawchart(aggregated_pokemon_data);
});


// Aggregates the data from our datasets
function aggregateData(tourney_data, pokemon_data) {
    let tourney_index = new Map();

    tourney_data.forEach(d => {
    let key = `${d.name}|${d.tournament_name}`;
    tourney_index.set(key, {
        wins: +d.wins,
        losses: +d.losses,
        ties: +d.ties,
        category: d.category
    });
    });
    console.log(tourney_index);


    let aggregated_pokemon_data_map = new Map()

    pokemon_data.forEach(d => {
        let key = d.pokemon_id;
        let tourneyKey = `${d.player_name}|${d.tournament_name}`;
        let record = tourney_index.get(tourneyKey);

        if (!record) return; //rip, no data for this player and tournament

        if (!aggregated_pokemon_data_map.has(key)) {
            aggregated_pokemon_data_map.set(key, {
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

        let pokemon = aggregated_pokemon_data_map.get(key);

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

    let aggregated_pokemon_data = Array.from(aggregated_pokemon_data_map.values())
        .map(d => ({
            ...d,
            winrate: d.wins / Math.max(1, d.wins + d.losses + d.ties)
        })); // Note that this includes 1 appearance 1 win 100% winrate pokemon. Filter later for d.appearances >= MIN_APPEARANCES

    console.log(aggregated_pokemon_data);
    return aggregated_pokemon_data;
}


// Basically the main function for the circle viz being drawn, calls the other components
function drawchart(aggregated_pokemon_data) {
    let filtered_pokemon_data = aggregated_pokemon_data
        .filter(d => d.appearances >= MIN_APPEARANCES);

    // First render of the chart
    renderCircleChart(filtered_pokemon_data);

    // Register the button click event listener by calling it the first time
    circleChartFocusToggle(aggregated_pokemon_data);
}


// Main function that renders the chart including updating it
function renderCircleChart(filtered_data) {
    let colourScale = d3.scaleSequential(d3.interpolateYlOrRd)
        .domain(d3.extent(filtered_data, d => d.winrate).reverse());

    let pack_data = {
        name: "pokemon",
        children: filtered_data.map(d => ({
            pokemon_id: d.pokemon_id,
            pokemon_name: d.pokemon_name,
            value: d.appearances,
            winrate: d.winrate,
            appearances: d.appearances,
            wins: d.wins,
            losses: d.losses,
            ties: d.ties
        }))
    };

    let root = d3.hierarchy(pack_data)
        .sum(d => d.value)
        .sort((a, b) => b.value - a.value);

    pack(root);

    // Data bind and join
    let nodes = svg.selectAll("g.node")
        .data(root.leaves(), d => d.data.pokemon_name);

    // Exit first to stop overlap in transition
    nodes.exit()
        .transition()
        .duration(500)
        .style("opacity", 0)
        .remove();

    // The usual data enter from class
    let nodesEnter = nodes.enter()
        .append("g")
        .attr("class", "node")
        .attr("transform", `translate(${CIRCLE_VIZ_WIDTH / 2 - CIRCLE_VIZ_LEGEND_MARGIN}, ${CIRCLE_VIZ_HEIGHT / 2})`);

    nodesEnter.append("circle")
        .attr("r", 0)
        .attr("fill", d => colourScale(d.data.winrate));

    // Add the sprites to the circle with clipPath
    nodesEnter.append("clipPath")
        .attr("id", d => `clip-${d.data.pokemon_id}`)
        .append("circle")
        .attr("r", 0);

    nodesEnter.append("image")
        .attr("href", d => `../../assets/pokemon/${d.data.pokemon_id}.png`)
        .attr("clip-path", d => `url(#clip-${d.data.pokemon_id})`)
        .attr("x", 0)
        .attr("y", 0)
        .attr("width", 0)
        .attr("height", 0)
        .attr("opacity", 0.9);

    // Updating data with merge
    let nodesMerge = nodesEnter.merge(nodes);

    nodesMerge.transition()
        .duration(1000)
        .attr("transform", d => `translate(${d.x}, ${d.y})`);

    nodesMerge.select("circle")
        .transition()
        .duration(1000)
        .attr("r", d => d.r)
        .attr("fill", d => colourScale(d.data.winrate));

    nodesMerge.select("clipPath circle")
        .transition()
        .duration(1000)
        .attr("r", d => d.r * 0.95);

    nodesMerge.select("image")
        .transition()
        .duration(1000)
        .attr("x", d => -d.r)
        .attr("y", d => -d.r)
        .attr("width", d => d.r * 2)
        .attr("height", d => d.r * 2);

    // Make tooltip pop up showing the names of the pokemon, can be used for moving to another viz as well
    nodesMerge
        .on("mouseenter", (event, d) => {
            tooltip
                .style("opacity", 1);

            tooltip.select(".tooltip-inner")
                .html(`
                    <strong>${d.data.pokemon_name}</strong><br/>
                    ID: ${d.data.pokemon_id}<br/>
                    Appearances: ${d.data.appearances}<br/>
                    Wins: ${d.data.wins}<br/>
                    Losses: ${d.data.losses}<br/>
                    Ties: ${d.data.ties}<br/>
                    Winrate: ${(d.data.winrate * 100).toFixed(2)}%
                `);
        })
        .on("mousemove", (event) => {
            tooltip
                .style("left", `${event.pageX + 12}px`)
                .style("top", `${event.pageY + 12}px`);
        })
        .on("mouseleave", () => {
            tooltip.style("opacity", 0);
        });
}


// Even listener function that handles the button toggling for the circle viz
function circleChartFocusToggle(aggregated_pokemon_data) {
    let show_little_bubbles = false;
    let max_appearances = 10000;

    d3.select("#chartFocusToggle")
        .on("click", () => {
            show_little_bubbles = !show_little_bubbles;

            let filtered;

            if (!show_little_bubbles) {
                // Normal view
                filtered = aggregated_pokemon_data
                    .filter(d => d.appearances >= MIN_APPEARANCES);
            } else {
                // Small appearance focused view
                filtered = aggregated_pokemon_data
                    .filter(d =>
                        d.appearances >= MIN_APPEARANCES &&
                        d.appearances <= max_appearances
                    );
            }

            renderCircleChart(filtered);
        });
}