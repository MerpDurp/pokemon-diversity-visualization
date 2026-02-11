# Collecting Pokemon Images

## Background
To create more interesting/convincing visualizations, we want to include images/sprites of the objects in the dataset. These could be low resolution sprites of the pokemon and items, or higher resolution images that come from different sources. 

The [`pokeapi sprites`](https://github.com/PokeAPI/sprites/tree/master) repository contains sprites and images of pokemon, as well as items and other miscellaneous images. Instead of cloning the whole repo for the project, we can extract just the relevant images that appear in our dataset and store these in the repo. 


### Missing Images
There are a number of pokemon that have a different ID in the pokeapi repo that in our dataset. For these pokemon, the correct files are present in the repo, just not in the default location. These files are manually copied over to the correct location, and renamed to match the pokemon ID in our dataset. 

```
No pokemon found for: 128002: CSC316-Final-Project/assets/sprites/sprites/pokemon/versions/generation-ix/scarlet-violet/128-paldea-blaze-breed.png
No pokemon found for: 128003:  CSC316-Final-Project/assets/sprites/sprites/pokemon/versions/generation-ix/scarlet-violet/128-paldea-aqua-breed.png
No pokemon found for: 1013001: CSC316-Final-Project/assets/sprites/sprites/pokemon/versions/generation-ix/scarlet-violet/1013.png
No pokemon found for: 479001: CSC316-Final-Project/assets/sprites/sprites/pokemon/versions/generation-iv/platinum/479-heat.png
No pokemon found for: 479002: CSC316-Final-Project/assets/sprites/sprites/pokemon/versions/generation-iv/platinum/479-wash.png
No pokemon found for: 479003: CSC316-Final-Project/assets/sprites/sprites/pokemon/versions/generation-iv/platinum/479-frost.png
No pokemon found for: 479004: CSC316-Final-Project/assets/sprites/sprites/pokemon/versions/generation-iv/platinum/479-fan.png
No pokemon found for: 479005: CSC316-Final-Project/assets/sprites/sprites/pokemon/versions/generation-iv/platinum/479-mow.png
```

Animated gifs from pokemon showdown are also available in the repo, and are copied over to the `pokemon/gifs` directory within assets.


There are also multiple items that are missing from the pokeapi repo. In this case, the items appear to be completely missing, and do not have an alternate location in the repo. These all appear to be items that have recently been introduced, and multiple websites do not have data about them yet. 

For these items, the relevant information (sprite and description) can be manually downloaded from [bulbapedia](https://bulbapedia.bulbagarden.net/wiki/Genius_Mochi) another time, if required for the visualizations. 

```
No items found for: ability-shield
No items found for: adamant-crystal
No items found for: blunder-policy
No items found for: booster-energy
No items found for: clear-amulet
No items found for: cornerstone-mask
No items found for: covert-cloak
No items found for: eject-pack
No items found for: fairy-feather
No items found for: genius-mochi
No items found for: griseous-core
No items found for: health-mochi
No items found for: hearthflame-mask
No items found for: heavy-duty-boots
No items found for: leek
No items found for: loaded-dice
No items found for: lustrous-globe
No items found for: mirror-herb
No items found for: punching-glove
No items found for: room-service
No items found for: rusted-shield
No items found for: rusted-sword
No items found for: teal-mask
No items found for: throat-spray
No items found for: utility-umbrella
No items found for: wellspring-mask
```

To reproduce the image collection process, run the `get_assets.sh` script in the assets directory. 

```bash
bash get_assets.sh
```

This will clone the pokeapi sprites repo, extract the relevant images, then remove the cloned repo.

The pokemmon egg image was also copied to use as a placeholder if no image is available.


## Accessing Images in JS
Images of pokemon or items can be added in JS with an `<image>` element, with the `href` attribute using the functions defined in `imageLoader.js`:

```js
import {
    getLocalPokeSpriteUrl,
    getLocalItemSpriteUrl,
    getLocalType,
    setupImageFallback,
    setupImageLoadEffects,
} from "./imageLoader.js";

...
const pokeSprites = svg.selectAll("image.pokemon-sprite")
    .data(uniquePokemon)
    .join("image")
    .attr("class", "pokemon-sprite")
    // set x, y, width, height
    // second argument controls whether to use animated sprite or not
    .attr("href", (d) => getLocalPokeSpriteUrl(d.pokemon_id, true));

setupImageFallback(pokeSprites);
setupImageLoadEffects(pokeSprites);

// must normalize name for items and types, otherwise same pattern
const itemSprites = svg.selectAll("image.item-sprite")
    .data(uniquePokemon)
    .join("image")
    .attr("class", "item-sprite")
    .attr("href", (d) => getLocalItemSpriteUrl(d.item));


const typeSprites = svg.selectAll("image.type-sprite")
    ...
    .attr("href", (d) => getLocalType(d.teratype));
```

Image load effects adds a fade in effect, and the fallback will replace any missing image with a pokemon egg placeholder. If those functions are not run on the selected tags, no fallback/animations will be applied. 