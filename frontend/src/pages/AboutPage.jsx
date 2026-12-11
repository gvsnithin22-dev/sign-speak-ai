import {
  Target,
  Lightbulb,
  AlertCircle,
  Rocket,
  Cpu,
  CheckCircle2,
} from 'lucide-react';
import ArchitectureDiagram from '../components/ArchitectureDiagram';

const OBJECTIVES = [
  'Capture live hand gestures through standard browser webcams without specialized sensors.',
  'Extract normalized 21-point 3D hand landmarks for one-hand and two-hand ISL postures.',
  'Classify verified static ISL signs via a transparent Random Forest classifier.',
  'Convert stabilized gesture predictions into readable text and audible speech.',
  'Maintain consent-based recognition history in SQLite via SQLAlchemy ORM.',
  'Provide an educational ISL reference library grounded in verified postures.',
];

const LIMITATIONS = [
  'Static Single-Frame Scope: The initial model classifies static hand postures only; continuous motion-based signs cannot be inferred from a single frame.',
  'Partial ISL Coverage: Indian Sign Language is a full natural language involving facial expressions (non-manual markers), body orientation, and unique spatial grammar. SignSpeak AI does not claim complete ISL translation.',
  'Lighting & Occlusion Sensitivity: Low light, severe motion blur, or occluded fingers can reduce MediaPipe landmark confidence.',
  'TTS Pronunciation: Browser SpeechSynthesis uses installed OS voices; English voices do not automatically pronounce regional Indian languages.',
];

export default function AboutPage() {
  return (
    <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      <div className="space-y-3 max-w-3xl">
        <span className="text-xs font-mono uppercase tracking-widest text-cyan-400">
          Architecture &amp; Scope
        </span>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">
          About SignSpeak AI
        </h1>
        <p className="text-slate-400 text-sm sm:text-base leading-relaxed">
          Built for the Mind Sprint innovation event to demonstrate a practical, honest,
          end-to-end computer vision and speech synthesis pipeline for Indian Sign Language.
        </p>
      </div>

      {/* Problem & Solution */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="glass-card p-6 sm:p-7 space-y-3 border-rose-500/20">
          <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-300">
            <AlertCircle className="w-5 h-5" aria-hidden="true" />
          </div>
          <h2 className="font-display text-xl font-bold text-white">Problem Statement</h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Millions of Deaf and hard-of-hearing individuals in India use Indian Sign Language (ISL)
            as their primary communication medium, yet most public institutions, classrooms,
            and service counters lack fluent ISL interpreters—creating everyday barriers to
            accessible communication.
          </p>
        </div>

        <div className="glass-card p-6 sm:p-7 space-y-3 border-cyan-500/25">
          <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-300">
            <Lightbulb className="w-5 h-5" aria-hidden="true" />
          </div>
          <h2 className="font-display text-xl font-bold text-white">Proposed Solution</h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            SignSpeak AI uses a standard webcam, MediaPipe skeletal hand landmark detection,
            and a scikit-learn classifier to recognize verified static ISL gestures in real time,
            converting them into clear text and spoken audio—while preserving user privacy by
            processing frames ephemerally.
          </p>
        </div>
      </div>

      {/* Objectives */}
      <div className="glass-card p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-2.5">
          <Target className="w-5 h-5 text-cyan-400" aria-hidden="true" />
          <h2 className="font-display text-xl font-bold text-white">Project Objectives</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {OBJECTIVES.map((obj) => (
            <div
              key={obj}
              className="flex items-start gap-3 p-4 rounded-xl bg-slate-950/70 border border-slate-800/80 text-sm text-slate-300"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{obj}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Interactive Graphical System Architecture */}
      <ArchitectureDiagram />

      {/* Technologies Used */}
      <div className="glass-card p-6 sm:p-8 space-y-4">
        <div className="flex items-center gap-2.5">
          <Cpu className="w-5 h-5 text-violet-400" aria-hidden="true" />
          <h2 className="font-display text-xl font-bold text-white">Technologies Used</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 text-sm">
          <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2">
            <h3 className="font-semibold text-cyan-300">Frontend &amp; Graphics</h3>
            <p className="text-slate-400">
              React 18, Vite, Tailwind CSS, Framer Motion, Lucide Icons, Three.js / React Three Fiber, Recharts, Web Speech API.
            </p>
          </div>
          <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2">
            <h3 className="font-semibold text-sky-300">Backend &amp; AI/ML</h3>
            <p className="text-slate-400">
              Python, FastAPI, Uvicorn, OpenCV, MediaPipe Hand Landmarker, NumPy, Scikit-learn Random Forest, Joblib.
            </p>
          </div>
          <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2">
            <h3 className="font-semibold text-violet-300">Database &amp; Storage</h3>
            <p className="text-slate-400">
              SQLite for local zero-config persistence via SQLAlchemy ORM, with clean environment-based Supabase Postgres compatibility.
            </p>
          </div>
        </div>
      </div>

      {/* Limitations & Future Enhancements */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card p-6 sm:p-7 space-y-4 border-amber-500/25">
          <h2 className="font-display text-xl font-bold text-white">
            Honest Project Limitations
          </h2>
          <ul className="space-y-3 text-sm text-slate-300">
            {LIMITATIONS.map((item) => (
              <li key={item} className="leading-relaxed">
                • {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="glass-card p-6 sm:p-7 space-y-4 border-violet-500/25">
          <div className="flex items-center gap-2">
            <Rocket className="w-5 h-5 text-violet-400" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold text-white">
              Future Enhancements
            </h2>
          </div>
          <ul className="space-y-3 text-sm text-slate-300 leading-relaxed">
            <li>
              • <strong className="text-white">Sequence-Based Recognition Module:</strong> Collect
              30-frame sliding windows of 126-D landmark trajectories and train an LSTM/GRU or
              Transformer sequence classifier for dynamic ISL signs (such as &ldquo;Thank You&rdquo;,
              &ldquo;Please&rdquo;, and conversational verbs).
            </li>
            <li>
              • <strong className="text-white">Non-Manual Marker Fusion:</strong> Integrate facial
              expression and head-pose embeddings to capture ISL grammatical cues.
            </li>
            <li>
              • <strong className="text-white">Multilingual Indian TTS:</strong> Connect neural
              speech synthesis for Hindi, Tamil, Telugu, Bengali, and Marathi output.
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
