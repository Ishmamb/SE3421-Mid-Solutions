"""Assemble the SE 3421 Mid Solutions single-file HTML from the shell + chapters.

Reads:
  assets/se-part1.html      (home page + head/body skeleton, with /*SE-CSS*/ and /*SE-JS*/)
  assets/se-shell.css
  assets/se-quiz.js
  assets/se-runtime.js
  assets/ch-*.html         (chapter fragments, in order)

Writes:
  SE3421_Mid_Solutions.html
"""
import re
from pathlib import Path

BASE = Path(__file__).resolve().parent
ASSETS = BASE / "assets"
OUT = BASE / "SE3421_Mid_Solutions.html"

CHAPTER_ORDER = [
    "ch-git.html",
    "ch-requirements.html",
    "ch-security.html",
    "ch-models.html",
    "ch-agile.html",
    "ch-docs.html",
    "ch-testing.html",
    "ch-refactoring.html",
    "ch-strategy.html",
]


def read(p: Path) -> str:
    return p.read_text(encoding="utf-8")


def main() -> int:
    shell = read(ASSETS / "se-part1.html")
    css = read(ASSETS / "se-shell.css")
    quiz_js = read(ASSETS / "se-quiz.js")
    runtime_js = read(ASSETS / "se-runtime.js")

    chapters = []
    for name in CHAPTER_ORDER:
        p = ASSETS / name
        if not p.exists():
            raise SystemExit(f"missing chapter fragment: {name}")
        frag = read(p).strip()
        start = frag.find("<article")
        if start < 0:
            raise SystemExit(f"{name} has no <article>")
        frag = frag[start:]
        if "</article>" not in frag:
            raise SystemExit(f"{name} has no closing </article>")
        chapters.append(frag)

    # 1) inline the CSS
    if "/*SE-CSS*/" not in shell:
        raise SystemExit("CSS placeholder missing")
    shell = shell.replace("/*SE-CSS*/", css)

    # 2) inline the JS: quiz bank first (window.QUIZ), then the runtime.
    #    Replace the whole <script>/*SE-JS*/</script> tag, not just the comment,
    #    so the closing tag is not doubled.
    js = (
        "<script>\n"
        + quiz_js.strip()
        + "\n</script>\n<script>\n"
        + runtime_js.strip()
        + "\n</script>"
    )
    if "<script>/*SE-JS*/</script>" not in shell:
        raise SystemExit("JS placeholder missing")
    shell = shell.replace("<script>/*SE-JS*/</script>", js)

    # 3) drop the chapter fragments in place
    if "<!--SE-CHAPTERS-->" not in shell:
        raise SystemExit("chapter placeholder missing")
    shell = shell.replace("<!--SE-CHAPTERS-->", "\n".join(chapters))

    OUT.write_text(shell, encoding="utf-8")

    # ---- verification of the assembled file ----
    out = read(OUT)
    checks = {
        "size": f"{len(out):,} chars",
        "articles": len(re.findall(r'<article class="page"', out)),
        "chapters": len(re.findall(r'data-ch="\d"', out)),
        "question cards": len(re.findall(r'<div class="q">', out)),
        "model answers": len(re.findall(r'class="ans"', out)),
        "quiz boxes": len(re.findall(r'class="quiz" data-quiz=', out)),
        "quiz banks": len(re.findall(r'^\s{2}\w+: \[', quiz_js, re.M)),
        "sections": len(re.findall(r'<section class="sec"', out)),
        "tables": len(re.findall(r'<table', out)),
        "code blocks": len(re.findall(r'class="code"', out)),
        "unreplaced placeholders": len(re.findall(r'SE-(?:CSS|JS|CHAPTERS)', out)),
    }
    print("ASSEMBLED:", OUT)
    for k, v in checks.items():
        print(f"  {k:<24} {v}")

    # every quiz data-quiz key must exist in the QUIZ bank
    bank_keys = set(re.findall(r'^\s{2}(\w+): \[', quiz_js, re.M))
    used = set(re.findall(r'class="quiz" data-quiz="(\w+)"', out))
    missing = used - bank_keys
    extra = bank_keys - used
    print("  quiz keys used        ", sorted(used))
    if missing:
        print("  !! MISSING BANKS:", sorted(missing))
    if extra:
        print("  !! UNUSED BANKS:", sorted(extra))

    # every data-act=quiz button must sit in an article that has a .quiz
    arts = re.findall(r'<article class="page".*?</article>', out, re.S)
    for a in arts:
        route = re.search(r'data-route="(\w+)"', a).group(1)
        if 'data-act="quiz"' in a and 'class="quiz"' not in a:
            print(f"  !! {route}: quiz button with no quiz box")
        if '<nav class="pager">' not in a and 'data-ch=' in a:
            print(f"  !! {route}: no pager")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
