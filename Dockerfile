FROM python:3.12-slim
ARG GIT_COMMIT
LABEL org.opencontainers.image.revision=$GIT_COMMIT

ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 HOME=/home/watchlist
WORKDIR /srv/watchlist
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt gunicorn==27.0.1 \
    && useradd --uid 10001 --create-home watchlist \
    && install -d -o 10001 -g 10001 /srv/watchlist/instance
COPY run.py ./
COPY app/ app/
COPY run.sh ./
RUN chmod +x run.sh

USER 10001
EXPOSE 8080
CMD ["./run.sh"]
