import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, CheckCircle2, Clock, Info, Hand, Languages, Volume2, Camera } from 'lucide-react';
import {
  ISL_CATEGORIES,
  ISL_SIGNS,
  SUPPORTED_LANGUAGES,
  getSignTranslation,
} from '../data/islSigns';
import SignIllustration from '../components/SignIllustration';
import { fetchLabels } from '../services/api';
import { useSpeechSynthesis } from '../hooks/useSpeechSynthesis';

export default function LibraryPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [supportedLabels, setSupportedLabels] = useState([]);
  const [modelTrained, setModelTrained] = useState(false);

  const { selectedLang, changeLanguage, speak, isSupported: ttsSupported } = useSpeechSynthesis();

  useEffect(() => {
    fetchLabels()
      .then((res) => {
        setModelTrained(Boolean(res.trained));
        setSupportedLabels((res.labels || []).map((l) => l.toUpperCase()));
      })
      .catch(() => {
        setModelTrained(false);
        setSupportedLabels([]);
      });
  }, []);

  const filteredSigns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ISL_SIGNS.filter((sign) => {
      const matchesCat =
        selectedCategory === 'All' || sign.category === selectedCategory;
      const hiText = sign.translations?.hi?.text?.toLowerCase() || '';
      const teText = sign.translations?.te?.text?.toLowerCase() || '';
      const matchesQuery =
        !q ||
        sign.title.toLowerCase().includes(q) ||
        sign.label.toLowerCase().includes(q) ||
        sign.meaning.toLowerCase().includes(q) ||
        sign.description.toLowerCase().includes(q) ||
        hiText.includes(q) ||
        teText.includes(q);
      return matchesCat && matchesQuery;
    });
  }, [searchQuery, selectedCategory]);

  return (
    <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-3">
          <span className="text-xs font-mono uppercase tracking-widest text-cyan-400">
            Verified Reference Guide
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">
            ISL Learning Library
          </h1>
          <p className="text-slate-400 max-w-3xl text-sm sm:text-base">
            Explore verified Indian Sign Language static postures and landmark configurations.
            Status badges reflect live trained labels reported by the FastAPI ML backend.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Library display language">
            <Languages className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden="true" />
            {SUPPORTED_LANGUAGES.map((lang) => (
              <button
                key={lang.code}
                type="button"
                onClick={() => changeLanguage(lang.code)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                  selectedLang === lang.code
                    ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/50'
                    : 'bg-slate-900/70 text-slate-300 border-slate-800 hover:text-white'
                }`}
              >
                {lang.nativeLabel}
              </button>
            ))}
          </div>
          <Link to="/recognize" className="btn-primary px-3.5 py-1.5 text-xs">
            <Camera className="w-3.5 h-3.5" aria-hidden="true" />
            Live Translator
          </Link>
        </div>
      </div>

      {/* Linguistic Accuracy Banner */}
      <div className="glass-card p-4 border-cyan-500/25 flex items-start gap-3 text-xs sm:text-sm text-slate-300">
        <Info className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" aria-hidden="true" />
        <p>
          <strong className="text-white">ISL Linguistic Note:</strong> Standard Indian Sign
          Language uses two-handed fingerspelling for most alphabet letters (ISLRTC reference)
          and combines handshapes with facial expressions and motion. Dynamic signs are clearly
          tagged for our future temporal sequence model.
        </p>
      </div>

      {/* Search and Category Filters */}
      <div className="flex flex-col md:flex-row gap-4 justify-between items-stretch md:items-center">
        <div className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search ISL sign, letter, number, or meaning..."
            aria-label="Search ISL signs"
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-900/80 border border-slate-700/80 text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Sign categories">
          {ISL_CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              role="tab"
              aria-selected={selectedCategory === category}
              onClick={() => setSelectedCategory(category)}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium transition-all ${
                selectedCategory === category
                  ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/50'
                  : 'bg-slate-900/60 text-slate-400 border border-slate-800 hover:text-white'
              }`}
            >
              {category}
            </button>
          ))}
        </div>
      </div>

      {/* Cards Grid */}
      {filteredSigns.length === 0 ? (
        <div className="glass-card p-12 text-center text-slate-400">
          No ISL signs matched &ldquo;{searchQuery}&rdquo;. Try another keyword or category.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredSigns.map((sign) => {
            const isModelSupported =
              modelTrained && supportedLabels.includes(sign.label.toUpperCase());
            const isDynamic = sign.gestureType.includes('Dynamic');
            const localized = getSignTranslation(sign.label, selectedLang);

            return (
              <article key={sign.id} className="glass-card-hover p-5 flex flex-col gap-4">
                <SignIllustration poseKey={sign.poseKey} label={sign.label} />

                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-mono uppercase tracking-wider text-cyan-400">
                      {sign.category}
                    </span>
                    <h2 className="font-display text-lg font-bold text-white">
                      {sign.title}
                    </h2>
                    {selectedLang !== 'en-IN' && (
                      <p className="text-sm font-semibold text-cyan-300 mt-0.5">
                        {localized.text}
                      </p>
                    )}
                  </div>

                  {isDynamic ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-violet-500/15 text-violet-300 border border-violet-500/30 shrink-0">
                      <Clock className="w-3 h-3" aria-hidden="true" />
                      Future Sequence
                    </span>
                  ) : isModelSupported ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shrink-0">
                      <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                      Active in Model
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-slate-800 text-slate-300 border border-slate-700 shrink-0">
                      Reference Posture
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-2 text-[11px]">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300">
                    <Hand className="w-3 h-3 text-cyan-400" aria-hidden="true" />
                    {sign.handedness}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300">
                    {sign.gestureType}
                  </span>
                </div>

                <div className="space-y-1.5 text-sm flex-1">
                  <p className="text-cyan-200 font-medium">{localized.meaning}</p>
                  <p className="text-slate-400 text-xs leading-relaxed">
                    {sign.description}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-slate-800/80 pt-3">
                  <p className="text-[11px] text-slate-500">{sign.referenceNote}</p>
                  <button
                    type="button"
                    onClick={() => speak(localized.text, { force: true })}
                    disabled={!ttsSupported}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/25 transition-colors shrink-0"
                    title={`Speak "${localized.text}"`}
                  >
                    <Volume2 className="w-3 h-3" aria-hidden="true" />
                    Speak
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
