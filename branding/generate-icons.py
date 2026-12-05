#!/usr/bin/env python3
"""Regenerate every replacement icon from src/*.svg.

Usage: python3 generate-icons.py <path-to-t3code-checkout>
Needs rsvg-convert and ImageMagick. Output goes to files/, mirroring the
upstream paths, and is committed so the CI build needs no image tools.
"""
import pathlib, subprocess, sys, tempfile
from PIL import Image

upstream = pathlib.Path(sys.argv[1])
here = pathlib.Path(__file__).parent
out = here / "files"
src_full, src_mac = here / "src/icon-full.svg", here / "src/icon-macos.svg"
targets = sorted(
    [p for d in ("assets/prod", "assets/nightly", "assets/dev") for p in (upstream / d).glob("*") if p.suffix in (".png", ".ico")]
    + [p for p in (upstream / "apps/web/public").glob("*") if p.suffix in (".png", ".ico")]
)

def render(svg, size, dest):
    subprocess.run(["rsvg-convert", "-w", str(size), "-h", str(size), str(svg), "-o", str(dest)], check=True)

with tempfile.TemporaryDirectory() as tmp:
    for target in targets:
        rel = target.relative_to(upstream)
        dest = out / rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        svg = src_mac if "macos" in target.name else src_full
        if target.suffix == ".png":
            render(svg, Image.open(target).size[0], dest)
        else:
            sizes = [16, 24, 32, 48, 64, 128, 256]
            pngs = []
            for s in sizes:
                p = pathlib.Path(tmp) / f"{s}.png"
                render(svg, s, p)
                pngs.append(str(p))
            subprocess.run(["convert", *pngs, str(dest)], check=True)
        print(rel)
