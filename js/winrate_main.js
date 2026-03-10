import { circleDataPromise, MIN_APPEARANCES } from "./circle_main.js";

// set the dimensions and margins of the graph
const MARGIN = 50
const WINRATE_VIZ_WIDTH = 1000;
const WINRATE_VIZ_HEIGHT = 500;

// append the svg object to the body of the page
var svg = d3.select("#winrate-viz-area")
  .append("svg")
    .attr("width", WINRATE_VIZ_WIDTH + MARGIN * 2)
    .attr("height", WINRATE_VIZ_HEIGHT + MARGIN * 2)
  .append("g")
    .attr("transform", `translate(${MARGIN},${MARGIN})`);

// wait for the circle data to be ready before drawing the scatter
circleDataPromise.then((winrate_viz_data) => {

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
    const xAxis = svg.append("g")
        .attr("transform", "translate(0," + WINRATE_VIZ_HEIGHT + ")")
        .call(d3.axisBottom(x).ticks(6))
        .call(g => g.selectAll("text").style("fill", "black"))
        .call(g => g.selectAll("line").style("stroke", "black"));

    const yAxis = svg.append("g")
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
        svg.append("text")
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
    svg.append("line")
        .attr("x1", 0)
        .attr("x2", WINRATE_VIZ_WIDTH)
        .attr("y1", y(0.5)) 
        .attr("y2", y(0.5))
        .attr("stroke", "#999")
        .attr("stroke-width", 2)
        .attr("stroke-dasharray", "5,5");

    //vertical line for average usage
    svg.append("line")
        .attr("x1", x(avgUsage))
        .attr("x2", x(avgUsage))
        .attr("y1", 0)
        .attr("y2", WINRATE_VIZ_HEIGHT)
        .attr("stroke", "#999")
        .attr("stroke-width", 2)
        .attr("stroke-dasharray", "5,5");
    
    drawWinrateChart(winrate_viz_data, x, y);
    
});

function drawWinrateChart(winrate_viz_data, x, y) {
    let winrate_viz_filtered_pokemon_data = winrate_viz_data
          .filter(d => d.appearances >= MIN_APPEARANCES);

    // Render the scatter plot with the filtered data
    renderWinrateChart(winrate_viz_filtered_pokemon_data, x, y);
}

function renderWinrateChart(winrate_viz_data, x, y) {
  let winrateVizColourScale = d3.scaleSequential(d3.interpolateYlOrRd)
        .domain(d3.extent(winrate_viz_data, d => d.win_rate).reverse());

    // tooltip container appended to body so it can float freely
    var tooltip = d3.select("body")
      .append("div")
      .attr("class", "tooltip")
      .style("position", "absolute")
      .style("pointer-events", "none")
      .style("opacity", 0)
      .style("background-color", "white")
      .style("border", "solid")
      .style("border-width", "1px")
      .style("border-radius", "5px")
      .style("padding", "10px");

    // helpers for mouse events
    var mouseover = function(event, d) {
      tooltip.style("opacity", 1);
    };

    var mousemove = function(event, d) {
      tooltip
        .html(
          `${d.pokemon_name}<br/>` +
          `Usage Rate: ${(d.usage_rate * 100).toFixed(2)}%<br/>` +
          `Win Rate: ${(d.win_rate * 100).toFixed(2)}%`
        )
        .style("left", (event.pageX + 10) + "px")
        .style("top", (event.pageY + 10) + "px");
    };

    var mouseleave = function(event, d) {
      tooltip
        .transition()
        .duration(200)
        .style("opacity", 0);
    };

    // draw points
    svg.append('g')
        .selectAll("circle")
        .data(winrate_viz_data)
        .enter()
        .append("circle")
          .attr("cx", d => x(d.usage_rate))
          .attr("cy", d => y(d.win_rate))
          .attr("r", d => d.r)
          .style("fill", d => winrateVizColourScale(d.win_rate))
          .style("stroke", "white")
          .on("mouseover", mouseover )
          .on("mousemove", mousemove )
          .on("mouseleave", mouseleave )
}
