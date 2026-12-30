#!/usr/bin/env python3
"""
generate_thumbs.py — Privacy-Safe Public Thumbnail Generator
------------------------------------------------------------
Generates 300x300 HD .webp previews in public/thumbs/ ONLY for public
portfolio images. Explicitly skips private folders (Special/, SS/, Family/,
Private/) and private filename patterns, auto-rotates EXIF phone photos,
detects basename collisions, and removes orphaned/private thumbnails.

Run from YashWebsite/ or YashWebsite/public/:
    python generate_thumbs.py
"""

import os
from pathlib import Path
from PIL import Image, ImageOps

SCRIPT_DIR = Path(__file__).resolve().parent
PUBLIC_DIR = SCRIPT_DIR if SCRIPT_DIR.name.lower() == "public" else (SCRIPT_DIR / "public")
THUMB_DIR = PUBLIC_DIR / "thumbs"

SUPPORTED_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}
SKIP_DIRS = {
    "thumbs", ".git", "special", "ss", "family", "private",
    "node_modules", "__pycache__", "_archive_scripts"
}
PRIVATE_NAME_TOKENS = (
    "trashed-", "bdaymom", "1111", "anniversary", "cutu", "cutie",
    "her bday", "nakali", "hasi wala", "special story", "home sweet home",
    "voucher", "postcard", "commitment", "100 days", "9 months", "queen"
)


def is_private_filename(name: str) -> bool:
    low = name.lower()
    return any(tok in low for tok in PRIVATE_NAME_TOKENS)


def main():
    if not PUBLIC_DIR.is_dir():
        print(f"[ERROR] Public folder not found: {PUBLIC_DIR}")
        return

    THUMB_DIR.mkdir(parents=True, exist_ok=True)
    created = 0
    expected_thumbs = set()
    seen_stems = {}

    for root, dirs, files in os.walk(PUBLIC_DIR):
        dirs[:] = [d for d in dirs if d.lower() not in SKIP_DIRS]
        for fname in sorted(files):
            ext = Path(fname).suffix.lower()
            if ext not in SUPPORTED_EXTS or fname.startswith("."):
                continue
            if is_private_filename(fname):
                print(f"[SKIPPED PRIVATE] {fname}")
                continue

            src_path = Path(root) / fname
            stem = src_path.stem
            stem_key = stem.lower()

            # Collision protection: namespace subfolder images if stem already taken
            if stem_key in seen_stems:
                rel_parent = src_path.parent.relative_to(PUBLIC_DIR).as_posix().replace("/", "_")
                out_name = f"{rel_parent}__{stem}.webp"
                print(f"[COLLISION SAFE] {src_path.relative_to(PUBLIC_DIR)} -> thumbs/{out_name}")
            else:
                seen_stems[stem_key] = src_path
                out_name = f"{stem}.webp"

            expected_thumbs.add(out_name.lower())
            dest_path = THUMB_DIR / out_name
            if dest_path.exists() and dest_path.stat().st_mtime >= src_path.stat().st_mtime:
                continue

            try:
                with Image.open(src_path) as img:
                    img = ImageOps.exif_transpose(img).convert("RGB")
                    w, h = img.size
                    min_dim = min(w, h)
                    left = (w - min_dim) // 2
                    top = (h - min_dim) // 2
                    img = img.crop((left, top, left + min_dim, top + min_dim))
                    img = img.resize((300, 300), Image.Resampling.LANCZOS)
                    img.save(dest_path, "WEBP", quality=85, method=6)
                    created += 1
                    print(f"[CREATED 300x300] thumbs/{out_name}")
            except Exception as e:
                print(f"[SKIPPED ERROR] {fname}: {e}")

    # Prune orphaned or previously leaked private thumbnails
    removed = 0
    for thumb_file in sorted(THUMB_DIR.glob("*.webp")):
        if thumb_file.name.lower() not in expected_thumbs or is_private_filename(thumb_file.name):
            thumb_file.unlink()
            removed += 1
            print(f"[PRUNED ORPHAN/PRIVATE] thumbs/{thumb_file.name}")

    print(f"\nDone! Created {created} new thumbnail(s), pruned {removed} orphan/private thumbnail(s).")


if __name__ == "__main__":
    main()
