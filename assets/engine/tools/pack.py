"""Package only this build's public files, and optionally an independent source snapshot."""
import argparse
import hashlib
import json
import re
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]
SOURCES = ["PRODUCT-SHOWCASE-LICENSE.txt", "package.json", "project.json", "pnpm-lock.yaml", "pnpm-workspace.yaml", ".gitignore", "WORKFLOW.md"]
FOLDERS = ["engine", "tools", "test", "piece", "verify"]
SKIP = {"dist", "node_modules", "__pycache__", "out", "private", "raw", "secrets"}
EXTENSIONS = ".js .mjs .cjs .ts .tsx .jsx .py .md .txt .css .html .json .png .jpg .jpeg .webp .gif .avif .svg .ico .ttf .woff .woff2 .otf .bin .glb .hdr .ktx2 .mp3 .mp4 .wav .webm .aac .glsl .frag .vert .wgsl .wasm .csv".split()

def digest(data):
    return hashlib.sha256(data).hexdigest()

def read(path):
    p = ROOT / path
    if p.resolve() != p or ROOT not in p.parents or not p.is_file():
        raise ValueError(f"Unsafe file {path}")
    return p.read_bytes()

def write(folder, name, data):
    path = folder / name
    if path.resolve() != path:
        raise ValueError(f"Unexpected link {name}")
    if path.exists():
        if digest(path.read_bytes()) != digest(data):
            raise ValueError(f"Existing file differs, move it aside first: {path}")
        return
    with path.open("xb") as f:
        f.write(data)

def archive(folder, name, items):
    from io import BytesIO
    buf = BytesIO()
    with ZipFile(buf, mode="w", compression=ZIP_DEFLATED) as z:
        for key, data in sorted(items.items()):
            info = ZipInfo(key, (2025, 1, 1, 0, 0, 0))
            info.compress_type = ZIP_DEFLATED
            info.external_attr = 0o100644 << 16
            z.writestr(info, data)
    with ZipFile(buf) as z:
        if z.testzip() or set(z.namelist()) != set(items) or any(digest(z.read(k)) != digest(v) for k, v in items.items()):
            raise ValueError(f"Archive failed verification: {name}")
    data = buf.getvalue()
    write(folder, name, data)
    return digest(data)

def package(identity, include_source, web_only):
    if not re.fullmatch("[a-f0-9]{16}", identity):
        raise ValueError("Invalid release ID")
    base = Path("dist") / identity
    manifest = json.loads(read(base / ("web-inventory.json" if web_only else "inventory.json")))
    if manifest["id"] != identity:
        raise ValueError("Inventory identity mismatch")
    public = {}
    for item, entry in manifest["inventory"].items():
        if ".." in Path(item).parts or "\\" in item or not (item == "offline.html" or item.startswith("web/")):
            raise ValueError(f"Invalid public path {item}")
        data = read(base / item)
        if digest(data) != entry["sha256"]:
            raise ValueError(f"Hash mismatch {item}")
        public[item] = data
    if "web/index.html" not in public:
        raise ValueError("Missing index.html")
    sources = {}
    if include_source:
        for path in SOURCES:
            if (ROOT / path).is_file():
                sources[path] = read(path)
        for name in FOLDERS:
            for p in sorted((ROOT / name).rglob("*")):
                rel = p.relative_to(ROOT)
                if any(x.startswith(".") or x in SKIP for x in rel.parts):
                    continue
                if p.is_symlink():
                    raise ValueError(f"Unexpected link {p}")
                if p.is_file() and p.suffix.lower() in EXTENSIONS:
                    sources[rel.as_posix()] = read(rel)
    src_id = digest(json.dumps({k:digest(v) for k,v in sources.items()},sort_keys=True).encode())[:12]
    folder = ROOT / "out" / identity / "packs" / (("web-" if web_only else "full-") + (src_id if include_source else "public"))
    if folder.resolve() != folder:
        raise ValueError("Unexpected output link")
    folder.mkdir(parents=True,exist_ok=True)
    hashes = {"web.zip":archive(folder,"web.zip",{k[4:]:v for k,v in public.items() if k.startswith("web/")})}
    if "offline.html" in public:
        write(folder,"offline.html",public["offline.html"])
        hashes["offline.html"] = digest(public["offline.html"])
    if sources:
        hashes["source.zip"] = archive(folder,"source.zip",sources)
        write(folder,"source-files.txt",("\n".join(sorted(sources))+"\n").encode())
    write(folder,"SHA256SUMS",("".join(f"{v}  {k}\n" for k,v in hashes.items())).encode())
    print(f"Verified → {folder.relative_to(ROOT)}/")

if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("id")
    p.add_argument("--source", action="store_true")
    p.add_argument("--web-only", action="store_true")
    args=p.parse_args()
    package(args.id,args.source,args.web_only)
