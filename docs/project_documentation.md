# SignSpeak AI — Project Documentation & Testing Report

## 1. Overview

**SignSpeak AI** ("Every Gesture Has a Voice.") is a full-stack Indian Sign Language (ISL) static gesture recognition, text conversion, and speech synthesis platform built for the Mind Sprint innovation event.

## 2. Linguistic Scope & Honesty Statement

- Indian Sign Language (ISL) is a complete natural language incorporating one-handed and two-handed signs, dynamic movement, facial expressions (non-manual markers), and spatial grammar.
- The initial SignSpeak AI classifier recognizes a **user-trained set of static ISL hand postures** from single camera frames and does not claim to translate complete ISL.
- No fake predictions, synthetic accuracy scores, or pre-fabricated datasets are shipped. If `backend/model/gesture_model.pkl` has not been trained, the system explicitly displays:
  > `"AI model not trained. Please collect data and train the model."`

## 3. Adding & Training New ISL Gestures

1. Activate the Python virtual environment inside `backend/`:
   ```powershell
   cd backend
   .\venv\Scripts\Activate.ps1
   ```
2. Record real samples across **at least two separate sessions** per gesture (different lighting/angles) to prevent session data leakage:
   ```powershell
   python collect_data.py --label NAMASTE --samples 100
   python collect_data.py --label HELLO --samples 100
   python collect_data.py --label YES --samples 100
   ```
   *(Press `SPACE` in the OpenCV preview window to start/pause recording, `Q` to save and exit.)*
3. Train the Random Forest classifier:
   ```powershell
   python train_model.py
   ```
4. Evaluate with cross-validation:
   ```powershell
   python evaluate_model.py
   ```
5. Reload the model in a running backend via `POST /api/model/reload` or restart `uvicorn`.

## 4. Privacy & Accessibility Controls

- **Ephemeral Frame Processing**: Webcam frames are decoded in RAM via OpenCV and discarded immediately after prediction.
- **Consent-Only History**: Predictions are only written to SQLite when the user toggles **"Save history (Consent)"**.
- **Accessibility**: Keyboard-focusable controls, ARIA labels/live regions, high-contrast navy/cyan theme, customizable speech speed, and voice/language selector.

## 5. Testing Report (Verified Results)

All automated checks below were executed on the actual codebase after final edits:

### Backend & ML Pipeline (`pytest -v tests/test_api_and_ml.py`)
- `test_health_and_labels_untrained`: **PASSED** — verifies `/api/health`, `/api/labels`, MediaPipe HandLandmarker initialization, and SQLite connectivity.
- `test_predict_no_hand_multipart_and_json`: **PASSED** — verifies `/api/predict` with both multipart JPEG uploads and JSON base64 frames when no hand is present (`hand_detected: false`, `label: null`, `confidence: 0.0`).
- `test_predict_rejects_invalid_payload`: **PASSED** — verifies HTTP 400 validation for non-image payloads.
- `test_history_consent_crud`: **PASSED** — verifies HTTP 403 rejection when `consent: false`, and full `POST` / `GET` / `DELETE` SQLite CRUD when `consent: true`.
- `test_feedback_validation_and_persistence`: **PASSED** — verifies email/length validation (HTTP 422), persistence, and email redaction on `GET /api/feedback`.
- `test_users_endpoint`: **PASSED** — verifies minimal user creation.
- `test_landmark_normalization_and_sequence_buffer`: **PASSED** — verifies 63-D wrist-relative scale-invariant normalization and 30-frame/5-frame sliding-window sequence buffering.
- `test_ml_training_and_evaluation_isolated_tmp`: **PASSED** — verifies `train_model.py` (`group_by_session`), `GestureRecognizer` model loading, and `evaluate_model.py` cross-validation in an isolated temp directory.
- `test_model_reload_and_prediction_thresholds`: **PASSED** — verifies `POST /api/model/reload`, 2-hand 126-D landmark extraction, `untrained` status when a hand is detected without a trained model, `"Unknown gesture."` below confidence threshold, and `"Recognition successful."` above threshold.

### Frontend Production Build (`npm run build`)
- `vite build`: **PASSED** — 2,937 modules transformed and bundled into `frontend/dist/` with zero compilation errors.

### Manual Live Webcam Verification Checklist (For Presenter)
1. Start backend (`uvicorn main:app --reload`) and frontend (`npm run dev`).
2. Verify `/recognize` displays `"Camera not connected."` before starting camera.
3. Click **Start Camera** and verify browser permission prompt and live video + 21-point landmark overlay.
4. Train at least 2 gestures with `collect_data.py` + `train_model.py`, then verify live predictions, unknown gesture fallback, Text-to-Speech (`Speak Text` / `Stop Speech`), and consent-based history logging.
