from flask import Blueprint, jsonify, request, url_for
from flask_login import current_user, login_required
from sqlalchemy.exc import IntegrityError
from app.extensions import db
from app.models import Watchlist

watchlist_bp = Blueprint("watchlist", __name__)


def owned_item(item_id):
    # Always check the owner, not just the record ID.
    return db.session.scalar(db.select(Watchlist).filter_by(
        id=item_id, user_id=current_user.id
    ))


def validation_error(data, adding=False):
    if not isinstance(data, dict):
        return "A JSON object is required"
    allowed = ["status", "rating", "notes"]
    if adding:
        allowed.append("tmdb_id")
        movie_id = data.get("tmdb_id")
        if type(movie_id) is not int or movie_id <= 0:
            return "tmdb_id must be a positive integer"
    if any(key not in allowed for key in data):
        return "Unsupported field in request body"
    if not data:
        return "At least one field is required"
    if data.get("status", "planned") not in ("planned", "watched"):
        return "status must be planned or watched"
    rating = data.get("rating")
    if rating is not None and (type(rating) is not int or not 1 <= rating <= 10):
        return "rating must be null or an integer from 1 to 10"
    notes = data.get("notes")
    if notes is not None and (not isinstance(notes, str) or len(notes) > 1000):
        return "notes must be at most 1000 characters"
    return None


@watchlist_bp.get("/api/watchlist")
@login_required
def list_watchlist():
    rows = db.session.scalars(db.select(Watchlist).filter_by(
        user_id=current_user.id
    ).order_by(Watchlist.created_at.desc(), Watchlist.id.desc())).all()
    return jsonify({"items": [row.to_dict() for row in rows], "count": len(rows)})


@watchlist_bp.get("/api/watchlist/<int:item_id>")
@login_required
def get_watchlist_item(item_id):
    row = owned_item(item_id)
    if row is None:
        return jsonify({"error": "Record not found"}), 404
    return jsonify(row.to_dict())



@watchlist_bp.post("/api/watchlist")
@login_required
def add_to_watchlist():
    data = request.get_json(silent=True)
    error = validation_error(data, adding=True)
    if error:
        return jsonify({"error": error}), 400

    row = Watchlist(
        user_id=current_user.id,
        tmdb_id=data["tmdb_id"],
        status=data.get("status", "planned"),
        rating=data.get("rating"),
        notes=data.get("notes"),
    )
    try:
        db.session.add(row)
        db.session.flush()

        # Collect the response before committing.
        response_data = row.to_dict()
        item_id = row.id

        db.session.commit()

    except IntegrityError:
        db.session.rollback()
        return jsonify({"error": "Movie already in watchlist"}), 409

    response = jsonify(response_data)
    response.headers["Location"] = url_for(
        "watchlist.get_watchlist_item",
        item_id=item_id
    )
    return response, 201


@watchlist_bp.route("/api/watchlist/<int:item_id>", methods=["PUT", "PATCH"])
@login_required
def update_watchlist_item(item_id):
    row = owned_item(item_id)
    if row is None:
        return jsonify({"error": "Record not found"}), 404

    data = request.get_json(silent=True)
    error = validation_error(data)
    if error:
        return jsonify({"error": error}), 400
    if request.method == "PUT":
        if "status" not in data:
            return jsonify({"error": "PUT requires status"}), 400
        row.status = data["status"]
        row.rating = data.get("rating")
        row.notes = data.get("notes", "")
    else:
        if "status" in data:
            row.status = data["status"]
        if "rating" in data:
            row.rating = data["rating"]
        if "notes" in data:
            row.notes = data["notes"]

    response = row.to_dict()
    db.session.commit()
    return jsonify(response)


@watchlist_bp.delete("/api/watchlist/<int:item_id>")
@login_required
def delete_watchlist_item(item_id):
    row = owned_item(item_id)
    if row is None:
        return jsonify({"error": "Record not found"}), 404
    db.session.delete(row)
    db.session.commit()
    return "", 204
