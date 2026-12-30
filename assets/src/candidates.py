#!/usr/bin/env python3
"""Generate serious Interlock brand logo candidates (full lockups + marks + board).

Run with the asset venv so fontTools outlines both variable Inter and OpenMono:
    assets/src/.venv/bin/python assets/src/candidates.py

Writes into assets/candidates/:
    01-tappet-frame-logo.svg / -dark.svg       (+ -mark.svg / -mark-dark.svg)
    02-phase-ratchet-logo.svg / -dark.svg      (+ -mark.svg / -mark-dark.svg)
    03-machined-mortise-logo.svg / -dark.svg   (+ -mark.svg / -mark-dark.svg)
    04-keyway-logotype-logo.svg / -dark.svg    (+ -mark.svg / -mark-dark.svg)
    05-signal-matrix-logo.svg / -dark.svg      (+ -mark.svg / -mark-dark.svg)
    06-vernier-caliper-logo.svg / -dark.svg    (+ -mark.svg / -mark-dark.svg)
    contact-sheet.svg / contact-sheet.png
"""

from __future__ import annotations

import math
import shutil
import subprocess
from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "candidates"
FONTS = HERE / ".fonts"
INTER_PATH = str(FONTS / "inter.woff2")
MONO_PATH = str(FONTS / "openmono.woff2")

# ------------------------------------------------------------------ typography

_font_cache: dict[tuple, tuple] = {}

OPTICAL_KERN: dict[str, float] = {
    "IN": 0.005,
    "NT": -0.012,
    "TE": -0.018,
    "ER": 0.004,
    "RL": 0.006,
    "LO": -0.028,
    "OC": -0.014,
    "CK": -0.012,
    "In": -0.006,
    "nt": -0.008,
    "te": -0.010,
    "er": -0.008,
    "rl": 0.004,
    "lo": -0.010,
    "oc": -0.012,
    "ck": -0.012,
}


def _load_font(font_path: str, wght: int | None = None, opsz: int | None = None):
    key = (font_path, wght, opsz)
    if key not in _font_cache:
        f = TTFont(font_path)
        if wght is not None and "fvar" in f:
            axes = {"wght": float(wght)}
            if opsz is not None:
                axes["opsz"] = float(opsz)
            f = instantiateVariableFont(f, axes, inplace=False)
        cap = f["OS/2"].sCapHeight if "OS/2" in f else int(f["head"].unitsPerEm * 0.72)
        _font_cache[key] = (
            f.getBestCmap(),
            f.getGlyphSet(),
            f["hmtx"],
            float(f["head"].unitsPerEm),
            float(cap),
        )
    return _font_cache[key]


def text_outlines(
    font_path: str,
    text: str,
    cap_px: float,
    x: float,
    baseline_y: float,
    fill: str,
    *,
    wght: int | None = None,
    opsz: int | None = 32,
    tracking_em: float = 0.0,
    use_optical_kern: bool = True,
) -> tuple[str, float]:
    """Render `text` as outlined SVG paths sized by exact `cap_px` height."""
    cmap, glyphs, hmtx, upm, cap_u = _load_font(font_path, wght, opsz)
    scale = cap_px / cap_u
    track_u = tracking_em * upm
    parts: list[str] = []
    pen_x = 0.0
    for idx, ch in enumerate(text):
        gn = cmap[ord(ch)]
        pen = SVGPathPen(glyphs)
        glyphs[gn].draw(pen)
        d = pen.getCommands()
        if d:
            parts.append(f'<path transform="translate({pen_x:.2f} 0)" d="{d}"/>')
        adv = float(hmtx[gn][0])
        if idx + 1 < len(text):
            adv += track_u
            if use_optical_kern:
                adv += OPTICAL_KERN.get(text[idx : idx + 2], 0.0) * upm
        pen_x += adv
    svg = (
        f'<g transform="translate({x:.2f} {baseline_y:.2f}) '
        f'scale({scale:.6f} -{scale:.6f})" fill="{fill}">'
        + "".join(parts)
        + "</g>"
    )
    return svg, pen_x * scale


def palette(theme: str) -> dict[str, str]:
    if theme == "dark":
        return {
            "ink": "#F4F4F6",
            "ink_soft": "#A1A1AA",
            "ink_muted": "#52525B",
            "bg_cut": "#0B0B0D",
        }
    return {
        "ink": "#141417",
        "ink_soft": "#52525B",
        "ink_muted": "#A1A1AA",
        "bg_cut": "#F6F5F2",
    }


# ==============================================================================
# 01 — TAPPET FRAME (Saxby & Farmer Mechanical Signal Interlocking)
# ==============================================================================


def mark_01_tappet(theme: str, uid: str) -> str:
    """88x88 mechanical tappet & locking-bar weave with central vermilion locking dog."""
    p = palette(theme)
    ink = p["ink"]
    rail = "#8E8E99" if theme == "dark" else "#63636E"
    frame_stroke = "#383842" if theme == "dark" else "#C8C8D0"
    accent = "#F25C2A" if theme == "dark" else "#E04819"

    chassis = "M16 5H72L83 16V72L72 83H16L5 72V16Z"

    # Clean monolithic machined tappets (chamfered tips, zero visual clutter)
    h_top = "M12 23.5H73L76 26.5V34.5H15L12 31.5Z"
    h_bot = "M15 53.5H76V61.5L73 64.5H12V56.5Z"

    # Vertical locking bars with precision inner recesses for the central locking dog
    v_left = "M25.5 15L28.5 12H37.5V39H33.5V49H37.5V76H25.5Z"
    v_right = "M50.5 12H59.5L62.5 15V73L59.5 76H50.5V49H54.5V39H50.5Z"

    return (
        f"<defs>"
        f'<mask id="{uid}m_htop" maskUnits="userSpaceOnUse" x="0" y="0" width="88" height="88">'
        f'<rect width="88" height="88" fill="#fff"/>'
        f'<rect x="22.7" y="20" width="17.6" height="18" fill="#000"/>'
        f"</mask>"
        f'<mask id="{uid}m_hbot" maskUnits="userSpaceOnUse" x="0" y="0" width="88" height="88">'
        f'<rect width="88" height="88" fill="#fff"/>'
        f'<rect x="47.7" y="50" width="17.6" height="18" fill="#000"/>'
        f"</mask>"
        f'<mask id="{uid}m_vl" maskUnits="userSpaceOnUse" x="0" y="0" width="88" height="88">'
        f'<rect width="88" height="88" fill="#fff"/>'
        f'<rect x="22" y="50.7" width="19" height="16.6" fill="#000"/>'
        f"</mask>"
        f'<mask id="{uid}m_vr" maskUnits="userSpaceOnUse" x="0" y="0" width="88" height="88">'
        f'<rect width="88" height="88" fill="#fff"/>'
        f'<rect x="47" y="20.7" width="19" height="16.6" fill="#000"/>'
        f"</mask>"
        f"</defs>"
        f'<path d="{chassis}" fill="none" stroke="{frame_stroke}" stroke-width="1.6"/>'
        f'<path d="M44 5V9.5M44 78.5V83M5 44H9.5M78.5 44H83" stroke="{frame_stroke}" stroke-width="1.6"/>'
        f'<path d="{h_top}" fill="{rail}" mask="url(#{uid}m_htop)"/>'
        f'<path d="{h_bot}" fill="{rail}" mask="url(#{uid}m_hbot)"/>'
        f'<path d="{v_left}" fill="{ink}" mask="url(#{uid}m_vl)"/>'
        f'<path d="{v_right}" fill="{ink}" mask="url(#{uid}m_vr)"/>'
        # Bold chamfered locking dog seated squarely into both vertical slides
        f'<path d="M35.8 40.8H40.2L42.2 38.8H45.8L47.8 40.8H52.2V47.2H47.8L45.8 49.2H42.2L40.2 47.2H35.8Z" fill="{accent}"/>'
    )


def logo_01_tappet(theme: str, uid: str) -> tuple[str, float, float]:
    p = palette(theme)
    accent = "#F25C2A" if theme == "dark" else "#E04819"
    rule = "#2E2E36" if theme == "dark" else "#D4D4DC"
    h = 88.0
    mark = mark_01_tappet(theme, uid)
    div_x = 104.0
    text_x = 122.0
    cap = 35.0
    baseline = 44.0 + cap / 2.0 - 0.5
    word, tw = text_outlines(
        INTER_PATH,
        "INTERLOCK",
        cap,
        text_x,
        baseline,
        p["ink"],
        wght=730,
        opsz=32,
        tracking_em=0.055,
    )
    divider = (
        f'<line x1="{div_x}" y1="18" x2="{div_x}" y2="70" stroke="{rule}" stroke-width="1.5"/>'
        f'<rect x="{div_x - 2.5}" y="41.5" width="5" height="5" fill="{accent}"/>'
    )
    return mark + divider + word, text_x + tw + 6.0, h


# ==============================================================================
# 02 — PHASE RATCHET (Horological Escapement Wheel & Dual-Jewel Pallet Fork)
# ==============================================================================


def _ratchet_wheel_path(cx: float, cy: float, n_teeth: int = 12) -> str:
    r_root = 23.2
    r_tip = 30.2
    cmds: list[str] = []
    step = 2.0 * math.pi / n_teeth
    base_a = -math.pi / 2.0 - step * 0.5
    for i in range(n_teeth):
        a0 = base_a + i * step
        a_lock = a0 + step * 0.07
        a_land = a0 + step * 0.17
        a_mid = a0 + step * 0.58
        a_next = a0 + step
        pts = [
            (cx + r_root * math.cos(a0), cy + r_root * math.sin(a0)),
            (cx + r_tip * math.cos(a_lock), cy + r_tip * math.sin(a_lock)),
            (cx + r_tip * math.cos(a_land), cy + r_tip * math.sin(a_land)),
            (cx + (r_root + 3.1) * math.cos(a_mid), cy + (r_root + 3.1) * math.sin(a_mid)),
            (cx + r_root * math.cos(a_next), cy + r_root * math.sin(a_next)),
        ]
        if i == 0:
            cmds.append(f"M{pts[0][0]:.2f} {pts[0][1]:.2f}")
        cmds.append(f"L{pts[1][0]:.2f} {pts[1][1]:.2f}")
        cmds.append(f"L{pts[2][0]:.2f} {pts[2][1]:.2f}")
        cmds.append(f"Q{pts[3][0]:.2f} {pts[3][1]:.2f} {pts[4][0]:.2f} {pts[4][1]:.2f}")
    cmds.append("Z")
    return "".join(cmds)


def _spoke_windows_path(cx: float, cy: float) -> str:
    r_in = 9.8
    r_out = 18.2
    cmds: list[str] = []
    for k in range(3):
        a1 = math.radians(90 + k * 120 + 16)
        a2 = math.radians(90 + (k + 1) * 120 - 16)
        a1_out = math.radians(90 + k * 120 + 12)
        a2_out = math.radians(90 + (k + 1) * 120 - 12)
        p1 = (cx + r_in * math.cos(a1), cy + r_in * math.sin(a1))
        p2 = (cx + r_out * math.cos(a1_out), cy + r_out * math.sin(a1_out))
        p3 = (cx + r_out * math.cos(a2_out), cy + r_out * math.sin(a2_out))
        p4 = (cx + r_in * math.cos(a2), cy + r_in * math.sin(a2))
        cmds.append(
            f"M{p1[0]:.2f} {p1[1]:.2f}"
            f"L{p2[0]:.2f} {p2[1]:.2f}"
            f"A{r_out} {r_out} 0 0 1 {p3[0]:.2f} {p3[1]:.2f}"
            f"L{p4[0]:.2f} {p4[1]:.2f}"
            f"A{r_in} {r_in} 0 0 0 {p1[0]:.2f} {p1[1]:.2f}Z"
        )
    return "".join(cmds)


def mark_02_ratchet(theme: str, uid: str) -> str:
    p = palette(theme)
    ink = p["ink"]
    datum = "#3F3F46" if theme == "dark" else "#D4D4DC"
    accent = "#F59E0B" if theme == "dark" else "#D97706"
    jewel = "#F97316" if theme == "dark" else "#C2410C"

    cx, cy = 44.0, 51.0
    wheel = _ratchet_wheel_path(cx, cy, 12)
    windows = _spoke_windows_path(cx, cy)

    anchor = (
        "M44 6.5"
        "C47.6 6.5 50.5 9.4 50.5 13"
        "C50.5 14.3 50.1 15.5 49.4 16.5"
        "L67.8 26.2"
        "L64.0 34.8"
        "L58.8 31.8"
        "L60.6 27.6"
        "L46.8 20.3"
        "L44 23.0"
        "L41.2 20.3"
        "L27.4 27.6"
        "L30.2 33.4"
        "L24.8 35.8"
        "L20.2 26.2"
        "L38.6 16.5"
        "C37.9 15.5 37.5 14.3 37.5 13"
        "C37.5 9.4 40.4 6.5 44 6.5Z"
    )

    return (
        f"<defs>"
        f'<mask id="{uid}m_wheel" maskUnits="userSpaceOnUse" x="0" y="0" width="88" height="88">'
        f'<rect width="88" height="88" fill="#fff"/>'
        f'<path d="{windows}" fill="#000"/>'
        f'<circle cx="{cx}" cy="{cy}" r="4.0" fill="#000"/>'
        f'<path d="{anchor}" fill="#000" stroke="#000" stroke-width="3.6" stroke-linejoin="round"/>'
        f"</mask>"
        f'<mask id="{uid}m_anchor" maskUnits="userSpaceOnUse" x="0" y="0" width="88" height="88">'
        f'<rect width="88" height="88" fill="#fff"/>'
        f'<circle cx="44" cy="13" r="2.3" fill="#000"/>'
        f"</mask>"
        f"</defs>"
        f'<path d="M10.5 51A33.5 33.5 0 1 0 77.5 51" fill="none" stroke="{datum}" stroke-width="1.2" stroke-dasharray="2.5 3.5"/>'
        f'<path d="{wheel}" fill="{ink}" mask="url(#{uid}m_wheel)"/>'
        f'<g mask="url(#{uid}m_anchor)">'
        f'<path d="{anchor}" fill="{accent}"/>'
        f'<polygon points="20.2,26.2 25.8,24.8 30.2,33.4 24.8,35.8" fill="{jewel}"/>'
        f'<polygon points="67.8,26.2 62.2,24.8 58.8,31.8 64.0,34.8" fill="{jewel}"/>'
        f"</g>"
    )


def logo_02_ratchet(theme: str, uid: str) -> tuple[str, float, float]:
    p = palette(theme)
    h = 88.0
    mark = mark_02_ratchet(theme, uid)
    text_x = 100.0
    cap = 41.0
    baseline = 46.0 + cap / 2.0 - 2.0
    word, tw = text_outlines(
        INTER_PATH,
        "Interlock",
        cap,
        text_x,
        baseline,
        p["ink"],
        wght=660,
        opsz=32,
        tracking_em=-0.032,
    )
    return mark + word, text_x + tw + 6.0, h


# ==============================================================================
# 03 — MACHINED MORTISE (True 3D Trimetric CNC-Milled Orthogonal Rings)
# ==============================================================================


def _iso_rings_svg(theme: str) -> str:
    """Two physically interlocking orthogonal 5x5x1 square rings in trimetric projection.

    Using a 34° yaw / 26° pitch trimetric camera avoids the 45° isometric diagonal
    degeneracy so BOTH complete rings (upper arch AND lower return loop passing
    underneath) are clearly visible in 3D space.
    """
    voxels: dict[tuple[int, int, int], str] = {}

    # Ring A: horizontal X-Y ring (z=0, x in 0..4, y in 0..4)
    for x in range(5):
        for y in range(5):
            if x in (0, 4) or y in (0, 4):
                voxels[(x, y, 0)] = "A"

    # Ring B: vertical Y-Z ring (x=2, y in -2..2, z in -2..2)
    # Threads through Ring A's center (x=2, y=2, z=0) with 1 full unit of clearance everywhere!
    for y in range(-2, 3):
        for z in range(-2, 3):
            if y in (-2, 2) or z in (-2, 2):
                voxels[(2, y, z)] = "B"

    if theme == "dark":
        shades = {
            ("A", "top"): "#F4F4F6",
            ("A", "left"): "#A1A1AA",
            ("A", "right"): "#52525B",
            ("B", "top"): "#38BDF8",
            ("B", "left"): "#0EA5E9",
            ("B", "right"): "#0369A1",
        }
    else:
        shades = {
            ("A", "top"): "#52525B",
            ("A", "left"): "#27272A",
            ("A", "right"): "#141417",
            ("B", "top"): "#38BDF8",
            ("B", "left"): "#0284C7",
            ("B", "right"): "#075985",
        }

    # Trimetric camera from (+x, +y, +z) octant with yaw = 33 deg, pitch = 27 deg:
    # Camera right vector R = (-sin(yaw), cos(yaw), 0) -> wait: we want +x going down-right
    # and +y going down-left, asymmetric so x-y doesn't cancel at (2,2,-2) vs (4,4,0):
    yaw = math.radians(56.0)   # 45 deg would be symmetric isometric; 56 deg opens the loop!
    pitch = math.radians(28.0)
    # View direction V in (+x, +y, +z):
    vx = math.cos(pitch) * math.cos(yaw)
    vy = math.cos(pitch) * math.sin(yaw)
    vz = math.sin(pitch)
    # Screen right (+X_scr): perpendicular to V in XY plane such that +x goes right and +y goes left
    rx, ry, rz = math.sin(yaw), -math.cos(yaw), 0.0
    # Screen up (+Y_scr_up) = R x V -> wait: V x R or R x V: let's ensure +z projects UP (-py):
    ux = ry * vz - rz * vy  # -cos(yaw)*sin(pitch)
    uy = rz * vx - rx * vz  # -sin(yaw)*sin(pitch)
    uz = rx * vy - ry * vx  # cos^2 + sin^2 = +1 (up!)

    s = 9.4

    def proj(x: float, y: float, z: float) -> tuple[float, float]:
        px = (x * rx + y * ry + z * rz) * s
        py = -(x * ux + y * uy + z * uz) * s
        return (px, py)

    faces: list[tuple[float, str, list[tuple[float, float]]]] = []
    for (x, y, z), mat in voxels.items():
        if (x, y, z + 1) not in voxels:
            q = [proj(x, y, z + 1), proj(x + 1, y, z + 1), proj(x + 1, y + 1, z + 1), proj(x, y + 1, z + 1)]
            d = (x + 0.5) * vx + (y + 0.5) * vy + (z + 1.0) * vz
            faces.append((d, shades[(mat, "top")], q))
        if (x + 1, y, z) not in voxels:
            q = [proj(x + 1, y, z), proj(x + 1, y + 1, z), proj(x + 1, y + 1, z + 1), proj(x + 1, y, z + 1)]
            d = (x + 1.0) * vx + (y + 0.5) * vy + (z + 0.5) * vz
            faces.append((d, shades[(mat, "right")], q))
        if (x, y + 1, z) not in voxels:
            q = [proj(x, y + 1, z), proj(x + 1, y + 1, z), proj(x + 1, y + 1, z + 1), proj(x, y + 1, z + 1)]
            d = (x + 0.5) * vx + (y + 1.0) * vy + (z + 0.5) * vz
            faces.append((d, shades[(mat, "left")], q))

    faces.sort(key=lambda item: item[0])

    all_pts = [pt for _, _, quad in faces for pt in quad]
    min_x = min(p[0] for p in all_pts)
    max_x = max(p[0] for p in all_pts)
    min_y = min(p[1] for p in all_pts)
    max_y = max(p[1] for p in all_pts)
    dx = 44.0 - 0.5 * (min_x + max_x)
    dy = 44.0 - 0.5 * (min_y + max_y)

    polys = []
    for _, color, quad in faces:
        pts = " ".join(f"{px + dx:.2f},{py + dy:.2f}" for px, py in quad)
        polys.append(
            f'<polygon points="{pts}" fill="{color}" stroke="{color}" '
            f'stroke-width="0.35" stroke-linejoin="round"/>'
        )
    return "".join(polys)


def mark_03_mortise(theme: str, uid: str) -> str:
    return _iso_rings_svg(theme)


def logo_03_mortise(theme: str, uid: str) -> tuple[str, float, float]:
    p = palette(theme)
    h = 88.0
    mark = mark_03_mortise(theme, uid)
    text_x = 98.0
    cap = 36.0
    baseline = 44.0 + cap / 2.0 - 0.5
    word, tw = text_outlines(
        INTER_PATH,
        "INTERLOCK",
        cap,
        text_x,
        baseline,
        p["ink"],
        wght=690,
        opsz=32,
        tracking_em=0.048,
    )
    return mark + word, text_x + tw + 6.0, h


# ==============================================================================
# 04 — KEYWAY LOGOTYPE (Custom Geometric Wordmark + Clean Interlocking R-L)
# ==============================================================================


def mark_04_keyway(theme: str, uid: str) -> str:
    """88x88 machined keyway monogram: two opposing slab jaws with stepped tenon seam."""
    p = palette(theme)
    ink = p["ink"]
    accent = "#EF4444" if theme == "dark" else "#DC2626"

    left_jaw = (
        "M15 10H42.25V27.5H54.5V42.25H29.25V60.5H42.25V78H15L9 72V16Z"
        "M20.5 21.5V66.5H23.5V21.5Z"
    )
    right_jaw = (
        "M45.75 10H73L79 16V72L73 78H45.75V60.5H32.75V45.75H58V27.5H45.75Z"
        "M64.5 21.5V66.5H67.5V21.5Z"
    )
    return (
        f'<path d="{left_jaw}" fill="{ink}" fill-rule="evenodd"/>'
        f'<path d="{right_jaw}" fill="{accent}" fill-rule="evenodd"/>'
    )


def _bespoke_interlock_wordmark(x0: float, y_top: float, h: float, ink: str, accent: str) -> tuple[str, float]:
    """Custom geometric `INTERLOCK` wordmark with crisp, unmistakable R–L keyway latch."""
    s = h / 42.0
    S = 7.6
    B = 6.8
    H = 42.0
    paths: list[str] = []
    cx = 0.0
    gap = 5.6

    def add(d: str, color: str = ink):
        paths.append(f'<path d="{d}" fill="{color}" fill-rule="evenodd"/>')

    # I
    add(f"M{cx:.2f} 0H{cx+S:.2f}V{H}H{cx:.2f}Z")
    cx += S + gap

    # N
    w = 30.5
    add(
        f"M{cx:.2f} 0H{cx+S:.2f}L{cx+w-S:.2f} {H-11.5:.2f}V0H{cx+w:.2f}V{H}"
        f"H{cx+w-S:.2f}L{cx+S:.2f} 11.5V{H}H{cx:.2f}Z"
    )
    cx += w + gap

    # T
    w = 27.5
    mx = cx + (w - S) / 2.0
    add(f"M{cx:.2f} 0H{cx+w:.2f}V{B}H{mx+S:.2f}V{H}H{mx:.2f}V{B}H{cx:.2f}Z")
    cx += w + gap

    # E
    w = 25.5
    my = (H - B) / 2.0
    add(
        f"M{cx:.2f} 0H{cx+w:.2f}V{B}H{cx+S:.2f}V{my:.2f}H{cx+w-3.5:.2f}V{my+B:.2f}"
        f"H{cx+S:.2f}V{H-B:.2f}H{cx+w:.2f}V{H}H{cx:.2f}Z"
    )
    cx += w + gap

    # R (clean architectural R, width 28.5)
    wR = 28.5
    bowl_h = 24.0
    ch = 5.5
    add(
        f"M{cx:.2f} 0H{cx+wR-ch:.2f}L{cx+wR:.2f} {ch:.2f}V{bowl_h-ch:.2f}"
        f"L{cx+wR-ch:.2f} {bowl_h:.2f}H{cx+S+9.2:.2f}L{cx+wR+0.5:.2f} {H}"
        f"H{cx+wR-S-0.5:.2f}L{cx+S+1.4:.2f} {bowl_h:.2f}H{cx+S:.2f}V{H}H{cx:.2f}Z"
        f"M{cx+S:.2f} {B:.2f}V{bowl_h-B:.2f}H{cx+wR-S-2.0:.2f}"
        f"L{cx+wR-S:.2f} {bowl_h-B-2.0:.2f}V{B+2.0:.2f}L{cx+wR-S-2.0:.2f} {B:.2f}Z"
    )
    r_end = cx + wR

    # L sits cleanly to the right of R (lx = r_end + gap), with a precision mortise notch
    # on L's stem at mid-height (y = 14.5..25.5) into which a crimson sliding latch bar locks
    # across the INTER | LOCK boundary! Both R and L stay 100% crisp and legible.
    lx = r_end + gap + 1.4
    wL = 24.5
    notch_t, notch_b = 14.0, 23.6
    # L stem with clean keyway recess on its left side (depth 3.8 into the 7.6 stem, or stepped collar)
    add(
        f"M{lx:.2f} 0H{lx+S:.2f}V{H-B:.2f}H{lx+wL:.2f}V{H}H{lx:.2f}V{notch_b:.2f}"
        f"H{lx+3.8:.2f}V{notch_t:.2f}H{lx:.2f}Z"
    )
    # Crimson interlocking latch key bridging from R's flank into L's mortise pocket
    add(
        f"M{r_end + 1.6:.2f} {notch_t + 2.0:.2f}H{lx + 1.8:.2f}V{notch_b - 2.0:.2f}"
        f"H{r_end + 1.6:.2f}Z",
        accent,
    )
    cx = lx + wL + gap

    # O
    w = 29.5
    c = 6.0
    add(
        f"M{cx+c:.2f} 0H{cx+w-c:.2f}L{cx+w:.2f} {c:.2f}V{H-c:.2f}L{cx+w-c:.2f} {H}"
        f"H{cx+c:.2f}L{cx:.2f} {H-c:.2f}V{c:.2f}Z"
        f"M{cx+S:.2f} {B+2.2:.2f}V{H-B-2.2:.2f}L{cx+S+2.2:.2f} {H-B:.2f}"
        f"H{cx+w-S-2.2:.2f}L{cx+w-S:.2f} {H-B-2.2:.2f}V{B+2.2:.2f}"
        f"L{cx+w-S-2.2:.2f} {B:.2f}H{cx+S+2.2:.2f}Z"
    )
    cx += w + gap

    # C
    w = 27.0
    c = 6.0
    add(
        f"M{cx+c:.2f} 0H{cx+w:.2f}V{B+3.0:.2f}H{cx+w-S:.2f}V{B:.2f}"
        f"H{cx+S+2.2:.2f}L{cx+S:.2f} {B+2.2:.2f}V{H-B-2.2:.2f}"
        f"L{cx+S+2.2:.2f} {H-B:.2f}H{cx+w-S:.2f}V{H-B-3.0:.2f}H{cx+w:.2f}"
        f"V{H}H{cx+c:.2f}L{cx:.2f} {H-c:.2f}V{c:.2f}Z"
    )
    cx += w + gap

    # K
    w = 28.5
    mid = H * 0.48
    add(
        f"M{cx:.2f} 0H{cx+S:.2f}V{mid-2.5:.2f}L{cx+w-S-1.5:.2f} 0H{cx+w:.2f}"
        f"L{cx+S+8.2:.2f} {mid:.2f}L{cx+w+0.5:.2f} {H}H{cx+w-S-1.0:.2f}"
        f"L{cx+S+2.5:.2f} {mid+3.8:.2f}L{cx+S:.2f} {mid+6.2:.2f}V{H}H{cx:.2f}Z"
    )
    cx += w

    svg = f'<g transform="translate({x0:.2f} {y_top:.2f}) scale({s:.6f})">' + "".join(paths) + "</g>"
    return svg, cx * s


def logo_04_keyway(theme: str, uid: str) -> tuple[str, float, float]:
    p = palette(theme)
    accent = "#EF4444" if theme == "dark" else "#DC2626"
    h = 88.0
    mark = mark_04_keyway(theme, uid)
    text_x = 98.0
    cap = 35.0
    word, tw = _bespoke_interlock_wordmark(text_x, (h - cap) / 2.0, cap, p["ink"], accent)
    return mark + word, text_x + tw + 6.0, h


# ==============================================================================
# 05 — SIGNAL MATRIX (Modern Dev-Infra Layered Badge + Centered Crossover)
# ==============================================================================


def mark_05_matrix(theme: str, uid: str) -> str:
    """88x88 layered metallic squircle badge with centered railway interlocking crossover."""
    if theme == "dark":
        g_top, g_bot = "#20222B", "#111218"
        rim_outer, rim_inner = "#383B4A", "#282A37"
        rail_off = "#3B3F52"
        stop_bar = "#636884"
        act_a, act_b = "#34D399", "#059669"
        node_ring = "#12131A"
    else:
        g_top, g_bot = "#232530", "#15161E"
        rim_outer, rim_inner = "#15161E", "#3A3D4E"
        rail_off = "#42465A"
        stop_bar = "#6E7491"
        act_a, act_b = "#34D399", "#10B981"
        node_ring = "#181A22"

    # Symmetric railway double-track & diagonal diamond crossover centered dead-on (44, 44):
    # Upper main line y=28 (held at right stop x=65), lower main line y=60 (held at left stop x=23),
    # cross-gate diagonals forming central diamond, and active emerald route:
    # (18, 60) -> (33, 60) -> diagonal crossover through (44, 44) -> (55, 28) -> (70, 28)!
    inactive = (
        "M18 28H65"
        "M23 60H70"
        "M33 28L55 60"
    )
    stops = (
        "M65 23.5V32.5"
        "M23 55.5V64.5"
    )
    active_route = "M18 60H33L55 28H70"

    return (
        f"<defs>"
        f'<linearGradient id="{uid}bg" x1="0" y1="6" x2="0" y2="82" gradientUnits="userSpaceOnUse">'
        f'<stop offset="0%" stop-color="{g_top}"/>'
        f'<stop offset="100%" stop-color="{g_bot}"/>'
        f"</linearGradient>"
        f'<linearGradient id="{uid}act" x1="18" y1="60" x2="70" y2="28" gradientUnits="userSpaceOnUse">'
        f'<stop offset="0%" stop-color="{act_b}"/>'
        f'<stop offset="100%" stop-color="{act_a}"/>'
        f"</linearGradient>"
        f"</defs>"
        f'<rect x="6" y="6" width="76" height="76" rx="18" fill="url(#{uid}bg)" stroke="{rim_outer}" stroke-width="1.5"/>'
        f'<rect x="8.5" y="8.5" width="71" height="71" rx="15.5" fill="none" stroke="{rim_inner}" stroke-width="1"/>'
        f'<path d="{inactive}" fill="none" stroke="{rail_off}" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>'
        f'<path d="{stops}" fill="none" stroke="{stop_bar}" stroke-width="2.8" stroke-linecap="square"/>'
        f'<path d="{active_route}" fill="none" stroke="{node_ring}" stroke-width="8.8" stroke-linecap="round" stroke-linejoin="round"/>'
        f'<path d="{active_route}" fill="none" stroke="url(#{uid}act)" stroke-width="4.8" stroke-linecap="round" stroke-linejoin="round"/>'
        f'<circle cx="33" cy="60" r="4.3" fill="{node_ring}" stroke="{act_a}" stroke-width="2.4"/>'
        f'<circle cx="44" cy="44" r="5.4" fill="{act_a}" stroke="{node_ring}" stroke-width="2.4"/>'
        f'<circle cx="55" cy="28" r="4.3" fill="{node_ring}" stroke="{act_a}" stroke-width="2.4"/>'
    )


def logo_05_matrix(theme: str, uid: str) -> tuple[str, float, float]:
    p = palette(theme)
    h = 88.0
    mark = mark_05_matrix(theme, uid)
    text_x = 102.0
    cap = 41.5
    baseline = 44.0 + cap / 2.0 - 0.5
    word, tw = text_outlines(
        INTER_PATH,
        "Interlock",
        cap,
        text_x,
        baseline,
        p["ink"],
        wght=640,
        opsz=32,
        tracking_em=-0.035,
    )
    return mark + word, text_x + tw + 6.0, h


# ==============================================================================
# 06 — VERNIER CALIPER (OpenCode / Anomaly Sister-Brand Brutalist Instrument)
# ==============================================================================


def mark_06_vernier(theme: str, uid: str) -> str:
    p = palette(theme)
    ink = p["ink"]
    jaw_b = "#A1A1AA" if theme == "dark" else "#52525B"
    hair = "#52525B" if theme == "dark" else "#A1A1AA"
    accent = "#F97316" if theme == "dark" else "#EA580C"

    fiducials = "M6 16V6H16M72 6H82V16M82 72V82H72M16 82H6V72"
    ticks = []
    for i, tx in enumerate(range(24, 65, 5)):
        th = 5.5 if i % 2 == 0 else 3.2
        ticks.append(f"M{tx} 6V{6 + th}M{tx} 82V{82 - th}")

    jaw_top_left = (
        "M15 15H65V34H57V23H23V57H34V65H15Z"
        "M23 35H31V41H23Z"
        "M35 23H41V31H35Z"
    )
    return (
        f'<path d="{fiducials}" fill="none" stroke="{hair}" stroke-width="1.6"/>'
        f'<path d="{"".join(ticks)}" fill="none" stroke="{hair}" stroke-width="1.2"/>'
        f'<path d="{jaw_top_left}" fill="{ink}"/>'
        f'<g transform="rotate(180 44 44)"><path d="{jaw_top_left}" fill="{jaw_b}"/></g>'
        f'<g transform="rotate(45 44 44)">'
        f'<rect x="36.2" y="36.2" width="15.6" height="15.6" fill="{accent}"/>'
        f'<rect x="41.4" y="41.4" width="5.2" height="5.2" fill="{p["bg_cut"]}"/>'
        f"</g>"
    )


def logo_06_vernier(theme: str, uid: str) -> tuple[str, float, float]:
    p = palette(theme)
    hair = "#3F3F46" if theme == "dark" else "#C4C4CC"
    accent = "#F97316" if theme == "dark" else "#EA580C"
    h = 88.0
    mark = mark_06_vernier(theme, uid)
    text_x = 104.0
    cap = 31.0
    baseline = 44.0 + cap / 2.0 - 0.5
    word, tw = text_outlines(
        MONO_PATH,
        "interlock",
        cap,
        text_x,
        baseline,
        p["ink"],
        wght=None,
        opsz=None,
        tracking_em=-0.015,
        use_optical_kern=False,
    )
    end_x = text_x + tw + 12.0
    accents = (
        f'<line x1="{text_x}" y1="15" x2="{end_x + 8:.2f}" y2="15" stroke="{hair}" stroke-width="1.2"/>'
        f'<line x1="{text_x}" y1="73" x2="{end_x + 8:.2f}" y2="73" stroke="{hair}" stroke-width="1.2"/>'
        f'<rect x="{end_x:.2f}" y="{baseline - 8.0:.2f}" width="8" height="8" fill="{accent}"/>'
    )
    return mark + word + accents, end_x + 14.0, h


# ==============================================================================
# Export standalone SVGs + 2x3 brand presentation sheet
# ==============================================================================

CANDIDATES = [
    ("01-tappet-frame", "01 // TAPPET FRAME", "Saxby & Farmer mechanical signal bars + engaged locking dog", mark_01_tappet, logo_01_tappet),
    ("02-phase-ratchet", "02 // PHASE RATCHET", "12-tooth horological escapement wheel + dual-pawl locking anchor", mark_02_ratchet, logo_02_ratchet),
    ("03-machined-mortise", "03 // MACHINED MORTISE", "3D trimetric CNC-milled orthogonal rings interlocking in space", mark_03_mortise, logo_03_mortise),
    ("04-keyway-logotype", "04 // KEYWAY LOGOTYPE", "Custom architectural letterforms with R–L mortise-and-latch joint", mark_04_keyway, logo_04_keyway),
    ("05-signal-matrix", "05 // SIGNAL MATRIX", "Layered metallic emblem with railway crossover switch & held tracks", mark_05_matrix, logo_05_matrix),
    ("06-vernier-caliper", "06 // VERNIER CALIPER", "OpenCode-native counter-locked caliper jaws, reticle & OpenMono", mark_06_vernier, logo_06_vernier),
]


def write_standalone() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for slug, _, _, mark_fn, logo_fn in CANDIDATES:
        for theme, suffix in (("light", ""), ("dark", "-dark")):
            uid = slug[:4].replace("-", "") + theme[0]
            m_body = mark_fn(theme, uid + "m")
            (OUT / f"{slug}-mark{suffix}.svg").write_text(
                '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 88 88" '
                'width="88" height="88" role="img" aria-label="Interlock">\n'
                "  <title>Interlock</title>\n"
                f"  {m_body}\n"
                "</svg>\n"
            )
            l_body, lw, lh = logo_fn(theme, uid + "l")
            (OUT / f"{slug}-logo{suffix}.svg").write_text(
                f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {lw:.2f} {lh:.0f}" '
                f'width="{lw:.0f}" height="{lh:.0f}" role="img" aria-label="Interlock">\n'
                "  <title>Interlock</title>\n"
                f"  {l_body}\n"
                "</svg>\n"
            )


def write_contact_sheet() -> None:
    W, H = 1760, 1290
    pad = 44
    gap = 28
    cw = (W - 2 * pad - gap) // 2
    ch = (H - 2 * pad - 2 * gap) // 3

    out = [f'<rect width="{W}" height="{H}" fill="#070709"/>']

    for idx, (slug, title, subtitle, mark_fn, logo_fn) in enumerate(CANDIDATES):
        col = idx % 2
        row = idx // 2
        x = pad + col * (cw + gap)
        y = pad + row * (ch + gap)

        dark_h = 228
        light_h = ch - dark_h
        uid_d = f"c{idx}d"
        uid_l = f"c{idx}l"

        out.append(
            f'<g>'
            f'<clipPath id="card{idx}"><rect x="{x}" y="{y}" width="{cw}" height="{ch}" rx="14"/></clipPath>'
            f'<g clip-path="url(#card{idx})">'
            f'<rect x="{x}" y="{y}" width="{cw}" height="{dark_h}" fill="#0B0B0D"/>'
            f'<rect x="{x}" y="{y + dark_h}" width="{cw}" height="{light_h}" fill="#F6F5F2"/>'
            f'<line x1="{x}" y1="{y + dark_h}" x2="{x + cw}" y2="{y + dark_h}" stroke="#27272F" stroke-width="1"/>'
            f"</g>"
            f'<rect x="{x}" y="{y}" width="{cw}" height="{ch}" rx="14" fill="none" stroke="#23232B" stroke-width="1.5"/>'
            f"</g>"
        )

        t_svg, tw_title = text_outlines(
            MONO_PATH, title, 10.5, x + 28, y + 30, "#A1A1AA", opsz=None, tracking_em=0.08, use_optical_kern=False
        )
        s_svg, _ = text_outlines(
            INTER_PATH, subtitle, 10.0, x + 46 + tw_title, y + 30, "#63636E", wght=460, opsz=16, tracking_em=0.01
        )
        out.append(t_svg)
        out.append(s_svg)
        out.append(f'<line x1="{x + 28}" y1="{y + 44}" x2="{x + cw - 28}" y2="{y + 44}" stroke="#1B1B22" stroke-width="1"/>')

        d_svg, dw, dh = logo_fn("dark", uid_d)
        max_dw = cw - 96
        d_scale = min(1.18, max_dw / dw)
        dx = x + 42
        dy = y + 48 + (dark_h - 48 - dh * d_scale) / 2.0
        out.append(f'<g transform="translate({dx:.2f} {dy:.2f}) scale({d_scale:.5f})">{d_svg}</g>')

        l_svg, lw, lh = logo_fn("light", uid_l)
        l_scale = min(0.76, (cw - 250) / lw)
        lx = x + 42
        ly = y + dark_h + (light_h - lh * l_scale) / 2.0
        out.append(f'<g transform="translate({lx:.2f} {ly:.2f}) scale({l_scale:.5f})">{l_svg}</g>')

        m_light = mark_fn("light", uid_l + "s")
        out.append(f'<line x1="{x + cw - 168}" y1="{y + dark_h + 24}" x2="{x + cw - 168}" y2="{y + ch - 24}" stroke="#E2E1DC" stroke-width="1"/>')
        out.append(f'<g transform="translate({x + cw - 142} {y + dark_h + (light_h - 46) / 2:.2f}) scale({46 / 88:.5f})">{m_light}</g>')
        out.append(f'<g transform="translate({x + cw - 72} {y + dark_h + (light_h - 24) / 2:.2f}) scale({24 / 88:.5f})">{m_light}</g>')

    svg_path = OUT / "contact-sheet.svg"
    svg_path.write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">\n'
        + "\n".join(out)
        + "\n</svg>\n"
    )
    if shutil.which("rsvg-convert"):
        subprocess.run(
            ["rsvg-convert", "-w", str(W), "-h", str(H), str(svg_path), "-o", str(OUT / "contact-sheet.png")],
            check=True,
        )


def main() -> None:
    write_standalone()
    write_contact_sheet()
    print(f"wrote {len(CANDIDATES)} logo families to {OUT}")


if __name__ == "__main__":
    main()
