# towns.sh: blows, wreck tests, bot matches and the open world, four browsers at once (about 3 minutes)
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"; T0=$SECONDS
say() { local got; got="$(run "$2" "$3")"; echo "[$((SECONDS - T0)) s] $1: $got"; }
( export CDP_PORT=9333; say blows blows.js; say world world.js ) &
( export CDP_PORT=9334; say wreck wreck.js "window.__towns = ['village', 'city']" ) &
( export CDP_PORT=9335; say wreck wreck.js "window.__towns = ['world']; window.__half = 0" ) &
( export CDP_PORT=9336; say matches matches.js; say wreck wreck.js "window.__towns = ['world']; window.__half = 1" ) & wait
