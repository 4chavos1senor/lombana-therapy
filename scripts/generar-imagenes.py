"""Generar WebP de recursos públicos locales; nunca descargar URLs."""
import json
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
CAT = json.loads((ROOT / "scripts/imagenes-catalogo.json").read_text(encoding="utf-8"))
OUT = ROOT / "assets/optimized"

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for slug in CAT["slugs"]:
        source = ROOT / "assets/img" / (slug + ".jpg")
        with Image.open(source) as raw:
            im = ImageOps.exif_transpose(raw).convert("RGB")
            for width in CAT["anchos"]:
                variant = im.copy()
                variant.thumbnail((width, max(1, round(im.height * width / im.width))), Image.Resampling.LANCZOS)
                dest = OUT / f"{slug}-{width}.webp"
                tmp = dest.with_suffix(".tmp")
                variant.save(tmp, format="WEBP", quality=78, method=4)
                tmp.replace(dest)
                print(f"{slug} {width}: {source.stat().st_size} -> {dest.stat().st_size} bytes")

if __name__ == "__main__":
    main()
