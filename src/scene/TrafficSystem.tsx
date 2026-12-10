import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { TimeOfDay } from '../types';
import { getSoftShadowTexture } from './textures';

interface TrafficSystemProps {
  timeOfDay: TimeOfDay;
}

interface CarProps {
  color: string;
  isSuv?: boolean;
  position?: [number, number, number];
  rotationY?: number;
  nightFactor: number;
  speed?: number;
}

function DetailedCar({
  color,
  isSuv = false,
  position = [0, 0, 0],
  rotationY = 0,
  nightFactor,
  speed = 0,
}: CarProps) {
  const wheelRefs = useRef<(THREE.Group | null)[]>([]);
  const shadowTex = useMemo(() => getSoftShadowTexture(), []);

  useFrame((_, delta) => {
    if (speed === 0) return;
    const wheelRadius = 0.34;
    const spin = (speed * delta) / wheelRadius;
    for (const w of wheelRefs.current) {
      if (w) w.rotation.x += spin;
    }
  });

  const bodyLen = isSuv ? 4.35 : 4.25;
  const cabinH = isSuv ? 0.68 : 0.56;
  const cabinLen = isSuv ? 2.45 : 2.15;
  const cabinZ = isSuv ? -0.25 : -0.15;

  const headEmissive = nightFactor > 0.25 ? 2.4 * nightFactor : 0.15;
  const tailEmissive = nightFactor > 0.25 ? 2.0 * nightFactor : 0.2;

  const wheelPositions: [number, number, number][] = [
    [-0.84, 0.34, 1.32],
    [0.84, 0.34, 1.32],
    [-0.84, 0.34, -1.28],
    [0.84, 0.34, -1.28],
  ];

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Soft Ground Contact Shadow */}
      <mesh position={[0, 0.018, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.5, 5.1]} />
        <meshBasicMaterial
          map={shadowTex}
          transparent
          opacity={0.58}
          depthWrite={false}
        />
      </mesh>

      {/* Lower Sculpted Chassis */}
      <mesh position={[0, 0.54, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.82, 0.56, bodyLen]} />
        <meshPhysicalMaterial
          color={color}
          metalness={0.55}
          roughness={0.22}
          clearcoat={1.0}
          clearcoatRoughness={0.08}
          envMapIntensity={1.4}
        />
      </mesh>

      {/* Upper Cabin */}
      <mesh position={[0, 0.82 + cabinH * 0.45, cabinZ]} castShadow receiveShadow>
        <boxGeometry args={[1.56, cabinH, cabinLen]} />
        <meshPhysicalMaterial
          color={color}
          metalness={0.5}
          roughness={0.22}
          clearcoat={1.0}
          clearcoatRoughness={0.08}
        />
      </mesh>

      {/* Tinted Windshield & Side Glass Band */}
      <mesh position={[0, 0.82 + cabinH * 0.45, cabinZ]}>
        <boxGeometry args={[1.59, cabinH * 0.72, cabinLen * 0.88]} />
        <meshPhysicalMaterial
          color="#131c27"
          roughness={0.08}
          metalness={0.25}
          clearcoat={1.0}
          envMapIntensity={1.6}
        />
      </mesh>

      {/* Front Grille */}
      <mesh position={[0, 0.48, bodyLen * 0.5 + 0.01]}>
        <boxGeometry args={[0.92, 0.24, 0.04]} />
        <meshStandardMaterial color="#181c22" metalness={0.6} roughness={0.45} />
      </mesh>

      {/* Headlights (Left & Right) */}
      {[-0.64, 0.64].map((hx, idx) => (
        <group key={`hl-${idx}`} position={[hx, 0.56, bodyLen * 0.5 + 0.015]}>
          <mesh>
            <boxGeometry args={[0.32, 0.14, 0.04]} />
            <meshStandardMaterial
              color="#ffffff"
              emissive="#fff6dc"
              emissiveIntensity={headEmissive}
              toneMapped={false}
            />
          </mesh>
          {/* Subtle Volumetric Headlight Beam Cone at Night */}
          {nightFactor > 0.35 && speed > 0 && (
            <mesh position={[0, -0.18, 2.2]} rotation={[Math.PI / 2 + 0.08, 0, 0]}>
              <coneGeometry args={[0.85, 4.4, 12, 1, true]} />
              <meshBasicMaterial
                color="#fff2d2"
                transparent
                opacity={0.09 * nightFactor}
                depthWrite={false}
                side={THREE.DoubleSide}
                blending={THREE.AdditiveBlending}
              />
            </mesh>
          )}
        </group>
      ))}

      {/* Taillights (Left & Right) */}
      {[-0.64, 0.64].map((tx, idx) => (
        <mesh key={`tl-${idx}`} position={[tx, 0.58, -bodyLen * 0.5 - 0.015]}>
          <boxGeometry args={[0.34, 0.13, 0.04]} />
          <meshStandardMaterial
            color="#ff2b2b"
            emissive="#ff2a2a"
            emissiveIntensity={tailEmissive}
            toneMapped={false}
          />
        </mesh>
      ))}

      {/* 4 Wheels with Alloy Rims */}
      {wheelPositions.map((wp, idx) => (
        <group
          key={`wh-${idx}`}
          position={wp}
          ref={(el) => {
            wheelRefs.current[idx] = el;
          }}
        >
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.34, 0.34, 0.24, 16]} />
            <meshStandardMaterial color="#1a1d21" roughness={0.85} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.2, 0.2, 0.255, 12]} />
            <meshStandardMaterial color="#b9c2cc" metalness={0.85} roughness={0.25} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/**
 * Architectural Scale Figure (neutral muted palette to avoid uncanny valley)
 */
function ScaleFigure({ position, rotY = 0 }: { position: [number, number, number]; rotY?: number }) {
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <mesh position={[0, 0.46, 0]} castShadow>
        <capsuleGeometry args={[0.14, 0.58, 6, 10]} />
        <meshStandardMaterial color="#3b4754" roughness={0.8} />
      </mesh>
      <mesh position={[0, 1.15, 0]} castShadow>
        <capsuleGeometry args={[0.16, 0.42, 6, 10]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.75} />
      </mesh>
      <mesh position={[0, 1.58, 0]} castShadow>
        <sphereGeometry args={[0.125, 12, 10]} />
        <meshStandardMaterial color="#d8c3b2" roughness={0.7} />
      </mesh>
    </group>
  );
}

export function TrafficSystem({ timeOfDay }: TrafficSystemProps) {
  const nightFactor = timeOfDay === 'night' ? 1.0 : timeOfDay === 'sunset' ? 0.55 : 0.0;

  // Moving vehicles along front road (z = 10.45 / 13.95) & side road (x = -19.4 / -16.2)
  const frontCar1 = useRef<THREE.Group>(null);
  const frontCar2 = useRef<THREE.Group>(null);
  const sideCar1 = useRef<THREE.Group>(null);
  const sideCar2 = useRef<THREE.Group>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const span = 120;

    if (frontCar1.current) {
      frontCar1.current.position.x = ((t * 7.2 + 20) % span) - span * 0.5;
    }
    if (frontCar2.current) {
      frontCar2.current.position.x = span * 0.5 - ((t * 6.4 + 45) % span);
    }
    if (sideCar1.current) {
      sideCar1.current.position.z = ((t * 6.8 + 10) % span) - span * 0.5;
    }
    if (sideCar2.current) {
      sideCar2.current.position.z = span * 0.5 - ((t * 5.8 + 55) % span);
    }
  });

  return (
    <group name="traffic-and-figures">
      {/* 3 Parked Cars under Piloti Bays (matching video colors & placement) */}
      <DetailedCar
        color="#1a1d22"
        isSuv
        position={[1.65, 0.08, -0.35]}
        rotationY={Math.PI}
        nightFactor={nightFactor * 0.25}
      />
      <DetailedCar
        color="#1d4ed8"
        position={[5.15, 0.08, -0.35]}
        rotationY={Math.PI}
        nightFactor={nightFactor * 0.25}
      />
      <DetailedCar
        color="#991b1b"
        position={[8.65, 0.08, -0.35]}
        rotationY={Math.PI}
        nightFactor={nightFactor * 0.25}
      />

      {/* 4 Moving Vehicles along Perpendicular Roads */}
      <group ref={frontCar1} position={[0, 0.03, 13.95]} rotation={[0, Math.PI / 2, 0]}>
        <DetailedCar color="#e2e8f0" nightFactor={nightFactor} speed={7.2} />
      </group>
      <group ref={frontCar2} position={[0, 0.03, 10.45]} rotation={[0, -Math.PI / 2, 0]}>
        <DetailedCar color="#1e293b" isSuv nightFactor={nightFactor} speed={6.4} />
      </group>
      <group ref={sideCar1} position={[-19.4, 0.03, 0]} rotation={[0, 0, 0]}>
        <DetailedCar color="#cbd5e1" isSuv nightFactor={nightFactor} speed={6.8} />
      </group>
      <group ref={sideCar2} position={[-16.2, 0.03, 0]} rotation={[0, Math.PI, 0]}>
        <DetailedCar color="#334155" nightFactor={nightFactor} speed={5.8} />
      </group>

      {/* Subtle Architectural Scale Figures near Sidewalk / Entrance */}
      <ScaleFigure position={[-4.2, 0.08, 7.6]} rotY={0.4} />
      <ScaleFigure position={[-3.3, 0.08, 7.8]} rotY={-0.3} />
      <ScaleFigure position={[10.8, 0.08, 6.2]} rotY={2.1} />
    </group>
  );
}
