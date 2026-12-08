"""One-time local helper: safely save a Supabase Postgres URI in .env.

This script never prints credentials, and never contacts Supabase itself.
Run locally on your own laptop; do NOT commit the resulting .env file.
"""
from __future__ import annotations

import getpass
import os
import re
import secrets
import sys
from pathlib import Path
from urllib.parse import parse_qsl, quote, urlencode, urlsplit, urlunsplit

ROOT = Path(__file__).resolve().parents[1]
ENV = ROOT / '.env'
PROJECT_REF = 'wmhhueqvggsrafdvjfzy'


def prepare_uri(raw_uri: str, password: str = '') -> str:
    """Normalise the official Supabase URI to a Psycopg v3 SQLAlchemy URI."""
    raw_uri = raw_uri.strip().strip('"\'')
    if not raw_uri:
        raise ValueError('The connection URI is empty.')
    marker = re.compile(r'\[(YOUR[-_]PASSWORD|PASSWORD)\]', re.IGNORECASE)
    if marker.search(raw_uri):
        if not password:
            raise ValueError('The URI has a password placeholder: please enter your database password.')
        raw_uri = marker.sub(lambda _: quote(password, safe=''), raw_uri)
    parts = urlsplit(raw_uri)
    if parts.scheme not in ('postgresql', 'postgres', 'postgresql+psycopg'):
        raise ValueError('Use the PostgreSQL connection URI from Supabase Connect (not the API URL).')
    if not parts.username or not parts.hostname:
        raise ValueError('Connection URI must include a username and hostname.')
    if PROJECT_REF not in (parts.username + ' ' + parts.hostname):
        raise ValueError('This URI is not for the expected movie-watchlist Supabase project.')
    if parts.password is None:
        if not password:
            raise ValueError('No database password supplied.')
        # The username is URL-safe (but we encode it as a precaution).
        username = quote(parts.username, safe='.')
        host = parts.hostname
        if ':' in host:
            host = f'[{host}]'
        port = f':{parts.port}' if parts.port else ''
        netloc = f'{username}:{quote(password, safe="")}@{host}{port}'
    else:
        netloc = parts.netloc
    query = dict(parse_qsl(parts.query, keep_blank_values=True))
    query['sslmode'] = 'require'
    return urlunsplit(('postgresql+psycopg', netloc, parts.path or '/postgres', urlencode(query), ''))


def update_env(database_url: str, path: Path = ENV) -> None:
    """Keep existing TMDB/Flask secrets while updating only DATABASE_URL."""
    content = path.read_text(encoding='utf-8') if path.exists() else ''
    pairs = {}
    for line in content.splitlines():
        if line.strip() and not line.lstrip().startswith('#') and '=' in line:
            key, value = line.split('=', 1)
            pairs[key.strip()] = value
    pairs['DATABASE_URL'] = database_url
    pairs.setdefault('TMDB_READ_TOKEN', '')
    if not pairs.get('SECRET_KEY'):
        pairs['SECRET_KEY'] = secrets.token_hex(32)
    pairs.setdefault('SECURE_COOKIES', '0')
    lines = [
        '# PRIVATE LOCAL CONFIG - DO NOT SHARE OR COMMIT TO GIT.',
        '# Supabase database: movie-watchlist (eu-west-2).',
        *[f'{key}={val}' for key, val in pairs.items()],
    ]
    # Restrict read/write permissions before saving credentials.
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, 'w', encoding='utf-8') as f:
        f.write('\n'.join(lines) + '\n')
    os.chmod(path, 0o600)


def main() -> int:
    print('Movie Watchlist - Supabase local connection setup')
    print('Supabase project:', PROJECT_REF, '(London)')
    print('Paste the Session Pooler / Direct URI from the official Supabase Connect page.')
    print('It will be hidden while typing/pasting. Passwords and URLs will not be printed.')
    raw = getpass.getpass('Database connection URI: ')
    password = ''
    if re.search(r'\[(?:YOUR[-_]PASSWORD|PASSWORD)\]', raw, re.IGNORECASE):
        password = getpass.getpass('Database password (hidden): ')
    try:
        configured = prepare_uri(raw, password)
    except ValueError as exc:
        print('Could not configure connection:', exc, file=sys.stderr)
        return 1
    update_env(configured)
    print('Saved .env with DATABASE_URL, sslmode=require, and a Flask SECRET_KEY.')
    print('Next: source .venv/bin/activate && python run.py')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
