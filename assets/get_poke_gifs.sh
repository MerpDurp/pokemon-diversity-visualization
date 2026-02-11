mkdir -p pokemon/gifs
echo copying pokemon gifs

for name in `cat ../processed_data/pokemon_ids.txt`
do
matches=$(find sprites/sprites/pokemon/other/showdown -type f -maxdepth 1 -name "${name}.gif")
if [ -z "$matches" ]; then
    echo "No pokemon found for: $name" >&2
    echo Converting from png
    # needs imagemagick installed 
    magick pokemon/${name}.png -alpha on -background none -layers Optimize pokemon/gifs/${name}.gif

fi
for p in $matches
do
cp "$p" pokemon/gifs/
done
done