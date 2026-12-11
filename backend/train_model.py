"""
Model Training Pipeline for SignSpeak AI.

Reads backend/dataset/gesture_data.csv, performs session-aware train/test splitting
to avoid data leakage across recording sessions, trains a Random Forest classifier,
evaluates precision/recall/F1/confusion matrix, and saves backend/model/gesture_model.pkl.

Usage:
    python train_model.py
"""

from __future__ import annotations

import argparse
import csv
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Tuple

import joblib
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
)
from sklearn.model_selection import GroupShuffleSplit, StratifiedShuffleSplit

from recognition import DEFAULT_CONFIDENCE_THRESHOLD, DEFAULT_MODEL_PATH, FEATURE_DIM

BASE_DIR = Path(__file__).resolve().parent
DEFAULT_DATASET_PATH = BASE_DIR / "dataset" / "gesture_data.csv"


def load_dataset(csv_path: Path) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Load feature matrix X, labels y, and recording session IDs from CSV."""
    if not csv_path.exists():
        raise FileNotFoundError(
            f"Dataset not found at {csv_path}. Run collect_data.py first to record real gesture samples."
        )

    features: List[List[float]] = []
    labels: List[str] = []
    sessions: List[str] = []

    with csv_path.open("r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        if not reader.fieldnames or "label" not in reader.fieldnames:
            raise ValueError("Invalid dataset CSV: missing 'label' column.")

        feature_cols = [f"f_{i}" for i in range(FEATURE_DIM)]
        for col in feature_cols:
            if col not in reader.fieldnames:
                raise ValueError(f"Invalid dataset CSV: missing feature column '{col}'.")

        for row in reader:
            lbl = (row.get("label") or "").strip()
            if not lbl:
                continue
            sess = (row.get("session_id") or "default_session").strip()
            vec = [float(row[col]) for col in feature_cols]
            features.append(vec)
            labels.append(lbl)
            sessions.append(sess)

    if not features:
        raise ValueError("Dataset CSV is empty. Collect labelled samples before training.")

    return np.array(features, dtype=np.float32), np.array(labels), np.array(sessions)


def split_train_test(
    X: np.ndarray,
    y: np.ndarray,
    sessions: np.ndarray,
    test_size: float = 0.2,
    random_state: int = 42,
) -> Tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray, str]:
    """
    Split dataset while preventing recording-session data leakage whenever
    multiple distinct sessions exist.
    """
    unique_labels = np.unique(y)
    if len(unique_labels) < 2:
        raise ValueError(
            f"At least 2 distinct gesture classes are required to train (found {len(unique_labels)})."
        )

    # Check if every label appears in >= 2 sessions for clean GroupShuffleSplit
    label_has_multi_sessions = all(
        len(np.unique(sessions[y == lbl])) >= 2 for lbl in unique_labels
    )

    if label_has_multi_sessions and len(np.unique(sessions)) >= 2:
        splitter = GroupShuffleSplit(n_splits=1, test_size=test_size, random_state=random_state)
        for train_idx, test_idx in splitter.split(X, y, groups=sessions):
            if len(np.unique(y[train_idx])) == len(unique_labels) and len(np.unique(y[test_idx])) >= 2:
                return X[train_idx], X[test_idx], y[train_idx], y[test_idx], "group_by_session"

    # Fallback when a label currently only has 1 recording session
    splitter = StratifiedShuffleSplit(n_splits=1, test_size=test_size, random_state=random_state)
    train_idx, test_idx = next(splitter.split(X, y))
    return X[train_idx], X[test_idx], y[train_idx], y[test_idx], "stratified_single_session_warning"


def train_and_save(
    dataset_path: Path = DEFAULT_DATASET_PATH,
    model_path: Path = DEFAULT_MODEL_PATH,
    confidence_threshold: float = DEFAULT_CONFIDENCE_THRESHOLD,
    n_estimators: int = 200,
    min_samples_per_class: int = 2,
) -> Dict[str, object]:
    """Train Random Forest classifier and save model bundle to disk."""
    X, y, sessions = load_dataset(dataset_path)

    # Filter out stray/accidental classes that have too few samples to split reliably
    unique_labels, counts = np.unique(y, return_counts=True)
    valid_labels = {lbl for lbl, cnt in zip(unique_labels, counts) if int(cnt) >= min_samples_per_class}
    if len(valid_labels) < len(unique_labels):
        skipped = [str(lbl) for lbl in unique_labels if lbl not in valid_labels]
        print(f"[INFO] Skipping classes with fewer than {min_samples_per_class} samples: {skipped}")
        mask = np.isin(y, list(valid_labels))
        X, y, sessions = X[mask], y[mask], sessions[mask]

    X_train, X_test, y_train, y_test, split_mode = split_train_test(X, y, sessions)

    if split_mode == "stratified_single_session_warning":
        print(
            "[WARNING] Some gesture classes only have 1 recording session. "
            "Record at least 2 separate sessions per gesture with collect_data.py "
            "to guarantee zero session leakage in validation."
        )

    clf = RandomForestClassifier(
        n_estimators=n_estimators,
        min_samples_leaf=2,
        class_weight="balanced",
        random_state=42,
        n_jobs=-1,
    )
    clf.fit(X_train, y_train)

    y_pred = clf.predict(X_test)
    acc = float(accuracy_score(y_test, y_pred))
    report = classification_report(y_test, y_pred, output_dict=True, zero_division=0)
    report_text = classification_report(y_test, y_pred, zero_division=0)
    cm = confusion_matrix(y_test, y_pred, labels=clf.classes_).tolist()

    print("\n=== SignSpeak AI Model Evaluation ===")
    print(f"Split Strategy : {split_mode}")
    print(f"Train Samples  : {len(X_train)} | Test Samples: {len(X_test)}")
    print(f"Test Accuracy  : {acc:.4f}")
    print("\nClassification Report:\n" + report_text)
    print("Confusion Matrix (rows=true, cols=pred):")
    print("Classes:", list(clf.classes_))
    print(np.array(cm))

    model_path.parent.mkdir(parents=True, exist_ok=True)
    bundle = {
        "model": clf,
        "labels": [str(lbl) for lbl in clf.classes_],
        "feature_dim": FEATURE_DIM,
        "confidence_threshold": confidence_threshold,
        "split_strategy": split_mode,
        "test_accuracy": acc,
        "classification_report": report,
        "confusion_matrix": cm,
        "trained_at": datetime.now(timezone.utc).isoformat(),
    }
    joblib.dump(bundle, model_path)
    print(f"\nSaved trained model bundle to {model_path}")
    return bundle


def main() -> None:
    parser = argparse.ArgumentParser(description="Train SignSpeak AI gesture model.")
    parser.add_argument("--dataset", type=Path, default=DEFAULT_DATASET_PATH)
    parser.add_argument("--output", type=Path, default=DEFAULT_MODEL_PATH)
    parser.add_argument("--threshold", type=float, default=DEFAULT_CONFIDENCE_THRESHOLD)
    parser.add_argument("--trees", type=int, default=200)
    args = parser.parse_args()

    train_and_save(
        dataset_path=args.dataset,
        model_path=args.output,
        confidence_threshold=args.threshold,
        n_estimators=args.trees,
    )


if __name__ == "__main__":
    main()
