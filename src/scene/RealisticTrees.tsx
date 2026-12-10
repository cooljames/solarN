import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { QualityTier, TimeOfDay } from '../types';
import {
  getBarkTextures,
  getDeciduousBranchTexture,
  getPineBoughTexture,
  getSoftShadowTexture,
} from './textures';

export interface TreePlacement {
  x: number;
  z: number;
  scale: number;
  rotY: number;
  kind: 'deciduous' | 'conifer';
  phase: number;
}

export const TREE_PLACEMENTS: TreePlacement[] = [
  // Left boundary row (matching video)
  { x: -14.2, z: 6.2, scale: 1.05, rotY: 0.4, kind: 'deciduous', phase: 0.2 },
  { x: -14.2, z: 1.5, scale: 0.94, rotY: 1.9, kind: 'conifer', phase: 1.1 },
  { x: -14.2, z: -3.5, scale: 1.14, rotY: 2.7, kind: 'deciduous', phase: 2.3 },
  { x: -14.2, z: -8.6, scale: 0.98, rotY: 0.8, kind: 'conifer', phase: 3.1 },
  { x: -14.2, z: -13.6, scale: 1.08, rotY: 4.1, kind: 'deciduous', phase: 0.7 },
  { x: -13.6, z: -17.6, scale: 1.02, rotY: 2.2, kind: 'deciduous', phase: 1.8 },

  // Rear & right boundary row
  { x: -7.5, z: -17.6, scale: 0.96, rotY: 1.2, kind: 'conifer', phase: 2.9 },
  { x: -1.5, z: -17.6, scale: 1.16, rotY: 3.4, kind: 'deciduous', phase: 0.4 },
  { x: 5.2, z: -17.6, scale: 0.98, rotY: 5.0, kind: 'conifer', phase: 1.6 },
  { x: 11.5, z: -17.2, scale: 1.1, rotY: 0.9, kind: 'deciduous', phase: 2.5 },
  { x: 14.5, z: -12.0, scale: 0.92, rotY: 2.1, kind: 'conifer', phase: 3.7 },
  { x: 14.5, z: -6.5, scale: 1.14, rotY: 4.6, kind: 'deciduous', phase: 0.9 },
  { x: 14.5, z: -1.0, scale: 0.96, rotY: 1.5, kind: 'conifer', phase: 2.0 },
  { x: 14.5, z: 4.5, scale: 1.06, rotY: 3.8, kind: 'deciduous', phase: 3.3 },

  // Across-the-road ambient trees for natural neighborhood context
  { x: -24.0, z: 18.0, scale: 1.25, rotY: 1.1, kind: 'deciduous', phase: 1.4 },
  { x: -10.5, z: 18.2, scale: 1.18, rotY: 2.6, kind: 'deciduous', phase: 2.7 },
  { x: 18.0, z: 18.5, scale: 1.3, rotY: 0.3, kind: 'deciduous', phase: 0.5 },
  { x: -24.5, z: -8.0, scale: 1.22, rotY: 3.9, kind: 'conifer', phase: 1.9 },
  { x: -24.0, z: -22.0, scale: 1.35, rotY: 5.1, kind: 'deciduous', phase: 2.2 },
  { x: 24.0, z: -19.0, scale: 1.28, rotY: 1.8, kind: 'deciduous', phase: 3.4 },
];

function hash1(n: number): number {
  const s = Math.sin(n * 127.1 + 31.7) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * Ensures consistent non-indexed attributes (position, normal, uv) so
 * mergeGeometries never returns null.
 */
function normalizeForMerge(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) {
    const count = g.attributes.position.count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  for (const key of Object.keys(g.attributes)) {
    if (key !== 'position' && key !== 'normal' && key !== 'uv') {
      g.deleteAttribute(key);
    }
  }
  return g;
}

/**
 * Bends vertex normals smoothly outward & slightly upward from crownCenter so
 * crossed foliage cards shade like a single organic volumetric canopy.
 */
function applyCrownNormals(
  geo: THREE.BufferGeometry,
  crownCenter: THREE.Vector3
): THREE.BufferGeometry {
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).sub(crownCenter);
    v.y += 0.45;
    if (v.lengthSq() < 1e-4) v.set(0, 1, 0);
    v.normalize();
    norm.setXYZ(i, v.x, v.y, v.z);
  }
  norm.needsUpdate = true;
  return geo;
}

function makeCurvedSprigPlane(width: number, height: number, bend = 0.14): THREE.BufferGeometry {
  const plane = new THREE.PlaneGeometry(width, height, 2, 2);
  const pos = plane.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const distSq = (x * x) / (width * width) + (y * y) / (height * height);
    pos.setZ(i, -distSq * bend * 3.0);
  }
  plane.computeVertexNormals();
  return normalizeForMerge(plane);
}

function makeLimbSegment(
  start: THREE.Vector3,
  end: THREE.Vector3,
  rBottom: number,
  rTop: number,
  radialSegments = 7
): THREE.BufferGeometry {
  const dir = new THREE.Vector3().subVectors(end, start);
  const len = dir.length();
  const cyl = new THREE.CylinderGeometry(rTop, rBottom, len, radialSegments, 1);
  cyl.translate(0, len * 0.5, 0);
  const quat = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.clone().normalize()
  );
  cyl.applyQuaternion(quat);
  cyl.translate(start.x, start.y, start.z);
  return normalizeForMerge(cyl);
}

function buildDeciduousWoodGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Root flare + lower trunk + upper trunk
  parts.push(
    makeLimbSegment(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.03, 0.55, 0.02), 0.24, 0.16, 9)
  );
  parts.push(
    makeLimbSegment(new THREE.Vector3(0.03, 0.52, 0.02), new THREE.Vector3(-0.04, 1.95, 0.03), 0.16, 0.11, 8)
  );

  // 5 organic primary limbs radiating from crown fork
  const fork = new THREE.Vector3(-0.03, 1.85, 0.02);
  const limbTargets = [
    new THREE.Vector3(0.75, 3.05, 0.45),
    new THREE.Vector3(-0.82, 2.95, 0.55),
    new THREE.Vector3(0.62, 3.15, -0.72),
    new THREE.Vector3(-0.68, 3.0, -0.68),
    new THREE.Vector3(0.05, 3.55, 0.06),
  ];

  limbTargets.forEach((tip, i) => {
    parts.push(makeLimbSegment(fork, tip, 0.085, 0.042, 6));
    const mid = new THREE.Vector3().lerpVectors(fork, tip, 0.58);
    const subA = tip.clone().add(
      new THREE.Vector3(
        (hash1(i * 3 + 1) - 0.5) * 0.9,
        0.55 + hash1(i * 3 + 2) * 0.35,
        (hash1(i * 3 + 3) - 0.5) * 0.9
      )
    );
    const subB = mid.clone().add(
      new THREE.Vector3(
        (hash1(i * 5 + 4) - 0.5) * 1.1,
        0.5 + hash1(i * 5 + 5) * 0.3,
        (hash1(i * 5 + 6) - 0.5) * 1.1
      )
    );
    parts.push(makeLimbSegment(tip, subA, 0.042, 0.018, 5));
    parts.push(makeLimbSegment(mid, subB, 0.046, 0.018, 5));
  });

  return mergeGeometries(parts, false)!;
}

function buildDeciduousFoliageGeometry(): THREE.BufferGeometry {
  const cards: THREE.BufferGeometry[] = [];
  const crownCenter = new THREE.Vector3(0, 3.35, 0);

  // 54 curved botanical leaf-sprig cards distributed in an asymmetric natural canopy
  const count = 54;
  for (let i = 0; i < count; i++) {
    const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;

    const rScale = 0.72 + hash1(i + 10) * 0.78;
    const rx = 1.48 * rScale;
    const ry = 1.12 * rScale;
    const rz = 1.42 * rScale;

    const px = crownCenter.x + Math.sin(phi) * Math.cos(theta) * rx;
    const py = crownCenter.y + Math.cos(phi) * ry * 0.88;
    const pz = crownCenter.z + Math.sin(phi) * Math.sin(theta) * rz;

    const card = makeCurvedSprigPlane(1.18 + hash1(i + 20) * 0.36, 1.18 + hash1(i + 30) * 0.36, 0.16);
    card.rotateX((hash1(i + 40) - 0.5) * 1.1);
    card.rotateY(theta + (hash1(i + 50) - 0.5) * 1.2);
    card.rotateZ((hash1(i + 60) - 0.5) * 0.8);
    card.translate(px, py, pz);
    cards.push(card);
  }

  const merged = mergeGeometries(cards, false)!;
  return applyCrownNormals(merged, crownCenter);
}

function buildConiferWoodGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  parts.push(
    makeLimbSegment(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.7, 0), 0.17, 0.12, 8)
  );
  parts.push(
    makeLimbSegment(new THREE.Vector3(0, 0.65, 0), new THREE.Vector3(0.02, 4.4, -0.02), 0.12, 0.025, 7)
  );
  return mergeGeometries(parts, false)!;
}

function buildConiferFoliageGeometry(): THREE.BufferGeometry {
  const cards: THREE.BufferGeometry[] = [];
  const crownCenter = new THREE.Vector3(0, 2.75, 0);

  // 7 organic tiered bough whorls (zero primitive cones)
  const tiers = [
    { y: 1.35, radius: 0.92, cardW: 1.05, count: 8, tilt: 0.68 },
    { y: 1.85, radius: 0.84, cardW: 0.98, count: 8, tilt: 0.64 },
    { y: 2.38, radius: 0.74, cardW: 0.90, count: 7, tilt: 0.60 },
    { y: 2.90, radius: 0.62, cardW: 0.82, count: 7, tilt: 0.55 },
    { y: 3.42, radius: 0.48, cardW: 0.72, count: 6, tilt: 0.48 },
    { y: 3.92, radius: 0.34, cardW: 0.62, count: 5, tilt: 0.40 },
    { y: 4.38, radius: 0.16, cardW: 0.50, count: 4, tilt: 0.25 },
  ];

  tiers.forEach((tier, tIdx) => {
    for (let j = 0; j < tier.count; j++) {
      const ang = (j / tier.count) * Math.PI * 2 + tIdx * 0.45;
      const card = makeCurvedSprigPlane(tier.cardW, tier.cardW * 1.15, 0.12);
      // Tilt outward and gently droop downward like real evergreen boughs
      card.rotateX(Math.PI * 0.5 - tier.tilt);
      card.rotateY(ang);
      card.translate(
        Math.sin(ang) * tier.radius * 0.55,
        tier.y + (hash1(tIdx * 11 + j) - 0.5) * 0.1,
        Math.cos(ang) * tier.radius * 0.55
      );
      cards.push(card);
    }
  });

  const merged = mergeGeometries(cards, false)!;
  return applyCrownNormals(merged, crownCenter);
}

function buildShrubFoliageGeometry(): THREE.BufferGeometry {
  const cards: THREE.BufferGeometry[] = [];
  const center = new THREE.Vector3(0, 0.32, 0);
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    const card = makeCurvedSprigPlane(0.62, 0.58, 0.08);
    card.rotateX((hash1(i + 71) - 0.5) * 0.7);
    card.rotateY(ang + hash1(i + 73) * 0.5);
    card.translate(
      Math.cos(ang) * 0.14,
      0.28 + (i % 3) * 0.08,
      Math.sin(ang) * 0.14
    );
    cards.push(card);
  }
  const merged = mergeGeometries(cards, false)!;
  return applyCrownNormals(merged, center);
}

function generateShrubPositions(): { x: number; y: number; z: number; scale: number; rotY: number }[] {
  const list: { x: number; y: number; z: number; scale: number; rotY: number }[] = [];
  let idx = 0;
  const pushRow = (x0: number, z0: number, x1: number, z1: number, step: number) => {
    const dist = Math.hypot(x1 - x0, z1 - z0);
    const count = Math.max(2, Math.round(dist / step));
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const jitterX = (hash1(idx * 3 + 1) - 0.5) * 0.12;
      const jitterZ = (hash1(idx * 3 + 2) - 0.5) * 0.12;
      list.push({
        x: x0 + (x1 - x0) * t + jitterX,
        y: 0.08,
        z: z0 + (z1 - z0) * t + jitterZ,
        scale: 0.85 + hash1(idx * 3 + 3) * 0.35,
        rotY: hash1(idx * 5 + 4) * Math.PI * 2,
      });
      idx++;
    }
  };

  // Building base & perimeter hedge lines (dense continuous organic shrubs)
  pushRow(-10.4, 5.2, -1.2, 5.2, 0.45);
  pushRow(-11.55, 4.4, -11.55, -13.2, 0.45);
  pushRow(-13.1, 6.4, -13.1, -15.4, 0.50);
  pushRow(-12.6, -15.9, 12.6, -15.9, 0.50);
  pushRow(13.1, -15.4, 13.1, 6.2, 0.50);
  return list;
}

interface RealisticTreesProps {
  timeOfDay: TimeOfDay;
  quality: QualityTier;
}

export function RealisticTrees({ timeOfDay, quality }: RealisticTreesProps) {
  const barkTex = useMemo(() => getBarkTextures(), []);
  const deciduousLeafTex = useMemo(() => getDeciduousBranchTexture(), []);
  const pineBoughTex = useMemo(() => getPineBoughTexture(), []);
  const softShadowTex = useMemo(() => getSoftShadowTexture(), []);

  const deciduousWoodGeo = useMemo(() => buildDeciduousWoodGeometry(), []);
  const deciduousFoliageGeo = useMemo(() => buildDeciduousFoliageGeometry(), []);
  const coniferWoodGeo = useMemo(() => buildConiferWoodGeometry(), []);
  const coniferFoliageGeo = useMemo(() => buildConiferFoliageGeometry(), []);
  const shrubGeo = useMemo(() => buildShrubFoliageGeometry(), []);

  const decWoodRef = useRef<THREE.InstancedMesh>(null);
  const decLeafRef = useRef<THREE.InstancedMesh>(null);
  const conWoodRef = useRef<THREE.InstancedMesh>(null);
  const conLeafRef = useRef<THREE.InstancedMesh>(null);
  const shrubRef = useRef<THREE.InstancedMesh>(null);

  const deciduousTrees = useMemo(
    () => TREE_PLACEMENTS.filter((t) => t.kind === 'deciduous'),
    []
  );
  const coniferTrees = useMemo(
    () => TREE_PLACEMENTS.filter((t) => t.kind === 'conifer'),
    []
  );
  const shrubs = useMemo(() => {
    const all = generateShrubPositions();
    return quality === 'high' ? all : all.filter((_, i) => i % 2 === 0);
  }, [quality]);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const colorHelper = useMemo(() => new THREE.Color(), []);

  useLayoutEffect(() => {
    deciduousTrees.forEach((tree, idx) => {
      dummy.position.set(tree.x, 0, tree.z);
      dummy.rotation.set(0, tree.rotY, 0);
      dummy.scale.setScalar(tree.scale);
      dummy.updateMatrix();
      decWoodRef.current?.setMatrixAt(idx, dummy.matrix);
      decLeafRef.current?.setMatrixAt(idx, dummy.matrix);

      // Subtle warm-green to rich-olive natural canopy variation
      colorHelper.setHSL(0.26 + (idx % 5) * 0.014, 0.35, 0.85 + (idx % 3) * 0.06);
      decLeafRef.current?.setColorAt(idx, colorHelper);
    });
    if (decWoodRef.current) decWoodRef.current.instanceMatrix.needsUpdate = true;
    if (decLeafRef.current) {
      decLeafRef.current.instanceMatrix.needsUpdate = true;
      if (decLeafRef.current.instanceColor) decLeafRef.current.instanceColor.needsUpdate = true;
    }

    coniferTrees.forEach((tree, idx) => {
      dummy.position.set(tree.x, 0, tree.z);
      dummy.rotation.set(0, tree.rotY, 0);
      dummy.scale.setScalar(tree.scale);
      dummy.updateMatrix();
      conWoodRef.current?.setMatrixAt(idx, dummy.matrix);
      conLeafRef.current?.setMatrixAt(idx, dummy.matrix);

      colorHelper.setHSL(0.32 + (idx % 4) * 0.012, 0.32, 0.82 + (idx % 3) * 0.06);
      conLeafRef.current?.setColorAt(idx, colorHelper);
    });
    if (conWoodRef.current) conWoodRef.current.instanceMatrix.needsUpdate = true;
    if (conLeafRef.current) {
      conLeafRef.current.instanceMatrix.needsUpdate = true;
      if (conLeafRef.current.instanceColor) conLeafRef.current.instanceColor.needsUpdate = true;
    }

    shrubs.forEach((s, idx) => {
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set(0, s.rotY, 0);
      dummy.scale.setScalar(s.scale);
      dummy.updateMatrix();
      shrubRef.current?.setMatrixAt(idx, dummy.matrix);

      colorHelper.setHSL(0.27 + (idx % 4) * 0.015, 0.36, 0.72 + (idx % 3) * 0.07);
      shrubRef.current?.setColorAt(idx, colorHelper);
    });
    if (shrubRef.current) {
      shrubRef.current.instanceMatrix.needsUpdate = true;
      if (shrubRef.current.instanceColor) shrubRef.current.instanceColor.needsUpdate = true;
    }
  }, [deciduousTrees, coniferTrees, shrubs, dummy, colorHelper]);

  useFrame((state) => {
    const time = state.clock.elapsedTime;
    deciduousTrees.forEach((tree, idx) => {
      const swayX = Math.sin(time * 1.1 + tree.phase) * 0.018;
      const swayZ = Math.cos(time * 0.9 + tree.phase) * 0.015;
      dummy.position.set(tree.x, 0, tree.z);
      dummy.rotation.set(swayX, tree.rotY, swayZ);
      dummy.scale.setScalar(tree.scale);
      dummy.updateMatrix();
      decLeafRef.current?.setMatrixAt(idx, dummy.matrix);
    });
    if (decLeafRef.current) decLeafRef.current.instanceMatrix.needsUpdate = true;

    coniferTrees.forEach((tree, idx) => {
      const swayX = Math.sin(time * 1.0 + tree.phase) * 0.014;
      const swayZ = Math.cos(time * 0.82 + tree.phase) * 0.011;
      dummy.position.set(tree.x, 0, tree.z);
      dummy.rotation.set(swayX, tree.rotY, swayZ);
      dummy.scale.setScalar(tree.scale);
      dummy.updateMatrix();
      conLeafRef.current?.setMatrixAt(idx, dummy.matrix);
    });
    if (conLeafRef.current) conLeafRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <group name="realistic-botanical-trees">
      {/* Deciduous Bark Trunks & Forked Branches */}
      <instancedMesh
        ref={decWoodRef}
        args={[deciduousWoodGeo, undefined, deciduousTrees.length]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          map={barkTex.map}
          bumpMap={barkTex.bumpMap}
          bumpScale={0.04}
          roughnessMap={barkTex.roughnessMap}
          roughness={0.92}
        />
      </instancedMesh>

      {/* Deciduous Multi-Sprig Botanical Canopies */}
      <instancedMesh
        ref={decLeafRef}
        args={[deciduousFoliageGeo, undefined, deciduousTrees.length]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          map={deciduousLeafTex}
          alphaTest={0.38}
          roughness={0.82}
          side={THREE.DoubleSide}
        />
      </instancedMesh>

      {/* Conifer Bark Trunks */}
      <instancedMesh
        ref={conWoodRef}
        args={[coniferWoodGeo, undefined, coniferTrees.length]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          map={barkTex.map}
          bumpMap={barkTex.bumpMap}
          bumpScale={0.04}
          roughness={0.92}
        />
      </instancedMesh>

      {/* Conifer Tiered Pine-Bough Canopies */}
      <instancedMesh
        ref={conLeafRef}
        args={[coniferFoliageGeo, undefined, coniferTrees.length]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          map={pineBoughTex}
          alphaTest={0.36}
          roughness={0.84}
          side={THREE.DoubleSide}
        />
      </instancedMesh>

      {/* Organic Clustered Perimeter Shrubs */}
      <instancedMesh
        ref={shrubRef}
        args={[shrubGeo, undefined, shrubs.length]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          map={deciduousLeafTex}
          alphaTest={0.38}
          roughness={0.86}
          side={THREE.DoubleSide}
        />
      </instancedMesh>

      {/* Soft Contact Shadows beneath Trees */}
      {TREE_PLACEMENTS.map((tree, idx) => (
        <mesh
          key={`tshad-${idx}`}
          position={[tree.x, 0.02, tree.z]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <planeGeometry args={[3.6 * tree.scale, 3.6 * tree.scale]} />
          <meshBasicMaterial
            map={softShadowTex}
            transparent
            opacity={timeOfDay === 'night' ? 0.18 : 0.44}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}
