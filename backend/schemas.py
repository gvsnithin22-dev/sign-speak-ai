"""
Pydantic request and response schemas for SignSpeak AI API.
"""

from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, EmailStr, Field, field_validator


class LandmarkPoint(BaseModel):
    """Single 3D normalized MediaPipe hand landmark coordinate."""

    x: float
    y: float
    z: float


class HandLandmarks(BaseModel):
    """21-point landmarks and handedness for a single detected hand."""

    handedness: str = "Unknown"
    landmarks: List[LandmarkPoint]


class PredictJsonRequest(BaseModel):
    """Optional JSON payload for webcam frame prediction."""

    image: str = Field(..., min_length=20, description="Base64 or data-URL encoded image frame")
    save_history: bool = Field(default=False, description="Store entry only when user consents")


class PredictResponse(BaseModel):
    """Prediction response schema matching API specification."""

    success: bool
    label: Optional[str] = None
    confidence: float = 0.0
    hand_detected: bool = False
    hands_count: int = 0
    status: str = "no_hand"
    message: str = ""
    model_trained: bool = False
    landmarks: List[HandLandmarks] = Field(default_factory=list)


class HealthResponse(BaseModel):
    """Backend and model health status."""

    status: str
    backend_ready: bool
    model_available: bool
    model_message: str
    supported_labels: List[str] = Field(default_factory=list)
    mediapipe_ready: bool
    database_ready: bool


class LabelsResponse(BaseModel):
    """Supported gesture labels response."""

    trained: bool
    labels: List[str]
    message: str


class DatasetClassStats(BaseModel):
    """Sample and session count for one gesture label."""

    label: str
    samples: int
    sessions: int


class DatasetStatsResponse(BaseModel):
    """Summary of collected landmark samples in gesture_data.csv."""

    total_samples: int
    classes: List[DatasetClassStats] = Field(default_factory=list)
    ready_to_train: bool = False


class DatasetSampleResponse(BaseModel):
    """Result of recording one live webcam landmark sample."""

    saved: bool
    hand_detected: bool
    label: str
    total_for_label: int = 0
    sessions_for_label: int = 0
    message: str


class TrainModelResponse(BaseModel):
    """Real training evaluation result from train_model.py."""

    success: bool
    labels: List[str]
    split_strategy: str
    train_samples: int
    test_samples: int
    test_accuracy: float
    message: str


class HistoryItem(BaseModel):
    """Single recognition history record."""

    id: int
    recognized_label: str
    confidence: float
    timestamp: datetime

    model_config = {"from_attributes": True}


class HistoryCreateRequest(BaseModel):
    """Explicit history save request (with user consent)."""

    recognized_label: str = Field(..., min_length=1, max_length=80)
    confidence: float = Field(..., ge=0.0, le=1.0)
    consent: bool = Field(..., description="Must be true to persist recognition history")


class HistoryResponse(BaseModel):
    """List of recognition history records."""

    items: List[HistoryItem]
    total: int


class FeedbackCreate(BaseModel):
    """Feedback submission payload."""

    name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    message: str = Field(..., min_length=5, max_length=2000)

    @field_validator("name", "message")
    @classmethod
    def strip_whitespace(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be blank")
        return cleaned


class FeedbackItem(BaseModel):
    """Stored feedback response item (email redacted for public list)."""

    id: int
    name: str
    message: str
    created_at: datetime

    model_config = {"from_attributes": True}


class FeedbackResponse(BaseModel):
    """Feedback submission confirmation."""

    success: bool
    message: str
    item: FeedbackItem


class UserCreate(BaseModel):
    """Minimal user registration payload."""

    name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Name cannot be blank")
        return cleaned


class UserItem(BaseModel):
    """User record schema."""

    id: int
    name: str
    email: str
    created_at: datetime

    model_config = {"from_attributes": True}


class TtsRequest(BaseModel):
    """Multilingual neural text-to-speech synthesis request."""

    text: str = Field(..., min_length=1, max_length=1000)
    lang: str = Field(default="en-IN", max_length=16)
    voice: Optional[str] = Field(default=None, max_length=80)
    rate: float = Field(default=1.0, ge=0.5, le=2.0)

    @field_validator("text")
    @classmethod
    def clean_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Text cannot be empty")
        return cleaned


class TranslateRequest(BaseModel):
    """Multilingual text script translation request."""

    text: str = Field(..., min_length=1, max_length=1000)
    target_lang: str = Field(..., min_length=2, max_length=16)
    source_lang: str = Field(default="auto", min_length=2, max_length=16)

    @field_validator("text")
    @classmethod
    def clean_translate_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Text cannot be empty")
        return cleaned


class TranslateResponse(BaseModel):
    """Translated script response."""

    success: bool
    translated_text: str
    detected_source_lang: str
    target_lang: str
