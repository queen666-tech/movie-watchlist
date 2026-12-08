from flask import Blueprint, jsonify, request
from app.services.tmdb_service import search_movies, get_movie_details

movies_bp = Blueprint("movies", __name__)


@movies_bp.get("/api/movies/search")
def search():
    query = request.args.get("q", "").strip()
    if not query or len(query) > 120:
        return jsonify({"error": "q must contain 1 to 120 characters"}), 400
    data, status = search_movies(query)
    return jsonify(data), status


@movies_bp.get("/api/movies/<int:movie_id>")
def details(movie_id):
    if movie_id <= 0:
        return jsonify({"error": "Invalid movie ID"}), 400
    data, status = get_movie_details(movie_id)
    return jsonify(data), status
