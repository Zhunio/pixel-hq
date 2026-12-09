# ZHUNIO HQ

My Herdr setup: a pixel-art layout with Night Owl colors, plus my keybindings.
It is a personal remix of [bnhan2710/pixel-hq](https://github.com/bnhan2710/pixel-hq).

Layout name: **`night-owl-pixel`**.

## What you get

- An animated pixel office above one Spaces tree.
- Each space lists its agent, shell and mod sessions in tab-bar order.
- **Cmd+P** searches those same open session titles in sidebar order, without a ten-session limit.
- Pixel pane headers with pets, role badges, live status, folder and Git branch.
- Night Owl colors for terminals and notification cards.
- My keybindings, from `keys.json`.

How it looks and behaves in detail: [RECIPE.md](RECIPE.md).

## Requirements

- A recent Herdr desktop app (tested with 0.1.20).
- **VictorMono Nerd Font** (optional; Herdr falls back to JetBrains Mono).

## Install

Ask your agent in Herdr:

```text
Read ~/.config/herdr-app/AGENTS.md, then install the Herdr layout from
https://github.com/Zhunio/pixel-hq. Read RECIPE.md and the files first. Replace my
keys.json with the repo's keys.json after backing mine up. Preserve my other layouts,
settings and app state.
```

The agent copies `layouts/`, `mods/`, `themes/` and `keys.json` into
`~/.config/herdr-app/`, checks the mods and switches to the layout. It asks before
overwriting any other file that differs.

To install from a local clone, give the agent the folder path instead of the URL.

## Update

Herdr uses copies of these files, so `git pull` alone changes nothing in the app.
After pulling, ask your agent:

```text
Read ~/.config/herdr-app/AGENTS.md, then update my night-owl-pixel layout
from https://github.com/Zhunio/pixel-hq. Back up and replace only this layout's files
and keys.json. Preserve my other layouts, settings and app state.
```

To switch to the layout by hand, pick **ZHUNIO HQ** in Herdr's palette, or run:

```sh
herdr-app do layout.switch '{"name":"night-owl-pixel"}'
```

## Keybindings

`keys.json` in this repo is the source of truth. Install and update replace
`~/.config/herdr-app/keys.json` with it; they never merge.

- **To change a key,** edit this repo's `keys.json`, then run the update prompt.
  Changes made in Herdr's own keys file or keyboard settings are lost on the next
  update.
- **New Herdr default shortcuts** don't arrive by themselves. Add them here by hand.
- **After Herdr's reset key** (`ctrl-alt-shift-escape`), run the update prompt to
  bring your keys back.

## What's in this repo

```text
layouts/       The layout
mods/          Seven custom mods, with their tests
themes/        Night Owl colors
keys.json      Keybindings (source of truth)
integrations/  Optional agent reporters (not installed with the layout)
licenses/      Third-party licenses
```

No personal settings, app state or credentials are stored here.

## Optional agent integrations

The layout works without them. They add extra agent detail, such as helper counts.
See [integrations/README.md](integrations/README.md). Installing the layout never
changes your agent configuration.

## Development

Run the tests (needs Node.js):

```sh
npm test
```

Claude reporter tests (needs Python 3):

```sh
npm run test:claude
```

After installing, check each mod in Herdr:

```sh
for mod in night-owl-agents night-owl-brand night-owl-pane night-owl-pixel-tabs night-owl-spaces night-owl-toast night-owl-session-picker; do
  herdr-app check ~/.config/herdr-app/mods/$mod
done
```

Checks don't cover every interaction, so also look at the layout in Herdr.
Edits in `~/.config/herdr-app/mods/` reload live; edits in this repo need the
update prompt. On macOS, if `herdr-app` isn't on PATH, use
`Herdr.app/Contents/MacOS/Herdr`.

## Credits

Pixel HQ is by **bnhan2710** (MIT). Derived Herdr layout, tab and sidebar
behavior is Apache-2.0. Other credits, including the Night Owl palette, are in
[NOTICE.md](NOTICE.md).
