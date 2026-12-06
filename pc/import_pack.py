"""Import an Asterra Pocket pack (zip made on the phone) onto the PC.

- Everything is unpacked to  D:/romhack/pocket/<pack name>/
- The sprites are also copied to D:/romhack/art/pocket/ so Pixel Studio can open them.
Usage: double-click "Import Pocket Pack.bat" (asks for the file) or: python import_pack.py pack.zip
"""
import json, shutil, sys, zipfile
from pathlib import Path

ROOT = Path("D:/romhack")
OUT = ROOT / "pocket"
ART = ROOT / "art" / "pocket"


def pick_file():
    try:
        import tkinter as tk
        from tkinter import filedialog
        tk.Tk().withdraw()
        return filedialog.askopenfilename(title="Choose your Asterra pack", filetypes=[("Asterra pack", "*.zip")])
    except Exception:
        return input("Drag the pack file here and press Enter: ").strip('" ')


def main():
    src = sys.argv[1] if len(sys.argv) > 1 else pick_file()
    if not src:
        print("No file chosen."); return
    src = Path(src)
    with zipfile.ZipFile(src) as z:
        if "project.json" not in z.namelist():
            print("That zip is not an Asterra Pocket pack."); return
        dest = OUT / src.stem
        if dest.exists():
            shutil.rmtree(dest)
        z.extractall(dest)
    ART.mkdir(parents=True, exist_ok=True)
    pngs = list((dest / "art").glob("*.png"))
    for p in pngs:
        shutil.copy2(p, ART / p.name)
        pal = p.with_suffix(".pal")
        if pal.exists():
            shutil.copy2(pal, ART / pal.name)
    mons = sorted((dest / "pokemon").glob("*.json"))
    print(f"\nImported {src.name}")
    print(f"  {len(pngs)} drawings  -> {ART}")
    print(f"  {len(mons)} Pokemon   -> {dest / 'pokemon'}")
    for m in mons:
        d = json.loads(m.read_text(encoding="utf-8"))
        print(f"     #{d['number']:03d} {d['name'] or '(no name)'}  {'/'.join(d['types'])}")
    print(f"\nEverything is in {dest}")


if __name__ == "__main__":
    main()
    if len(sys.argv) <= 1:
        input("\nPress Enter to close.")
