# Agent integrations

Native Herdr child terminals work without extra reporters. Installing this
layout does not install agent hooks or change agent configuration.

## Claude Code (optional reporter)

`claude/claude-activity.py` reports jobs and subagents using `HC_TERMINAL_ID`
and does nothing outside Herdr. Python 3 and the Herdr core CLI are required.

```sh
python3 integrations/claude/claude-activity.py install
```

This explicitly merges lifecycle hooks into `~/.claude/settings.json`,
preserves unrelated hooks, backs up the first original and replaces earlier
`claude-activity.py` entries. Generated paths point into this repository;
keep it at a stable location. Existing hooks may still point into the original
`company-agents` folder; do not delete it until deliberately migrated.

To remove only these hooks:

```sh
python3 integrations/claude/claude-activity.py uninstall
```

## OpenCode (native sidebar)

The Spaces mod runs the installed OpenCode V2 CLI against its shared service,
using `opencode api get`. The CLI owns discovery/authentication. No credentials,
database access, custom listener, background daemon or OpenCode plugin is needed
for sidebar discovery. Conversation switches stay in their existing terminal;
the layout does not automatically create conversation tabs.

1. Every visible space uses its active pane's directory (otherwise another
   pane's directory or space folder), on that space's machine.
2. Discovery refreshes every 10 seconds while the window is visible. Root
   conversations exclude archived sessions and other directories. Results are
   cached per directory/machine; requests do not run during mod checks.
3. Only conversations matched to open Herdr terminals get sidebar rows.
   Saved history without an open terminal is not displayed or counted.
   Closing a tab removes its row immediately, without deleting saved history.
   Clicking a row focuses its existing terminal; navigation does not open history.

Identifiable existing OpenCode hosts are matched through native core records,
session arguments or this layout's session-ID label. An unambiguous exact title
can attach metadata to a visible host row. Other unidentified hosts stay native
rows. Clicks focus the known host, never launch a duplicate based on its title.
The layout never interrupts a running TUI.
Other agents, shell/mod tabs and native helper controls keep their behavior.
Keyboard navigation remains real-terminal navigation; no shortcuts are changed.

### Limits and failures

- Discovery follows native pagination up to ten pages of 200 sessions per
  directory. Row tooltips disclose truncated results. Newly created sessions
   receive metadata on the next visible refresh if open in Herdr.
- Active OpenCode subagents and background shell jobs appear as expandable rows
  beneath their conversation. Clicking a subagent opens its existing session
  in a Herdr peek; clicking a shell job opens its captured output. Rows use
  the native session hierarchy and background jobs API. Pending native
  permission/form data supplies needs-input.
- Native OpenCode OSC status reporting remains its own. The office and other
  mods that only read `agent.threads` no longer receive the retired plugin's
  internal-helper count; Spaces reads activity from the native API.
- A missing CLI, unavailable machine/service, or invalid response falls back
   to native terminal rows. No command is typed into an existing shell/TUI.

The former `pixel-hq-helpers` OpenCode plugin is retired and is no longer
included or registered by this layout. Before migrating an existing installation,
back up its source, installed folder and `cli.json`; remove only
`./tui-plugins/pixel-hq-helpers` from the plugin list. Keep unrelated entries.
The backed-up plugin can be deleted later after confirming native behavior.

Other installed Hermes, Codex, Rex and agent integrations are left alone.
