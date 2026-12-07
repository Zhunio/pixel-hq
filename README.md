# PIXEL HQ

Personal remix of [bnhan2710/pixel-hq](https://github.com/bnhan2710/pixel-hq),
with Night Owl colors and Herdr's default workspace behavior.

## What's included

- An animated office above one unified Spaces tree.
- Agent, shell and mod-tab sessions beneath each space, in tab-bar order.
- OpenCode metadata for open Herdr terminals, without saved-history sidebar rows.
- Pixel avatars, enlarged status symbols and rounded shell badges.
- Compact room thumbnails, aligned counts and a native pixel-art desk nook.
- Night Owl terminal colors, VictorMono Nerd Font, adjustable terminal text size and 10px horizontal / 2px vertical terminal padding.
- Pixel pane headers with animated pets, uniform slate role badges and live status.
- Powerline-style folder and Git branch segments within existing pane headers.
- Night Owl notification cards, scoped to PIXEL HQ with native actions and dismissal.
- Pixel HQ text stays fixed at its 12px-terminal sizes; Settings → Look → Terminal font size only changes terminal text.

Layout name: **`night-owl-pixel`**. No music player, Pixel HQ updater or
separate duplicated agent list. This is a source snapshot/remix, not a clone
of upstream's Git history or an automatically updating GitHub fork.

## Install

Requires a recent Herdr desktop app (built and tested against 0.1.20).
Herdr supplies its stock modules/assets. There is no custom installer,
Python requirement or npm dependency for the layout itself.
Install **VictorMono Nerd Font** separately for the intended terminal typography;
Herdr falls back to JetBrains Mono if it is unavailable.

Ask your agent in Herdr:

```text
Read ~/.config/herdr-app/AGENTS.md, then install the Herdr layout from
https://github.com/Zhunio/pixel-hq. Read RECIPE.md and the files first. Preserve my other
layouts, settings, keybindings and app state.
```

For local development, give the agent this repository's local path instead
of the URL.

The agent copies `layouts/`, the six custom folders in `mods/`, and `themes/`
into `~/.config/herdr-app/`, checks the modules, and switches layouts.
It must not overwrite differing existing files without your approval.
The optional `integrations/` are not part of layout installation.

## Update

Ask your agent:

```text
Read ~/.config/herdr-app/AGENTS.md, then update my night-owl-pixel layout
from https://github.com/Zhunio/pixel-hq. Back up and replace only this layout's files.
Preserve my other layouts, settings, keybindings and app state.
```

Herdr installs plain file copies; it does not automatically Git-pull the repo.
No personal settings, keybindings, session state or original `company-*` modules are bundled.

In Herdr's palette, switch to **PIXEL HQ**. Or:

```sh
herdr-app do layout.switch '{"name":"night-owl-pixel"}'
```

On macOS, if `herdr-app` isn't on PATH, use your Herdr application's
`Contents/MacOS/Herdr` binary. Edits under the installed mod folders hot reload.
Edits in this source repo must be copied into the installed layout by your
agent; there is no symlink or automatic sync.

## Project structure

```text
layouts/       Personal layout JSON
mods/          Six custom modules, assets and tests
themes/        Herdr-compatible Night Owl palette
integrations/  Claude reporter and native OpenCode notes
licenses/      Third-party licenses and upstream notices
```

Herdr-managed data is intentionally absent: no personal settings, shared state,
window positions, machine configuration, terminal contents or credentials.

## Optional agent integrations

Native Herdr child-terminal helpers work without extra installation. Counts
for an agent's internal helpers need its reporter to populate `agent.threads`.
See [integrations/README.md](integrations/README.md). Installing the layout
does not install agent hooks or change any agent configuration.

The sidebar lists open Herdr tabs and terminals, not saved OpenCode history.
Closing a tab removes its conversation row immediately without deleting its
saved conversation. Clicking an open conversation focuses its existing terminal.
When available, native OpenCode API metadata supplies titles and helper counts.
See the integration notes for metadata limits. OpenCode conversation switches
stay in their existing terminal; this layout does not route them into new tabs.

The first nine top-level sessions across spaces show a small, icy pixel-cloud
number badge at each avatar's upper-right, without changing avatars or status symbols. Numbers follow
sidebar space/tab order (including folded spaces), not focus or status; opening,
closing or reordering sessions can renumber them. Helpers do not consume numbers.
To enable Option/Alt-number jumps, map `alt-1` through `alt-9` in the
`layout:night-owl-pixel` section of `~/.config/herdr-app/keys.json` to
`night-owl-spaces.session-select-1` through `night-owl-spaces.session-select-9`.
These replace any tab-selection bindings on those keys only in PIXEL HQ and
take precedence over Option-digit character entry there. Other keys stay unchanged.

## Verify

The typography baseline is a 12px terminal font: pane tags are 11px,
space headings are 13px, and session/tab labels are 12.5px. Changing the
terminal font size scales these proportions live, without changing app zoom.
Sidebar text (including its brand and office labels) and tab-bar text use an
additional 11/12 scale: at a 12px terminal setting, they look like their original
11px versions. Terminal content and pane headers retain the full scale.
Herdr's built-in dialogs and menus still use Herdr's own typography.

```sh
npm test
```

Tests protect navigation, live state, responsive geometry and native-animation
budgets. Artwork checks focus on visible behavior rather than source hashes or
frozen pixel arrangements. Review visual changes with actual Herdr captures.

Node.js is needed only for these development tests. Optional Claude reporter
tests require Python 3: `npm run test:claude`.

After installation, run:

```sh
herdr-app check ~/.config/herdr-app/mods/night-owl-spaces
herdr-app check ~/.config/herdr-app/mods/night-owl-agents
herdr-app check ~/.config/herdr-app/mods/night-owl-pixel-tabs
herdr-app check ~/.config/herdr-app/mods/night-owl-brand
herdr-app check ~/.config/herdr-app/mods/night-owl-pane
```

Checks do not verify every deferred interaction: also inspect the layout in
Herdr. Existing Spaces Git/machine discovery uses local programs and can run
during a check.

## Credits

Pixel HQ is by **bnhan2710**, MIT. Derived Herdr layout/tab/sidebar behavior
is Apache-2.0. Pond Agents ancestry and the Night Owl palette are credited in
[NOTICE.md](NOTICE.md). The original comparison layout remains outside this
package; it is not needed at runtime.
