import { useEffect } from 'react';
import * as THREE from 'three';
import { ThreeEvent } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { SelectableZoneId } from '../types';

interface CustomBuildingGLBProps {
  url: string;
  onSelectZone: (id: SelectableZoneId) => void;
}

/**
 * Drop-in loader for a Blender-exported, UV2 AO-baked & Draco/WebP-compressed GLB.
 * Once your final building GLB is ready in /public/models/building_opt.glb,
 * swap <SolarBuilding /> with <CustomBuildingGLB url="/models/building_opt.glb" />.
 *
 * Expected Blender object naming convention:
 * - solar_array_main  -> maps to 'solar-main'
 * - solar_array_rear  -> maps to 'solar-rear'
 * - building_piloti   -> maps to 'piloti-parking'
 * - building_main     -> maps to 'building-main'
 */
export function CustomBuildingGLB({ url, onSelectZone }: CustomBuildingGLBProps) {
  const { scene } = useGLTF(url);

  useEffect(() => {
    scene.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      obj.castShadow = true;
      obj.receiveShadow = true;

      const mat = obj.material as THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial;
      if (!mat) return;

      // Ensure Blender baked UV2 AO map works smoothly if present
      if (mat.aoMap) {
        mat.aoMapIntensity = 0.85;
      }

      // Upgrade solar panel material automatically if named solar_array_*
      if (obj.name.startsWith('solar_array')) {
        obj.material = new THREE.MeshPhysicalMaterial({
          map: mat.map,
          normalMap: mat.normalMap,
          roughnessMap: mat.roughnessMap,
          color: '#0e1e38',
          roughness: 0.16,
          metalness: 0.25,
          clearcoat: 1.0,
          clearcoatRoughness: 0.04,
          envMapIntensity: 1.75,
        });
      }
    });
  }, [scene]);

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const name = e.object.name.toLowerCase();
    if (name.includes('solar_array_main')) onSelectZone('solar-main');
    else if (name.includes('solar_array_rear')) onSelectZone('solar-rear');
    else if (name.includes('piloti')) onSelectZone('piloti-parking');
    else onSelectZone('building-main');
  };

  return <primitive object={scene} onClick={handleClick} />;
}
