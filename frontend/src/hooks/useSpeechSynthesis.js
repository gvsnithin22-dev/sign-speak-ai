import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * React hook wrapping the browser Web Speech API (SpeechSynthesis)
 * with voice selection, rate/pitch control, and duplicate-speech prevention.
 */
export function useSpeechSynthesis() {
  const isSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  const [voices, setVoices] = useState([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState('');
  const [selectedLang, setSelectedLang] = useState('en-IN');
  const [rate, setRate] = useState(1.0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const lastSpokenRef = useRef({ text: '', timestamp: 0 });

  useEffect(() => {
    if (!isSupported) return;

    const loadVoices = () => {
      const available = window.speechSynthesis.getVoices();
      setVoices(available);
      if (available.length > 0 && !selectedVoiceURI) {
        const preferred =
          available.find((v) => v.lang.toLowerCase().includes('en-in')) ||
          available.find((v) => v.lang.toLowerCase().startsWith('en')) ||
          available[0];
        if (preferred) {
          setSelectedVoiceURI(preferred.voiceURI);
          setSelectedLang(preferred.lang);
        }
      }
    };

    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
    };
  }, [isSupported, selectedVoiceURI]);

  const stop = useCallback(() => {
    if (!isSupported) return;
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
  }, [isSupported]);

  const speak = useCallback(
    (text, { cooldownMs = 0, force = false } = {}) => {
      if (!isSupported || !text || !text.trim()) return false;

      const cleaned = text.trim();
      const now = Date.now();

      if (
        !force &&
        cooldownMs > 0 &&
        lastSpokenRef.current.text === cleaned &&
        now - lastSpokenRef.current.timestamp < cooldownMs
      ) {
        return false;
      }

      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(cleaned);

      const voice = voices.find((v) => v.voiceURI === selectedVoiceURI);
      if (voice) {
        utterance.voice = voice;
        utterance.lang = voice.lang;
      } else {
        utterance.lang = selectedLang;
      }

      utterance.rate = rate;
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);

      lastSpokenRef.current = { text: cleaned, timestamp: now };
      window.speechSynthesis.speak(utterance);
      return true;
    },
    [isSupported, voices, selectedVoiceURI, selectedLang, rate]
  );

  useEffect(() => {
    return () => {
      if (isSupported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [isSupported]);

  return {
    isSupported,
    voices,
    selectedVoiceURI,
    setSelectedVoiceURI,
    selectedLang,
    setSelectedLang,
    rate,
    setRate,
    isSpeaking,
    speak,
    stop,
  };
}
