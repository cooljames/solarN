import { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import { SelectableZoneId, TIME_PRESETS, TimeOfDay } from '../types';
import {
  getBrickTextures,
  getConcreteTextures,
  getSolarPanelTextures,
} from './textures';
import { createWindowShaderMaterial } from './shaders';

interface SolarBuildingProps {
  timeOfDay: TimeOfDay;
  selectedZone: SelectableZoneId | null;
  onSelectZone: (id: SelectableZoneId) => void;
}

interface ArchPanelData {
  position: [number, number, number];
  rotationX: number;
  width: number;
  chord: number;
}

interface ArchRibData {
  x: number;
  segments: { pos: [number, number, number]; rotX: number; len: number }[];
  posts: { pos: [number, number, number]; height: number }[];
}

function buildArchedCanopyGeometry(
  centerX: number,
  centerZ: number,
  baseY: number,
  widthX: number,
  spanZ: number,
  archRise: number,
  cols: number,
  rows: number,
  ribCount: number
): {
  panels: ArchPanelData[];
  ribs: ArchRibData[];
  purlins: { pos: [number, number, number]; len: number }[];
} {
  const panels: ArchPanelData[] = [];
  const gapX = 0.06;
  const gapZ = 0.05;
  const modW = (widthX - gapX * (cols - 1)) / cols;
  const halfSpan = spanZ / 2;

  // Parabolic arch profile facing +Z (south/front tilt just like the video)
  // Highest at rear (-Z), sloping down toward front (+Z) with a smooth convex curve
  const archY = (u: number) => {
    // u in [-1, 1] from rear (-Z) to front (+Z)
    // Peak near u = -0.35, sloping gracefully toward front (+Z)
    const norm = (1 - u) * 0.5; // 1 at rear, 0 at front
    return baseY + 0.55 + archRise * Math.sin(norm * Math.PI * 0.62);
  };

  const archSlope = (u: number) => {
    const eps = 0.01;
    const dy = archY(u + eps) - archY(u - eps);
    const dz = eps * 2 * halfSpan;
    return Math.atan2(dy, dz);
  };

  for (let r = 0; r < rows; r++) {
    const u0 = -1 + (r / rows) * 2;
    const u1 = -1 + ((r + 1) / rows) * 2;
    const uMid = (u0 + u1) * 0.5;

    const zMid = centerZ + uMid * halfSpan;
    const yMid = archY(uMid);
    const rotX = -archSlope(uMid);

    const dz = (u1 - u0) * halfSpan;
    const dy = archY(u1) - archY(u0);
    const chord = Math.hypot(dz, dy) - gapZ;

    for (let c = 0; c < cols; c++) {
      const x = centerX - widthX * 0.5 + modW * 0.5 + c * (modW + gapX);
      panels.push({
        position: [x, yMid, zMid],
        rotationX: rotX,
        width: modW,
        chord,
      });
    }
  }

  // Supporting arched steel ribs & vertical posts
  const ribs: ArchRibData[] = [];
  const ribSteps = 10;
  for (let i = 0; i < ribCount; i++) {
    const rx =
      ribCount === 1
        ? centerX
        : centerX - widthX * 0.46 + (i / (ribCount - 1)) * (widthX * 0.92);

    const segments: { pos: [number, number, number]; rotX: number; len: number }[] = [];
    for (let s = 0; s < ribSteps; s++) {
      const u0 = -1 + (s / ribSteps) * 2;
      const u1 = -1 + ((s + 1) / ribSteps) * 2;
      const z0 = centerZ + u0 * halfSpan;
      const z1 = centerZ + u1 * halfSpan;
      const y0 = archY(u0) - 0.14;
      const y1 = archY(u1) - 0.14;
      const len = Math.hypot(z1 - z0, y1 - y0);
      const rotX = -Math.atan2(y1 - y0, z1 - z0);
      segments.push({
        pos: [rx, (y0 + y1) * 0.5, (z0 + z1) * 0.5],
        rotX,
        len: len + 0.04,
      });
    }

    const postUs = [-0.88, -0.1, 0.82];
    const posts = postUs.map((u) => {
      const topY = archY(u) - 0.14;
      const h = Math.max(0.3, topY - baseY);
      return {
        pos: [rx, baseY + h * 0.5, centerZ + u * halfSpan] as [number, number, number],
        height: h,
      };
    });

    ribs.push({ x: rx, segments, posts });
  }

  const purlins = [-0.85, -0.3, 0.25, 0.8].map((u) => ({
    pos: [centerX, archY(u) - 0.08, centerZ + u * halfSpan] as [number, number, number],
    len: widthX * 0.96,
  }));

  return { panels, ribs, purlins };
}

interface WindowSpec {
  pos: [number, number, number];
  rotY: number;
  width: number;
  height: number;
  seed: number;
}

export function SolarBuilding({
  timeOfDay,
  selectedZone,
  onSelectZone,
}: SolarBuildingProps) {
  const [hovered, setHovered] = useState<SelectableZoneId | null>(null);

  useEffect(() => {
    document.body.style.cursor = hovered ? 'pointer' : 'auto';
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [hovered]);

  const solarTex = useMemo(() => getSolarPanelTextures(), []);
  const brickTex = useMemo(() => getBrickTextures(4.5, 1.8), []);
  const concreteTex = useMemo(() => getConcreteTextures(3, 2), []);

  // Create unique shader materials per window seed for varied interior blinds/lighting
  const windowSpecs: WindowSpec[] = useMemo(
    () => [
      // 1F Left enclosed wing front windows (z = +4.76)
      { pos: [-8.0, 2.05, 4.77], rotY: 0, width: 3.1, height: 1.75, seed: 1.1 },
      { pos: [-3.3, 2.05, 4.77], rotY: 0, width: 3.1, height: 1.75, seed: 2.3 },
      // 1F Left side windows (x = -11.01)
      { pos: [-11.02, 2.05, 2.1], rotY: -Math.PI / 2, width: 3.0, height: 1.75, seed: 3.4 },
      { pos: [-11.02, 2.05, -2.1], rotY: -Math.PI / 2, width: 3.0, height: 1.75, seed: 4.5 },

      // 2F Front brick facade windows (z = +4.77)
      { pos: [-8.0, 5.58, 4.77], rotY: 0, width: 3.2, height: 1.75, seed: 5.2 },
      { pos: [-3.0, 5.58, 4.77], rotY: 0, width: 3.2, height: 1.75, seed: 6.7 },
      { pos: [2.6, 5.58, 4.77], rotY: 0, width: 3.2, height: 1.75, seed: 7.4 },
      { pos: [7.8, 5.58, 4.77], rotY: 0, width: 3.2, height: 1.75, seed: 8.1 },

      // 2F Right side facade windows (x = +11.02)
      { pos: [11.02, 5.58, 2.1], rotY: Math.PI / 2, width: 3.0, height: 1.75, seed: 9.2 },
      { pos: [11.02, 5.58, -2.1], rotY: Math.PI / 2, width: 3.0, height: 1.75, seed: 10.6 },

      // 2F Left side facade windows (x = -11.02)
      { pos: [-11.02, 5.58, 2.1], rotY: -Math.PI / 2, width: 3.0, height: 1.75, seed: 11.1 },
      { pos: [-11.02, 5.58, -2.1], rotY: -Math.PI / 2, width: 3.0, height: 1.75, seed: 12.8 },
      { pos: [-11.02, 5.58, -7.2], rotY: -Math.PI / 2, width: 3.0, height: 1.75, seed: 13.4 },
      { pos: [-11.02, 5.58, -11.4], rotY: -Math.PI / 2, width: 3.0, height: 1.75, seed: 14.9 },

      // 2F Rear & inner-L facade windows
      { pos: [-8.0, 5.58, -13.77], rotY: Math.PI, width: 3.0, height: 1.75, seed: 15.3 },
      { pos: [-3.4, 5.58, -13.77], rotY: Math.PI, width: 3.0, height: 1.75, seed: 16.5 },
      { pos: [-0.48, 5.58, -7.2], rotY: Math.PI / 2, width: 3.0, height: 1.75, seed: 17.2 },
      { pos: [-0.48, 5.58, -11.4], rotY: Math.PI / 2, width: 3.0, height: 1.75, seed: 18.7 },
      { pos: [2.6, 5.58, -4.77], rotY: Math.PI, width: 3.0, height: 1.75, seed: 19.4 },
      { pos: [7.8, 5.58, -4.77], rotY: Math.PI, width: 3.0, height: 1.75, seed: 20.1 },
    ],
    []
  );

  const windowMaterials = useMemo(
    () => windowSpecs.map((w) => createWindowShaderMaterial(w.seed)),
    [windowSpecs]
  );

  const mainCanopy = useMemo(
    () => buildArchedCanopyGeometry(0, 0, 7.5, 19.8, 8.4, 1.85, 10, 4, 5),
    []
  );
  const rearCanopy = useMemo(
    () => buildArchedCanopyGeometry(-5.75, -9.25, 7.5, 9.2, 7.4, 1.55, 5, 4, 3),
    []
  );

  const steelMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#9aa4b0',
        metalness: 0.82,
        roughness: 0.34,
      }),
    []
  );

  const darkFrameMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#222831',
        metalness: 0.65,
        roughness: 0.35,
      }),
    []
  );

  const ledStripMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#fff6e3',
        emissive: new THREE.Color('#ffdfb0'),
        emissiveIntensity: 0.2,
        roughness: 0.2,
        toneMapped: false,
      }),
    []
  );

  const sunVec = useMemo(() => new THREE.Vector3(), []);
  const zenithCol = useMemo(() => new THREE.Color(), []);
  const horizonCol = useMemo(() => new THREE.Color(), []);

  useFrame((_, delta) => {
    const preset = TIME_PRESETS[timeOfDay];
    const lerpSpeed = Math.min(1, delta * 3.5);

    sunVec.set(...preset.sunPosition).normalize();
    zenithCol.set(preset.skyZenith);
    horizonCol.set(preset.skyHorizon);

    const bldHighlighted = selectedZone === 'building-main' || hovered === 'building-main' ? 1 : 0;

    for (const mat of windowMaterials) {
      mat.uniforms.uNightFactor.value = THREE.MathUtils.lerp(
        mat.uniforms.uNightFactor.value,
        preset.nightFactor,
        lerpSpeed
      );
      mat.uniforms.uSunDir.value.copy(sunVec);
      mat.uniforms.uSkyZenith.value.lerp(zenithCol, lerpSpeed);
      mat.uniforms.uSkyHorizon.value.lerp(horizonCol, lerpSpeed);
      mat.uniforms.uHighlight.value = THREE.MathUtils.lerp(
        mat.uniforms.uHighlight.value,
        bldHighlighted,
        lerpSpeed
      );
    }

    const targetLed = timeOfDay === 'night' ? 2.4 : timeOfDay === 'sunset' ? 1.4 : 0.15;
    ledStripMaterial.emissiveIntensity = THREE.MathUtils.lerp(
      ledStripMaterial.emissiveIntensity,
      targetLed,
      lerpSpeed
    );
  });

  const handleClick = (id: SelectableZoneId) => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onSelectZone(id);
  };

  const handleOver = (id: SelectableZoneId) => (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setHovered(id);
  };

  const handleOut = () => {
    setHovered(null);
  };

  const isSelected = (id: SelectableZoneId) => selectedZone === id;
  const isHovered = (id: SelectableZoneId) => hovered === id;

  // Piloti column grid coordinates
  const frontPilotiCols: [number, number][] = [
    [-0.45, 4.4],
    [3.35, 4.4],
    [7.15, 4.4],
    [10.65, 4.4],
    [-0.45, -4.4],
    [3.35, -4.4],
    [7.15, -4.4],
    [10.65, -4.4],
    // Rear left wing piloti columns
    [-10.65, -8.8],
    [-10.65, -13.4],
    [-5.75, -13.4],
    [-0.85, -13.4],
    [-0.85, -8.8],
  ];

  const renderCanopy = (
    zoneId: 'solar-main' | 'solar-rear',
    data: ReturnType<typeof buildArchedCanopyGeometry>
  ) => {
    const active = isSelected(zoneId) || isHovered(zoneId);
    return (
      <group
        onClick={handleClick(zoneId)}
        onPointerOver={handleOver(zoneId)}
        onPointerOut={handleOut}
      >
        {/* Photovoltaic glass panels */}
        {data.panels.map((p, idx) => (
          <mesh
            key={`${zoneId}-p-${idx}`}
            position={p.position}
            rotation={[p.rotationX, 0, 0]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[p.width, 0.048, p.chord]} />
            <meshPhysicalMaterial
              map={solarTex.map}
              bumpMap={solarTex.bumpMap}
              bumpScale={0.015}
              roughnessMap={solarTex.roughnessMap}
              roughness={0.22}
              metalness={0.28}
              clearcoat={1.0}
              clearcoatRoughness={0.04}
              envMapIntensity={1.75}
              emissive={active ? '#0284c7' : '#000000'}
              emissiveIntensity={active ? 0.35 : 0}
            />
          </mesh>
        ))}

        {/* Arched galvanized steel ribs & vertical posts */}
        {data.ribs.map((rib, rIdx) => (
          <group key={`${zoneId}-rib-${rIdx}`}>
            {rib.segments.map((seg, sIdx) => (
              <mesh
                key={`seg-${sIdx}`}
                position={seg.pos}
                rotation={[seg.rotX, 0, 0]}
                material={steelMaterial}
                castShadow
              >
                <boxGeometry args={[0.09, 0.14, seg.len]} />
              </mesh>
            ))}
            {rib.posts.map((post, pIdx) => (
              <mesh
                key={`post-${pIdx}`}
                position={post.pos}
                material={steelMaterial}
                castShadow
              >
                <boxGeometry args={[0.1, post.height, 0.1]} />
              </mesh>
            ))}
          </group>
        ))}

        {/* Longitudinal steel purlins */}
        {data.purlins.map((pur, pIdx) => (
          <mesh
            key={`${zoneId}-pur-${pIdx}`}
            position={pur.pos}
            material={steelMaterial}
            castShadow
          >
            <boxGeometry args={[pur.len, 0.07, 0.07]} />
          </mesh>
        ))}
      </group>
    );
  };

  return (
    <group name="solar-building-root">
      {/* ==================== 2F BRICK & CONCRETE STRUCTURE ==================== */}
      <group
        onClick={handleClick('building-main')}
        onPointerOver={handleOver('building-main')}
        onPointerOut={handleOut}
      >
        {/* 1F Left Enclosed Lobby/Office (Concrete / White Stucco) */}
        <mesh position={[-5.75, 1.94, 0]} castShadow receiveShadow>
          <boxGeometry args={[10.5, 3.72, 9.5]} />
          <meshStandardMaterial
            map={concreteTex.map}
            bumpMap={concreteTex.bumpMap}
            bumpScale={0.015}
            roughnessMap={concreteTex.roughnessMap}
            roughness={0.82}
            color="#f0eee9"
          />
        </mesh>

        {/* 1F Entrance Glass Door + Canopy Vestibule (Front Courtyard / Piloti Border) */}
        <mesh position={[-0.45, 1.45, 2.2]} castShadow receiveShadow>
          <boxGeometry args={[0.22, 2.6, 2.2]} />
          <meshPhysicalMaterial
            color="#98c4dc"
            roughness={0.12}
            metalness={0.15}
            clearcoat={1}
            envMapIntensity={1.5}
          />
        </mesh>
        <mesh position={[-0.05, 2.95, 2.2]} material={darkFrameMaterial} castShadow>
          <boxGeometry args={[1.1, 0.1, 2.6]} />
        </mesh>

        {/* 2F Concrete Floor-Slab Stringcourse Band (Front & Rear Wing) */}
        <mesh position={[0, 3.82, 0]} castShadow receiveShadow>
          <boxGeometry args={[22.18, 0.24, 9.68]} />
          <meshStandardMaterial
            map={concreteTex.map}
            roughness={0.78}
            color="#e4e2dc"
          />
        </mesh>
        <mesh position={[-5.75, 3.82, -9.25]} castShadow receiveShadow>
          <boxGeometry args={[10.68, 0.24, 9.18]} />
          <meshStandardMaterial
            map={concreteTex.map}
            roughness={0.78}
            color="#e4e2dc"
          />
        </mesh>

        {/* 2F Brick Facade — Front Wing */}
        <mesh position={[0, 5.58, 0]} castShadow receiveShadow>
          <boxGeometry args={[22.0, 3.32, 9.5]} />
          <meshStandardMaterial
            map={brickTex.map}
            bumpMap={brickTex.bumpMap}
            bumpScale={0.045}
            roughnessMap={brickTex.roughnessMap}
            roughness={0.86}
            emissive={isSelected('building-main') ? '#0284c7' : '#000000'}
            emissiveIntensity={isSelected('building-main') ? 0.08 : 0}
          />
        </mesh>

        {/* 2F Brick Facade — Rear Left Wing */}
        <mesh position={[-5.75, 5.58, -9.25]} castShadow receiveShadow>
          <boxGeometry args={[10.5, 3.32, 9.0]} />
          <meshStandardMaterial
            map={brickTex.map}
            bumpMap={brickTex.bumpMap}
            bumpScale={0.045}
            roughnessMap={brickTex.roughnessMap}
            roughness={0.86}
          />
        </mesh>

        {/* Roof Parapet Coping Trim & Waterproof Membrane */}
        <mesh position={[0, 7.34, 0]} castShadow receiveShadow>
          <boxGeometry args={[22.24, 0.22, 9.74]} />
          <meshStandardMaterial color="#d9d8d3" roughness={0.72} />
        </mesh>
        <mesh position={[-5.75, 7.34, -9.25]} castShadow receiveShadow>
          <boxGeometry args={[10.74, 0.22, 9.24]} />
          <meshStandardMaterial color="#d9d8d3" roughness={0.72} />
        </mesh>
        <mesh position={[0, 7.46, 0]} receiveShadow>
          <boxGeometry args={[21.4, 0.06, 8.9]} />
          <meshStandardMaterial color="#9fa6ad" roughness={0.88} />
        </mesh>
        <mesh position={[-5.75, 7.46, -9.25]} receiveShadow>
          <boxGeometry args={[9.9, 0.06, 8.4]} />
          <meshStandardMaterial color="#9fa6ad" roughness={0.88} />
        </mesh>

        {/* Rear White Annex / Utility Structure (matches video's L-courtyard white block) */}
        <group position={[2.6, 1.84, -7.4]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[6.1, 3.52, 5.2]} />
            <meshStandardMaterial
              map={concreteTex.map}
              roughness={0.78}
              color="#f3f2ee"
            />
          </mesh>
          {/* Annex parapet trim */}
          <mesh position={[0, 1.8, 0]} castShadow receiveShadow>
            <boxGeometry args={[6.25, 0.14, 5.35]} />
            <meshStandardMaterial color="#dcddd9" roughness={0.7} />
          </mesh>
          {/* Industrial roller shutter doors on courtyard side */}
          <mesh position={[-1.4, -0.25, -2.62]} castShadow>
            <boxGeometry args={[2.1, 2.6, 0.08]} />
            <meshStandardMaterial color="#cfd5dc" metalness={0.4} roughness={0.55} />
          </mesh>
          <mesh position={[1.4, -0.25, -2.62]} castShadow>
            <boxGeometry args={[2.1, 2.6, 0.08]} />
            <meshStandardMaterial color="#cfd5dc" metalness={0.4} roughness={0.55} />
          </mesh>
        </group>

        {/* Rooftop Solar Inverters, Conduit Box & HVAC Chiller Details */}
        <group position={[6.5, 7.5, -2.2]}>
          <mesh position={[0, 0.55, 0]} castShadow>
            <boxGeometry args={[1.6, 1.1, 0.9]} />
            <meshStandardMaterial color="#cdd3da" metalness={0.45} roughness={0.5} />
          </mesh>
          <mesh position={[2.1, 0.45, 0.2]} castShadow>
            <boxGeometry args={[0.9, 0.9, 0.55]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.35} roughness={0.45} />
          </mesh>
          <mesh position={[3.2, 0.45, 0.2]} castShadow>
            <boxGeometry args={[0.9, 0.9, 0.55]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.35} roughness={0.45} />
          </mesh>
        </group>

        {/* Parallax Interior Windows + Recessed Dark Aluminum Frames */}
        {windowSpecs.map((w, idx) => (
          <group key={`win-${idx}`} position={w.pos} rotation={[0, w.rotY, 0]}>
            {/* Outer aluminum frame */}
            <mesh position={[0, 0, -0.02]} material={darkFrameMaterial} castShadow>
              <boxGeometry args={[w.width + 0.16, w.height + 0.16, 0.1]} />
            </mesh>
            {/* Vertical mullions */}
            <mesh position={[-w.width / 6, 0, 0.025]} material={darkFrameMaterial}>
              <boxGeometry args={[0.055, w.height, 0.05]} />
            </mesh>
            <mesh position={[w.width / 6, 0, 0.025]} material={darkFrameMaterial}>
              <boxGeometry args={[0.055, w.height, 0.05]} />
            </mesh>
            {/* Parallax Interior Mapping Glass */}
            <mesh position={[0, 0, 0.032]} material={windowMaterials[idx]}>
              <planeGeometry args={[w.width, w.height]} />
            </mesh>
          </group>
        ))}
      </group>

      {/* ==================== 1F PILOTI PARKING BAY ==================== */}
      <group
        onClick={handleClick('piloti-parking')}
        onPointerOver={handleOver('piloti-parking')}
        onPointerOut={handleOut}
      >
        {/* Reinforced concrete columns with base plinths */}
        {frontPilotiCols.map(([cx, cz], idx) => (
          <group key={`col-${idx}`} position={[cx, 0.08, cz]}>
            <mesh position={[0, 1.82, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.52, 3.64, 0.52]} />
              <meshStandardMaterial
                map={concreteTex.map}
                roughness={0.8}
                color="#eceae4"
                emissive={isSelected('piloti-parking') ? '#0284c7' : '#000000'}
                emissiveIntensity={isSelected('piloti-parking') ? 0.12 : 0}
              />
            </mesh>
            <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.66, 0.28, 0.66]} />
              <meshStandardMaterial color="#b4b7bc" roughness={0.85} />
            </mesh>
          </group>
        ))}

        {/* Piloti Ceiling Recessed LED Strips */}
        {[1.4, 5.2, 8.9].map((lx, idx) => (
          <group key={`led-${idx}`} position={[lx, 3.69, 0]}>
            <mesh material={ledStripMaterial}>
              <boxGeometry args={[0.16, 0.04, 6.2]} />
            </mesh>
            {timeOfDay !== 'day' && (
              <pointLight
                position={[0, -0.35, 0]}
                color="#ffe3b8"
                intensity={timeOfDay === 'night' ? 8.5 : 3.2}
                distance={11}
                decay={2}
              />
            )}
          </group>
        ))}

        {/* Painted Parking Bay Lines (y = 0.095 to avoid Z-fighting) */}
        {[-0.1, 3.4, 6.9, 10.4].map((px, idx) => (
          <mesh key={`pline-${idx}`} position={[px, 0.095, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.11, 5.2]} />
            <meshStandardMaterial color="#e8edf2" roughness={0.7} />
          </mesh>
        ))}

        {/* EV Wallbox Chargers & Wheel Stoppers */}
        {[1.65, 5.15, 8.65].map((wx, idx) => (
          <group key={`stopper-${idx}`}>
            <mesh position={[wx, 0.14, -2.1]} castShadow>
              <boxGeometry args={[1.9, 0.12, 0.18]} />
              <meshStandardMaterial color="#f5b82e" roughness={0.6} />
            </mesh>
            {idx < 2 && (
              <mesh position={[wx - 1.1, 1.3, -4.1]} castShadow>
                <boxGeometry args={[0.32, 0.52, 0.16]} />
                <meshStandardMaterial color="#1e293b" metalness={0.5} roughness={0.4} />
              </mesh>
            )}
          </group>
        ))}
      </group>

      {/* ==================== ROOFTOP ARCHED SOLAR CANOPIES ==================== */}
      {renderCanopy('solar-main', mainCanopy)}
      {renderCanopy('solar-rear', rearCanopy)}
    </group>
  );
}
