# SignSpeak AI — System Architecture

## 1. End-to-End Pipeline

```
USER
  ↓
REACT FRONTEND (Vite + Tailwind + Framer Motion + Three.js/R3F)
  ↓
WEBCAM ACCESS (Browser MediaDevices getUserMedia)
  ↓
FASTAPI BACKEND (/api/predict)
  ↓
OPENCV IMAGE PROCESSING (Frame decode + BGR->RGB conversion)
  ↓
MEDIAPIPE HAND DETECTION (HandLandmarker Tasks API, up to 2 hands)
  ↓
LANDMARK FEATURE EXTRACTION (Wrist-centered, scale-invariant 126-D vector)
  ↓
MACHINE LEARNING CLASSIFIER (Scikit-learn Random Forest + threshold)
  ↓
PREDICTED GESTURE (Label + Confidence or "Unknown gesture")
  ↓
TEXT OUTPUT (Frame-stabilized text builder + Consent-only SQLite History)
  ↓
TEXT-TO-SPEECH (Browser SpeechSynthesis API with voice selection & cooldown)
```

## 2. Feature Vector & Normalization Design

Each detected hand yields 21 3D landmarks `(x, y, z)`:
1. **Translation invariance**: Subtract landmark `0` (wrist) coordinates from all 21 points.
2. **Scale invariance**: Divide all relative coordinates by the maximum Euclidean distance from the wrist (`max_dist`).
3. **One-hand & two-hand unified vector**:
   - Slot `[0:63]`: Left hand (or primary hand sorted by wrist `x`).
   - Slot `[63:126]`: Right hand (zero-padded when only one hand is present).
   - Total feature vector dimension = `126`.

## 3. Data Leakage Prevention

- `collect_data.py` records a unique `session_id` per capture run in `backend/dataset/gesture_data.csv`.
- `train_model.py` uses `GroupShuffleSplit` grouped by `session_id` whenever multiple sessions exist per class, ensuring frames from the same recording session never leak across train and test splits.
- `evaluate_model.py` runs `GroupKFold` cross-validation when multi-session data is available.

## 4. Database Schema (SQLite + SQLAlchemy)

- `users` (`id`, `name`, `email`, `created_at`)
- `recognition_history` (`id`, `recognized_label`, `confidence`, `timestamp`) — persisted **only** when user consent is enabled.
- `feedback` (`id`, `name`, `email`, `message`, `created_at`) — `GET /api/feedback` redacts email addresses.

For cloud deployment, set `DATABASE_URL` to a PostgreSQL / Supabase connection string.

## 5. Sequence Architecture for Future Dynamic Signs

`backend/sequence_model.py` implements `LandmarkSequenceBuffer` (sliding window of `T = 30` frames × `126` normalized features) and `SequenceGestureRecognizer`, ready to plug in an LSTM, GRU, or Temporal Transformer model for movement-based ISL signs (`THANK_YOU`, `PLEASE`, conversational signs).
