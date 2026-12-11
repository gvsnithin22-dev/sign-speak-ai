# SignSpeak AI

**Every Gesture Has a Voice.**

An AI-powered Indian Sign Language (ISL) static gesture recognition, text conversion, and speech synthesis platform built with React, Three.js, FastAPI, OpenCV, MediaPipe, Scikit-learn, and SQLite.

---

## Features

- **Real-Time Hand Landmark Detection**: 21-point 3D MediaPipe HandLandmarker supporting 1-hand and 2-hand postures with live canvas skeleton overlay.
- **ML Gesture Classification**: Translation- and scale-invariant 126-D landmark normalization classified via a scikit-learn Random Forest model with explicit confidence thresholding (`Unknown gesture` fallback).
- **Dataset Collection & Training Pipeline**: Session-aware `collect_data.py`, `train_model.py`, and `evaluate_model.py` preventing recording-session data leakage.
- **Text-to-Speech Output**: Web Speech API synthesis with voice/language selection, rate control, and duplicate-frame cooldown.
- **ISL Learning Library**: Searchable, categorized ISL reference cards with anatomical landmark diagrams and live model support status.
- **Consent-Based History & Feedback**: SQLite persistence via SQLAlchemy ORM with explicit user consent controls and input validation.
- **3D Interactive Hero Visual**: Interactive Three.js / React Three Fiber 3D hand landmark mesh with animated scanning beam.

---

## Project Structure

```text
SignSpeak-AI/
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── data/
│   │   ├── hooks/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── styles/
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── package.json
│   └── vite.config.js
├── backend/
│   ├── main.py
│   ├── recognition.py
│   ├── sequence_model.py
│   ├── database.py
│   ├── models.py
│   ├── schemas.py
│   ├── collect_data.py
│   ├── train_model.py
│   ├── evaluate_model.py
│   ├── requirements.txt
│   ├── dataset/
│   ├── model/
│   └── tests/
├── docs/
│   ├── architecture.md
│   └── project_documentation.md
├── .gitignore
└── README.md
```

---

## Windows 11 Installation & Startup Guide

### 1. Backend Setup (Python Virtual Environment)

Open PowerShell in `SignSpeak-AI\backend`:

```powershell
cd SignSpeak-AI\backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Start the FastAPI backend:

```powershell
uvicorn main:app --reload
```

- API base URL: `http://127.0.0.1:8000`
- Interactive Swagger docs: `http://127.0.0.1:8000/docs`

### 2. Frontend Setup (React + Vite)

Open a second PowerShell terminal in `SignSpeak-AI\frontend`:

```powershell
cd SignSpeak-AI\frontend
npm install
npm run dev
```

- Open the application in your browser at: `http://localhost:5173`

---

## Collecting Data & Training the AI Model

By default, no pre-fabricated dataset or fake model is included. Before training, the backend reports:
`"AI model not trained. Please collect data and train the model."`

To train real ISL gestures using your webcam:

```powershell
cd SignSpeak-AI\backend
.\venv\Scripts\Activate.ps1

# Collect 100 samples per gesture (repeat across 2+ sessions per gesture to avoid leakage)
python collect_data.py --label NAMASTE --samples 100
python collect_data.py --label HELLO --samples 100
python collect_data.py --label YES --samples 100

# Train Random Forest model (saves backend/model/gesture_model.pkl)
python train_model.py

# Evaluate precision, recall, F1-score, and confusion matrix
python evaluate_model.py
```

If the FastAPI server is already running, reload the newly trained model:

```powershell
Invoke-RestMethod -Method Post http://127.0.0.1:8000/api/model/reload
```

---

## API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Backend, database, MediaPipe, and model readiness |
| `GET` | `/api/labels` | Supported gesture labels from trained model |
| `POST` | `/api/predict` | Process webcam frame (multipart or JSON base64) and predict sign |
| `POST` | `/api/model/reload` | Reload `gesture_model.pkl` from disk |
| `GET` | `/api/history` | Fetch consent-saved recognition history |
| `POST` | `/api/history` | Save recognition entry (requires `consent: true`) |
| `DELETE` | `/api/history` | Clear stored recognition history |
| `POST` | `/api/feedback` | Submit validated feedback |
| `GET` | `/api/feedback` | List recent feedback (emails redacted) |

---

## Running Automated Tests

```powershell
cd SignSpeak-AI\backend
.\venv\Scripts\pytest.exe -v tests/test_api_and_ml.py
```

```powershell
cd SignSpeak-AI\frontend
npm run build
```

For architecture diagrams, linguistic scope notes, and detailed testing documentation, see [docs/architecture.md](docs/architecture.md) and [docs/project_documentation.md](docs/project_documentation.md).

---

## Cloud Deployment (Vercel Frontend + Python Backend)

Because Python computer-vision packages (`opencv-python-headless`, `mediapipe`, `scikit-learn`, `scipy`, `numpy`) exceed Vercel's 500 MB Serverless Function size limit, SignSpeak AI deploys as two decoupled services:

1. **Frontend on Vercel** (`vercel.json` + `.vercelignore`):
   - Vercel excludes `backend/`, `venv/`, and `node_modules/` via `.vercelignore` and builds only the Vite React SPA (`frontend/dist`, ~1.6 MB).
   - Add environment variable `VITE_API_BASE_URL` in Vercel (for example `https://signspeak-ai-backend.onrender.com`).
2. **Backend on Render / Railway / Docker** (`backend/Dockerfile` + `render.yaml`):
   - Deploy `backend/` using `backend/Dockerfile` or `render.yaml` (`uvicorn main:app --host 0.0.0.0 --port $PORT`).
   - All AI models (`backend/model/hand_landmarker.task`, `backend/model/gesture_model.pkl`) and neural TTS (`edge-tts`) run in a persistent container with `CORS_ORIGIN_REGEX=https://.*\.vercel\.app`.
