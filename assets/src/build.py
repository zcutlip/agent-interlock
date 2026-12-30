#!/usr/bin/env python3
"""Build every workflow-supervisor brand asset from one definition.

    python build.py

Writes into the parent directory (assets/):
    workflow-supervisor-mark.svg        the mark alone, light background
    workflow-supervisor-mark-dark.svg   the mark alone, dark background
    workflow-supervisor-logo.svg        lockup: mark + wordmark, light background
    workflow-supervisor-logo-dark.svg   lockup, dark background
    social-preview.svg                  1280x640 GitHub social card
    social-preview.png                  raster of the above (needs rsvg-convert)

Requires fonttools + brotli and the two fonts in .fonts/ (see fetch-fonts.sh).
"""

import shutil
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE.parent
FONTS = HERE / ".fonts"

MONO = str(FONTS / "openmono.woff2")
SANS = str(FONTS / "inter.woff2")

import mark as mark_mod  # noqa: E402
import textpath as tp  # noqa: E402

NAME = "workflow-supervisor"

# ---------------------------------------------------------------- mark + lockup

INK_LIGHT = "#1F1F1F"
INK_DARK = "#EEEEEE"

CAP = 690.0  # OpenMono cap height, font units per 1000 em
UPM = 1000.0
LOCKUP_CAP = 14.0  # cap height in the 32-unit grid
GAP = 9.0


def write_mark(ink: str, name: str) -> None:
    svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32" '
        f'role="img" aria-label="{NAME}">\n'
        f"  <title>{NAME}</title>\n"
        f"  {mark_mod.svg(0, 0, 32, ink)}\n"
        "</svg>\n"
    )
    (OUT / name).write_text(svg)


def write_lockup(ink: str, name: str) -> None:
    size = LOCKUP_CAP * UPM / CAP
    text_w = tp.measure(MONO, NAME, size)
    baseline = 16.0 + LOCKUP_CAP / 2.0
    w = 32.0 + GAP + text_w
    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.2f} 32" '
        f'width="{w:.0f}" height="32" role="img" aria-label="{NAME}">\n'
        f"  <title>{NAME}</title>\n"
        f"  {mark_mod.svg(0, 0, 32, ink)}\n"
        f'  {tp.path(MONO, NAME, size, 32.0 + GAP, baseline, ink)}\n'
        "</svg>\n"
    )
    (OUT / name).write_text(svg)


# --------------------------------------------------------------- social card

BG = "#0C0C0C"
CARD = "#161616"
HAIR = "#242424"
LINE = "#2E2E2E"
MUTED = "#6A6A6A"
BODY = "#AEAEAE"
EMPH = "#DBDBDB"
HEAD = "#FAFAFA"

W, H = 1280, 640
M = 64

HEADLINE = ("Every turn,", "reviewed.")
BODY_LINES = (
    "An independent reviewer judges the work against",
    "your contract before the next turn starts.",
)
ROWS = [
    ("cp_01JQK4ZR7F", "clean", EMPH),
    ("cp_01JQK4ZQ19", "concerns", BODY),
    ("cp_01JQK4ZP03", "insufficient", MUTED),
    ("cp_01JQK4ZN8A", "clean", EMPH),
]
TURN_LOG = [1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 0]


def write_social() -> None:
    out = [f'<rect width="{W}" height="{H}" fill="{BG}"/>']

    # header
    out.append(mark_mod.svg(M, M - 2, 44, HEAD))
    out.append(tp.path(MONO, NAME, 28, M + 57, M + 33, HEAD))
    eyebrow = "INDEPENDENT REVIEWER SUPERVISION"
    ew = tp.measure(MONO, eyebrow, 13, 0.18)
    out.append(tp.path(MONO, eyebrow, 13, W - M - ew, M + 26, MUTED, tracking_em=0.18))
    out.append(f'<line x1="{M}" y1="{M+66}" x2="{W-M}" y2="{M+66}" stroke="{HAIR}" stroke-width="1"/>')

    # headline
    out.append(tp.path(MONO, HEADLINE[0], 80, M, 232, HEAD, tracking_em=-0.02))
    out.append(tp.path(MONO, HEADLINE[1], 80, M, 316, HEAD, tracking_em=-0.02))

    # body
    out.append(tp.path(SANS, BODY_LINES[0], 23, M, 384, BODY))
    out.append(tp.path(SANS, BODY_LINES[1], 23, M, 414, BODY))

    # ledger panel
    px, py, pw, ph = 756, 178, 460, 290
    out.append(f'<rect x="{px}" y="{py}" width="{pw}" height="{ph}" fill="{CARD}"/>')
    out.append(tp.path(MONO, "CHECKPOINTS", 12, px + 26, py + 34, MUTED, tracking_em=0.18))

    ry = py + 74
    for i, (cid, verdict, colour) in enumerate(ROWS):
        if i:
            out.append(
                f'<line x1="{px+26}" y1="{ry-28}" x2="{px+pw-26}" y2="{ry-28}" '
                f'stroke="{HAIR}" stroke-width="1"/>'
            )
        out.append(f'<rect x="{px+26}" y="{ry+1}" width="7" height="7" fill="{colour}"/>')
        out.append(tp.path(MONO, cid, 15, px + 46, ry + 10, BODY))
        vw = tp.measure(MONO, verdict, 14, 0.1)
        out.append(tp.path(MONO, verdict, 14, px + pw - 26 - vw, ry + 10, colour, tracking_em=0.1))
        ry += 62

    # turn log
    out.append(tp.path(MONO, "TURN LOG", 12, M, 486, MUTED, tracking_em=0.18))
    tx, ty = M, 502
    for on in TURN_LOG:
        if on:
            out.append(f'<rect x="{tx}" y="{ty}" width="11" height="11" fill="{EMPH}"/>')
        else:
            out.append(
                f'<rect x="{tx+0.5}" y="{ty+0.5}" width="10" height="10" '
                f'fill="none" stroke="{LINE}" stroke-width="1"/>'
            )
        tx += 21

    # footer
    out.append(f'<line x1="{M}" y1="{H-M}" x2="{W-M}" y2="{H-M}" stroke="{HAIR}" stroke-width="1"/>')
    out.append(
        tp.path(
            MONO,
            "per-turn checkpoint · fresh context · no prompt spent",
            13,
            M,
            H - M + 28,
            MUTED,
            tracking_em=0.06,
        )
    )
    tail = "advisory · steer · enforce"
    tw = tp.measure(MONO, tail, 13, 0.06)
    out.append(tp.path(MONO, tail, 13, W - M - tw, H - M + 28, MUTED, tracking_em=0.06))

    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">\n'
        + "\n".join(out)
        + "\n</svg>\n"
    )
    target = OUT / "social-preview.svg"
    target.write_text(svg)

    if shutil.which("rsvg-convert"):
        subprocess.run(
            ["rsvg-convert", "-w", str(W), "-h", str(H), str(target), "-o", str(OUT / "social-preview.png")],
            check=True,
        )
    else:
        print("rsvg-convert not found: social-preview.png not written", file=sys.stderr)


def main() -> None:
    missing = [p for p in (MONO, SANS) if not Path(p).exists()]
    if missing:
        sys.exit(f"missing fonts: {', '.join(missing)} — run ./fetch-fonts.sh")

    write_mark(INK_LIGHT, "workflow-supervisor-mark.svg")
    write_mark(INK_DARK, "workflow-supervisor-mark-dark.svg")
    write_lockup(INK_LIGHT, "workflow-supervisor-logo.svg")
    write_lockup(INK_DARK, "workflow-supervisor-logo-dark.svg")
    write_social()
    print(f"wrote assets to {OUT}")


if __name__ == "__main__":
    main()
