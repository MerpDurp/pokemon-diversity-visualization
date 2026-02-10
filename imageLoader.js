const POKE_IMAGE_CONFIG = {
    localPath: './assets/pokemon/',
    localExtension: '.png',
};

const FALLBACK_POKEMON_URL = './assets/pokemon/egg.png';

// all 538 ids in the dataset are in the assets folder
function getLocalSpriteUrl(pokemonId) {
    return `${POKE_IMAGE_CONFIG.localPath}${pokemonId}${POKE_IMAGE_CONFIG.localExtension}`;
}

export { getLocalSpriteUrl, FALLBACK_POKEMON_URL };