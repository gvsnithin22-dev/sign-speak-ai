import { useEffect, useState } from 'react';
import { Send, CheckCircle2, AlertTriangle, ShieldCheck, MessageSquare } from 'lucide-react';
import { fetchFeedback, submitFeedback } from '../services/api';

const INITIAL_FORM = { name: '', email: '', message: '' };

export default function FeedbackPage() {
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);
  const [recentFeedback, setRecentFeedback] = useState([]);

  useEffect(() => {
    fetchFeedback(10)
      .then((items) => setRecentFeedback(Array.isArray(items) ? items : []))
      .catch(() => setRecentFeedback([]));
  }, []);

  const validate = () => {
    const next = {};
    if (form.name.trim().length < 2) {
      next.name = 'Please enter your name (at least 2 characters).';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      next.email = 'Please enter a valid email address.';
    }
    if (form.message.trim().length < 5) {
      next.message = 'Please enter a message (at least 5 characters).';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatusMessage(null);
    if (!validate()) return;

    setSubmitting(true);
    try {
      const res = await submitFeedback({
        name: form.name.trim(),
        email: form.email.trim(),
        message: form.message.trim(),
      });
      setStatusMessage({
        type: 'success',
        text: res.message || 'Thank you! Your feedback has been submitted.',
      });
      setForm(INITIAL_FORM);
      if (res.item) {
        setRecentFeedback((prev) => [res.item, ...prev.slice(0, 9)]);
      }
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: `Could not submit feedback: ${err.message}`,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="space-y-2 max-w-2xl">
        <span className="text-xs font-mono uppercase tracking-widest text-cyan-400">
          Community &amp; Judges
        </span>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">
          Contact &amp; Feedback
        </h1>
        <p className="text-slate-400 text-sm sm:text-base">
          Share suggestions, ISL vocabulary requests, or Mind Sprint evaluation notes.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Form */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="lg:col-span-7 glass-card p-6 sm:p-8 space-y-5"
        >
          {statusMessage && (
            <div
              role="alert"
              className={`p-4 rounded-xl border text-sm flex items-start gap-3 ${
                statusMessage.type === 'success'
                  ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-200'
                  : 'bg-rose-500/10 border-rose-500/40 text-rose-200'
              }`}
            >
              {statusMessage.type === 'success' ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
              )}
              <span>{statusMessage.text}</span>
            </div>
          )}

          <div>
            <label htmlFor="fb-name" className="block text-sm font-medium text-slate-200 mb-1.5">
              Name
            </label>
            <input
              id="fb-name"
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Your name"
              className="w-full rounded-xl bg-slate-950/80 border border-slate-700/80 px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
            />
            {errors.name && <p className="text-xs text-rose-400 mt-1">{errors.name}</p>}
          </div>

          <div>
            <label htmlFor="fb-email" className="block text-sm font-medium text-slate-200 mb-1.5">
              Email
            </label>
            <input
              id="fb-email"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="you@example.com"
              className="w-full rounded-xl bg-slate-950/80 border border-slate-700/80 px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
            />
            {errors.email && <p className="text-xs text-rose-400 mt-1">{errors.email}</p>}
          </div>

          <div>
            <label htmlFor="fb-message" className="block text-sm font-medium text-slate-200 mb-1.5">
              Message
            </label>
            <textarea
              id="fb-message"
              rows={4}
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              placeholder="Share feedback, gesture requests, or accessibility suggestions..."
              className="w-full rounded-xl bg-slate-950/80 border border-slate-700/80 px-4 py-3 text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
            />
            {errors.message && <p className="text-xs text-rose-400 mt-1">{errors.message}</p>}
          </div>

          <div className="flex items-start gap-2 text-xs text-slate-400 bg-slate-950/60 p-3 rounded-xl border border-slate-800">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Your email address is validated and stored securely in the local SQLite database;
              it is never exposed in public feedback listings.
            </span>
          </div>

          <button type="submit" disabled={submitting} className="btn-primary w-full sm:w-auto">
            <Send className="w-4 h-4" aria-hidden="true" />
            {submitting ? 'Submitting...' : 'Submit Feedback'}
          </button>
        </form>

        {/* Recent Feedback List */}
        <div className="lg:col-span-5 glass-card p-6 space-y-4">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-cyan-400" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold text-white">
              Recent Feedback
            </h2>
          </div>
          {recentFeedback.length === 0 ? (
            <p className="text-xs text-slate-400 py-6">
              No feedback submitted yet. Be the first to leave a note!
            </p>
          ) : (
            <ul className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
              {recentFeedback.map((item) => (
                <li
                  key={item.id}
                  className="p-4 rounded-xl bg-slate-950/70 border border-slate-800/80 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-cyan-300">{item.name}</span>
                    <span className="text-slate-500">
                      {new Date(item.created_at).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-sm text-slate-300 leading-relaxed">{item.message}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
