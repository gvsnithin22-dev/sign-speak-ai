"""
Computer Vision & Gesture Recognition Engine for SignSpeak AI.

Uses OpenCV + MediaPipe HandLandmarker (Tasks API) for 1-hand and 2-hand
21-point landmark extraction, wrist-centered scale-invariant normalization,
and a trained scikit-learn Random Forest classifier for static ISL gestures.
"""

from __future__ import annotations

import logging
import os
import urllib.request
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import cv2
import joblib
import mediapipe as mp
import numpy as np
from mediapipe.tasks import python as mp_python
from mediapipe.tasks.python import vision as mp_vision

logger = logging.getLogger(__name__)

BASE_DIR = Path(__file__).resolve().parent
MODEL_DIR = BASE_DIR / "model"
DEFAULT_MODEL_PATH = MODEL_DIR / "gesture_model.pkl"
DEFAULT_HAND_TASK_PATH = MODEL_DIR / "hand_landmarker.task"
HAND_TASK_URL = (
    "https://storage.googleapis.com/mediapipe-models/hand_landmarker/"
    "hand_landmarker/float16/1/hand_landmarker.task"
)

NUM_LANDMARKS_PER_HAND = 21
COORDS_PER_LANDMARK = 3
SINGLE_HAND_DIM = NUM_LANDMARKS_PER_HAND * COORDS_PER_LANDMARK  # 63
FEATURE_DIM = SINGLE_HAND_DIM * 2  # 126 (Left slot + Right slot)
DEFAULT_CONFIDENCE_THRESHOLD = float(os.getenv("SIGN_CONFIDENCE_THRESHOLD", "0.60"))
DEFAULT_MEDIAPIPE_CONFIDENCE = float(os.getenv("MEDIAPIPE_MIN_CONFIDENCE", "0.35"))

# Standard 21-point MediaPipe hand bone connections for OpenCV visualization
HAND_CONNECTIONS: List[Tuple[int, int]] = [
    (0, 1), (1, 2), (2, 3), (3, 4),
    (0, 5), (5, 6), (6, 7), (7, 8),
    (0, 9), (9, 10), (10, 11), (11, 12),
    (0, 13), (13, 14), (14, 15), (15, 16),
    (0, 17), (17, 18), (18, 19), (19, 20),
    (5, 9), (9, 13), (13, 17),
]


@dataclass
class DetectionOutput:
    """Structured output returned by GestureRecognizer.predict_bgr_frame."""

    success: bool
    label: Optional[str]
    confidence: float
    hand_detected: bool
    hands_count: int
    status: str
    message: str
    model_trained: bool
    landmarks: List[Dict[str, Any]]


def ensure_hand_landmarker_task(task_path: Path = DEFAULT_HAND_TASK_PATH) -> Path:
    """Ensure the MediaPipe hand_landmarker.task bundle exists locally."""
    if task_path.exists() and task_path.stat().st_size > 0:
        return task_path

    task_path.parent.mkdir(parents=True, exist_ok=True)
    logger.info("Downloading MediaPipe hand_landmarker.task to %s", task_path)
    urllib.request.urlretrieve(HAND_TASK_URL, task_path)
    return task_path


def normalize_single_hand(landmarks: List[Any]) -> np.ndarray:
    """
    Convert 21 MediaPipe landmarks into a translation- and scale-invariant
    63-dimensional vector relative to the wrist (landmark 0).
    """
    coords = np.array([[lm.x, lm.y, lm.z] for lm in landmarks], dtype=np.float32)
    wrist = coords[0].copy()
    relative = coords - wrist

    # Scale by maximum Euclidean distance from the wrist to achieve scale invariance
    distances = np.linalg.norm(relative, axis=1)
    max_dist = float(np.max(distances))
    if max_dist > 1e-6:
        relative /= max_dist

    return relative.flatten()


def extract_feature_vector(detection_result: Any) -> Tuple[np.ndarray, List[Dict[str, Any]]]:
    """
    Build a 126-D feature vector supporting both 1-hand and 2-hand gestures,
    along with serializable landmark dictionaries for UI skeleton overlay.
    """
    hand_landmarks_list = getattr(detection_result, "hand_landmarks", None) or []
    handedness_list = getattr(detection_result, "handedness", None) or []

    left_vec = np.zeros(SINGLE_HAND_DIM, dtype=np.float32)
    right_vec = np.zeros(SINGLE_HAND_DIM, dtype=np.float32)
    left_filled = False
    right_filled = False

    serialized_hands: List[Dict[str, Any]] = []
    parsed_hands: List[Tuple[str, float, np.ndarray]] = []

    for idx, lm_list in enumerate(hand_landmarks_list[:2]):
        hand_label = "Unknown"
        if idx < len(handedness_list) and handedness_list[idx]:
            hand_label = handedness_list[idx][0].category_name or "Unknown"

        vec = normalize_single_hand(lm_list)
        wrist_x = float(lm_list[0].x)
        parsed_hands.append((hand_label, wrist_x, vec))

        serialized_hands.append(
            {
                "handedness": hand_label,
                "landmarks": [
                    {"x": round(float(lm.x), 5), "y": round(float(lm.y), 5), "z": round(float(lm.z), 5)}
                    for lm in lm_list
                ],
            }
        )

    # Sort deterministically by wrist x so two-hand ordering remains stable if handedness ties
    parsed_hands.sort(key=lambda item: item[1])

    for hand_label, _, vec in parsed_hands:
        lower = hand_label.lower()
        if lower == "left" and not left_filled:
            left_vec = vec
            left_filled = True
        elif lower == "right" and not right_filled:
            right_vec = vec
            right_filled = True
        elif not left_filled:
            left_vec = vec
            left_filled = True
        elif not right_filled:
            right_vec = vec
            right_filled = True

    feature_vector = np.concatenate([left_vec, right_vec], axis=0)
    return feature_vector, serialized_hands


def draw_landmarks_on_bgr(frame: np.ndarray, hands_payload: List[Dict[str, Any]]) -> np.ndarray:
    """Draw 21-point hand landmarks and connections onto an OpenCV BGR frame."""
    annotated = frame.copy()
    height, width = annotated.shape[:2]

    for hand_idx, hand in enumerate(hands_payload):
        pts = hand.get("landmarks", [])
        if len(pts) < NUM_LANDMARKS_PER_HAND:
            continue

        bone_color = (238, 211, 34) if hand_idx == 0 else (250, 132, 192)
        joint_color = (255, 255, 255)

        pixel_pts = [
            (int(pt["x"] * width), int(pt["y"] * height))
            for pt in pts
        ]

        for a, b in HAND_CONNECTIONS:
            cv2.line(annotated, pixel_pts[a], pixel_pts[b], bone_color, 2, cv2.LINE_AA)

        for idx, (px, py) in enumerate(pixel_pts):
            radius = 5 if idx in (4, 8, 12, 16, 20) else 3
            cv2.circle(annotated, (px, py), radius, joint_color, -1, cv2.LINE_AA)
            cv2.circle(annotated, (px, py), radius + 1, bone_color, 1, cv2.LINE_AA)

    return annotated


class HandLandmarkDetector:
    """Wrapper around MediaPipe HandLandmarker in IMAGE mode."""

    def __init__(
        self,
        task_path: Path = DEFAULT_HAND_TASK_PATH,
        num_hands: int = 2,
        min_detection_confidence: float = DEFAULT_MEDIAPIPE_CONFIDENCE,
    ) -> None:
        self.task_path = ensure_hand_landmarker_task(task_path)
        options = mp_vision.HandLandmarkerOptions(
            base_options=mp_python.BaseOptions(model_asset_path=str(self.task_path)),
            running_mode=mp_vision.RunningMode.IMAGE,
            num_hands=num_hands,
            min_hand_detection_confidence=min_detection_confidence,
            min_hand_presence_confidence=min_detection_confidence,
            min_tracking_confidence=min_detection_confidence,
        )
        self._landmarker = mp_vision.HandLandmarker.create_from_options(options)

    def detect_bgr(self, bgr_frame: np.ndarray) -> Tuple[np.ndarray, List[Dict[str, Any]]]:
        """Run hand landmark detection on an OpenCV BGR frame."""
        rgb_frame = cv2.cvtColor(bgr_frame, cv2.COLOR_BGR2RGB)
        mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb_frame)
        result = self._landmarker.detect(mp_image)
        return extract_feature_vector(result)

    def close(self) -> None:
        if self._landmarker is not None:
            self._landmarker.close()


class GestureRecognizer:
    """
    Full static ISL gesture inference pipeline:
    OpenCV decode -> MediaPipe landmarks -> 126-D features -> Random Forest prediction.
    """

    def __init__(
        self,
        model_path: Path = DEFAULT_MODEL_PATH,
        task_path: Path = DEFAULT_HAND_TASK_PATH,
        confidence_threshold: float = DEFAULT_CONFIDENCE_THRESHOLD,
    ) -> None:
        self.model_path = Path(model_path)
        self.task_path = Path(task_path)
        self.confidence_threshold = confidence_threshold

        self.detector: Optional[HandLandmarkDetector] = None
        self.mediapipe_ready: bool = False
        self.mediapipe_error: str = ""

        self.classifier: Any = None
        self.labels: List[str] = []
        self.model_trained: bool = False
        self.model_message: str = "AI model not trained. Please collect data and train the model."

        self._init_mediapipe()
        self.reload_model()

    def _init_mediapipe(self) -> None:
        try:
            self.detector = HandLandmarkDetector(task_path=self.task_path)
            self.mediapipe_ready = True
            self.mediapipe_error = ""
        except Exception as exc:
            logger.exception("Failed to initialize MediaPipe HandLandmarker")
            self.mediapipe_ready = False
            self.mediapipe_error = str(exc)

    def reload_model(self) -> bool:
        """Load trained scikit-learn classifier bundle from disk if available."""
        if not self.model_path.exists():
            self.classifier = None
            self.labels = []
            self.model_trained = False
            self.model_message = "AI model not trained. Please collect data and train the model."
            return False

        try:
            bundle = joblib.load(self.model_path)
            if isinstance(bundle, dict) and "model" in bundle:
                self.classifier = bundle["model"]
                self.labels = [str(lbl) for lbl in bundle.get("labels", getattr(self.classifier, "classes_", []))]
                if "confidence_threshold" in bundle:
                    self.confidence_threshold = float(bundle["confidence_threshold"])
            else:
                self.classifier = bundle
                self.labels = [str(lbl) for lbl in getattr(self.classifier, "classes_", [])]

            self.model_trained = self.classifier is not None and len(self.labels) > 0
            if self.model_trained:
                self.model_message = f"Model loaded with {len(self.labels)} gesture classes."
            else:
                self.model_message = "AI model not trained. Please collect data and train the model."
            return self.model_trained
        except Exception as exc:
            logger.exception("Error loading trained model from %s", self.model_path)
            self.classifier = None
            self.labels = []
            self.model_trained = False
            self.model_message = f"Failed to load gesture model: {exc}"
            return False

    def decode_image_bytes(self, image_bytes: bytes) -> Optional[np.ndarray]:
        """Decode raw image bytes into an OpenCV BGR numpy array."""
        if not image_bytes:
            return None
        arr = np.frombuffer(image_bytes, dtype=np.uint8)
        frame = cv2.imdecode(arr, cv2.IMREAD_COLOR)
        return frame

    def predict_bgr_frame(self, bgr_frame: np.ndarray) -> DetectionOutput:
        """Detect hands and predict static ISL gesture for a single BGR image frame."""
        if not self.mediapipe_ready or self.detector is None:
            return DetectionOutput(
                success=False,
                label=None,
                confidence=0.0,
                hand_detected=False,
                hands_count=0,
                status="error",
                message=f"MediaPipe detector unavailable: {self.mediapipe_error}",
                model_trained=self.model_trained,
                landmarks=[],
            )

        features, hands_payload = self.detector.detect_bgr(bgr_frame)
        hands_count = len(hands_payload)

        if hands_count == 0:
            return DetectionOutput(
                success=True,
                label=None,
                confidence=0.0,
                hand_detected=False,
                hands_count=0,
                status="no_hand",
                message="No hand detected.",
                model_trained=self.model_trained,
                landmarks=[],
            )

        if not self.model_trained or self.classifier is None:
            return DetectionOutput(
                success=True,
                label=None,
                confidence=0.0,
                hand_detected=True,
                hands_count=hands_count,
                status="untrained",
                message="AI model not trained. Please collect data and train the model.",
                model_trained=False,
                landmarks=hands_payload,
            )

        probabilities = self.classifier.predict_proba(features.reshape(1, -1))[0]
        best_idx = int(np.argmax(probabilities))
        confidence = float(probabilities[best_idx])
        predicted_label = str(self.classifier.classes_[best_idx])

        if confidence < self.confidence_threshold:
            return DetectionOutput(
                success=True,
                label=None,
                confidence=round(confidence, 4),
                hand_detected=True,
                hands_count=hands_count,
                status="unknown",
                message="Unknown gesture.",
                model_trained=True,
                landmarks=hands_payload,
            )

        return DetectionOutput(
            success=True,
            label=predicted_label,
            confidence=round(confidence, 4),
            hand_detected=True,
            hands_count=hands_count,
            status="success",
            message="Recognition successful.",
            model_trained=True,
            landmarks=hands_payload,
        )
