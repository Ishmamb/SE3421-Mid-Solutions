# SE 3421 — Software Engineering Mid Solutions

A self-contained revision guide for the **CSE 3421 / SE 3421 Software Engineering**
mid-term examinations at UIU, built from all **eleven** past papers.

| | |
|---|---|
| Papers covered | 231, 232, 233, 241, 242, 243, 251, 252, 253, 261, 262 |
| Question cards | 95 (every one traced to a real paper question) |
| Quiz banks | 9 |
| Chapters | Git · Requirements · Security · Process Models · Scrum/XP · Documentation · Testing · Refactoring · Exam Strategy |

## The guide

Open **`SE3421_Mid_Solutions.html`** in any browser. It is a single file with no
build step and no network dependency — the CSS, the JavaScript, the quiz data and
the exam-paper figures are all inlined.

What it gives you per topic:

- **Theory and basics** — the concepts, written to be read the night before.
- **How it is asked** — a table of the question patterns that repeat across papers.
- **Questions and model answers** — each card tagged with its paper and question
  (`243 Q4b`) and the marks it is worth, with the answer hidden behind a reveal.
- **Diagrams, commands and worked traces** — git command sequences, refactoring
  listings, model-choice tables.

Navigation is hash-based, so any chapter can be linked directly
(`SE3421_Mid_Solutions.html#refactoring`). Progress, best quiz scores and a
**practice mode** (answers hidden) persist in `localStorage`.

## How the pieces fit together

```
assets/se-part1.html      the page shell and styles
assets/se-shell.css       all styling
assets/se-runtime.js      routing, rails, reveal buttons, progress
assets/se-quiz.js         the nine quiz banks
assets/ch-*.html          one fragment per chapter
        |
        v
   build.py  --->  SE3421_Mid_Solutions.html
```

`build.py` assembles the shell, the nine chapter fragments, the quiz data and the
runtime into the single output file. Edit a chapter fragment and re-run it.

## Verification

The guide is checked mechanically rather than by eye.

```bash
python build.py        # assemble the single-file guide
python validate.py     # structure: routes, cards, answers, quizzes, placeholders
python accuracy.py     # every source tag and mark value against the papers
python check_figs.py   # embedded PNGs are complete and valid
node journey.js        # 140 browser checks (jsdom)
node responsive.js     # 35 layout checks at several viewport sizes
```

`accuracy.py` is the important one. It re-parses the eleven papers and checks that
every `<span class="tag p">243 Q4b</span>` in the guide points at a question that
really exists in that paper, with the marks the paper itself states.

```
source tags matched to a real paper question: 94/94
mark values confirmed against the paper: 94/94
```

### The paper conventions the checker understands

The papers are not laid out consistently, and the checker handles each form:

| Layout | Example |
|---|---|
| `1. (a)` then body then `[2 Marks]` | paper 232 |
| `1.` then `(a)` then `(2)` then body | papers 233, 241–262 |
| `1.` then `(i)` then body then a bare `2+4` | paper 231 |
| `1.` then body then a trailing bare `6` | paper 231, questions 2, 4, 5 |

Some questions are a single part (`242 Q5`) where a sibling paper splits the same
question into two (`242 Q5a`, `242 Q5b`). The guide cites the form the paper
actually uses.

## Working on the papers

The eleven source PDFs are deliberately **not** committed. To work from the papers:

```bash
python extract.py      # writes all_text.txt and img_*.png
```

Both are gitignored, along with `node_modules/`.

## Requirements

- Python 3 for the build and checks
- Node.js for the two browser scripts (`npm install` pulls in `jsdom`)

## Notes

- One card, `233 Q5a`, is labelled **Self-test drill** rather than a paper
  reference: paper 233 has no conceptual refactoring question, so the drill is
  presented as practice and points to the real `232 Q5a`.
- Where a paper is internally inconsistent — 231 prints one `2+4` line for a
  two-part question, 241 Q4b says six blocks and lists five — the guide follows
  the paper and says so in a note.
