#!/usr/bin/env python3
"""
change_pin.py — Interactive 4-Digit Wax Seal PIN Manager for friends.html
-------------------------------------------------------------------------
Run from YashWebsite/ or YashWebsite/public/:
    python change_pin.py
"""

import base64
import hashlib
import json
import os
import re
import sys

SALT = "yj-ny2027-friends-v1:"
RECIPIENTS_RE = re.compile(r"(const RECIPIENTS = )(\[.*?\])(;)", re.DOTALL)


def sha256_bytes(text: str) -> bytes:
    return hashlib.sha256(text.encode("utf-8")).digest()


def sha256_hex(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def xor_keystream(rec_id: str, pin: str, data: bytes) -> bytes:
    out = bytearray(len(data))
    pos = 0
    counter = 0
    while pos < len(data):
        block = sha256_bytes(f"{SALT}enc:{rec_id}:{pin}:{counter}")
        chunk_len = min(len(block), len(data) - pos)
        for i in range(chunk_len):
            out[pos + i] = data[pos + i] ^ block[i]
        pos += chunk_len
        counter += 1
    return bytes(out)


def find_friends_html() -> str:
    if len(sys.argv) > 1 and os.path.isfile(sys.argv[1]):
        return sys.argv[1]

    script_dir = os.path.dirname(os.path.abspath(__file__))
    candidates = [
        os.path.join(os.getcwd(), "public", "friends.html"),
        os.path.join(os.getcwd(), "friends.html"),
        os.path.join(script_dir, "public", "friends.html"),
        os.path.join(script_dir, "friends.html"),
    ]
    for path in candidates:
        if os.path.isfile(path):
            return path

    print("[ERROR] Could not find public/friends.html or friends.html.")
    custom = input("Enter full path to friends.html (or press Enter to quit): ").strip().strip('"')
    if custom and os.path.isfile(custom):
        return custom
    sys.exit(1)


def load_html_and_recipients(html_path: str):
    with open(html_path, "r", encoding="utf-8") as f:
        html = f.read()
    match = RECIPIENTS_RE.search(html)
    if not match:
        print(f"[ERROR] Could not locate 'const RECIPIENTS = [...];' inside {html_path}")
        sys.exit(1)
    recs = json.loads(match.group(2))
    return html, match, recs


def save_recipients(html_path: str, html: str, match: re.Match, recs: list):
    updated_json = json.dumps(recs, ensure_ascii=False, indent=6)
    updated_html = html[:match.start(2)] + updated_json + html[match.end(2):]
    tmp_path = html_path + ".tmp"
    with open(tmp_path, "w", encoding="utf-8") as f:
        f.write(updated_html)
    os.replace(tmp_path, html_path)


def prompt_4_digits(prompt_text: str):
    while True:
        val = input(prompt_text).strip()
        if val.lower() in ("q", "cancel", "back"):
            return None
        if re.fullmatch(r"\d{4}", val):
            return val
        print("  [!] PIN must be exactly 4 digits (0-9). Type 'back' to cancel.")


def main():
    html_path = find_friends_html()
    changed_count = 0

    print("\n====================================================")
    print("   YashWebsite — New Year 2027 Wax Seal PIN Tool")
    print("====================================================")
    print(f"File: {html_path}\n")

    while True:
        html, match, recs = load_html_and_recipients(html_path)

        print("Select which friend's PIN you want to change:")
        for idx, rec in enumerate(recs, start=1):
            print(f"  [{idx}] {rec['name']}  ({rec['id']})")
        print("  [0] Exit\n")

        choice = input("Enter number (0-{}): ".format(len(recs))).strip()
        if choice in ("0", "q", "quit", "exit", ""):
            break

        if not choice.isdigit() or not (1 <= int(choice) <= len(recs)):
            print("  [!] Invalid selection. Please enter a number from the list.\n")
            continue

        rec = recs[int(choice) - 1]
        rec_id = rec["id"]
        print(f"\n--- Changing PIN for: {rec['name']} ({rec_id}) ---")

        # 1. Verify current PIN & decrypt letter
        old_pin = None
        plain_bytes = None
        letter_obj = None
        while True:
            old_pin = prompt_4_digits("Enter CURRENT 4-digit PIN (or 'back'): ")
            if old_pin is None:
                print("  Cancelled.\n")
                break
            if sha256_hex(f"{SALT}{rec_id}:{old_pin}") != rec["pinHash"]:
                print("  [!] Incorrect current PIN. Try again.")
                continue
            try:
                raw_enc = base64.b64decode(rec["encryptedLetter"])
                plain_bytes = xor_keystream(rec_id, old_pin, raw_enc)
                letter_obj = json.loads(plain_bytes.decode("utf-8"))
                break
            except Exception as exc:
                print(f"  [!] Decryption error: {exc}")
                old_pin = None
                break

        if old_pin is None or plain_bytes is None:
            continue

        # 2. Prompt & confirm new PIN
        new_pin = prompt_4_digits("Enter NEW 4-digit PIN (or 'back'): ")
        if new_pin is None:
            print("  Cancelled.\n")
            continue

        confirm_pin = prompt_4_digits("Confirm NEW 4-digit PIN: ")
        if confirm_pin is None:
            print("  Cancelled.\n")
            continue
        if new_pin != confirm_pin:
            print("  [!] PINs did not match. Nothing was changed.\n")
            continue

        # 3. Re-encrypt & verify round-trip before saving
        new_hash = sha256_hex(f"{SALT}{rec_id}:{new_pin}")
        new_enc = base64.b64encode(xor_keystream(rec_id, new_pin, plain_bytes)).decode("ascii")

        check_plain = xor_keystream(rec_id, new_pin, base64.b64decode(new_enc))
        if json.loads(check_plain.decode("utf-8")) != letter_obj:
            print("  [ERROR] Verification failed — file left untouched.\n")
            continue

        rec["pinHash"] = new_hash
        rec["encryptedLetter"] = new_enc
        save_recipients(html_path, html, match, recs)
        changed_count += 1
        print(f"  [SUCCESS] {rec['name']}'s PIN updated to {new_pin} and verified!\n")

    print("\n----------------------------------------------------")
    if changed_count > 0:
        print(f"Updated {changed_count} PIN(s) in {html_path}.")
        print("Next step: run `firebase deploy --only hosting` to go live!")
    else:
        print("No changes made.")
    print("----------------------------------------------------")


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\nExited.")
