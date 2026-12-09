import re

from flask import Blueprint, jsonify, request
from flask_login import current_user, login_required, login_user, logout_user
from flask_wtf.csrf import generate_csrf
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from werkzeug.security import check_password_hash, generate_password_hash

from app.extensions import db
from app.models import User

auth_bp = Blueprint("auth", __name__)
EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")


@auth_bp.get("/api/auth/csrf")
def csrf_token():
    return jsonify({"csrf_token": generate_csrf()}), 200



@auth_bp.post("/api/auth/register")
def register():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"error": "A JSON object is required"}), 400

    username = data.get("username")
    email = data.get("email")
    password = data.get("password")
    if not isinstance(username, str) or not 2 <= len(username.strip()) <= 80:
        return jsonify({"error": "Username must be 2–80 characters"}), 400
    if not isinstance(email, str) or len(email) > 255 or not EMAIL_RE.fullmatch(email.strip()):
        return jsonify({"error": "Enter a valid email address"}), 400
    if not isinstance(password, str) or not 8 <= len(password) <= 128:
        return jsonify({"error": "Password must be 8–128 characters"}), 400

    email = email.strip().lower()
    password_hash = generate_password_hash(password, method="pbkdf2:sha256:1000000")

    try:
        result = db.session.execute(
            text("""
                SELECT id, username, email, password_hash, created_at
                FROM public.register_user(
                    CAST(:username AS varchar),
                    CAST(:email AS varchar),
                    CAST(:password_hash AS text)
                )
            """),
            {
                "username": username.strip(),
                "email": email,
                "password_hash": password_hash,
            }
        ).mappings().one()

        user = User(**dict(result))
        db.session.commit()

    except IntegrityError:
        db.session.rollback()
        return jsonify({"error": "Email already registered"}), 409

    login_user(user)
    return jsonify({"user": user.to_dict()}), 201



@auth_bp.post("/api/auth/login")
def login():
    data = request.get_json(silent=True)
    if not isinstance(data, dict) or not isinstance(data.get("email"), str) or not isinstance(data.get("password"), str):
        return jsonify({"error": "Email and password are required"}), 400
    email = data["email"].strip().lower()

    #user = db.session.scalar(db.select(User).filter_by(email=email))
    #Now uses a restricted database function to find a user's account by email during login,
    #instead of giving the application unrestricted access to the users table.
    result = db.session.execute(
        text("""
            SELECT id, username, email, password_hash, created_at
            FROM public.lookup_user_for_login(:email)
        """),
        {"email": email}
    ).mappings().first()

    user = User(**dict(result)) if result else None

    if not user or not check_password_hash(user.password_hash, data["password"]):
        return jsonify({"error": "Invalid email or password"}), 401
    login_user(user)
    return jsonify({"user": user.to_dict()}), 200


@auth_bp.post("/api/auth/logout")
@login_required
def logout():
    logout_user()
    return jsonify({"message": "Signed out"}), 200


@auth_bp.get("/api/auth/me")
@login_required
def me():
    return jsonify({"user": current_user.to_dict()}), 200


@auth_bp.patch("/api/auth/username")
@login_required
def update_username():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"error": "A JSON object is required"}), 400

    username = data.get("username")

    if not isinstance(username, str) or not 2 <= len(username.strip()) <= 80:
        return jsonify({"error": "Username must be 2-80 characters"}), 400

    current_user.username = username.strip()

    response_data = current_user.to_dict()
    db.session.commit()

    return jsonify({"user": response_data}), 200


@auth_bp.patch("/api/auth/password")
@login_required
def update_password():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"error": "A JSON object is required"}), 400

    current_password = data.get("current_password")
    new_password = data.get("new_password")

    if not isinstance(current_password, str) or not isinstance(new_password, str):
        return jsonify({"error": "Current and new passwords are required"}), 400

    if not 8 <= len(new_password) <= 128:
        return jsonify({"error": "Password must be 8-128 characters"}), 400

    if current_password == new_password:
        return jsonify({"error": "New password must be different from your current password"}), 400

    if not check_password_hash(current_user.password_hash, current_password):
        return jsonify({"error": "Current password is incorrect"}), 400

    current_user.password_hash = generate_password_hash(
        new_password,
        method="pbkdf2:sha256:1000000"
    )

    db.session.commit()

    return jsonify({"message": "Password updated successfully"}), 200
