import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { attachHelpers } from "./helpers.js";

const execute = promisify(execFile);

export default {
  id: "pixel-hq.opencode-helpers",
  setup(api) {
    const terminal = process.env.HC_TERMINAL_ID;
    if (!terminal || !/^[a-zA-Z0-9-]+$/.test(terminal)) return;
    const installed = join(homedir(), ".local/bin/herdr-core");
    const core = existsSync(installed) ? installed : "herdr-core";
    const bridge = attachHelpers(api, async count => {
      await execute(core, ["label", terminal, `agent.threads=${count}`], { timeout: 1500 });
    });
    // Route changes have no public event. Poll cached data only; write on changes.
    const timer = setInterval(() => void bridge.sync(), 500);
    timer.unref?.();
    return async () => {
      clearInterval(timer);
      await bridge.close();
    };
  },
};
