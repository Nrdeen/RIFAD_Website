"""Trim alpha padding and emit trial PNG sizes (no frames; transparent background)."""
from __future__ import annotations

import json
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
source = ROOT / "public/assets/brand/trial/rifad-logo-trial-source.png"
out_dir = ROOT / "public/assets/brand/trial"
audit_dir = ROOT / "docs/audit/remediation/rifad-logo-visual-trial"

img = Image.open(source).convert("RGBA")
trimmed = img.crop(img.getbbox()) if img.getbbox() else img
master_out = out_dir / "rifad-logo-trial-master-trimmed.png"
trimmed.save(master_out, optimize=True)

for size in (512, 256, 128):
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    layer = trimmed.copy()
    layer.thumbnail((size, size), Image.Resampling.LANCZOS)
    ox = (size - layer.width) // 2
    oy = (size - layer.height) // 2
    canvas.paste(layer, (ox, oy), layer)
    canvas.save(out_dir / f"rifad-logo-trial-{size}.png", optimize=True)
    canvas.save(out_dir / f"rifad-logo-trial-{size}.webp", "WEBP", lossless=True, quality=92)

report = {
    "ok": True,
    "source": {"width": img.width, "height": img.height},
    "trimmed": {"width": trimmed.width, "height": trimmed.height},
    "outputs": sorted(p.name for p in out_dir.glob("rifad-logo-trial-*.png")),
}
audit_dir.mkdir(parents=True, exist_ok=True)
(audit_dir / "01_IMAGE_PROCESSING.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
print(json.dumps(report, indent=2))