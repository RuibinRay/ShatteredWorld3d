# heads.sh <name> <ids,comma or all> [settings]: a grid of heads in one picture, shots/<name>.jpg (all 65 in about 15 s, with the page load)
# settings: "cols: 8, th: 270, expr: 'angry', views: [[0.3, 1.25, 0, -0.045, 20], [-0.8, 1.25, 0, -0.045, 20]]"; a view is: the angle from the way the head faces, how far, how much higher the
# camera stands, how much lower it looks, the lens. expr: calm angry shout hurt blink smile. A row of the roster art beside it shows what is still wrong
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"; export CDP_PORT=${CDP_PORT:-9333}; run heads.js "window.__heads = { name: '$1', ids: '${2:-all}', ${3} }"
