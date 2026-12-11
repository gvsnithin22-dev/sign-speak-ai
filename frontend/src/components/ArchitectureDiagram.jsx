import { motion } from 'framer-motion';
import {
  User,
  Monitor,
  Camera,
  Server,
  Image,
  Hand,
  GitBranch,
  Cpu,
  Tag,
  FileText,
  Volume2,
  ArrowRight,
  ArrowDown,
} from 'lucide-react';

const PIPELINE_STEPS = [
  { id: 1, title: 'USER', subtitle: 'Performs ISL Gesture', icon: User, accent: 'cyan' },
  { id: 2, title: 'REACT FRONTEND', subtitle: 'Vite + Tailwind + R3F', icon: Monitor, accent: 'sky' },
  { id: 3, title: 'WEBCAM ACCESS', subtitle: 'WebRTC MediaStream', icon: Camera, accent: 'cyan' },
  { id: 4, title: 'FASTAPI BACKEND', subtitle: 'Async REST Inference', icon: Server, accent: 'violet' },
  { id: 5, title: 'OPENCV PROCESSING', subtitle: 'Frame Decode & RGB', icon: Image, accent: 'sky' },
  { id: 6, title: 'MEDIAPIPE HANDS', subtitle: '21-Point Hand Detection', icon: Hand, accent: 'cyan' },
  { id: 7, title: 'LANDMARK FEATURES', subtitle: 'Normalized 126-D Vector', icon: GitBranch, accent: 'violet' },
  { id: 8, title: 'ML CLASSIFIER', subtitle: 'Random Forest Model', icon: Cpu, accent: 'sky' },
  { id: 9, title: 'PREDICTED GESTURE', subtitle: 'Confidence Thresholding', icon: Tag, accent: 'cyan' },
  { id: 10, title: 'TEXT OUTPUT', subtitle: 'Sentence Builder + DB', icon: FileText, accent: 'violet' },
  { id: 11, title: 'TEXT-TO-SPEECH', subtitle: 'Web Speech Synthesis', icon: Volume2, accent: 'emerald' },
];

export default function ArchitectureDiagram() {
  return (
    <div className="glass-card p-6 sm:p-8 border border-cyan-500/25">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
        <div>
          <h3 className="font-display text-xl font-bold text-white">
            End-to-End SignSpeak AI Pipeline
          </h3>
          <p className="text-sm text-slate-400">
            Real-time computer vision, landmark normalization, ML inference, and speech synthesis
          </p>
        </div>
        <span className="inline-flex items-center gap-2 text-xs font-mono text-cyan-300 bg-cyan-500/10 border border-cyan-500/30 px-3 py-1 rounded-full self-start">
          <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
          11-STAGE ARCHITECTURE
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {PIPELINE_STEPS.map((step, index) => {
          const Icon = step.icon;
          const isLast = index === PIPELINE_STEPS.length - 1;
          return (
            <motion.div
              key={step.id}
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.35, delay: index * 0.04 }}
              className="relative flex items-center"
            >
              <div className="w-full p-4 rounded-xl bg-slate-950/75 border border-slate-700/60 hover:border-cyan-400/50 transition-all group">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-mono text-slate-500">
                    STAGE {String(step.id).padStart(2, '0')}
                  </span>
                  <div className="w-8 h-8 rounded-lg bg-cyan-500/10 border border-cyan-500/25 flex items-center justify-center text-cyan-300 group-hover:scale-110 transition-transform">
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </div>
                </div>
                <h4 className="font-display font-semibold text-sm text-white tracking-wide">
                  {step.title}
                </h4>
                <p className="text-xs text-slate-400 mt-0.5">{step.subtitle}</p>
              </div>

              {!isLast && (
                <div className="hidden lg:flex items-center justify-center pl-1 text-cyan-400/60">
                  {(index + 1) % 4 !== 0 ? (
                    <ArrowRight className="w-4 h-4 animate-pulse" aria-hidden="true" />
                  ) : (
                    <ArrowDown className="w-4 h-4 animate-pulse" aria-hidden="true" />
                  )}
                </div>
              )}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
