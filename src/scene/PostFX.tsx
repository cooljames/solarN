import { EffectComposer, Bloom, Vignette, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { QualityTier } from '../types';

interface PostFXProps {
  quality: QualityTier;
}

export function PostFX({ quality }: PostFXProps) {
  if (quality === 'low') {
    return null;
  }

  return (
    <EffectComposer multisampling={4}>
      <Bloom
        mipmapBlur
        luminanceThreshold={1.05}
        intensity={0.42}
        radius={0.62}
      />
      <Vignette eskil={false} offset={0.34} darkness={0.24} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  );
}
