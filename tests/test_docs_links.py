"""Static check that local Markdown/HTML links, src, and srcset paths resolve."""
from __future__ import annotations

import pathlib
import re
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
CHECKED_FILES = (
    "README.md",
    "docs/ACTION.md",
    "docs/GOOD-FIRST-ISSUES.md",
    "site/index.html",
    "site/playground.html",
)

MD_LINK_RE = re.compile(r"\[[^\]]*\]\(([^)\s]+)(?:\s+\"[^\"]*\")?\)")
HTML_ATTR_RE = re.compile(r"""(?:href|src)=["']([^"']+)["']""", re.I)
SRCSET_RE = re.compile(r"""srcset=["']([^"']+)["']""", re.I)


def is_external(target: str) -> bool:
    return (
        not target
        or target.startswith(("#", "http://", "https://", "mailto:", "data:", "tel:"))
    )


def strip_fragment_and_query(target: str) -> str:
    return target.split("#", 1)[0].split("?", 1)[0]


def local_targets(text: str) -> list[str]:
    found: list[str] = []
    for m in MD_LINK_RE.finditer(text):
        t = strip_fragment_and_query(m.group(1).strip())
        if not is_external(t):
            found.append(t)
    for m in HTML_ATTR_RE.finditer(text):
        t = strip_fragment_and_query(m.group(1).strip())
        if not is_external(t):
            found.append(t)
    for m in SRCSET_RE.finditer(text):
        for candidate in m.group(1).split(","):
            part = candidate.strip().split()
            if not part:
                continue
            t = strip_fragment_and_query(part[0])
            if not is_external(t):
                found.append(t)
    return found


class DocsLinksTest(unittest.TestCase):
    def test_srcset_parser_extracts_local_candidates(self):
        html = '<picture><source srcset="a.svg 1x, assets/b.png 2x"></picture>'
        self.assertEqual(local_targets(html), ["a.svg", "assets/b.png"])

    def test_local_links_and_srcset_resolve(self):
        missing: list[str] = []
        for rel in CHECKED_FILES:
            doc = ROOT / rel
            if not doc.is_file():
                missing.append(f"{rel}: file does not exist")
                continue
            text = doc.read_text(encoding="utf-8")
            for target in local_targets(text):
                # site/ overlays brand assets at Pages build time in jekyll-gh-pages.yml.
                resolved = (doc.parent / target).resolve()
                if not resolved.exists():
                    if rel.startswith("site/") and (ROOT / target.lstrip("/")).exists():
                        continue
                    if rel.startswith("site/") and target.startswith(("icons/", "brand/")):
                        alt = ROOT / "web/dev-guild/public" / target
                        if alt.exists():
                            continue
                    if rel.startswith("site/") and target in ("favicon.svg", "favicon.ico", "apple-touch-icon.png"):
                        alt = ROOT / "web/dev-guild/public" / target
                        if alt.exists():
                            continue
                    if rel.startswith("site/") and target.startswith("docs/") and target.endswith(".html"):
                        md = ROOT / (target[:-5] + ".md")
                        if md.exists():
                            continue
                    missing.append(f"{rel} -> {target}")
        self.assertEqual(missing, [], "broken local links:\n" + "\n".join(missing))


if __name__ == "__main__":
    unittest.main()
