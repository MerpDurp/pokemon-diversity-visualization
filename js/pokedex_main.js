import {
  getLocalPokeSpriteUrl,
  getLocalType,
  getLocalItemSpriteUrl,
} from "./imageLoader.js";

// mappings from ids to data
let statsIndex = new Map();
let competitiveIndex = new Map();
let usageRankIndex = new Map();

Promise.all([
  d3.csv("processed_data/pokemon_stats.csv"),
  d3.csv("processed_data/pokemon_data.csv"),
  d3.csv("processed_data/combined_tournament_data.csv", (d) => {
    d.wins = +d.wins;
    d.losses = +d.losses;
    d.ties = +d.ties;
    return d;
  }),
]).then(([statsData, pokemonData, tourneyData]) => {
  statsData.forEach((d) => {
    // pokemon id to stats
    statsIndex.set(+d.id, d);
  });

  // mappings by player|tournament
  let tourneyIndex = new Map();
  tourneyData.forEach((d) => {
    tourneyIndex.set(`${d.name}|${d.tournament_name}`, d);
  });

  // maps from pokemon id
  let appearanceCounts = new Map(); // id to number
  let itemCounts = new Map(); // id to map
  let moveCounts = new Map();
  let abilityCounts = new Map();
  let wltCounts = new Map(); // id to object

  pokemonData.forEach((d) => {
    let id = +d.pokemon_id;

    appearanceCounts.set(id, (appearanceCounts.get(id) || 0) + 1);

    let record = tourneyIndex.get(`${d.player_name}|${d.tournament_name}`);
    if (record) {
      if (!wltCounts.has(id))
        wltCounts.set(id, { wins: 0, losses: 0, ties: 0 });
      let wlt = wltCounts.get(id);
      wlt.wins += record.wins;
      wlt.losses += record.losses;
      wlt.ties += record.ties;
    }

    if (!itemCounts.has(id)) itemCounts.set(id, new Map());
    let item = (d.item || "None").trim();
    let iMap = itemCounts.get(id);
    iMap.set(item, (iMap.get(item) || 0) + 1);

    if (!moveCounts.has(id)) moveCounts.set(id, new Map());
    let mMap = moveCounts.get(id);
    (d.moves || "").split("|").forEach((move) => {
      // split move string
      move = move.trim();
      if (move) mMap.set(move, (mMap.get(move) || 0) + 1);
    });

    if (!abilityCounts.has(id)) abilityCounts.set(id, new Map());
    let ability = (d.ability || "").trim();
    if (ability) {
      let aMap = abilityCounts.get(id);
      aMap.set(ability, (aMap.get(ability) || 0) + 1);
    }
  });

  let ranked = [...appearanceCounts.entries()].sort((a, b) => b[1] - a[1]);
  ranked.forEach(([id], i) => usageRankIndex.set(id, i + 1));

  itemCounts.forEach((iMap, id) => {
    let total = [...iMap.values()].reduce((a, b) => a + b, 0);
    let [topItemName, topItemCount] = [...iMap.entries()].sort(
      (a, b) => b[1] - a[1],
    )[0];
    if (!competitiveIndex.has(id)) competitiveIndex.set(id, {});
    let entry = competitiveIndex.get(id);
    entry.topItem = topItemName;
    entry.topItemPct = ((topItemCount / total) * 100).toFixed(0);
  });

  moveCounts.forEach((mMap, id) => {
    let topMoves = [...mMap.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([move]) => move);
    if (!competitiveIndex.has(id)) competitiveIndex.set(id, {});
    competitiveIndex.get(id).topMoves = topMoves;
  });

  abilityCounts.forEach((aMap, id) => {
    let topAbility = [...aMap.entries()].sort((a, b) => b[1] - a[1])[0];
    if (!competitiveIndex.has(id)) competitiveIndex.set(id, {});
    competitiveIndex.get(id).topAbility = topAbility ? topAbility[0] : null;
  });

  wltCounts.forEach((wlt, id) => {
    if (!competitiveIndex.has(id)) competitiveIndex.set(id, {});
    let total = wlt.wins + wlt.losses + wlt.ties;
    competitiveIndex.get(id).wins = wlt.wins;
    competitiveIndex.get(id).losses = wlt.losses;
    competitiveIndex.get(id).ties = wlt.ties;
    competitiveIndex.get(id).winrate = total > 0 ? wlt.wins / total : null;
  });

  registerCircleVizClickHandler();
  // registerWinrateVizClickHandler();
});

function registerWinrateVizClickHandler() {
  d3.select("#winrate-viz-area").on("click.pokedex", function (event) {
    let nodeEl = event.target.closest("g.winrate-point");
    if (!nodeEl) return;

    let datum = d3.select(nodeEl).datum();
    if (!datum) return;

    showPokedex(datum.pokemon_id, datum.pokemon_name);
  });
}

function registerCircleVizClickHandler() {
  d3.select("#circle-chart-area").on("click.pokedex", function (event) {
    let nodeEl = event.target.closest("g.node");
    if (!nodeEl) return;

    let datum = d3.select(nodeEl).datum();
    if (!datum) return;

    showPokedex(datum.data.pokemon_id, datum.data.pokemon_name);
  });
}

const RADAR_STATS = [
  { key: "hp", label: "HP" },
  { key: "attack", label: "Atk" },
  { key: "defense", label: "Def" },
  { key: "special_attack", label: "Sp.Atk" },
  { key: "special_defense", label: "Sp.Def" },
  { key: "speed", label: "Spd" },
];
const RADAR_MAX = 200; // max stats are 255? scales nicer with 200

function drawRadarChart(stats) {
  const container = document.getElementById("radarChartContainer");
  d3.select(container).selectAll("*").remove();

  const width = container.clientWidth || 300;
  const height = 200;
  const cx = width / 2;
  const cy = height / 2;
  const radius = Math.min(width, height) * 0.28;
  const levels = 5;
  const n = RADAR_STATS.length;
  const slice = (Math.PI * 2) / n;

  const svg = d3
    .select(container)
    .append("svg")
    .attr("width", width)
    .attr("height", height);

  const g = svg.append("g").attr("transform", `translate(${cx},${cy})`);

  // background
  for (let lvl = 1; lvl <= levels; lvl++) {
    const r = radius * (lvl / levels);
    const pts = RADAR_STATS.map((_, i) => {
      const a = slice * i - Math.PI / 2;
      return `${r * Math.cos(a)},${r * Math.sin(a)}`;
    }).join(" ");
    g.append("polygon")
      .attr("points", pts)
      .attr("fill", lvl % 2 === 0 ? "#f0f0f0" : "#fafafa")
      .attr("stroke", "#ccc")
      .attr("stroke-width", 0.5);
  }

  // spokes
  RADAR_STATS.forEach((_, i) => {
    const a = slice * i - Math.PI / 2;
    g.append("line")
      .attr("x1", 0)
      .attr("y1", 0)
      .attr("x2", radius * Math.cos(a))
      .attr("y2", radius * Math.sin(a))
      .attr("stroke", "#ccc")
      .attr("stroke-width", 0.5);
  });

  // actual stats
  const statPts = RADAR_STATS.map(({ key }, i) => {
    const a = slice * i - Math.PI / 2;
    const r = radius * (Math.min(+stats[key] || 0, RADAR_MAX) / RADAR_MAX);
    return `${r * Math.cos(a)},${r * Math.sin(a)}`;
  }).join(" ");

  g.append("polygon")
    .attr("points", statPts)
    .attr("fill", "rgba(99,132,255,0.35)")
    .attr("stroke", "rgb(99,132,255)")
    .attr("stroke-width", 2);

  // dots for each stat
  RADAR_STATS.forEach(({ key }, i) => {
    const a = slice * i - Math.PI / 2;
    const r = radius * (Math.min(+stats[key] || 0, RADAR_MAX) / RADAR_MAX);
    g.append("circle")
      .attr("cx", r * Math.cos(a))
      .attr("cy", r * Math.sin(a))
      .attr("r", 3)
      .attr("fill", "rgb(99,132,255)");
  });

  // value for each label
  const labelRadius = radius + 20;
  RADAR_STATS.forEach(({ key, label }, i) => {
    const a = slice * i - Math.PI / 2;
    const x = labelRadius * Math.cos(a);
    const y = labelRadius * Math.sin(a);
    // select anchor based on angle
    const anchor =
      Math.cos(a) > 0.3 ? "start" : Math.cos(a) < -0.3 ? "end" : "middle";

    g.append("text")
      .attr("x", x)
      .attr("y", y - 5)
      .attr("text-anchor", anchor)
      .attr("dominant-baseline", "middle")
      .attr("class", "pokemon-font-small")
      .style("font-size", "10px")
      .text(label);

    g.append("text")
      .attr("x", x)
      .attr("y", y + 12)
      .attr("text-anchor", anchor)
      .attr("dominant-baseline", "middle")
      .style("font-size", "11px")
      .style("fill", "#555")
      .text(stats[key] || 0);
  });
}

export function showPokedex(pokemonId, fallbackName = "") {
  let stats = statsIndex.get(pokemonId);
  let competitive = competitiveIndex.get(pokemonId) || {};
  let rank = usageRankIndex.get(pokemonId);

  let displayName = stats
    ? stats.name.charAt(0).toUpperCase() + stats.name.slice(1)
    : fallbackName;
  d3.select("#pokemonName").text(displayName);
  d3.select("#pokemonId").text(
    // 4 digit id
    stats ? `#${String(pokemonId).padStart(4, "0")}` : "#???",
  );

  d3.select("#pokemonCategory").text(
    stats?.category ? `The ${stats.category}` : "The ??? Pokémon",
  );
  d3.select("#pokemonSize").text(
    `${stats?.height || "???"}m / ${stats?.weight || "???"}kg`,
  );
  d3.select("#pokemonRank").text(
    rank ? `Usage Rank: #${rank}` : "Usage Rank: --",
  );
  d3.select("#pokemonDescription").text(
    stats?.description || "No description available.",
  );

  d3.select("#pokemonImage") // show animated sprite 
    .attr("src", getLocalPokeSpriteUrl(pokemonId, false))
    .attr("alt", displayName);

  let typesRaw = stats ? stats.types : "";
  let types = typesRaw
    .replace(/['"[\]]/g, "")
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);

  let typesContainer = d3.select("#pokemonTypes");
  typesContainer.selectAll("*").remove();
  types.forEach((type) => {
    typesContainer
      .append("img")
      .attr("src", getLocalType(type))
      .attr("alt", type)
      .style("height", "20px");
  });

  let topItemEl = d3.select("#topItem");
  topItemEl.selectAll("*").remove();
  topItemEl.text("");

  if (competitive.topItem) {
    topItemEl
      .append("img")
      .attr("src", getLocalItemSpriteUrl(competitive.topItem))
      .attr("alt", competitive.topItem)
      .on('error', function() {
        this.onerror = null;
        this.src = './img/missing_img.png';
      })
      .style("width", "24px")
      .style("height", "24px")
      .style("object-fit", "contain")
      .style("margin-right", "8px")
      .style("vertical-align", "middle");
    topItemEl
      .append("span")
      .style("vertical-align", "middle")
      .text(competitive.topItem);
  } else {
    topItemEl.text("No data");
  }


  d3.select("#topAbility").text(competitive.topAbility || "No data");

  let movesContainer = d3.select("#topMoves");
  movesContainer.selectAll("*").remove();
  let moves = competitive.topMoves || [];
  if (moves.length === 0) {
    movesContainer
      .append("div")
      .attr("class", "col-12")
      .append("span")
      .attr(
        "class",
        "badge rounded-pill text-bg-light border px-2 py-2 shadow-sm w-100 text-center",
      )
      .text("No data");
  } else {
    // add link for each move to pokemondb page
    moves.forEach((move) => {
      const moveSlug = move
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, "")
        .trim()
        .replace(/\s+/g, "-");

      movesContainer
        .append("div")
        .attr("class", "col-6")
        .append("a")
        .attr("href", `https://pokemondb.net/move/${moveSlug}`)
        .attr("target", "_blank")
        .attr("rel", "noopener noreferrer")
        .attr(
          "class",
          "badge rounded-pill text-bg-light border px-2 py-2 shadow-sm w-100 text-center text-decoration-none text-dark d-block",
        )
        .text(move);
    });
  }

  // tournet data
  const wins = competitive.wins ?? 0;
  const losses = competitive.losses ?? 0;
  const ties = competitive.ties ?? 0;
  const total = wins + losses + ties;

  if (total > 0) {
    const winrate = competitive.winrate;
    d3.select("#pokemonWinrate").text(
      `${(winrate * 100).toFixed(1)}% win rate`,
    );
    d3.select("#winsBar").style("width", `${(wins / total) * 100}%`);
    d3.select("#tiesBar").style("width", `${(ties / total) * 100}%`);
    d3.select("#lossesBar").style("width", `${(losses / total) * 100}%`);
    d3.select("#winsTotal").text(`W: ${wins}`);
    d3.select("#tiesTotal").text(`T: ${ties}`);
    d3.select("#lossesTotal").text(`L: ${losses}`);
  } else {
    d3.select("#pokemonWinrate").text("No record");
    d3.select("#winsBar").style("width", "0%");
    d3.select("#tiesBar").style("width", "0%");
    d3.select("#lossesBar").style("width", "0%");
    d3.select("#winsTotal").text("");
    d3.select("#tiesTotal").text("");
    d3.select("#lossesTotal").text("No data");
  }
  
  if (stats) {
    drawRadarChart(stats);
  } else {
    const container = document.getElementById("radarChartContainer");
    d3.select(container).selectAll("*").remove();
    d3.select(container)
      .append("p")
      .attr("class", "text-muted fst-italic small mb-0")
      .text("No stat data available.");
  }

  // --- Open the offcanvas ---
  let offcanvasEl = document.getElementById("pokedexOffcanvas");
  offcanvasEl.querySelector(".offcanvas-body").scrollTop = 0;
  bootstrap.Offcanvas.getOrCreateInstance(offcanvasEl).show();
}
