"""Validate the assembled SE 3421 HTML: tag balance, routes, anchors, quiz wiring.

Tag counting strips script/style bodies first, because JavaScript strings contain
things that look like tags. The home page is exempt from the rail/pager/quiz
requirements: it is a landing page, not a chapter.
"""
import re
from pathlib import Path

OUT = Path(__file__).resolve().parent / "SE3421_Mid_Solutions.html"
html = OUT.read_text(encoding="utf-8")

problems = []

# ---- 0. strip script/style bodies so their contents are not counted as tags ----
body = re.sub(r"<script\b[^>]*>.*?</script>", "<script></script>", html, flags=re.S)
body = re.sub(r"<style\b[^>]*>.*?</style>", "<style></style>", body, flags=re.S)

# ---- 1. tag balance ----
for tag in ["article", "section", "div", "table", "tr", "td", "th", "ul", "ol", "li",
            "dl", "pre", "figure", "svg", "nav", "header", "aside", "main", "button"]:
    open_n = len(re.findall(rf"<{tag}[\s>]", body))
    close_n = len(re.findall(rf"</{tag}>", body))
    if open_n != close_n:
        problems.append(f"tag <{tag}>: {open_n} open vs {close_n} close")

# ---- 2. routes ----
routes = re.findall(r'<article class="page" data-route="(\w+)"', html)
if len(routes) != len(set(routes)):
    problems.append(f"duplicate routes: {routes}")
for r in routes:
    # the tab strip is generated at runtime from data-tab, so only require that
    # every page carries a data-tab attribute; the home page also needs the
    # crest link that returns to it.
    if f'data-tab="' not in html:
        problems.append("no data-tab attributes found")
    if r != "home" and f'href="#{r}"' not in html:
        problems.append(f"route {r}: no anchor link")
if 'href="#home"' not in html:
    problems.append("home: no crest link back to it")

# ---- 3. shelf spines match the chapter order ----
spines = re.findall(r'<a class="spine" data-r="(\w+)"', html)
chapters = re.findall(r'<article class="page" data-route="(\w+)"[^>]*data-ch="\d"', html)
if spines != chapters:
    problems.append(f"spine order {spines} != chapter order {chapters}")

# ---- 4. quiz wiring ----
banks = set(re.findall(r'^\s{2}(\w+): \[', html, re.M))
used = re.findall(r'class="quiz" data-quiz="(\w+)"', html)
if set(used) - banks:
    problems.append(f"quiz boxes with no bank: {set(used) - banks}")
if banks - set(used):
    problems.append(f"quiz banks never used: {banks - set(used)}")
for m in re.finditer(r'^\s{2}(\w+): \[(.*?)\n  \],', html, re.M | re.S):
    key, b = m.group(1), m.group(2)
    n_q, n_a, n_w = b.count("{q:"), b.count(" a: "), b.count(", w: '")
    if not (n_q == n_a == n_w):
        problems.append(f"quiz bank {key}: {n_q} questions, {n_a} answers, {n_w} explanations")
    if n_q < 5:
        problems.append(f"quiz bank {key}: only {n_q} questions")

# ---- 5. source tags ----
srcs = re.findall(r'<span class="tag p">([^<]+)</span>', html)
paper_refs = [s for s in srcs if re.match(r"^\d{3} Q", s)]
for s in srcs:
    if not re.match(r"^\d{3} Q", s) and s != "Understood":
        problems.append(f"unexpected source tag: {s}")

# ---- 6. only real papers ----
valid = {"231", "232", "233", "241", "242", "243", "251", "252", "253", "261", "262"}
used_papers = {m for m in re.findall(r'<span class="tag p">(\d{3}) ', html)}
if used_papers - valid:
    problems.append(f"unknown paper ids: {used_papers - valid}")
if valid - used_papers:
    problems.append(f"papers never cited: {valid - used_papers}")

# ---- 7. no AI-template artefacts ----
for bad in ["CSE3811", "CSE 3811", "alpha-beta", "Minimax", "A* search", "CSE3811_Mid"]:
    if bad in html:
        problems.append(f"leftover from the AI template: {bad}")

# ---- 8. per-page requirements (home is exempt) ----
for art in re.findall(r'<article class="page".*?</article>', html, re.S):
    route = re.search(r'data-route="(\w+)"', art).group(1)
    if route == "home":
        continue
    n_sec = len(re.findall(r'<section class="sec"', art))
    if n_sec < 2:
        problems.append(f"{route}: only {n_sec} sections")
    for need in ['<nav class="rail"', '<nav class="pager"', 'class="understood"', 'class="quiz"',
                 'data-act="und"', 'data-act="quiz"']:
        if need not in art:
            problems.append(f"{route}: missing {need}")

# ---- 9. JS brace balance ----
for name, start in [("quiz", html.find("window.QUIZ = {")), ("runtime", html.find("const $ = (s, r = document)"))]:
    if start < 0:
        problems.append(f"js block {name} not found")
        continue
    src = html[start:html.find("</script>", start)]
    for o, c in [("{", "}"), ("(", ")"), ("[", "]")]:
        if src.count(o) != src.count(c):
            problems.append(f"js {name}: {o}{c} imbalance {src.count(o)} vs {src.count(c)}")

print(f"file: {OUT.name}  ({len(html):,} chars)")
print(f"routes ({len(routes)}): {routes}")
print(f"papers cited ({len(used_papers)}): {sorted(used_papers)}")
print(f"question cards: {html.count('<div class=\"q\">')}")
print(f"paper source tags: {len(paper_refs)}")
print(f"sections: {html.count('<section class=\"sec\"')}")
print(f"tables: {html.count('<table')}")
if problems:
    print("\nPROBLEMS:")
    for p in problems:
        print("  -", p)
    raise SystemExit(1)
print("\nOK: no structural problems found")
