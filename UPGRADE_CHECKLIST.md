# YashWebsite v3 — Deployment & Upgrade Checklist

Everything in this archive is verified and ready to drop straight into your `YashWebsite/` project folder. Follow these 4 quick steps on your PC to go live.

---

## 1. Extract & Merge Into Your Local Project
1. Back up your current `YashWebsite/` folder (just in case).
2. Extract `YashWebsite_v3_Complete.zip` into your `YashWebsite/` folder, allowing it to overwrite the updated HTML, JS, CSS, JSON, `firebase.json`, `firestore.rules`, and scripts.
3. Keep all your existing local media folders intact (`public/Audios/`, `public/Certs/`, `public/Graphics/`, `public/Projects/`, `public/yash.jpg`, etc.).

## 2. Clean Up / Relocate Private Media (Optional but Recommended)
- Move the 21 family photos from `public/Images/` into your private GitHub Media repo (or a non-indexed folder) and update their Firestore entries if you haven't already.
- Confirm your `121226` recitation video path resolves cleanly from `public/Special/121226.html`.
- Run `python sync_tabs.py` from `YashWebsite/` to refresh `public/asset_index.json` (automatically excludes `/Special/`, `family.html`, `secret.html`, and private assets).

## 3. Rebuild & Encrypt the 205K Archive (`ch_01.json` – `ch_22.json`)
Your 4 summary files (`manifest.json`, `wrapped.json`, `story_mode.json`, `unassigned.json`) already have verified `.json.enc` envelopes inside `public/Special/data/`. To apply the DST timestamp fix, late-night % fix, and encrypt all 22 chapter files too:

```bash
# Optional: set your WhatsApp filename filter if your export doesn't include "tanvi"
set WA_CHAT_FILTER=63779 11481

python _archive_scripts/build_module1.py
python _archive_scripts/build_module2.py
python _archive_scripts/build_module3.py

# Encrypt ALL JSON files in public/Special/data/ with AES-256-GCM (key = 2705)
# and delete raw plaintext .json files before deploying:
python _archive_scripts/encrypt_archive.py --delete-plain
```

> **How decryption works seamlessly:** When you unlock the Private Hub inside `family.html` with PIN `2705`, `family.html` caches the key in `sessionStorage` (`sp_archive_key`). Every page in `/Special/` uses `special-guard.js` + Web Crypto API (PBKDF2-SHA256, 200,000 iterations + AES-256-GCM) to decrypt `.json.enc` automatically on the fly—zero extra prompts. Clicking **Lock** wipes `sessionStorage`, signs out of Firebase Auth, and redirects to `../index.html`.

## 4. Deploy Hosting + Hardened Firestore Rules
```bash
firebase deploy --only firestore:rules,hosting
```

### Quick Smoke-Test After Deploying
- [ ] Public site (`/`), `/projects.html`, `/cv.html`, `/sitemap.xml`, `/robots.txt` load cleanly with zero console errors.
- [ ] Visiting `/Special/first_five_months.html` directly in an incognito tab shows the **Restricted Sanctuary** shield and blocks data until unlocked via `family.html`.
- [ ] Unlocking `family.html` → Private Hub (`2705`) → opening Module 01, 02, 03, and Chapter One decrypts seamlessly, and clicking **← Private Archive** returns to the unlocked hub (`?hub=1`).
- [ ] Clicking **Send Test Push** inside `secret.html` or pinging from `family.html` / `1111_special.html` delivers directly to `https://ntfy.sh/Yash-jangidwebapp`.
- [ ] Clicking **Lock** on any `/Special/` page immediately signs out of Firebase Auth and redirects to `index.html`.
