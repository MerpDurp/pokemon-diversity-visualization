import {getLocalItemSpriteUrl, normalizeNameToAsset} from "./imageLoader.js";

const DEFAULT_ITEM_SPRITE = "./img/missing_img.png";

let itemDescriptions = d3.json("processed_data/item_descriptions.json");
console.log(itemDescriptions);

let globalItems = [];

Promise.all([
    d3.csv("processed_data/pokemon_data.csv"),
    d3.json("processed_data/item_descriptions.json")
]).then(([pokemonData, itemDescriptionsData]) => {
    itemDescriptions = itemDescriptionsData;
    globalItems = aggregateItemsGlobal(pokemonData);

    drawItemList(globalItems);

    d3.select("#bag-viz-item-name").text("");
    d3.select("#bag-viz-description-text").text("Select an item to see its description.");
    d3.select("#bag-viz-item-sprite").style("background", "#d0d0d0");
});

function aggregateItemsGlobal(pokemonData) {
    let itemMap = new Map();

    pokemonData.forEach(d => {
        let item = d.item || "None";
        itemMap.set(item, (itemMap.get(item) || 0) + 1);
    });

    return Array.from(itemMap.entries()).map(([item, count]) => ({ item, count })).sort((a, b) => d3.descending(a.count, b.count));
}

function drawItemList(items) {
    d3.select("#bag-viz-chart-area").selectAll("*").remove();

    let container = d3.select("#bag-viz-chart-area");
    let maxCount = d3.max(items, d => d.count);
    let rows = container.selectAll(".bag-viz-item-row")
        .data(items)
        .enter()
        .append("div")
        .attr("class", "bag-viz-item-row")
        .on("click", function (_, d) {
            shakeBag();

            d3.selectAll(".bag-viz-item-row")
                .style("box-shadow", "none");
            d3.select("#bag-viz-item-sprite")
                .style("background-image", null)
                .style("background", "none");
            d3.select("#bag-viz-item-name")
                .text(d.item);
            d3.select(this)
                .style("box-shadow", "inset 0 0 0 2px red");
            let normalizedItemName = normalizeNameToAsset(d.item);

            d3.select("#bag-viz-description-text")
                .text(`${d.item}: ${itemDescriptions[normalizedItemName] || "Description not available."}`);

            setBagItemSprite(d.item);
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

function shakeBag() {
    const bag = d3.select("#bag-viz-bag-image");
    bag.classed("bag-shake", false); 
    void bag.node().offsetWidth;     
    bag.classed("bag-shake", true);  
}

function setBagItemSprite(itemName) {
    const sprite = d3.select("#bag-viz-item-sprite");
    const spriteUrl = `./${getLocalItemSpriteUrl(itemName)}`;
    const loader = new Image();

    loader.onload = () => {
        sprite.style("background-image", `url('${spriteUrl}')`)
            .style("background-size", "cover")
            .style("background-position", "center");
    };

    loader.onerror = () => {
        sprite.style("background-image", `url('${DEFAULT_ITEM_SPRITE}')`)
            .style("background-size", "cover")
            .style("background-position", "center");
    };

    loader.src = spriteUrl;
}
