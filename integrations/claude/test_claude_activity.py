import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest


HOOK = Path(__file__).with_name("claude-activity.py")


class ClaudeHelpersTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        binary = self.root / ".local/bin/herdr-core"
        binary.parent.mkdir(parents=True)
        binary.write_text(
            f"#!{sys.executable}\n"
            "import json, os, sys\n"
            "from pathlib import Path\n"
            "Path(os.environ['LABEL_CAPTURE']).write_text(json.dumps(sys.argv[1:]))\n"
        )
        binary.chmod(0o755)
        self.env = {
            **os.environ,
            "HOME": str(self.root),
            "PATH": "/usr/bin:/bin",
            "HC_TERMINAL_ID": "t-test",
            "XDG_RUNTIME_DIR": str(self.root),
            "LABEL_CAPTURE": str(self.root / "labels.json"),
        }

    def report(self, action, **payload):
        subprocess.run(
            [sys.executable, "-I", str(HOOK), action],
            input=json.dumps(payload), text=True, env=self.env, check=True, timeout=3,
        )
        return json.loads((self.root / "hc-desk-activity/t-test.json").read_text())

    def test_two_helpers_start_and_finish_with_herdr_core_binary(self):
        self.assertEqual(self.report("sub-start", agent_id="a")["last"]["agent.threads"], "1")
        self.assertEqual(self.report("sub-start", agent_id="b")["last"]["agent.threads"], "2")
        self.assertEqual(self.report("sub-start", agent_id="a")["last"]["agent.threads"], "2")
        self.assertEqual(self.report("sub-end", agent_id="b")["last"]["agent.threads"], "1")
        self.assertEqual(self.report("sub-end", agent_id="a")["last"]["agent.threads"], "0")
        labels = json.loads((self.root / "labels.json").read_text())
        self.assertIn("agent.threads=0", labels)

    def test_child_session_start_does_not_clear_parent_helpers(self):
        self.report("sub-start", agent_id="a")
        self.report("reset", agent_id="child-session")
        state = json.loads((self.root / "hc-desk-activity/t-test.json").read_text())
        self.assertEqual(state["last"]["agent.threads"], "1")


if __name__ == "__main__":
    unittest.main()
