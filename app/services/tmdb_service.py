import os
import requests

API_ROOT = "https://api.themoviedb.org/3"
IMAGE_ROOT = "https://image.tmdb.org/t/p/w342"


def fetch_movies(path, params):
    token = os.getenv("TMDB_READ_TOKEN", "").strip()
    if not token:
        return {"error": "TMDB is not configured; set TMDB_READ_TOKEN"}, 503

    try:
        response = requests.get(
            API_ROOT + path,
            headers={"Authorization": f"Bearer {token}", "Accept": "application/json"},
            params=params,
            timeout=10,
        )
        if response.status_code == 404:
            return {"error": "Movie not found"}, 404
        response.raise_for_status()
        return response.json(), 200
    except (requests.RequestException, ValueError):
        return {"error": "External movie service unavailable"}, 502


def normalize_movie(movie):
    poster = movie.get("poster_path")
    return {
        "tmdb_id": movie.get("id"),
        "title": movie.get("title"),
        "overview": movie.get("overview") or "",
        "release_date": movie.get("release_date") or "",
        "vote_average": movie.get("vote_average"),
        "poster_url": IMAGE_ROOT + poster if poster else None,
    }


def get_popular_movies(page=1):
    data, status = fetch_movies("/movie/popular", {
        "language": "en-US",
        "page": page
    })

    if status != 200:
        return data, status

    return {
        "results": [
            normalize_movie(movie)
            for movie in data.get("results", [])
        ],
        "page": data.get("page", 1),
        "total_pages": data.get("total_pages", 1),
        "total_results": data.get("total_results", 0),
    }, 200


def search_movies(query, page=1):
    data, status = fetch_movies("/search/movie", {
        "query": query,
        "language": "en-US",
        "include_adult": "false",
        "page": page
    })

    if status != 200:
        return data, status

    return {
        "results": [
            normalize_movie(movie)
            for movie in data.get("results", [])
        ],
        "page": data.get("page", 1),
        "total_pages": data.get("total_pages", 1),
        "total_results": data.get("total_results", 0),
    }, 200


def get_movie_details(movie_id):
    data, status = fetch_movies(f"/movie/{movie_id}", {"language": "en-US"})
    if status != 200:
        return data, status
    return normalize_movie(data), 200
