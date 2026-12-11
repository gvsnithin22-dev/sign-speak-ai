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
import csv
import logging
import os
import threading
import time
from collections import defaultdict, deque
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Deque, Dict, List, Optional, Tuple

import httpx
from fastapi import Depends, FastAPI, File, Form, HTTPException, Request, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from sqlalchemy import text
from sqlalchemy.orm import Session

from collect_data import DATASET_PATH, ensure_csv_header
from database import get_db, init_db
from models import Feedback, RecognitionHistory, User
from recognition import DEFAULT_MODEL_PATH, GestureRecognizer
from schemas import (
    DatasetClassStats,
    DatasetSampleResponse,
    DatasetStatsResponse,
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
    TrainModelResponse,
    TranslateRequest,
    TranslateResponse,
    TtsRequest,
    UserCreate,
    UserItem,
)
from train_model import train_and_save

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
tts_limiter = SlidingWindowRateLimiter(max_requests=30, window_seconds=60.0)

NEURAL_TTS_VOICES: Dict[str, List[Dict[str, str]]] = {
    "en-IN": [
        {"voice": "en-IN-NeerjaNeural", "label": "Neerja — English (India, Female)"},
        {"voice": "en-IN-PrabhatNeural", "label": "Prabhat — English (India, Male)"},
    ],
    "hi-IN": [
        {"voice": "hi-IN-SwaraNeural", "label": "Swara — हिन्दी Hindi (Female)"},
        {"voice": "hi-IN-MadhurNeural", "label": "Madhur — हिन्दी Hindi (Male)"},
    ],
    "te-IN": [
        {"voice": "te-IN-ShrutiNeural", "label": "Shruti — తెలుగు Telugu (Female)"},
        {"voice": "te-IN-MohanNeural", "label": "Mohan — తెలుగు Telugu (Male)"},
    ],
    "ta-IN": [
        {"voice": "ta-IN-PallaviNeural", "label": "Pallavi — தமிழ் Tamil (Female)"},
        {"voice": "ta-IN-ValluvarNeural", "label": "Valluvar — தமிழ் Tamil (Male)"},
    ],
    "kn-IN": [
        {"voice": "kn-IN-SapnaNeural", "label": "Sapna — ಕನ್ನಡ Kannada (Female)"},
        {"voice": "kn-IN-GaganNeural", "label": "Gagan — ಕನ್ನಡ Kannada (Male)"},
    ],
    "ml-IN": [
        {"voice": "ml-IN-SobhanaNeural", "label": "Sobhana — മലയാളം Malayalam (Female)"},
        {"voice": "ml-IN-MidhunNeural", "label": "Midhun — മലയാളം Malayalam (Male)"},
    ],
    "bn-IN": [
        {"voice": "bn-IN-TanishaaNeural", "label": "Tanishaa — বাংলা Bengali (Female)"},
        {"voice": "bn-IN-BashkarNeural", "label": "Bashkar — বাংলা Bengali (Male)"},
    ],
    "mr-IN": [
        {"voice": "mr-IN-AarohiNeural", "label": "Aarohi — मराठी Marathi (Female)"},
        {"voice": "mr-IN-ManoharNeural", "label": "Manohar — मराठी Marathi (Male)"},
    ],
}
ALLOWED_NEURAL_VOICES = {
    item["voice"] for group in NEURAL_TTS_VOICES.values() for item in group
}
dataset_lock = threading.Lock()
ACTIVE_DATASET_PATH: Path = DATASET_PATH
ACTIVE_MODEL_PATH: Path = DEFAULT_MODEL_PATH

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
cors_origin_regex = os.getenv("CORS_ORIGIN_REGEX", r"https://.*\.vercel\.app").strip() or None

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_origin_regex=cors_origin_regex,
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


def _read_dataset_stats(csv_path: Path) -> Tuple[int, List[DatasetClassStats]]:
    """Aggregate sample and distinct recording-session counts per gesture label."""
    if not csv_path.exists() or csv_path.stat().st_size == 0:
        return 0, []

    counts: Dict[str, int] = defaultdict(int)
    sessions: Dict[str, set] = defaultdict(set)
    with csv_path.open("r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            lbl = (row.get("label") or "").strip().upper()
            if not lbl:
                continue
            sess = (row.get("session_id") or "default").strip()
            counts[lbl] += 1
            sessions[lbl].add(sess)

    classes = [
        DatasetClassStats(label=lbl, samples=counts[lbl], sessions=len(sessions[lbl]))
        for lbl in sorted(counts.keys())
    ]
    total = sum(c.samples for c in classes)
    return total, classes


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


@app.get("/api/dataset/stats", response_model=DatasetStatsResponse, tags=["Training"])
def get_dataset_stats() -> DatasetStatsResponse:
    """Return sample and session counts currently collected in gesture_data.csv."""
    with dataset_lock:
        total, classes = _read_dataset_stats(ACTIVE_DATASET_PATH)
    trainable = [c for c in classes if c.samples >= 10]
    ready = len(trainable) >= 2
    return DatasetStatsResponse(total_samples=total, classes=classes, ready_to_train=ready)


@app.delete("/api/dataset/class/{label}", response_model=DatasetStatsResponse, tags=["Training"])
def delete_dataset_class(label: str) -> DatasetStatsResponse:
    """Remove all collected samples for a specific gesture label from gesture_data.csv."""
    target = label.strip().upper()
    if not target:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Gesture label cannot be empty.",
        )

    with dataset_lock:
        if ACTIVE_DATASET_PATH.exists() and ACTIVE_DATASET_PATH.stat().st_size > 0:
            with ACTIVE_DATASET_PATH.open("r", encoding="utf-8") as f:
                reader = list(csv.reader(f))
            if reader:
                header, rows = reader[0], reader[1:]
                label_idx = header.index("label") if "label" in header else 1
                kept = [row for row in rows if len(row) > label_idx and row[label_idx].strip().upper() != target]
                with ACTIVE_DATASET_PATH.open("w", newline="", encoding="utf-8") as f:
                    writer = csv.writer(f)
                    writer.writerow(header)
                    writer.writerows(kept)
        total, classes = _read_dataset_stats(ACTIVE_DATASET_PATH)

    trainable = [c for c in classes if c.samples >= 10]
    return DatasetStatsResponse(
        total_samples=total,
        classes=classes,
        ready_to_train=len(trainable) >= 2,
    )


@app.post("/api/dataset/sample", response_model=DatasetSampleResponse, tags=["Training"])
async def collect_dataset_sample(
    request: Request,
    file: UploadFile = File(...),
    label: str = Form(...),
    session_id: str = Form(default="browser_session"),
) -> DatasetSampleResponse:
    """
    Extract MediaPipe hand landmarks from a live webcam frame in memory and
    append the normalized 126-D feature vector to gesture_data.csv.
    Raw images are never persisted.
    """
    predict_limiter.check(_client_ip(request))
    clean_label = label.strip().upper()
    if not clean_label or len(clean_label) > 40:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Gesture label must be between 1 and 40 characters.",
        )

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

    rec = get_recognizer()
    if not rec.mediapipe_ready or rec.detector is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="MediaPipe hand detector is unavailable.",
        )

    frame = rec.decode_image_bytes(image_bytes)
    if frame is None or frame.size == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unable to decode valid image frame.",
        )

    features, hands_payload = rec.detector.detect_bgr(frame)
    if not hands_payload:
        return DatasetSampleResponse(
            saved=False,
            hand_detected=False,
            label=clean_label,
            message="No hand detected. Keep your hand clearly visible in frame.",
        )

    clean_session = (session_id.strip() or "browser_session")[:64]
    with dataset_lock:
        ensure_csv_header(ACTIVE_DATASET_PATH)
        with ACTIVE_DATASET_PATH.open("a", newline="", encoding="utf-8") as f:
            writer = csv.writer(f)
            writer.writerow([clean_session, clean_label] + [f"{v:.6f}" for v in features.tolist()])
        _, classes = _read_dataset_stats(ACTIVE_DATASET_PATH)

    match = next((c for c in classes if c.label == clean_label), None)
    return DatasetSampleResponse(
        saved=True,
        hand_detected=True,
        label=clean_label,
        total_for_label=match.samples if match else 1,
        sessions_for_label=match.sessions if match else 1,
        message=f"Recorded sample for {clean_label}.",
    )


@app.post("/api/model/train", response_model=TrainModelResponse, tags=["Training"])
def train_model_endpoint() -> TrainModelResponse:
    """
    Train the Random Forest gesture classifier on collected samples in
    gesture_data.csv, save gesture_model.pkl, and hot-reload the recognizer.
    """
    try:
        with dataset_lock:
            bundle = train_and_save(
                dataset_path=ACTIVE_DATASET_PATH,
                model_path=ACTIVE_MODEL_PATH,
                min_samples_per_class=10,
            )
    except (FileNotFoundError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    rec = get_recognizer()
    rec.model_path = ACTIVE_MODEL_PATH
    rec.reload_model()

    report = bundle.get("classification_report", {})
    total_support = int(report.get("weighted avg", {}).get("support", 0))
    test_acc = float(bundle.get("test_accuracy", 0.0))
    labels = [str(l) for l in bundle.get("labels", [])]

    with dataset_lock:
        _, classes = _read_dataset_stats(ACTIVE_DATASET_PATH)
    used_samples = sum(c.samples for c in classes if c.label in set(labels))
    test_samples = total_support if total_support > 0 else max(1, int(round(used_samples * 0.2)))
    train_samples = max(0, used_samples - test_samples)

    return TrainModelResponse(
        success=True,
        labels=labels,
        split_strategy=str(bundle.get("split_strategy", "unknown")),
        train_samples=train_samples,
        test_samples=test_samples,
        test_accuracy=round(test_acc, 4),
        message=f"Model trained on {len(labels)} gestures (test accuracy: {round(test_acc * 100, 1)}%).",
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


@app.get("/api/tts/voices", tags=["Speech"])
def list_neural_tts_voices() -> Dict[str, object]:
    """Return verified Indian-language neural TTS voices supported by /api/tts."""
    return {"voices_by_lang": NEURAL_TTS_VOICES}


@app.post("/api/tts", tags=["Speech"])
async def synthesize_speech(request: Request, payload: TtsRequest) -> Response:
    """
    Synthesize natural multilingual speech (MP3 audio bytes in memory)
    for English, Hindi, Telugu, Tamil, Kannada, Malayalam, Bengali, and Marathi.
    """
    tts_limiter.check(_client_ip(request))
    try:
        import edge_tts
    except ImportError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Neural TTS engine (edge-tts) is not installed on the server.",
        ) from exc

    lang_key = payload.lang if payload.lang in NEURAL_TTS_VOICES else "en-IN"
    selected_voice = (
        payload.voice
        if payload.voice and payload.voice in ALLOWED_NEURAL_VOICES
        else NEURAL_TTS_VOICES[lang_key][0]["voice"]
    )
    rate_delta = int(round((payload.rate - 1.0) * 100))
    rate_str = f"{rate_delta:+d}%"

    try:
        communicator = edge_tts.Communicate(
            text=payload.text,
            voice=selected_voice,
            rate=rate_str,
        )
        chunks = [
            chunk["data"]
            async for chunk in communicator.stream()
            if chunk.get("type") == "audio" and chunk.get("data")
        ]
        audio_bytes = b"".join(chunks)
    except Exception as exc:
        logger.warning("Neural TTS synthesis failed (%s): %s", selected_voice, exc)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Neural TTS service unavailable: {exc}",
        ) from exc

    if not audio_bytes:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="TTS synthesis returned empty audio.",
        )

    return Response(
        content=audio_bytes,
        media_type="audio/mpeg",
        headers={"Cache-Control": "no-store"},
    )


SUPPORTED_TRANSLATE_TARGETS = {"en", "hi", "te", "ta", "kn", "ml", "bn", "mr"}


@app.post("/api/translate", response_model=TranslateResponse, tags=["Speech"])
async def translate_text_script(request: Request, payload: TranslateRequest) -> TranslateResponse:
    """
    Translate input text or sentences into the target Indian language script
    (en, hi, te, ta, kn, ml, bn, mr) before Text-to-Speech playback.
    """
    tts_limiter.check(_client_ip(request))
    target_short = payload.target_lang.split("-")[0].strip().lower()
    if target_short not in SUPPORTED_TRANSLATE_TARGETS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported target language '{payload.target_lang}'.",
        )

    source_short = (
        "auto"
        if payload.source_lang.strip().lower() == "auto"
        else payload.source_lang.split("-")[0].strip().lower()
    )

    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.get(
                "https://translate.googleapis.com/translate_a/single",
                params={
                    "client": "gtx",
                    "sl": source_short,
                    "tl": target_short,
                    "dt": "t",
                    "q": payload.text,
                },
            )
            resp.raise_for_status()
            data = resp.json()
    except Exception as exc:
        logger.warning("Translation service failed (%s): %s", target_short, exc)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Translation service unavailable: {exc}",
        ) from exc

    segments = data[0] if isinstance(data, list) and len(data) > 0 and isinstance(data[0], list) else []
    translated = "".join(str(seg[0]) for seg in segments if isinstance(seg, list) and seg and seg[0]).strip()
    detected = str(data[2]) if isinstance(data, list) and len(data) > 2 and data[2] else source_short

    if not translated:
        translated = payload.text

    return TranslateResponse(
        success=True,
        translated_text=translated,
        detected_source_lang=detected,
        target_lang=target_short,
    )
