"""Application factory: configure Flask, Supabase/SQLite and register all API routes."""
import os

from dotenv import load_dotenv
from flask import Flask, jsonify, render_template
from sqlalchemy import text
from flask_wtf.csrf import CSRFError

from app.extensions import csrf, db, login_manager

from flask import session as flask_session
from sqlalchemy import text
from flask_login import login_required

def _database_url():
    """Use Supabase PostgreSQL when configured; SQLite for an offline demo."""
    raw = os.getenv("DATABASE_URL", "").strip()
    if not raw:
        return "sqlite:///local_watchlist.db"
    if raw.startswith(("postgres://", "postgresql://")):
        return "postgresql+psycopg://" + raw.split("://", 1)[1]
    return raw


def create_app(config=None):
    load_dotenv()
    app = Flask(__name__)
    app.config.update(
        SECRET_KEY=os.getenv("SECRET_KEY", ""),
        SQLALCHEMY_DATABASE_URI=_database_url(),
        SQLALCHEMY_TRACK_MODIFICATIONS=False,
        SQLALCHEMY_ENGINE_OPTIONS={"pool_pre_ping": True},
        SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SAMESITE="Lax",
        SESSION_COOKIE_SECURE=os.getenv("SECURE_COOKIES", "0") == "1",
        WTF_CSRF_ENABLED=True,
    )
    if config:
        app.config.update(config)
    if not app.config["SECRET_KEY"]:
        raise RuntimeError("SECRET_KEY is missing. Copy .env.example to .env and set a random SECRET_KEY.")

    db.init_app(app)

    @app.before_request
    
    def set_database_user_context():
        user_id = flask_session.get("_user_id")

        if isinstance(user_id, str) and user_id.isdigit():
            db.session.execute(
                text("SELECT set_config('app.user_id', :user_id, true)"),
                {"user_id": user_id}
            )

    login_manager.init_app(app)
    csrf.init_app(app)

    from app.models import User  # Ensure models are registered before create_all.

    @login_manager.user_loader
    def load_user(user_id):
        try:
            return db.session.get(User, int(user_id))
        except (TypeError, ValueError):
            return None

    @login_manager.unauthorized_handler
    def unauthorized():
        return jsonify({"error": "Authentication required"}), 401

    from app.routes.auth import auth_bp
    from app.routes.movies import movies_bp
    from app.routes.watchlist import watchlist_bp

    app.register_blueprint(auth_bp)
    app.register_blueprint(movies_bp)
    app.register_blueprint(watchlist_bp)

    @app.get("/")
    def index():
        return render_template("index.html")

    @app.get("/watchlist")
    @login_required
    def watchlist():
        return render_template("watchlist.html")

    @app.get("/account")
    @login_required
    def account():
        return render_template("account.html")

    @app.get("/login")
    def login_page():
        return render_template("login.html")

    @app.get("/register")
    def register_page():
        return render_template("register.html")

    @app.get("/api/health")
    def health():
        return jsonify({"status": "ok"}), 200

    @app.get("/api/health/db")
    def database_health():
        # No table contents or credentials are exposed by this diagnostic route.
        try:
            db.session.execute(text("SELECT 1"))
            return jsonify({"database": "connected"}), 200
        except Exception:
            db.session.rollback()
            app.logger.exception("Database health check failed")
            return jsonify({"database": "unavailable"}), 503

    @app.errorhandler(CSRFError)
    def csrf_failure(_error):
        return jsonify({"error": "Invalid or missing CSRF token"}), 400

    @app.errorhandler(404)
    def not_found(_error):
        return jsonify({"error": "Endpoint not found"}), 404

    @app.errorhandler(405)
    def method_not_allowed(_error):
        return jsonify({"error": "Method not allowed"}), 405

    @app.errorhandler(500)
    def internal_error(_error):
        db.session.rollback()
        return jsonify({"error": "Internal server error"}), 500

    # On SQLite, local tables can be created automatically. Existing Supabase tables
    # are never silently modified by app startup.
    if app.config["SQLALCHEMY_DATABASE_URI"].startswith("sqlite"):
        with app.app_context():
            db.create_all()
    return app
