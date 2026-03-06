import {getLocalItemSpriteUrl, normalizeNameToAsset} from "./imageLoader.js";

let itemDescriptions = d3.json("../processed_data/item_descriptions.json");
console.log(itemDescriptions);

let itemsByTournament = [];
let tournamentIndex = 0;

Promise.all([d3.csv("../processed_data/pokemon_data.csv"), d3.json("../processed_data/item_descriptions.json")])
  .then(([pokemonData, itemDescriptionsData]) => {
      itemsByTournament = aggregateItemsByTournament(pokemonData);
      itemDescriptions = itemDescriptionsData;

    // First render
    updateBagView();

    // Arrows to navigate between tournaments
    d3.select("#prev-btn").on("click", () => {
        tournamentIndex = (tournamentIndex - 1 + itemsByTournament.length) % itemsByTournament.length;
        shakeBag();
        updateBagView();
    });

    d3.select("#next-btn").on("click", () => {
        tournamentIndex = (tournamentIndex + 1) % itemsByTournament.length;
        shakeBag();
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
    let maxCount = d3.max(tournamentData.items, d => d.count);
    let rows = container.selectAll(".bag-viz-item-row")
        .data(tournamentData.items)
        .enter()
        .append("div")
        .attr("class", "bag-viz-item-row")
        .on("click", function (event, d) {

            d3.selectAll(".bag-viz-item-row")
                .style("box-shadow", "none");

            d3.select("#bag-viz-item-sprite")
                .style("background-image", null)
                .style("background", "none");

            d3.select(this)
                .style("box-shadow", "inset 0 0 0 2px red");

            let normalizedItemName = normalizeNameToAsset(d.item);

            d3.select("#bag-viz-description-text")
                .text(`${d.item}: ${itemDescriptions[normalizedItemName] || "Description not available."}`);

            d3.select("#bag-viz-item-sprite")
                .style("background-image", `url('../${getLocalItemSpriteUrl(d.item)}')`)
                .style("background-size", "cover")
                .style("background-position", "center");
        });

    rows.append("div")
        .attr("class", "bag-viz-item-bar")
        .style("width", d => `${(d.count / maxCount) * 100}%`);

    rows.append("div")
        .attr("class", "bag-viz-item-row-name")
        .text((d, i) => `#${i + 1} ${d.item}`);

    rows.append("div")
        .attr("class", "bag-viz-item-row-count")
        .text(d => `× ${d.count}`);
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

function shakeBag() {
    const bag = d3.select("#bag-viz-bag-image");
    bag.classed("bag-shake", false); 
    void bag.node().offsetWidth;     
    bag.classed("bag-shake", true);  
}