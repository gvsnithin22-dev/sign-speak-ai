/**
 * Clean geometric landmark-style vector illustrations for verified static ISL postures.
 * Uses MediaPipe-inspired joint nodes and finger vectors rather than decorative clipart.
 */

const POSE_CONFIGS = {
  open_palm: {
    hands: [
      {
        cx: 100,
        wrist: [100, 145],
        fingers: [
          [[82, 118], [62, 102], [48, 86]], // thumb
          [[85, 95], [82, 68], [80, 42]],   // index
          [[98, 92], [98, 62], [98, 34]],   // middle
          [[111, 95], [114, 68], [116, 44]], // ring
          [[123, 102], [130, 80], [135, 58]], // pinky
        ],
      },
    ],
  },
  flat_stop: {
    hands: [
      {
        cx: 100,
        wrist: [100, 148],
        fingers: [
          [[82, 120], [72, 102], [68, 88]],
          [[87, 94], [87, 66], [87, 40]],
          [[97, 92], [97, 62], [97, 34]],
          [[107, 94], [107, 66], [107, 40]],
          [[117, 98], [117, 74], [117, 52]],
        ],
      },
    ],
  },
  thumbs_up: {
    hands: [
      {
        cx: 100,
        wrist: [95, 145],
        fingers: [
          [[85, 110], [82, 76], [82, 46]],   // thumb up
          [[102, 108], [118, 108], [108, 116]],
          [[102, 118], [120, 118], [108, 126]],
          [[102, 128], [118, 128], [108, 134]],
          [[102, 136], [114, 136], [106, 140]],
        ],
      },
    ],
  },
  v_sign: {
    hands: [
      {
        cx: 100,
        wrist: [100, 146],
        fingers: [
          [[84, 122], [92, 112], [104, 114]],
          [[90, 96], [80, 68], [72, 42]],  // index V
          [[104, 96], [112, 66], [120, 40]], // middle V
          [[112, 106], [114, 120], [106, 126]],
          [[120, 112], [122, 126], [114, 130]],
        ],
      },
    ],
  },
  num_1: {
    hands: [
      {
        cx: 100,
        wrist: [100, 146],
        fingers: [
          [[84, 122], [94, 112], [105, 114]],
          [[96, 94], [96, 66], [96, 38]], // index up
          [[106, 104], [110, 120], [102, 126]],
          [[114, 108], [116, 124], [108, 128]],
          [[122, 114], [122, 128], [115, 132]],
        ],
      },
    ],
  },
  letter_l: {
    hands: [
      {
        cx: 100,
        wrist: [95, 146],
        fingers: [
          [[82, 122], [60, 118], [42, 116]], // thumb horizontal
          [[90, 95], [90, 66], [90, 38]],    // index vertical
          [[102, 106], [106, 122], [98, 128]],
          [[112, 110], [114, 126], [106, 130]],
          [[120, 116], [120, 130], [112, 134]],
        ],
      },
    ],
  },
  letter_c: {
    hands: [
      {
        cx: 100,
        wrist: [95, 145],
        fingers: [
          [[88, 122], [106, 116], [122, 106]],
          [[86, 92], [102, 68], [122, 74]],
          [[92, 92], [108, 66], [126, 72]],
          [[98, 96], [112, 72], [126, 78]],
          [[104, 102], [114, 82], [124, 86]],
        ],
      },
    ],
  },
  letter_o: {
    hands: [
      {
        cx: 100,
        wrist: [100, 146],
        fingers: [
          [[86, 122], [102, 102], [112, 84]],
          [[90, 94], [106, 72], [114, 82]],
          [[98, 94], [112, 74], [116, 84]],
          [[106, 98], [116, 80], [116, 88]],
          [[114, 104], [120, 88], [116, 92]],
        ],
      },
    ],
  },
  ily: {
    hands: [
      {
        cx: 100,
        wrist: [100, 146],
        fingers: [
          [[82, 122], [62, 108], [46, 94]],   // thumb out
          [[88, 96], [86, 66], [84, 38]],    // index up
          [[100, 106], [102, 122], [96, 128]],
          [[110, 108], [112, 124], [106, 128]],
          [[120, 100], [130, 74], [138, 48]], // pinky up
        ],
      },
    ],
  },
  namaste: {
    hands: [
      {
        cx: 86,
        wrist: [86, 146],
        fingers: [
          [[88, 120], [92, 96], [94, 72]],
          [[82, 100], [88, 72], [94, 46]],
          [[78, 104], [84, 76], [90, 52]],
        ],
      },
      {
        cx: 114,
        wrist: [114, 146],
        fingers: [
          [[112, 120], [108, 96], [106, 72]],
          [[118, 100], [112, 72], [106, 46]],
          [[122, 104], [116, 76], [110, 52]],
        ],
      },
    ],
  },
  help: {
    hands: [
      {
        cx: 100,
        wrist: [70, 134],
        fingers: [
          [[92, 132], [116, 130], [138, 128]], // flat supporting palm
          [[92, 138], [118, 138], [140, 136]],
        ],
      },
      {
        cx: 104,
        wrist: [104, 122],
        fingers: [
          [[94, 96], [92, 74], [92, 58]], // thumb up on fist
          [[104, 96], [118, 98], [112, 110]],
          [[104, 106], [118, 108], [112, 118]],
        ],
      },
    ],
  },
  two_hand_a: {
    hands: [
      {
        cx: 74,
        wrist: [64, 144],
        fingers: [
          [[78, 110], [88, 86], [96, 66]], // left thumb meeting center
          [[68, 110], [58, 120], [66, 128]],
          [[68, 120], [58, 128], [66, 134]],
        ],
      },
      {
        cx: 126,
        wrist: [136, 144],
        fingers: [
          [[122, 110], [112, 86], [104, 66]], // right thumb meeting center
          [[132, 110], [142, 120], [134, 128]],
          [[132, 120], [142, 128], [134, 134]],
        ],
      },
    ],
  },
};

export default function SignIllustration({ poseKey = 'open_palm', label = 'Sign' }) {
  const config = POSE_CONFIGS[poseKey] || POSE_CONFIGS.open_palm;

  return (
    <div className="relative w-full h-40 rounded-xl bg-slate-950/80 border border-slate-800/80 overflow-hidden flex items-center justify-center">
      {/* Subtle coordinate grid */}
      <div
        className="absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'radial-gradient(circle, rgba(34,211,238,0.35) 1px, transparent 1px)',
          backgroundSize: '16px 16px',
        }}
      />

      <svg
        viewBox="0 0 200 170"
        className="w-40 h-36 relative z-10"
        role="img"
        aria-label={`Landmark diagram for ${label}`}
      >
        <defs>
          <linearGradient id="boneGrad" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#8b5cf6" />
            <stop offset="100%" stopColor="#22d3ee" />
          </linearGradient>
        </defs>

        {config.hands.map((hand, hIdx) => (
          <g key={hIdx}>
            {hand.fingers.map((chain, fIdx) => {
              const points = [hand.wrist, ...chain];
              return (
                <g key={fIdx}>
                  <polyline
                    fill="none"
                    stroke="url(#boneGrad)"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={points.map((p) => p.join(',')).join(' ')}
                  />
                  {chain.map(([x, y], pIdx) => (
                    <circle
                      key={pIdx}
                      cx={x}
                      cy={y}
                      r={pIdx === chain.length - 1 ? 4.2 : 3}
                      fill={pIdx === chain.length - 1 ? '#38bdf8' : '#22d3ee'}
                      stroke="#040814"
                      strokeWidth="1"
                    />
                  ))}
                </g>
              );
            })}
            <circle
              cx={hand.wrist[0]}
              cy={hand.wrist[1]}
              r="5"
              fill="#a78bfa"
              stroke="#040814"
              strokeWidth="1.5"
            />
          </g>
        ))}
      </svg>

      <span className="absolute bottom-2 right-2.5 text-[10px] font-mono uppercase tracking-wider text-cyan-300/75 bg-slate-900/80 px-2 py-0.5 rounded border border-cyan-500/20">
        {label}
      </span>
    </div>
  );
}
