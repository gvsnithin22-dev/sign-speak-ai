/**
 * Verified Indian Sign Language (ISL) reference data with multilingual
 * glosses and meanings for 8 Indian languages:
 * English, Hindi, Telugu, Tamil, Kannada, Malayalam, Bengali, and Marathi.
 *
 * Important linguistic note:
 * Indian Sign Language is a complete natural language with manual signs
 * (one-handed and two-handed), facial expressions (non-manual markers),
 * and spatial grammar. Static single-frame ML models can only recognize
 * static hand postures; dynamic movement-based signs require temporal
 * sequence modeling (documented in Future Scope).
 */

export const SUPPORTED_LANGUAGES = [
  { code: 'en-IN', shortCode: 'en', label: 'English', nativeLabel: 'English', langPrefix: 'en' },
  { code: 'hi-IN', shortCode: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी', langPrefix: 'hi' },
  { code: 'te-IN', shortCode: 'te', label: 'Telugu', nativeLabel: 'తెలుగు', langPrefix: 'te' },
  { code: 'ta-IN', shortCode: 'ta', label: 'Tamil', nativeLabel: 'தமிழ்', langPrefix: 'ta' },
  { code: 'kn-IN', shortCode: 'kn', label: 'Kannada', nativeLabel: 'ಕನ್ನಡ', langPrefix: 'kn' },
  { code: 'ml-IN', shortCode: 'ml', label: 'Malayalam', nativeLabel: 'മലയാളം', langPrefix: 'ml' },
  { code: 'bn-IN', shortCode: 'bn', label: 'Bengali', nativeLabel: 'বাংলা', langPrefix: 'bn' },
  { code: 'mr-IN', shortCode: 'mr', label: 'Marathi', nativeLabel: 'मराठी', langPrefix: 'mr' },
];

export const ISL_CATEGORIES = [
  'All',
  'Alphabet',
  'Numbers',
  'Greetings',
  'Everyday Communication',
];

export const ISL_SIGNS = [
  {
    id: 'namaste',
    label: 'NAMASTE',
    title: 'Namaste / Hello',
    category: 'Greetings',
    handedness: 'Two-Handed',
    gestureType: 'Static Posture',
    meaning: 'Respectful greeting ("Hello" / "Namaste")',
    description:
      'Both palms are pressed together vertically at chest level with fingers pointing upward. Widely used across Indian Sign Language as a polite greeting.',
    poseKey: 'namaste',
    referenceNote: 'Verified ISLRTC greeting posture (two-handed static).',
    translations: {
      en: { text: 'Namaste', meaning: 'Respectful greeting ("Hello" / "Namaste")' },
      hi: { text: 'नमस्ते', meaning: 'आदरपूर्ण अभिवादन (नमस्ते)' },
      te: { text: 'నమస్కారం', meaning: 'గౌరవప్రదమైన పలకరింపు (నమస్కారం)' },
      ta: { text: 'வணக்கம்', meaning: 'மரியாதையான வாழ்த்து (வணக்கம்)' },
      kn: { text: 'ನಮಸ್ಕಾರ', meaning: 'ಗೌರವಯುತ ಸ್ವಾಗತ (ನಮಸ್ಕಾರ)' },
      ml: { text: 'നമസ്കാരം', meaning: 'ആദരവോടെയുള്ള അഭിവാദ്യം (നമസ്കാരം)' },
      bn: { text: 'নমস্কার', meaning: 'সম্মানজনক অভিবাদন (নমস্কার)' },
      mr: { text: 'नमस्कार', meaning: 'आदरपूर्वक अभिवादन (नमस्कार)' },
    },
  },
  {
    id: 'hello_palm',
    label: 'HELLO',
    title: 'Hello (Open Palm)',
    category: 'Greetings',
    handedness: 'One-Handed',
    gestureType: 'Static Posture',
    meaning: 'Friendly greeting / Attention',
    description:
      'Dominant hand raised upright with all five fingers extended and slightly apart, palm facing forward toward the listener.',
    poseKey: 'open_palm',
    referenceNote: 'Static open-palm greeting posture.',
    translations: {
      en: { text: 'Hello', meaning: 'Friendly greeting / Attention' },
      hi: { text: 'हैलो', meaning: 'मित्रवत अभिवादन' },
      te: { text: 'హలో', meaning: 'స్నేహపూర్వక పలకరింపు' },
      ta: { text: 'ஹலோ', meaning: 'நட்பு வாழ்த்து' },
      kn: { text: 'ಹಲೋ', meaning: 'ಸ್ನೇಹಪರ ಸ್ವಾಗತ' },
      ml: { text: 'ഹലോ', meaning: 'സൗഹൃദ അഭിവാദ്യം' },
      bn: { text: 'হ্যালো', meaning: 'বন্ধুত্বপূর্ণ শুভেচ্ছা' },
      mr: { text: 'हॅलो', meaning: 'मैत्रीपूर्ण अभिवादन' },
    },
  },
  {
    id: 'yes',
    label: 'YES',
    title: 'Yes / Affirmation',
    category: 'Everyday Communication',
    handedness: 'One-Handed',
    gestureType: 'Static Posture',
    meaning: 'Agreement, approval, or "Yes"',
    description:
      'Fingers curled gently into the palm while the thumb points straight upward. Used for quick affirmative confirmation.',
    poseKey: 'thumbs_up',
    referenceNote: 'Common static affirmative gesture.',
    translations: {
      en: { text: 'Yes', meaning: 'Agreement, approval, or "Yes"' },
      hi: { text: 'हाँ', meaning: 'सहमति या स्वीकृति (हाँ)' },
      te: { text: 'అవును', meaning: 'అంగీకారం లేదా సమ్మతి (అవును)' },
      ta: { text: 'ஆம்', meaning: 'சம்மதம் அல்லது ஒப்புதல் (ஆம்)' },
      kn: { text: 'ಹೌದು', meaning: 'ಒಪ್ಪಿಗೆ ಅಥವಾ ಸಮ್ಮತಿ (ಹೌದು)' },
      ml: { text: 'അതെ', meaning: 'സമ്മതം അല്ലെങ്കിൽ അംഗീകാരം (അതെ)' },
      bn: { text: 'হ্যাঁ', meaning: 'সম্মতি বা অনুমোদন (হ্যাঁ)' },
      mr: { text: 'हो', meaning: 'संमती किंवा होकार (हो)' },
    },
  },
  {
    id: 'stop',
    label: 'STOP',
    title: 'Stop / Wait',
    category: 'Everyday Communication',
    handedness: 'One-Handed',
    gestureType: 'Static Posture',
    meaning: 'Request to pause, stop, or wait',
    description:
      'Flat open palm facing outward with all four fingers pressed together upright and thumb tucked slightly alongside.',
    poseKey: 'flat_stop',
    referenceNote: 'Static warning/pause posture.',
    translations: {
      en: { text: 'Stop', meaning: 'Request to pause, stop, or wait' },
      hi: { text: 'रुकिए', meaning: 'रुकने या प्रतीक्षा करने का अनुरोध' },
      te: { text: 'ఆపండి', meaning: 'ఆగమని లేదా వేచి ఉండమని అభ్యర్థన' },
      ta: { text: 'நிறுத்து', meaning: 'நிறுத்த அல்லது காத்திருக்க கோரிக்கை' },
      kn: { text: 'ನಿಲ್ಲಿ', meaning: 'ನಿಲ್ಲಿಸಲು ಅಥವಾ ಕಾಯಲು ವಿನಂತಿ' },
      ml: { text: 'നിർത്തുക', meaning: 'നിർത്താനോ കാത്തിരിക്കാനോ ഉള്ള അഭ്യർത്ഥന' },
      bn: { text: 'থামুন', meaning: 'থামার বা অপেক্ষা করার অনুরোধ' },
      mr: { text: 'थांबा', meaning: 'थांबण्याची किंवा प्रतीक्षा करण्याची विनंती' },
    },
  },
  {
    id: 'help',
    label: 'HELP',
    title: 'Help / Support',
    category: 'Everyday Communication',
    handedness: 'Two-Handed',
    gestureType: 'Static Posture',
    meaning: 'Requesting or offering assistance',
    description:
      'Non-dominant hand held flat palm-up while the dominant hand forms a closed fist (thumb up) resting atop the open palm.',
    poseKey: 'help',
    referenceNote: 'Standard two-handed static support posture.',
    translations: {
      en: { text: 'Help', meaning: 'Requesting or offering assistance' },
      hi: { text: 'मदद', meaning: 'सहायता मांगना या देना' },
      te: { text: 'సహాయం', meaning: 'సహాయం కోరడం లేదా అందించడం' },
      ta: { text: 'உதவி', meaning: 'உதவி கோருதல் அல்லது வழங்குதல்' },
      kn: { text: 'ಸಹಾಯ', meaning: 'ನೆರವು ಕೇಳುವುದು ಅಥವಾ ನೀಡುವುದು' },
      ml: { text: 'സഹായം', meaning: 'സഹായം തേടുക അല്ലെങ്കിൽ നൽകുക' },
      bn: { text: 'সাহায্য', meaning: 'সাহায্য চাওয়া বা দেওয়া' },
      mr: { text: 'मदत', meaning: 'मदत मागणे किंवा देणे' },
    },
  },
  {
    id: 'peace',
    label: 'VICTORY',
    title: 'Victory / Peace (V)',
    category: 'Everyday Communication',
    handedness: 'One-Handed',
    gestureType: 'Static Posture',
    meaning: 'Peace, victory, or the letter V / Number 2',
    description:
      'Index and middle fingers extended upward in a clear V shape while ring finger, pinky, and thumb remain curled.',
    poseKey: 'v_sign',
    referenceNote: 'Shared static shape with ISL letter V and number 2.',
    translations: {
      en: { text: 'Victory', meaning: 'Peace, victory, or the letter V / Number 2' },
      hi: { text: 'जीत', meaning: 'शांति, जीत, या अक्षर V / अंक 2' },
      te: { text: 'విజయం', meaning: 'శాంతి, విజయం, లేదా అక్షరం V / సంఖ్య 2' },
      ta: { text: 'வெற்றி', meaning: 'அமைதி, வெற்றி, அல்லது எழுத்து V / எண் 2' },
      kn: { text: 'ಗೆಲುವು', meaning: 'ಶಾಂತಿ, ಗೆಲುವು, ಅಥವಾ ಅಕ್ಷರ V / ಸಂಖ್ಯೆ 2' },
      ml: { text: 'വിജയം', meaning: 'സമാധാനം, വിജയം, അല്ലെങ്കിൽ അക്ഷരം V / നമ്പർ 2' },
      bn: { text: 'জয়', meaning: 'শান্তি, জয়, বা অক্ষর V / সংখ্যা ২' },
      mr: { text: 'विजय', meaning: 'शांतता, विजय, किंवा अक्षर V / अंक २' },
    },
  },
  {
    id: 'iloveyou',
    label: 'ILY',
    title: 'I Love You',
    category: 'Greetings',
    handedness: 'One-Handed',
    gestureType: 'Static Posture',
    meaning: 'Expression of affection ("I Love You")',
    description:
      'Thumb, index finger, and little finger extended simultaneously while middle and ring fingers fold into the palm.',
    poseKey: 'ily',
    referenceNote: 'Recognized static posture combining I, L, and Y.',
    translations: {
      en: { text: 'I Love You', meaning: 'Expression of affection ("I Love You")' },
      hi: { text: 'मैं तुमसे प्यार करता हूँ', meaning: 'स्नेह की अभिव्यक्ति' },
      te: { text: 'నేను నిన్ను ప్రేమిస్తున్నాను', meaning: 'ప్రేమ మరియు ఆప్యాయత వ్యక్తీకరణ' },
      ta: { text: 'நான் உன்னை காதலிக்கிறேன்', meaning: 'அன்பின் வெளிப்பாடு' },
      kn: { text: 'ನಾನು ನಿನ್ನನ್ನು ಪ್ರೀತಿಸುತ್ತೇನೆ', meaning: 'ಪ್ರೀತಿ ಮತ್ತು ವಾತ್ಸಲ್ಯದ ಅಭಿವ್ಯಕ್ತಿ' },
      ml: { text: 'ഞാൻ നിന്നെ സ്നേഹിക്കുന്നു', meaning: 'സ്നേഹത്തിന്റെ പ്രകടനം' },
      bn: { text: 'আমি তোমাকে ভালোবাসি', meaning: 'ভালোবাসার প্রকাশ' },
      mr: { text: 'मी तुझ्यावर प्रेम करतो', meaning: 'प्रेमाची अभिव्यक्ती' },
    },
  },
  {
    id: 'thank_you',
    label: 'THANK_YOU',
    title: 'Thank You',
    category: 'Greetings',
    handedness: 'One-Handed',
    gestureType: 'Dynamic Movement',
    meaning: 'Expressing gratitude',
    description:
      'Fingertips of a flat hand touch near the chin and move smoothly forward and slightly downward. Requires temporal sequence tracking.',
    poseKey: 'flat_stop',
    referenceNote: 'Dynamic sign in ISL — planned for Sequence Recognition Module (LSTM/GRU).',
    translations: {
      en: { text: 'Thank You', meaning: 'Expressing gratitude' },
      hi: { text: 'धन्यवाद', meaning: 'आभार व्यक्त करना' },
      te: { text: 'ధన్యవాదాలు', meaning: 'కృతజ్ఞతలు తెలపడం' },
      ta: { text: 'நன்றி', meaning: 'நன்றி தெரிவித்தல்' },
      kn: { text: 'ಧನ್ಯವಾದಗಳು', meaning: 'ಕೃತಜ್ಞತೆ ಸಲ್ಲಿಸುವುದು' },
      ml: { text: 'നന്ദി', meaning: 'കൃതജ്ഞത പ്രകടിപ്പിക്കൽ' },
      bn: { text: 'ধন্যবাদ', meaning: 'কৃতজ্ঞতা প্রকাশ' },
      mr: { text: 'धन्यवाद', meaning: 'आभार मानणे' },
    },
  },
  {
    id: 'isl_a',
    label: 'A',
    title: 'Letter A (ISL)',
    category: 'Alphabet',
    handedness: 'Two-Handed',
    gestureType: 'Static Posture',
    meaning: 'ISL Fingerspelling Letter A',
    description:
      'In standard two-handed ISL fingerspelling, both hands face inward with thumbs extended upward and thumb tips meeting at the center.',
    poseKey: 'two_hand_a',
    referenceNote: 'Standard two-handed Indian Sign Language alphabet (ISLRTC).',
    translations: {
      en: { text: 'A', meaning: 'ISL Fingerspelling Letter A' },
      hi: { text: 'ए', meaning: 'ISL अक्षर A' },
      te: { text: 'ఏ', meaning: 'ISL అక్షరం A' },
      ta: { text: 'ஏ', meaning: 'ISL எழுத்து A' },
      kn: { text: 'ಎ', meaning: 'ISL ಅಕ್ಷರ A' },
      ml: { text: 'എ', meaning: 'ISL അക്ഷരം A' },
      bn: { text: 'এ', meaning: 'ISL অক্ষর A' },
      mr: { text: 'ए', meaning: 'ISL अक्षर A' },
    },
  },
  {
    id: 'isl_c',
    label: 'C',
    title: 'Letter C (ISL)',
    category: 'Alphabet',
    handedness: 'One-Handed',
    gestureType: 'Static Posture',
    meaning: 'ISL Fingerspelling Letter C',
    description:
      'One hand curves fingers and thumb together into a clear semicircular "C" arc viewed from the side.',
    poseKey: 'letter_c',
    referenceNote: 'Standard one-handed ISL C configuration.',
    translations: {
      en: { text: 'C', meaning: 'ISL Fingerspelling Letter C' },
      hi: { text: 'सी', meaning: 'ISL अक्षर C' },
      te: { text: 'సీ', meaning: 'ISL అక్షరం C' },
      ta: { text: 'சி', meaning: 'ISL எழுத்து C' },
      kn: { text: 'ಸಿ', meaning: 'ISL ಅಕ್ಷರ C' },
      ml: { text: 'സി', meaning: 'ISL അക്ഷരം C' },
      bn: { text: 'সি', meaning: 'ISL অক্ষর C' },
      mr: { text: 'सी', meaning: 'ISL अक्षर C' },
    },
  },
  {
    id: 'isl_l',
    label: 'L',
    title: 'Letter L (ISL)',
    category: 'Alphabet',
    handedness: 'One-Handed',
    gestureType: 'Static Posture',
    meaning: 'ISL Fingerspelling Letter L',
    description:
      'Index finger points straight up and thumb extends horizontally at a 90-degree angle; remaining three fingers are curled.',
    poseKey: 'letter_l',
    referenceNote: 'Standard one-handed ISL L configuration.',
    translations: {
      en: { text: 'L', meaning: 'ISL Fingerspelling Letter L' },
      hi: { text: 'एल', meaning: 'ISL अक्षर L' },
      te: { text: 'ఎల్', meaning: 'ISL అక్షరం L' },
      ta: { text: 'எல்', meaning: 'ISL எழுத்து L' },
      kn: { text: 'ಎಲ್', meaning: 'ISL ಅಕ್ಷರ L' },
      ml: { text: 'എൽ', meaning: 'ISL അക്ഷരം L' },
      bn: { text: 'এল', meaning: 'ISL অক্ষর L' },
      mr: { text: 'एल', meaning: 'ISL अक्षर L' },
    },
  },
  {
    id: 'isl_o',
    label: 'O',
    title: 'Letter O (ISL)',
    category: 'Alphabet',
    handedness: 'One-Handed',
    gestureType: 'Static Posture',
    meaning: 'ISL Fingerspelling Letter O',
    description:
      'All four fingertips curve smoothly to meet the thumb tip, forming a closed circular "O" shape.',
    poseKey: 'letter_o',
    referenceNote: 'Standard one-handed ISL O / Zero configuration.',
    translations: {
      en: { text: 'O', meaning: 'ISL Fingerspelling Letter O' },
      hi: { text: 'ओ', meaning: 'ISL अक्षर O' },
      te: { text: 'ఓ', meaning: 'ISL అక్షరం O' },
      ta: { text: 'ஓ', meaning: 'ISL எழுத்து O' },
      kn: { text: 'ಒ', meaning: 'ISL ಅಕ್ಷರ O' },
      ml: { text: 'ഒ', meaning: 'ISL അക്ഷരം O' },
      bn: { text: 'ও', meaning: 'ISL অক্ষর O' },
      mr: { text: 'ओ', meaning: 'ISL अक्षर O' },
    },
  },
  {
    id: 'num_0',
    label: '0',
    title: 'Number 0',
    category: 'Numbers',
    handedness: 'One-Handed',
    gestureType: 'Static Posture',
    meaning: 'Digit Zero (0)',
    description:
      'Fingertips and thumb touch cleanly in a closed loop representing the numeral 0.',
    poseKey: 'letter_o',
    referenceNote: 'Standard ISL static digit 0.',
    translations: {
      en: { text: 'Zero', meaning: 'Digit Zero (0)' },
      hi: { text: 'शून्य', meaning: 'अंक शून्य (0)' },
      te: { text: 'సున్నా', meaning: 'అంకె సున్నా (0)' },
      ta: { text: 'பூஜ்ஜியம்', meaning: 'எண் பூஜ்ஜியம் (0)' },
      kn: { text: 'ಸೊನ್ನೆ', meaning: 'ಅಂಕಿ ಸೊನ್ನೆ (0)' },
      ml: { text: 'പൂജ്യം', meaning: 'അക്കം പൂജ്യം (0)' },
      bn: { text: 'শূন্য', meaning: 'অঙ্ক শূন্য (0)' },
      mr: { text: 'शून्य', meaning: 'अंक शून्य (0)' },
    },
  },
  {
    id: 'num_1',
    label: '1',
    title: 'Number 1',
    category: 'Numbers',
    handedness: 'One-Handed',
    gestureType: 'Static Posture',
    meaning: 'Digit One (1)',
    description:
      'Index finger points straight upward while the thumb holds the middle, ring, and pinky fingers closed.',
    poseKey: 'num_1',
    referenceNote: 'Standard ISL static digit 1.',
    translations: {
      en: { text: 'One', meaning: 'Digit One (1)' },
      hi: { text: 'एक', meaning: 'अंक एक (1)' },
      te: { text: 'ఒకటి', meaning: 'అంకె ఒకటి (1)' },
      ta: { text: 'ஒன்று', meaning: 'எண் ஒன்று (1)' },
      kn: { text: 'ಒಂದು', meaning: 'ಅಂಕಿ ಒಂದು (1)' },
      ml: { text: 'ഒന്ന്', meaning: 'അക്കം ഒന്ന് (1)' },
      bn: { text: 'এক', meaning: 'অঙ্ক এক (1)' },
      mr: { text: 'एक', meaning: 'अंक एक (1)' },
    },
  },
  {
    id: 'num_2',
    label: '2',
    title: 'Number 2',
    category: 'Numbers',
    handedness: 'One-Handed',
    gestureType: 'Static Posture',
    meaning: 'Digit Two (2)',
    description:
      'Index and middle fingers extend upward in a V posture while ring, pinky, and thumb remain folded.',
    poseKey: 'v_sign',
    referenceNote: 'Standard ISL static digit 2.',
    translations: {
      en: { text: 'Two', meaning: 'Digit Two (2)' },
      hi: { text: 'दो', meaning: 'अंक दो (2)' },
      te: { text: 'రెండు', meaning: 'అంకె రెండు (2)' },
      ta: { text: 'இரண்டு', meaning: 'எண் இரண்டு (2)' },
      kn: { text: 'ಎರಡು', meaning: 'ಅಂಕಿ ಎರಡು (2)' },
      ml: { text: 'രണ്ട്', meaning: 'അക്കം രണ്ട് (2)' },
      bn: { text: 'দুই', meaning: 'অঙ্ক দুই (2)' },
      mr: { text: 'दोन', meaning: 'अंक दोन (2)' },
    },
  },
  {
    id: 'num_5',
    label: '5',
    title: 'Number 5',
    category: 'Numbers',
    handedness: 'One-Handed',
    gestureType: 'Static Posture',
    meaning: 'Digit Five (5)',
    description:
      'All five fingers including the thumb are extended and spread evenly upward with palm facing forward.',
    poseKey: 'open_palm',
    referenceNote: 'Standard ISL static digit 5.',
    translations: {
      en: { text: 'Five', meaning: 'Digit Five (5)' },
      hi: { text: 'पाँच', meaning: 'अंक पाँच (5)' },
      te: { text: 'అయిదు', meaning: 'అంకె అయిదు (5)' },
      ta: { text: 'ஐந்து', meaning: 'எண் ஐந்து (5)' },
      kn: { text: 'ಐದು', meaning: 'ಅಂಕಿ ಐದು (5)' },
      ml: { text: 'അഞ്ച്', meaning: 'അക്കം അഞ്ച് (5)' },
      bn: { text: 'পাঁচ', meaning: 'অঙ্ক পাঁচ (5)' },
      mr: { text: 'पाच', meaning: 'अंक पाच (5)' },
    },
  },
];

/**
 * Resolve localized text and meaning for an ISL gesture label across supported Indian languages.
 */
export function getSignTranslation(label, langCode = 'en-IN') {
  if (!label) return { text: '', meaning: '', sign: null };
  const langObj =
    SUPPORTED_LANGUAGES.find((l) => l.code === langCode || l.shortCode === langCode) ||
    SUPPORTED_LANGUAGES[0];
  const short = langObj.shortCode;
  const normalized = String(label).trim().toUpperCase();
  const sign = ISL_SIGNS.find((s) => s.label.toUpperCase() === normalized) || null;

  if (!sign) {
    return { text: label, meaning: '', sign: null };
  }

  const localized = sign.translations?.[short] || sign.translations?.en;
  return {
    text: localized?.text || label,
    meaning: localized?.meaning || sign.meaning,
    sign,
  };
}

/**
 * Convert an array of recognized ISL gesture labels into a localized message string.
 */
export function formatSignsMessage(labels = [], langCode = 'en-IN') {
  return labels
    .map((lbl) => getSignTranslation(lbl, langCode).text)
    .filter(Boolean)
    .join(' ');
}

/**
 * Translate known ISL sign words/phrases in existing text into the target language.
 */
export function translateSignText(text, targetLangCode = 'en-IN') {
  if (!text || !text.trim()) return '';
  const pairs = [];
  for (const sign of ISL_SIGNS) {
    pairs.push({ phrase: sign.label, label: sign.label });
    if (sign.translations) {
      for (const entry of Object.values(sign.translations)) {
        if (entry?.text) {
          pairs.push({ phrase: entry.text, label: sign.label });
        }
      }
    }
  }
  pairs.sort((a, b) => b.phrase.length - a.phrase.length);

  let remaining = text.trim();
  const outputTokens = [];
  while (remaining.length > 0) {
    if (/^\s+/.test(remaining)) {
      remaining = remaining.replace(/^\s+/, '');
      continue;
    }
    const lowerRem = remaining.toLowerCase();
    let matched = null;
    for (const item of pairs) {
      const pLower = item.phrase.toLowerCase();
      if (lowerRem.startsWith(pLower)) {
        const nextChar = remaining.slice(item.phrase.length, item.phrase.length + 1);
        if (!nextChar || /[\s,.!?]/.test(nextChar)) {
          matched = item;
          break;
        }
      }
    }
    if (matched) {
      outputTokens.push(getSignTranslation(matched.label, targetLangCode).text);
      remaining = remaining.slice(matched.phrase.length);
    } else {
      const nextSpace = remaining.search(/\s/);
      if (nextSpace === -1) {
        outputTokens.push(remaining);
        remaining = '';
      } else {
        outputTokens.push(remaining.slice(0, nextSpace));
        remaining = remaining.slice(nextSpace);
      }
    }
  }
  return outputTokens.join(' ');
}
