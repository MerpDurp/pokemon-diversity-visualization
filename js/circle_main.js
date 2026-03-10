import {getLocalPokeSpriteUrl} from "./imageLoader.js";

export const MIN_APPEARANCES = 100;
const CIRCLE_VIZ_LEGEND_WIDTH = 300;
const CIRCLE_VIZ_LEGEND_HEIGHT = 15;
const CIRCLE_VIZ_LEGEND_MARGIN = 150;
const CIRCLE_VIZ_WIDTH = 1000 + CIRCLE_VIZ_LEGEND_MARGIN;
const CIRCLE_VIZ_HEIGHT = 1000;

// make the aggregated dataset available to other modules
export let circle_viz_aggregated_pokemon_data;
// a promise that resolves when the data has been loaded and aggregated
export const circleDataPromise = Promise.all([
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
    console.log(circle_viz_tourney_data);
    console.log(circle_viz_pokemon_data);

    // Aggregate the data received from the CSVs and start drawing the circle viz
    circle_viz_aggregated_pokemon_data = aggregateCircleVizData(circle_viz_tourney_data, circle_viz_pokemon_data);
    drawCircleChart(circle_viz_aggregated_pokemon_data);
    return circle_viz_aggregated_pokemon_data;
});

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
    .attr("x", 25)
    .attr("y", CIRCLE_VIZ_LEGEND_WIDTH)
    .attr("text-anchor", "start")
    .attr("dominant-baseline", "middle")
    .style("font-size", "12px")
    .text("Low winrate");

circle_viz_legend_group.append("text")
    .attr("x", 25)
    .attr("y", 0)
    .attr("text-anchor", "start")
    .attr("dominant-baseline", "middle")
    .style("font-size", "12px")
    .text("High winrate");

// Section for the button that toggles so that it also is inside the SVG area
let circle_viz_ui_group = circle_viz_svg.append("g")
    .attr("class", "chart-ui")
    .attr("transform", "translate(20, 20)");

let circle_viz_button_fo = circle_viz_ui_group.append("foreignObject")
    .attr("width", 180)
    .attr("height", 100);

circle_viz_button_fo.append("xhtml:div")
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


// Basically the main function for the circle viz being drawn, calls the other components
function drawCircleChart(circle_viz_aggregated_pokemon_data) {
    let circle_viz_filtered_pokemon_data = circle_viz_aggregated_pokemon_data
        .filter(d => d.appearances >= MIN_APPEARANCES);

    // First render of the chart
    renderCircleChart(circle_viz_filtered_pokemon_data);

    // Register the button click event listener by calling it the first time
    circleChartFocusToggle(circle_viz_aggregated_pokemon_data);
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


// Even listener function that handles the button toggling for the circle viz
function circleChartFocusToggle(circle_viz_aggregated_pokemon_data) {
    let show_little_bubbles = false;
    let circle_viz_max_appearances = 10000;

    d3.select("#chartFocusToggle")
        .on("click", () => {
            show_little_bubbles = !show_little_bubbles;

            let focus_toggle_filtered;

            if (!show_little_bubbles) {
                // Normal view
                focus_toggle_filtered = circle_viz_aggregated_pokemon_data
                    .filter(d => d.appearances >= MIN_APPEARANCES);
            } else {
                // Small appearance focused view
                focus_toggle_filtered = circle_viz_aggregated_pokemon_data
                    .filter(d =>
                        d.appearances >= MIN_APPEARANCES &&
                        d.appearances <= circle_viz_max_appearances
                    );
            }

            renderCircleChart(focus_toggle_filtered);
        });
}
