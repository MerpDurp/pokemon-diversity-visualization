import { GLOBAL_POKEMON_DATA, MIN_APPEARANCES } from "./circle_main.js";
import {getLocalPokeSpriteUrl} from "./imageLoader.js";

// set the dimensions and margins of the graph
const MARGIN = 60
const WINRATE_VIZ_WIDTH = 1000;
const WINRATE_VIZ_HEIGHT = 500;
const WINRATE_VIZ_LEGEND_WIDTH = 200;
const WINRATE_VIZ_LEGEND_HEIGHT = 15;
const WINRATE_VIZ_LEGEND_MARGIN = 60;

// append the svg object to the body of the page
var winrate_viz_svg = d3.select("#winrate-viz-area")
  .append("svg")
    .attr("width", WINRATE_VIZ_WIDTH + MARGIN * 2 + WINRATE_VIZ_LEGEND_MARGIN * 2)
    .attr("height", WINRATE_VIZ_HEIGHT + MARGIN * 2)
  .append("g")
    .attr("transform", `translate(${MARGIN},${MARGIN})`);

// tooltip container (created once and shared across renders)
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
    // Use the latest data snapshot
    let winrate_viz_data = GLOBAL_POKEMON_DATA || [];

    // build scales (compute extents from data to avoid hard‑coding)
    const maxAppearances = d3.max(winrate_viz_data, d => d.appearances);

    const avgAppearances = d3.mean(winrate_viz_data, d => d.appearances) || 0;
  
    var x = d3.scaleLinear()
        .domain([MIN_APPEARANCES, maxAppearances])  // domain based on data
        .nice()
        .range([0, WINRATE_VIZ_WIDTH]);

    var y = d3.scaleLinear()
        .domain([0, 1])  // hard-coded domain for win rate (0 to 1)
        .nice()
        .range([WINRATE_VIZ_HEIGHT, 0]);

    // render axes
    winrate_viz_svg.selectAll("g.winrate-axis").remove();

    const xAxis = winrate_viz_svg.append("g")
        .attr("class", "winrate-axis")
        .attr("transform", "translate(0," + WINRATE_VIZ_HEIGHT + ")")
        .call(d3.axisBottom(x).ticks(10))
        .call(g => g.selectAll("text").style("fill", "black").style("font-size", "12px"))
        .call(g => g.selectAll("line").style("stroke", "black"));

    const yAxis = winrate_viz_svg.append("g")
        .attr("class", "winrate-axis")
        .call(d3.axisLeft(y).ticks(10, ".0%"))
        .call(g => g.selectAll("text").style("fill", "black").style("font-size", "12px"))
        .call(g => g.selectAll("line").style("stroke", "black"));

    // add axis labels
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

   //background labels
   // META STAPLES
   winrate_viz_svg.append("text")
        .attr("x", d3.mean([x(avgAppearances), WINRATE_VIZ_WIDTH]))
        .attr("y", WINRATE_VIZ_HEIGHT * 0.25)
        .attr("fill", "#e0e0e0")
        .attr("font-size", "32px")
        .attr("font-weight", "bold")
        .attr("text-anchor", "middle")
        .style("pointer-events", "none") 
        .text("META STAPLES");

    // OVERRATED
    winrate_viz_svg.append("text")
        .attr("x", d3.mean([x(avgAppearances), WINRATE_VIZ_WIDTH]))
        .attr("y", WINRATE_VIZ_HEIGHT * 0.75)
        .attr("fill", "#e0e0e0")
        .attr("font-size", "32px")
        .attr("font-weight", "bold")
        .attr("text-anchor", "middle")
        .style("pointer-events", "none") 
        .text("OVERRATED");

    var xPosLeftLabels = d3.mean([0, x(avgAppearances)]) + 7; // 7px padding from the vertical line

    // HIDDEN GEMS
    winrate_viz_svg.append("text")
        .attr("transform", "translate(" + xPosLeftLabels + "," + (WINRATE_VIZ_HEIGHT * 0.25) + ") rotate(-90)")
        .attr("fill", "#e0e0e0")
        .attr("font-size", "18px")
        .attr("font-weight", "bold")
        .attr("text-anchor", "middle")
        .style("pointer-events", "none") 
        .text("HIDDEN GEMS");

    // OUTCLASSED
     winrate_viz_svg.append("text")
        .attr("transform", "translate(" + xPosLeftLabels + "," + (WINRATE_VIZ_HEIGHT * 0.75) + ") rotate(-90)")
        .attr("fill", "#e0e0e0")
        .attr("font-size", "18px")
        .attr("font-weight", "bold")
        .attr("text-anchor", "middle")
        .style("pointer-events", "none") 
        .text("OUTCLASSED");

    //horizontal line for win rate
    winrate_viz_svg.append("line")
        .attr("x1", 0)
        .attr("x2", WINRATE_VIZ_WIDTH)
        .attr("y1", y(0.5)) 
        .attr("y2", y(0.5))
        .attr("stroke", "#999")
        .attr("stroke-width", 2)
        .attr("stroke-dasharray", "5,5");

    //vertical line for average usage
    let avgX = x(avgAppearances);

    winrate_viz_svg.append("line")
        .attr("x1", avgX)
        .attr("x2", avgX)
        .attr("y1", 0)
        .attr("y2", WINRATE_VIZ_HEIGHT + 10)
        .attr("stroke", "#999")
        .attr("stroke-width", 3)
        .attr("stroke-dasharray", "5,5");
    
    winrate_viz_svg.append("text")
        .attr("x", avgX)
        .attr("y", WINRATE_VIZ_HEIGHT + 20)
        .attr("fill", "black")
        .attr("text-anchor", "middle")
        .style("font-size", "14px")
        .style("font-weight", "bold")
        .text(`${avgAppearances.toFixed(0)}`);

    const avgLabel = winrate_viz_svg.append("g")
        .attr("transform", `translate(${avgX}, -20)`);

    const avgLabelText = avgLabel.append("text")
        .attr("fill", "black")
        .attr("text-anchor", "middle")
        .style("font-size", "9px")
        .text("Avg. Appearances")
        .attr("class", "pokemon-font");

    const bbox = avgLabelText.node().getBBox();

    avgLabel.insert("rect", "text")
        .attr("x", bbox.x - 5)
        .attr("y", bbox.y - 5)
        .attr("width", bbox.width + 2 * 5)
        .attr("height", bbox.height + 2 * 5)
        .attr("rx", 5)
        .attr("ry", 5)
        .style("fill", "#dedede")
        .style("stroke-width", 3)
        .style("stroke", "#999");

    avgLabel.append("path")
        .attr("d", "M -10 1 L 0 15 L 10 1 Z")
        .style("fill", "#999")
        .attr("transform", "translate(0, 5)");


    // Section for the legend of the winrate viz
    let winrate_viz_legend_group = winrate_viz_svg.append("g")
        .attr("class", "legend")
        .attr("transform", `translate(${WINRATE_VIZ_WIDTH + WINRATE_VIZ_LEGEND_MARGIN}, ${0})`);

    let winrate_viz_defs = winrate_viz_svg.append("defs");

    let winrate_viz_gradient = winrate_viz_defs.append("linearGradient")
        .attr("id", "winrate-gradient")
        .attr("x1", "0%")
        .attr("y1", "100%")
        .attr("x2", "0%")
        .attr("y2", "0%");

    winrate_viz_gradient.selectAll("stop")
        .data(d3.range(0, 1.01, 0.01))
        .enter()
        .append("stop")
        .attr("offset", d => `${d * 100}%`)
        .attr("stop-color", d => d3.interpolateYlOrRd(1 - d)); // 1-d if reverse in winrateVizColourScale, otherwise d

    winrate_viz_legend_group.append("rect")
        .attr("width", WINRATE_VIZ_LEGEND_HEIGHT) // These are swapped so it is a vertical legend
        .attr("height", WINRATE_VIZ_LEGEND_WIDTH)
        .style("fill", "url(#winrate-gradient)");

    winrate_viz_legend_group.append("text")
        .attr("x", 0)
        .attr("y", WINRATE_VIZ_LEGEND_WIDTH + 10)
        .attr("text-anchor", "middle")
        .attr("dominant-baseline", "middle")
        .style("font-size", "10px")
        .text("Low winrate")
        .attr("class", "pokemon-font");

    winrate_viz_legend_group.append("text")
        .attr("x", 0)
        .attr("y", -10)
        .attr("text-anchor", "middle")
        .attr("dominant-baseline", "middle")
        .style("font-size", "10px")
        .text("High winrate")
        .attr("class", "pokemon-font-small");
    

    // Size scale
    let winrate_viz_size_legend = winrate_viz_svg.append("g")
    .attr("class", "size-legend")
    .attr("transform", `translate(${WINRATE_VIZ_WIDTH + WINRATE_VIZ_LEGEND_MARGIN - 10}, ${WINRATE_VIZ_HEIGHT / 2 + WINRATE_VIZ_LEGEND_MARGIN})`);

    const small_r = 8;
    const large_r = 25;

    // small circle
    winrate_viz_size_legend.append("circle")
        .attr("cx", 20)
        .attr("cy", 130)
        .attr("r", small_r)
        .attr("fill", "#fee391")
        .attr("stroke", "#fee391");

    // arrow
    winrate_viz_size_legend.append("line")
        .attr("x1", 20)
        .attr("y1", 115)
        .attr("x2", 20)
        .attr("y2", 65)
        .attr("stroke", "black")
        .attr("stroke-width", 2)
        .attr("marker-end", "url(#legend-arrow)");

    // big circle
    winrate_viz_size_legend.append("circle")
        .attr("cx", 20)
        .attr("cy", 35)
        .attr("r", large_r)
        .attr("fill", "#fee391")
        .attr("stroke", "#fee391");

    winrate_viz_size_legend.append("text")
        .attr("x", 0)
        .attr("y", 160)
        .text("Used")
        .attr("class", "pokemon-font-small")
        .style("font-size", "10px");
    winrate_viz_size_legend.append("text")
        .attr("x", 0)
        .attr("y", 175)
        .text("less")
        .attr("class", "pokemon-font-small")
        .style("font-size", "10px");

    winrate_viz_size_legend.append("text")
        .attr("x", 0)
        .attr("y", -10)
        .text("Used")
        .attr("class", "pokemon-font-small")
        .style("font-size", "10px");
    winrate_viz_size_legend.append("text")
        .attr("x", 0)
        .attr("y", 5)
        .text("more")
        .attr("class", "pokemon-font-small")
        .style("font-size", "10px");


    createWinrateTooltip();
    drawWinrateChart(winrate_viz_data, x, y);
}

// Keep re-rendering once the underlying data arrives (circle_main.js loads data asynchronously)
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
          .filter(d => d.appearances >= MIN_APPEARANCES);

    // Render the scatter plot with the filtered data
    renderWinrateChart(winrate_viz_filtered_pokemon_data, x, y);
}

function renderWinrateChart(winrate_viz_data, x, y) {
  let winrateVizColourScale = d3.scaleSequential(d3.interpolateYlOrRd)
        .domain(d3.extent(winrate_viz_data, d => d.winrate).reverse());

  // Join pattern: one group per data point so we can render both circle + image
  let pointGroup = winrate_viz_svg.selectAll("g.winrate-point")
    .data(winrate_viz_data, d => d.pokemon_id);

  // exit
  pointGroup.exit().remove();

  // enter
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

  // update + enter
  let pointMerge = pointEnter.merge(pointGroup);

  pointMerge.transition()
    .duration(1000)
    .attr("transform", d => `translate(${x(d.appearances)}, ${y(d.winrate)})`);

  pointMerge.select("circle")
    .transition()
    .duration(1000)
    .attr("r", d => d.r*0.5)
    .style("fill", d => winrateVizColourScale(d.winrate));

  pointMerge.select("image")
    .transition()
    .duration(1000)
    .attr("x", d => -d.r*0.5)
    .attr("y", d => -d.r*0.5)
    .attr("width", d => d.r * 0.95)
    .attr("height", d => d.r * 0.95);

  // Tooltips
  pointMerge
    .on("mouseenter", (event, d) => {
      winrate_viz_tooltip
        .style("opacity", 1);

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
       d3.select(point)
       .select("circle")
       .transition()
       .duration(200)
       .attr("r", d => d.r*0.65)
       .style("stroke", "black")
       .style("stroke-width", d => d.r * 0.08 + "px");

       d3.select(point).select("image")
        .transition()
        .duration(200)
        .attr("x", d=>-d.r * 0.65)
        .attr("y", d=>-d.r * 0.65)
        .attr("width", d=>d.r * 1.25)
        .attr("height", d=>d.r * 1.25);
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
        d3.select(point)
        .select("circle")
        .transition()
        .duration(200)
        .attr("r", d => d.r * 0.5)
        .style("stroke", "white")
        .style("stroke-width", "1px");

        d3.select(point)
        .select("image")
        .transition()
        .duration(200)
        .attr("x", d => -d.r * 0.5)
        .attr("y", d => -d.r * 0.5)
        .attr("width", d => d.r * 0.95)
        .attr("height", d => d.r * 0.95);
    });
}

