const POKE_IMAGE_CONFIG = {
  localPath: "./assets/pokemon/",
  localExtension: ".png",
  animatedPath: "./assets/pokemon/gifs/",
  animatedExtension: ".gif",
};

const ITEM_IMAGE_CONFIG = {
  localPath: "./assets/items/",
  localExtension: ".png",
};

const FALLBACK_URL = "./assets/pokemon/egg.png";

// all 538 ids in the dataset are in the assets folder
function getLocalPokeSpriteUrl(pokemonId, animated = true) {
  if (animated) {
    return `${POKE_IMAGE_CONFIG.animatedPath}${pokemonId}${POKE_IMAGE_CONFIG.animatedExtension}`;
  } else {
    return `${POKE_IMAGE_CONFIG.localPath}${pokemonId}${POKE_IMAGE_CONFIG.localExtension}`;
  }
}

// some items are missing, will need fallback url
function getLocalItemSpriteUrl(itemId) {
  return `${ITEM_IMAGE_CONFIG.localPath}${normalizeNameToAsset(itemId)}${ITEM_IMAGE_CONFIG.localExtension}`;
}

function normalizeNameToAsset(itemName) {
  return (itemName || "")
    .trim()
    .toLowerCase()
    .replace(/['.]/g, "")
    .replace(/\s+/g, "-");
}

// use fallback image for everything, currently a pokemon egg
function setupImageFallback(image) {
  image.on("error", function (event, d) {
    const self = d3.select(this);

    if (!this.getAttribute("used-fallback")) {
      this.setAttribute("used-fallback", "true");
      self.attr("href", FALLBACK_URL);
    } else {
      self.style("opacity", 0);
      console.warn(`Image failed to load for `, d);
    }
  });
}

// loading effects for smooth transitions
function setupImageLoadEffects(image, duration = 350) {
  image.style("opacity", 0).on("load", function () {
    d3.select(this).transition().duration(duration).style("opacity", 1);
  });
}



function getLocalType(typeName) {
  return `./assets/types/${normalizeNameToAsset(typeName)}.png`;
}

export {
  getLocalPokeSpriteUrl,
  getLocalItemSpriteUrl,
  setupImageFallback,
  setupImageLoadEffects,
  getLocalType,
  normalizeNameToAsset
};
