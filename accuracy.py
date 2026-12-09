"""Accuracy check: confirm every source tag in the guide points at a question
that really exists in that paper, and that the marks shown match the paper's own.

The papers use several layouts, all of which this parser now handles:

  A. "1. (a)" on one line, body, then "[2 Marks]" / "[4 Marks]"   (232)
  B. "1." then "(a)" on its own line, then "(2)" then the body     (233, 241-262)
  C. "1." then "(i)" on its own line, body, then a bare "2+4" line  (231)
  D. "1." then body, then a trailing bare "6" / "1+3+2" line       (231 Q2/Q4/Q5)

The critical detail is *where* the mark appears:

  * In layouts A and B the mark sits between the sub-label and the body.
  * In layouts C and D the mark sits *after* the body.

Layout D is why a naive parser drops 231's Q2/Q4/Q5: the trailing "6" is
attributed to the previous sub-question. The fix is to attach a trailing
mark to the question that owns the text block it follows, and to treat a
question that has sub-labels as a *split* question (its parts carry the
individual mark numbers while the parent question carries the total).
"""

import re
from pathlib import Path

HERE = Path(__file__).resolve().parent
ALLTXT = (HERE / "all_text.txt").read_text(encoding="utf-8")
HTML = (HERE / "SE3421_Mid_Solutions.html").read_text(encoding="utf-8")

# ---------------------------------------------------------------- split papers
blocks = {}
for m in re.finditer(r"FILE:\s*(\d{3})\s+[^\n]*\n(.*?)(?=\n={10,}|\Z)", ALLTXT, re.S):
    blocks[m.group(1)] = m.group(2)

SUB_LABEL = r"([a-z]{1,2}|i{1,3}|iv|v)"
MARK_NUM = r"(\d+(?:\s*\+\s*\d+)*)"

# Lines that are structural noise rather than question content.
NOISE = re.compile(
    r"^(United International University|Dept\. of Computer|Course Code:|"
    r"Course Title:|Total Marks:|Duration:|Any examinee|Mid ?-?Term Exam|"
    r"Answer All Questions|--- page|Instructions|\(Answer)", re.I)


def _norm(mark):
    return re.sub(r"\s+", "", mark)


def parse_paper(body):
    """Return {label: marks} for one paper.

    Labels are the paper's own: "1a", "1i", "3", "5" etc. For a question that
    is split into parts, the part labels carry the individual marks and the
    bare question label carries the total.
    """
    lines = body.split("\n")
    out = {}
    # ordered list of (label, marks) parts per question number
    parts = {}

    cur_q = None
    cur_sub = None
    # text accumulated for the current label (used to spot trailing marks)
    pending = []          # lines seen since the current label started
    q_has_sub = set()     # question numbers that carry sub-labels

    def flush_label(marks):
        """Attach a mark value to the label that is currently open."""
        nonlocal cur_q, cur_sub, pending
        if cur_q is None:
            return
        label = f"{cur_q}{cur_sub or ''}"
        if label not in out:
            out[label] = _norm(marks)
        pending = []

    for raw in lines:
        s = raw.strip()

        if not s or NOISE.match(s):
            continue

        # ---- "1. (a)" : question and sub-label on one line --------------
        m = re.match(rf"^(\d+)\.\s*\({SUB_LABEL}\)\s*$", s)
        if m:
            cur_q, cur_sub = m.group(1), m.group(2)
            q_has_sub.add(cur_q)
            pending = []
            continue

        # ---- "1." : new question ----------------------------------------
        m = re.match(r"^(\d+)\.\s*$", s)
        if m:
            cur_q, cur_sub = m.group(1), None
            pending = []
            continue

        # ---- "(a)" alone on a line ---------------------------------------
        m = re.match(rf"^\({SUB_LABEL}\)\s*$", s)
        if m and cur_q:
            cur_sub = m.group(1)
            q_has_sub.add(cur_q)
            pending = []
            continue

        # ---- "(2)" / "(2+4)" : mark between label and body ---------------
        m = re.match(rf"^\({MARK_NUM}\)\s*$", s)
        if m and cur_q:
            flush_label(m.group(1))
            continue

        # ---- "[2 Marks]" : mark between label and body -------------------
        m = re.match(rf"^\[\s*{MARK_NUM}\s*Marks?\s*\]", s, re.I)
        if m and cur_q:
            flush_label(m.group(1))
            continue

        # ---- bare "6" / "2+4" / "1+3+2" on its own line ------------------
        # Layout C/D: this mark belongs to the label whose text just ended.
        m = re.match(rf"^{MARK_NUM}$", s)
        if m and cur_q:
            # A bare number could also be a list item inside the body
            # (e.g. "1. do this"), but those always carry a dot.
            flush_label(m.group(1))
            continue

        # ---- ordinary body text ------------------------------------------
        if cur_q:
            pending.append(s)

    # ---- totals for questions that are split into parts -------------------
    for q in sorted(q_has_sub, key=lambda x: int(x)):
        vals = [out[k] for k in out if re.fullmatch(rf"{q}{SUB_LABEL}", k)]
        if vals:
            total = sum(int(x) for x in re.findall(r"\d+", " ".join(vals)))
            # the paper's own total wins if it stated one
            if q not in out:
                out[q] = str(total)

    # ---- "2+4" split questions (paper 231) -------------------------------
    # Paper 231 writes one mark line for the whole question, e.g. Q1 carries
    # "2+4" and its parts are (i)=2 and (ii)=4. The guide cites the parts, so
    # split the parent's mark string across its roman parts in order. The
    # split string is parked on the first roman part, because that is the
    # label the mark line was flushed onto.
    for q in ("1", "3"):
        first = out.get(f"{q}i")
        if not first or "+" not in first:
            continue
        parts = [int(x) for x in re.findall(r"\d+", first)]
        romans = ["i", "ii", "iii"]
        for roman, value in zip(romans, parts):
            out[f"{q}{roman}"] = str(value)

    return out


paper_marks = {pid: parse_paper(body) for pid, body in blocks.items()}

print("marks parsed from the paper text:")
for pid in sorted(paper_marks):
    print(f"  {pid}: {paper_marks[pid]}")

# ---------------------------------------------------------------- guide tags
cards = re.findall(
    r'<span class="tag p">(\d{3}) (Q[0-9a-z]+)</span><span class="tag m">([^<]*)</span>',
    HTML)


def guide_key(q):
    body = q[1:]                       # drop the Q
    m = re.match(r"^(\d+)(.*)$", body)
    return m.group(1) + m.group(2) if m else body


problems = []
matched = 0
marks_checked = 0
seen = {}

for pid, q, marks in cards:
    if pid not in blocks:
        problems.append(f"{pid} {q}: no such paper in the corpus")
        continue
    key = guide_key(q)
    seen.setdefault(pid, set()).add(key)
    pm = paper_marks[pid]
    if key not in pm:
        problems.append(f"{pid} {q}: the paper text has no entry for '{key}' "
                        f"(paper has: {sorted(pm)})")
        continue
    matched += 1

    # ---- compare the marks ---------------------------------------------
    want = re.sub(r"\s+", "", marks)
    got = pm[key]
    if want == got:
        marks_checked += 1
    else:
        # the guide may write the total for a multi-part question
        total = sum(int(x) for x in re.findall(r"\d+", got))
        if want.isdigit() and int(want) == total:
            marks_checked += 1
        else:
            problems.append(f"{pid} {q}: guide says '{want}' marks, paper says '{got}'")

print(f"\nsource tags matched to a real paper question: {matched}/{len(cards)}")
print(f"mark values confirmed against the paper: {marks_checked}/{len(cards)}")
print("\nsource tags by paper:")
for pid in sorted(seen):
    print(f"  {pid}: {', '.join(sorted(seen[pid]))}")

# every paper must be cited
missing = sorted(set(blocks) - set(seen))
if missing:
    problems.append(f"papers never cited in the guide: {missing}")

print()
if problems:
    print("PROBLEMS:")
    for p in problems:
        print("  -", p)
    raise SystemExit(1)
print("OK: every source tag points at a real paper question with the right marks")
