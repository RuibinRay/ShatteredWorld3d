# towns.sh: blows, wreck tests, bot matches and the open world, four browsers at once (about 3 minutes; BROWSERS=1 runs the parts one after another in one, in about the same time)
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"; T0=$SECONDS
say() { local got; got="$(run "$2" "$3")"; echo "[$((SECONDS - T0)) s] $1: $got"; }
one() { say blows blows.js; say world world.js; }; two() { say wreck wreck.js "window.__towns = ['village', 'city']"; }
three() { say wreck wreck.js "window.__towns = ['world']; window.__half = 0"; }; four() { say matches matches.js; say wreck wreck.js "window.__towns = ['world']; window.__half = 1"; }
if [ "$WIDE" -ge 4 ]; then ( export CDP_PORT=9333; one ) & ( export CDP_PORT=9334; two ) & ( export CDP_PORT=9335; three ) & ( export CDP_PORT=9336; four ) & wait
elif [ "$WIDE" = 1 ]; then export CDP_PORT=9333; one; two; three; four
else ( export CDP_PORT=9333; one; two ) & ( export CDP_PORT=9334; four; three ) & wait; fi
