# Zoo City 2000 for Windows

This is a playable Windows x64 prototype. Extract the entire ZIP to a folder, then open **Zoo City 2000.exe**. Keep the runtime, desktop, js and icons folders beside the executable. Windows needs .NET Framework 4.8. Node and the graphics library come in the package. The game runs offline.

## Playing

The game starts paused in Willow Bend. Select **New** to name another city, choose Free play or Campaign and choose a 64 × 64 or 128 × 128 map. In Campaign, **Reports** shows the current chapter and the conditions for moving on. Completing the Great Work leaves the city playable.

* Press Space to play or pause. Click the speed to switch between 1×, 3× and 10×. The step button advances one month while paused.
* Drag with Inspect or right-drag with any tool to pan. Click the overview to jump. Scroll to zoom, press F to fit the city, and use [ and ] to rotate.
* Choose one of the six toolbox sections to build. Drag to lay roads or zone land. Hold Shift for a straight road. Use 1, 2 and 3 for light zoning, 5 for roads, B for bulldozing and I or Escape to inspect. Ctrl+Z refunds eligible changes made this month.
* Click a tile to pin its details. Inspect a rail yard for rolling stock or a Great Work under construction to change its budget. Choose Inspect again to clear the pin.
* Use Ctrl+O to open an exported Zoo City JSON file. **Save as** or Ctrl+S writes a portable JSON copy. Pick a new name to keep an earlier save. There is no automatic saving in this prototype. Save before leaving.

The browser version's local slots stay in the browser. Export a JSON copy there to try an existing city. Use a separate file when trying the prototype.

## What this build covers

The desktop app runs the existing monthly simulation, building rules, campaign and city artwork. The new interface includes construction, map layers, an inspector, tax rates, city decisions and a compact chapter report. The full newspaper archive, illustrated Charter and optional assignment walkthroughs, individual biographies, police actions, governance controls and the complete set of reports and preferences still need desktop interfaces. The generational learning proposal is a separate future change.

The first view of a busy district can take a few seconds to paint. On large maps the fastest setting can fall behind its target. The game bounds the backlog so a delay cannot cascade into an unbounded queue of months. This prototype is unsigned.

## Building from the repository

Use 64-bit Node 24, npm and PowerShell on Windows with .NET Framework 4.8. Run these commands from the checkout root.

```powershell
npm.cmd ci --prefix desktop --ignore-scripts --no-fund --no-audit
node --test --test-isolation=none desktop/desktop.test.mjs
./desktop/build.ps1
```

The script compiles a native WPF window, produces palette images from the existing SVG artwork and copies the runtime and distribution notices to `out/Windows x64`. It fetches the matching Node license from the Node repository on the first build. Use a clean output folder for distribution. The web version keeps its original build and dependencies.

The executable accepts `--smoke OUTPUT.png [CITY.json] [--profile]` for an offscreen test. It paints the WPF window, advances months while panning, checks camera and tool commands, logs timing and exits. A profile run covers 30 simulated months unless a city decision requires a pause. The test writes the screenshot and a sibling log. The city file is read only.

## Runtime design

* WPF owns the controls and displays a bitmap. Its UI thread never waits on a monthly calculation or a file write during play.
* The bundled Node process uses Skia to draw the existing procedural artwork. A small canvas factory supplies drawing surfaces to the shared renderer. There is no browser engine, web server, network listener or HTML interface.
* A worker thread owns the game rules, random generators, undo history and disk saves. The renderer receives snapshots after completed changes. A single outstanding frame request bounds the pipe between the game and WPF. The process closes its worker when the window closes.
* This desktop branch uses the same save codec as its source branch. Desktop packages should follow future save-format changes before they are offered as a replacement for the web game.
