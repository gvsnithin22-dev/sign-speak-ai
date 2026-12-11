import { Link } from 'react-router-dom';
import { ShieldCheck, HandMetal, Github } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="border-t border-slate-800/70 bg-[#040814]/90 mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2 space-y-3">
            <div className="flex items-center gap-2.5">
              <HandMetal className="w-5 h-5 text-cyan-400" aria-hidden="true" />
              <span className="font-display font-bold text-lg text-white">
                SignSpeak <span className="text-cyan-400">AI</span>
              </span>
            </div>
            <p className="text-sm text-slate-400 max-w-md leading-relaxed">
              Every Gesture Has a Voice. An accessible Indian Sign Language (ISL)
              recognition platform built with MediaPipe computer vision, machine learning,
              and browser speech synthesis for Mind Sprint.
            </p>
            <div className="inline-flex items-center gap-2 text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1.5 rounded-full">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>Privacy-first: Webcam frames are processed in memory and never stored by default.</span>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300 mb-3">
              Platform
            </h3>
            <ul className="space-y-2 text-sm text-slate-400">
              <li>
                <Link to="/recognize" className="hover:text-cyan-300 transition-colors">
                  Recognition Dashboard
                </Link>
              </li>
              <li>
                <Link to="/library" className="hover:text-cyan-300 transition-colors">
                  ISL Learning Library
                </Link>
              </li>
              <li>
                <Link to="/history" className="hover:text-cyan-300 transition-colors">
                  Recognition History
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300 mb-3">
              Project Info
            </h3>
            <ul className="space-y-2 text-sm text-slate-400">
              <li>
                <Link to="/about" className="hover:text-cyan-300 transition-colors">
                  Architecture & Scope
                </Link>
              </li>
              <li>
                <Link to="/feedback" className="hover:text-cyan-300 transition-colors">
                  Feedback & Contact
                </Link>
              </li>
              <li className="flex items-center gap-1.5 text-slate-500">
                <Github className="w-4 h-4" aria-hidden="true" />
                <span>Mind Sprint Innovation Project</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-slate-800/70 mt-10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>
            SignSpeak AI — Built for inclusive communication research and live demonstration.
          </p>
          <p>
            Scope Notice: Initial ML model supports verified static ISL postures; full ISL includes dynamic motion &amp; non-manual grammar.
          </p>
        </div>
      </div>
    </footer>
  );
}
