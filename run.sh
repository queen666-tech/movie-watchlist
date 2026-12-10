#!/bin/sh
exec gunicorn --bind 0.0.0.0:8080 --threads 4 run:app
