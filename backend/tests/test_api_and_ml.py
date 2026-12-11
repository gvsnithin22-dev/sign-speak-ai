"""
Automated test suite for SignSpeak AI FastAPI backend, MediaPipe detector,
SQLite CRUD endpoints, and ML training/evaluation pipeline.
"""

from __future__ import annotations

import base64
import csv
import sys
from pathlib import Path

import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from sqlalchemy import create_engine  # noqa: E402
from sqlalchemy.orm import sessionmaker  # noqa: E402

from database import Base, get_db  # noqa: E402
from evaluate_model import evaluate  # noqa: E402
from main import app  # noqa: E402
from recognition import (  # noqa: E402
    FEATURE_DIM,
    GestureRecognizer,
    extract_feature_vector,
    normalize_single_hand,
)
from sequence_model import LandmarkSequenceBuffer, SequenceGestureRecognizer  # noqa: E402
from train_model import train_and_save  # noqa: E402


@pytest.fixture(scope="module")
def client(tmp_path_factory):
    db_file = tmp_path_factory.mktemp("db") / "test_signspeak.db"
    test_engine = create_engine(
        f"sqlite:///{db_file.as_posix()}",
        connect_args={"check_same_thread": False},
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)
    Base.metadata.create_all(bind=test_engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()
    test_engine.dispose()


def _blank_image_bytes() -> bytes:
    img = np.zeros((240, 320, 3), dtype=np.uint8)
    ok, buf = cv2.imencode(".jpg", img)
    assert ok
    return buf.tobytes()


def test_health_and_labels_untrained(client: TestClient):
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.json()
    assert data["backend_ready"] is True
    assert data["database_ready"] is True
    assert data["mediapipe_ready"] is True

    lbl_res = client.get("/api/labels")
    assert lbl_res.status_code == 200
    lbl_data = lbl_res.json()
    assert isinstance(lbl_data["labels"], list)


def test_predict_no_hand_multipart_and_json(client: TestClient):
    img_bytes = _blank_image_bytes()

    # Multipart image upload
    res = client.post(
        "/api/predict",
        files={"file": ("frame.jpg", img_bytes, "image/jpeg")},
        data={"save_history": "false"},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["success"] is True
    assert body["hand_detected"] is False
    assert body["label"] is None
    assert body["confidence"] == 0.0

    # JSON base64 upload
    b64 = base64.b64encode(img_bytes).decode("ascii")
    res_json = client.post(
        "/api/predict",
        json={"image": f"data:image/jpeg;base64,{b64}", "save_history": False},
    )
    assert res_json.status_code == 200
    assert res_json.json()["hand_detected"] is False


def test_predict_rejects_invalid_payload(client: TestClient):
    res = client.post(
        "/api/predict",
        files={"file": ("bad.txt", b"not-an-image", "text/plain")},
    )
    assert res.status_code == 400


def test_history_consent_crud(client: TestClient):
    # Clear existing test records
    del_res = client.delete("/api/history")
    assert del_res.status_code == 200

    # Reject without consent
    no_consent = client.post(
        "/api/history",
        json={"recognized_label": "HELLO", "confidence": 0.91, "consent": False},
    )
    assert no_consent.status_code == 403

    # Save with consent
    saved = client.post(
        "/api/history",
        json={"recognized_label": "HELLO", "confidence": 0.91, "consent": True},
    )
    assert saved.status_code == 201
    assert saved.json()["recognized_label"] == "HELLO"

    # Fetch
    listed = client.get("/api/history")
    assert listed.status_code == 200
    assert listed.json()["total"] >= 1

    # Clear
    cleared = client.delete("/api/history")
    assert cleared.status_code == 200
    assert client.get("/api/history").json()["total"] == 0


def test_feedback_validation_and_persistence(client: TestClient):
    bad = client.post(
        "/api/feedback",
        json={"name": "A", "email": "invalid", "message": "hi"},
    )
    assert bad.status_code == 422

    ok = client.post(
        "/api/feedback",
        json={
            "name": "Mind Sprint Judge",
            "email": "judge@example.com",
            "message": "Great live gesture recognition demo!",
        },
    )
    assert ok.status_code == 201
    data = ok.json()
    assert data["success"] is True
    assert "email" not in data["item"]

    feed = client.get("/api/feedback")
    assert feed.status_code == 200
    assert len(feed.json()) >= 1


def test_users_endpoint(client: TestClient):
    res = client.post(
        "/api/users",
        json={"name": "Demo Presenter", "email": "presenter@example.com"},
    )
    assert res.status_code == 201
    assert res.json()["email"] == "presenter@example.com"


def test_landmark_normalization_and_sequence_buffer():
    class Pt:
        def __init__(self, x, y, z):
            self.x, self.y, self.z = x, y, z

    pts = [Pt(0.5 + i * 0.01, 0.5 + i * 0.02, 0.0) for i in range(21)]
    vec = normalize_single_hand(pts)
    assert vec.shape == (63,)
    # Wrist should be normalized to origin
    assert np.allclose(vec[:3], 0.0)
    # Max vector norm per landmark <= 1.0
    reshaped = vec.reshape(21, 3)
    assert np.max(np.linalg.norm(reshaped, axis=1)) <= 1.0001

    seq_rec = SequenceGestureRecognizer(window_size=5)
    sample = np.zeros(FEATURE_DIM, dtype=np.float32)
    for _ in range(4):
        out = seq_rec.step(sample, hand_detected=True)
        assert out.ready is False
    out5 = seq_rec.step(sample, hand_detected=True)
    assert out5.ready is True
    assert out5.window_frames == 5


def test_ml_training_and_evaluation_isolated_tmp(tmp_path: Path):
    """Verify train_model.py and evaluate_model.py end-to-end in an isolated temp dir."""
    csv_path = tmp_path / "test_data.csv"
    model_path = tmp_path / "test_model.pkl"

    rng = np.random.default_rng(7)
    header = ["session_id", "label"] + [f"f_{i}" for i in range(FEATURE_DIM)]
    with csv_path.open("w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(header)
        for label, offset in [("HELLO", 0.2), ("YES", -0.2)]:
            for sess in ["s1", "s2"]:
                for _ in range(12):
                    feats = (rng.normal(offset, 0.05, size=FEATURE_DIM)).tolist()
                    writer.writerow([sess, label] + [f"{v:.5f}" for v in feats])

    bundle = train_and_save(dataset_path=csv_path, model_path=model_path, n_estimators=20)
    assert model_path.exists()
    assert bundle["split_strategy"] == "group_by_session"

    # Load into GestureRecognizer without touching production model path
    rec = GestureRecognizer(model_path=model_path)
    assert rec.model_trained is True
    assert set(rec.labels) == {"HELLO", "YES"}
    rec.detector.close()

    # Run evaluation
    evaluate(dataset_path=csv_path, model_path=model_path)


def test_model_reload_and_prediction_thresholds(client: TestClient, tmp_path: Path):
    """Verify /api/model/reload and untrained / unknown / success prediction states."""
    reload_res = client.post("/api/model/reload")
    assert reload_res.status_code == 200
    assert "trained" in reload_res.json()

    class Pt:
        def __init__(self, x, y, z):
            self.x, self.y, self.z = x, y, z

    class Category:
        def __init__(self, name):
            self.category_name = name

    class FakeDetectionResult:
        def __init__(self):
            left_pts = [Pt(0.2 + i * 0.005, 0.4 + i * 0.01, 0.0) for i in range(21)]
            right_pts = [Pt(0.7 + i * 0.005, 0.4 + i * 0.01, 0.0) for i in range(21)]
            self.hand_landmarks = [left_pts, right_pts]
            self.handedness = [[Category("Left")], [Category("Right")]]

    vec, serialized = extract_feature_vector(FakeDetectionResult())
    assert vec.shape == (FEATURE_DIM,)
    assert len(serialized) == 2
    assert np.any(vec[:63] != 0.0)
    assert np.any(vec[63:] != 0.0)

    class StubDetector:
        def __init__(self, feat_vec):
            self.feat_vec = feat_vec

        def detect_bgr(self, _frame):
            return self.feat_vec, serialized

        def close(self):
            pass

    dummy_frame = np.zeros((120, 160, 3), dtype=np.uint8)

    # 1. Untrained state when hand IS detected
    rec = GestureRecognizer(model_path=tmp_path / "missing_model.pkl")
    rec.detector.close()
    rec.detector = StubDetector(vec)
    rec.mediapipe_ready = True
    untrained_out = rec.predict_bgr_frame(dummy_frame)
    assert untrained_out.hand_detected is True
    assert untrained_out.hands_count == 2
    assert untrained_out.status == "untrained"
    assert "AI model not trained" in untrained_out.message

    # 2. Confidence threshold -> unknown vs success
    class StubClassifier:
        def __init__(self, probs):
            self.classes_ = np.array(["HELLO", "YES"])
            self._probs = np.array([probs], dtype=np.float32)

        def predict_proba(self, _x):
            return self._probs

    rec.model_trained = True
    rec.confidence_threshold = 0.60

    rec.classifier = StubClassifier([0.52, 0.48])
    unknown_out = rec.predict_bgr_frame(dummy_frame)
    assert unknown_out.status == "unknown"
    assert unknown_out.label is None
    assert unknown_out.message == "Unknown gesture."

    rec.classifier = StubClassifier([0.93, 0.07])
    ok_out = rec.predict_bgr_frame(dummy_frame)
    assert ok_out.status == "success"
    assert ok_out.label == "HELLO"
    assert ok_out.confidence == 0.93
    assert ok_out.message == "Recognition successful."


def test_dataset_stats_sample_and_train_endpoints(client: TestClient, tmp_path: Path, monkeypatch):
    """Verify /api/dataset/stats, /api/dataset/sample, and /api/model/train in isolation."""
    import main as main_module

    tmp_csv = tmp_path / "api_gesture_data.csv"
    tmp_model = tmp_path / "api_gesture_model.pkl"
    monkeypatch.setattr(main_module, "ACTIVE_DATASET_PATH", tmp_csv)
    monkeypatch.setattr(main_module, "ACTIVE_MODEL_PATH", tmp_model)

    empty_stats = client.get("/api/dataset/stats")
    assert empty_stats.status_code == 200
    assert empty_stats.json()["total_samples"] == 0
    assert empty_stats.json()["ready_to_train"] is False

    # Blank frame has no hand -> saved=False
    blank_bytes = _blank_image_bytes()
    no_hand_res = client.post(
        "/api/dataset/sample",
        files={"file": ("frame.jpg", blank_bytes, "image/jpeg")},
        data={"label": "HELLO", "session_id": "s1"},
    )
    assert no_hand_res.status_code == 200
    assert no_hand_res.json()["saved"] is False
    assert no_hand_res.json()["hand_detected"] is False

    # Training with empty dataset returns 400
    bad_train = client.post("/api/model/train")
    assert bad_train.status_code == 400

    # Populate valid CSV rows and verify stats + /api/model/train
    rng = np.random.default_rng(11)
    header = ["session_id", "label"] + [f"f_{i}" for i in range(FEATURE_DIM)]
    with tmp_csv.open("w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(header)
        for label, offset in [("HELLO", 0.25), ("NAMASTE", -0.25)]:
            for sess in ["s1", "s2"]:
                for _ in range(10):
                    feats = rng.normal(offset, 0.04, size=FEATURE_DIM).tolist()
                    writer.writerow([sess, label] + [f"{v:.5f}" for v in feats])

    stats_res = client.get("/api/dataset/stats")
    assert stats_res.status_code == 200
    assert stats_res.json()["ready_to_train"] is True
    assert stats_res.json()["total_samples"] == 40

    # Add a stray 1-sample class and confirm ready_to_train remains True and train skips it
    with tmp_csv.open("a", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(["s1", "STRAY"] + ["0.0"] * FEATURE_DIM)

    stray_stats = client.get("/api/dataset/stats")
    assert stray_stats.status_code == 200
    assert stray_stats.json()["ready_to_train"] is True

    train_res = client.post("/api/model/train")
    assert train_res.status_code == 200
    train_body = train_res.json()
    assert train_body["success"] is True
    assert set(train_body["labels"]) == {"HELLO", "NAMASTE"}
    assert tmp_model.exists()

    # Delete the stray class via API
    del_res = client.delete("/api/dataset/class/STRAY")
    assert del_res.status_code == 200
    assert all(c["label"] != "STRAY" for c in del_res.json()["classes"])

    # Restore recognizer state to clean untrained default if production model doesn't exist
    rec = main_module.get_recognizer()
    from recognition import DEFAULT_MODEL_PATH
    rec.model_path = DEFAULT_MODEL_PATH
    rec.reload_model()


def test_tts_voices_and_validation(client: TestClient):
    """Verify /api/tts/voices lists Indian language neural voices and /api/tts validates input."""
    voices_res = client.get("/api/tts/voices")
    assert voices_res.status_code == 200
    by_lang = voices_res.json()["voices_by_lang"]
    for code in ("en-IN", "hi-IN", "te-IN", "ta-IN", "kn-IN", "ml-IN", "bn-IN", "mr-IN"):
        assert code in by_lang
        assert len(by_lang[code]) >= 1

    bad_res = client.post("/api/tts", json={"text": "   ", "lang": "te-IN"})
    assert bad_res.status_code == 422

    bad_lang = client.post("/api/translate", json={"text": "hello", "target_lang": "xx-XX"})
    assert bad_lang.status_code == 400

    blank_tr = client.post("/api/translate", json={"text": "   ", "target_lang": "te-IN"})
    assert blank_tr.status_code == 422


def test_vercel_cors_preflight_allowed(client: TestClient):
    """Verify Vercel deployment origins are allowed by CORS middleware."""
    res = client.options(
        "/api/health",
        headers={
            "Origin": "https://signspeak-ai-demo.vercel.app",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert res.status_code == 200
    assert res.headers.get("access-control-allow-origin") == "https://signspeak-ai-demo.vercel.app"
