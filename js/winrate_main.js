import { GLOBAL_POKEMON_DATA, MIN_APPEARANCES } from "./circle_main.js";
import { getLocalPokeSpriteUrl } from "./imageLoader.js";
import { showPokedex } from "./pokedex_main.js";

const MARGIN = 60;
const WINRATE_VIZ_WIDTH = 1000;
const WINRATE_VIZ_HEIGHT = 500;
const WINRATE_VIZ_LEGEND_WIDTH = 200;
const WINRATE_VIZ_LEGEND_HEIGHT = 15;
const WINRATE_VIZ_LEGEND_MARGIN = 60;

let x, y;
let xAxis, yAxis;
let originalXDomain, originalYDomain;
let avgAppearancesVal = 0;
let idleTimeout;
let currentZoomMultiplier = 1;
let brushLayer;
let brush;

function idled() {
    idleTimeout = null;
}

var winrate_viz_svg = d3.select("#winrate-viz-area")
    .append("svg")
    .attr("width", WINRATE_VIZ_WIDTH + MARGIN * 2 + WINRATE_VIZ_LEGEND_MARGIN * 2)
    .attr("height", WINRATE_VIZ_HEIGHT + MARGIN * 2)
    .append("g")
    .attr("transform", `translate(${MARGIN},${MARGIN})`);

let winrate_viz_tooltip;

function createWinrateTooltip() {
    if (winrate_viz_tooltip) return;

    winrate_viz_tooltip = d3.select("body")
        .append("div")
        .attr("class", "tooltip bs-tooltip-auto fade show")
        .attr("role", "tooltip")
        .style("position", "absolute")
        .style("pointer-events", "none")
        .style("opacity", 0);

    winrate_viz_tooltip.append("div").attr("class", "tooltip-arrow");
    winrate_viz_tooltip.append("div").attr("class", "tooltip-inner");
}

function renderWinrateViz() {
    let winrate_viz_data = GLOBAL_POKEMON_DATA || [];

    const maxAppearances = d3.max(winrate_viz_data, d => d.appearances);
    avgAppearancesVal = d3.mean(winrate_viz_data, d => d.appearances) || 0;

    x = d3.scaleLinear()
        .domain([0, maxAppearances])
        .nice()
        .range([0, WINRATE_VIZ_WIDTH]);

    y = d3.scaleLinear()
        .domain([0, 1])
        .nice()
        .range([WINRATE_VIZ_HEIGHT, 0]);

    originalXDomain = x.domain();
    originalYDomain = y.domain();

    winrate_viz_svg.selectAll("g.winrate-axis").remove();
    winrate_viz_svg.selectAll(".chart-area").remove();
    winrate_viz_svg.selectAll(".reset-zoom-btn").remove();

    let defs = winrate_viz_svg.select("defs");
    if (defs.empty()) defs = winrate_viz_svg.append("defs");

    defs.append("clipPath")
        .attr("id", "plot-clip")
        .append("rect")
        .attr("width", WINRATE_VIZ_WIDTH)
        .attr("height", WINRATE_VIZ_HEIGHT);

    let chartArea = winrate_viz_svg.append("g")
        .attr("class", "chart-area")
        .attr("clip-path", "url(#plot-clip)");

    brushLayer = chartArea.append("g").attr("class", "brush-layer");
    chartArea.append("g").attr("class", "point-layer");

    brush = d3.brush()
        .extent([[0, 0], [WINRATE_VIZ_WIDTH, WINRATE_VIZ_HEIGHT]])
        .on("end", updateChart);

    brushLayer.call(brush);

    const blackCrosshair = `url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16"><line x1="8" y1="0" x2="8" y2="16" stroke="black" stroke-width="2"/><line x1="0" y1="8" x2="16" y2="8" stroke="black" stroke-width="2"/></svg>') 8 8, crosshair`;
    winrate_viz_svg.selectAll(".overlay").style("cursor", blackCrosshair);
    winrate_viz_svg.selectAll(".selection").style("cursor", blackCrosshair);

    xAxis = winrate_viz_svg.append("g")
        .attr("class", "winrate-axis x-axis")
        .attr("transform", "translate(0," + WINRATE_VIZ_HEIGHT + ")")
        .call(d3.axisBottom(x).ticks(10))
        .call(g => g.selectAll("text").style("fill", "black").style("font-size", "12px"))
        .call(g => g.selectAll("line").style("stroke", "black"));

    yAxis = winrate_viz_svg.append("g")
        .attr("class", "winrate-axis y-axis")
        .call(d3.axisLeft(y).ticks(10, ".0%"))
        .call(g => g.selectAll("text").style("fill", "black").style("font-size", "12px"))
        .call(g => g.selectAll("line").style("stroke", "black"));

    xAxis.append("text")
        .attr("x", WINRATE_VIZ_WIDTH / 2)
        .attr("y", 40)
        .attr("fill", "black")
        .attr("text-anchor", "middle")
        .style("font-size", "14px")
        .text("Appearances")
        .attr("class", "pokemon-font");

    yAxis.append("text")
        .attr("transform", "rotate(-90)")
        .attr("x", -WINRATE_VIZ_HEIGHT / 2)
        .attr("y", -40)
        .attr("fill", "black")
        .attr("text-anchor", "middle")
        .style("font-size", "14px")
        .text("Win rate")
        .attr("class", "pokemon-font");

    winrate_viz_svg.append("text").attr("class", "bg-label").attr("x", d3.mean([x(avgAppearancesVal), WINRATE_VIZ_WIDTH])).attr("y", WINRATE_VIZ_HEIGHT * 0.25).attr("fill", "#e0e0e0").attr("font-size", "32px").attr("font-weight", "bold").attr("text-anchor", "middle").style("pointer-events", "none").text("META STAPLES");
    winrate_viz_svg.append("text").attr("class", "bg-label").attr("x", d3.mean([x(avgAppearancesVal), WINRATE_VIZ_WIDTH])).attr("y", WINRATE_VIZ_HEIGHT * 0.75).attr("fill", "#e0e0e0").attr("font-size", "32px").attr("font-weight", "bold").attr("text-anchor", "middle").style("pointer-events", "none").text("OVERRATED");

    var xPosLeftLabels = d3.mean([0, x(avgAppearancesVal)]) + 7;
    winrate_viz_svg.append("text").attr("class", "bg-label").attr("transform", "translate(" + xPosLeftLabels + "," + (WINRATE_VIZ_HEIGHT * 0.25) + ") rotate(-90)").attr("fill", "#e0e0e0").attr("font-size", "18px").attr("font-weight", "bold").attr("text-anchor", "middle").style("pointer-events", "none").text("HIDDEN GEMS");
    winrate_viz_svg.append("text").attr("class", "bg-label").attr("transform", "translate(" + xPosLeftLabels + "," + (WINRATE_VIZ_HEIGHT * 0.75) + ") rotate(-90)").attr("fill", "#e0e0e0").attr("font-size", "18px").attr("font-weight", "bold").attr("text-anchor", "middle").style("pointer-events", "none").text("OUTCLASSED");

    winrate_viz_svg.append("line")
        .attr("class", "winrate-baseline")
        .attr("x1", 0).attr("x2", WINRATE_VIZ_WIDTH)
        .attr("y1", y(0.5)).attr("y2", y(0.5))
        .attr("stroke", "#999").attr("stroke-width", 2).attr("stroke-dasharray", "5,5");

    let avgX = x(avgAppearancesVal);
    winrate_viz_svg.append("line")
        .attr("class", "avg-usage-line")
        .attr("x1", avgX).attr("x2", avgX)
        .attr("y1", 0).attr("y2", WINRATE_VIZ_HEIGHT + 10)
        .attr("stroke", "#999").attr("stroke-width", 3).attr("stroke-dasharray", "5,5");

    winrate_viz_svg.append("text")
        .attr("class", "avg-usage-text")
        .attr("x", avgX).attr("y", WINRATE_VIZ_HEIGHT + 20)
        .attr("fill", "black").attr("text-anchor", "middle")
        .style("font-size", "14px").style("font-weight", "bold")
        .text(`${avgAppearancesVal.toFixed(0)}`);

    const avgLabel = winrate_viz_svg.append("g")
        .attr("class", "avg-usage-label")
        .attr("transform", `translate(${avgX}, -20)`);

    const avgLabelText = avgLabel.append("text").attr("fill", "black").attr("text-anchor", "middle").style("font-size", "9px").text("Avg. Appearances").attr("class", "pokemon-font");
    const bbox = avgLabelText.node().getBBox();

    avgLabel.insert("rect", "text").attr("x", bbox.x - 5).attr("y", bbox.y - 5).attr("width", bbox.width + 2 * 5).attr("height", bbox.height + 2 * 5).attr("rx", 5).attr("ry", 5).style("fill", "#dedede").style("stroke-width", 3).style("stroke", "#999");
    avgLabel.append("path").attr("d", "M -10 1 L 0 15 L 10 1 Z").style("fill", "#999").attr("transform", "translate(0, 5)");

    let winrate_viz_legend_group = winrate_viz_svg.append("g")
        .attr("class", "legend")
        .attr("transform", `translate(${WINRATE_VIZ_WIDTH + WINRATE_VIZ_LEGEND_MARGIN}, ${0})`);

    let winrate_viz_gradient = defs.append("linearGradient")
        .attr("id", "winrate-gradient")
        .attr("x1", "0%").attr("y1", "100%")
        .attr("x2", "0%").attr("y2", "0%");

    winrate_viz_gradient.selectAll("stop")
        .data(d3.range(0, 1.01, 0.01)).enter().append("stop")
        .attr("offset", d => `${d * 100}%`)
        .attr("stop-color", d => d3.interpolateYlOrRd(1 - d));

    winrate_viz_legend_group.append("rect")
        .attr("width", WINRATE_VIZ_LEGEND_HEIGHT)
        .attr("height", WINRATE_VIZ_LEGEND_WIDTH)
        .style("fill", "url(#winrate-gradient)");

    winrate_viz_legend_group.append("text").attr("x", 0).attr("y", WINRATE_VIZ_LEGEND_WIDTH + 10).attr("text-anchor", "middle").attr("dominant-baseline", "middle").style("font-size", "10px").text("Low winrate").attr("class", "pokemon-font");
    winrate_viz_legend_group.append("text").attr("x", 0).attr("y", -10).attr("text-anchor", "middle").attr("dominant-baseline", "middle").style("font-size", "10px").text("High winrate").attr("class", "pokemon-font-small");

    let winrate_viz_size_legend = winrate_viz_svg.append("g")
        .attr("class", "size-legend")
        .attr("transform", `translate(${WINRATE_VIZ_WIDTH + WINRATE_VIZ_LEGEND_MARGIN - 10}, ${WINRATE_VIZ_HEIGHT / 2 + WINRATE_VIZ_LEGEND_MARGIN})`);

    const small_r = 8;
    const large_r = 25;

    winrate_viz_size_legend.append("circle").attr("cx", 20).attr("cy", 130).attr("r", small_r).attr("fill", "#fee391").attr("stroke", "#fee391");
    winrate_viz_size_legend.append("line").attr("x1", 20).attr("y1", 115).attr("x2", 20).attr("y2", 65).attr("stroke", "black").attr("stroke-width", 2).attr("marker-end", "url(#legend-arrow)");
    winrate_viz_size_legend.append("circle").attr("cx", 20).attr("cy", 35).attr("r", large_r).attr("fill", "#fee391").attr("stroke", "#fee391");
    winrate_viz_size_legend.append("text").attr("x", 0).attr("y", 160).text("Used").attr("class", "pokemon-font-small").style("font-size", "10px");
    winrate_viz_size_legend.append("text").attr("x", 0).attr("y", 175).text("less").attr("class", "pokemon-font-small").style("font-size", "10px");
    winrate_viz_size_legend.append("text").attr("x", 0).attr("y", -10).text("Used").attr("class", "pokemon-font-small").style("font-size", "10px");
    winrate_viz_size_legend.append("text").attr("x", 0).attr("y", 5).text("more").attr("class", "pokemon-font-small").style("font-size", "10px");

    let resetBtn = winrate_viz_svg.append("g")
        .attr("class", "reset-zoom-btn")
        .attr("transform", `translate(${WINRATE_VIZ_WIDTH - 200}, -15)`)
        .style("cursor", "pointer")
        .style("opacity", 0)
        .style("pointer-events", "none")
        .on("click", (event) => {
            event.stopPropagation();

            brushLayer.call(brush.move, null);
            x.domain(originalXDomain);
            y.domain(originalYDomain);
            currentZoomMultiplier = 1;

            winrate_viz_svg.selectAll(".bg-label").transition().duration(750).style("opacity", 1);
            resetBtn.style("pointer-events", "none").transition().duration(200).style("opacity", 0);

            applyZoomTransition();
        })
        .on("mouseover", function() {
            d3.select(this).select("rect")
                .transition().duration(150)
                .attr("fill", "#bc4b4b")
                .attr("stroke", "#9a3d3d");
        })
        .on("mouseout", function() {
            d3.select(this).select("rect")
                .transition().duration(150)
                .attr("fill", "#dc3545")
                .attr("stroke", "#c82333");
        });

    resetBtn.append("rect")
        .attr("width", 140)
        .attr("height", 30)
        .attr("rx", 8)
        .attr("fill", "#dc3545")
        .attr("stroke", "#c82333")
        .attr("stroke-width", 2);

    resetBtn.append("text")
        .attr("x", 70)
        .attr("y", 19)
        .attr("text-anchor", "middle")
        .attr("fill", "white")
        .attr("class", "pokemon-font-small")
        .style("font-size", "10px")
        .style("user-select", "none")
        .text("Reset Zoom");

    function updateChart(event) {
        let extent = event.selection;

        if (!extent) {
            if (!idleTimeout) return idleTimeout = setTimeout(idled, 350);

            x.domain(originalXDomain);
            y.domain(originalYDomain);
            currentZoomMultiplier = 1;

            winrate_viz_svg.selectAll(".bg-label").transition().duration(750).style("opacity", 1);
            resetBtn.style("pointer-events", "none").transition().duration(200).style("opacity", 0);

            applyZoomTransition();
            return;
        } else {
            let minX = Math.max(0, x.invert(extent[0][0]));
            let maxX = x.invert(extent[1][0]);

            let minY = Math.max(0, y.invert(extent[1][1]));
            let maxY = y.invert(extent[0][1]);

            x.domain([minX, maxX]);
            y.domain([minY, maxY]);

            const originalXRange = originalXDomain[1] - originalXDomain[0];
            const currentXRange = x.domain()[1] - x.domain()[0];

            const originalYRange = originalYDomain[1] - originalYDomain[0];
            const currentYRange = y.domain()[1] - y.domain()[0];

            const zoomRatio = (originalXRange / currentXRange) * (originalYRange / currentYRange);

            currentZoomMultiplier = Math.min(Math.pow(zoomRatio, 0.3), 5);

            brushLayer.call(brush.move, null);
            winrate_viz_svg.selectAll(".bg-label").transition().duration(500).style("opacity", 0);

            resetBtn.style("pointer-events", "all").transition().duration(200).style("opacity", 1);
        }

        applyZoomTransition();
    }

    function applyZoomTransition() {
        let yDecimals = 0;
        if (currentZoomMultiplier >= 3.5) {
            yDecimals = 2;
        } else if (currentZoomMultiplier >= 2) {
            yDecimals = 1;
        }
        const yFormat = `.${yDecimals}%`;

        const t = d3.transition().duration(750).ease(d3.easeCubicInOut);
        xAxis.transition(t).call(d3.axisBottom(x).ticks(10));
        yAxis.transition(t).call(d3.axisLeft(y).ticks(10, yFormat));

        winrate_viz_svg.selectAll("g.winrate-point")
            .transition(t)
            .attr("transform", d => `translate(${x(d.appearances)}, ${y(d.winrate)})`);

        winrate_viz_svg.selectAll("g.winrate-point circle")
            .transition(t)
            .attr("r", d => getIconRadius(d));

        winrate_viz_svg.selectAll("g.winrate-point image")
            .transition(t)
            .attr("x", d => -getIconRadius(d))
            .attr("y", d => -getIconRadius(d))
            .attr("width", d => getIconRadius(d) * 1.9)
            .attr("height", d => getIconRadius(d) * 1.9);

        winrate_viz_svg.select(".winrate-baseline").transition(t).attr("y1", y(0.5)).attr("y2", y(0.5));
        winrate_viz_svg.select(".avg-usage-line").transition(t).attr("x1", x(avgAppearancesVal)).attr("x2", x(avgAppearancesVal));
        winrate_viz_svg.select(".avg-usage-text").transition(t).attr("x", x(avgAppearancesVal));
        winrate_viz_svg.select(".avg-usage-label").transition(t).attr("transform", `translate(${x(avgAppearancesVal)}, -20)`);
    }

    createWinrateTooltip();
    drawWinrateChart(winrate_viz_data, x, y);
}

function waitForDataAndRender() {
    if (Array.isArray(GLOBAL_POKEMON_DATA) && GLOBAL_POKEMON_DATA.length > 0) {
        renderWinrateViz();
    } else {
        setTimeout(waitForDataAndRender, 50);
    }
}

waitForDataAndRender();

function drawWinrateChart(winrate_viz_data, x, y) {
    let winrate_viz_filtered_pokemon_data = winrate_viz_data
        .filter(d => d.appearances > 0);

    renderWinrateChart(winrate_viz_filtered_pokemon_data, x, y);
}

function renderWinrateChart(winrate_viz_data, x, y) {
    let winrateVizColourScale = d3.scaleSequential(d3.interpolateYlOrRd)
        .domain(d3.extent(winrate_viz_data, d => d.winrate).reverse());

    let pointLayer = winrate_viz_svg.select(".point-layer");

    let pointGroup = pointLayer.selectAll("g.winrate-point")
        .data(winrate_viz_data, d => d.pokemon_id);

    pointGroup.exit().remove();

    let pointEnter = pointGroup.enter()
        .append("g")
        .attr("class", "winrate-point")
        .attr("transform", d => `translate(${x(d.appearances)}, ${y(d.winrate)})`)
        .style("cursor", "pointer");

    pointEnter.append("circle")
        .attr("r", 0)
        .style("fill", d => winrateVizColourScale(d.winrate))
        .style("stroke", "white");

    pointEnter.append("image")
        .attr("xlink:href", d => getLocalPokeSpriteUrl(d.pokemon_id, false))
        .attr("href", d => getLocalPokeSpriteUrl(d.pokemon_id, false))
        .attr("x", 0)
        .attr("y", 0)
        .attr("width", 0)
        .attr("height", 0)
        .style("pointer-events", "none");

    let pointMerge = pointEnter.merge(pointGroup);

    pointMerge.transition()
        .duration(1000)
        .attr("transform", d => `translate(${x(d.appearances)}, ${y(d.winrate)})`);

    pointMerge.select("circle")
        .transition()
        .duration(1000)
        .attr("r", d => getIconRadius(d))
        .style("fill", d => winrateVizColourScale(d.winrate));

    pointMerge.select("image")
        .transition()
        .duration(1000)
        .attr("x", d => -getIconRadius(d))
        .attr("y", d => -getIconRadius(d))
        .attr("width", d => getIconRadius(d) * 1.9)
        .attr("height", d => getIconRadius(d) * 1.9);

    pointMerge
        .on("mouseenter", (event, d) => {
            winrate_viz_tooltip.style("opacity", 1);

            winrate_viz_tooltip.select(".tooltip-inner")
                .html(`
          <strong>${d.pokemon_name}</strong><br/>
          ID: ${d.pokemon_id}<br/>
          Appearances: ${d.appearances}<br/>
          Wins: ${d.wins}<br/>
          Losses: ${d.losses}<br/>
          Ties: ${d.ties}<br/>
          Winrate: ${(d.winrate * 100).toFixed(2)}%
        `);

            const point = event.currentTarget;
            point.__originalNextSibling = point.nextSibling;
            d3.select(point).raise();

            const hoverRadius = getHoverIconRadius(d);

            d3.select(point)
                .select("circle")
                .transition()
                .duration(200)
                .attr("r", hoverRadius)
                .style("stroke", "black")
                .style("stroke-width", d => hoverRadius * 0.08 + "px");

            d3.select(point).select("image")
                .transition()
                .duration(200)
                .attr("x", -hoverRadius)
                .attr("y", -hoverRadius)
                .attr("width", hoverRadius * 1.9)
                .attr("height", hoverRadius * 1.9);
        })
        .on("mousemove", (event) => {
            winrate_viz_tooltip
                .style("left", `${event.pageX + 12}px`)
                .style("top", `${event.pageY + 12}px`);
        })
        .on("mouseleave", (event) => {
            winrate_viz_tooltip.style("opacity", 0);

            const point = event.currentTarget;
            const next = point.__originalNextSibling;

            if (next) {
                point.parentNode.insertBefore(point, next);
            } else {
                point.parentNode.appendChild(point);
            }

            const d = d3.select(point).datum();
            const targetRadius = getIconRadius(d);

            d3.select(point)
                .select("circle")
                .transition()
                .duration(200)
                .attr("r", targetRadius)
                .style("stroke", "white")
                .style("stroke-width", "1px");

            d3.select(point)
                .select("image")
                .transition()
                .duration(200)
                .attr("x", -targetRadius)
                .attr("y", -targetRadius)
                .attr("width", targetRadius * 1.9)
                .attr("height", targetRadius * 1.9);
        })
        .on("click", (event, d) => {
            event.stopPropagation();
            showPokedex(d.pokemon_id, d.pokemon_name);
        });
}

function getIconRadius(d) {
    const baseMultiplier = Math.max(1, currentZoomMultiplier);
    const zoomWeight = Math.max(0, (25 - d.r) / 17);
    const slightBoost = 1 + (zoomWeight * 0.5);
    const effectiveMultiplier = baseMultiplier * slightBoost;

    return Math.min((d.r * 0.5) * effectiveMultiplier, 80);
}

function getHoverIconRadius(d) {
    const baseMultiplier = Math.max(1, currentZoomMultiplier);
    const zoomWeight = Math.max(0, (25 - d.r) / 17);
    const slightBoost = 1 + (zoomWeight * 0.5);
    const effectiveMultiplier = baseMultiplier * slightBoost;

    return Math.min((d.r * 0.65) * effectiveMultiplier, 95);
}