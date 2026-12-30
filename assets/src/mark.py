"""The workflow-supervisor mark, defined once.

A square aperture with a solid square rotated 45 degrees inside it: the work as
the builder produced it, and the same work as the reviewer reads it. The two
never coincide, which is the point.

Geometry sits on a 32-unit grid with whole-number painted edges so the mark
stays crisp at 16/32/64px.
"""

GRID = 32.0
STROKE = 3.0

# frame: stroke-width 3 centred on 4.5..27.5, so the painted edges land on 3 and 29
FRAME = dict(x=4.5, y=4.5, side=23.0)
# inner square, sized so its corners sit at radius 7 from the centre (16, 16)
CORE = dict(x=11.05, y=11.05, side=9.9)


def svg(x: float, y: float, size: float, ink: str, stroke: float = STROKE) -> str:
    """Return the mark as an SVG group, top-left at (x, y), `size` units tall."""
    s = size / GRID
    f, c = FRAME, CORE
    return (
        f'<g transform="translate({x:.2f} {y:.2f}) scale({s:.6f})">'
        f'<rect x="{f["x"]}" y="{f["y"]}" width="{f["side"]}" height="{f["side"]}" '
        f'fill="none" stroke="{ink}" stroke-width="{stroke}"/>'
        f'<rect x="{c["x"]}" y="{c["y"]}" width="{c["side"]}" height="{c["side"]}" '
        f'transform="rotate(45 16 16)" fill="{ink}"/>'
        f"</g>"
    )
