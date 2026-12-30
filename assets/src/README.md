# Brand assets

Everything here is gitignored on purpose: the mark is not settled, and nothing
leaves this directory for git until it is. Code included.

## Layout

- `workflow-supervisor-mark.svg` / `-mark-dark.svg` — the mark alone, 32×32.
- `workflow-supervisor-logo.svg` / `-logo-dark.svg` — lockup, mark plus the
  `workflow-supervisor` wordmark, 272×32.
- `social-preview.svg` / `.png` — 1280×640 GitHub social card.
- `src/` — the generator that produces all of the above.

## Regenerating

```sh
cd assets/src
./fetch-fonts.sh                                  # once, needs network
uv venv .venv && uv pip install fonttools brotli   # once
.venv/bin/python build.py
```

`build.py` writes every asset into `assets/` and needs `rsvg-convert`
(Homebrew `librsvg`) for the PNG. It always writes all of them, so there is no
way to update the mark and leave the card stale.

## Why the fonts are not in the repo

All text is converted to outlines at build time, so the shipped SVGs carry no
font dependency. OpenMono is Anomaly's brand face, taken from opencode.ai for
the wordmark; Inter is SIL OFL. `fetch-fonts.sh` pulls both into `.fonts/`
rather than committing them.

## The mark

A square aperture with a solid square rotated 45° inside it: the work as the
builder produced it, and the same work as the reviewer reads it. Geometry lives
in `mark.py` and nowhere else — the SVG files are build output.

Palette follows the OpenCode brand guide: one ink per background
(`#1F1F1F` light, `#EEEEEE` dark), the dark-theme grey ramp for the card,
square corners, hairlines instead of boxes, no gradients or glows.
