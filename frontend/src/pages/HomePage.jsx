import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Camera,
  BookOpen,
  ArrowRight,
  Cpu,
  Hand,
  MessageSquareText,
  Volume2,
  Library,
  Accessibility,
  Sparkles,
  Layers,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import Hand3DVisual from '../components/Hand3DVisual';

const FEATURES = [
  {
    title: 'Real-Time Gesture Recognition',
    description:
      'Low-latency frame analysis pipeline classifying supported static Indian Sign Language postures directly from your webcam.',
    icon: Camera,
    color: 'text-cyan-300 bg-cyan-500/10 border-cyan-500/30',
  },
  {
    title: 'AI-Powered Hand Detection',
    description:
      'MediaPipe 21-point 3D skeletal landmark extraction supports both one-handed and two-handed sign configurations.',
    icon: Hand,
    color: 'text-sky-300 bg-sky-500/10 border-sky-500/30',
  },
  {
    title: 'Instant Text Conversion',
    description:
      'Stabilized gesture predictions convert smoothly into readable on-screen words and phrases with confidence transparency.',
    icon: MessageSquareText,
    color: 'text-violet-300 bg-violet-500/10 border-violet-500/30',
  },
  {
    title: 'Text-to-Speech',
    description:
      'Built-in voice synthesis with voice & language selection and frame cooldown prevents repetitive audio output.',
    icon: Volume2,
    color: 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30',
  },
  {
    title: 'ISL Learning Library',
    description:
      'Explore verified Indian Sign Language static references with landmark diagrams, handedness tags, and live model support status.',
    icon: Library,
    color: 'text-amber-300 bg-amber-500/10 border-amber-500/30',
  },
  {
    title: 'Accessible Communication',
    description:
      'High-contrast dark interface, keyboard-accessible controls, ARIA labels, and privacy-first local processing.',
    icon: Accessibility,
    color: 'text-pink-300 bg-pink-500/10 border-pink-500/30',
  },
];

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Capture Hand Gesture',
    detail:
      'Start the webcam in your browser. Frames are captured locally on demand and never stored permanently by default.',
  },
  {
    step: '02',
    title: 'Extract 21 Landmarks',
    detail:
      'OpenCV & MediaPipe detect one or two hands, extract 3D coordinates, and normalize them relative to wrist scale.',
  },
  {
    step: '03',
    title: 'Classify & Threshold',
    detail:
      'A trained Random Forest model predicts the ISL posture. Low-confidence gestures safely report "Unknown gesture".',
  },
  {
    step: '04',
    title: 'Speak Out Loud',
    detail:
      'Recognized signs assemble into text and convert to clear audio via browser SpeechSynthesis.',
  },
];

const TECH_STACK = [
  { name: 'React + Vite', role: 'SPA Frontend' },
  { name: 'Tailwind + Framer Motion', role: 'Responsive UI' },
  { name: 'Three.js / R3F', role: '3D Hand Graphics' },
  { name: 'FastAPI', role: 'Async Python API' },
  { name: 'OpenCV & MediaPipe', role: 'Computer Vision' },
  { name: 'Scikit-learn', role: 'Random Forest ML' },
  { name: 'SQLite & SQLAlchemy', role: 'Local Persistence' },
  { name: 'Web Speech API', role: 'Text-to-Speech' },
];

export default function HomePage() {
  return (
    <div className="relative z-10">
      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-20 lg:pt-20 lg:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55 }}
            className="lg:col-span-6 space-y-6"
          >
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-xs font-medium text-cyan-300">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Indian Sign Language AI · Mind Sprint Edition</span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.08] text-white">
              Every Gesture <br />
              <span className="gradient-text">Has a Voice.</span>
            </h1>

            <p className="text-lg sm:text-xl text-slate-300 leading-relaxed max-w-xl">
              Empowering communication through intelligent Indian Sign Language recognition.
              Real-time computer vision, transparent confidence scoring, and instant voice output.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <Link to="/recognize" className="btn-primary">
                <Camera className="w-5 h-5" aria-hidden="true" />
                Start Recognition
              </Link>
              <Link to="/library" className="btn-secondary">
                <BookOpen className="w-5 h-5 text-cyan-300" aria-hidden="true" />
                Explore ISL
              </Link>
              <Link
                to="/about"
                className="inline-flex items-center gap-1.5 px-4 py-3 text-sm font-semibold text-slate-300 hover:text-cyan-300 transition-colors"
              >
                Learn More
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-6 border-t border-slate-800/80">
              <div>
                <p className="font-display text-2xl font-bold text-white">21 × 2</p>
                <p className="text-xs text-slate-400">3D Hand Landmarks</p>
              </div>
              <div>
                <p className="font-display text-2xl font-bold text-cyan-300">Real-Time</p>
                <p className="text-xs text-slate-400">Webcam + FastAPI</p>
              </div>
              <div>
                <p className="font-display text-2xl font-bold text-violet-300">Zero Storage</p>
                <p className="text-xs text-slate-400">Frames Kept Private</p>
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="lg:col-span-6"
          >
            <Hand3DVisual />
          </motion.div>
        </div>
      </section>

      {/* Features Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="text-xs font-mono uppercase tracking-widest text-cyan-400">
            Core Capabilities
          </span>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-white mt-2">
            Built for Real-World Accessibility
          </h2>
          <p className="text-slate-400 mt-3 text-sm sm:text-base">
            Every layer—from landmark normalization to speech synthesis—is engineered for
            reliability, transparency, and inclusive communication.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {FEATURES.map((feature, idx) => {
            const Icon = feature.icon;
            return (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.35, delay: idx * 0.05 }}
                className="glass-card-hover p-6 space-y-4"
              >
                <div
                  className={`w-12 h-12 rounded-xl border flex items-center justify-center ${feature.color}`}
                >
                  <Icon className="w-6 h-6" aria-hidden="true" />
                </div>
                <h3 className="font-display text-lg font-semibold text-white">
                  {feature.title}
                </h3>
                <p className="text-sm text-slate-400 leading-relaxed">
                  {feature.description}
                </p>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* How It Works */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="glass-card p-8 sm:p-10 border border-slate-700/60">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <span className="text-xs font-mono uppercase tracking-widest text-violet-400">
                Inference Pipeline
              </span>
              <h2 className="font-display text-3xl font-bold text-white mt-1">
                How SignSpeak AI Works
              </h2>
            </div>
            <Link
              to="/about"
              className="text-sm font-medium text-cyan-300 hover:text-cyan-200 inline-flex items-center gap-1.5"
            >
              View System Architecture <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {HOW_IT_WORKS.map((item) => (
              <div
                key={item.step}
                className="p-5 rounded-2xl bg-slate-950/70 border border-slate-800/80 space-y-3"
              >
                <span className="font-mono text-xs font-semibold text-cyan-400 bg-cyan-500/10 border border-cyan-500/20 px-2.5 py-1 rounded-md inline-block">
                  STEP {item.step}
                </span>
                <h3 className="font-display font-semibold text-base text-white">
                  {item.title}
                </h3>
                <p className="text-sm text-slate-400 leading-relaxed">{item.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Tech Stack + Benefits & Future Scope */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Tech Stack */}
          <div className="lg:col-span-5 glass-card p-6 sm:p-8 space-y-5">
            <div className="flex items-center gap-2.5 text-cyan-300">
              <Cpu className="w-5 h-5" aria-hidden="true" />
              <h2 className="font-display text-xl font-bold text-white">
                Technology Stack
              </h2>
            </div>
            <p className="text-sm text-slate-400">
              A modular full-stack architecture separating real-time browser rendering
              from Python computer vision and machine learning inference.
            </p>
            <div className="grid grid-cols-2 gap-3">
              {TECH_STACK.map((tech) => (
                <div
                  key={tech.name}
                  className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80"
                >
                  <p className="text-sm font-semibold text-white">{tech.name}</p>
                  <p className="text-xs text-slate-400">{tech.role}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Benefits & Future Scope */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="glass-card p-6 sm:p-7 space-y-4 border-emerald-500/20">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-300">
                <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="font-display text-xl font-bold text-white">
                Project Benefits
              </h3>
              <ul className="space-y-2.5 text-sm text-slate-300">
                <li>• Bridges daily communication gaps in schools, clinics, and public desks.</li>
                <li>• Runs on standard laptop webcams with no expensive depth hardware.</li>
                <li>• Honest confidence thresholds prevent misleading hallucinated signs.</li>
                <li>• Consent-based history storage protects user privacy.</li>
              </ul>
            </div>

            <div className="glass-card p-6 sm:p-7 space-y-4 border-violet-500/20">
              <div className="w-10 h-10 rounded-xl bg-violet-500/10 border border-violet-500/30 flex items-center justify-center text-violet-300">
                <TrendingUp className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="font-display text-xl font-bold text-white">
                Future Scope
              </h3>
              <ul className="space-y-2.5 text-sm text-slate-300">
                <li>
                  • <strong className="text-white">Sequence Architecture:</strong> Sliding-window
                  LSTM / Transformer over landmark trajectories for dynamic ISL signs.
                </li>
                <li>• Non-manual facial &amp; head-pose grammar cues via FaceMesh.</li>
                <li>• Native regional Indian language TTS voices (Hindi, Tamil, Marathi, etc.).</li>
                <li>• Optional Supabase cloud sync for multi-device learning profiles.</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Bottom CTA */}
        <div className="glass-card p-8 sm:p-10 text-center border border-cyan-500/30 bg-gradient-to-r from-cyan-950/30 via-slate-900/70 to-violet-950/30">
          <div className="inline-flex items-center gap-2 text-xs font-mono text-cyan-300 mb-3">
            <Layers className="w-4 h-4" aria-hidden="true" />
            READY FOR LIVE DEMONSTRATION
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Experience Live ISL Recognition Now
          </h2>
          <p className="text-slate-300 max-w-xl mx-auto mt-2 mb-6 text-sm sm:text-base">
            Launch the Recognition Dashboard to test live MediaPipe hand landmark tracking,
            ML prediction, and voice synthesis.
          </p>
          <Link to="/recognize" className="btn-primary">
            <Camera className="w-5 h-5" aria-hidden="true" />
            Launch Recognition Dashboard
          </Link>
        </div>
      </section>
    </div>
  );
}
