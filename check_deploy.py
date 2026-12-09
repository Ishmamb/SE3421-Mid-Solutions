"""Confirm the deployed guide on GitHub serves correctly and is complete."""

import json
import pathlib
import re
import subprocess
import sys
import urllib.request

REPO = 'Ishmamb/SE3421-Mid-Solutions'
BRANCH = 'main'
RAW = f'https://raw.githubusercontent.com/{REPO}/{BRANCH}/SE3421_Mid_Solutions.html'
PAGE = f'https://github.com/{REPO}'


def token():
    p = subprocess.run(['git', 'credential', 'fill'],
                       input='protocol=https\nhost=github.com\n\n',
                       capture_output=True, text=True, timeout=60)
    for line in p.stdout.splitlines():
        if line.startswith('password='):
            return line.split('=', 1)[1].strip()
    return None


def head(url):
    req = urllib.request.Request(url, method='HEAD',
                                 headers={'User-Agent': 'se3421-check'})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return r.status, dict(r.headers)
    except urllib.error.HTTPError as e:
        return e.code, dict(e.headers)


def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'se3421-check'})
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.status, r.read()


print('--- repository page ---')
st, _ = head(PAGE)
print(f'  {PAGE}  ->  HTTP {st}')

print('\n--- raw guide ---')
st, hdrs = head(RAW)
size = hdrs.get('Content-Length', '?')
print(f'  {RAW}')
print(f'  ->  HTTP {st}, {size} bytes, {hdrs.get("Content-Type", "?")}')

st, body = get(RAW)
html = body.decode('utf-8')

checks = [
    ('the file is the full guide, not a stub', len(html) > 800000, f'{len(html)} chars'),
    ('it is complete HTML', html.rstrip().endswith('</html>'), html.rstrip()[-20:]),
    ('the title is set', '<title>' in html and 'SE 3421' in html, 'no matching <title>'),
    ('all ten routes are present',
     all(f'data-route="{r}"' in html for r in
         ['home', 'git', 'requirements', 'security', 'models', 'agile', 'docs',
          'testing', 'refactoring', 'strategy']), 'a route is missing'),
    ('the question cards are there', html.count('class="q"') >= 95,
     f'{html.count(chr(34) + "q" + chr(34))} cards'),
    ('the source tags are there', html.count('class="tag p"') >= 94,
     f'{html.count("tag p")} tags'),
    ('the figures are inlined', html.count('data:image/png;base64,') == 4,
     f'{html.count("data:image/png;base64,")} inlined images'),
    ('the CSS is inlined', '<style' in html, 'no inline <style>'),
    ('the JavaScript is inlined', '<script' in html, 'no inline <script>'),
    ('there are no leftover placeholders',
     not re.search(r'\{\{[^}]{0,40}\}\}', html), 'placeholders remain'),
]

print()
ok = True
for name, passed, detail in checks:
    print(f'  {"PASS" if passed else "FAIL"}  {name}  ({detail})')
    ok = ok and passed

# confirm the remote tree really has the source files too
print('\n--- remote file tree ---')
tok = token()
req = urllib.request.Request(
    f'https://api.github.com/repos/{REPO}/git/trees/{BRANCH}?recursive=1',
    headers={'Authorization': 'Bearer ' + tok,
             'Accept': 'application/vnd.github+json',
             'User-Agent': 'se3421-check'})
with urllib.request.urlopen(req, timeout=60) as r:
    tree = json.loads(r.read().decode())['tree']
paths = sorted(t['path'] for t in tree if t['type'] == 'blob')
for p in paths:
    print('  ', p)
print(f'  ({len(paths)} files)')

needed = ['README.md', 'build.py', 'validate.py', 'accuracy.py',
          'check_figs.py', 'journey.js', 'responsive.js',
          'assets/se-shell.css', 'assets/se-runtime.js', 'assets/se-quiz.js']
missing = [n for n in needed if n not in paths]
print('\n  required files missing:', missing or 'none')
ok = ok and not missing

print()
print('OK: the deployment is complete' if ok else 'PROBLEMS FOUND')
sys.exit(0 if ok else 1)
