# Shattered Worlds 3D

A 3D anime arena fighter that runs in your browser. Pick one of 65 heroes, fight a bot, and take the town apart while you do it.

![Nami's shark bites Kael in the temple courtyard](pictures/readme_fight.jpg)

- **65 heroes.** Each has their own look, four-blow combo, skills and ultimate.
- **Four stages.** A temple courtyard, a village, a city, and an open world with eight themed regions.
- **Buildings break.** Cut a house in two, punch through its wall or flatten it. It builds itself up again after 30 seconds.
- **Three modes.** Versus (easy, normal or hard bot), Training, and Watch (bot against bot).

It is a game for one player: there is no online or two-player mode.

| | |
|---|---|
| ![The hero select screen](pictures/readme_select.jpg) | ![Sen cuts a village house in two](pictures/readme_cut.jpg) |
| Pick a hero, a mode and a stage | Sen cuts a house in two |
| ![Sora's ultimate, a sky full of kites, in the city](pictures/readme_ultimate.jpg) | ![Kael runs through the Crystal Fields in the open world](pictures/readme_world.jpg) |
| Sora's ultimate in the city | The Crystal Fields, a region of the open world |

## Start it

You need [Python 3](https://www.python.org/downloads/), a browser such as Chrome or Edge, and an internet connection: the 3D and physics libraries load from the web.

1. Click the green **Code** button on this page, then **Download ZIP**, and unzip the file.
2. **Windows:** double-click `play.bat`. The game opens in your browser.
   **Mac or Linux:** run `python3 tools/serve.py` in the folder, then open <http://localhost:4197/sw3d/index.html>.
3. Keep the text window open while you play. Close it to stop.

If the browser says it cannot connect, reload the page: it was faster than the game's server. If the picture is slow, press `Esc` and set **Picture** to **Fast**.

## Keys

On the first screen, choose your hero with the arrow keys and `Enter`, or with the mouse, then your opponent the same way. The open world needs only your hero. `1` to `4` pick the stage.

| Key | What it does |
|---|---|
| `W` `A` `S` `D` | Move; `W` is toward your opponent |
| `J` | Attack; `J` `J` `J` `J` is the combo |
| `Space` | Jump, and once more in the air |
| `L` | Dash; hold it, or press `W` twice, to sprint |
| `Shift` | Guard; just before the hit it is a perfect guard |
| `U` `I` `O` | Skills |
| `S` + `U`, `S` + `I` | Two more skills |
| `S` + `O` | Power mode |
| `P` | Ultimate, once its bar is full |
| Hold `E` | Fill the ultimate's bar |
| `Esc`, `M`, `Tab` | Pause, sound, all keys |

More moves:

| Key | What it does |
|---|---|
| `W` then `J` | Launcher; then `Space` and `J` `J` `J` in the air |
| `S` + `J` | Sweep; in the air, a dive kick |
| `J` + `U`, `J` + `I` | Element fist and palm |
| `W` + `U` | Rising strike |
| `U`, `I` in the air | Rain and falling strike |

In the open world:

| Key | What it does |
|---|---|
| `E`, `C`, `Q` | Talk to a hero, challenge them, leave |
| `F` | Aim at a sparring shade |
| Left and right arrow, or drag the mouse | Turn the camera |
| `Space` at a wall | Climb onto the roof |

Gamepad: X attack, A jump, B dash (hold to sprint), Y / RB / RT skills, LB guard, LT fill the bar, View ultimate.

## For developers

Plain JavaScript modules with [three.js](https://threejs.org) r170 and [Rapier](https://rapier.rs) physics, and no build step. After a change run `tools/check/load.sh`; the other checks are in [tools/check/README.md](tools/check/README.md).
