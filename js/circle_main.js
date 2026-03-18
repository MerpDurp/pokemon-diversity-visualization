import {getLocalPokeSpriteUrl} from "./imageLoader.js";

export let GLOBAL_POKEMON_DATA = [];
let hidden_pokemon = new Set();
let hide_by_threshold = false;
export const MAX_APPEARANCES = 10000;
export const MIN_APPEARANCES = 100;
const CIRCLE_VIZ_LEGEND_WIDTH = 200;
const CIRCLE_VIZ_LEGEND_HEIGHT = 15;
const CIRCLE_VIZ_LEGEND_MARGIN = 120;
const CIRCLE_VIZ_WIDTH = 900 + CIRCLE_VIZ_LEGEND_MARGIN;
const CIRCLE_VIZ_HEIGHT = 900;

// SVG creation once for the entire thing
let circle_viz_svg = d3.select("#circle-chart-area")
    .append("svg")
    .attr("width", CIRCLE_VIZ_WIDTH)
    .attr("height", CIRCLE_VIZ_HEIGHT);

let circle_viz_pack = d3.pack()
    .size([CIRCLE_VIZ_WIDTH - CIRCLE_VIZ_LEGEND_MARGIN, CIRCLE_VIZ_HEIGHT])
    .padding(5);

// Section for the tooltips that appear when hovering over bubbles, logic happens later in render
let circle_viz_tooltip = d3.select("body")
    .append("div")
    .attr("class", "tooltip")
    .attr("class", "tooltip bs-tooltip-auto fade show")
    .attr("role", "tooltip")
    .style("position", "absolute")
    .style("pointer-events", "none")
    .style("opacity", 0);

circle_viz_tooltip.append("div").attr("class", "tooltip-arrow");
circle_viz_tooltip.append("div").attr("class", "tooltip-inner");

// Section for the legend of the circle viz
let circle_viz_legend_group = circle_viz_svg.append("g")
    .attr("class", "legend")
    .attr("transform", `translate(${CIRCLE_VIZ_WIDTH - CIRCLE_VIZ_LEGEND_MARGIN + 20}, 60)`);

let circle_viz_defs = circle_viz_svg.append("defs");

circle_viz_defs.append("marker")
    .attr("id", "legend-arrow")
    .attr("viewBox", "0 -5 10 10")
    .attr("refX", 8)
    .attr("refY", 0)
    .attr("markerWidth", 4)
    .attr("markerHeight", 4)
    .attr("orient", "auto")
    .append("path")
    .attr("d", "M0,-5L10,0L0,5")
    .attr("fill", "black");

let circle_viz_gradient = circle_viz_defs.append("linearGradient")
    .attr("id", "winrate-gradient")
    .attr("x1", "0%")
    .attr("y1", "100%")
    .attr("x2", "0%")
    .attr("y2", "0%");

circle_viz_gradient.selectAll("stop")
    .data(d3.range(0, 1.01, 0.01))
    .enter()
    .append("stop")
    .attr("offset", d => `${d * 100}%`)
    .attr("stop-color", d => d3.interpolateYlOrRd(1 - d)); // 1-d if reverse in circleVizColourScale, otherwise d

circle_viz_legend_group.append("rect")
    .attr("width", CIRCLE_VIZ_LEGEND_HEIGHT) // These are swapped so it is a vertical legend
    .attr("height", CIRCLE_VIZ_LEGEND_WIDTH)
    .style("fill", "url(#winrate-gradient)");

circle_viz_legend_group.append("text")
    .attr("x", -60)
    .attr("y", CIRCLE_VIZ_LEGEND_WIDTH + 10)
    .attr("text-anchor", "start")
    .attr("dominant-baseline", "middle")
    .style("font-size", "10px")
    .text("Low winrate")
    .attr("class", "pokemon-font");

circle_viz_legend_group.append("text")
    .attr("x", -70)
    .attr("y", -10)
    .attr("text-anchor", "start")
    .attr("dominant-baseline", "middle")
    .style("font-size", "10px")
    .text("High winrate")
    .attr("class", "pokemon-font-small");

let circle_viz_size_legend = circle_viz_svg.append("g")
    .attr("class", "size-legend")
    .attr("transform", `translate(${CIRCLE_VIZ_WIDTH - 1000}, 50)`);

const small_r = 8;
const large_r = 25;

// small circle
circle_viz_size_legend.append("circle")
    .attr("cx", 20)
    .attr("cy", 130)
    .attr("r", small_r)
    .attr("fill", "#fee391")
    .attr("stroke", "#fee391");

// arrow
circle_viz_size_legend.append("line")
    .attr("x1", 20)
    .attr("y1", 115)
    .attr("x2", 20)
    .attr("y2", 65)
    .attr("stroke", "black")
    .attr("stroke-width", 2)
    .attr("marker-end", "url(#legend-arrow)");

// big circle
circle_viz_size_legend.append("circle")
    .attr("cx", 20)
    .attr("cy", 35)
    .attr("r", large_r)
    .attr("fill", "#fee391")
    .attr("stroke", "#fee391");

circle_viz_size_legend.append("text")
    .attr("x", 0)
    .attr("y", 160)
    .text("Used")
    .attr("class", "pokemon-font-small")
    .style("font-size", "10px");
circle_viz_size_legend.append("text")
    .attr("x", 0)
    .attr("y", 175)
    .text("less")
    .attr("class", "pokemon-font-small")
    .style("font-size", "10px");

circle_viz_size_legend.append("text")
    .attr("x", 0)
    .attr("y", -10)
    .text("Used")
    .attr("class", "pokemon-font-small")
    .style("font-size", "10px");
circle_viz_size_legend.append("text")
    .attr("x", 0)
    .attr("y", 5)
    .text("more")
    .attr("class", "pokemon-font-small")
    .style("font-size", "10px");

Promise.all([
    // Load tournament CSV file
    d3.csv("processed_data/combined_tournament_data.csv", row => {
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
    d3.csv("processed_data/pokemon_data.csv", row => {
        row.pokemon_id = +row.pokemon_id
        return row;
    })
]).then(([circle_viz_tourney_data, circle_viz_pokemon_data]) => {
    // Aggregate the data received from the CSVs and start drawing the circle viz
    let aggregated = aggregateCircleVizData(
        circle_viz_tourney_data,
        circle_viz_pokemon_data
    );
    
    GLOBAL_POKEMON_DATA = aggregated;

    buildSidePanel(aggregated);
    renderCircleChart(getFilteredData());
    registerFocusToggle();
});


// Aggregates the data from our datasets
function aggregateCircleVizData(circle_viz_tourney_data, circle_viz_pokemon_data) {
    let circle_viz_tourney_index = new Map();

    circle_viz_tourney_data.forEach(d => {
    let key = `${d.name}|${d.tournament_name}`;
    circle_viz_tourney_index.set(key, {
        wins: +d.wins,
        losses: +d.losses,
        ties: +d.ties,
        category: d.category
    });
    });
    console.log(circle_viz_tourney_index);


    let circle_viz_aggregated_pokemon_data_map = new Map()

    circle_viz_pokemon_data.forEach(d => {
        let key = d.pokemon_id;
        let tourneyKey = `${d.player_name}|${d.tournament_name}`;
        let record = circle_viz_tourney_index.get(tourneyKey);

        if (!record) return; //rip, no data for this player and tournament

        if (!circle_viz_aggregated_pokemon_data_map.has(key)) {
            circle_viz_aggregated_pokemon_data_map.set(key, {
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

        let circle_viz_pokemon = circle_viz_aggregated_pokemon_data_map.get(key);

        circle_viz_pokemon.wins += record.wins;
        circle_viz_pokemon.losses += record.losses;
        circle_viz_pokemon.ties += record.ties;
        // pokemon.appearances could just be +1 here if we count appearances as one per tournament
        circle_viz_pokemon.appearances += record.wins + record.losses + record.ties; 

        // If we want to filter on tournament or bracket afterwards we need these
        circle_viz_pokemon.tournaments.set(
            d.tournament_name,
            (circle_viz_pokemon.tournaments.get(d.tournament_name) || 0) + 1
        );
        circle_viz_pokemon.categories.set(
            record.category,
            (circle_viz_pokemon.categories.get(record.category) || 0) + 1
        );
    });

    let circle_viz_aggregated_pokemon_data = Array.from(circle_viz_aggregated_pokemon_data_map.values())
        .map(d => ({
            ...d,
            winrate: d.wins / Math.max(1, d.wins + d.losses + d.ties)
        })); // Note that this includes 1 appearance 1 win 100% winrate pokemon. Filter later for d.appearances >= MIN_APPEARANCES

    console.log(circle_viz_aggregated_pokemon_data);
    return circle_viz_aggregated_pokemon_data;
}


// The main function for the circle viz filtering and communicating with the panel
function getFilteredData() {

    let filtered = GLOBAL_POKEMON_DATA
        .filter(d => d.appearances >= MIN_APPEARANCES);

    if (hide_by_threshold) {
        filtered = filtered.filter(
            d => d.appearances <= MAX_APPEARANCES
        );
    }

    filtered = filtered.filter(
        d => !hidden_pokemon.has(d.pokemon_id)
    );
    console.log(hidden_pokemon)

    return filtered;
}


// Main function that renders the chart including updating it
function renderCircleChart(circle_viz_filtered_data) {
    let circleVizColourScale = d3.scaleSequential(d3.interpolateYlOrRd)
        .domain(d3.extent(circle_viz_filtered_data, d => d.winrate).reverse());

    let pack_data = {
        name: "pokemon",
        children: circle_viz_filtered_data.map(d => ({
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

    let circle_viz_root = d3.hierarchy(pack_data)
        .sum(d => d.value)
        .sort((a, b) => b.value - a.value);

    circle_viz_pack(circle_viz_root);

    // Map computed radius back onto the original data objects (by id)
    const radiusById = new Map(
    circle_viz_root.leaves().map(leaf => [leaf.data.pokemon_id, leaf.r]));

    circle_viz_filtered_data.forEach(d => {
    d.r = radiusById.get(d.pokemon_id) ?? 0;});

    // Data bind and join
    let circle_viz_nodes = circle_viz_svg.selectAll("g.node")
        .data(circle_viz_root.leaves(), d => d.data.pokemon_name);

    // Exit first to stop overlap in transition
    circle_viz_nodes.exit()
        .transition()
        .duration(500)
        .style("opacity", 0)
        .remove();

    // The usual data enter from class
    let circle_viz_nodes_enter = circle_viz_nodes.enter()
        .append("g")
        .attr("class", "node")
        .attr("transform", `translate(${CIRCLE_VIZ_WIDTH / 2 - CIRCLE_VIZ_LEGEND_MARGIN}, ${CIRCLE_VIZ_HEIGHT / 2})`);

    circle_viz_nodes_enter.append("circle")
        .attr("r", 0)
        .attr("fill", d => circleVizColourScale(d.data.winrate));

    // Add the sprites to the circle with clipPath
    circle_viz_nodes_enter.append("clipPath")
        .attr("id", d => `clip-${d.data.pokemon_id}`)
        .append("circle")
        .attr("r", 0);

    circle_viz_nodes_enter.append("image")
        .attr("href", (d) => getLocalPokeSpriteUrl(d.data.pokemon_id, false))
        .attr("clip-path", d => `url(#clip-${d.data.pokemon_id})`)
        .attr("x", 0)
        .attr("y", 0)
        .attr("width", 0)
        .attr("height", 0)
        .attr("opacity", 0.9);

    // Updating data with merge
    let circle_viz_nodes_merge = circle_viz_nodes_enter.merge(circle_viz_nodes);

    circle_viz_nodes_merge
        .style("cursor", "pointer");

    circle_viz_nodes_merge.transition()
        .duration(1000)
        .attr("transform", d => `translate(${d.x}, ${d.y})`);

    circle_viz_nodes_merge.select("circle")
        .transition()
        .duration(1000)
        .attr("r", d => d.r)
        .attr("fill", d => circleVizColourScale(d.data.winrate));

    circle_viz_nodes_merge.select("clipPath circle")
        .transition()
        .duration(1000)
        .attr("r", d => d.r * 0.95);

    circle_viz_nodes_merge.select("image")
        .transition()
        .duration(1000)
        .attr("x", d => -d.r)
        .attr("y", d => -d.r)
        .attr("width", d => d.r * 2)
        .attr("height", d => d.r * 2);

    // Make tooltip pop up showing the names of the pokemon, can be used for moving to another viz as well
    circle_viz_nodes_merge
        .on("mouseenter", (event, d) => {
            circle_viz_tooltip
                .style("opacity", 1);

            circle_viz_tooltip.select(".tooltip-inner")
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
            circle_viz_tooltip
                .style("left", `${event.pageX + 12}px`)
                .style("top", `${event.pageY + 12}px`);
        })
        .on("mouseleave", () => {
            circle_viz_tooltip.style("opacity", 0);
        });
}


function registerFocusToggle() {

    d3.select("#circleThresholdFilter")
        .on("click", function() {
            hide_by_threshold = !hide_by_threshold;

            if (hide_by_threshold) {
                this.innerHTML = 'Filter in all \"meta\" Pokemon';
            } else {
                this.innerHTML = 'Filter out all \"meta\" Pokemon';
            }

            renderCircleChart(getFilteredData());
        });
}

// Function that handles creating the circle viz side panel for filtering
function buildSidePanel(data) {

    // Sort by most appearances
    let top21 = [...data]
        .sort((a, b) => b.appearances - a.appearances)
        .slice(0, 21);

    const panel_width = document.getElementById("circle-chart-side-panel").clientWidth;

    const square_size = 85;
    const padding = 10;
    const columns = Math.floor(panel_width / (square_size + padding));
    const grid_width = columns * (square_size + padding);
    const rows = Math.ceil(top21.length / columns);

    const container = d3.select("#circle-chart-side-panel");
    container.style("width", `${grid_width}px`);

    const side_panel_svg = container
        .append("svg")
        .attr("width", grid_width)
        .attr("height", rows * (square_size + padding) + 20);

    let groups = side_panel_svg.selectAll("g.sprite")
        .data(top21)
        .enter()
        .append("g")
        .attr("class", "sprite")
        .attr("transform", (d, i) => {
            let col = i % columns;
            let row = Math.floor(i / columns);
            return `translate(${col * (square_size + padding) + padding/2},
                              ${row * (square_size + padding) + 10})`;
        })
        .style("cursor", "pointer");
    
    groups.append("rect")
        .attr("width", square_size)
        .attr("height", square_size)
        .attr("fill", "#f8f9fa")
        .attr("stroke", "#ccc")
        .attr("rx", 6);

    groups.append("image")
        .attr("href", d => getLocalPokeSpriteUrl(d.pokemon_id, false))
        .attr("x", 5)
        .attr("y", 5)
        .attr("width", square_size - 10)
        .attr("height", square_size - 10);

    groups.on("click", function(event, d) {

        if (hidden_pokemon.has(d.pokemon_id)) {
            hidden_pokemon.delete(d.pokemon_id);
            d3.select(this).select("rect")
                .attr("fill", "#f8f9fa");
        } else {
            hidden_pokemon.add(d.pokemon_id);
            d3.select(this).select("rect")
                .attr("fill", "#dc3545"); // red when disabled
        }

        renderCircleChart(getFilteredData());
    });
}