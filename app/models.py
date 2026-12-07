"""Database models aligned with the project's existing Supabase public tables."""
from flask_login import UserMixin
from sqlalchemy import BigInteger, Integer
from sqlalchemy.sql import func

from app.extensions import db

# PostgreSQL uses BIGINT; SQLite requires INTEGER for auto-generated PKs.
identifier_type = BigInteger().with_variant(Integer, "sqlite")


class User(UserMixin, db.Model):
    """An application account, identified by an email address."""

    __tablename__ = "users"
    id = db.Column(identifier_type, primary_key=True, autoincrement=True)
    username = db.Column(db.String(80), nullable=False)
    email = db.Column(db.String(255), nullable=False, unique=True)
    password_hash = db.Column(db.Text, nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), server_default=func.now(), nullable=False)

    def to_dict(self):
        # Never expose password hashes in JSON responses.
        return {"id": self.id, "username": self.username, "email": self.email}


class Watchlist(db.Model):
    """One saved movie per user and TMDB movie ID."""

    __tablename__ = "watchlist"
    id = db.Column(identifier_type, primary_key=True, autoincrement=True)
    user_id = db.Column(identifier_type, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    tmdb_id = db.Column(db.Integer, nullable=False)
    status = db.Column(db.String(20), nullable=False, server_default="planned", default="planned")
    rating = db.Column(db.Integer, nullable=True)
    notes = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), server_default=func.now(), nullable=False)
    __table_args__ = (db.UniqueConstraint("user_id", "tmdb_id", name="unique_user_movie"),)

    def to_dict(self):
        return {
            "id": self.id,
            "tmdb_id": self.tmdb_id,
            "status": self.status,
            "rating": self.rating,
            "notes": self.notes,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
