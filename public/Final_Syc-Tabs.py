import os
import re

PUBLIC_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "public")

TABS = [
    ("index.html", "Home"),
    ("cv.html", "MUN CV"),
    ("achievements.html", "Achievements"),
    ("certifications.html", "Certifications"),
    ("lors.html", "LORs"),
    ("muns.html", "MUNs"),
    ("projects.html", "Projects"),
    ("graphics.html", "Graphics"),
    ("music.html", "Music"),
    ("results.html", "Results"),
    ("family.html", "My Real Family"),
    ("secret.html", "Secret Vault"),
]

NAV_PATTERN = re.compile(
    r'(<div\s+class="nav-links"[^>]*>)(.*?)(</div>)',
    re.DOTALL | re.IGNORECASE
)
CSS_VER_PATTERN = re.compile(r'style\.css\?v=[0-9.]+')

def build_nav_html(current_file):
    lines = ["\n"]
    for href, label in TABS:
        active_attr = ' class="active"' if href.lower() == current_file.lower() else ""
        lines.append(f'            <a href="{href}"{active_attr}>{label}</a>\n')
    lines.append("        ")
    return "".join(lines)

def sync_all():
    if not os.path.isdir(PUBLIC_DIR):
        print(f"[ERROR] Could not find folder: {PUBLIC_DIR}")
        return

    updated = 0
    for fname in sorted(os.listdir(PUBLIC_DIR)):
        if not fname.lower().endswith(".html"):
            continue
        fpath = os.path.join(PUBLIC_DIR, fname)
        with open(fpath, "r", encoding="utf-8") as f:
            content = f.read()

        new_content = CSS_VER_PATTERN.sub("style.css?v=5.0", content)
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

    print(f"\nDone! Synced {updated} file(s) to v5.0.")

if __name__ == "__main__":
    print("=== YashWebsite Tab & Theme Auto-Sync ===\n")
    sync_all()
