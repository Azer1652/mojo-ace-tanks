# Controls, screens, speed, models and sounds

## Controls

These come from people who played, and complained.

- **One finger, anywhere.** To steer or to look around, a finger works anywhere on the screen. Only a finger that starts on a thing itself pulls that thing, such as the ball in Mini golf.
- **Except where you can only go four ways.** In Bauble Bombers a thumb that you drag had to guess the way, and went wrong at corners. So the owner asked for four arrows (`js/bomb/pad.js`): the place of the thumb counts, not how far it moved. Only on a shared phone, where there is no room for them, everybody still drags.
- **Turning and zooming stay apart.** One finger turns the view, and a pinch only zooms. (Only in the tanks, the first game, do two fingers do both.)
- **One sign for one thing.** Two arrows that mean different things confuse everybody. One line that shows the real way is enough.
- **Nothing special unless asked.** A curling stone goes straight on until you choose a bend. Help for beginners is a choice in the lobby (`assist`), and so is the handicap (`boost`).
- **No rubbing over what you want to see.** Use a button at the side. Hands, names and messages do not cover the action either, and what stands in front goes aside or becomes see-through.
- **Half a pull is half the strength.** Players expect a line that is about straight.
- A tap can also be slow. Count from when the finger came down, not from when the phone got round to it.
- Everything works with a keyboard too: arrow keys or W A S D, and space.

## Screens

- Look at pictures of every change on 360×740, 740×360 and 320×568, on a television of 1100×620, and with eight people. On a shared phone also with two and four people.
- Leave room for the notch: the variables `--st`, `--sr`, `--sb` and so on in `css/style.css`.
- Classes start with two letters of the game (`.ic-`, `.dr-`, `.sn-`), because all style sheets are loaded together.
- `#hud` lets fingers through, and only its buttons catch them. An invisible layer over a button is a fault that a mouse click in a test does not find: use `touch()` from `tests/kit.cjs`.
- Every screen that is longer than the phone must scroll with one finger.
- The game behind the menu is a match between elves (`this.demo`). It has to be silent, ignore keys and fingers, show no messages and save nothing.
- `index.html` has a small script for browsers that are too old for the rest. Keep that part in old JavaScript.

## Speed

- There is one graphics context for all games: a phone allows only a few. Extend `Scene3D` in `js/scene.js`. A view is made once and kept, so when it builds the next world it has to `dispose()` of the previous one.
- `adapt()` gives up sharpness, then shadows, then reflections when a phone is too slow. A game that has to be extra quick sets `this.pace`.
- Changing the resolution wipes the picture: draw again at once (`redo()`), or the screen is black for a moment.
- Prepare everything before the countdown ends: build it, and let the graphics chip compile it with `this.r.compile(scene, camera)`, including what cannot be seen yet. Otherwise the first bang stutters.
- Put things that are there many times into one `InstancedMesh`, or into one shape. Do not make new objects in every picture.
- Models have a simple version for shadows and for far away (`far=` in `art/*.py`).

## Models

The toys are made in Blender by scripts, and end up as numbers in `js/toys/<kind>.js`. To change one: edit `art/<kind>.py`, run `python3 art/<kind>.py` (needs `pip install bpy`), and look at it with `npm start` on `http://localhost:8080/art/gallery.html?f=<kind>`. With `&t=name,name` it shows only those, and with `&a=30&z=2` it turns them and comes closer.

- Names start with the letters of the game (`bb-bauble`), because all toys share one box.
- `y` is up and a toy faces `-z`. The colour names are in `PALETTE` in `art/shape.py`. `paint`, `paint2` and `paint3` take the colour of the player.
- No bare balls and blocks: the owner asked for things that look modelled.

## Sounds

`art/sound/effects.py` has the sounds, and `python3 art/sound/build.py <kind>` writes `sounds/<kind>.mp3` and `js/soundlist.js` (what it needs is at the top of that file).

- Every sound also has a simple stand-in in `js/<kind>/sounds.js`, for as long as the file is not there. The game must work without the files.
- Names are unique over all files. `tests/sound.test.mjs` watches that, and how big the files may be.
- A phone only makes sound after the first tap. Ask `ready()` first.
- Carols are written as notes in `js/music.js`, and `SETS` says which game plays which.

## Words

Short, friendly English without difficult words. Computer players are elves. The host's rules are the referee's. Do not use the name of an existing game or brand for one of ours: "Bauble Bombers", not the name that everybody knows.
