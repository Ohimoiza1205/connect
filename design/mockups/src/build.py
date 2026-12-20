"""Builds self-contained mockup HTML files from src/*.html.
Replaces {{i:name}} with inline Lucide icons, {{mark}} with the Connect mark,
and {{css}} with mockup.css. Run: python3 design/mockups/src/build.py"""
import json, pathlib, re
here = pathlib.Path(__file__).parent
icons = json.loads((here / "icons.json").read_text())["icons"]
css = (here / "mockup.css").read_text()
mark = ((here.parent.parent.parent / "brand/logo/connect-mark.svg").read_text()
        .replace('width="256" height="256"', 'width="28" height="28" class="mark"'))
def icon(m):
    return ('<svg class="ic" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" '
            'stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" '
            f'aria-hidden="true">{icons[m.group(1)]}</svg>')
for src in sorted(here.glob("*.html")):
    html = src.read_text()
    html = html.replace("{{css}}", css).replace("{{mark}}", mark)
    html = re.sub(r"\{\{i:([a-z0-9-]+)\}\}", icon, html)
    (here.parent / src.name).write_text(html)
    print("built", src.name)
