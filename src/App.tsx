import { Suspense, useCallback, useState } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import {
  CameraPreset,
  QualityMode,
  QualityTier,
  SelectableZoneId,
  TimeOfDay,
} from './types';
import { EnvironmentRig } from './scene/EnvironmentRig';
import { SolarBuilding } from './scene/SolarBuilding';
import { SiteAndEnvironment } from './scene/SiteAndEnvironment';
import { TrafficSystem } from './scene/TrafficSystem';
import { CameraRig } from './scene/CameraRig';
import { PostFX } from './scene/PostFX';
import { HudOverlay } from './components/HudOverlay';

function isLikelyMobile(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerWidth < 768;
}

export default function App() {
  // Sunset/Golden Hour defaults to showcase rich glass/solar highlights & lighting depth
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('sunset');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('aerial');
  const [presetVersion, setPresetVersion] = useState(0);
  const [autoRotate, setAutoRotate] = useState(false);
  const [selectedZone, setSelectedZone] = useState<SelectableZoneId | null>('solar-main');

  const [qualityMode, setQualityMode] = useState<QualityMode>('auto');
  const [autoQuality, setAutoQuality] = useState<QualityTier>(() =>
    isLikelyMobile() ? 'low' : 'high'
  );
  const [dpr, setDpr] = useState<[number, number]>(() =>
    isLikelyMobile() ? [1, 1.25] : [1, 1.75]
  );

  const activeQuality: QualityTier =
    qualityMode === 'auto' ? autoQuality : qualityMode;

  const handleSelectCamera = useCallback((p: CameraPreset) => {
    setCameraPreset(p);
    setPresetVersion((v) => v + 1);
    setAutoRotate(false);
  }, []);

  const handleCycleQuality = useCallback(() => {
    setQualityMode((prev) => {
      if (prev === 'auto') return 'high';
      if (prev === 'high') return 'low';
      return 'auto';
    });
  }, []);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-slate-950">
      <Canvas
        shadows
        dpr={dpr}
        camera={{ position: [26, 17.5, 27], fov: 42, near: 0.25, far: 320 }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
        }}
        onPointerMissed={() => setSelectedZone(null)}
      >
        <PerformanceMonitor
          onDecline={() => {
            if (qualityMode === 'auto') {
              setAutoQuality('low');
              setDpr([1, 1.2]);
            }
          }}
          onIncline={() => {
            if (qualityMode === 'auto' && !isLikelyMobile()) {
              setAutoQuality('high');
              setDpr([1, 1.75]);
            }
          }}
        />

        <Suspense fallback={null}>
          <EnvironmentRig timeOfDay={timeOfDay} quality={activeQuality} />
          <SiteAndEnvironment timeOfDay={timeOfDay} quality={activeQuality} />
          <SolarBuilding
            timeOfDay={timeOfDay}
            selectedZone={selectedZone}
            onSelectZone={(id) => setSelectedZone(id)}
          />
          <TrafficSystem timeOfDay={timeOfDay} />
          <CameraRig
            preset={cameraPreset}
            presetVersion={presetVersion}
            autoRotate={autoRotate}
          />
          <PostFX quality={activeQuality} />
        </Suspense>
      </Canvas>

      <HudOverlay
        timeOfDay={timeOfDay}
        onChangeTime={setTimeOfDay}
        cameraPreset={cameraPreset}
        onSelectCamera={handleSelectCamera}
        autoRotate={autoRotate}
        onToggleAutoRotate={() => setAutoRotate((v) => !v)}
        qualityMode={qualityMode}
        activeQuality={activeQuality}
        onCycleQuality={handleCycleQuality}
        selectedZone={selectedZone}
        onSelectZone={setSelectedZone}
      />
    </div>
  );
}
