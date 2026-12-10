import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CameraControls } from '@react-three/drei';
import type CameraControlsImpl from 'camera-controls';
import { CAMERA_PRESETS, CameraPreset } from '../types';

interface CameraRigProps {
  preset: CameraPreset;
  presetVersion: number;
  autoRotate: boolean;
}

export function CameraRig({ preset, presetVersion, autoRotate }: CameraRigProps) {
  const controlsRef = useRef<CameraControlsImpl>(null);

  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    const cfg = CAMERA_PRESETS[preset];
    controls.setLookAt(
      cfg.position[0],
      cfg.position[1],
      cfg.position[2],
      cfg.target[0],
      cfg.target[1],
      cfg.target[2],
      true
    );
  }, [preset, presetVersion]);

  useFrame((_, delta) => {
    if (!autoRotate || !controlsRef.current) return;
    controlsRef.current.rotate(delta * 0.14, 0, false);
  });

  return (
    <CameraControls
      ref={controlsRef}
      makeDefault
      smoothTime={0.65}
      minDistance={6}
      maxDistance={78}
      minPolarAngle={0.18}
      maxPolarAngle={Math.PI / 2 - 0.04}
      truckSpeed={1.2}
      dollySpeed={0.9}
    />
  );
}
