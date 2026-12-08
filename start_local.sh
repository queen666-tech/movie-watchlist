#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if [ ! -d .venv ]; then python3 -m venv .venv; fi
source .venv/bin/activate
python -m pip install -r requirements.txt
if [ ! -f .env ]; then
  cp .env.example .env
  python - <<'PY'
from pathlib import Path
from secrets import token_hex
p = Path('.env')
p.write_text(p.read_text().replace('SECRET_KEY=\n', 'SECRET_KEY=' + token_hex(32) + '\n'))
print('Generated a local-only SECRET_KEY in .env')
PY
fi
python run.py
