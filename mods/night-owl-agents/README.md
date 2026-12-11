# Night Owl Pixel sidebar

Personal layout: `layouts/night-owl-pixel.json`.
Comparison layout: `layouts/pixel-hq-night-owl.json` (unchanged).

## Ownership

- Agent rows and avatars now live in `night-owl-spaces/agents.js` and
  `night-owl-spaces/avatars.js`. There is one agent renderer, not two lists.
- `scene.js`: native panoramic office artwork with four local-time palettes.
  Monitor/code, server/LED and cooler rendering and positioning are protected
  by regression checks; the frame, city, desk furniture and pot are theme artwork.
- `office.js` / `office-state.js`: office drawing inputs, local daily counters,
  building navigation and the slim navy animated ticker. No music or
  dashboard launcher.
- `activity.js`: existing `agent.threads`, `agent.jobs`, `agent.jobs_started`,
  `agent.jobs_long`, and real child-terminal reporting contract, for all agents.
- `main.js`: office illustration only, above the unified Spaces tree.
- `weather.js`: clock-first navy card above the rack, with weather icon,
  current Cuenca temperature in Fahrenheit, a centered condition row and high/low.
  The separate panorama-frame clock shows a sky emoji and `CUENCA` before local 12-hour time.
  City, time and AM/PM use identical Menlo Bold sizing: 11px normally, 9px when narrow or compact.
  The frame fits its text with 5px side padding and 2px gaps; its 22px normal height
  adds breathing room, retaining 14px height only on short walls.
  Emoji windows follow the computer's local clock: ☀️ 06:00–16:59,
  🌤️ 17:00–17:59, 🌒 18:00–18:59, 🌙 19:00–05:59.
  These are fixed hour windows, not solar events; no solar API is used.
  Date and forecast details stay in accessibility text/tooltips, not visible rows. The six previous
  weather designs remain in the click-to-cycle selector; saved choices persist.
  The clock stays usable when weather is unavailable. Short walls hide the card
  rather than covering the workstation.

The approved panorama keeps its sky, frame and local-time celestial path.
Layered navy wall shading, a shallow reflected-light floor and warm timber
desk finishes add depth without moving the protected workstation components.

## Connected sidebar environment

`night-owl-spaces/scenery.js` owns the static workspace architecture and native
subway illustration. The architecture paints behind the existing navigation;
the station is a non-shrinking sibling below the scroll viewport, above the
unchanged Settings/Add Machine footer. Neither artwork has interaction handlers.
Full-width masonry also continues behind the office, branding and footer.
Herdr isolates imports per mod, so the local `architecture.js` files mirror the
wall helper; tests compare their geometry and colors against the Spaces version.
Only four station accents animate natively. The train remains parked because
the current native loop API has no timed hold/enter/depart sequence.
Workspace scenery and the station are retained native child views, so ordinary
navigation refreshes do not rebuild the artwork.
Collapsed rails and very short workspace panels prioritize navigation and hide
the station. Office foreground artwork, geometry, live options and local-time
transitions are unchanged; only its wall background joins the new environment.

The layout uses `night-owl-pane` pixel headers, default Herdr menus and
`night-owl-toast` Night Owl notifications scoped to PIXEL HQ.
`night-owl-pixel-tabs` preserves default Herdr tab behavior with bordered,
rounded tabs and a blue active-tab fill.
`night-owl-spaces` preserves the existing room thumbnails and rail, with
full agent rows underneath each space instead of miniature avatars on the right.
Non-agent terminal and mod tabs are listed too; agent-backed tabs are not
duplicated. Clicking a tab selects its space and tab.
Each space can fold its rows; its count and needs-input mark remain.
Only the selected agent/tab row has a filled highlight; the active space uses
the rail marker rather than a second filled selection.
Sessions follow the tab bar's order, interleaving agents and non-agent tabs.
Pins stay first within a tab, without moving that tab's sessions elsewhere.
Keyboard agent navigation follows space/tab order and remains available for
agents in folded spaces.
`night-owl-brand` contains the small branding/footer treatment.

## Integrations

Existing reporter installations remain in place. In particular, do not delete
the original Pixel HQ folder merely because the new layout does not render it:
Claude's hooks currently execute its `claude-activity.py`. OpenCode's helper
bridge is separate at `~/.config/opencode/tui-plugins/pixel-hq-helpers`.

No integration installer, background conflict scanner, hiring tool, figure
editor, music player, or Pixel HQ updater runs in this new agent panel.
Quota/context values are displayed on the office ticker only when an agent
integration reports the corresponding terminal labels.

## Verification

```sh
node --experimental-vm-modules --test ../night-owl-spaces/agents.test.mjs office-state.test.mjs
```

Also run Herdr's `check` command against each `night-owl-*` mod and inspect the
layout live. Behavior tests cover grouping/navigation after status changes,
native child terminals, helper labels for multiple agents, daily tracking, and
preservation of the original illustration.
