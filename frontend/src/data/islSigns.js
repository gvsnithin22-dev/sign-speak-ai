/**
 * Verified Indian Sign Language (ISL) reference data.
 *
 * Important linguistic note:
 * Indian Sign Language is a complete natural language with manual signs
 * (one-handed and two-handed), facial expressions (non-manual markers),
 * and spatial grammar. Static single-frame ML models can only recognize
 * static hand postures; dynamic movement-based signs require temporal
 * sequence modeling (documented in Future Scope).
 */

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
  },
];
