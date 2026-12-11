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
from recognition import FEATURE_DIM, GestureRecognizer, normalize_single_hand  # noqa: E402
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
