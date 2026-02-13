import {getLocalItemSpriteUrl} from "../../imageLoader.js";

let itemsByTournament = [];
let tournamentIndex = 0;

d3.csv("../processed_data/pokemon_data.csv").then(pokemonData => {
    itemsByTournament = aggregateItemsByTournament(pokemonData);

    // First render
    updateBagView();

    // Arrows to navigate between tournaments
    d3.select("#prev-btn").on("click", () => {
        tournamentIndex = (tournamentIndex - 1 + itemsByTournament.length) % itemsByTournament.length;
        updateBagView();
    });

    d3.select("#next-btn").on("click", () => {
        tournamentIndex = (tournamentIndex + 1) % itemsByTournament.length;
        updateBagView();
    });
});

function aggregateItemsByTournament(pokemonData) {
    // Map structure is: tournament_name -> item_name -> count
    let tournamentMap = new Map();

    pokemonData.forEach(d => {
        let tournament = d.tournament_name;
        let item = d.item || "None";

        if (!tournamentMap.has(tournament)) {
            tournamentMap.set(tournament, new Map());
        }

        let itemMap = tournamentMap.get(tournament);
        itemMap.set(item, (itemMap.get(item) || 0) + 1);
    });

    let res = [];
    tournamentMap.forEach((itemMap, tournament) => {
        let items = Array.from(itemMap.entries())
            .map(([item, count]) => ({ item, count }))
            .sort((a, b) => d3.descending(a.count, b.count));

        res.push({tournament,items});
    });

    return res;
}

function drawItemList(tournamentData) {

    d3.select("#bag-viz-chart-area").selectAll("*").remove();

    let container = d3.select("#bag-viz-chart-area");

    let rows = container.selectAll(".bag-viz-item-row")
        .data(tournamentData.items)
        .enter()
        .append("div")
        .attr("class", "bag-viz-item-row")
        .on("click", function (event, d) {
            // Reset all rows
            d3.selectAll(".bag-viz-item-row")
                .style("border", "none");

            // reset sprite
            d3.select("#bag-viz-item-sprite")
                .style("background-image", null)
                .style("background", "none");

            // Highlight selected row
            d3.select(this)
                .style("border", "2px solid red");

            // Update item description and item sprite
            d3.select("#bag-viz-description-text")
                .text(`${d.item}: Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum`);

            console.log(getLocalItemSpriteUrl(d.item));

            d3.select("#bag-viz-item-sprite")
                .style("background-image", `url('${getLocalItemSpriteUrl(d.item)}')`)
                .style("background-size", "cover")
                .style("background-position", "center");

            
        });

    // Item sprite, name and count
    rows.append("div")
        .text((d, i) => `#${i + 1} ${d.item}`)
        .attr("class", "bag-viz-item-row-name");
    rows.append("div")
        .text(d => `× ${d.count}`)
        .attr("class", "bag-viz-item-row-count");
}

function updateBagView() {
    let tournamentData = itemsByTournament[tournamentIndex];

    d3.select("#tournament-title").text(formatTournamentName(tournamentData.tournament));;

    // Redraw item list
    drawItemList(tournamentData);

    // Reset item description
    d3.select("#bag-viz-description-text")
        .text("Select an item to see its description.");

    d3.select("#bag-viz-item-sprite")
        .style("background", "#d0d0d0");
}

function formatTournamentName(name) {
    return name.replace(/_/g, " ").replace(/\b\w/g, char => char.toUpperCase());
}