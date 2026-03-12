import { GLOBAL_POKEMON_DATA, MIN_APPEARANCES } from "./circle_main.js";
import {getLocalPokeSpriteUrl} from "./imageLoader.js";

// set the dimensions and margins of the graph
const MARGIN = 50
const WINRATE_VIZ_WIDTH = 1000;
const WINRATE_VIZ_HEIGHT = 500;

// append the svg object to the body of the page
var winrate_vis_svg = d3.select("#winrate-viz-area")
  .append("svg")
    .attr("width", WINRATE_VIZ_WIDTH + MARGIN * 2)
    .attr("height", WINRATE_VIZ_HEIGHT + MARGIN * 2)
  .append("g")
    .attr("transform", `translate(${MARGIN},${MARGIN})`);

// tooltip container (created once and shared across renders)
let winrate_viz_tooltip;

function createWinrateTooltip() {
    if (winrate_viz_tooltip) return;

    winrate_viz_tooltip = d3.select("body")
      .append("div")
      .attr("class", "winrate-tooltip")
      .attr("role", "tooltip")
      .style("position", "absolute")
      .style("pointer-events", "none")
      .style("opacity", 0)
      .style("background-color", "white")
      .style("border", "1px solid rgba(0,0,0,0.5)")
      .style("border-radius", "4px")
      .style("padding", "8px")
      .style("box-shadow", "0 2px 8px rgba(0,0,0,0.2)");

    winrate_viz_tooltip.append("div").attr("class", "winrate-tooltip-inner");
}

function renderWinrateViz() {
    // Use the latest data snapshot
    let winrate_viz_data = GLOBAL_POKEMON_DATA || [];

    // add fields and compute extents
    const totalAppearances = d3.sum(winrate_viz_data, d => d.appearances);
    winrate_viz_data.forEach(d => {
        d.usage_rate = totalAppearances > 0 ? d.appearances / totalAppearances : 0;
        d.win_rate = d.winrate;           // already a fraction between 0 and 1
    });

    // build scales (compute extents from data to avoid hard‑coding)
    const maxUsage = d3.max(winrate_viz_data, d => d.usage_rate);
    // guarantee we have at least a 0–1 domain if data is flat/empty
    const domainX = [0, maxUsage > 0 ? maxUsage : 1];

    const avgUsage = d3.mean(winrate_viz_data, d => d.usage_rate) || 0;
  
    var x = d3.scaleLinear()
        .domain(domainX)
        .nice()
        .range([0, WINRATE_VIZ_WIDTH]);

    var y = d3.scaleLinear()
        .domain([0, 1])  // hard-coded domain for win rate (0 to 1)
        .nice()
        .range([WINRATE_VIZ_HEIGHT, 0]);

    // render axes
    winrate_vis_svg.selectAll("g.winrate-axis").remove();

    const xAxis = winrate_vis_svg.append("g")
        .attr("class", "winrate-axis")
        .attr("transform", "translate(0," + WINRATE_VIZ_HEIGHT + ")")
        .call(d3.axisBottom(x).ticks(6))
        .call(g => g.selectAll("text").style("fill", "black"))
        .call(g => g.selectAll("line").style("stroke", "black"));

    const yAxis = winrate_vis_svg.append("g")
        .attr("class", "winrate-axis")
        .call(d3.axisLeft(y).ticks(6))
        .call(g => g.selectAll("text").style("fill", "black"))
        .call(g => g.selectAll("line").style("stroke", "black"));

    // add axis labels
    xAxis.append("text")
        .attr("x", WINRATE_VIZ_WIDTH / 2)
        .attr("y", 40)
        .attr("fill", "black")
        .attr("text-anchor", "middle")
        .style("font-size", "14px")
        .text("Usage rate");

    yAxis.append("text")
        .attr("transform", "rotate(-90)")
        .attr("x", -WINRATE_VIZ_HEIGHT / 2)
        .attr("y", -40)
        .attr("fill", "black")
        .attr("text-anchor", "middle")
        .style("font-size", "14px")
        .text("Win rate");

   //background labels
    const addQuadrantLabel = (xPos, yPos, text) => {
        winrate_vis_svg.append("text")
            .attr("x", xPos)
            .attr("y", yPos)
            .attr("fill", "#e0e0e0")
            .attr("font-size", "32px")
            .attr("font-weight", "bold")
            .attr("text-anchor", "middle")
            .style("pointer-events", "none") 
            .text(text);
    };

    addQuadrantLabel(WINRATE_VIZ_WIDTH * 0.75, WINRATE_VIZ_HEIGHT * 0.25, "META STAPLES");
    addQuadrantLabel(WINRATE_VIZ_WIDTH * 0.25, WINRATE_VIZ_HEIGHT * 0.25, "HIDDEN GEMS");
    addQuadrantLabel(WINRATE_VIZ_WIDTH * 0.75, WINRATE_VIZ_HEIGHT * 0.75, "OVERRATED");
    addQuadrantLabel(WINRATE_VIZ_WIDTH * 0.25, WINRATE_VIZ_HEIGHT * 0.75, "OUTCLASSED");

    //horizontal line for win rate
    winrate_vis_svg.append("line")
        .attr("x1", 0)
        .attr("x2", WINRATE_VIZ_WIDTH)
        .attr("y1", y(0.5)) 
        .attr("y2", y(0.5))
        .attr("stroke", "#999")
        .attr("stroke-width", 2)
        .attr("stroke-dasharray", "5,5");

    //vertical line for average usage
    winrate_vis_svg.append("line")
        .attr("x1", x(avgUsage))
        .attr("x2", x(avgUsage))
        .attr("y1", 0)
        .attr("y2", WINRATE_VIZ_HEIGHT)
        .attr("stroke", "#999")
        .attr("stroke-width", 2)
        .attr("stroke-dasharray", "5,5");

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
        .domain(d3.extent(winrate_viz_data, d => d.win_rate).reverse());

  // Join pattern: one group per data point so we can render both circle + image
  let pointGroup = winrate_vis_svg.selectAll("g.winrate-point")
    .data(winrate_viz_data, d => d.pokemon_id);

  // exit
  pointGroup.exit().remove();

  // enter
  let pointEnter = pointGroup.enter()
    .append("g")
      .attr("class", "winrate-point")
      .attr("transform", d => `translate(${x(d.usage_rate)}, ${y(d.win_rate)})`);

  pointEnter.append("circle")
    .attr("r", 0)
    .style("fill", d => winrateVizColourScale(d.win_rate))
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
    .attr("transform", d => `translate(${x(d.usage_rate)}, ${y(d.win_rate)})`);

  pointMerge.select("circle")
    .transition()
    .duration(1000)
    .attr("r", d => d.r*0.5)
    .style("fill", d => winrateVizColourScale(d.win_rate));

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

      winrate_viz_tooltip.select(".winrate-tooltip-inner")
        .html(`
          <strong>${d.pokemon_name}</strong><br/>
          ID: ${d.pokemon_id}<br/>
          Appearances: ${d.appearances}<br/>
          Wins: ${d.wins}<br/>
          Losses: ${d.losses}<br/>
          Ties: ${d.ties}<br/>
          Winrate: ${(d.win_rate * 100).toFixed(2)}%
        `);
      const point = event.currentTarget;
       point.__originalNextSibling = point.nextSibling;
       d3.select(point).raise();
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
    });
}

