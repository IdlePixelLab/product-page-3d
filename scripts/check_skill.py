"""Exercise the distributed Skill using only the Python standard library."""
import json
import re
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets"
LICENSE = (ROOT / "LICENSE").read_bytes()


def generate(target, *args, success=True):
    result = subprocess.run(
        [sys.executable, str(ROOT / "scripts" / "new_project.py"), str(target), *args],
        capture_output=True, text=True, encoding="utf-8",
    )
    if (result.returncode == 0) != success:
        raise AssertionError(result.stderr or result.stdout)


class SkillChecks(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.work = Path(temp.name)

    def test_full_projects(self):
        for name in ("starter", "orbe", "pulse"):
            with self.subTest(project=name):
                target = self.work / name
                is_starter = name == "starter"
                source = ASSETS / "starter" if is_starter else ASSETS / "examples" / name
                args = ["--title", "灯与影 <demo>"] if is_starter else ["--example", name]
                generate(target, *args)
                self.assertEqual((target / "PRODUCT-SHOWCASE-LICENSE.txt").read_bytes(), LICENSE)
                for file in ["piece/index.html", "piece/main.js", "verify/route.mjs"]:
                    self.assertEqual((target / file).read_bytes(), (source / file).read_bytes())
                for file in ["engine/score.js", "pnpm-lock.yaml", "tools/render_budget.py",
                             "tools/pack.py", "tools/run.mjs", "tools/build.mjs", "package.json"]:
                    self.assertTrue((target / file).is_file(), file)
                for file in ["node_modules", "dist", "out", ".git", "examples"]:
                    self.assertFalse((target / file).exists(), file)
                config = json.loads((target / "project.json").read_text(encoding="utf-8"))
                expected = "灯与影 <demo>" if is_starter else json.loads(
                    (source / "project.json").read_text(encoding="utf-8")
                )["title"]
                self.assertEqual(config["title"], expected)

    def test_runtime_only(self):
        dest = self.work / "runtime"
        generate(dest, "--core-only")
        self.assertEqual((dest / "PRODUCT-SHOWCASE-LICENSE.txt").read_bytes(), LICENSE)
        expected = {item.name for item in (ASSETS / "engine" / "engine").glob("*.js")}
        self.assertIn("score.js", expected)
        self.assertEqual({p.name for p in dest.iterdir()}, expected | {"PRODUCT-SHOWCASE-LICENSE.txt"})

    def test_reject_existing_and_invalid_destinations(self):
        path = self.work / "already here"
        path.mkdir()
        marker = path / "piece.txt"
        marker.write_bytes(b"keep")
        generate(path, success=False)
        self.assertEqual(list(path.iterdir()), [marker])
        self.assertEqual(marker.read_bytes(), b"keep")
        for args in [("--core-only", "--example", "orbe"), ("--title", "\n"), ("--example", "unknown")]:
            dest = self.work / "unused"
            generate(dest, *args, success=False)
            self.assertFalse(dest.exists())

    def test_render_samples(self):
        subprocess.run(
            [sys.executable, str(ROOT / "scripts" / "render_budget.py"), str(ASSETS / "samples.csv")],
            capture_output=True, check=True,
        )

    def test_local_markdown_links(self):
        for path in [*ROOT.glob("*.md"), *ROOT.glob("references/*.md"), *ASSETS.rglob("*.md")]:
            if set(path.relative_to(ROOT).parts) & {"node_modules", "dist", "out"}:
                continue
            for link in re.findall(r"\[[^\]]*\]\(([^)\s]+)\)", path.read_text(encoding="utf-8")):
                url = urlsplit(link)
                if url.scheme or not url.path:
                    continue
                target = (path.parent / unquote(url.path)).resolve()
                self.assertTrue(target.is_relative_to(ROOT) and target.exists(), f"{path.name} -> {link}")


if __name__ == "__main__":
    unittest.main(verbosity=2)
