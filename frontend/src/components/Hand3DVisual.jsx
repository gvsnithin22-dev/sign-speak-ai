import { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Float, Line, Html } from '@react-three/drei';
import * as THREE from 'three';

/**
 * Anatomically inspired 21-point MediaPipe hand skeleton in 3D space
 * (Open palm greeting posture with gentle articulation).
 */
const HAND_JOINTS = [
  [0, -1.55, 0],       // 0: Wrist
  [-0.55, -1.15, 0.15], // 1: Thumb CMC
  [-0.95, -0.7, 0.28],  // 2: Thumb MCP
  [-1.25, -0.25, 0.38], // 3: Thumb IP
  [-1.48, 0.15, 0.45],  // 4: Thumb TIP
  [-0.45, -0.2, 0.05],  // 5: Index MCP
  [-0.55, 0.55, 0.06],  // 6: Index PIP
  [-0.6, 1.08, 0.08],   // 7: Index DIP
  [-0.62, 1.52, 0.1],   // 8: Index TIP
  [-0.12, -0.1, 0.0],   // 9: Middle MCP
  [-0.14, 0.7, 0.02],   // 10: Middle PIP
  [-0.15, 1.28, 0.04],  // 11: Middle DIP
  [-0.15, 1.76, 0.05],  // 12: Middle TIP
  [0.24, -0.18, -0.02], // 13: Ring MCP
  [0.3, 0.58, 0.0],     // 14: Ring PIP
  [0.34, 1.12, 0.02],   // 15: Ring DIP
  [0.37, 1.55, 0.04],   // 16: Ring TIP
  [0.58, -0.35, -0.05], // 17: Pinky MCP
  [0.72, 0.25, -0.02],  // 18: Pinky PIP
  [0.82, 0.68, 0.0],    // 19: Pinky DIP
  [0.9, 1.05, 0.02],    // 20: Pinky TIP
];

const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [0, 9], [9, 10], [10, 11], [11, 12],
  [0, 13], [13, 14], [14, 15], [15, 16],
  [0, 17], [17, 18], [18, 19], [19, 20],
  [5, 9], [9, 13], [13, 17],
];

const FINGERTIPS = new Set([4, 8, 12, 16, 20]);

function HandMesh() {
  const groupRef = useRef();
  const scannerRef = useRef();

  const ambientParticles = useMemo(() => {
    const pts = [];
    for (let i = 0; i < 42; i++) {
      const angle = (i / 42) * Math.PI * 2;
      const radius = 1.65 + (i % 4) * 0.28;
      pts.push([
        Math.cos(angle) * radius,
        ((i % 7) - 3) * 0.52,
        Math.sin(angle) * radius * 0.6,
      ]);
    }
    return pts;
  }, []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (groupRef.current) {
      groupRef.current.rotation.y = Math.sin(t * 0.45) * 0.35;
      groupRef.current.rotation.x = Math.cos(t * 0.35) * 0.08;
    }
    if (scannerRef.current) {
      scannerRef.current.position.y = Math.sin(t * 1.4) * 1.65;
    }
  });

  return (
    <group ref={groupRef}>
      <Float speed={1.8} rotationIntensity={0.12} floatIntensity={0.35}>
        {/* Palm translucent core */}
        <mesh position={[0.03, -0.78, -0.02]}>
          <boxGeometry args={[1.08, 1.25, 0.22]} />
          <meshStandardMaterial
            color="#0ea5e9"
            transparent
            opacity={0.12}
            roughness={0.2}
            metalness={0.6}
          />
        </mesh>

        {/* Neural Bone Connections */}
        {HAND_CONNECTIONS.map(([a, b], idx) => (
          <Line
            key={`bone-${idx}`}
            points={[HAND_JOINTS[a], HAND_JOINTS[b]]}
            color={a === 0 || b === 0 ? '#8b5cf6' : '#22d3ee'}
            lineWidth={2.4}
            transparent
            opacity={0.9}
          />
        ))}

        {/* 21 MediaPipe Landmark Nodes */}
        {HAND_JOINTS.map((pos, idx) => {
          const isTip = FINGERTIPS.has(idx);
          const isWrist = idx === 0;
          return (
            <group key={`joint-${idx}`} position={pos}>
              <mesh>
                <sphereGeometry args={[isTip ? 0.095 : isWrist ? 0.11 : 0.072, 20, 20]} />
                <meshStandardMaterial
                  color={isTip ? '#38bdf8' : isWrist ? '#a78bfa' : '#22d3ee'}
                  emissive={isTip ? '#22d3ee' : isWrist ? '#7c3aed' : '#0284c7'}
                  emissiveIntensity={isTip ? 1.5 : 0.9}
                  roughness={0.2}
                  metalness={0.4}
                />
              </mesh>
              {(isTip || isWrist) && (
                <mesh>
                  <ringGeometry args={[0.12, 0.15, 24]} />
                  <meshBasicMaterial
                    color={isWrist ? '#a78bfa' : '#38bdf8'}
                    transparent
                    opacity={0.45}
                    side={THREE.DoubleSide}
                  />
                </mesh>
              )}
            </group>
          );
        })}

        {/* Floating Landmark Label Callout */}
        <Html position={[-1.45, 0.5, 0.45]} center distanceFactor={8}>
          <div className="px-2.5 py-1 rounded-md bg-slate-950/85 border border-cyan-400/40 text-[10px] font-mono text-cyan-300 whitespace-nowrap shadow-lg pointer-events-none">
            21 Landmarks · 3D Vector
          </div>
        </Html>
      </Float>

      {/* AI Scanning Laser Ring */}
      <group ref={scannerRef}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.45, 1.52, 64]} />
          <meshBasicMaterial
            color="#22d3ee"
            transparent
            opacity={0.55}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <circleGeometry args={[1.45, 48]} />
          <meshBasicMaterial
            color="#22d3ee"
            transparent
            opacity={0.05}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>

      {/* Floating Landmark Particles */}
      {ambientParticles.map((pos, idx) => (
        <mesh key={`pt-${idx}`} position={pos}>
          <sphereGeometry args={[0.025, 8, 8]} />
          <meshBasicMaterial
            color={idx % 2 === 0 ? '#38bdf8' : '#a78bfa'}
            transparent
            opacity={0.65}
          />
        </mesh>
      ))}
    </group>
  );
}

export default function Hand3DVisual() {
  return (
    <div className="relative w-full h-[380px] sm:h-[440px] lg:h-[480px] rounded-3xl glass-card border border-cyan-500/30 overflow-hidden">
      {/* Subtle AI grid overlay */}
      <div
        className="absolute inset-0 pointer-events-none opacity-20"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(34,211,238,0.18) 1px, transparent 1px), linear-gradient(to bottom, rgba(34,211,238,0.18) 1px, transparent 1px)',
          backgroundSize: '36px 36px',
        }}
      />

      {/* HUD badges */}
      <div className="absolute top-4 left-4 z-10 flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-950/75 border border-cyan-500/30 text-xs font-mono text-cyan-300">
        <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
        MEDIAPIPE LANDMARK MESH
      </div>
      <div className="absolute bottom-4 right-4 z-10 px-3 py-1.5 rounded-lg bg-slate-950/75 border border-violet-500/30 text-[11px] font-mono text-violet-300">
        Drag to rotate 3D hand model
      </div>

      <Canvas camera={{ position: [0, 0.2, 4.6], fov: 45 }} dpr={[1, 2]}>
        <ambientLight intensity={0.7} />
        <pointLight position={[4, 5, 5]} intensity={1.8} color="#38bdf8" />
        <pointLight position={[-4, -3, 3]} intensity={1.2} color="#8b5cf6" />
        <HandMesh />
        <OrbitControls
          enableZoom={false}
          enablePan={false}
          autoRotate={false}
          maxPolarAngle={Math.PI * 0.75}
          minPolarAngle={Math.PI * 0.25}
        />
      </Canvas>
    </div>
  );
}
