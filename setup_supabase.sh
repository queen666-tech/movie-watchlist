#!/usr/bin/env bash
# Configure the project locally without printing or uploading database passwords.
set -euo pipefail
cd "$(dirname "$0")"
python3 scripts/configure_supabase.py
if [ ! -d .venv ]; then
  python3 -m venv .venv
fi
source .venv/bin/activate
python -m pip install -r requirements.txt
printf '\nConfiguration saved. Start the app: .venv/bin/python run.py\n'
