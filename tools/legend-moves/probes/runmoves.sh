# usage: HOLDER=pbCommonMoves bash runmoves.sh <<'LIST'  key|Card|move|ticks[|env]  (one per line; HOLDER defaults to pbLegendMoves); frames go to shots/<key>_<tick>.png, log to runmoves.log
export PORT=9334
: > runmoves.log
while IFS='|' read -r key card move ticks extra; do
  [ -z "$key" ] && continue
  f1="Lugia"; [ "$card" = "Lugia" ] && f1="Mewtwo"
  for try in 1 2 3; do
    timeout 120 bash setupL.sh "$card" "$f1" "Dialga" > /dev/null 2>&1
    out=$(env $extra W=${W:-520} H=${H:-300} SCALE=${SCALE:-1.6} timeout 120 node legendfire.js "${HOLDER:-pbLegendMoves}:$move" "shots/$key" "$ticks" 2>&1)
    echo "== $key ($card) $move try $try" >> runmoves.log; echo "$out" >> runmoves.log
    echo "$out" | grep -q '"dmg":0,' || break
  done
done
echo ALLDONE >> runmoves.log
