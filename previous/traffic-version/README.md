# Pine Valley

Double-click **Pine Valley.html** to play offline in Chrome or Edge with WebGL enabled. The file contains the whole game. Refreshing resets the timed shift. The Free build layout is saved separately.

## Build your own railway

Select **Free build** on the bottom toolbar. Your current shift waits while you build. Use the back arrow to return. Start with the empty meadow or open **Layouts → Try an example**.

1. **Track** lets you drag between dots for an independent stretch of rail. You can also tap successive dots to keep extending a line. Tap the last dot again or press Esc to finish. Connect back to the starting point to make a loop.
2. **Switch** starts a branch from existing track. Where one track splits in two, an arrow shows the chosen exit. Tap it to choose the other one. Trains joining from a branch carry on forwards. Two lines that cross straight over each other need no switch. If more tracks meet at one dot, the arrow can offer more exits. Diagonal tracks that cross between dots do not connect, but trains share the crossing.
3. **Bridge** adds height. **Overpass** climbs over another line and comes back down, so drag it across at least seven dots with the line in the middle. **Raised track** stays on pillars, and an overpass that ends on it makes the ramp. **Tunnel** lays track through a hill. Track over the river becomes a bridge by itself. **Layouts → Try bridges and tunnels** shows them together. **Grand junction** and **Mountain pass** in the same menu are bigger railways with six trains each. Tap their yellow arrows during a run to send trains another way.
4. **Signal** places a red light. Tap the light to change it. Red holds trains in both directions. Green stays on until you change it.
5. **Station** adds a two-second stop. **Train** opens a row of 15 engines and trams. Pick one and tap a rail to place it. The **Carriages** tab then opens with 26 coaches and wagons, plus every engine facing backwards for the rear. Matching stock comes first. For a two-headed bullet train, place the bullet train, tap **Bullet train at the rear** and then add its coaches, which slot in between. A train can pull up to eight vehicles. Use the minus button to remove the last one. Tap the train again to change its direction. Tap another train to select it. An engine placed right beside a train couples to it, so leave two dots free for a separate train. **Join** connects the chosen train to the one next to it. To swap an engine, pick a different one and tap the train. Trains back out of dead ends.
6. **Run** starts the simulation. You can still change lights and switches. Trains wait for each other at junctions, and if two meet head-on, one backs away. To let them crash instead, choose **Allow crashes** in the game menu. Press Space to pause or resume. Stop or select a construction tool to return the trains to their starting positions.
7. **Ride along** by tapping a moving train or pressing C. **Follow** trails the train at track level and **Cab** looks out from the front. Drag to look around, scroll to move closer, and choose **Next train** or tap another train to change trains. Signal posts beside the track and the yellow plates at switches can be tapped. Press H or choose **Horn** to sound the horn. Press Esc for the map.

Use **Erase** to remove trains, lights, stations, tunnels and then rails at a point. Ctrl+Z undoes an edit and Ctrl+Y redoes it. Drag with the right mouse button or use **Pan** to move the map. The field has 21 by 15 connection points.

The browser saves one layout automatically when local storage is available. Use **Layouts → Export layout** to keep a JSON copy before moving the game, changing browsers, or making more networks. **Import layout** restores a copy. The layout saves train starting positions and signal settings, without an in-progress simulation.

## Sound

Steam engines chuff, diesels rumble and trams hum. Electric trains, such as the bullet train, have only rushing air and wheels on the rails. Each type has its own horn. You hear the train you are riding, or a moving one more quietly from the map. The speaker button mutes everything. The music note button beside it, or M, turns only the music on or off, and your choice is remembered. Browsers start sound after your first click. All sound is generated in `src/sound.js`, with no recordings.

## Your first shift

Deliver ten trains before you lose three hearts. The clock starts when you clear your first signal.

1. Release the red-circle train using the upper signal. The first yellow arrow already points toward Maple.
2. Once the last car has crossed the bridge, click the first arrow to point straight ahead. Leave the second arrow pointing straight for Lakeside.
3. Release the blue-square train using the lower signal. For a yellow triangle, take the straight route at the first switch and turn toward Sunhill at the second.

A signal admits one train and then resets. Each engine commits to its route when its nose reaches a switch. A collision, a wrong station or a long wait costs a heart. Watch for the final ten seconds beside a red light.

**Build tracks** pauses play. Add or remove a bypass from the upper line to Maple or from the lower line to Sunhill. Each bypass comes with a switch. You can run trains side by side when their routes stay separate. Select **Dispatch** to return to play.

**Schedule** shows destinations and upcoming services. Your layout carries over into each new day. Sixteen different trains run through the valley, and each day starts with a different pair. Later shifts have faster trains, shorter waits and more deliveries.

| Control | Action |
| --- | --- |
| 1 / 2 | Upper / lower signal |
| A / S | First / second main switch |
| Q / W | Maple / Sunhill bypass switch |
| Space | Pause or resume |
| M | Music on or off |
| H | Horn in Free build |
| B | Toggle building |
| Esc | Game menu or back |
| Drag / scroll | Pan / zoom |

## Development

Use a recent Node.js release and run `npm ci` to install dependencies. Run `npm run dev` for the local development server. The entry point is `index.html`. Run `npm run build` to regenerate the standalone **Pine Valley.html** after changes.

Run `npm test` for the simulation tests. With Chrome installed, run `node tests/browser.mjs` and `node tests/editor.mjs` after building to exercise the standalone file offline.

The source models and palettes in `assets/` were extracted from the supplied Kenney CC0 Train Kit, Car Kit, City Kit Industrial and City Kit Suburban archives. Run `python scripts/extract.py` from the project root to repeat extraction. Each pack includes its license. The game also uses Three.js and the Fredoka and Nunito typefaces.
