# Pine Valley

Double-click **Pine Valley.html** to play offline in Chrome or Edge with WebGL enabled. The file contains the whole game. The day you have reached is saved in the browser, so refreshing starts that day again from its first train. To go back, choose **Start again from day 1** in the game menu. The Free build layout is saved separately.

The game opens on a title screen, where the station runs itself. **Play** starts your first day, or **Continue** returns to the day you have reached. **Free build** and **How to play** are there too. To come back to it, choose **Title screen** in the game menu. Your shift waits while you are away.

## Install it on a phone

Open the game's web address and tap **Install** on the title screen. It then opens from its own icon, fills the screen and works without a connection. On an iPhone or iPad the button shows the steps to follow, because Safari only installs from its own menu. The button is hidden where the game is already installed or the browser cannot install it.

After you upload a new version, installed copies download it in the background the next time they open online, and show it the time after that.

On a phone held upright, the game suggests turning it sideways when you start. Choose **Keep playing upright** and it will not ask again. Computers and tablets never see this.

## Build your own railway

Select **Free build** on the title screen or above the desk. Your current shift waits while you build. Use the back arrow to return. Start with the empty meadow or open **Layouts → Try an example**.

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

Steam engines chuff, diesels rumble and trams hum. Electric trains, such as the bullet train, have only rushing air and wheels on the rails. Each type has its own horn. You hear the train you are riding, or a moving one more quietly from the map. The speaker button mutes everything. The music note button beside it, or M, turns only the music on or off, and your choice is remembered. Browsers start sound after your first click. All sound is generated in `src/sound.js`, with no recordings. Platform announcements are read by an English voice installed on your computer, if there is one.

## Your first shift

You are the stationmaster of Pine Valley, a station with four platforms and a signal on each side. Work from left to right across the desk.

1. **Announce.** Pick a platform for a train on the timetable. Its passengers leave the booking hall and walk there, so tell them early. You can change your mind until the train is signalled in, and the passengers will walk over.
2. **Signal in.** Tap the west or east signal once the platform is free. The signal returns to red behind the train.
3. **Send off.** When everyone is aboard and the departure time has come, tap **Send** to blow the whistle.

Platform 1 is beside the building. Platforms 2, 3 and 4 are across the footbridge, so their passengers need longer. The diagram shows where trains are and which route is set. Signals stay red when a platform is full or another train is crossing the points, so trains cannot collide. Two trains can move at once when their routes do not cross. Lakeside and Sunhill trains arrive from the west, and Maple and Harbour trains from the east.

The clock starts with your first announcement. A train that overstays by too much costs a heart, and three late trains close the station. Each day brings more trains, closer together. The seventh day onwards has 20 trains.

Expect surprises through the day:

- **Expresses** have a lightning mark and do not stop. They need a free platform and clear points at both ends, and leave without the whistle.
- **Closed platforms** happen when ducks wander onto the line or the track needs repairs. Trains due there lose their platform, so announce a new one. Passengers walk over when you do.
- **Late trains** move down the timetable and can bunch up with the ones behind.

Signals and ready trains can also be tapped in the scene.

Use the view buttons above the desk. Choose a number from **1** to **4** to stand on that platform, or **Above** to go back. Drag to look around and scroll to look closer. The desk works the same from every view. The signs on each platform show its next train, and the station clocks keep the same time as the desk.

## Evening and weather

Mornings and evenings take turns. Evening shifts open at 17:30 and grow dark as you work, with the lamps, windows and headlamps lit. Every third and fourth day brings showers, and the passengers put up umbrellas. This changes only the look and sound. Choose **Light and weather** in the game menu to keep one sky all the time.

| Control | Action |
| --- | --- |
| 1 to 4 | Platform for the next unannounced train |
| A / D | West / east signal |
| Z / X / C / V | Send the train from platform 1 / 2 / 3 / 4 |
| L | Next view: platforms 1 to 4, then above |
| Space | Pause or resume |
| M | Music on or off |
| H | Horn in Free build |
| Esc | Game menu, or back to the view from above |
| Drag / scroll | Pan / zoom |

## Development

Use a recent Node.js release and run `npm ci` to install dependencies. Run `npm run dev` for the local development server. The entry point is `index.html`. Run `npm run build` to regenerate the standalone **Pine Valley.html** after changes. The build also writes the same game to `dist/index.html`. To put it online, upload the `dist` folder to a static host such as Cloudflare Pages.

The tab icon is `src/favicon.svg`. The other icons and the picture shown when the link is shared are in `public/`. After changing the icon or the look of the station, run `npm run build`, `node scripts/share.mjs` and `npm run build` again. Share previews need full addresses, so if the game moves to another one, change the links at the top of `index.html`.

The station is simulated in `src/station.js` and drawn by `src/valley.js` and `src/world.js`. The earlier three-station dispatcher game is kept in `previous/traffic-version`.

Run `npm test` for the simulation tests. With Chrome installed, run `node tests/browser.mjs`, `node tests/install.mjs`, `node tests/turn.mjs` and `node tests/editor.mjs` after building to exercise the standalone file offline.

The source models and palettes in `assets/` were extracted from the supplied Kenney CC0 Train Kit, Car Kit, City Kit Industrial and City Kit Suburban archives. Run `python scripts/extract.py` from the project root to repeat extraction. Each pack includes its license. The game also uses Three.js and the Fredoka and Nunito typefaces.
