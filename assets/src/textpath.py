"""Text as SVG outlines, so no artifact depends on a font being installed."""

from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen

_cache = {}


def _font(path):
    if path not in _cache:
        f = TTFont(path)
        _cache[path] = (f.getBestCmap(), f.getGlyphSet(), f["hmtx"], f["head"].unitsPerEm)
    return _cache[path]


def measure(path, text, size, tracking_em=0.0):
    """Advance width of `text` at `size` pixels, in pixels."""
    cmap, _, hmtx, upm = _font(path)
    track = tracking_em * upm
    w = sum(hmtx[cmap[ord(c)]][0] + track for c in text)
    if text:
        w -= track
    return w * size / upm


def path(path, text, size, x, y, fill, tracking_em=0.0):
    """Return an SVG group drawing `text` as outlines with its baseline at (x, y)."""
    cmap, glyphs, hmtx, upm = _font(path)
    s = size / upm
    track = tracking_em * upm
    parts = []
    pen_x = 0.0
    for c in text:
        gn = cmap[ord(c)]
        pen = SVGPathPen(glyphs)
        glyphs[gn].draw(pen)
        d = pen.getCommands()
        if d:
            parts.append(f'<path transform="translate({pen_x:.2f} 0)" d="{d}"/>')
        pen_x += hmtx[gn][0] + track
    return (
        f'<g transform="translate({x:.2f} {y:.2f}) scale({s:.6f} -{s:.6f})" '
        f'fill="{fill}">' + "".join(parts) + "</g>"
    )
