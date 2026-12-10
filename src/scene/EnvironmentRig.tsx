import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import { QualityTier, TIME_PRESETS, TimeOfDay } from '../types';
import { createSkyDomeMaterial } from './shaders';

interface EnvironmentRigProps {
  timeOfDay: TimeOfDay;
  quality: QualityTier;
}

export function EnvironmentRig({ timeOfDay, quality }: EnvironmentRigProps) {
  const { gl, scene } = useThree();
  const sunRef = useRef<THREE.DirectionalLight>(null);
  const ambientRef = useRef<THREE.AmbientLight>(null);
  const hemiRef = useRef<THREE.HemisphereLight>(null);
  const fogRef = useRef<THREE.FogExp2>(null);

  const skyMaterial = useMemo(() => createSkyDomeMaterial(), []);

  const targetSunPos = useMemo(() => new THREE.Vector3(), []);
  const targetSunCol = useMemo(() => new THREE.Color(), []);
  const targetAmbientCol = useMemo(() => new THREE.Color(), []);
  const targetHemiSky = useMemo(() => new THREE.Color(), []);
  const targetHemiGround = useMemo(() => new THREE.Color(), []);
  const targetFogCol = useMemo(() => new THREE.Color(), []);
  const targetZenith = useMemo(() => new THREE.Color(), []);
  const targetHorizon = useMemo(() => new THREE.Color(), []);
  const targetGround = useMemo(() => new THREE.Color(), []);
  const targetSunDisc = useMemo(() => new THREE.Color(), []);

  useFrame((state, delta) => {
    const preset = TIME_PRESETS[timeOfDay];
    const t = Math.min(1, delta * 3.2);

    skyMaterial.uniforms.uTime.value = state.clock.elapsedTime;

    targetSunPos.set(...preset.sunPosition);
    targetSunCol.set(preset.sunColor);
    targetAmbientCol.set(preset.ambientColor);
    targetHemiSky.set(preset.hemiSkyColor);
    targetHemiGround.set(preset.hemiGroundColor);
    targetFogCol.set(preset.fogColor);
    targetZenith.set(preset.skyZenith);
    targetHorizon.set(preset.skyHorizon);
    targetGround.set(preset.skyGround);
    targetSunDisc.set(preset.sunDiscColor);

    if (sunRef.current) {
      sunRef.current.position.lerp(targetSunPos, t);
      sunRef.current.color.lerp(targetSunCol, t);
      sunRef.current.intensity = THREE.MathUtils.lerp(
        sunRef.current.intensity,
        preset.sunIntensity,
        t
      );
      skyMaterial.uniforms.uSunDir.value
        .copy(sunRef.current.position)
        .normalize();
    }

    if (ambientRef.current) {
      ambientRef.current.color.lerp(targetAmbientCol, t);
      ambientRef.current.intensity = THREE.MathUtils.lerp(
        ambientRef.current.intensity,
        preset.ambientIntensity,
        t
      );
    }

    if (hemiRef.current) {
      hemiRef.current.color.lerp(targetHemiSky, t);
      hemiRef.current.groundColor.lerp(targetHemiGround, t);
      hemiRef.current.intensity = THREE.MathUtils.lerp(
        hemiRef.current.intensity,
        preset.hemiIntensity,
        t
      );
    }

    if (fogRef.current) {
      fogRef.current.color.lerp(targetFogCol, t);
      fogRef.current.density = THREE.MathUtils.lerp(
        fogRef.current.density,
        preset.fogDensity,
        t
      );
    }

    scene.background = fogRef.current ? fogRef.current.color : targetFogCol;
    gl.toneMappingExposure = THREE.MathUtils.lerp(
      gl.toneMappingExposure,
      preset.exposure,
      t
    );

    skyMaterial.uniforms.uZenithColor.value.lerp(targetZenith, t);
    skyMaterial.uniforms.uHorizonColor.value.lerp(targetHorizon, t);
    skyMaterial.uniforms.uGroundColor.value.lerp(targetGround, t);
    skyMaterial.uniforms.uSunDiscColor.value.lerp(targetSunDisc, t);
    skyMaterial.uniforms.uNightFactor.value = THREE.MathUtils.lerp(
      skyMaterial.uniforms.uNightFactor.value,
      preset.nightFactor,
      t
    );
  });

  const preset = TIME_PRESETS[timeOfDay];
  const shadowSize = quality === 'high' ? 2048 : 1024;

  return (
    <>
      <fogExp2 ref={fogRef} attach="fog" args={[preset.fogColor, preset.fogDensity]} />

      {/* Atmospheric Sky Dome */}
      <mesh material={skyMaterial} scale={240} frustumCulled={false}>
        <sphereGeometry args={[1, 40, 24]} />
      </mesh>

      {/* Primary Key Light (Sun / Moon) */}
      <directionalLight
        ref={sunRef}
        position={preset.sunPosition}
        intensity={preset.sunIntensity}
        color={preset.sunColor}
        castShadow
        shadow-mapSize-width={shadowSize}
        shadow-mapSize-height={shadowSize}
        shadow-camera-near={5}
        shadow-camera-far={130}
        shadow-camera-left={-30}
        shadow-camera-right={30}
        shadow-camera-top={30}
        shadow-camera-bottom={-30}
        shadow-bias={-0.0004}
        shadow-normalBias={0.035}
      />

      {/* Sky-Ground Bounce */}
      <hemisphereLight
        ref={hemiRef}
        args={[preset.hemiSkyColor, preset.hemiGroundColor, preset.hemiIntensity]}
      />
      <ambientLight ref={ambientRef} color={preset.ambientColor} intensity={preset.ambientIntensity} />

      {/* Local Procedural IBL Environment (Zero network dependency) */}
      <Environment key={timeOfDay} resolution={256} frames={1} environmentIntensity={preset.envIntensity}>
        {/* Sky Zenith Dome */}
        <Lightformer
          form="circle"
          intensity={timeOfDay === 'night' ? 0.5 : 2.2}
          color={preset.skyZenith}
          scale={45}
          position={[0, 22, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        {/* Horizon Glow Band */}
        <Lightformer
          form="ring"
          intensity={timeOfDay === 'sunset' ? 2.6 : timeOfDay === 'night' ? 0.35 : 1.3}
          color={preset.skyHorizon}
          scale={50}
          position={[0, 4, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        {/* Sun Highlight Strip for Solar Panel & Glass Specular */}
        <Lightformer
          form="circle"
          intensity={timeOfDay === 'night' ? 0.8 : timeOfDay === 'sunset' ? 7.5 : 5.5}
          color={preset.sunDiscColor}
          scale={8}
          position={preset.sunPosition}
        />
        {/* Warm Ground Bounce */}
        <Lightformer
          form="rect"
          intensity={timeOfDay === 'night' ? 0.15 : 0.7}
          color={preset.skyGround}
          scale={[60, 60, 1]}
          position={[0, -10, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        />
      </Environment>
    </>
  );
}
