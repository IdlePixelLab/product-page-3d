"""Create an independent project. Never merge into, or depend on, an earlier piece."""
import argparse
import os
import json
import shutil
import sys
from pathlib import Path

ASSETS = Path(__file__).resolve().parents[1] / "assets"
KIT = ASSETS / "engine"
EXAMPLES = {p.name: p for p in (ASSETS / "examples").iterdir() if p.is_dir() and not p.name.startswith(".")}

def copy_tree(source, target):
    for item in sorted(source.rglob("*")):
        if item.is_symlink():
            raise ValueError(f"Unexpected link in kit: {item.name}")
        if any(s in (".DS_Store", "__pycache__", "node_modules", "dist", "out", ".git") for s in item.relative_to(source).parts):
            continue
        if item.is_file():
            dest = target / item.relative_to(source)
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(item, dest)

def create(path, title=None, example=None, core_only=False):
    target = Path(os.path.abspath(Path(path).expanduser()))
    if target.is_symlink() or target.exists():
        raise FileExistsError(f"目标已存在，未改动。请选择一个新目录 → {target}")
    if ASSETS.parent in target.resolve().parents:
        raise ValueError("请在 Skill 外创建项目。")
    if title is not None and (not title.strip() or any(ord(c) < 32 for c in title)):
        raise ValueError("标题需要是非空单行文本。")
    if core_only and (title or example):
        raise ValueError("--core-only 不生成网页，不能同时指定标题或案例。")
    # Exclusive creation avoids merging with another launch, even when two jobs race.
    target.mkdir(parents=True, exist_ok=False)
    try:
        shutil.copyfile(ASSETS.parent / "LICENSE", target / "PRODUCT-SHOWCASE-LICENSE.txt")
        if core_only:
            copy_tree(KIT / "engine", target)
        else:
            copy_tree(KIT, target)
            copy_tree(EXAMPLES[example] if example else ASSETS / "starter", target)
            config = target / "project.json"
            data = json.loads(config.read_text(encoding="utf8"))
            if title:
                data["title"] = title.strip()
            config.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf8")
            shutil.copyfile(Path(__file__).with_name("render_budget.py"), target / "tools" / "render_budget.py")
            (target / ".gitignore").write_text("node_modules/\ndist/\nout/\nprivate/\nraw/\nsecrets/\n.DS_Store\n__pycache__/\n.env*\n", encoding="utf8")
    except Exception:
        # The requested directory may have acquired external files. Never delete it.
        print(f"初始化未完成，请检查新目录 {target}", file=sys.stderr)
        raise
    return target

def main():
    p = argparse.ArgumentParser(description="在新目录创建独立的三维发布工程。默认是无品牌的技术测试件。")
    p.add_argument("directory", type=Path)
    p.add_argument("--title", help="页面标题，默认使用测试件或示例标题")
    p.add_argument("--example", choices=sorted(EXAMPLES), help="仅为学习或测试显式复制某个示例")
    p.add_argument("--core-only", action="store_true", help="仅复制可选 ES 模块，适合现有工程")
    a = p.parse_args()
    try:
        dest = create(a.directory, a.title, a.example, a.core_only)
    except (OSError, ValueError, KeyError) as e:
        p.error(str(e))
    print(dest)
    if a.core_only:
        print("已复制运行时模块。按需 import，Three.js 适配器使用 three@0.180.0。")
    else:
        print("在新目录执行 pnpm install --frozen-lockfile 和 pnpm run dev")
        print("创作区在 piece/，验收区在 verify/。运行 node tools/run.mjs help 查看命令。")

if __name__ == "__main__":
    main()
