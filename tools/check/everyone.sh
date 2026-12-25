# everyone.sh [net] [houses] [folk] [fists] [keys] [nobody] [roofs] [wallcam] [wreck] [wall] [roam] [duels] [matches]: every house, and all 65 heroes, in the village, the city and the open world, in
# one browser. With no part named: all but duels and matches. Run it after a change to a stage, to how a hit meets a building, or to where a skill puts a fighter
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"; export CDP_PORT=${CDP_PORT:-9333}; T0=$SECONDS
part() { local got; got="$(run "$2" "$3")"; echo "[$((SECONDS - T0)) s] $1: $got"; }
for what in ${@:-net houses folk fists keys nobody roofs wallcam wreck wall roam}; do case $what in
  houses) for t in village city world; do for v in cut punch level; do part "houses $t $v" houses.js "window.__town = '$t'; window.__verb = '$v'; window.__back = $([ $v = level ] && echo 1 || echo 0)"; done; done ;;
  folk) part 'folk and chests' folk.js 'window.__x = 1' ;;
  fists) for t in village city courtyard; do part "fists $t" fists.js "window.__town = '$t'"; done; for r in 0,33 33,66; do part "fists world $r" fists.js "window.__town = 'world'; window.__who = [$r]"; done ;;
  keys) part 'real keys' keys.js 'window.__x = 1' ;;
  nobody) part 'blows at nobody' nobody.js 'window.__x = 1' ;;
  roofs) for t in village city; do part "roofs $t" roofs.js "window.__town = '$t'"; done ;;
  wallcam) for t in village city courtyard; do part "wallcam $t" wallcam.js "window.__town = '$t'"; done; part "wallcam world" roamcam.js "window.__sec = 40" ;;
  net) part 'an error ends alone' net.js 'window.__x = 1' ;;
  wreck) for t in village city; do for r in 0,22 22,44 44,66; do part "wreck $t $r" wreck.js "window.__towns = ['$t']; window.__who = [$r]"; done; done; for r in 0,11 11,22 22,33 33,44 44,55 55,66; do part "wreck world $r" wreck.js "window.__towns = ['world']; window.__who = [$r]"; done ;;
  wall) for t in village city; do for r in 0,33 33,66; do part "wall $t $r" wall.js "window.__town = '$t'; window.__who = [$r]"; done; done ;;
  roam) for r in 0,8 8,16 16,24 24,32 32,40 40,48 48,56 56,66; do part "roam $r" roam.js "window.__who = [$r]"; done ;;
  duels) for r in 0,8 8,16 16,24 24,32 32,40 40,48 48,56 56,66; do part "duels $r" roam.js "window.__who = [$r]; window.__only = []; window.__duel = 1"; done ;;
  matches) for t in village city; do for r in 0,6 6,12 12,18 18,24 24,30 30,33; do part "matches $t $r" matchall.js "window.__town = '$t'; window.__pairs = [$r]"; done; done ;;
  *) echo "no such part: $what" ;;
esac; done
