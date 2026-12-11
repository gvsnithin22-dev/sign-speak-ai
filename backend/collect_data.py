"""
Interactive Webcam Dataset Collector for SignSpeak AI.

Captures labelled 1-hand and 2-hand MediaPipe landmark feature vectors from a
live webcam feed and appends them to backend/dataset/gesture_data.csv.
Tracks a unique session_id per recording run to prevent data leakage during
train/test splitting.

Usage:
    python collect_data.py --label HELLO --samples 100
"""

from __future__ import annotations

import argparse
import csv
import uuid
from datetime import datetime
from pathlib import Path

import cv2

from recognition import (
    FEATURE_DIM,
    HandLandmarkDetector,
    draw_landmarks_on_bgr,
)

BASE_DIR = Path(__file__).resolve().parent
DATASET_PATH = BASE_DIR / "dataset" / "gesture_data.csv"


def ensure_csv_header(csv_path: Path) -> None:
    """Create dataset CSV with session_id, label, and 126 feature columns if missing."""
    csv_path.parent.mkdir(parents=True, exist_ok=True)
    if csv_path.exists() and csv_path.stat().st_size > 0:
        return

    header = ["session_id", "label"] + [f"f_{i}" for i in range(FEATURE_DIM)]
    with csv_path.open("w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(header)


def collect_samples(label: str, target_samples: int, camera_index: int = 0) -> None:
    """Open webcam preview and record normalized landmark samples for a gesture label."""
    normalized_label = label.strip().upper()
    if not normalized_label:
        raise ValueError("Gesture label cannot be empty.")

    session_id = f"{datetime.now().strftime('%Y%m%d_%H%M%S')}_{uuid.uuid4().hex[:6]}"
    ensure_csv_header(DATASET_PATH)

    detector = HandLandmarkDetector(num_hands=2)
    cap = cv2.VideoCapture(camera_index)
    if not cap.isOpened():
        detector.close()
        raise RuntimeError(
            f"Unable to open webcam index {camera_index}. Check camera permissions and connections."
        )

    recording = False
    collected = 0
    rows_to_save = []

    print(f"\n[SignSpeak AI Collector] Label: {normalized_label} | Session: {session_id}")
    print("Controls: Press [SPACE] to start/pause recording, [Q] to finish & save.\n")

    try:
        while collected < target_samples:
            ok, frame = cap.read()
            if not ok:
                print("Warning: Failed to read frame from webcam.")
                break

            frame = cv2.flip(frame, 1)
            features, hands_payload = detector.detect_bgr(frame)
            display = draw_landmarks_on_bgr(frame, hands_payload)

            hand_detected = len(hands_payload) > 0
            if recording and hand_detected:
                rows_to_save.append([session_id, normalized_label] + [f"{v:.6f}" for v in features.tolist()])
                collected += 1

            status_text = "RECORDING" if recording else "PAUSED (Press SPACE)"
            status_color = (0, 220, 120) if recording else (0, 200, 255)

            cv2.rectangle(display, (10, 10), (620, 95), (15, 23, 42), -1)
            cv2.putText(
                display,
                f"Label: {normalized_label} | Samples: {collected}/{target_samples}",
                (22, 42),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.75,
                (255, 255, 255),
                2,
            )
            cv2.putText(
                display,
                f"Status: {status_text} | Hands: {len(hands_payload)}",
                (22, 76),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.62,
                status_color,
                2,
            )

            cv2.imshow("SignSpeak AI - Dataset Collector", display)
            key = cv2.waitKey(1) & 0xFF
            if key == ord(" "):
                recording = not recording
            elif key in (ord("q"), ord("Q"), 27):
                break
    finally:
        cap.release()
        cv2.destroyAllWindows()
        detector.close()

    if rows_to_save:
        with DATASET_PATH.open("a", newline="", encoding="utf-8") as f:
            writer = csv.writer(f)
            writer.writerows(rows_to_save)
        print(f"Saved {len(rows_to_save)} samples for '{normalized_label}' to {DATASET_PATH}")
    else:
        print("No samples were recorded.")


def main() -> None:
    parser = argparse.ArgumentParser(description="Collect labelled ISL hand landmark data.")
    parser.add_argument("--label", required=True, help="Gesture label (e.g., HELLO, NAMASTE, YES)")
    parser.add_argument("--samples", type=int, default=100, help="Number of frames to capture")
    parser.add_argument("--camera", type=int, default=0, help="OpenCV webcam index")
    args = parser.parse_args()

    collect_samples(label=args.label, target_samples=args.samples, camera_index=args.camera)


if __name__ == "__main__":
    main()
