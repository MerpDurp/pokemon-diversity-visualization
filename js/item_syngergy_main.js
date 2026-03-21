import {getLocalItemSpriteUrl, getLocalPokeSpriteUrl} from "./imageLoader.js";
let margin = {top:200,right:50,bottom:10,left:250};
let width = 1020;
let height = 1020;

let x = d3.scaleBand().range([0,width]);
let y = d3.scaleBand().range([0,height]);

let userInteracted = false;
let orders;
const ITEM_SYNERGY_REORDER_DURATION_MS = 1000;
const ITEM_SYNERGY_REORDER_STAGGER_MS = 12;
const MAX_CELL_SIZE = 100;

let svg = d3.select("#item-synergy-chart-area")
            .append("svg")
                .attr("width",width+margin.left+margin.right)
                .attr("height",height+margin.top+margin.bottom)
            .append("g")
                .attr("transform",`translate(${margin.left},${margin.top})`);

let tooltip = d3.select("body")
                .append("div")
                .style("position","absolute")
                .style("background","white")
                .style("border","1px solid #ccc")
                .style("padding","8px")
                .style("font-size","12px")
                .attr("class", "pokemon-font")
                .style("pointer-events","none")
                .style("opacity",0);

d3.csv("processed_data/pokemon_item_co_occurrence_matrix.csv").then(data => {
    let items = data.columns.slice(2);

    data.forEach(d => {
        items.forEach(item => {
            d[item] = +d[item];
        });
    });

    let pokemon = data.map(d => ({
        name: d.pokemon_name,
        id: +d.pokemon_id
    }));
    let pokemonCounts = {};
    let itemCounts = {};

    data.forEach(row => {
        let total = 0;
        items.forEach(item => {
            let v = row[item];
            total += v;
            itemCounts[item] = (itemCounts[item] || 0) + v;

        });
        pokemonCounts[row.pokemon_name] = total;
    });

    pokemon.sort((a,b) => pokemonCounts[b.name] - pokemonCounts[a.name]);
    items.sort((a,b) => itemCounts[b] - itemCounts[a]);

    // build up "default" matrix for user to see (before selection)
    let defaultPokemon = pokemon.slice(0,25);
    let defaultItems = items.slice(0,25);

    let previousPokemonSelection = [];
    let previousItemSelection = [];

    // pokemon selection list
    console.log("pokemons", pokemon)
    populatePokemonSelect("#item-pokemon-select", pokemon);
    setupSearch("#item-pokemon-search","#item-pokemon-select");
    d3.select("#item-pokemon-select").on("mousedown", multiSelect);

    // item selection list
    console.log("items", items)
    populateItemSelect("#item-select",items);
    setupSearch("#item-search","#item-select");
    d3.select("#item-select").on("mousedown", multiSelect);

    // ordering dropdown
    d3.select("#matrix-order").on("change", function() {
        order(this.value);
    });

    // reset pokemon selection list
    const deselectPokemonButton = d3.select("#deselect-all-item-pokemon");
    deselectPokemonButton.on("click", function () {
        d3.select("#item-pokemon-select").selectAll("option").property("selected", false);
        previousPokemonSelection = [];
        updatePokemonPreview("#item-pokemon-select", pokemon);
        updateMatrix();
        updateItemPokemonCounter();
    });

    // reset item selection list
    const deselectItemsButton = d3.select("#deselect-all-items");
    deselectItemsButton.on("click", function () {
        d3.select("#item-select").selectAll("option").property("selected", false);
        updateItemPreview("#item-select", items);
        updateMatrix();
        updateItemCounter();
    });

    const itemModal = d3.select("#item-modal");
    d3.select("#open-item-modal").on("click", () => {
        itemModal.classed("hidden", false);
    });

    d3.select("#close-item-modal").on("click", () => {
        itemModal.classed("hidden", true);
    });

    d3.select("#item-modal").on("click", function(event) {
        if (event.target === this) {
            itemModal.classed("hidden", true);
        }
    });

    updateMatrix();

    function updateMatrix() {
        let selectedPokemonNames = getSelected("#item-pokemon-select");
        let selectedItems = getSelected("#item-select");

        // pre-user clicking anything (matrix should show top 25 by freq)
        if (!userInteracted) {
            selectedPokemonNames = defaultPokemon.map(p => p.name);
            selectedItems = defaultItems;
        }

        // only pokemon OR items selected, not both
        if (userInteracted && (selectedPokemonNames.length === 0 || selectedItems.length === 0)) {
            svg.selectAll("*").remove();
            svg.append("text")
                .attr("x",width/10 - margin.left + 150)
                .attr("y",height/10 - margin.top)
                .attr("text-anchor","center")
                //.attr("class","synergies-text")
                .text("Please select at least one Pokémon and one item.");
            return;
        }

        // sorting stuffs
        let orderType = d3.select("#matrix-order").property("value");
        if (orderType === "frequency") {
            selectedPokemonNames.sort((a,b) => pokemonCounts[b] - pokemonCounts[a]);
            selectedItems.sort((a,b) => itemCounts[b] - itemCounts[a]);
        }

        if (orderType === "name") {
            selectedPokemonNames.sort(d3.ascending);
            selectedItems.sort(d3.ascending);
        }

        let selectedPokemon = selectedPokemonNames.map(name => pokemon.find(p => p.name === name));

        drawMatrix(selectedPokemon, selectedItems);
        updateItemPokemonCounter();
        updateItemCounter();
    }

    function drawMatrix(pokemonList,itemList) {
        svg.selectAll("*").remove(); // clear
        const numCols = itemList.length;
        const numRows = pokemonList.length;

        const gridWidth = Math.min(width, numCols * MAX_CELL_SIZE);
        const gridHeight = Math.min(height, numRows * MAX_CELL_SIZE);

        x = d3.scaleBand().domain(d3.range(numCols)).range([0, gridWidth]);

        y = d3.scaleBand().domain(d3.range(numRows)).range([0, gridHeight]);

        let matrix = [];
        pokemonList.forEach((p,i) => {
            let row = data.find(d => d.pokemon_name===p.name);
            matrix[i] = itemList.map((item,j) => {
                return {pokemon:p.name, pokemon_id:p.id, item:item, x:j, y:i, z:row[item]};
            });
        });

        // ordering logic
        orders = {
            pokemon: {
                name: d3.range(pokemonList.length)
                    .sort((a,b) => d3.ascending(pokemonList[a], pokemonList[b])),
                frequency: d3.range(pokemonList.length)
                    .sort((a,b) => pokemonCounts[pokemonList[b]] - pokemonCounts[pokemonList[a]])
            },
            item: {
                name: d3.range(itemList.length)
                    .sort((a,b) => d3.ascending(itemList[a], itemList[b])),
                frequency: d3.range(itemList.length)
                    .sort((a,b) => itemCounts[itemList[b]] - itemCounts[itemList[a]])
            }
        };

        let maxZ = d3.max(matrix.flat(), d => d.z);

        let colour = d3.scaleSqrt()
            .domain([0,maxZ])
            .range(["#ffffff","#dc3545"]);

        // default ordering on both axes uses the computed frequency arrays
        x.domain(orders.item.frequency);
        y.domain(orders.pokemon.frequency);

        let rows = svg.selectAll(".item-synergy-row")
                    .data(matrix)
                    .enter()
                    .append("g")
                    .attr("class","item-synergy-row")
                    .attr("transform", (d,i) => `translate(0,${y(i)})`);

        rows.selectAll("rect")
            .data(d => d)
            .enter()
            .append("rect")
                .attr("class","item-synergy-cell")
                .attr("x",d => x(d.x))
                .attr("width",x.bandwidth())
                .attr("height",y.bandwidth())
                .style("fill",d => colour(d.z))
                .on("mouseover", (e,d) => {
                    d3.selectAll(".item-synergy-row-label").classed("active", (_, i) => i === d.y);
                    d3.selectAll(".item-synergy-col-label").classed("active", (_, i) => i === d.x);

                    tooltip.style("opacity", 1).html(`
                        <div style="display: flex; align-items: center; gap: 10px;">
                            <div style="text-align: center;">
                                <img 
                                    src="${getLocalPokeSpriteUrl(d.pokemon_id)}" 
                                    width="50" height="50"
                                    onerror="this.onerror=null;this.src='./img/missing_img.png';"
                                />
                                <div style="margin-top: 8px;">${d.pokemon}</div>
                            </div>
                            <div style="font-weight: bold;">+</div>
                            <div style="text-align: center;">
                                <img 
                                    src="${getLocalItemSpriteUrl(d.item)}" 
                                    width="50" height="50"
                                    onerror="this.onerror=null;this.src='./img/missing_img.png';"
                                />
                                <div style="margin-top: 8px;">${d.item}</div>
                            </div>
                        </div>
                        <div style="margin-top: 6px;">
                            Pokémon Equipped with Item: ${d.z} times
                        </div>
                    `);
                }).on("mousemove", (e) => {
                    tooltip.style("left",(e.pageX+10)+"px")
                            .style("top",(e.pageY+10)+"px");
                }).on("mouseout", () => {
                    tooltip.style("opacity",0);
                    d3.selectAll(".item-synergy-row-label").classed("active", false);
                    d3.selectAll(".item-synergy-col-label").classed("active", false);
                });

        svg.selectAll(".item-synergy-row-label")
            .data(pokemonList)
            .enter()
            .append("text")
                .attr("x",-10)
                .attr("y", (d,i) => y(i)+y.bandwidth()/2)
                .attr("dy",".32em")
                .attr("text-anchor","end")
                .attr("class","item-synergy-row-label synergies-text")
                .text(d => d.name);

        svg.selectAll(".item-synergy-col-label")
            .data(itemList)
            .enter()
            .append("text")
                .attr("transform", (d,i) => `translate(${x(i)+x.bandwidth()/2},-10) rotate(-90)`)
                .attr("text-anchor","start")
                .attr("class","item-synergy-col-label synergies-text")
                .text(d => d);

        drawLegend(maxZ);

    }

    function drawLegend(maxZ) {
        let legendWidth = 200;
        let legendHeight = 12;

        let legendScale = d3.scaleLinear()
                            .domain([0,maxZ])
                            .range([0,legendWidth]);
        let legendAxis = d3.axisBottom(legendScale).ticks(5);

        let defs = svg.append("defs");

        let gradient = defs.append("linearGradient")
                            .attr("id","legend-gradient")
                            .attr("x1","0%")
                            .attr("x2","100%");

        gradient.append("stop")
                .attr("offset","0%")
                .attr("stop-color","white");

        gradient.append("stop")
                .attr("offset","100%")
                .attr("stop-color","#dc3545");

        let legend = svg.append("g").attr("transform","translate(-240,-160)");

        legend.append("rect")
            .attr("width",legendWidth)
            .attr("height",legendHeight)
            .style("fill","url(#legend-gradient)");

        legend.append("g")
            .attr("transform",`translate(0,${legendHeight})`)
            .call(legendAxis);

        legend.append("text")
            .attr("y",-6)
            .text("Pokémon-Item Frequency")
            .attr("class", "synergies-text");


    }

    function order(value) {
        let rowOrder = orders.pokemon[value] || orders.pokemon.frequency;
        let colOrder = orders.item[value] || orders.item.frequency;

        y.domain(rowOrder);
        x.domain(colOrder);

        let t = svg.transition()
            .duration(ITEM_SYNERGY_REORDER_DURATION_MS)
            .ease(d3.easeCubicInOut);

        // move rows (items)
        t.selectAll(".item-synergy-row")
            .delay((d,i) => i * ITEM_SYNERGY_REORDER_STAGGER_MS)
            .attr("transform",(d,i) => `translate(0,${y(i)})`)
            .selectAll(".item-synergy-cell")
            .delay((d) => d.x * ITEM_SYNERGY_REORDER_STAGGER_MS)
            .attr("x",(d) => x(d.x));

        // move row labels - items
        t.selectAll(".item-synergy-row-label")
            .delay((d,i) => i * ITEM_SYNERGY_REORDER_STAGGER_MS)
            .attr("y",(d,i) => y(i)+y.bandwidth()/2);

        // move column labels - pokemon
        t.selectAll(".item-synergy-col-label")
            .delay((d,i) => i * ITEM_SYNERGY_REORDER_STAGGER_MS)
            .attr("transform",(d,i) => `translate(${x(i)+x.bandwidth()/2},-10) rotate(-90)`);

    }

    function populatePokemonSelect(id,data) {
        let select = d3.select(id);

        select.selectAll("option")
            .data(data)
            .enter()
            .append("option")
            .attr("value", d => d.name)
            .text(d => d.name);

    }

    function populateItemSelect(id,data) {
        let select = d3.select(id);

        select.selectAll("option")
            .data(data)
            .enter()
            .append("option")
            .attr("value", d => d)
            .text(d => d);
    }

    function getSelected(id) {
        return Array.from(document.querySelector(id).selectedOptions).map(o => o.value);
    }

    function updatePokemonPreview(id, data) {
        let selectedOptions = getSelected(id);
        let preview = d3.select("#item-select-pokemon-preview");

        if (selectedOptions.length === 0) {
            preview.html("<p style='margin:0;'>No Pokémon selected</p>");
            return;
        }

        // find the newly selected
        let newlySelected = selectedOptions.find(p => !previousPokemonSelection.includes(p));
        let pokemonToDisplay = newlySelected || selectedOptions[selectedOptions.length - 1];
        
        // update previous
        previousPokemonSelection = [...selectedOptions];

        const d = data.find(p => p.name === pokemonToDisplay);

        //console.log("Selected Pokémon:", d, d.id, getLocalPokeSpriteUrl(d.id), d.name);

        preview.html(`
            <img src="${getLocalPokeSpriteUrl(d.id)}" width="60" height="60"/>
            <div>
                <strong>${d.name}</strong>
            </div>
        `);
    }

    function updateItemPreview(id, data) {
        let selectedOptions = getSelected(id);
        let preview = d3.select("#item-select-item-preview");

        if (selectedOptions.length === 0) {
            preview.html("<p style='margin:0;'>No Items selected</p>");
            return;
        }

        // find the newly selected item 
        let newlySelected = selectedOptions.find(p => !previousItemSelection.includes(p));
        let itemToDisplay = newlySelected || selectedOptions[selectedOptions.length - 1];
        
        // update previous
        previousItemSelection = [...selectedOptions];

        const d = data.find(p => p === itemToDisplay);

        console.log("Selected Item:", d);

        preview.html(`
            <img src="${getLocalItemSpriteUrl(d)}" width="60" height="60" onerror="this.onerror=null;this.src='./img/missing_img.png';"/>
            <div>
                <strong>${d}</strong>
            </div>
        `);
    }

    function setupSearch(inputId,selectId){
        d3.select(inputId).on("input",function() {
            let term = this.value.toLowerCase();
            d3.select(selectId)
                .selectAll("option")
                .style("display",function(){
                    if (this.value.toLowerCase().includes(term)) {
                        return "block";
                    } else {
                        return "none";
                    }
            });
        });

    }

    function multiSelect(event){
        if (event.target.tagName !== "OPTION") {
            return;
        } else {
            event.preventDefault();
            let option = event.target;
            let select = option.parentElement;
            let scrollTop = select.scrollTop;
            option.selected = !option.selected;
            userInteracted = true;

            // make sure only 25 options are selected
            if (getSelected("#item-pokemon-select").length > 25) {
                option.selected = false;
                alert("You can only select up to 25 Pokémon.");
                return;
            }
            if (getSelected("#item-select").length > 25) {
                option.selected = false;
                alert("You can only select up to 25 items.");
                return;
            }

            updateMatrix();
            setTimeout(() => {
                select.scrollTop = scrollTop;
            }, 0);
        }
        updateItemPokemonCounter();
        updateItemCounter();
        updatePokemonPreview("#item-pokemon-select", pokemon);
        updateItemPreview("#item-select", items)
    }   
});

function updateItemPokemonCounter() {
    const selected = document.querySelectorAll("#item-pokemon-select option:checked").length;
    d3.select("#item-pokemon-label").text(`Select up to 25 Pokémon (${selected}/25)`)
}

function updateItemCounter() {
    const selected = document.querySelectorAll("#item-select option:checked").length;
    d3.select("#item-label").text(`Select up to 25 Items (${selected}/25)`)
}