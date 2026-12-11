import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchNeuralTtsVoices, synthesizeSpeechBlob } from '../services/api';

function findBestBrowserVoiceForLang(availableVoices, langCode) {
  if (!availableVoices || availableVoices.length === 0) return null;
  const target = langCode.toLowerCase();
  const prefix = target.split('-')[0];

  return (
    availableVoices.find((v) => v.lang.toLowerCase().replace('_', '-') === target) ||
    availableVoices.find((v) => v.lang.toLowerCase().startsWith(`${prefix}-`)) ||
    availableVoices.find((v) => v.lang.toLowerCase().startsWith(prefix)) ||
    null
  );
}

/**
 * Multilingual Text-to-Speech hook for SignSpeak AI.
 *
 * Uses FastAPI Neural TTS (/api/tts via edge-tts) for natural Indian-language
 * speech in English, Hindi, Telugu, Tamil, Kannada, Malayalam, Bengali, and Marathi,
 * with automatic fallback to browser SpeechSynthesis if offline.
 */
export function useSpeechSynthesis() {
  const browserTtsSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window;
  const isSupported = typeof window !== 'undefined';

  const [browserVoices, setBrowserVoices] = useState([]);
  const [neuralVoicesByLang, setNeuralVoicesByLang] = useState({});
  const [selectedLang, setSelectedLang] = useState('en-IN');
  const [selectedVoiceId, setSelectedVoiceId] = useState('neural:en-IN-NeerjaNeural');
  const [rate, setRate] = useState(1.0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speechError, setSpeechError] = useState('');

  const lastSpokenRef = useRef({ text: '', timestamp: 0 });
  const activeAudioRef = useRef(null);
  const activeAudioUrlRef = useRef('');
  const selectedLangRef = useRef(selectedLang);
  selectedLangRef.current = selectedLang;

  // Load server-side Indian-language neural voices
  useEffect(() => {
    let active = true;
    fetchNeuralTtsVoices()
      .then((res) => {
        if (!active || !res?.voices_by_lang) return;
        setNeuralVoicesByLang(res.voices_by_lang);
        const list = res.voices_by_lang[selectedLangRef.current];
        if (list && list.length > 0) {
          setSelectedVoiceId((curr) =>
            curr && curr.startsWith('neural:') ? curr : `neural:${list[0].voice}`
          );
        }
      })
      .catch(() => {
        // Offline / server unavailable -> browser voices fallback remains ready
      });
    return () => {
      active = false;
    };
  }, []);

  // Load browser SpeechSynthesis voices (offline fallback)
  useEffect(() => {
    if (!browserTtsSupported) return;
    const loadVoices = () => {
      const available = window.speechSynthesis.getVoices();
      setBrowserVoices(available);
    };
    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
    };
  }, [browserTtsSupported]);

  const neuralVoicesForLang = useMemo(
    () => neuralVoicesByLang[selectedLang] || [],
    [neuralVoicesByLang, selectedLang]
  );

  const matchingBrowserVoices = useMemo(() => {
    const prefix = selectedLang.toLowerCase().split('-')[0];
    return browserVoices.filter((v) => v.lang.toLowerCase().startsWith(prefix));
  }, [browserVoices, selectedLang]);

  const hasNativeVoice =
    neuralVoicesForLang.length > 0 || matchingBrowserVoices.length > 0;

  const stop = useCallback(() => {
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      activeAudioRef.current.src = '';
      activeAudioRef.current = null;
    }
    if (activeAudioUrlRef.current) {
      URL.revokeObjectURL(activeAudioUrlRef.current);
      activeAudioUrlRef.current = '';
    }
    if (browserTtsSupported) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, [browserTtsSupported]);

  const changeLanguage = useCallback(
    (langCode) => {
      setSelectedLang(langCode);
      setSpeechError('');
      const neuralList = neuralVoicesByLang[langCode];
      if (neuralList && neuralList.length > 0) {
        setSelectedVoiceId(`neural:${neuralList[0].voice}`);
        return;
      }
      const match = findBestBrowserVoiceForLang(browserVoices, langCode);
      setSelectedVoiceId(match ? `browser:${match.voiceURI}` : '');
    },
    [neuralVoicesByLang, browserVoices]
  );

  const speakWithBrowserFallback = useCallback(
    (cleaned, langCode) => {
      if (!browserTtsSupported) return false;
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(cleaned);

      let chosenVoice = null;
      if (selectedVoiceId.startsWith('browser:')) {
        const uri = selectedVoiceId.slice('browser:'.length);
        chosenVoice = browserVoices.find((v) => v.voiceURI === uri) || null;
      }
      if (!chosenVoice) {
        chosenVoice = findBestBrowserVoiceForLang(browserVoices, langCode);
      }

      if (chosenVoice) {
        utterance.voice = chosenVoice;
        utterance.lang = chosenVoice.lang;
      } else {
        utterance.lang = langCode;
      }

      utterance.rate = rate;
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utterance);
      return true;
    },
    [browserTtsSupported, browserVoices, rate, selectedVoiceId]
  );

  const speak = useCallback(
    async (text, { cooldownMs = 0, force = false, langOverride = null } = {}) => {
      if (!isSupported || !text || !text.trim()) return false;

      const cleaned = text.trim();
      const langToUse = langOverride || selectedLang;
      const now = Date.now();

      if (
        !force &&
        cooldownMs > 0 &&
        lastSpokenRef.current.text === cleaned &&
        now - lastSpokenRef.current.timestamp < cooldownMs
      ) {
        return false;
      }

      lastSpokenRef.current = { text: cleaned, timestamp: now };
      stop();
      setSpeechError('');

      // If user explicitly picked a local browser voice (and no language switch override), use Web Speech directly
      if (!langOverride && selectedVoiceId.startsWith('browser:')) {
        return speakWithBrowserFallback(cleaned, langToUse);
      }

      // Otherwise use FastAPI Neural TTS (/api/tts) for high-quality Indian-language speech
      const neuralVoiceName = selectedVoiceId.startsWith('neural:')
        ? selectedVoiceId.slice('neural:'.length)
        : neuralVoicesByLang[langToUse]?.[0]?.voice || null;

      try {
        setIsSpeaking(true);
        const audioBlob = await synthesizeSpeechBlob({
          text: cleaned,
          lang: langToUse,
          voice: langOverride ? neuralVoicesByLang[langToUse]?.[0]?.voice || null : neuralVoiceName,
          rate,
        });
        const objectUrl = URL.createObjectURL(audioBlob);
        activeAudioUrlRef.current = objectUrl;

        const audio = new Audio(objectUrl);
        activeAudioRef.current = audio;
        audio.onended = () => {
          setIsSpeaking(false);
          if (activeAudioUrlRef.current === objectUrl) {
            URL.revokeObjectURL(objectUrl);
            activeAudioUrlRef.current = '';
          }
        };
        audio.onerror = () => {
          setIsSpeaking(false);
          if (activeAudioUrlRef.current === objectUrl) {
            URL.revokeObjectURL(objectUrl);
            activeAudioUrlRef.current = '';
          }
        };
        await audio.play();
        return true;
      } catch (err) {
        setIsSpeaking(false);
        setSpeechError(
          `Neural TTS unavailable (${err.message}); using browser voice fallback.`
        );
        return speakWithBrowserFallback(cleaned, langToUse);
      }
    },
    [
      isSupported,
      neuralVoicesByLang,
      rate,
      selectedLang,
      selectedVoiceId,
      speakWithBrowserFallback,
      stop,
    ]
  );

  useEffect(() => {
    return () => stop();
  }, [stop]);

  return {
    isSupported,
    voices: browserVoices,
    neuralVoicesForLang,
    matchingVoices: matchingBrowserVoices,
    hasNativeVoice,
    selectedVoiceURI: selectedVoiceId,
    setSelectedVoiceURI: setSelectedVoiceId,
    selectedLang,
    changeLanguage,
    rate,
    setRate,
    isSpeaking,
    speechError,
    speak,
    stop,
  };
}
