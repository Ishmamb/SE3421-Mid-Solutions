"""Create the GitHub repository for the SE 3421 guide and push to it.

Uses the token that Git Credential Manager already holds for github.com,
so no credential is written to disk or printed.
"""

import json
import pathlib
import subprocess
import sys
import urllib.error
import urllib.request

REPO_NAME = 'SE3421-Mid-Solutions'
DESCRIPTION = (
    'Self-contained revision guide for the UIU CSE 3421 / SE 3421 '
    'Software Engineering mid-term exams, built from all eleven past papers.'
)
VISIBILITY = 'public'


def get_token():
    """Ask Git Credential Manager for the stored github.com credential."""
    proc = subprocess.run(
        ['git', 'credential', 'fill'],
        input='protocol=https\nhost=github.com\n\n',
        capture_output=True, text=True, timeout=60)
    if proc.returncode != 0:
        sys.exit('git credential fill failed: ' + proc.stderr.strip())
    for line in proc.stdout.splitlines():
        if line.startswith('password='):
            token = line.split('=', 1)[1].strip()
            if token:
                return token
    sys.exit('no password returned by the credential manager')


def api(method, url, token, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header('Authorization', 'Bearer ' + token)
    req.add_header('Accept', 'application/vnd.github+json')
    req.add_header('X-GitHub-Api-Version', '2022-11-28')
    req.add_header('User-Agent', 'se3421-deploy')
    if data:
        req.add_header('Content-Type', 'application/json')
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return r.status, json.loads(r.read().decode() or '{}')
    except urllib.error.HTTPError as e:
        body = e.read().decode()
        try:
            return e.code, json.loads(body)
        except Exception:
            return e.code, {'message': body[:400]}


def main():
    token = get_token()

    status, user = api('GET', 'https://api.github.com/user', token)
    if status != 200:
        sys.exit(f'auth failed: {status} {user}')
    login = user.get('login')
    print('authenticated as:', login)

    url = f'https://api.github.com/repos/{login}/{REPO_NAME}'
    status, repo = api('GET', url, token)
    if status == 200:
        print('repository already exists:', repo.get('html_url'))
        print('default branch   :', repo.get('default_branch'))
        print('clone url        :', repo.get('clone_url'))
        return
    if status != 404:
        sys.exit(f'unexpected response looking up the repo: {status} {repo}')

    status, created = api('POST', 'https://api.github.com/user/repos', token, {
        'name': REPO_NAME,
        'description': DESCRIPTION,
        'private': VISIBILITY.lower() == 'private',
        'auto_init': False,
        'has_issues': True,
        'has_wiki': False,
    })
    if status not in (200, 201):
        sys.exit(f'could not create the repository: {status} {created}')

    print('created repository:', created.get('html_url'))
    print('clone url         :', created.get('clone_url'))
    print('default branch    :', created.get('default_branch'))


if __name__ == '__main__':
    main()
