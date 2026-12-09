# 🏢 ZHUNIO HQ

A pixel-art workspace and Night Owl theme for Herdr.

## 📋 Requirements

- **Required:** a recent Herdr desktop app with its `hc` core CLI.
- **Matching fonts:** VictorMono Nerd Font, JetBrains Mono and Menlo (included with macOS).
- **Your agents:** install and sign in separately. Rich OpenCode session details
  need OpenCode V2 with `opencode api get`.
- **Optional:** Git for branch/worktree details; internet for weather.
  Weather is preset to **Cuenca, Ecuador, in Fahrenheit**.

No npm install, Node.js, Python, Docker or original Pixel HQ installation needed.
Weather needs no API key. The optional Claude reporter needs Python 3.

Tested on **macOS**, with Command-key shortcuts. Other operating systems may
need font and shortcut adjustments.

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
Pulling the repository alone does not update Herdr's installed copies.

## 💻 Set Up Another Computer

Repeat the steps above. A downloaded or copied repo folder works instead of the URL.

Transfer only `layouts/`, `mods/`, `themes/` and `keys.json`, backing up replacements.
Do **not** copy the entire `~/.config/herdr-app/` folder.

This replicates the design and shortcuts—not fonts, agent apps, logins, projects,
sessions or remote connections. Set those up separately.

Optional agent setup: [integrations/README.md](integrations/README.md).

Technical reference: [RECIPE.md](RECIPE.md) · Credits and licenses: [NOTICE.md](NOTICE.md).
