import { getLocalPokeSpriteUrl } from "./imageLoader.js";
let margin = {top: 200, right: 0, bottom: 10, left: 250};
let width = 1020;
let height = 1020;
let x = d3.scaleBand().range([0, width]);
let opacity = d3.scaleLinear().domain([0, 4]).clamp(true);
const SYNERGY_REORDER_DURATION_MS = 850;
const SYNERGY_REORDER_STAGGER_MS = 12;
const MAX_CELL_SIZE = 100;
let svg = d3.select("#synergies-chart-area")
            .append("svg")
                .attr("width", width + margin.left + margin.right)
                .attr("height", height + margin.top + margin.bottom)
            .append("g")
                .attr("transform", `translate(${margin.left}, ${margin.top})`);

d3.json("processed_data/pokemon_synergies.json").then(data => {
    draw_synergies(data);
});

function draw_synergies(data) {
    function selectedGroupKey() {
        const value = d3.select("#synergies-order").property("value");
        return (value === "group_1" || value === "group_2" || value === "group_3")
            ? value
            : "group_2"; // default to gruop 2
    }

    let counts = new Array(data.nodes.length).fill(0);
    let previousPokemonSelection = [];

    data.links.forEach(link => {
        counts[link.source] += link.value;
        counts[link.target] += link.value;
    });

    data.nodes.forEach((node, i) => {
        node.count = counts[i];
    });

    let sortedNodes = data.nodes.slice().sort((a, b) => b.count - a.count);

    // populate dropdown
    const select = d3.select("#pokemon-select");
    select.selectAll("option")
        .data(sortedNodes)
        .enter()
        .append("option")
        .attr("value", d => d.name)
        .text(d => `${d.name}`);
    select.on("mousedown", function(event) {
        const option = event.target;
        if (option.tagName !== "OPTION") {
            return;
        }

        event.preventDefault();
        const dropdown = this;
        const scrollPos = dropdown.scrollTop;
        option.selected = !option.selected;

        const selected = Array.from(dropdown.options)
            .filter(o => o.selected)
            .map(o => o.value);

        if (selected.length > 25) {
            option.selected = false;
            alert("You can only select up to 25 Pokémon.");
            return;
        }

        // this forces the list to not move to the top
        setTimeout(() => {
            updateMatrix(selected);
            updateSelectedPokemonCounter();
            updatePokemonPreview("#pokemon-select", data.nodes);
            dropdown.scrollTop = scrollPos;
        }, 0);

    });

    const search = d3.select("#pokemon-search");
    search.on("input", function () {
        const term = this.value.toLowerCase();

        select.selectAll("option")
            .style("display", function() {
                return this.value.toLowerCase().includes(term)
                    ? "block"
                    : "none";
            });

    });

    function updateMatrix(selectedNames, firstRender = false) {
        svg.selectAll("*").remove();
        let matrix = [];
        let nodes = data.nodes.slice();
        let links = data.links;
        let counts = new Array(nodes.length).fill(0);

        links.forEach(link => {
            counts[link.source] += link.value;
            counts[link.target] += link.value;
        });

        // attach count to nodes
        nodes.forEach((node, i) => {
            node.count = counts[i];
            node.originalIndex = i;
        });

        // first render: show the 25 most used pokemon
        // If user has selected, then show whatever they select only
        if (selectedNames.length > 0) {
            nodes = nodes.filter(n => selectedNames.includes(n.name));
        } else if (firstRender) {
            nodes = nodes.sort((a, b) => b.count - a.count).slice(0, 25);
        } else {
            svg.append("text")
                .attr("x", (width + margin.left + margin.right)  / 2 - margin.left)
                .attr("y", height / 10 - margin.top)
                .attr("text-anchor", "middle")
                .attr("class", "synergies-text")
                .style("font-size", "18px")
                .text("Please select Pokémon to view their co-occurrence.");
            return;
        }

        let indexMap = new Map();
        nodes.forEach((node, i) => {
            indexMap.set(node.originalIndex, i);
            node.index = i;
        });

        // filter links to top 25
        links = links
            .filter(l => indexMap.has(l.source) && indexMap.has(l.target))
            .map(l => ({
                source: indexMap.get(l.source),
                target: indexMap.get(l.target),
                value: l.value
            }));

        let n = nodes.length;
        const gridSize = Math.min(width, n * MAX_CELL_SIZE);
        x = d3.scaleBand().domain(d3.range(n)).range([0, gridSize]);

        // initialize matrix with nodes
        nodes.forEach((node, i) => {
            node.index = i;
            node.count = 0;

            // x, y = indices of pokemon, z = co-occurence value
            matrix[i] = d3.range(n).map(j => {return {x: j, y: i, z: 0}; });
        });

        // console.log("synergies matrix: ", matrix);

        // add links to matrix with pokemon occurences
        links.forEach((link) => {
            let s = link.source;
            let t = link.target;
            let v = link.value;

            matrix[s][t].z += v; // pokemon co-occurence
            matrix[t][s].z += v; // pokemon co-occurence
            matrix[s][s].z += v; // pokemon appearance 
            matrix[t][t].z += v; // pokemon appearance

            nodes[s].count += v;
            nodes[t].count += v;
        });

        let maxZ = d3.max(matrix.flat().filter(d => d.x !== d.y), d => d.z);
        let colour = d3.scaleSqrt().domain([0, maxZ]).range(["white", "#dc3545"])

        // define ordering lambdas
        let orders = {
            name: d3.range(n).sort((a, b) => d3.ascending(nodes[a].name, nodes[b].name)),
            count: d3.range(n).sort((a, b) => nodes[b].count - nodes[a].count),
            group_1: d3.range(n).sort((a, b) => nodes[b].group_1 - nodes[a].group_1),
            group_2: d3.range(n).sort((a, b) => nodes[b].group_2 - nodes[a].group_2),
            group_3: d3.range(n).sort((a, b) => nodes[b].group_3 - nodes[a].group_3)
        };

        x.domain(orders.count); // default ordering

        svg.append("rect")
            .attr("height", gridSize)
            .attr("width", gridSize)
            .attr("class", "synergies-background");
        
        let synergyCol = svg.selectAll(".synergy-column")
                    .data(matrix)
                    .enter().append("g")
                    .attr("class", "synergy-column")
                    .attr("transform", (d, i) => `translate(${x(i)})rotate(-90)`);
        
        let synergyRow = svg.selectAll(".synergy-row")
                    .data(matrix)
                    .enter().append("g")
                    .attr("class", "synergy-row")
                    .attr("transform", (d, i) => `translate(0, ${x(i)})`)
                    .each(row);
        
        // lines for grid    
        synergyCol.append("line")
            .attr("x1", -gridSize)
            .attr("class", "synergies-line");
        
        synergyRow.append("line")
            .attr("x2", gridSize)
            .attr("class", "synergies-line");

        // labels 
        synergyCol.append("text").attr("x", 6).attr("y", x.bandwidth() / 2)
            .attr("dy", ".32em")
            .attr("text-anchor", "start")
            .attr("class", "synergies-text")
            .text((d, i) => nodes[i].name);

        synergyRow.append("text").attr("x", -6).attr("y", x.bandwidth() / 2)
            .attr("dy", ".32em")
            .attr("text-anchor", "end")
            .attr("class", "synergies-text")
            .text((d, i) => nodes[i].name);
        
        let synergyTooltip = d3.select("body")
            .append("div").attr("class", "pokemon-font")
            .style("position", "absolute")
            .style("background", "white")
            .style("border", "1px solid #ccc")
            .style("padding", "8px")
            .style("font-size", "12px")
            .style("pointer-events", "none").style("opacity", "1")

        function row(row) {
            d3.select(this).selectAll(".synergy-cell")
                .data(row.filter(d => d.z))
                .enter().append("rect")
                .attr("x", d => x(d.x))
                .attr("height", x.bandwidth())
                .attr("width", x.bandwidth())
                .attr("class", "synergy-cell")
                .style("fill-opacity", 1)
                .style("fill", d => {
                    if (d.x === d.y) {
                        return "#eee"; 
                    }
                    return colour(d.z);
                }).on("mouseover", (e, p) => {
                    d3.selectAll(".synergy-row text").classed("active", (_, i) => i === p.y);
                    d3.selectAll(".synergy-column text").classed("active", (_, i) => i === p.x);

                    if (p.x !== p.y) {
                        synergyTooltip.style("opacity", 1)
                            .html(`
                                <div style="display: flex; align-items: center; gap: 8px;">
                                    <div style="text-align: center;">
                                        <img src="${getLocalPokeSpriteUrl(nodes[p.y].id)}" width="50" height="50" onerror="this.onerror=null;this.src='./img/missing_img.png';"/>
                                        <div style="margin-top: 4px;">${nodes[p.y].name}</div>
                                    </div>
                                    <div style="font-weight: bold;">+</div>
                                    <div style="text-align: center;">
                                        <img src="${getLocalPokeSpriteUrl(nodes[p.x].id)}" width="50" height="50" onerror="this.onerror=null;this.src='./img/missing_img.png';"/>
                                        <div style="margin-top: 4px;">${nodes[p.x].name}</div>
                                    </div>
                                </div>
                                <div style="margin-top: 4px;">
                                    Teams Appearances Together: ${p.z} times
                                </div>
                            `);
                    }
                })
                .on("mousemove", (e) => {
                    synergyTooltip
                        .style("left", (e.pageX + 10) + "px")
                        .style("top", (e.pageY + 10) + "px");
                })
                .on("mouseout", () => {
                    synergyTooltip.style("opacity", 0);
                    d3.selectAll(".synergy-row text").classed("active", false);
                    d3.selectAll(".synergy-column text").classed("active", false);
                });
        }

        // reorder matrix row/cols on dropdown change
        d3.select("#synergies-order").on("change", function() {
            order(this.value);
        });

        const deselectButton = d3.select("#deselect-all-pokemon");
        deselectButton.on("click", function () {
            select.selectAll("option").property("selected", false);
            previousPokemonSelection = [];
            updatePokemonPreview("#pokemon-select", data.nodes);
            updateMatrix([]); 
            updateSelectedPokemonCounter();
        });

        let legendWidth = margin.left - 50;
        let legendHeight = 12;

        let legendScale = d3.scaleLinear().domain([0, maxZ]).range([0, legendWidth]);
        let legendAxis = d3.axisBottom(legendScale).ticks(5);
        let defs = svg.append("defs");

        let gradient = defs.append("linearGradient").attr("id", "synergy-gradient").attr("x1", "0%").attr("x2", "100%");
        gradient.append("stop").attr("offset", "0%").attr("stop-color", "white");
        gradient.append("stop").attr("offset", "100%").attr("stop-color", "#dc3545");

        let legend = svg.append("g").attr("class", "synergy-legend").attr("transform", "translate(-245, -150)");

        legend.append("rect").attr("width", legendWidth).attr("height", legendHeight).style("fill", "url(#synergy-gradient)");

        legend.append("g").attr("transform", `translate(0, ${legendHeight})`).call(legendAxis);

        legend.append("text").attr("x", 0).attr("y", -6).text("Pokémon Co-occurrence Frequency").attr("class", "synergies-text");
                
        function order(value) {
            x.domain(orders[value] || orders.count);

            var trans = svg.transition()
                .duration(SYNERGY_REORDER_DURATION_MS)
                .ease(d3.easeCubicInOut);

            trans.selectAll(".synergy-row")
                    .delay((d, i) => i * SYNERGY_REORDER_STAGGER_MS)
                    .attr("transform", (d, i) => `translate(0,${x(i)})`)
                .selectAll(".synergy-cell")
                    .delay((d) => d.x * SYNERGY_REORDER_STAGGER_MS)
                    .attr("x", (d) => x(d.x));

            trans.selectAll(".synergy-column")
                .delay((d, i) => i * SYNERGY_REORDER_STAGGER_MS)
                .attr("transform", (d, i) => `translate(${x(i)})rotate(-90)`);

            trans.selectAll(".synergy-cell")
                .style("fill", d => {
                    if (d.x === d.y) {
                         return "#eee";
                    }
                    return colour(d.z);
                })
        }

        const modal = d3.select("#pokemon-modal");
        d3.select("#open-pokemon-modal").on("click", () => {
            modal.classed("hidden", false);
        });

        d3.select("#close-pokemon-modal").on("click", () => {
            modal.classed("hidden", true);
        });

        d3.select("#pokemon-modal").on("click", function(event) {
            if (event.target === this) {
                modal.classed("hidden", true);
            }
        });
    }
    updateMatrix([], true);
    updateSelectedPokemonCounter();

    function updatePokemonPreview(id, data) {
        let selectedOptions = Array.from(document.querySelector(id).selectedOptions).map(o => o.value);
        let preview = d3.select("#pokemon-select-pokemon-preview");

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

        //console.log("Selected Pokémon:", d);

        preview.html(`
            <img src="${getLocalPokeSpriteUrl(d.id)}" width="60" height="60"/>
            <div>
                <strong>${d.name}</strong>
            </div>
        `);
    }
}
        
function updateSelectedPokemonCounter() {
    const selected = Array.from(document.querySelectorAll("#pokemon-select option:checked"));
    d3.select("#pokemon-select-label").text(`Select up to 25 Pokémon (${selected.length}/25)`);
}