import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  Volume2,
  VolumeX,
  Trash2,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Hand,
  ShieldCheck,
  Sparkles,
  Plus,
  FlipHorizontal,
  BookOpen,
  Languages,
  Brain,
  CircleDot,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  X,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
} from 'recharts';
import {
  deleteDatasetClass,
  fetchDatasetStats,
  fetchHealth,
  fetchHistory,
  predictFrame,
  recordDatasetSample,
  reloadModel,
  saveHistoryEntry,
  trainGestureModel,
  translateText,
} from '../services/api';
import {
  ISL_SIGNS,
  SUPPORTED_LANGUAGES,
  formatSignsMessage,
  getSignTranslation,
  translateSignText,
} from '../data/islSigns';
import { useSpeechSynthesis } from '../hooks/useSpeechSynthesis';

const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [0, 9], [9, 10], [10, 11], [11, 12],
  [0, 13], [13, 14], [14, 15], [15, 16],
  [0, 17], [17, 18], [18, 19], [19, 20],
  [5, 9], [9, 13], [13, 17],
];

const STATUS_BADGES = {
  camera_off: {
    label: 'Camera not connected.',
    className: 'bg-slate-800/80 text-slate-300 border-slate-600/60',
  },
  no_hand: {
    label: 'No hand detected.',
    className: 'bg-amber-500/10 text-amber-300 border-amber-500/30',
  },
  processing: {
    label: 'Processing gesture.',
    className: 'bg-sky-500/10 text-sky-300 border-sky-500/30',
  },
  unknown: {
    label: 'Unknown gesture.',
    className: 'bg-orange-500/10 text-orange-300 border-orange-500/30',
  },
  success: {
    label: 'Recognition successful.',
    className: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
  },
  untrained: {
    label: 'AI model not trained. Please collect data and train the model.',
    className: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
  },
};

const SCRIPT_PATTERNS = {
  'hi-IN': /[\u0900-\u097F]/,
  'mr-IN': /[\u0900-\u097F]/,
  'te-IN': /[\u0C00-\u0C7F]/,
  'ta-IN': /[\u0B80-\u0BFF]/,
  'kn-IN': /[\u0C80-\u0CFF]/,
  'ml-IN': /[\u0D00-\u0D7F]/,
  'bn-IN': /[\u0980-\u09FF]/,
};

function needsScriptTranslation(text, langCode) {
  const trimmed = (text || '').trim();
  if (!trimmed) return false;
  if (langCode === 'en-IN') {
    return /[\u0900-\u0D7F]/.test(trimmed);
  }
  const expected = SCRIPT_PATTERNS[langCode];
  return expected ? !expected.test(trimmed) : false;
}

export default function RecognizePage() {
  const videoRef = useRef(null);
  const captureCanvasRef = useRef(null);
  const overlayCanvasRef = useRef(null);
  const streamRef = useRef(null);
  const timerRef = useRef(null);
  const inFlightRef = useRef(false);
  const stabilityRef = useRef({ label: null, count: 0, lastAppended: null, lastAppendedAt: 0 });

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [health, setHealth] = useState(null);
  const [backendError, setBackendError] = useState('');

  const [statusKey, setStatusKey] = useState('camera_off');
  const [prediction, setPrediction] = useState({
    label: null,
    confidence: 0,
    handDetected: false,
    handsCount: 0,
    modelTrained: false,
    message: 'Camera not connected.',
  });

  const [outputText, setOutputText] = useState('');
  const [recognizedSigns, setRecognizedSigns] = useState([]);
  const [translating, setTranslating] = useState(false);
  const [autoAppend, setAutoAppend] = useState(true);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [mirrorCamera, setMirrorCamera] = useState(true);
  const [reloadingModel, setReloadingModel] = useState(false);
  const [consentSaveHistory, setConsentSaveHistory] = useState(false);
  const [recentHistory, setRecentHistory] = useState([]);
  const [confidenceSeries, setConfidenceSeries] = useState([]);
  const [copiedMessage, setCopiedMessage] = useState(false);

  // In-browser real webcam sample collection & training state
  const [trainerOpen, setTrainerOpen] = useState(false);
  const [datasetStats, setDatasetStats] = useState({ total_samples: 0, classes: [], ready_to_train: false });
  const [trainLabel, setTrainLabel] = useState('NAMASTE');
  const [capturingSamples, setCapturingSamples] = useState(false);
  const [captureProgress, setCaptureProgress] = useState({ collected: 0, target: 25 });
  const [trainingModel, setTrainingModel] = useState(false);
  const [trainerFeedback, setTrainerFeedback] = useState(null);
  const captureCancelRef = useRef(false);

  const {
    isSupported: ttsSupported,
    voices,
    neuralVoicesForLang,
    matchingVoices,
    hasNativeVoice,
    selectedVoiceURI,
    setSelectedVoiceURI,
    selectedLang,
    changeLanguage,
    rate,
    setRate,
    isSpeaking,
    speechError,
    speak,
    stop: stopSpeech,
  } = useSpeechSynthesis();

  const loadBackendState = useCallback(async () => {
    try {
      const [h, hist, stats] = await Promise.all([
        fetchHealth(),
        fetchHistory(15),
        fetchDatasetStats().catch(() => ({ total_samples: 0, classes: [], ready_to_train: false })),
      ]);
      setHealth(h);
      setRecentHistory(hist.items || []);
      setDatasetStats(stats);
      if (!h.model_available) {
        setTrainerOpen(true);
      }
      setBackendError('');
    } catch (err) {
      setBackendError(
        `Backend unreachable (${err.message}). Start FastAPI server on port 8000.`
      );
    }
  }, []);

  const handleReloadModel = async () => {
    setReloadingModel(true);
    try {
      await reloadModel();
      await loadBackendState();
    } catch (err) {
      setBackendError(`Failed to reload model: ${err.message}`);
    } finally {
      setReloadingModel(false);
    }
  };

  const handleDeleteDatasetClass = async (labelToDelete) => {
    try {
      const updated = await deleteDatasetClass(labelToDelete);
      setDatasetStats(updated);
      setTrainerFeedback({
        type: 'info',
        text: `Removed "${labelToDelete}" samples from dataset.`,
      });
    } catch (err) {
      setTrainerFeedback({
        type: 'error',
        text: `Failed to remove "${labelToDelete}": ${err.message}`,
      });
    }
  };

  const resolveScriptTranslation = useCallback(async (text, langCode) => {
    const trimmed = (text || '').trim();
    if (!trimmed) return '';
    try {
      const res = await translateText(trimmed, langCode);
      if (res?.translated_text) return res.translated_text;
    } catch {
      // Fallback to local ISL phrase translation if offline
    }
    return translateSignText(trimmed, langCode);
  }, []);

  const handleLanguageSwitch = useCallback(
    async (newLangCode) => {
      changeLanguage(newLangCode);

      if (recognizedSigns.length > 0) {
        const knownSet = new Set(ISL_SIGNS.map((s) => s.label.toUpperCase()));
        const allKnown = recognizedSigns.every((lbl) => knownSet.has(lbl.toUpperCase()));
        let translated = formatSignsMessage(recognizedSigns, newLangCode);

        if (!allKnown) {
          setTranslating(true);
          try {
            const parts = await Promise.all(
              recognizedSigns.map(async (lbl) => {
                if (knownSet.has(lbl.toUpperCase())) {
                  return getSignTranslation(lbl, newLangCode).text;
                }
                return resolveScriptTranslation(lbl.replace(/_/g, ' ').toLowerCase(), newLangCode);
              })
            );
            translated = parts.filter(Boolean).join(' ');
          } finally {
            setTranslating(false);
          }
        }

        setOutputText(translated);
        if (autoSpeak && translated) {
          speak(translated, { force: true, langOverride: newLangCode });
        }
        return;
      }

      if (outputText.trim()) {
        setTranslating(true);
        let translated = outputText.trim();
        try {
          translated = await resolveScriptTranslation(translated, newLangCode);
        } finally {
          setTranslating(false);
        }
        setOutputText(translated);
        if (autoSpeak && translated) {
          speak(translated, { force: true, langOverride: newLangCode });
        }
        return;
      }

      if (prediction.label) {
        const known = ISL_SIGNS.some((s) => s.label.toUpperCase() === prediction.label.toUpperCase());
        let translated = getSignTranslation(prediction.label, newLangCode).text;
        if (!known) {
          setTranslating(true);
          try {
            translated = await resolveScriptTranslation(prediction.label.replace(/_/g, ' ').toLowerCase(), newLangCode);
          } finally {
            setTranslating(false);
          }
        }
        setOutputText(translated);
        if (autoSpeak && translated) {
          speak(translated, { force: true, langOverride: newLangCode });
        }
      }
    },
    [autoSpeak, changeLanguage, outputText, prediction.label, recognizedSigns, resolveScriptTranslation, speak]
  );

  const handlePlayVoiceMessage = useCallback(async () => {
    if (recognizedSigns.length > 0) {
      const msg = outputText.trim() || formatSignsMessage(recognizedSigns, selectedLang);
      speak(msg, { force: true, langOverride: selectedLang });
      return;
    }

    const raw = outputText.trim();
    if (!raw) return;

    let textToSpeak = raw;
    if (needsScriptTranslation(raw, selectedLang)) {
      setTranslating(true);
      try {
        textToSpeak = await resolveScriptTranslation(raw, selectedLang);
        setOutputText(textToSpeak);
      } finally {
        setTranslating(false);
      }
    }
    speak(textToSpeak, { force: true, langOverride: selectedLang });
  }, [outputText, recognizedSigns, resolveScriptTranslation, selectedLang, speak]);

  const appendSignInput = useCallback(
    (label, { speakWord = false } = {}) => {
      if (!label) return;
      const translatedText = getSignTranslation(label, selectedLang).text;
      setRecognizedSigns((prev) => [...prev, label]);
      setOutputText((prev) => (prev ? `${prev} ${translatedText}` : translatedText));
      if (speakWord) {
        speak(translatedText, { cooldownMs: 3200 });
      }
    },
    [selectedLang, speak]
  );

  const handleCopyMessage = async () => {
    if (!outputText.trim() || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(outputText.trim());
      setCopiedMessage(true);
      setTimeout(() => setCopiedMessage(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  useEffect(() => {
    loadBackendState();
  }, [loadBackendState]);

  const drawLandmarks = useCallback((hands = []) => {
    const canvas = overlayCanvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;

    const width = video.videoWidth || 640;
    const height = video.videoHeight || 480;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }

    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, width, height);

    hands.forEach((hand, handIdx) => {
      const pts = hand.landmarks || [];
      if (pts.length < 21) return;

      const boneColor = handIdx === 0 ? '#22d3ee' : '#a78bfa';
      const jointColor = handIdx === 0 ? '#38bdf8' : '#c084fc';
      const lineW = Math.max(3, width / 160);
      const tipRadius = Math.max(6, width / 95);
      const jointRadius = Math.max(4, width / 130);

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.shadowColor = boneColor;
      ctx.shadowBlur = 8;
      ctx.strokeStyle = boneColor;
      ctx.lineWidth = lineW;
      HAND_CONNECTIONS.forEach(([a, b]) => {
        const p1 = pts[a];
        const p2 = pts[b];
        if (!p1 || !p2) return;
        ctx.beginPath();
        ctx.moveTo(p1.x * width, p1.y * height);
        ctx.lineTo(p2.x * width, p2.y * height);
        ctx.stroke();
      });
      ctx.restore();

      pts.forEach((pt, idx) => {
        const isTip = idx === 4 || idx === 8 || idx === 12 || idx === 16 || idx === 20;
        ctx.beginPath();
        ctx.arc(pt.x * width, pt.y * height, isTip ? tipRadius : jointRadius, 0, Math.PI * 2);
        ctx.fillStyle = isTip ? '#ffffff' : jointColor;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#040814';
        ctx.stroke();
      });
    });
  }, []);

  const stopCamera = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    drawLandmarks([]);
    setCameraActive(false);
    setStatusKey('camera_off');
    setPrediction((prev) => ({
      ...prev,
      label: null,
      confidence: 0,
      handDetected: false,
      handsCount: 0,
      message: 'Camera not connected.',
    }));
  }, [drawLandmarks]);

  const captureFrameBlob = useCallback(async () => {
    const video = videoRef.current;
    const captureCanvas = captureCanvasRef.current;
    if (!video || !captureCanvas || video.readyState < 2) {
      return null;
    }

    const targetW = 640;
    const targetH = video.videoWidth
      ? Math.round((targetW * video.videoHeight) / video.videoWidth)
      : 480;
    captureCanvas.width = targetW;
    captureCanvas.height = targetH;
    const ctx = captureCanvas.getContext('2d');
    ctx.save();
    if (mirrorCamera) {
      ctx.translate(targetW, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, targetW, targetH);
    ctx.restore();

    return new Promise((resolve) => captureCanvas.toBlob(resolve, 'image/jpeg', 0.82));
  }, [mirrorCamera]);

  const handleCaptureGestureSamples = async () => {
    const cleanLabel = trainLabel.trim().toUpperCase();
    if (!cleanLabel) {
      setTrainerFeedback({ type: 'error', text: 'Enter a gesture label (e.g., NAMASTE, HELLO, YES).' });
      return;
    }
    if (!cameraActive) {
      setTrainerFeedback({ type: 'error', text: 'Click "Start Camera" first so we can capture real hand landmarks.' });
      return;
    }

    const target = 25;
    const sessionId = `web_${Date.now()}`;
    captureCancelRef.current = false;
    setCapturingSamples(true);
    setCaptureProgress({ collected: 0, target });
    setTrainerFeedback({ type: 'info', text: `Hold "${cleanLabel}" steadily in front of the camera...` });

    let collected = 0;
    let attempts = 0;
    const maxAttempts = 70;

    try {
      while (collected < target && attempts < maxAttempts && !captureCancelRef.current) {
        attempts += 1;
        const blob = await captureFrameBlob();
        if (blob) {
          const res = await recordDatasetSample(blob, cleanLabel, sessionId);
          if (res.saved) {
            collected += 1;
            setCaptureProgress({ collected, target });
          }
        }
        await new Promise((r) => setTimeout(r, 140));
      }

      const stats = await fetchDatasetStats();
      setDatasetStats(stats);
      if (collected > 0) {
        setTrainerFeedback({
          type: 'success',
          text: `Captured ${collected} real samples for "${cleanLabel}". Record at least 2 different gestures to train.`,
        });
      } else {
        setTrainerFeedback({
          type: 'error',
          text: 'No hand was detected during capture. Ensure good lighting and keep your hand inside the camera frame.',
        });
      }
    } catch (err) {
      setTrainerFeedback({ type: 'error', text: `Capture failed: ${err.message}` });
    } finally {
      setCapturingSamples(false);
    }
  };

  const handleTrainModelNow = async () => {
    setTrainingModel(true);
    setTrainerFeedback(null);
    try {
      const res = await trainGestureModel();
      await loadBackendState();
      setTrainerFeedback({
        type: 'success',
        text: `${res.message} (${res.split_strategy}) — Ready to translate hand gestures into voice!`,
      });
    } catch (err) {
      setTrainerFeedback({ type: 'error', text: `Training failed: ${err.message}` });
    } finally {
      setTrainingModel(false);
    }
  };

  const processCurrentFrame = useCallback(async () => {
    if (inFlightRef.current) return;
    const video = videoRef.current;
    if (!video || video.readyState < 2) return;

    inFlightRef.current = true;
    setStatusKey((prev) => (prev === 'camera_off' ? 'processing' : prev));

    try {
      const blob = await captureFrameBlob();
      if (!blob) return;

      const result = await predictFrame(blob, false);
      setBackendError('');
      drawLandmarks(result.landmarks || []);

      const confPct = Math.round((result.confidence || 0) * 100);

      if (!result.hand_detected) {
        stabilityRef.current = {
          ...stabilityRef.current,
          label: null,
          count: 0,
        };
        setStatusKey('no_hand');
        setPrediction({
          label: null,
          confidence: 0,
          handDetected: false,
          handsCount: 0,
          modelTrained: Boolean(result.model_trained),
          message: result.message || 'No hand detected.',
        });
        return;
      }

      if (!result.model_trained) {
        setStatusKey('untrained');
        setPrediction({
          label: null,
          confidence: 0,
          handDetected: true,
          handsCount: result.hands_count || 1,
          modelTrained: false,
          message:
            result.message ||
            'AI model not trained. Please collect data and train the model.',
        });
        return;
      }

      setConfidenceSeries((prev) => [
        ...prev.slice(-19),
        {
          t: new Date().toLocaleTimeString([], {
            minute: '2-digit',
            second: '2-digit',
          }),
          confidence: confPct,
        },
      ]);

      if (!result.label) {
        stabilityRef.current = {
          ...stabilityRef.current,
          label: null,
          count: 0,
        };
        setStatusKey('unknown');
        setPrediction({
          label: null,
          confidence: result.confidence || 0,
          handDetected: true,
          handsCount: result.hands_count || 1,
          modelTrained: true,
          message: result.message || 'Unknown gesture.',
        });
        return;
      }

      // Stabilize prediction across 2 consecutive frames before appending/saving
      if (stabilityRef.current.label === result.label) {
        stabilityRef.current.count += 1;
      } else {
        stabilityRef.current.label = result.label;
        stabilityRef.current.count = 1;
      }

      setStatusKey('success');
      setPrediction({
        label: result.label,
        confidence: result.confidence,
        handDetected: true,
        handsCount: result.hands_count || 1,
        modelTrained: true,
        message: 'Recognition successful.',
      });

      const now = Date.now();
      const canEmit =
        stabilityRef.current.count >= 2 &&
        (stabilityRef.current.lastAppended !== result.label ||
          now - stabilityRef.current.lastAppendedAt > 3500);

      if (canEmit) {
        stabilityRef.current.lastAppended = result.label;
        stabilityRef.current.lastAppendedAt = now;

        const translatedText = getSignTranslation(result.label, selectedLang).text;

        if (autoAppend) {
          setRecognizedSigns((prev) => [...prev, result.label]);
          setOutputText((prev) => (prev ? `${prev} ${translatedText}` : translatedText));
        }

        if (autoSpeak) {
          speak(translatedText, { cooldownMs: 3200 });
        }

        if (consentSaveHistory) {
          try {
            const saved = await saveHistoryEntry({
              recognized_label: result.label,
              confidence: result.confidence,
              consent: true,
            });
            setRecentHistory((prev) => [saved, ...prev.slice(0, 14)]);
          } catch {
            // Non-blocking history log failure
          }
        }
      }
    } catch (err) {
      setBackendError(`Prediction error: ${err.message}`);
    } finally {
      inFlightRef.current = false;
    }
  }, [autoAppend, autoSpeak, captureFrameBlob, consentSaveHistory, drawLandmarks, selectedLang, speak]);

  const startCamera = async () => {
    setCameraError('');
    if (typeof window !== 'undefined' && !window.isSecureContext) {
      setCameraError(
        'Webcam access requires HTTPS or http://localhost:5173 (insecure LAN IP URLs block camera access).'
      );
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Webcam API is not supported in this browser.');
      return;
    }

    if (streamRef.current) {
      stopCamera();
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
      setStatusKey('processing');
      timerRef.current = setInterval(processCurrentFrame, 320);
    } catch (err) {
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setCameraError(
          'Camera permission was denied. Allow webcam access in your browser site settings and click Retry Camera.'
        );
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        setCameraError('No webcam device detected on this system.');
      } else if (
        err.name === 'NotReadableError' ||
        err.name === 'TrackStartError' ||
        /in use|busy|allocat/i.test(err.message || '')
      ) {
        setCameraError(
          'Webcam is currently in use by another tab or app (such as another SignSpeak AI tab, Chrome, Brave, Microsoft Teams, or a Python script). Close/stop the camera there and click Retry Camera.'
        );
      } else {
        setCameraError(`Unable to access webcam: ${err.message}`);
      }
      stopCamera();
    }
  };

  // Re-bind interval callback when settings change while camera is active
  useEffect(() => {
    if (!cameraActive) return;
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(processCurrentFrame, 320);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [cameraActive, processCurrentFrame]);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  const statusMeta = STATUS_BADGES[statusKey] || STATUS_BADGES.camera_off;
  const confidencePercent = Math.round((prediction.confidence || 0) * 100);

  const activeLangMeta = useMemo(
    () => SUPPORTED_LANGUAGES.find((l) => l.code === selectedLang) || SUPPORTED_LANGUAGES[0],
    [selectedLang]
  );

  const matchedSignTranslation = useMemo(() => {
    if (!prediction.label) return null;
    return getSignTranslation(prediction.label, selectedLang);
  }, [prediction.label, selectedLang]);

  const matchedSignInfo = matchedSignTranslation?.sign || null;

  return (
    <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-mono uppercase tracking-widest text-cyan-400">
            Live Computer Vision Workspace
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-white mt-1">
            Recognition Dashboard
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Capture live hand gestures, inspect 21-point MediaPipe landmarks, and convert verified ISL signs into speech.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!cameraActive ? (
            <button type="button" onClick={startCamera} className="btn-primary">
              <Camera className="w-5 h-5" aria-hidden="true" />
              Start Camera
            </button>
          ) : (
            <button
              type="button"
              onClick={stopCamera}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-semibold text-white bg-rose-600 hover:bg-rose-500 shadow-lg shadow-rose-500/20 transition-all"
            >
              <CameraOff className="w-5 h-5" aria-hidden="true" />
              Stop Camera
            </button>
          )}
          <button
            type="button"
            onClick={loadBackendState}
            className="btn-secondary px-4 py-3"
            aria-label="Refresh backend status"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Refresh
          </button>
        </div>
      </div>

      {/* System / Model Alerts */}
      {backendError && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/40 text-rose-200 text-sm flex items-start gap-3"
        >
          <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-semibold">Backend Connection Required</p>
            <p className="text-rose-300/90 mt-0.5">{backendError}</p>
          </div>
        </div>
      )}

      {health && !health.model_available && (
        <div
          role="status"
          className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/40 text-amber-200 text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-semibold">
                AI model not trained. Please collect data and train the model.
              </p>
              <p className="text-amber-300/90 mt-0.5">
                Hand landmark detection still runs live so you can verify camera framing. Use the{' '}
                <strong className="text-amber-100">Live Gesture Trainer</strong> below right in your browser, or run{' '}
                <code className="font-mono bg-slate-900 px-1.5 py-0.5 rounded">
                  python collect_data.py
                </code>{' '}
                and{' '}
                <code className="font-mono bg-slate-900 px-1.5 py-0.5 rounded">
                  python train_model.py
                </code>{' '}
                inside <code className="font-mono">backend/</code> to enable real ML predictions.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setTrainerOpen(true);
                document.getElementById('live-gesture-trainer')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }}
              className="btn-primary px-3.5 py-2 text-xs"
            >
              <Brain className="w-3.5 h-3.5" aria-hidden="true" />
              Train in Browser
            </button>
            <button
              type="button"
              onClick={handleReloadModel}
              disabled={reloadingModel}
              className="btn-secondary px-3.5 py-2 text-xs"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${reloadingModel ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              {reloadingModel ? 'Checking...' : 'Reload Model'}
            </button>
          </div>
        </div>
      )}

      {cameraError && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/40 text-rose-200 text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{cameraError}</span>
          </div>
          <button
            type="button"
            onClick={startCamera}
            className="btn-secondary px-3.5 py-2 text-xs shrink-0"
          >
            <Camera className="w-3.5 h-3.5" aria-hidden="true" />
            Retry Camera
          </button>
        </div>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Webcam & Overlay */}
        <div className="lg:col-span-7 space-y-6">
          <div className="glass-card p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    cameraActive ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'
                  }`}
                />
                <span className="text-sm font-medium text-white">
                  {cameraActive ? 'Live Webcam Feed' : 'Webcam Standby'}
                </span>
              </div>

              <span
                className={`text-xs font-medium px-3 py-1 rounded-full border ${statusMeta.className}`}
              >
                {statusMeta.label}
              </span>
            </div>

            <div className="relative aspect-[4/3] w-full rounded-2xl bg-slate-950 border border-slate-800 overflow-hidden flex items-center justify-center">
              <video
                ref={videoRef}
                playsInline
                muted
                className={`w-full h-full object-contain ${
                  mirrorCamera ? 'scale-x-[-1]' : ''
                } ${cameraActive ? 'block' : 'hidden'}`}
                aria-label="Live webcam preview for sign language recognition"
              />
              <canvas
                ref={overlayCanvasRef}
                className="absolute inset-0 z-10 w-full h-full object-contain pointer-events-none"
                aria-hidden="true"
              />
              <canvas ref={captureCanvasRef} className="hidden" aria-hidden="true" />

              {!cameraActive && (
                <div className="text-center p-6 space-y-3">
                  <div className="w-16 h-16 mx-auto rounded-2xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-300">
                    <Camera className="w-8 h-8" aria-hidden="true" />
                  </div>
                  <p className="font-display font-semibold text-white">
                    Camera not connected.
                  </p>
                  <p className="text-xs text-slate-400 max-w-sm mx-auto">
                    Click &ldquo;Start Camera&rdquo; to grant webcam access. Frames are sent to
                    the local FastAPI MediaPipe pipeline in memory and never saved permanently.
                  </p>
                </div>
              )}

              {cameraActive && (
                <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
                  <div className="px-3 py-1.5 rounded-lg bg-slate-950/80 border border-slate-700/70 text-xs font-mono text-cyan-300 flex items-center gap-2">
                    <Hand className="w-3.5 h-3.5" aria-hidden="true" />
                    Hands Detected: {prediction.handsCount}
                  </div>
                  {prediction.label && (
                    <div className="px-3 py-1.5 rounded-lg bg-emerald-950/85 border border-emerald-400/50 text-xs font-mono text-emerald-300">
                      {prediction.label} ({confidencePercent}%)
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Privacy & Recognition Toggles */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 pt-1">
              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-950/60 border border-slate-800 cursor-pointer text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={mirrorCamera}
                  onChange={(e) => setMirrorCamera(e.target.checked)}
                  className="rounded border-slate-600 text-cyan-500 focus:ring-cyan-400"
                />
                <span className="flex items-center gap-1">
                  <FlipHorizontal className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
                  Mirror webcam
                </span>
              </label>

              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-950/60 border border-slate-800 cursor-pointer text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={autoAppend}
                  onChange={(e) => setAutoAppend(e.target.checked)}
                  className="rounded border-slate-600 text-cyan-500 focus:ring-cyan-400"
                />
                <span>Auto-append stable signs</span>
              </label>

              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-950/60 border border-slate-800 cursor-pointer text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={autoSpeak}
                  onChange={(e) => setAutoSpeak(e.target.checked)}
                  className="rounded border-slate-600 text-cyan-500 focus:ring-cyan-400"
                />
                <span>Auto-speak on recognition</span>
              </label>

              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-950/60 border border-slate-800 cursor-pointer text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={consentSaveHistory}
                  onChange={(e) => setConsentSaveHistory(e.target.checked)}
                  className="rounded border-slate-600 text-emerald-500 focus:ring-emerald-400"
                />
                <span className="flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                  Save history (Consent)
                </span>
              </label>
            </div>
          </div>

          {/* Live Webcam Sample Collector & Model Trainer */}
          <div id="live-gesture-trainer" className="glass-card p-5 space-y-4 border-violet-500/25">
            <button
              type="button"
              onClick={() => setTrainerOpen((prev) => !prev)}
              className="w-full flex items-center justify-between text-left"
              aria-expanded={trainerOpen}
            >
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-violet-500/15 border border-violet-500/30 flex items-center justify-center text-violet-300">
                  <Brain className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-display font-semibold text-base text-white">
                    Live Gesture Trainer (Webcam → ML → Voice)
                  </h2>
                  <p className="text-xs text-slate-400">
                    Record real hand landmarks from your webcam and train the Random Forest model right here.
                  </p>
                </div>
              </div>
              {trainerOpen ? (
                <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
              )}
            </button>

            {trainerOpen && (
              <div className="space-y-4 pt-2 border-t border-slate-800/80">
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="flex-1">
                    <label
                      htmlFor="train-label-input"
                      className="block text-xs font-medium text-slate-400 mb-1"
                    >
                      Gesture Label (Preset or Custom)
                    </label>
                    <div className="flex gap-2">
                      <select
                        aria-label="Choose ISL gesture preset"
                        value={ISL_SIGNS.some((s) => s.label === trainLabel) ? trainLabel : ''}
                        onChange={(e) => {
                          if (e.target.value) setTrainLabel(e.target.value);
                        }}
                        className="rounded-xl bg-slate-950 border border-slate-700/80 px-3 py-2 text-xs text-slate-200 focus:border-cyan-400 focus:outline-none"
                      >
                        <option value="">Presets...</option>
                        {ISL_SIGNS.filter((s) => !s.gestureType.includes('Dynamic')).map((s) => (
                          <option key={s.id} value={s.label}>
                            {s.label} — {s.title}
                          </option>
                        ))}
                      </select>
                      <input
                        id="train-label-input"
                        type="text"
                        value={trainLabel}
                        onChange={(e) => setTrainLabel(e.target.value.toUpperCase())}
                        placeholder="e.g. NAMASTE"
                        className="flex-1 rounded-xl bg-slate-950 border border-slate-700/80 px-3 py-2 text-xs font-mono text-white focus:border-cyan-400 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex items-end gap-2">
                    {!capturingSamples ? (
                      <button
                        type="button"
                        onClick={handleCaptureGestureSamples}
                        disabled={trainingModel}
                        className="btn-secondary px-4 py-2 text-xs"
                      >
                        <CircleDot className="w-3.5 h-3.5 text-rose-400" aria-hidden="true" />
                        Capture 25 Samples
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          captureCancelRef.current = true;
                        }}
                        className="px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 text-white"
                      >
                        Stop ({captureProgress.collected}/{captureProgress.target})
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleTrainModelNow}
                      disabled={!datasetStats.ready_to_train || capturingSamples || trainingModel}
                      className="btn-primary px-4 py-2 text-xs"
                    >
                      {trainingModel ? 'Training...' : 'Train Model Now'}
                    </button>
                  </div>
                </div>

                {trainerFeedback && (
                  <div
                    role="status"
                    className={`p-3 rounded-xl border text-xs ${
                      trainerFeedback.type === 'success'
                        ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-200'
                        : trainerFeedback.type === 'error'
                        ? 'bg-rose-500/10 border-rose-500/40 text-rose-200'
                        : 'bg-sky-500/10 border-sky-500/40 text-sky-200'
                    }`}
                  >
                    {trainerFeedback.text}
                  </div>
                )}

                {datasetStats.classes?.length > 0 ? (
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-2">
                      {datasetStats.classes.map((cls) => {
                        const tooFew = cls.samples < 10;
                        return (
                          <span
                            key={cls.label}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950 border text-xs font-mono text-slate-200 ${
                              tooFew ? 'border-amber-500/40' : 'border-slate-800'
                            }`}
                          >
                            <span className="text-cyan-300 font-semibold">{cls.label}</span>
                            <span className={tooFew ? 'text-amber-300' : 'text-slate-400'}>
                              {cls.samples} samples ({cls.sessions}s)
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDeleteDatasetClass(cls.label)}
                              className="ml-0.5 text-slate-500 hover:text-rose-400 transition-colors"
                              aria-label={`Remove ${cls.label} samples`}
                              title={`Remove ${cls.label} samples`}
                            >
                              <X className="w-3 h-3" aria-hidden="true" />
                            </button>
                          </span>
                        );
                      })}
                    </div>
                    {!datasetStats.ready_to_train ? (
                      <p className="text-xs text-amber-300">
                        {datasetStats.classes.filter((c) => c.samples >= 10).length} of 2+ trainable gesture classes recorded (need 10+ samples each). Capture another gesture to unlock &ldquo;Train Model Now&rdquo;.
                      </p>
                    ) : !health?.model_available ? (
                      <p className="text-xs text-emerald-300 font-medium">
                        Dataset ready! Click &ldquo;Train Model Now&rdquo; to enable live recognition and speech.
                      </p>
                    ) : (
                      <p className="text-xs text-slate-400">
                        Tip: Click &ldquo;Train Model Now&rdquo; anytime after capturing new gestures to update the active model.
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    No samples collected yet. Start the camera, capture 25 samples for at least 2 different ISL gestures (e.g., NAMASTE and HELLO), then click &ldquo;Train Model Now&rdquo;.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Real-Time Confidence Timeline */}
          <div className="glass-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-semibold text-base text-white">
                Live Model Confidence Stream
              </h2>
              <span className="text-xs font-mono text-slate-400">
                {confidenceSeries.length} frames sampled
              </span>
            </div>
            {confidenceSeries.length > 0 ? (
              <div className="h-40 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={confidenceSeries}>
                    <defs>
                      <linearGradient id="confGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#22d3ee" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="t" stroke="#64748b" fontSize={11} />
                    <YAxis domain={[0, 100]} stroke="#64748b" fontSize={11} unit="%" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        borderColor: '#334155',
                        borderRadius: '0.75rem',
                        fontSize: '12px',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="confidence"
                      stroke="#22d3ee"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#confGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="text-xs text-slate-400 py-8 text-center">
                Start camera with a trained model to view real-time prediction confidence scores.
              </p>
            )}
          </div>
        </div>

        {/* Right: Prediction, TTS, and History */}
        <div className="lg:col-span-5 space-y-6">
          {/* Prediction Card */}
          <div className="glass-card p-6 space-y-4 border-cyan-500/25">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono uppercase tracking-wider text-slate-400">
                Predicted Sign
              </span>
              {health?.supported_labels?.length > 0 && (
                <span className="text-xs text-cyan-300 bg-cyan-500/10 border border-cyan-500/20 px-2.5 py-0.5 rounded-full">
                  {health.supported_labels.length} Trained Labels
                </span>
              )}
            </div>

            <div className="p-5 rounded-2xl bg-slate-950/80 border border-slate-800 flex items-center justify-between gap-4">
              <div>
                <p className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight">
                  {matchedSignTranslation ? matchedSignTranslation.text : '—'}
                </p>
                {prediction.label &&
                  matchedSignTranslation &&
                  matchedSignTranslation.text.toUpperCase() !== prediction.label.toUpperCase() && (
                    <p className="text-xs font-mono text-cyan-300 mt-0.5">
                      ISL Gloss: {prediction.label}
                    </p>
                  )}
                <p className="text-xs text-slate-400 mt-1">{prediction.message}</p>
              </div>
              {prediction.label && (
                <button
                  type="button"
                  onClick={() => appendSignInput(prediction.label, { speakWord: autoSpeak })}
                  className="btn-secondary px-3 py-2 text-xs"
                  title="Append current sign to text output"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  Add
                </button>
              )}
            </div>

            {health?.supported_labels?.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-[11px] font-medium text-slate-400">
                  Selected / Active Sign Input (tap to add to message):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {health.supported_labels.map((lbl) => (
                    <button
                      key={lbl}
                      type="button"
                      onClick={() => appendSignInput(lbl, { speakWord: autoSpeak })}
                      className="px-2.5 py-1 rounded-lg bg-slate-950/80 border border-slate-700/80 hover:border-cyan-400/60 text-xs text-cyan-200 transition-colors"
                    >
                      + {getSignTranslation(lbl, selectedLang).text}
                      <span className="ml-1 text-[10px] font-mono text-slate-500">({lbl})</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Confidence Bar */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">Model Confidence</span>
                <span className="font-mono font-semibold text-cyan-300">
                  {prediction.modelTrained ? `${confidencePercent}%` : 'Model Not Trained'}
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-violet-400 transition-all duration-300"
                  style={{ width: `${prediction.modelTrained ? confidencePercent : 0}%` }}
                />
              </div>
            </div>

            {/* Gesture Meaning & Description */}
            {prediction.label && (
              <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800/90 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-cyan-300">
                    <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                    {matchedSignInfo ? matchedSignInfo.title : prediction.label}
                  </span>
                  {matchedSignInfo && (
                    <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-[10px] text-slate-300">
                      {matchedSignInfo.handedness}
                    </span>
                  )}
                </div>
                {matchedSignInfo ? (
                  <>
                    <p className="text-slate-200 font-medium">
                      {matchedSignTranslation?.meaning || matchedSignInfo.meaning}
                    </p>
                    <p className="text-slate-400 leading-relaxed">
                      {matchedSignInfo.description}
                    </p>
                  </>
                ) : (
                  <p className="text-slate-400">
                    Custom trained ISL gesture recognized by the Random Forest model.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Text & Voice Message Output */}
          <div className="glass-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-semibold text-lg text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-cyan-400" aria-hidden="true" />
                Text &amp; Voice Message Output
              </h2>
              {translating ? (
                <span className="text-xs font-mono text-cyan-300 animate-pulse">
                  Translating script...
                </span>
              ) : isSpeaking ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-mono text-emerald-300">
                  <span className="flex items-end gap-0.5 h-3" aria-hidden="true">
                    <span className="w-0.5 h-2 bg-emerald-400 animate-pulse rounded-full" />
                    <span className="w-0.5 h-3 bg-emerald-300 animate-pulse rounded-full" />
                    <span className="w-0.5 h-1.5 bg-emerald-400 animate-pulse rounded-full" />
                  </span>
                  Playing Voice...
                </span>
              ) : null}
            </div>

            {/* Output Language Switcher */}
            <div className="space-y-1.5">
              <span className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
                <Languages className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
                Output &amp; Speech Language
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" role="group" aria-label="Select output language">
                {SUPPORTED_LANGUAGES.map((lang) => {
                  const active = selectedLang === lang.code;
                  return (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => handleLanguageSwitch(lang.code)}
                      className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-all ${
                        active
                          ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/60 shadow-sm shadow-cyan-500/15'
                          : 'bg-slate-950/70 text-slate-300 border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <span>{lang.nativeLabel}</span>
                      {lang.nativeLabel !== lang.label && (
                        <span className="block text-[10px] font-normal text-slate-400">
                          {lang.label}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {outputText.trim() && (
              <div className="p-3.5 rounded-xl bg-gradient-to-r from-cyan-950/50 to-violet-950/40 border border-cyan-500/30 space-y-2">
                <div className="flex items-center justify-between text-[11px] text-cyan-300 font-mono">
                  <span>VOICE MESSAGE PREVIEW ({activeLangMeta.nativeLabel})</span>
                  <span>{outputText.trim().split(/\s+/).length} words</span>
                </div>
                <p className="text-sm font-medium text-white leading-relaxed break-words">
                  {outputText.trim()}
                </p>
              </div>
            )}

            {recognizedSigns.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="text-slate-400 font-mono">Sign Input:</span>
                {recognizedSigns.map((lbl, idx) => (
                  <span
                    key={`${lbl}-${idx}`}
                    className="px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-500/30 font-mono text-cyan-200"
                  >
                    {lbl}
                  </span>
                ))}
              </div>
            )}

            <textarea
              value={outputText}
              onChange={(e) => {
                setOutputText(e.target.value);
                if (!e.target.value.trim()) {
                  setRecognizedSigns([]);
                }
              }}
              rows={3}
              placeholder={`Recognized signs appear as a text & voice message in ${activeLangMeta.label} (${activeLangMeta.nativeLabel}) here...`}
              aria-label="Recognized sign language text output"
              className="w-full rounded-xl bg-slate-950/80 border border-slate-700/80 p-3.5 text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
            />

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handlePlayVoiceMessage}
                disabled={!ttsSupported || translating || (!outputText.trim() && recognizedSigns.length === 0)}
                className="btn-primary px-4 py-2.5 text-sm"
              >
                <Volume2 className="w-4 h-4" aria-hidden="true" />
                {translating ? 'Translating...' : 'Play Voice Message'}
              </button>
              <button
                type="button"
                onClick={stopSpeech}
                disabled={!ttsSupported || !isSpeaking}
                className="btn-secondary px-3.5 py-2.5 text-sm"
              >
                <VolumeX className="w-4 h-4" aria-hidden="true" />
                Stop
              </button>
              <button
                type="button"
                onClick={handleCopyMessage}
                disabled={!outputText.trim()}
                className="btn-secondary px-3.5 py-2.5 text-sm"
              >
                {copiedMessage ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" aria-hidden="true" />
                    Copy
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setOutputText('');
                  setRecognizedSigns([]);
                }}
                disabled={!outputText && recognizedSigns.length === 0}
                className="btn-secondary px-3.5 py-2.5 text-sm text-rose-300 hover:border-rose-400/50"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                Clear
              </button>
            </div>

            {/* Voice & Language Settings */}
            <div className="pt-3 border-t border-slate-800/80 space-y-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor="voice-select"
                    className="block text-xs font-medium text-slate-400"
                  >
                    Voice ({neuralVoicesForLang.length} Neural · {matchingVoices.length} Browser)
                  </label>
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                      hasNativeVoice
                        ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                        : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                    }`}
                  >
                    {neuralVoicesForLang.length > 0
                      ? `${activeLangMeta.code} Neural Ready`
                      : hasNativeVoice
                      ? `${activeLangMeta.code} Ready`
                      : `No ${activeLangMeta.code} Voice`}
                  </span>
                </div>
                <select
                  id="voice-select"
                  value={selectedVoiceURI}
                  onChange={(e) => setSelectedVoiceURI(e.target.value)}
                  className="w-full rounded-xl bg-slate-950 border border-slate-700/80 px-3 py-2 text-xs text-slate-200 focus:border-cyan-400 focus:outline-none"
                >
                  {neuralVoicesForLang.length > 0 && (
                    <optgroup label={`Neural ${activeLangMeta.label} Voices (Recommended)`}>
                      {neuralVoicesForLang.map((nv) => (
                        <option key={`neural-${nv.voice}`} value={`neural:${nv.voice}`}>
                          {nv.label}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {voices.length === 0 && neuralVoicesForLang.length === 0 ? (
                    <option value="">Default Browser Voice ({activeLangMeta.code})</option>
                  ) : (
                    <>
                      {matchingVoices.length > 0 && (
                        <optgroup label={`Browser ${activeLangMeta.label} Voices`}>
                          {matchingVoices.map((voice) => (
                            <option
                              key={`match-${voice.voiceURI}`}
                              value={`browser:${voice.voiceURI}`}
                            >
                              {voice.name} ({voice.lang})
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {voices.length > 0 && (
                        <optgroup label="Offline Browser Voices">
                          {voices.map((voice) => (
                            <option key={voice.voiceURI} value={`browser:${voice.voiceURI}`}>
                              {voice.name} ({voice.lang})
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </>
                  )}
                </select>
                {speechError && (
                  <p className="text-[11px] text-amber-300/90 mt-1.5">{speechError}</p>
                )}
                {!hasNativeVoice && (
                  <p className="text-[11px] text-amber-300/85 mt-1.5 leading-relaxed">
                    No native {activeLangMeta.label} ({activeLangMeta.code}) voice detected yet.
                  </p>
                )}
              </div>

              <div>
                <div className="flex justify-between text-xs text-slate-400 mb-1">
                  <label htmlFor="speech-rate">Speech Speed</label>
                  <span className="font-mono">{rate.toFixed(1)}x</span>
                </div>
                <input
                  id="speech-rate"
                  type="range"
                  min="0.6"
                  max="1.5"
                  step="0.1"
                  value={rate}
                  onChange={(e) => setRate( parseFloat(e.target.value) )}
                  className="w-full accent-cyan-400"
                />
              </div>
            </div>
          </div>

          {/* Recent Recognition History */}
          <div className="glass-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-semibold text-base text-white">
                Recent Permitted History
              </h2>
              <span className="text-xs text-slate-400">
                {consentSaveHistory ? 'Saving enabled' : 'Consent off'}
              </span>
            </div>
            {recentHistory.length === 0 ? (
              <p className="text-xs text-slate-400 py-3">
                No saved recognition records yet. Enable &ldquo;Save history (Consent)&rdquo; to log confirmed predictions.
              </p>
            ) : (
              <ul className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {recentHistory.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-950/70 border border-slate-800 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                      <span className="font-semibold text-white">{item.recognized_label}</span>
                    </div>
                    <div className="flex items-center gap-3 text-slate-400 font-mono">
                      <span>{Math.round(item.confidence * 100)}%</span>
                      <span>
                        {new Date(item.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
