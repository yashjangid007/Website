#!/usr/bin/env python3
"""
sync_tabs.py — Canonical Public Theme Sync & Privacy-Safe Asset Indexer
-----------------------------------------------------------------------
Syncs public HTML pages to public.css?v=1.1 and builds public/asset_index.json
while strictly excluding all private/standalone pages, folders, orphaned thumbs,
and personal media files.

Run from YashWebsite/ or YashWebsite/public/:
    python sync_tabs.py
"""

import json
import os
import re

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if os.path.basename(SCRIPT_DIR).lower() == "public":
    PUBLIC_DIR = SCRIPT_DIR
else:
    PUBLIC_DIR = os.path.join(SCRIPT_DIR, "public")

ASSET_INDEX_PATH = os.path.join(PUBLIC_DIR, "asset_index.json")
CSS_TARGET = "public.css?v=1.1"

PRIVATE_FILES = {
    "family.html",
    "secret.html",
    "mu.html",
    "study.html",
    "studyplanm.html",
    "ranjana.html",
    "404.html",
}

TABS = [
    ("index.html", "Home"),
    ("projects.html", "Projects"),
    ("cv.html", "Resume & CV"),
    ("achievements.html", "Achievements"),
    ("certifications.html", "Certifications"),
    ("lors.html", "LORs"),
    ("muns.html", "MUNs"),
    ("graphics.html", "Graphics"),
    ("music.html", "Music"),
    ("results.html", "Results"),
]

NAV_PATTERN = re.compile(
    r'(<div\s+class="nav-links"[^>]*>)(.*?)(</div>)',
    re.DOTALL | re.IGNORECASE,
)
CSS_LINK_PATTERN = re.compile(r'(style|public)\.css\?v=[0-9.]+')

SKIP_DIRS = {
    ".git", "__pycache__", "node_modules", "special",
    "ss", "family", "private", "_archive_scripts"
}
SKIP_EXTS = {".html", ".htm", ".css", ".js", ".json", ".py", ".bat", ".ps1", ".txt", ".xml", ".md"}

PRIVATE_ASSET_TOKENS = (
    "trashed-",
    "pvt song",
    "whatsapp video 2026-12-12 at 11.09.42 pm",
    "bdaymom",
    "1111 message",
    "1111-2",
    "2nd anniversary",
    "6th anniversary",
    "9 months",
    "100 days",
    "cutu",
    "cutie",
    "her bday",
    "nakali wedding",
    "hasi wala",
    "special story",
    "home sweet home",
    "commitment",
    "voucher",
    "postcard",
    "queen.webp",
    "heart.webp",
)


def is_private_asset(rel_path: str) -> bool:
    low = rel_path.lower()
    return any(tok in low for tok in PRIVATE_ASSET_TOKENS)


def build_nav_html(current_file: str) -> str:
    lines = ["\n"]
    for href, label in TABS:
        active_attr = ' class="active"' if href.lower() == current_file.lower() else ""
        lines.append(f'            <a href="{href}"{active_attr}>{label}</a>\n')
    lines.append("        ")
    return "".join(lines)


def generate_asset_index():
    non_thumb_files = []
    thumb_files = []

    for dirpath, dirnames, filenames in os.walk(PUBLIC_DIR):
        dirnames[:] = [d for d in dirnames if d.lower() not in SKIP_DIRS]
        for fname in filenames:
            ext = os.path.splitext(fname)[1].lower()
            if ext in SKIP_EXTS or fname.startswith("."):
                continue
            full = os.path.join(dirpath, fname)
            rel = os.path.relpath(full, PUBLIC_DIR).replace("\\", "/")
            if is_private_asset(rel):
                continue
            if rel.lower().startswith("thumbs/"):
                thumb_files.append(rel)
            else:
                non_thumb_files.append(rel)

    # Only index thumbnails that correspond to an actual public source file
    public_stems = {
        os.path.splitext(os.path.basename(p))[0].lower()
        for p in non_thumb_files
    }
    valid_thumbs = [
        t for t in thumb_files
        if os.path.splitext(os.path.basename(t))[0].lower() in public_stems
    ]

    files = sorted(non_thumb_files + valid_thumbs, key=lambda s: s.lower())
    with open(ASSET_INDEX_PATH, "w", encoding="utf-8") as f:
        json.dump({"count": len(files), "files": files}, f, indent=2)
        f.write("\n")

    skipped_thumbs = len(thumb_files) - len(valid_thumbs)
    print(f"[INDEXED] {ASSET_INDEX_PATH} ({len(files)} public assets; skipped {skipped_thumbs} orphan/private thumbs)")


def sync_all():
    if not os.path.isdir(PUBLIC_DIR):
        print(f"[ERROR] Could not find folder: {PUBLIC_DIR}")
        return

    updated = 0
    for fname in sorted(os.listdir(PUBLIC_DIR)):
        if not fname.lower().endswith(".html"):
            continue
        if fname.lower() in PRIVATE_FILES:
            print(f"[SKIPPED] {fname} (standalone/private page kept untouched)")
            continue

        fpath = os.path.join(PUBLIC_DIR, fname)
        with open(fpath, "r", encoding="utf-8") as f:
            content = f.read()

        new_content = CSS_LINK_PATTERN.sub(CSS_TARGET, content)
        if NAV_PATTERN.search(new_content):
            new_nav = build_nav_html(fname)
            new_content = NAV_PATTERN.sub(lambda m: m.group(1) + new_nav + m.group(3), new_content, count=1)

        if new_content != content:
            with open(fpath, "w", encoding="utf-8") as f:
                f.write(new_content)
            print(f"[UPDATED] {fname}")
            updated += 1
        else:
            print(f"[OK]      {fname}")

    generate_asset_index()
    print(f"\nDone! Synced {updated} public HTML file(s) to {CSS_TARGET}.")


if __name__ == "__main__":
    print("=== YashWebsite Public Theme Sync & Privacy-Safe Asset Indexer ===\n")
    sync_all()
