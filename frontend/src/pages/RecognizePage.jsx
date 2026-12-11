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
  fetchHealth,
  fetchHistory,
  predictFrame,
  saveHistoryEntry,
} from '../services/api';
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
  const [autoAppend, setAutoAppend] = useState(true);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [consentSaveHistory, setConsentSaveHistory] = useState(false);
  const [recentHistory, setRecentHistory] = useState([]);
  const [confidenceSeries, setConfidenceSeries] = useState([]);

  const {
    isSupported: ttsSupported,
    voices,
    selectedVoiceURI,
    setSelectedVoiceURI,
    rate,
    setRate,
    isSpeaking,
    speak,
    stop: stopSpeech,
  } = useSpeechSynthesis();

  const loadBackendState = useCallback(async () => {
    try {
      const [h, hist] = await Promise.all([fetchHealth(), fetchHistory(15)]);
      setHealth(h);
      setRecentHistory(hist.items || []);
      setBackendError('');
    } catch (err) {
      setBackendError(
        `Backend unreachable (${err.message}). Start FastAPI server on port 8000.`
      );
    }
  }, []);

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

      ctx.strokeStyle = boneColor;
      ctx.lineWidth = 2.5;
      HAND_CONNECTIONS.forEach(([a, b]) => {
        const p1 = pts[a];
        const p2 = pts[b];
        if (!p1 || !p2) return;
        ctx.beginPath();
        ctx.moveTo(p1.x * width, p1.y * height);
        ctx.lineTo(p2.x * width, p2.y * height);
        ctx.stroke();
      });

      pts.forEach((pt, idx) => {
        const isTip = idx === 4 || idx === 8 || idx === 12 || idx === 16 || idx === 20;
        ctx.beginPath();
        ctx.arc(pt.x * width, pt.y * height, isTip ? 5 : 3.5, 0, Math.PI * 2);
        ctx.fillStyle = isTip ? '#ffffff' : jointColor;
        ctx.fill();
        ctx.lineWidth = 1.5;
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

  const processCurrentFrame = useCallback(async () => {
    const video = videoRef.current;
    const captureCanvas = captureCanvasRef.current;
    if (!video || !captureCanvas || video.readyState < 2 || inFlightRef.current) {
      return;
    }

    inFlightRef.current = true;
    setStatusKey((prev) => (prev === 'camera_off' ? 'processing' : prev));

    try {
      const targetW = 640;
      const targetH = 480;
      captureCanvas.width = targetW;
      captureCanvas.height = targetH;
      const ctx = captureCanvas.getContext('2d');
      ctx.drawImage(video, 0, 0, targetW, targetH);

      const blob = await new Promise((resolve) =>
        captureCanvas.toBlob(resolve, 'image/jpeg', 0.82)
      );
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

        if (autoAppend) {
          setOutputText((prev) => (prev ? `${prev} ${result.label}` : result.label));
        }

        if (autoSpeak) {
          speak(result.label, { cooldownMs: 3200 });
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
  }, [autoAppend, autoSpeak, consentSaveHistory, drawLandmarks, speak]);

  const startCamera = async () => {
    setCameraError('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Webcam API is not supported in this browser.');
      return;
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
      if (err.name === 'NotAllowedError') {
        setCameraError(
          'Camera permission was denied. Allow webcam access in your browser settings to continue.'
        );
      } else if (err.name === 'NotFoundError') {
        setCameraError('No webcam device detected on this system.');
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

  const selectedVoiceObj = useMemo(
    () => voices.find((v) => v.voiceURI === selectedVoiceURI),
    [voices, selectedVoiceURI]
  );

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
          className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/40 text-amber-200 text-sm flex items-start gap-3"
        >
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-semibold">
              AI model not trained. Please collect data and train the model.
            </p>
            <p className="text-amber-300/90 mt-0.5">
              Hand landmark detection still runs live so you can verify camera framing. Run{' '}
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
      )}

      {cameraError && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/40 text-rose-200 text-sm flex items-center gap-3"
        >
          <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" aria-hidden="true" />
          <span>{cameraError}</span>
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
                className={`w-full h-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
                aria-label="Live webcam preview for sign language recognition"
              />
              <canvas
                ref={overlayCanvasRef}
                className="absolute inset-0 w-full h-full pointer-events-none"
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
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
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
                  {prediction.label || '—'}
                </p>
                <p className="text-xs text-slate-400 mt-1">{prediction.message}</p>
              </div>
              {prediction.label && (
                <button
                  type="button"
                  onClick={() =>
                    setOutputText((prev) =>
                      prev ? `${prev} ${prediction.label}` : prediction.label
                    )
                  }
                  className="btn-secondary px-3 py-2 text-xs"
                  title="Append current sign to text output"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  Add
                </button>
              )}
            </div>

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
          </div>

          {/* Text Output & Speech Synthesis */}
          <div className="glass-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-semibold text-lg text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-cyan-400" aria-hidden="true" />
                Text &amp; Speech Output
              </h2>
              {isSpeaking && (
                <span className="text-xs font-mono text-emerald-300 animate-pulse">
                  Speaking...
                </span>
              )}
            </div>

            <textarea
              value={outputText}
              onChange={(e) => setOutputText(e.target.value)}
              rows={3}
              placeholder="Recognized signs appear here. You can also edit or type text to test Text-to-Speech..."
              aria-label="Recognized sign language text output"
              className="w-full rounded-xl bg-slate-950/80 border border-slate-700/80 p-3.5 text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
            />

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => speak(outputText, { force: true })}
                disabled={!ttsSupported || !outputText.trim()}
                className="btn-primary px-4 py-2.5 text-sm"
              >
                <Volume2 className="w-4 h-4" aria-hidden="true" />
                Speak Text
              </button>
              <button
                type="button"
                onClick={stopSpeech}
                disabled={!ttsSupported || !isSpeaking}
                className="btn-secondary px-4 py-2.5 text-sm"
              >
                <VolumeX className="w-4 h-4" aria-hidden="true" />
                Stop Speech
              </button>
              <button
                type="button"
                onClick={() => setOutputText('')}
                disabled={!outputText}
                className="btn-secondary px-4 py-2.5 text-sm text-rose-300 hover:border-rose-400/50"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                Clear Text
              </button>
            </div>

            {/* Voice & Language Settings */}
            <div className="pt-3 border-t border-slate-800/80 space-y-3">
              <div>
                <label
                  htmlFor="voice-select"
                  className="block text-xs font-medium text-slate-400 mb-1"
                >
                  Voice &amp; Language ({voices.length} browser voices)
                </label>
                <select
                  id="voice-select"
                  value={selectedVoiceURI}
                  onChange={(e) => setSelectedVoiceURI(e.target.value)}
                  className="w-full rounded-xl bg-slate-950 border border-slate-700/80 px-3 py-2 text-xs text-slate-200 focus:border-cyan-400 focus:outline-none"
                >
                  {voices.length === 0 ? (
                    <option value="">Default Browser Voice</option>
                  ) : (
                    voices.map((voice) => (
                      <option key={voice.voiceURI} value={voice.voiceURI}>
                        {voice.name} ({voice.lang})
                      </option>
                    ))
                  )}
                </select>
                {selectedVoiceObj && !selectedVoiceObj.lang.toLowerCase().includes('in') && (
                  <p className="text-[11px] text-slate-500 mt-1">
                    Note: Standard English voices pronounce English glosses; install an OS Indian language voice pack for Hindi/regional pronunciation.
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
