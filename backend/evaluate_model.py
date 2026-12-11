"""
Model Evaluation Script for SignSpeak AI.

Evaluates the trained Random Forest classifier on backend/dataset/gesture_data.csv
using session-aware GroupKFold (when multiple sessions exist per class) or
StratifiedKFold cross-validation, reporting precision, recall, F1-score, and
the confusion matrix.

Usage:
    python evaluate_model.py
"""

from __future__ import annotations

import argparse
from pathlib import Path

import joblib
import numpy as np
from sklearn.base import clone
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
from sklearn.model_selection import GroupKFold, StratifiedKFold, cross_val_predict

from recognition import DEFAULT_MODEL_PATH
from train_model import DEFAULT_DATASET_PATH, load_dataset


def evaluate(dataset_path: Path = DEFAULT_DATASET_PATH, model_path: Path = DEFAULT_MODEL_PATH) -> None:
    """Evaluate trained gesture model against dataset CSV."""
    if not model_path.exists():
        raise FileNotFoundError(
            f"Trained model not found at {model_path}. Run train_model.py first."
        )

    X, y, sessions = load_dataset(dataset_path)
    bundle = joblib.load(model_path)
    clf = bundle["model"] if isinstance(bundle, dict) else bundle

    unique_sessions = np.unique(sessions)
    unique_labels = np.unique(y)
    min_sessions_per_class = min(len(np.unique(sessions[y == lbl])) for lbl in unique_labels)

    if len(unique_sessions) >= 3 and min_sessions_per_class >= 2:
        n_splits = min(5, len(unique_sessions))
        cv = GroupKFold(n_splits=n_splits)
        y_cv_pred = cross_val_predict(clone(clf), X, y, groups=sessions, cv=cv)
        cv_mode = f"GroupKFold(n_splits={n_splits})"
    else:
        n_splits = min(5, min(int(np.sum(y == lbl)) for lbl in unique_labels))
        n_splits = max(2, n_splits)
        cv = StratifiedKFold(n_splits=n_splits, shuffle=True, random_state=42)
        y_cv_pred = cross_val_predict(clone(clf), X, y, cv=cv)
        cv_mode = f"StratifiedKFold(n_splits={n_splits})"

    cv_acc = accuracy_score(y, y_cv_pred)
    print(f"\n=== SignSpeak AI Cross-Validation ({cv_mode}) ===")
    print(f"Total Samples : {len(y)} | Classes: {list(unique_labels)}")
    print(f"CV Accuracy   : {cv_acc:.4f}\n")
    print(classification_report(y, y_cv_pred, zero_division=0))
    print("Confusion Matrix:")
    print(confusion_matrix(y, y_cv_pred, labels=unique_labels))


def main() -> None:
    parser = argparse.ArgumentParser(description="Evaluate SignSpeak AI gesture classifier.")
    parser.add_argument("--dataset", type=Path, default=DEFAULT_DATASET_PATH)
    parser.add_argument("--model", type=Path, default=DEFAULT_MODEL_PATH)
    args = parser.parse_args()
    evaluate(dataset_path=args.dataset, model_path=args.model)


if __name__ == "__main__":
    main()
