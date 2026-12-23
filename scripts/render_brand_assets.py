#!/usr/bin/env python3
"""Measure Ping-Pong SVG brand lockups and render raster icon/social derivatives."""

from __future__ import annotations

import argparse
import html
import math
import re
import shutil
import xml.etree.ElementTree as ET
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

REPO_ROOT = Path(__file__).resolve().parent.parent
ASSETS_BRAND = REPO_ROOT / "assets" / "brand"
WEB_ROOT = REPO_ROOT / "web" / "dev-guild"
WEB_PUBLIC = WEB_ROOT / "public"
WEB_PUBLIC_BRAND = WEB_PUBLIC / "brand"
WEB_PUBLIC_ICONS = WEB_PUBLIC / "icons"
SITE_ROOT = REPO_ROOT / "site"

SVG_NS = "http://www.w3.org/2000/svg"
BG_DARK = "#090E20"
BUBBLE_LIGHT = "#FFFFFF"
DOT_ACCENT = "#61DBF5"

FONT_CSS = """
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    background: transparent;
  }
"""


def measure_source_svg(page, svg_text: str) -> dict[str, float]:
    """Mount an SVG in Chromium and measure its rendered bounding box."""
    wrapped = (
        f"<!doctype html><html><head><style>{FONT_CSS}</style></head>"
        f"<body><div id='stage' style='display:inline-block'>{svg_text}</div></body></html>"
    )
    page.set_content(wrapped, wait_until="load")
    bbox = page.evaluate(
        """() => {
            const svg = document.querySelector('#stage svg');
            if (!svg) return null;
            const ns = 'http://www.w3.org/2000/svg';
            const g = document.createElementNS(ns, 'g');
            for (const child of Array.from(svg.childNodes)) {
                if (child.nodeType === 1 && child.tagName.toLowerCase() !== 'title' && child.tagName.toLowerCase() !== 'desc' && child.tagName.toLowerCase() !== 'style') {
                    g.appendChild(child);
                }
            }
            svg.appendChild(g);
            const r = g.getBBox();
            const children = Array.from(g.children).map((el) => {
                const b = el.getBBox();
                return { tag: el.tagName, x: b.x, y: b.y, width: b.width, height: b.height };
            });
            return { x: r.x, y: r.y, width: r.width, height: r.height, children };
        }"""
    )
    if not bbox:
        raise RuntimeError("Failed to measure SVG bounding box")
    return bbox


def set_viewbox(svg_text: str, vb: str) -> str:
    """Replace the root viewBox attribute while keeping formatting clean."""
    updated, count = re.subn(r'viewBox="[^"]*"', f'viewBox="{vb}"', svg_text, count=1)
    if count != 1:
        raise RuntimeError("Expected single viewBox attribute in source SVG")
    return updated


def derive_lockups(page) -> None:
    """Generate final wordmark.svg, lockup-horizontal.svg, and lockup-stacked.svg from sources."""
    for name in ("wordmark", "lockup-horizontal"):
        src_path = ASSETS_BRAND / f"{name}.source.svg"
        src = src_path.read_text(encoding="utf-8")
        bbox = measure_source_svg(page, src)
        min_x = min(0.0, math.floor(bbox["x"]))
        min_y = min(0.0, math.floor(bbox["y"]))
        # Add subtle horizontal margin so fallback fonts never clip on GitHub/macOS/Linux.
        max_x = math.ceil(bbox["x"] + bbox["width"]) + 6
        max_y = max(40, math.ceil(bbox["y"] + bbox["height"]) + 2)
        vb = f"{min_x:g} {min_y:g} {max_x - min_x:g} {max_y - min_y:g}"
        out = set_viewbox(src, vb)
        (ASSETS_BRAND / f"{name}.svg").write_text(out, encoding="utf-8")
        print(f"Derived {name}.svg -> viewBox=\"{vb}\" (measured width={bbox['width']:.1f})")

    stacked_src = (ASSETS_BRAND / "lockup-stacked.source.svg").read_text(encoding="utf-8")
    bbox = measure_source_svg(page, stacked_src)
    center_x = 96.0
    half_span = max(
        center_x - bbox["x"],
        (bbox["x"] + bbox["width"]) - center_x,
        92.0,
    )
    half_ceil = math.ceil(half_span) + 6
    min_x = int(center_x - half_ceil)
    width = int(half_ceil * 2)
    min_y = min(0, math.floor(bbox["y"]))
    max_y = max(84, math.ceil(bbox["y"] + bbox["height"]) + 4)
    vb = f"{min_x} {min_y} {width} {max_y - min_y}"
    out = set_viewbox(stacked_src, vb)
    (ASSETS_BRAND / "lockup-stacked.svg").write_text(out, encoding="utf-8")
    print(f"Derived lockup-stacked.svg -> viewBox=\"{vb}\" (measured width={bbox['width']:.1f})")


def build_icon_svg(source_svg_path: Path, size: int, pad_ratio: float, rounded_radius: int | None) -> str:
    """Build an exact square SVG icon with centered white mark + cyan dot on #090E20."""
    tree = ET.fromstring(source_svg_path.read_text(encoding="utf-8"))
    parts: list[str] = []
    for elem in tree:
        tag = elem.tag.split("}")[-1]
        if tag in ("title", "desc", "metadata", "style"):
            continue
        attrs = dict(elem.attrib)
        if tag == "circle":
            attrs["fill"] = DOT_ACCENT
        else:
            attrs["fill"] = BUBBLE_LIGHT
        attr_str = " ".join(f'{k}="{html.escape(v)}"' for k, v in attrs.items())
        parts.append(f"    <{tag} {attr_str}/>")

    # Measure inner mark in the canonical 32x32 viewBox:
    # mark.svg shapes span roughly x: 2..30, y: 3.5..28.5 (center 16, 16)
    # mark-tiny.svg shapes span x: 1.5..30.5, y: 5..27 (center 16, 16)
    if source_svg_path.name == "mark-tiny.svg":
        inner_w, inner_h = 29.0, 22.0
    else:
        inner_w, inner_h = 28.0, 25.0
    max_dim = max(inner_w, inner_h)
    target_span = size * (1.0 - 2.0 * pad_ratio)
    scale = target_span / max_dim
    cx, cy = 16.0, 16.0
    tx = (size / 2.0) - cx * scale
    ty = (size / 2.0) - cy * scale

    rx_attr = f' rx="{rounded_radius}"' if rounded_radius else ""
    shapes = "\n".join(parts)
    return (
        f'<svg xmlns="{SVG_NS}" viewBox="0 0 {size} {size}" width="{size}" height="{size}">\n'
        f'  <rect width="{size}" height="{size}"{rx_attr} fill="{BG_DARK}"/>\n'
        f'  <g transform="translate({tx:.4f},{ty:.4f}) scale({scale:.6f})">\n'
        f"{shapes}\n"
        f"  </g>\n"
        f"</svg>"
    )


def render_svg_to_png(page, svg_markup: str, width: int, height: int, out_path: Path, transparent: bool = False) -> None:
    """Render SVG markup to an exact WxH PNG using Playwright Chromium."""
    out_path.parent.mkdir(parents=True, exist_ok=True)
    bg = "transparent" if transparent else "#FFFFFF"
    page.set_viewport_size({"width": width, "height": height})
    page.set_content(
        (
            f"<!doctype html><html><head><style>{FONT_CSS}"
            f"body {{ width:{width}px; height:{height}px; overflow:hidden; background:{bg}; }}"
            f"svg {{ display:block; width:{width}px; height:{height}px; }}"
            f"</style></head><body>{svg_markup}</body></html>"
        ),
        wait_until="load",
    )
    page.screenshot(path=str(out_path), omit_background=transparent, type="png")


def copy_static_svgs() -> None:
    """Copy SVGs into web/dev-guild/public/brand/, web/dev-guild/public/, and site/."""
    WEB_PUBLIC_BRAND.mkdir(parents=True, exist_ok=True)
    for name in (
        "mark.svg",
        "mark-tiny.svg",
        "mark-animated.svg",
        "wordmark.svg",
        "lockup-horizontal.svg",
        "lockup-stacked.svg",
        "favicon.svg",
    ):
        shutil.copy2(ASSETS_BRAND / name, WEB_PUBLIC_BRAND / name)

    shutil.copy2(ASSETS_BRAND / "favicon.svg", WEB_PUBLIC / "favicon.svg")
    shutil.copy2(ASSETS_BRAND / "favicon.svg", SITE_ROOT / "favicon.svg")


def build_ico_from_pngs(png_paths: list[Path], ico_paths: list[Path]) -> None:
    """Pack multiple PNG sizes into multi-resolution ICO files."""
    images = [Image.open(p).convert("RGBA") for p in png_paths]
    sizes = [im.size for im in images]
    for target in ico_paths:
        target.parent.mkdir(parents=True, exist_ok=True)
        images[-1].save(target, format="ICO", sizes=sizes, append_images=images[:-1])


def render_contact_sheet(page, out_path: Path) -> None:
    """Render a visual QA contact sheet covering all SVG lockups, icons, OG, and README banners."""
    import base64

    cards: list[tuple[str, str, str]] = []

    def svg_data_img(path: Path, bg: str = "#F5F7FB", img_css: str = "max-width:100%;max-height:180px;height:auto;") -> str:
        b64 = base64.b64encode(path.read_bytes()).decode("ascii")
        return (
            f"<div class='preview' style='background:{bg}'>"
            f"<img src='data:image/svg+xml;base64,{b64}' style='{img_css}display:block'/>"
            f"</div>"
        )

    def png_uri(path: Path) -> str:
        b64 = base64.b64encode(path.read_bytes()).decode("ascii")
        return f"data:image/png;base64,{b64}"

    for svg_name, bg in (
        ("mark.svg", "#FFFFFF"),
        ("mark-tiny.svg", "#FFFFFF"),
        ("mark-animated.svg", "#FFFFFF"),
        ("favicon.svg", "#E2E8F0"),
        ("wordmark.svg", "#FFFFFF"),
        ("lockup-horizontal.svg", "#FFFFFF"),
        ("lockup-stacked.svg", "#FFFFFF"),
    ):
        cards.append((svg_name, bg, svg_data_img(ASSETS_BRAND / svg_name, bg)))

    # PNG Icons
    for label, p, mask_guide in (
        ("icon-180.png / apple-touch-icon.png", WEB_PUBLIC_ICONS / "icon-180.png", False),
        ("icon-192.png", WEB_PUBLIC_ICONS / "icon-192.png", False),
        ("icon-512.png", WEB_PUBLIC_ICONS / "icon-512.png", False),
        ("maskable-512.png (with 80% safe circle)", WEB_PUBLIC_ICONS / "maskable-512.png", True),
    ):
        overlay = (
            "<div style='position:absolute;inset:10%;border:2px dashed #61DBF5;border-radius:50%;pointer-events:none'></div>"
            if mask_guide
            else ""
        )
        cards.append(
            (
                label,
                "#CBD5E1",
                f"<div class='preview' style='background:#CBD5E1'>"
                f"<div style='position:relative;width:140px;height:140px;flex:none'>"
                f"<img src='{png_uri(p)}' style='width:140px;height:140px;display:block'/>{overlay}</div></div>",
            )
        )

    # OG preview + big SVGs
    cards.append(
        (
            "opengraph-image.png (1200x630)",
            "#E2E8F0",
            f"<div class='preview' style='background:#E2E8F0'><img src='{png_uri(WEB_ROOT / 'app' / 'opengraph-image.png')}' style='width:100%;height:auto;display:block;border:1px solid #94A3B8'/></div>",
        )
    )
    for banner in (
        "hero-banner-dark.svg",
        "hero-banner-light.svg",
        "dev-tools-avatar-badge.svg",
        "dev-tools-avatar-badge-light.svg",
        "dev-tools-avatar-contact-card.svg",
        "architecture-diagram.svg",
    ):
        cards.append((banner, "#E2E8F0", svg_data_img(ASSETS_BRAND / banner, "#E2E8F0", "width:100%;height:auto;max-height:240px;")))

    card_html = []
    for title, _, body in cards:
        card_html.append(
            f"<div class='card'><div class='label'>{html.escape(title)}</div>{body}</div>"
        )

    doc = f"""<!doctype html>
<html>
<head>
<meta charset="utf-8">
<style>
  body {{
    margin: 0; padding: 24px; background: #0F172A; color: #F8FAFC;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  }}
  .grid {{
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 18px;
  }}
  .card {{
    background: #1E293B;
    border: 1px solid #334155;
    border-radius: 12px;
    padding: 12px;
  }}
  .label {{
    font-size: 13px;
    font-weight: 600;
    margin-bottom: 8px;
    color: #CBD5E1;
  }}
  .preview {{
    padding: 14px;
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 96px;
  }}
  .preview svg {{
    max-width: 100%;
    max-height: 180px;
    height: auto;
  }}
</style>
</head>
<body>
  <div class="grid">{''.join(card_html)}</div>
</body>
</html>"""

    page.set_viewport_size({"width": 1440, "height": 900})
    page.set_content(doc, wait_until="load")
    page.screenshot(path=str(out_path), full_page=True, type="png")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--contact-sheet", type=Path, default=None)
    args = parser.parse_args()

    with sync_playwright() as p:
        browser = p.chromium.launch()
        context = browser.new_context(device_scale_factor=1)
        page = context.new_page()

        # 1. Derive tight SVGs from .source.svg
        derive_lockups(page)

        # 2. Copy static SVGs
        copy_static_svgs()

        # 3. Render PNG icons
        icon_180_svg = build_icon_svg(ASSETS_BRAND / "mark.svg", 180, pad_ratio=0.17, rounded_radius=None)
        icon_192_svg = build_icon_svg(ASSETS_BRAND / "mark.svg", 192, pad_ratio=0.17, rounded_radius=None)
        icon_512_svg = build_icon_svg(ASSETS_BRAND / "mark.svg", 512, pad_ratio=0.17, rounded_radius=None)
        maskable_512_svg = build_icon_svg(ASSETS_BRAND / "mark.svg", 512, pad_ratio=0.22, rounded_radius=None)

        render_svg_to_png(page, icon_180_svg, 180, 180, WEB_PUBLIC / "apple-touch-icon.png", transparent=False)
        render_svg_to_png(page, icon_180_svg, 180, 180, SITE_ROOT / "apple-touch-icon.png", transparent=False)
        render_svg_to_png(page, icon_180_svg, 180, 180, WEB_PUBLIC_ICONS / "icon-180.png", transparent=False)
        render_svg_to_png(page, icon_192_svg, 192, 192, WEB_PUBLIC_ICONS / "icon-192.png", transparent=False)
        render_svg_to_png(page, icon_512_svg, 512, 512, WEB_PUBLIC_ICONS / "icon-512.png", transparent=False)
        render_svg_to_png(page, maskable_512_svg, 512, 512, WEB_PUBLIC_ICONS / "maskable-512.png", transparent=False)

        # 4. Render favicon.ico (16 uses mark-tiny on rounded dark plate, 32 & 48 use favicon.svg)
        tmp_dir = Path("/tmp/ping-pong-ico")
        tmp_dir.mkdir(parents=True, exist_ok=True)
        ico_16_svg = build_icon_svg(ASSETS_BRAND / "mark-tiny.svg", 32, pad_ratio=0.14, rounded_radius=7)
        favicon_svg_text = (ASSETS_BRAND / "favicon.svg").read_text(encoding="utf-8")
        p16 = tmp_dir / "16.png"
        p32 = tmp_dir / "32.png"
        p48 = tmp_dir / "48.png"
        render_svg_to_png(page, ico_16_svg, 16, 16, p16, transparent=True)
        render_svg_to_png(page, favicon_svg_text, 32, 32, p32, transparent=True)
        render_svg_to_png(page, favicon_svg_text, 48, 48, p48, transparent=True)
        build_ico_from_pngs([p16, p32, p48], [WEB_PUBLIC / "favicon.ico", SITE_ROOT / "favicon.ico"])
        shutil.rmtree(tmp_dir, ignore_errors=True)

        # 5. Render Open Graph / social preview PNGs (exact 1200x630 at 1x)
        og_svg_text = (ASSETS_BRAND / "opengraph-image.svg").read_text(encoding="utf-8")
        og_out = WEB_ROOT / "app" / "opengraph-image.png"
        social_out = ASSETS_BRAND / "social-preview.png"
        render_svg_to_png(page, og_svg_text, 1200, 630, og_out, transparent=False)
        shutil.copy2(og_out, social_out)

        if args.contact_sheet:
            args.contact_sheet.parent.mkdir(parents=True, exist_ok=True)
            render_contact_sheet(page, args.contact_sheet)
            print(f"Wrote contact sheet: {args.contact_sheet}")

        browser.close()


if __name__ == "__main__":
    main()
