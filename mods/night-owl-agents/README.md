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

The approved panorama keeps its sky, frame and local-time celestial path.
Layered navy wall shading, a shallow reflected-light floor and warm timber
desk finishes add depth without moving the protected workstation components.

The layout uses `night-owl-pane` pixel headers, with default Herdr menus and notifications.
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
