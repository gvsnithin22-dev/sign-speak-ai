"""
SQLAlchemy ORM models for SignSpeak AI.

Tables:
- users
- recognition_history
- feedback
"""

from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Float, DateTime, Text
from database import Base


def utc_now() -> datetime:
    """Return current UTC timestamp."""
    return datetime.now(timezone.utc)


class User(Base):
    """Registered user metadata (minimal fields for privacy)."""

    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    email = Column(String(255), unique=True, nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)


class RecognitionHistory(Base):
    """Permitted gesture recognition log entries."""

    __tablename__ = "recognition_history"

    id = Column(Integer, primary_key=True, index=True)
    recognized_label = Column(String(80), nullable=False, index=True)
    confidence = Column(Float, nullable=False)
    timestamp = Column(DateTime(timezone=True), default=utc_now, nullable=False, index=True)


class Feedback(Base):
    """User feedback submissions."""

    __tablename__ = "feedback"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    email = Column(String(255), nullable=False)
    message = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)
