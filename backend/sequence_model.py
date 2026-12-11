"""
Future Sequence-Based Recognition Architecture for Dynamic ISL Signs.

Static single-frame models cannot infer movement-based signs (e.g., THANK_YOU,
PLEASE, GOOD_MORNING) or temporal grammar. This module defines the temporal
sliding-window buffer and model interface designed to extend SignSpeak AI with
LSTM / GRU / Temporal Transformer sequence classification.
"""

from __future__ import annotations

from collections import deque
from dataclasses import dataclass
from typing import Deque, Optional, Protocol, Tuple
import numpy as np

from recognition import FEATURE_DIM


@dataclass
class SequencePrediction:
    """Output of a temporal sequence gesture classifier."""

    label: Optional[str]
    confidence: float
    window_frames: int
    ready: bool


class SequenceClassifierProtocol(Protocol):
    """Interface that future PyTorch/ONNX sequence models must implement."""

    def predict_sequence(self, sequence_tensor: np.ndarray) -> Tuple[Optional[str], float]:
        """Predict label and probability given shape (1, T, FEATURE_DIM)."""
        ...


class LandmarkSequenceBuffer:
    """
    Maintains a fixed-length sliding window of normalized 126-D hand landmark
    vectors across consecutive video frames for dynamic sign recognition.
    """

    def __init__(self, window_size: int = 30, feature_dim: int = FEATURE_DIM) -> None:
        if window_size < 5:
            raise ValueError("window_size must be at least 5 frames for temporal modeling")
        self.window_size = window_size
        self.feature_dim = feature_dim
        self._buffer: Deque[np.ndarray] = deque(maxlen=window_size)

    def push(self, feature_vector: np.ndarray) -> None:
        """Append a single frame's 126-D feature vector to the temporal buffer."""
        vec = np.asarray(feature_vector, dtype=np.float32)
        if vec.shape != (self.feature_dim,):
            raise ValueError(f"Expected shape ({self.feature_dim},), got {vec.shape}")
        self._buffer.append(vec)

    def reset(self) -> None:
        """Clear buffered frames (e.g., when hand leaves camera view)."""
        self._buffer.clear()

    @property
    def is_ready(self) -> bool:
        """True once enough frames have been accumulated for sequence inference."""
        return len(self._buffer) == self.window_size

    def to_tensor(self) -> Optional[np.ndarray]:
        """Return array of shape (1, window_size, feature_dim) when ready."""
        if not self.is_ready:
            return None
        return np.expand_dims(np.stack(list(self._buffer), axis=0), axis=0)


class SequenceGestureRecognizer:
    """
    Orchestrator connecting LandmarkSequenceBuffer to a trained temporal model.
    Currently reports unconfigured status until a sequence dataset and trained
    temporal checkpoint are supplied.
    """

    def __init__(
        self,
        window_size: int = 30,
        classifier: Optional[SequenceClassifierProtocol] = None,
        confidence_threshold: float = 0.70,
    ) -> None:
        self.buffer = LandmarkSequenceBuffer(window_size=window_size)
        self.classifier = classifier
        self.confidence_threshold = confidence_threshold

    def step(self, feature_vector: np.ndarray, hand_detected: bool) -> SequencePrediction:
        if not hand_detected:
            self.buffer.reset()
            return SequencePrediction(label=None, confidence=0.0, window_frames=0, ready=False)

        self.buffer.push(feature_vector)
        tensor = self.buffer.to_tensor()
        if tensor is None or self.classifier is None:
            return SequencePrediction(
                label=None,
                confidence=0.0,
                window_frames=len(self.buffer._buffer),
                ready=self.buffer.is_ready,
            )

        label, confidence = self.classifier.predict_sequence(tensor)
        if confidence < self.confidence_threshold:
            label = None
        return SequencePrediction(
            label=label,
            confidence=confidence,
            window_frames=self.buffer.window_size,
            ready=True,
        )
