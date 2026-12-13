#!/usr/bin/env python3
"""Build the kit's WebP stickers from the approved Ghosty PNG originals.

usage: kit-gen-stickers.py <dir with the original PNGs> <kit dir>

The originals (512 or 1024 px) are far larger than they are ever drawn, which made the
WebUI slow to open on phones. Two sizes are written, colours untouched (no tint):
  stickers/<name>.webp     400 px, hero and brand (drawn at most 142 CSS px)
  stickers/bg/<name>.webp  192 px, faint background pattern (drawn at most 66 CSS px)
"""
import os
import sys

from PIL import Image

PATTERN = ['s1-01', 's2-04', 's1-14', 'u01', 's4-06', 's1-02', 's5-14', 's3-01', 'single-flower',
           's5-02', 's2-03', 's1-07', 'u04', 's1-03', 'single-hearts', 's4-02', 's5-04', 's2-02']


def save(im, size, path):
    im.resize((size, size), Image.LANCZOS).save(path, 'WEBP', quality=90, alpha_quality=100, method=6)


def main(src, kit):
    out = os.path.join(kit, 'stickers')
    os.makedirs(os.path.join(out, 'bg'), exist_ok=True)
    for name in sorted(os.listdir(src)):
        if not name.endswith('.png'):
            continue
        base = name[:-4]
        im = Image.open(os.path.join(src, name)).convert('RGBA')
        save(im, 400, os.path.join(out, base + '.webp'))
        if base in PATTERN:
            save(im, 192, os.path.join(out, 'bg', base + '.webp'))


if __name__ == '__main__':
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
