"""Inline the CSS and JS sources into one self-contained index.html."""
from pathlib import Path

root = Path(__file__).parent
src = root / "src"
tpl = (src / "template.html").read_text()
css = (src / "style.css").read_text()
js_parts = [
    (src / "core.js").read_text(),
    (src / "cloud.js").read_text(),
    (src / "account.js").read_text(),
    (src / "games" / "numbers.js").read_text(),
    (src / "games" / "spatial.js").read_text(),
    (src / "games" / "people.js").read_text(),
    "boot();\n",
]
js = "\n".join(js_parts)
assert "</script" not in js.lower(), "JS must not contain a closing script tag"
out = tpl.replace("/*CSS*/", css).replace("/*JS*/", js)
pass
(root / "index.html").write_text(out)
print(f"index.html: {len(out):,} bytes")
