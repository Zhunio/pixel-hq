# Optional helper reporters

The layout reads core terminal labels; it does not install reporters itself.
These files preserve the local custom helper work separately from personal
agent configuration. Native child terminals already work through Herdr.

## Claude Code

`claude/claude-activity.py` reports jobs and subagents using
`HC_TERMINAL_ID`, and does nothing outside a Herdr terminal. Python 3 and a
working Herdr core CLI are required. To opt in from this repo's root:

```sh
python3 integrations/claude/claude-activity.py install
```

This explicitly edits `~/.claude/settings.json`: it merges its lifecycle
hooks, preserves unrelated hooks, backs up the first original and replaces
earlier `claude-activity.py` hook entries. The generated hook paths point
into this repo, so keep it at a stable location.

The existing machine's hooks are NOT migrated by installing the layout.
They may still point into the original `company-agents` folder; do not
delete that folder until you deliberately migrate those hooks.

To remove only these hooks:

```sh
python3 integrations/claude/claude-activity.py uninstall
```

## OpenCode

`opencode/pixel-hq-helpers/` contains the TUI helper bridge. Copy that folder
to `~/.config/opencode/tui-plugins/pixel-hq-helpers/`, then add
`./tui-plugins/pixel-hq-helpers` to the existing TUI plugin list in
`~/.config/opencode/cli.json`. Preserve other entries and back up the file.

This bridge needs an OpenCode version supporting these TUI plugins; it
counts active descendant sessions and clears `agent.threads` on disposal.
It does not create fake terminals. No OpenCode configuration is bundled.

Other installed agent integrations are left alone. This package does not
install or configure Hermes, Codex or other agents.
