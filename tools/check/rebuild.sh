# rebuild.sh village|city|world [port]: do the leftovers go, and does the house come back whole after 30 s?
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"; export CDP_PORT=${2:-9333}; run rebuild.js "window.__life = '${1:-village}'"
