git clone https://github.com/PokeAPI/sprites.git

# get pokemon images, for all sprites 
mkdir -p pokemon
echo copying pokemon
for name in `cat ../processed_data/pokemon_ids.txt`
do
matches=$(find sprites/sprites/pokemon -type f -name "${name}.png")
if [ -z "$matches" ]; then
    echo "No pokemon found for: $name" >&2
fi
for p in $matches
do
cp "$p" pokemon/
done
done

# manually adding missing sprites due to generation naming mismatch
# No pokemon found for: 128002: CSC316-Final-Project/assets/sprites/sprites/pokemon/versions/generation-ix/scarlet-violet/128-paldea-blaze-breed.png
# No pokemon found for: 128003:  CSC316-Final-Project/assets/sprites/sprites/pokemon/versions/generation-ix/scarlet-violet/128-paldea-aqua-breed.png
# No pokemon found for: 1013001: CSC316-Final-Project/assets/sprites/sprites/pokemon/versions/generation-ix/scarlet-violet/1013.png
# No pokemon found for: 479001: CSC316-Final-Project/assets/sprites/sprites/pokemon/versions/generation-iv/platinum/479-heat.png
# No pokemon found for: 479002: CSC316-Final-Project/assets/sprites/sprites/pokemon/versions/generation-iv/platinum/479-wash.png
# No pokemon found for: 479003: CSC316-Final-Project/assets/sprites/sprites/pokemon/versions/generation-iv/platinum/479-frost.png
# No pokemon found for: 479004: CSC316-Final-Project/assets/sprites/sprites/pokemon/versions/generation-iv/platinum/479-fan.png
# No pokemon found for: 479005: CSC316-Final-Project/assets/sprites/sprites/pokemon/versions/generation-iv/platinum/479-mow.png

cp sprites/sprites/pokemon/versions/generation-ix/scarlet-violet/128-paldea-blaze-breed.png pokemon/128002.png
cp sprites/sprites/pokemon/versions/generation-ix/scarlet-violet/128-paldea-aqua-breed.png pokemon/128003.png
cp sprites/sprites/pokemon/versions/generation-ix/scarlet-violet/1013.png pokemon/1013001.png
cp sprites/sprites/pokemon/versions/generation-iv/platinum/479-heat.png pokemon/479001.png
cp sprites/sprites/pokemon/versions/generation-iv/platinum/479-wash.png pokemon/479002.png
cp sprites/sprites/pokemon/versions/generation-iv/platinum/479-frost.png pokemon/479003.png
cp sprites/sprites/pokemon/versions/generation-iv/platinum/479-fan.png pokemon/479004.png
cp sprites/sprites/pokemon/versions/generation-iv/platinum/479-mow.png pokemon/479005.png

# items
mkdir -p items
echo copying items
for name in `cat ../processed_data/item_names.txt`
do

matches=$(find sprites/sprites/items -type f -name "*${name}*")
if [ -z "$matches" ]; then
    echo "No items found for: $name" >&2
fi
for f in $matches
do
cp "$f" items/
done
done

# type images
mkdir -p types
echo copying types
cp sprites/sprites/types/generation-ix/scarlet-violet/1.png types/normal.png
cp sprites/sprites/types/generation-ix/scarlet-violet/2.png types/fighting.png
cp sprites/sprites/types/generation-ix/scarlet-violet/3.png types/flying.png
cp sprites/sprites/types/generation-ix/scarlet-violet/4.png types/poison.png
cp sprites/sprites/types/generation-ix/scarlet-violet/5.png types/ground.png
cp sprites/sprites/types/generation-ix/scarlet-violet/6.png types/rock.png
cp sprites/sprites/types/generation-ix/scarlet-violet/7.png types/bug.png
cp sprites/sprites/types/generation-ix/scarlet-violet/8.png types/ghost.png
cp sprites/sprites/types/generation-ix/scarlet-violet/9.png types/steel.png
cp sprites/sprites/types/generation-ix/scarlet-violet/10.png types/fire.png
cp sprites/sprites/types/generation-ix/scarlet-violet/11.png types/water.png
cp sprites/sprites/types/generation-ix/scarlet-violet/12.png types/grass.png
cp sprites/sprites/types/generation-ix/scarlet-violet/13.png types/electric.png
cp sprites/sprites/types/generation-ix/scarlet-violet/14.png types/psychic.png
cp sprites/sprites/types/generation-ix/scarlet-violet/15.png types/ice.png
cp sprites/sprites/types/generation-ix/scarlet-violet/16.png types/dragon.png
cp sprites/sprites/types/generation-ix/scarlet-violet/17.png types/dark.png
cp sprites/sprites/types/generation-ix/scarlet-violet/18.png types/fairy.png
cp sprites/sprites/types/generation-ix/scarlet-violet/19.png types/stellar.png


rm -rf sprites