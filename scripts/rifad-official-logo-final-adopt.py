"""Promote unified horizontal lockup to official brand assets + symbol icons."""
from __future__ import annotations

import hashlib
import json
import shutil
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
BRAND = ROOT / "public/assets/brand"
AUDIT = ROOT / "docs/audit/remediation/rifad-official-logo-final-adoption"
TRIAL_MASTER = BRAND / "trial/rifad-logo-unified-trimmed.png"


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


img = Image.open(TRIAL_MASTER).convert("RGBA")
master_out = BRAND / "rifad-official-logo-master.png"
shutil.copyfile(TRIAL_MASTER, master_out)
tw, th = img.size

for max_w in (640, 512, 384, 256, 128):
    scale = min(1.0, max_w / tw)
    nw, nh = max(1, int(tw * scale)), max(1, int(th * scale))
    resized = img.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (nw, nh), (0, 0, 0, 0))
    canvas.paste(resized, (0, 0), resized)
    base = f"rifad-official-logo-{max_w}"
    canvas.save(BRAND / f"{base}.png", optimize=True)
    canvas.save(BRAND / f"{base}.webp", "WEBP", lossless=True, quality=92)

symbol_crop = img.crop((1060, 0, min(tw, 1700), th))
symbol_trim = symbol_crop.crop(symbol_crop.getbbox()) if symbol_crop.getbbox() else symbol_crop
symbol_trim.save(BRAND / "rifad-official-symbol-master.png", optimize=True)
sw, sh = symbol_trim.size
side = max(sw, sh)
square = Image.new("RGBA", (side, side), (0, 0, 0, 0))
square.paste(symbol_trim, ((side - sw) // 2, (side - sh) // 2), symbol_trim)

for size in (128, 256):
    out = square.resize((size, size), Image.Resampling.LANCZOS)
    name = f"rifad-official-symbol-{size}"
    out.save(BRAND / f"{name}.png", optimize=True)
    out.save(BRAND / f"{name}.webp", "WEBP", lossless=True, quality=92)

for size, name in (
    (16, "favicon-16"),
    (32, "favicon-32"),
    (180, "apple-touch-icon-180"),
    (512, "pwa-512"),
):
    square.resize((size, size), Image.Resampling.LANCZOS).save(BRAND / f"{name}.png", optimize=True)

checksums = {}
for f in sorted(BRAND.iterdir()):
    if f.suffix in (".png", ".webp"):
        checksums[f.name] = sha256(f)

report = {
    "ok": True,
    "promotedFrom": str(TRIAL_MASTER.relative_to(ROOT)),
    "master": {"width": tw, "height": th, "aspect": round(tw / th, 4), "sha256": sha256(master_out)},
    "symbolMaster": {"sha256": sha256(BRAND / "rifad-official-symbol-master.png")},
    "checksums": checksums,
}
AUDIT.mkdir(parents=True, exist_ok=True)
(AUDIT / "MASTER_CHECKSUM.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
print(json.dumps({"ok": True, "master": report["master"]}, indent=2))