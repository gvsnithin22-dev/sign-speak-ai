"""
FastAPI Backend Application for SignSpeak AI.

Provides REST endpoints for:
- Health & ML model readiness (/api/health, /api/labels)
- Real-time webcam frame gesture prediction (/api/predict)
- Consent-based recognition history (/api/history)
- Feedback submissions (/api/feedback)
- Minimal user metadata (/api/users)
"""

from __future__ import annotations

import base64
import logging
import os
import time
from collections import defaultdict, deque
from contextlib import asynccontextmanager
from typing import Deque, Dict, List, Optional

from fastapi import Depends, FastAPI, File, Form, HTTPException, Request, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.orm import Session

from database import get_db, init_db
from models import Feedback, RecognitionHistory, User
from recognition import GestureRecognizer
from schemas import (
    FeedbackCreate,
    FeedbackItem,
    FeedbackResponse,
    HealthResponse,
    HistoryCreateRequest,
    HistoryItem,
    HistoryResponse,
    LabelsResponse,
    PredictJsonRequest,
    PredictResponse,
    UserCreate,
    UserItem,
)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("signspeak.api")

MAX_UPLOAD_BYTES = 5 * 1024 * 1024  # 5 MB frame limit
ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/jpg", "image/png", "image/webp", "application/octet-stream"}


class SlidingWindowRateLimiter:
    """Simple per-IP sliding-window rate limiter for API protection."""

    def __init__(self, max_requests: int, window_seconds: float) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._buckets: Dict[str, Deque[float]] = defaultdict(deque)

    def check(self, client_key: str) -> None:
        now = time.monotonic()
        bucket = self._buckets[client_key]
        while bucket and now - bucket[0] > self.window_seconds:
            bucket.popleft()
        if len(bucket) >= self.max_requests:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Rate limit exceeded. Please slow down requests.",
            )
        bucket.append(now)


predict_limiter = SlidingWindowRateLimiter(max_requests=30, window_seconds=1.0)
feedback_limiter = SlidingWindowRateLimiter(max_requests=10, window_seconds=60.0)

recognizer: Optional[GestureRecognizer] = None


def get_recognizer() -> GestureRecognizer:
    """Return initialized GestureRecognizer instance."""
    global recognizer
    if recognizer is None:
        recognizer = GestureRecognizer()
    return recognizer


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Initialize SQLite tables and MediaPipe/ML recognizer on startup."""
    init_db()
    rec = get_recognizer()
    logger.info(
        "SignSpeak AI started | MediaPipe ready=%s | Model trained=%s",
        rec.mediapipe_ready,
        rec.model_trained,
    )
    yield
    if rec.detector is not None:
        rec.detector.close()


app = FastAPI(
    title="SignSpeak AI API",
    description=(
        "Real-time Indian Sign Language (ISL) hand landmark detection, "
        "gesture classification, and consent-based history API."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

cors_origins_env = os.getenv(
    "CORS_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173",
)
allowed_origins = [origin.strip() for origin in cors_origins_env.split(",") if origin.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)


def _client_ip(request: Request) -> str:
    return request.client.host if request.client else "unknown"


@app.get("/api/health", response_model=HealthResponse, tags=["System"])
def health_check(db: Session = Depends(get_db)) -> HealthResponse:
    """Check backend, database, MediaPipe, and ML model availability."""
    rec = get_recognizer()
    db_ok = True
    try:
        db.execute(text("SELECT 1"))
    except Exception:
        db_ok = False

    return HealthResponse(
        status="ok" if (rec.mediapipe_ready and db_ok) else "degraded",
        backend_ready=True,
        model_available=rec.model_trained,
        model_message=rec.model_message,
        supported_labels=rec.labels,
        mediapipe_ready=rec.mediapipe_ready,
        database_ready=db_ok,
    )


@app.get("/api/labels", response_model=LabelsResponse, tags=["Model"])
def get_supported_labels() -> LabelsResponse:
    """Return gesture labels supported by the currently loaded ML model."""
    rec = get_recognizer()
    return LabelsResponse(
        trained=rec.model_trained,
        labels=rec.labels,
        message=rec.model_message,
    )


@app.post("/api/model/reload", response_model=LabelsResponse, tags=["Model"])
def reload_model() -> LabelsResponse:
    """Reload gesture_model.pkl from disk after offline training."""
    rec = get_recognizer()
    rec.reload_model()
    return LabelsResponse(
        trained=rec.model_trained,
        labels=rec.labels,
        message=rec.model_message,
    )


@app.post("/api/predict", response_model=PredictResponse, tags=["Recognition"])
async def predict_gesture(
    request: Request,
    file: Optional[UploadFile] = File(default=None),
    save_history: bool = Form(default=False),
    db: Session = Depends(get_db),
) -> PredictResponse:
    """
    Process a single webcam image frame in memory (never saved to disk),
    extract MediaPipe hand landmarks, and predict the ISL gesture if trained.
    Supports multipart/form-data (`file`) or application/json (`image` base64).
    """
    predict_limiter.check(_client_ip(request))
    rec = get_recognizer()

    image_bytes: Optional[bytes] = None
    consent_save = bool(save_history)

    content_type = (request.headers.get("content-type") or "").lower()
    if file is not None:
        if file.content_type and file.content_type.lower() not in ALLOWED_IMAGE_TYPES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Unsupported image content type: {file.content_type}",
            )
        image_bytes = await file.read(MAX_UPLOAD_BYTES + 1)
        if len(image_bytes) > MAX_UPLOAD_BYTES:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail="Image frame exceeds 5 MB size limit.",
            )
    elif "application/json" in content_type:
        raw_json = await request.json()
        payload = PredictJsonRequest.model_validate(raw_json)
        consent_save = payload.save_history
        encoded = payload.image.split(",", 1)[1] if "," in payload.image else payload.image
        try:
            image_bytes = base64.b64decode(encoded, validate=True)
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid base64 image payload.",
            ) from exc
        if len(image_bytes) > MAX_UPLOAD_BYTES:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail="Image frame exceeds 5 MB size limit.",
            )
    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Provide a multipart image 'file' or JSON 'image' base64 payload.",
        )

    frame = rec.decode_image_bytes(image_bytes)
    if frame is None or frame.size == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unable to decode valid image frame.",
        )

    result = rec.predict_bgr_frame(frame)

    if consent_save and result.label is not None and result.hand_detected:
        entry = RecognitionHistory(
            recognized_label=result.label,
            confidence=result.confidence,
        )
        db.add(entry)
        db.commit()

    return PredictResponse(
        success=result.success,
        label=result.label,
        confidence=result.confidence,
        hand_detected=result.hand_detected,
        hands_count=result.hands_count,
        status=result.status,
        message=result.message,
        model_trained=result.model_trained,
        landmarks=result.landmarks,
    )


@app.get("/api/history", response_model=HistoryResponse, tags=["History"])
def get_history(limit: int = 100, db: Session = Depends(get_db)) -> HistoryResponse:
    """Return permitted recognition history ordered newest-first."""
    safe_limit = max(1, min(limit, 500))
    items = (
        db.query(RecognitionHistory)
        .order_by(RecognitionHistory.timestamp.desc(), RecognitionHistory.id.desc())
        .limit(safe_limit)
        .all()
    )
    total = db.query(RecognitionHistory).count()
    return HistoryResponse(items=items, total=total)


@app.post("/api/history", response_model=HistoryItem, status_code=status.HTTP_201_CREATED, tags=["History"])
def create_history_entry(
    payload: HistoryCreateRequest, db: Session = Depends(get_db)
) -> HistoryItem:
    """Persist a recognition event only when user consent is explicitly true."""
    if not payload.consent:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User consent is required to store recognition history.",
        )

    entry = RecognitionHistory(
        recognized_label=payload.recognized_label.strip(),
        confidence=payload.confidence,
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


@app.delete("/api/history", tags=["History"])
def clear_history(db: Session = Depends(get_db)) -> Dict[str, object]:
    """Delete all stored recognition history records."""
    deleted = db.query(RecognitionHistory).delete()
    db.commit()
    return {"success": True, "deleted_count": deleted, "message": "Recognition history cleared."}


@app.post("/api/feedback", response_model=FeedbackResponse, status_code=status.HTTP_201_CREATED, tags=["Feedback"])
def submit_feedback(
    request: Request, payload: FeedbackCreate, db: Session = Depends(get_db)
) -> FeedbackResponse:
    """Validate and store user feedback in SQLite."""
    feedback_limiter.check(_client_ip(request))
    item = Feedback(
        name=payload.name,
        email=str(payload.email),
        message=payload.message,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return FeedbackResponse(
        success=True,
        message="Thank you! Your feedback has been recorded.",
        item=FeedbackItem.model_validate(item),
    )


@app.get("/api/feedback", response_model=List[FeedbackItem], tags=["Feedback"])
def list_feedback(limit: int = 20, db: Session = Depends(get_db)) -> List[FeedbackItem]:
    """Return recent feedback messages with email addresses redacted."""
    safe_limit = max(1, min(limit, 100))
    return (
        db.query(Feedback)
        .order_by(Feedback.created_at.desc(), Feedback.id.desc())
        .limit(safe_limit)
        .all()
    )


@app.post("/api/users", response_model=UserItem, status_code=status.HTTP_201_CREATED, tags=["Users"])
def create_or_get_user(payload: UserCreate, db: Session = Depends(get_db)) -> UserItem:
    """Create minimal user record if email does not already exist."""
    existing = db.query(User).filter(User.email == str(payload.email)).first()
    if existing:
        return existing

    user = User(name=payload.name, email=str(payload.email))
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@app.get("/api/users", response_model=List[UserItem], tags=["Users"])
def list_users(limit: int = 50, db: Session = Depends(get_db)) -> List[UserItem]:
    """List minimal user records."""
    safe_limit = max(1, min(limit, 100))
    return db.query(User).order_by(User.created_at.desc()).limit(safe_limit).all()
