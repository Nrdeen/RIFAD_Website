"""Alpha-trim and export unified header lockup (preserve aspect ratio)."""
from __future__ import annotations

import json
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
source = ROOT / "public/assets/brand/trial/rifad-logo-unified-trial-source.png"
out_dir = ROOT / "public/assets/brand/trial"
audit = ROOT / "docs/audit/remediation/rifad-logo-unified-visual-trial"

img = Image.open(source).convert("RGBA")
trimmed = img.crop(img.getbbox()) if img.getbbox() else img
trimmed.save(out_dir / "rifad-logo-unified-trimmed.png", optimize=True)

tw, th = trimmed.size
for max_w in (640, 512, 384, 256):
    scale = min(1.0, max_w / tw)
    nw, nh = max(1, int(tw * scale)), max(1, int(th * scale))
    resized = trimmed.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (nw, nh), (0, 0, 0, 0))
    canvas.paste(resized, (0, 0), resized)
    canvas.save(out_dir / f"rifad-logo-unified-{max_w}.png", optimize=True)
    canvas.save(out_dir / f"rifad-logo-unified-{max_w}.webp", "WEBP", lossless=True, quality=92)

report = {
    "ok": True,
    "source": {"width": img.width, "height": img.height},
    "trimmed": {"width": tw, "height": th, "aspect": round(tw / th, 4)},
}
audit.mkdir(parents=True, exist_ok=True)
(audit / "01_IMAGE_PROCESSING.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
print(json.dumps(report, indent=2))