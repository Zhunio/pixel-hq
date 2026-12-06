# PIXEL HQ

A compact Herdr layout with an animated engineering office above a unified
space/session tree. Agents are pixel pets; ordinary terminals use outlined
shell badges. The terminal workspace uses Night Owl colors.

## What you see

The saved typography baseline is a 12px terminal font. Text scales live by
`settings().font_size / 12`, with an additional 11/12 multiplier for the
sidebar and tab bar. At baseline, pane titles are 12px and role, terminal ID,
folder and Git tags are 11px. Tag heights and Powerline edges scale together.
The directory starts flat, the Git branch ends round, and the inner chevron,
amber/orange colors and Nerd Font icons remain. Other header fields keep
their existing controls and behavior. Pixel-art loader stencils stay fixed.
Herdr applies app zoom separately, once. Each mod carries a local typography
helper because imports cannot cross sibling mod folders.


A 365px left sidebar: a 46px Pixel HQ brand header, a resizable 190px office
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
The 46px tab bar uses outlined rounded tabs and a chunky pixel plus.
Terminal text uses VictorMono Nerd Font at the user's Settings size, weight 500, with `[10, 2]`
padding (horizontal, vertical); there are no outer sheet margins. The font must be installed separately.

## How it behaves

- Space clicks select; right clicks open the space menu; drag reorders
  within the machine. Chevrons fold only their sessions.
- Sessions follow the space's tab order, interleaving agents and shell/mod
  tabs without duplicates. Helpers stay beneath their parent.
- Working avatars retain their laptop and green `#addb67` pixel loader.
  Needs-input symbols use `theme().blocked`, owned by `colors.blocked` in
  `themes/night-owl.json` (`#ff5370`), including pane avatars, thumbnails,
  tabs and office alerts. Theme/color overrides apply to these alerts;
  other themes fall back to Herdr's supplied `blocked` token, not a mod-local
  palette. Decorative yellow lights, sparkles and the Working group heading
  stay unchanged. Done uses green checks and
  celebration sparkles. Idle has cup, sleep and clock artwork.
- Agent rows retain focus, pin and helper behavior. Keyboard agent order
  follows space/tab order. A pin does not move a session out of tab order.
- Tabs retain stock selection, rename, reorder, close, panels and new-tab
  behavior, with pixel status symbols. Shells have no invented agent status.
- Clock/ticker data comes from agents and core labels. Buildings select
  spaces. No music or Pixel HQ dashboard/updater launches.

## Built from

`layouts/night-owl-pixel.json` references `night-owl-brand`,
`night-owl-agents` (office only), `night-owl-spaces` (unified sessions) and
`night-owl-pixel-tabs` and `night-owl-pane`, plus stock Files and Changes.
Mods read Herdr's live spaces, panes, agents, terminals, machines and theme.
They use stock menus/overlays and shipped icon assets. Spaces uses
`exec`/`hc` for Git and machine discovery. Worktree folders are ordinary Spaces:
they keep Herdr's ordering and use the same rows without nesting or indentation.
Native `.loop()`/`.frames()` animations draw the pixel artwork.

## Watch out

Install only project files. Never copy the original machine's shared state,
settings, cached sessions or credentials. A recent Herdr installation must
provide the stock modules/icons. Mod imports cannot cross sibling folders.
The original layout is not required, but existing Claude hooks may still
point into its `company-agents` folder. Optional reporters must be installed
separately and must not overwrite unrelated agent configuration.

## Done when

Tests and all five Herdr mod checks pass. In the app, verify the office,
continuous rail, same tab/session order including a shell between agents,
fold/unfold, selected session only, helper display, and aligned space counts.
No duplicate miniature agent list should appear.
