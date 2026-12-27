# Checks for Shattered Worlds 3D

Run them from Git Bash after an edit. They drive headless Chromes through `../page.mjs`, never the browser Ray plays in.

Start once, and leave running (each in its own window or as a background job):

```
py -3 bon3d/sw3d/tools/serve.py                                                   # the game, port 4197
py -3 bon3d/practice/wizard/tools/shot_receiver.py bon3d/sw3d/shots 4196          # takes the pictures
"/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --remote-debugging-port=9333 --user-data-dir=<a scratch folder> --window-size=1280,720 --no-first-run about:blank
```

Four Chromes, ports 9333 to 9336, each with its own scratch folder. Use Chrome with an empty profile, never Edge.

| Check | Time | What it says |
|---|---|---|
| `load.sh` | 10 s | Every file parses, no comment in the middle of a new line has swallowed the code after it (`swallow.py`), the page really starts, six figures and a clone can be built. **After every edit.** `node --check` alone passes a page that cannot start (two imports that need each other) |
| `smoke.sh` | 1 min | Every skill of all 65 heroes cast once: errors, skills that do nothing, and every damage number against `damage.json`. `smoke.sh save` writes a new `damage.json`: only after a change that was meant to change damage |
| `late.sh` | 2 min | Shaders the graphics card still builds in the middle of a fight after `warm.js` has run. Should be none |
| `blackout.sh` (`body` or `skills` for one half) | 2.5 min a half | Black frames. One pixel that is no number (a point of a mesh without a direction, the root of a negative number) is spread over the whole picture by the glow. The guard in the glow is off while this runs: every hero stands, runs, dashes, jumps, strikes, is struck and lies down from four sides, then casts every skill; a picture that is over a fifth pure black is taken again at the same frozen moment with the guard on, and it counts only if at least a twentieth of the picture is darker without the guard (a black effect close to the lens is no fault); it names the mesh. After any change to clothes, hair or shaders |
| `rebuild.sh village` (or `city`, `world`) | 1.5 min | Leftovers go, houses come back whole after 30 s, wait while someone stands in them, break again while they rise |
| `towns.sh` | 3 min | Wreck test in the three towns, blows and where they land, five bot matches, a talk and a duel in the open world |
| `everyone.sh` (`net`, `houses`, `folk`, `fists`, `keys`, `nobody`, `roofs`, `wallcam`, `wreck`, `wall`, `roam`, `duels`, `matches`: name the parts you want; without a name all but the last two) | 0.3, 2, 0.5, 4, 0.7, 0.7, 0.5, 1.5, 8, 5, 8, 11, 16 min, one browser (three times as long while other programs use the PC) | **Every house and all 65 heroes on every stage.** `net`: an effect or a town that raises an error ends alone and the game goes on. `houses`: every house and prop struck once by a cut, a punch and an area blow; none may raise an error or stay whole, and all must be back afterwards. `folk`: walks up to all 64 neighbours of the open world, talks to each and walks off, then opens every relic chest, one with a plain blow, the next with a skill. `fists`: every hero's plain blows (J J J J, launcher, sweep, dive, in the air) at walls, crates, trees, pillars and shrines: does the thing give way after as many blows as it should, does the fist or blade touch it, does everything heal, is the hero ever left inside a house? `keys`: the page's own clock and real key events: J four times, fast and calmly, before a wall on every stage; is it down? `nobody`: J into the air while roaming; the hero stays where they are. `roofs`: a hero comes down over every column of every house of the towns in a duel, falling and by a dive kick; nobody may end up inside, and every roof a dive meets gives way. `wallcam`: walls and trees struck with the opponent behind the hero, and (`roamcam.js`) in the open world by somebody who ran towards the camera; is what they strike in the picture, does the camera go back, does W keep its meaning? `wreck`: every skill against a house in the village, the city and the open world, and which ones leave it whole. `wall`: every skill at someone with their back to a wall; nobody may end up inside it. `roam`: each hero runs, jumps, casts and talks in the open world, and must not stand in a house afterwards. `duels`: a duel there as each hero, each against the next of the list, so that somebody fights at every home on the map. `matches`: whole Hard bot matches in which everybody fights in both towns. After a change to a stage, to how a hit meets a building, or to a skill that moves the hero |
| `who.sh <hero> <f\|b\|h> <x,y>...` | 15 s | **Which part draws this place?** For a slit, a sliver or a scrap of the wrong colour: `who.sh nami h 0.588,0.81`. Hides one part of the hero at a time and reads the pixel again. The colour alone misleads: two red-brown slivers were a string of beads on one hero and a shaded armpit on the other |
| `heads.sh <name> <ids or all> "<settings>"` | 15 s | A grid of heads in one picture, `shots/<name>.jpg`, from any angle and with any expression: `heads.sh a kael,nyra,oda "expr: 'shout', cols: 3"`, `heads.sh b all`. For faces, hair, helmets and hoods; with the roster art beside it, the quickest way to see what is still wrong |
| `sheet.sh <name> <what>...` | 10 to 30 s | Pictures of any skill at any moment on one sheet, `shots/<name>.jpg`: `sheet.sh a cols=6 cw=330 nami.i@.4,.62 kiri.ult@1.4,2.4 kind:blink@.27` |

One browser port, one job: a second script on a busy port closes the page under the first.
**Short of memory? `BROWSERS=2 bash late.sh`** (or any other check) uses ports 9333 and 9334 only and takes about as long, `BROWSERS=1` only 9333: a page needs 1.5 GB, and
with four of them and little free memory the pictures came out black and each part took twice its time. Look at the free memory first.
Start the Chromes anew every few hours: after some thousand page loads each held 2 to 4 GB, the PC ran out of memory and every
check took three times as long. **Ending the shell that started a Chrome does not end the Chrome.** Its main process lives on and keeps the
port, and a new one then listens on `[::1]` alone, where `page.mjs` does not look. Find it by its command line (`Win32_Process`, the port
number in it), end that process and no other, see that `127.0.0.1:9333` is free, then start with a new profile folder.
`GP=4198 sheet.sh ...` takes the same pictures from another copy of the game served on that port, for a before and after.
