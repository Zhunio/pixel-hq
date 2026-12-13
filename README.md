# 🏢 ZHUNIO HQ

A pixel-art workspace and Night Owl theme for Herdr.

## 🚀 Install or Update

1. Open Herdr and start your preferred coding agent.
2. Paste this:

   ```text
   Read ~/.config/herdr-app/AGENTS.md and AGENTS.local.md if present.
   Install or update ZHUNIO HQ from https://github.com/Zhunio/pixel-hq.
   Read RECIPE.md first. Check required tools and fonts on this computer.
   Copy only this project's layouts, mods and themes into the Herdr config folder.
   Back up my keys.json, then replace it with this repo's keys.json; do not merge it.
   Ask before overwriting any other existing project file that differs.
   Preserve all other layouts, settings, app state, credentials and agent configuration.
   Check all seven mods, then switch to the night-owl-pixel layout.
   ```

**This replaces your Herdr keybindings.** The layout appears as **ZHUNIO HQ**.
Pulling this repo alone does not update Herdr.

## 📋 Requirements

- **Herdr:** recent desktop app with the `hc` CLI. Tested on macOS with Command-key shortcuts.
- **Fonts:** VictorMono Nerd Font, JetBrains Mono and Menlo (included with macOS).
- **Agents:** install and sign in separately. Rich OpenCode details need V2 with `opencode api get`.
- **Optional:** Git for branch/worktree details; internet for Cuenca, Ecuador weather in °F (no API key).

No npm install, Node.js, Docker or original Pixel HQ needed.
Only the optional Claude reporter needs Python 3.
Other operating systems may need font and shortcut adjustments.

## 💻 Another Computer

Repeat the install steps; a local repo folder works instead of the URL.
Transfer only `layouts/`, `mods/`, `themes/` and `keys.json`, backing up replacements—
**not the entire Herdr config folder**.
Fonts, agents, logins, projects, sessions and remote connections need separate setup.

[Technical reference](RECIPE.md) · [Agent setup](integrations/README.md) · [Credits & licenses](NOTICE.md)
