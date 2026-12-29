"use client";

import React, { Component, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Edges, Outlines, PresentationControls, useGLTF } from "@react-three/drei";
import * as THREE from "three";

interface ChampagneCrate3DProps {
  isEligible?: boolean;
  popTrigger: number;
  onBottleClick?: () => void;
}

class SceneErrorBoundary extends Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: React.ReactNode; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function useToonGradient() {
  return useMemo(() => {
    const colors = new Uint8Array([
      115, 115, 115, 255,
      195, 195, 195, 255,
      255, 255, 255, 255,
    ]);
    const tex = new THREE.DataTexture(colors, 3, 1, THREE.RGBAFormat);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return tex;
  }, []);
}

function useLabelTexture(): THREE.CanvasTexture {
  return useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#FFF9EB";
      ctx.fillRect(0, 0, 512, 256);
      ctx.strokeStyle = "#111712";
      ctx.lineWidth = 14;
      ctx.strokeRect(10, 10, 492, 236);
      ctx.strokeStyle = "#F4C844";
      ctx.lineWidth = 8;
      ctx.strokeRect(24, 24, 464, 208);

      ctx.fillStyle = "#07A843";
      ctx.font = "900 76px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("$PEPE27", 256, 108);

      ctx.fillStyle = "#111712";
      ctx.font = "800 44px sans-serif";
      ctx.fillText("2027 CUVÉE", 256, 178);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }, []);
}

function useTagTexture(): THREE.CanvasTexture {
  return useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#F4C844";
      ctx.fillRect(0, 0, 256, 128);
      ctx.strokeStyle = "#111712";
      ctx.lineWidth = 14;
      ctx.strokeRect(7, 7, 242, 114);
      ctx.fillStyle = "#111712";
      ctx.font = "900 54px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("$10 ETH", 128, 66);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }, []);
}

const FOAM_COUNT = 78;

function FoamBurstParticles({
  popTimeRef,
  isEligible,
}: {
  popTimeRef: React.MutableRefObject<number | null>;
  isEligible: boolean;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const seeds = useMemo(() => {
    return Array.from({ length: FOAM_COUNT }, (_, i) => {
      const angle = (i / FOAM_COUNT) * Math.PI * 2 + Math.random() * 0.6;
      const spread = 0.65 + Math.random() * 1.95;
      const speedY = 2.8 + Math.random() * 2.8;
      const size = 0.045 + Math.random() * 0.08;
      const isGold = i % 3 !== 0;
      return {
        vx: Math.cos(angle) * spread,
        vy: speedY,
        vz: Math.sin(angle) * spread * 0.85,
        size,
        delay: Math.random() * 0.22,
        idleOffset: Math.random() * Math.PI * 2,
        isGold,
      };
    });
  }, []);

  useEffect(() => {
    if (!meshRef.current) return;
    const goldColor = new THREE.Color("#F4C844");
    const creamColor = new THREE.Color("#FFF9EB");
    for (let i = 0; i < FOAM_COUNT; i++) {
      meshRef.current.setColorAt(i, seeds[i].isGold ? goldColor : creamColor);
    }
    if (meshRef.current.instanceColor) {
      meshRef.current.instanceColor.needsUpdate = true;
    }
  }, [seeds]);

  useFrame((state) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const now = state.clock.elapsedTime;
    const popStart = popTimeRef.current;
    const elapsed = popStart !== null ? now - popStart : -1;

    for (let i = 0; i < FOAM_COUNT; i++) {
      const s = seeds[i];
      if (elapsed >= 0 && elapsed < 2.9) {
        const t = Math.max(0, elapsed - s.delay);
        if (t <= 0) {
          dummy.scale.setScalar(0);
        } else {
          const x = 0.34 + s.vx * t * 0.65;
          const y = 1.15 + s.vy * t - 3.6 * t * t;
          const z = s.vz * t * 0.55;
          const fade = Math.max(0, 1 - t / 2.2);
          dummy.position.set(x, y, z);
          dummy.scale.setScalar(s.size * (0.7 + Math.sin(t * 9) * 0.25) * fade * 1.45);
        }
      } else if (isEligible && i < 18) {
        // Rising tiny golden fizz bubbles around the neck when ready to pop
        const cycle = (now * 0.9 + s.idleOffset) % 1.4;
        const r = 0.14 + Math.sin(now * 3 + i) * 0.08;
        dummy.position.set(
          0.34 + Math.cos(i * 1.7 + now) * r,
          1.12 + cycle * 0.72,
          Math.sin(i * 1.7 + now) * r
        );
        const fade = 1 - cycle / 1.4;
        dummy.scale.setScalar(s.size * 0.45 * fade);
      } else {
        dummy.scale.setScalar(0);
      }
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, FOAM_COUNT]}>
      <sphereGeometry args={[1, 10, 10]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}

function ProceduralChampagneCrate({
  isEligible,
  popTrigger,
  onBottleClick,
}: ChampagneCrate3DProps) {
  const groupRef = useRef<THREE.Group>(null);
  const bottleGroupRef = useRef<THREE.Group>(null);
  const corkRef = useRef<THREE.Group>(null);
  const popTimeRef = useRef<number | null>(null);
  const lastTriggerRef = useRef<number>(popTrigger);
  const clockRef = useRef<number>(0);

  const toonGrad = useToonGradient();
  const labelTex = useLabelTexture();
  const tagTex = useTagTexture();

  useEffect(() => {
    return () => {
      toonGrad.dispose();
      labelTex.dispose();
      tagTex.dispose();
    };
  }, [toonGrad, labelTex, tagTex]);

  const bottleGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.32, 0.0),
      new THREE.Vector2(0.34, 0.05),
      new THREE.Vector2(0.34, 0.85),
      new THREE.Vector2(0.31, 1.05),
      new THREE.Vector2(0.22, 1.25),
      new THREE.Vector2(0.14, 1.48),
      new THREE.Vector2(0.115, 1.78),
      new THREE.Vector2(0.135, 1.82),
      new THREE.Vector2(0.125, 1.92),
      new THREE.Vector2(0.0, 1.92),
    ];
    return new THREE.LatheGeometry(pts, 24);
  }, []);

  useEffect(() => {
    return () => bottleGeo.dispose();
  }, [bottleGeo]);

  useFrame((state, delta) => {
    clockRef.current = state.clock.elapsedTime;
    const now = state.clock.elapsedTime;

    if (popTrigger !== lastTriggerRef.current) {
      lastTriggerRef.current = popTrigger;
      popTimeRef.current = now;
    }

    const popStart = popTimeRef.current;
    const elapsed = popStart !== null ? now - popStart : -1;

    // Subtle whole-crate breathing bob
    if (groupRef.current) {
      groupRef.current.position.y = -0.58 + Math.sin(now * 1.9) * 0.045;
    }

    // Bottle recoil or pressurized eligible rattle
    if (bottleGroupRef.current) {
      if (elapsed >= 0 && elapsed < 0.7) {
        const kick = Math.sin(Math.min(1, elapsed / 0.25) * Math.PI);
        bottleGroupRef.current.position.y = 0.08 - kick * 0.14;
        bottleGroupRef.current.rotation.z = -0.34 - kick * 0.09;
      } else if (isEligible) {
        const buzz = Math.sin(now * 42) * 0.022;
        bottleGroupRef.current.position.y = 0.08 + Math.abs(Math.sin(now * 18)) * 0.02;
        bottleGroupRef.current.rotation.z = -0.34 + buzz;
      } else {
        bottleGroupRef.current.position.y = THREE.MathUtils.lerp(
          bottleGroupRef.current.position.y,
          0.08,
          Math.min(1, delta * 8)
        );
        bottleGroupRef.current.rotation.z = THREE.MathUtils.lerp(
          bottleGroupRef.current.rotation.z,
          -0.34,
          Math.min(1, delta * 8)
        );
      }
    }

    // Parabolic 3D cork + "$10 ETH" tag launch
    if (corkRef.current) {
      if (elapsed >= 0 && elapsed < 2.6) {
        const t = elapsed;
        corkRef.current.position.set(
          0.35 + t * 1.35,
          1.15 + t * 2.85 - 2.35 * t * t,
          t * 0.35
        );
        corkRef.current.rotation.set(t * 7.5, t * 4.5, t * 9.0);
        const scale = elapsed > 2.0 ? Math.max(0, 1 - (elapsed - 2.0) / 0.6) : 1;
        corkRef.current.scale.setScalar(scale);
      } else {
        // Seated nicely on bottle lip
        corkRef.current.position.set(0.32, 1.09, 0.0);
        corkRef.current.rotation.set(0, 0, -0.34);
        corkRef.current.scale.setScalar(1);
      }
    }
  });

  const woodLight = "#C48D52";
  const woodDark = "#91602F";

  return (
    <group ref={groupRef} position={[0, -0.58, 0]} scale={0.95}>
      {/* === SLATTED WOODEN CELLAR CRATE === */}
      {/* Bottom floor */}
      <mesh position={[0, -0.46, 0]}>
        <boxGeometry args={[2.0, 0.14, 1.45]} />
        <meshToonMaterial color={woodDark} gradientMap={toonGrad} />
        <Edges threshold={15} color="#111712" lineWidth={2.2} />
      </mesh>

      {/* Corner vertical posts */}
      {[
        [-0.93, 0, -0.65],
        [0.93, 0, -0.65],
        [-0.93, 0, 0.65],
        [0.93, 0, 0.65],
      ].map(([x, y, z], idx) => (
        <mesh key={idx} position={[x, y, z]}>
          <boxGeometry args={[0.16, 0.92, 0.16]} />
          <meshToonMaterial color={woodDark} gradientMap={toonGrad} />
          <Edges threshold={15} color="#111712" lineWidth={2.2} />
        </mesh>
      ))}

      {/* Front slats */}
      {[-0.26, 0.05, 0.34].map((y, idx) => (
        <mesh key={`f-${idx}`} position={[0, y, 0.68]}>
          <boxGeometry args={[1.98, 0.22, 0.09]} />
          <meshToonMaterial color={idx === 1 ? woodLight : "#B78149"} gradientMap={toonGrad} />
          <Edges threshold={15} color="#111712" lineWidth={2.2} />
        </mesh>
      ))}

      {/* Back slats */}
      {[-0.26, 0.05, 0.34].map((y, idx) => (
        <mesh key={`b-${idx}`} position={[0, y, -0.68]}>
          <boxGeometry args={[1.98, 0.22, 0.09]} />
          <meshToonMaterial color={woodDark} gradientMap={toonGrad} />
          <Edges threshold={15} color="#111712" lineWidth={2.2} />
        </mesh>
      ))}

      {/* Left & Right side slats */}
      {[-0.96, 0.96].map((x, sIdx) =>
        [-0.26, 0.05, 0.34].map((y, idx) => (
          <mesh key={`s-${sIdx}-${idx}`} position={[x, y, 0]}>
            <boxGeometry args={[0.09, 0.22, 1.4]} />
            <meshToonMaterial color={idx === 1 ? woodLight : "#A9753F"} gradientMap={toonGrad} />
            <Edges threshold={15} color="#111712" lineWidth={2.2} />
          </mesh>
        ))
      )}

      {/* Hinged angled wooden lid opened backward */}
      <group position={[0, 0.45, -0.7]} rotation={[-1.08, 0, 0]}>
        <mesh position={[0, 0, 0.68]}>
          <boxGeometry args={[2.04, 0.11, 1.4]} />
          <meshToonMaterial color={woodLight} gradientMap={toonGrad} />
          <Edges threshold={15} color="#111712" lineWidth={2.2} />
        </mesh>
      </group>

      {/* Fluffy cream packing foam pillows nestled inside crate */}
      {[
        [-0.55, 0.32, 0.22, 0.28],
        [-0.22, 0.38, 0.34, 0.24],
        [0.12, 0.35, 0.36, 0.25],
        [0.48, 0.34, 0.26, 0.27],
        [0.64, 0.3, -0.1, 0.24],
        [-0.6, 0.3, -0.15, 0.25],
        [-0.08, 0.34, -0.26, 0.26],
        [0.34, 0.38, -0.24, 0.23],
      ].map(([x, y, z, r], i) => (
        <mesh key={`foam-${i}`} position={[x, y, z]}>
          <sphereGeometry args={[r, 12, 10]} />
          <meshToonMaterial color="#FFF6DC" gradientMap={toonGrad} />
          <Outlines thickness={0.025} color="#111712" />
        </mesh>
      ))}

      {/* === ANGLED 3D CHAMPAGNE BOTTLE === */}
      <group
        ref={bottleGroupRef}
        position={[-0.22, 0.08, 0]}
        rotation={[0, 0, -0.34]}
        onClick={(e) => {
          e.stopPropagation();
          onBottleClick?.();
        }}
      >
        <group position={[0, -0.68, 0]}>
          {/* Dark emerald glass bottle */}
          <mesh geometry={bottleGeo}>
            <meshToonMaterial color="#0A642B" gradientMap={toonGrad} />
            <Outlines thickness={0.032} color="#111712" />
          </mesh>

          {/* Gleaming gold neck foil */}
          <mesh position={[0, 1.56, 0]}>
            <cylinderGeometry args={[0.122, 0.165, 0.52, 20]} />
            <meshToonMaterial color="#F4C844" gradientMap={toonGrad} />
            <Outlines thickness={0.026} color="#111712" />
          </mesh>

          {/* Wire cage ring */}
          <mesh position={[0, 1.82, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.135, 0.022, 8, 20]} />
            <meshToonMaterial color="#D69F1D" gradientMap={toonGrad} />
            <Outlines thickness={0.02} color="#111712" />
          </mesh>

          {/* Cream front label */}
          <mesh position={[0, 0.56, 0]} rotation={[0, -Math.PI / 2, 0]}>
            <cylinderGeometry args={[0.352, 0.352, 0.44, 24, 1, true, -0.85, 1.7]} />
            <meshBasicMaterial map={labelTex} />
          </mesh>
        </group>
      </group>

      {/* === LAUNCHING 3D CORK + "$10 ETH" TAG === */}
      <group ref={corkRef} position={[0.32, 1.09, 0]} rotation={[0, 0, -0.34]}>
        {/* Natural cork cylinder */}
        <mesh position={[0, 0.14, 0]}>
          <cylinderGeometry args={[0.125, 0.095, 0.24, 16]} />
          <meshToonMaterial color="#D4A36A" gradientMap={toonGrad} />
          <Outlines thickness={0.026} color="#111712" />
        </mesh>
        <mesh position={[0, 0.28, 0]}>
          <sphereGeometry args={[0.128, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
          <meshToonMaterial color="#E0B17A" gradientMap={toonGrad} />
          <Outlines thickness={0.026} color="#111712" />
        </mesh>

        {/* String connector */}
        <mesh position={[0.25, 0.1, 0]} rotation={[0, 0, -0.45]}>
          <cylinderGeometry args={[0.012, 0.012, 0.46, 6]} />
          <meshBasicMaterial color="#111712" />
        </mesh>

        {/* Golden "$10 ETH" price tag */}
        <group position={[0.62, -0.02, 0]} rotation={[0, 0, 0.16]}>
          <mesh>
            <boxGeometry args={[0.68, 0.34, 0.045]} />
            <meshBasicMaterial map={tagTex} />
            <Edges threshold={15} color="#111712" lineWidth={2.5} />
          </mesh>
        </group>
      </group>

      {/* === 3D INSTANCED GOLDEN FOAM & BUBBLE BURST === */}
      <FoamBurstParticles popTimeRef={popTimeRef} isEligible={Boolean(isEligible)} />
    </group>
  );
}

function CustomBottleGLB({
  url,
  onBottleClick,
}: {
  url: string;
  onBottleClick?: () => void;
}) {
  const gltf = useGLTF(url);
  return (
    <primitive
      object={gltf.scene}
      scale={1}
      position={[0, -0.5, 0]}
      onClick={(e: { stopPropagation: () => void }) => {
        e.stopPropagation();
        onBottleClick?.();
      }}
    />
  );
}

function StaticCrateFallback({ onBottleClick }: { onBottleClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onBottleClick}
      className="flex h-full w-full flex-col items-center justify-center rounded-2xl bg-[#FFF3D1] border-[2.5px] border-[#111712] text-center p-4"
      aria-label="Pop champagne bottle"
    >
      <span className="text-6xl select-none" aria-hidden="true">
        🍾
      </span>
      <span className="mt-2 font-fredoka text-sm font-bold text-[#111712]">
        Click to pop champagne!
      </span>
    </button>
  );
}

export default function ChampagneCrate3D({
  isEligible = false,
  popTrigger,
  onBottleClick,
}: ChampagneCrate3DProps) {
  const customGlbUrl = process.env.NEXT_PUBLIC_CUSTOM_BOTTLE_GLB?.trim();
  const [webglReady, setWebglReady] = useState(true);

  useEffect(() => {
    try {
      const c = document.createElement("canvas");
      const gl = c.getContext("webgl2") || c.getContext("webgl");
      if (!gl) setWebglReady(false);
    } catch {
      setWebglReady(false);
    }
  }, []);

  if (!webglReady) {
    return (
      <div className="h-[235px] sm:h-[285px] w-full">
        <StaticCrateFallback onBottleClick={onBottleClick} />
      </div>
    );
  }

  return (
    <div className="relative h-[235px] sm:h-[285px] w-full cursor-grab active:cursor-grabbing select-none">
      <SceneErrorBoundary fallback={<StaticCrateFallback onBottleClick={onBottleClick} />}>
        <Canvas
          dpr={[1, 2]}
          camera={{ position: [0.35, 0.85, 5.1], fov: 36 }}
          gl={{ alpha: true, antialias: true }}
        >
          <ambientLight intensity={1.15} />
          <directionalLight position={[4, 6, 5]} intensity={1.35} color="#FFF8E6" />
          <directionalLight position={[-4, 2, -3]} intensity={0.45} color="#F4C844" />

          <PresentationControls
            global={false}
            cursor
            snap
            speed={1.25}
            zoom={1}
            rotation={[0.08, -0.22, 0]}
            polar={[-0.25, 0.42]}
            azimuth={[-0.65, 0.65]}
          >
            <Suspense
              fallback={
                <ProceduralChampagneCrate
                  isEligible={isEligible}
                  popTrigger={popTrigger}
                  onBottleClick={onBottleClick}
                />
              }
            >
              {customGlbUrl ? (
                <CustomBottleGLB url={customGlbUrl} onBottleClick={onBottleClick} />
              ) : (
                <ProceduralChampagneCrate
                  isEligible={isEligible}
                  popTrigger={popTrigger}
                  onBottleClick={onBottleClick}
                />
              )}
            </Suspense>
          </PresentationControls>
        </Canvas>
      </SceneErrorBoundary>
      <div className="pointer-events-none absolute bottom-1.5 right-2 rounded-full border-2 border-[#111712] bg-[#FFF8E6]/90 px-2.5 py-0.5 font-fredoka text-[11px] font-semibold text-[#111712]">
        Drag to tilt · Tap bottle
      </div>
    </div>
  );
}
