# ZHUNIO HQ

A compact Herdr layout with an animated engineering office above a unified
space/session tree. Agents are pixel pets; ordinary terminals use outlined
shell badges. The terminal workspace uses Night Owl colors.

## What you see

All text sizes below are a fixed snapshot taken at a 12px terminal font.
Zhunio HQ labels, badge heights and their Powerline edges do not follow
`settings().font_size`: changing the terminal font size resizes terminal text
only. App zoom remains independent and is applied by Herdr only once.
Pixel-art rectangles and the clipped glyphs used to draw loader stencils are
also fixed; they are artwork, not readable labels.
Sidebar typography (Spaces, brand/footer and office labels) and tab-bar text
use an 11/12 multiplier on each baseline, matching the original 11px look.
Pane headers use their baselines unchanged.

A 365px left sidebar: a 46px Zhunio HQ brand header, a resizable 190px office
block, the remaining space filled by the Spaces tree, and a 62px footer.
The office retains the upstream pixel drawing, native animations, clock,
plant, rack, windows, buildings and ticker.

Each machine is a metro line. Each space is a room thumbnail (about
25 by 19px), a directory name, a muted count and a folding chevron.
Space headings size to content with 2px vertical padding and 4px of
continuous rail above and below. Session rows are 30px tall, separated by
1px only between rows, with no extra list padding.

Agent bodies are 22px high, with enlarged side status symbols. Native helper
rows use 20px avatars. Shell badges are 22px, rounded 5px, with a 1px
`#5f7e97` border. Selected session rows use `#10293e` and 8px corners.
The 41px tab bar shifts its 28px outlined rounded tabs up 0.5px, leaving 6px above
and 7px below without moving the visible tabs or shrinking the terminal viewport,
plus a chunky pixel plus.
Role, directory and Git fields within pane headers use compact Powerline
segments: a slate role with a right chevron, an amber current folder and an
orange Git branch (when available).
At the baseline, both match the role and terminal tags at 18px high with 11px text.
The role starts with a rounded left cap, ends with a right chevron, and the folder starts with a matching
chevron notch; the branch ends with a rounded right
edge. Their inner chevron join, colors and icons stay intact.
The directory tooltip keeps the full path. Avatars, names, roles,
status, hover controls and tab labels retain their existing appearance and behavior.
Terminal text uses VictorMono Nerd Font at the user's Settings font size, weight 500, with `[10, 0]`
padding (horizontal, vertical); there are no outer sheet margins or pane borders.
The native pane frame begins 5px higher than the former 46px tab-block boundary.
A 31px host header offsets its 22px content row down 5px, keeping the pane title
and terminal content at their approved screen positions. The combined tab/header
height stays 72px (41 + 31 rather than 46 + 26), without extra terminal padding.
Before this border adjustment, live pixel checks at a 13px terminal font
measured 12px above the title and 6px below it with the shifted tabs;
the terminal grid can add
residual space as the window size changes.
The font must be installed separately.
Every pane has a 31px header with a 22px content row inset 5px from its top: animated agent pet (shells use a terminal
badge), program name, editable role, folder, and live status. Terminal IDs
are not displayed. Role badges use white text on a solid slate
(`#546E7A`) fill, matching the shell prompt's Apple badge for every program.
Role text still varies by
program; badge color does not indicate status.
Both shell and agent pane headers retain their folder and Git badges.

## How it behaves

- Space clicks select; right clicks open the space menu; drag reorders
  within the machine. Chevrons fold only their sessions.
- Sessions follow the space's tab order, interleaving agents and shell/mod
  tabs without duplicates. Helpers stay beneath their parent.
- Linked worktree station labels show `repo · worktree`, removing a repeated
  `repo-` prefix from the checkout folder name. Main checkouts show only their
  folder name. Agent sessions in linked worktrees show 🌿 before their duration;
  hovering the leaf reveals the checkout path. A 16px leaf cell, a tight 2px gap
  and a 24px right-aligned duration column keep leaves aligned across `2m` and `16h` labels.
  Sessions remain grouped by space.
- The first ten top-level sessions across spaces have a small cloud
  badge in `1`–`9`, then `0` order at the avatar's upper-right (14×11px, stepped icy-white face with softened corners,
  blue edge and bottom shadow, 10px baseline Menlo Bold `#143347` numbers).
  It is absolutely positioned, so it
  takes no title/duration space. Avatars and status stay
  unchanged. Numbers include folded spaces, exclude helpers, and follow sidebar
  order rather than recent focus/status. Structural changes can renumber them.
  Optional layout-scoped `alt-1`…`alt-9`, then `alt-0` bindings call
   `night-owl-pixel-tabs.session-select-1`…`night-owl-pixel-tabs.session-select-9`, then
   `night-owl-pixel-tabs.session-select-0` to
   focus an existing session across spaces and dismiss the session picker if open;
   unused numbers do nothing.
   Ctrl+[/] calls the tab bar's `session-prev`/`session-next` handlers within
   the active space. These handlers remain available with the sidebar hidden,
   validate cached sidebar targets against live tabs/panes and include new tabs.
   Cmd+Shift+[/] retains Herdr's built-in previous/next-tab navigation.
- Working avatars retain their laptop and green `#addb67` pixel loader.
  Needs-input symbols use `theme().blocked`, owned by `colors.blocked` in
  `themes/night-owl.json` (`#ff5370`), including pane avatars, thumbnails,
  tabs and office alerts. Theme/color overrides apply to these alerts;
  other themes fall back to Herdr's supplied `blocked` token, not a mod-local
  palette. Decorative yellow lights, sparkles and the Working group heading
  stay unchanged. Done uses green checks and
  celebration sparkles. Idle has cup, sleep and clock artwork.
- **Cmd+P** opens a Zhunio HQ-only space/session picker. Its 720px dialog has a 14px
  search field above the same compact sidebar list, without the left metro rail:
  machine labels, room thumbnails, directory headings and session counts,
  30px session rows, animated pets, status symbols, shortcut clouds, durations,
  shell/mod badges, helper counts and native helper trees.
  Search is case-insensitive and matches
  all typed words across those fields, retaining sidebar machine/space/tab order.
  Folded sessions and sessions beyond the first ten remain searchable; helpers
  are not separate search results. Up/Down wrap and keep selection visible in a 560px
  viewport; Enter or a click focuses the existing tab and agent pane.
  Clicking a space heading selects that space and dismisses the picker,
  including the already active space. Escape dismisses.
  No matches shows an explicit empty state.
  It never launches or resumes a saved conversation. Other layouts retain the
  native Herdr picker; the shipped `mods/picker` is untouched.
- Agent rows retain focus, pin and helper behavior. Keyboard agent order
  follows space/tab order. A pin does not move a session out of tab order.
- Native OpenCode API discovery attaches same-directory, unarchived root
  metadata to open Herdr terminals. Clicking focuses the real terminal.
  Discovery covers every open pane directory, not just the active tab, so
  switching between a repo and its worktrees does not change session titles.
  Fallback OpenCode titles omit the terminal's `OC |` prefix.
  Identified hosts retain native helpers; unopened saved conversations never
  receive sidebar rows. Closing a tab removes its row without deleting history.
- Tabs retain stock selection, rename, reorder, close, panels and new-tab
  behavior, with pixel status symbols. Shells have no invented agent status.
- Notifications use the layout-scoped `night-owl-toast` mod: deep navy `#10162a`,
  a severity-colored outer frame and a subtle inset frame, readable body text
  and severity dots. Agent/pane/tab focus notifications use the sidebar session
  name when their target resolves uniquely to a live
  agent; otherwise their original title and body remain unchanged.
  They have two rows beside the same sidebar session avatar: a semibold header
  with session name followed by space name, then the regular-weight event message.
  The avatar has no extra status badge, colored dot, ring or app icon.
  Its static portrait omits sidebar props: no laptop, loading indicator,
  coffee cup, status effects or company-badge decoration.
  `night-owl-spaces/avatars.js` owns its artwork; the toast's identical local copy
  is required by Herdr's per-mod import sandbox and protected by an equality test.
  Content-sized notifications have a 70px minimum height, 4px frame inset,
  10px horizontal inner padding and a 5px gap between the two rows.
  Original title/body remain in a tooltip.
  If Herdr's body only repeats the known space/tab identity, the message uses
  Herdr's original event title instead. Custom body messages are preserved;
  event wording is never guessed from the agent's current status.
  Native actions, click-to-dismiss,
  supplied icons, multiline sizing, timeouts and machine-login copying remain intact.
  Never replace the shared stock `toast` mod or change other layouts.
- Ticker data comes from agents and core labels. Buildings select
  spaces. No music or Pixel HQ dashboard/updater launches.
- The office has one uninterrupted panoramic window with no mullions.
  A small local-time digital clock is centered on its top frame: weather-matched near-black `#080b22`,
  a thin purple `#7661a8` border, softly rounded 3px corners, warm off-white
   time and blue AM/PM, with an automatically changing sky emoji before `CUENCA`
   and the time: ☀️ 06:00–16:59, 🌤️ 17:00–17:59, 🌒 18:00–18:59,
   🌙 19:00–05:59. These fixed windows use the computer's local time,
   just like the clock; they are not calculated solar events and need no solar API.
   Its vertical center sits on the purple window-border line.
   It is 22px high and sized to the current text (normally 117–124px wide),
   with 5px horizontal padding and 2px gaps, fitting within the panorama.
   `CUENCA`, the time and AM/PM share the same Menlo Bold size:
   11px normally, 9px in narrow or compact frames. Explicit 12/10px line heights
   add vertical breathing room. Very short offices retain a compact
   14px-high, 99–104px-wide clock. Frames that cannot fit safely hide it.
  It stays within the
  office and above building click targets, hiding only when there is no safe room.
  Its handcrafted skyline keeps twelve stable workspace targets across all four
  local-time views. A scattered 25% of each building's windows (rounded up) fade
  with varied 2–3.6-second rhythms and opposing directions. The selection stays
  stable across time-of-day views, independently of whether lights are on. Most lights
  stay off by day, fewer are lit at dawn, and dusk/night use full occupancy.
   Outdoor colors still follow local time. A weather card
   replaces the separate wall cloud above the workstation. It shows current
   Cuenca, Ecuador weather and today's H/L (all °F), with the location in its
   tooltip, from Open-Meteo's current and daily weather endpoint (coordinates
   -2.8953, -78.9963), using bundled static Meteocons images for WMO condition
   codes and day/night. No API key or device location lookup is needed.
   Fetch on startup and every minute while visible, never during mod checks.
   Cache readings locally for at most 24 hours; failures retain the last reading
   with an explicit last-known warning in the tooltip, or show —°F if unavailable.
   The tooltip credits Open-Meteo and Meteocons and includes the update timestamp.
    The default design uses the monitor log panel's near-black `#080b22` background,
     showing a larger weather icon and Fahrenheit temperature, the
     condition centered on its own line, then today's high/low. The old clock row and divider are
    removed; the clock's date remains in its accessibility label and tooltip.
    The 60px-high panel has subtly rounded 3px corners and a 2px blue `#232a5c` frame matching the
    monitor's toolbar and a 2px stripe above it cross-fading between mint `#7fdbca`
    and warm gold `#ecc48d` over 2.6 seconds, just like the monitor.
    The stripe sits 4px below the panorama's outer top edge, with the weather
    panel 4px below the stripe, leaving a compact 2px stripe-to-frame gap.
    There is no inner frame or separate weather-content background. Temperature
    uses Menlo Bold, sized to fit up to 21px (12px on narrow sidebars),
     with an icon up to 38px and a 9px condition line (7px when narrow).
     The separate frame clock uses matching Menlo Bold city, time and AM/PM
     (11px normally, 9px in narrow or very short offices). It updates
    at minute changes while visible, independently of weather styling or
    availability, including noon and midnight as 12:00. It uses the computer's
    local time; forecasts retain Cuenca time.
    Click to compare subtle, muted filled, neon glow, white outline, Glass Neon,
    Highlight Badge and Clock first designs. Glass Neon adds subdued blue glass-like shading,
   a soft blue upper-left highlight and a violet lower-right glow; Highlight Badge
   uses a purple-to-navy fill with a cyan lower rim. Both include a location pin.
    The style persists locally; existing choices are preserved. In the six
    alternative designs, one rounded border
   wraps the city, current temperature and H/L in a compact 64px-high card,
   centered above the workstation. Daily highs/lows use Cuenca's
   America/Guayaquil calendar date; missing ranges show dashes, never zero.
   Its hierarchy is a muted location-pin/city row, a dominant bold 20px
   current temperature beside the Meteocons image, and a quieter 10px H/L row.
   The rows use explicit 12/24/12px heights and 8px top/bottom padding,
   preserving the compact spacing without crowding the border;
   narrow cards and longer Fahrenheit readings reduce type to fit.
   The pill hides when the wall is too short to avoid covering the rack.
   The navy ticker keeps
   real messages and native scrolling, with 9px text in a 22px-high box for
   readability; the desk has a warm top and two drawers.
  Monitor/code, server rack/LEDs and cooler geometry, colors and animations are
  unchanged. The terracotta plant retains its completion growth and waiting droop.
- Pane headers show typing, needs you, shipped, or on break for agents;
  shells show an Apple icon in their role badge and no invented status. Hover reveals split,
  zoom and close controls targeting that pane. Click the name or role to
  customize it; overrides are stored
  in `night-owl-pane-names.json`, separately from upstream's names.

## Built from

`layouts/night-owl-pixel.json` references `night-owl-brand`,
`night-owl-agents` (office only), `night-owl-spaces` (unified sessions) and
`night-owl-pixel-tabs`, `night-owl-pane`, the layout-scoped `night-owl-toast`
and `night-owl-session-picker`,
plus stock Files and Changes.
The pane header has its own upstream-derived pixel renderer and SVG controls,
so installing the original Pixel HQ is not required.
Mods read Herdr's live spaces, panes, agents, terminals, machines and theme.
Each custom mod includes its own small `typography.js` so it remains independently
installable without forbidden sibling-mod imports. It returns the frozen 12px-snapshot
size and deliberately does not read the terminal font size.
They use stock menus/overlays and shipped icon assets. Spaces uses
`exec`/`hc` for Git and machine discovery. Worktree folders are ordinary Spaces:
they keep Herdr's ordering and use the same rows without nesting or indentation.
Native `.loop()`/`.frames()` animations draw the pixel artwork.
Spaces publishes its complete logical session projection to shared
`pixel-hq.sessions.v1` only when it changes, before limiting numbered shortcuts.
Agent title formatting and OpenCode title discovery remain owned by Spaces.
`night-owl-session-picker` is a lightweight launcher; it opens `night-owl-spaces`
with `props().picker`, where `session-picker.js` can reuse the real sidebar card,
shell/mod row, agent/conversation row, helper row and shortcut-cloud renderers
inside the same sandbox. The picker role starts no Git, machine or conversation
discovery timers. It reads the sidebar projection rather than duplicating
sidebar rules. Each descriptor carries kind, space/machine identity, tab,
pane/terminal target, title, program, status and minimal row presentation
(duration origin, open-conversation display fields, helper addresses/tree lines
and fold choices). There are no UI objects, transcripts or unopened sessions.
The picker validates targets against live `spaces()`/`panes()` both while listing
and on activation, then calls only `space.select`, `tab.select` and `pane.focus`.
It performs no filesystem reads, network requests or program execution.
`keys.json` holds the complete keybindings (`global`, `terminal` and
`layout:night-owl-pixel` sections) and is the source of truth for them.

## Watch out

Install only project files. `keys.json` is the source of truth for keybindings:
back up the person's `~/.config/herdr-app/keys.json`, then replace it with this
repo's file (do not merge). Never copy the original machine's shared state,
settings, cached sessions or credentials. A recent Herdr installation must
provide the stock modules/icons. Mod imports cannot cross sibling folders.
The original layout is not required, but existing Claude hooks may still
point into its `company-agents` folder. Optional reporters must be installed
separately and must not overwrite unrelated agent configuration.
OpenCode discovery uses `exec("opencode", ["api", "get", ...], {cwd,on})`,
with a 30-second visible-window refresh and no discovery during mod checks.
Fetch at most ten pages of 200 sessions; disclose truncation in row tooltips.
Count running descendants from native API metadata. Sidebar discovery needs no
transcripts, daemon, OpenCode plugin, synthetic terminal or navigation IDs.
Launch validated IDs with `hc run --bg --keep` and real space/tab labels;
record the session ID in a namespaced label for reuse. Preserve unidentified
native hosts rather than guessing which conversation they display.
Conversation switches remain inside the existing OpenCode terminal. Do not
install a conversation-to-tab routing plugin or automatically create tabs when
OpenCode selects or creates a conversation. Closing a tab preserves saved history.
Do not change personal shortcuts, shell startup files or the global agent launcher.
Never restore through a broadcast `tui.session.select` event.

## Done when

Tests and all seven Herdr mod checks pass. `~/.config/herdr-app/keys.json` is
byte-identical to this repo's `keys.json`, and the previous file was backed up. In the app, verify the office,
continuous rail, same tab/session order including a shell between agents,
fold/unfold, selected session only, helper display, and aligned space counts.
No duplicate miniature agent list should appear.
Verify agent and shell headers in split panes, live status, hidden terminal IDs,
editable names/roles, and correctly targeted hover controls.
Verify a real notification uses Night Owl colors and still supports its native
action or dismissal. Login-copy clicks must not activate or dismiss the card.
Verify Cmd+P searches a sidebar conversation title (not its numeric tab name),
shows more than ten sessions in sidebar order, and handles arrows, Enter and
Escape. Check shell/mod selection and removal of closed tabs while open.
Switching to another layout must still use Herdr's stock picker.

## Development and maintenance

Node.js is needed only to run the JavaScript tests, not to use the layout:

```sh
npm test
```

The optional Claude reporter and its tests need Python 3:

```sh
npm run test:claude
```

After installing, check all seven mods:

```sh
for mod in night-owl-agents night-owl-brand night-owl-pane night-owl-pixel-tabs night-owl-spaces night-owl-toast night-owl-session-picker; do
  herdr-app check ~/.config/herdr-app/mods/$mod
done
```

Checks do not cover every interaction; also verify the layout in Herdr.
Installed mod edits reload live. Repository edits require copying the changed
files into Herdr again. On macOS, if `herdr-app` is not on PATH, use the
executable inside `Herdr.app/Contents/MacOS/Herdr`.

`keys.json` in this repository is the source of truth. Change shortcuts here,
then reinstall/update; edits made only in Herdr may be overwritten on update.
New Herdr default shortcuts must be added deliberately. After using Herdr's
reset shortcut (`ctrl-alt-shift-escape`), reinstall/update to restore these keys.
