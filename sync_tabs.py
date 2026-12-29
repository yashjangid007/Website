import json
import os
import re

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if os.path.basename(SCRIPT_DIR).lower() == "public":
    PUBLIC_DIR = SCRIPT_DIR
else:
    PUBLIC_DIR = os.path.join(SCRIPT_DIR, "public")

ASSET_INDEX_PATH = os.path.join(PUBLIC_DIR, "asset_index.json")

PRIVATE_FILES = {"family.html", "secret.html", "mu.html", "study.html"}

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
    re.DOTALL | re.IGNORECASE
)
CSS_LINK_PATTERN = re.compile(r'(style|public)\.css\?v=[0-9.]+')

SKIP_DIRS = {".git", "__pycache__", "node_modules", "special"}
SKIP_EXTS = {".html", ".htm", ".css", ".js", ".json", ".py", ".bat", ".ps1"}


def build_nav_html(current_file):
    lines = ["\n"]
    for href, label in TABS:
        active_attr = ' class="active"' if href.lower() == current_file.lower() else ""
        lines.append(f'            <a href="{href}"{active_attr}>{label}</a>\n')
    lines.append("        ")
    return "".join(lines)


def generate_asset_index():
    files = []
    for dirpath, dirnames, filenames in os.walk(PUBLIC_DIR):
        dirnames[:] = [d for d in dirnames if d.lower() not in SKIP_DIRS]
        for fname in filenames:
            ext = os.path.splitext(fname)[1].lower()
            if ext in SKIP_EXTS or fname.startswith("."):
                continue
            full = os.path.join(dirpath, fname)
            rel = os.path.relpath(full, PUBLIC_DIR).replace("\\", "/")
            files.append(rel)

    files.sort(key=lambda s: s.lower())
    with open(ASSET_INDEX_PATH, "w", encoding="utf-8") as f:
        json.dump({"count": len(files), "files": files}, f, indent=2)
    print(f"[INDEXED] {ASSET_INDEX_PATH} ({len(files)} media/document files across all subfolders)")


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

        new_content = CSS_LINK_PATTERN.sub("public.css?v=1.0", content)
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
    print(f"\nDone! Synced {updated} public HTML file(s) to public.css?v=1.0.")


if __name__ == "__main__":
    print("=== YashWebsite Public Theme Sync & Recursive Asset Indexer ===\n")
    sync_all()
