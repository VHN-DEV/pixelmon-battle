# Every move that leaves the user (beam, orb, breath) zoomed on it, with a cyan cross on its sprite's head point; frames mk_<key>_<tick>.png
export PORT=9334
: > markcheck.log
while IFS='|' read -r key card move; do
  [ -z "$key" ] && continue
  f1="Lugia"; [ "$card" = "Lugia" ] && f1="Mewtwo"
  for try in 1 2 3; do
    bash setupL.sh "$card" "$f1" "Dialga" > /dev/null 2>&1
    out=$(MARK=1 FOCUS=user W=300 H=200 SCALE=2.4 node legendfire.js "$move" "mk_$key" 8,16,24,32,40,48,56,64,72,80,88,96 2>&1)
    echo "== $key ($card) $move try $try" >> markcheck.log; echo "$out" >> markcheck.log
    echo "$out" | grep -q '"dmg":0,' || break
  done
done <<'LIST'
latios|Latios|Luster Purge
yveltal|Yveltal|Oblivion Wing
mewtwo|Mewtwo|Psystrike
lugia|Lugia|Aeroblast
dialga|Dialga|Roar of Time
hooh|Ho-Oh|Sacred Fire
kyogre|Kyogre|Origin Pulse
arceus|Arceus|Judgment
blueflare|Reshiram|Blue Flare
fusionflare|Reshiram|Fusion Flare
genesect|Genesect|Techno Blast
kyurem|Kyurem|Glaciate
keldeo|Keldeo|Secret Sword
victini|Victini|V-create
LIST
echo ALLDONE >> markcheck.log
