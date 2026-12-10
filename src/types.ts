export type TimeOfDay = 'day' | 'sunset' | 'night';

export type CameraPreset = 'aerial' | 'roof' | 'pedestrian' | 'piloti';

export type QualityMode = 'auto' | 'high' | 'low';
export type QualityTier = 'high' | 'low';

export type SelectableZoneId =
  | 'solar-main'
  | 'solar-rear'
  | 'building-main'
  | 'piloti-parking';

export interface TimePresetConfig {
  id: TimeOfDay;
  label: string;
  sunPosition: [number, number, number];
  sunColor: string;
  sunIntensity: number;
  ambientColor: string;
  ambientIntensity: number;
  hemiSkyColor: string;
  hemiGroundColor: string;
  hemiIntensity: number;
  fogColor: string;
  fogDensity: number;
  skyZenith: string;
  skyHorizon: string;
  skyGround: string;
  sunDiscColor: string;
  exposure: number;
  nightFactor: number;
  envIntensity: number;
}

export const TIME_PRESETS: Record<TimeOfDay, TimePresetConfig> = {
  day: {
    id: 'day',
    label: '낮 (맑은 오후)',
    sunPosition: [36, 44, 28],
    sunColor: '#fff5e4',
    sunIntensity: 3.1,
    ambientColor: '#dce8f8',
    ambientIntensity: 0.25,
    hemiSkyColor: '#90bfe8',
    hemiGroundColor: '#525b47',
    hemiIntensity: 0.72,
    fogColor: '#c9dbee',
    fogDensity: 0.0052,
    skyZenith: '#2c6eb5',
    skyHorizon: '#c5dcf0',
    skyGround: '#6c7762',
    sunDiscColor: '#fffbe8',
    exposure: 1.02,
    nightFactor: 0.0,
    envIntensity: 0.95,
  },
  sunset: {
    id: 'sunset',
    label: '노을 (골든아워)',
    sunPosition: [-44, 13, 30],
    sunColor: '#ff964f',
    sunIntensity: 3.4,
    ambientColor: '#695c7c',
    ambientIntensity: 0.22,
    hemiSkyColor: '#e88b6b',
    hemiGroundColor: '#36333d',
    hemiIntensity: 0.58,
    fogColor: '#d99672',
    fogDensity: 0.0068,
    skyZenith: '#283d6b',
    skyHorizon: '#ef9c6b',
    skyGround: '#433834',
    sunDiscColor: '#ffd4a0',
    exposure: 1.05,
    nightFactor: 0.48,
    envIntensity: 0.88,
  },
  night: {
    id: 'night',
    label: '야간 (블루아워)',
    sunPosition: [-25, 22, -32],
    sunColor: '#7ca2dc',
    sunIntensity: 0.65,
    ambientColor: '#1b263d',
    ambientIntensity: 0.3,
    hemiSkyColor: '#253960',
    hemiGroundColor: '#12161d',
    hemiIntensity: 0.42,
    fogColor: '#121c30',
    fogDensity: 0.0078,
    skyZenith: '#070d1b',
    skyHorizon: '#162542',
    skyGround: '#0a0e17',
    sunDiscColor: '#bfd4f5',
    exposure: 1.12,
    nightFactor: 1.0,
    envIntensity: 0.42,
  },
};

export interface CameraPresetConfig {
  id: CameraPreset;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export const CAMERA_PRESETS: Record<CameraPreset, CameraPresetConfig> = {
  aerial: {
    id: 'aerial',
    label: '항공 조감',
    position: [26, 17.5, 27],
    target: [-1, 3.6, -2.2],
  },
  roof: {
    id: 'roof',
    label: '지붕 태양광',
    position: [13.5, 13.8, 13.0],
    target: [-0.5, 8.2, -1.5],
  },
  pedestrian: {
    id: 'pedestrian',
    label: '보행자 시점',
    position: [17.0, 2.2, 16.5],
    target: [-1.5, 4.2, -0.5],
  },
  piloti: {
    id: 'piloti',
    label: '필로티 주차장',
    position: [13.8, 2.7, 9.6],
    target: [4.2, 2.0, -0.5],
  },
};

export interface ZoneMetadata {
  id: SelectableZoneId;
  title: string;
  subtitle: string;
  category: 'solar' | 'building' | 'parking';
  capacityKw: number;
  moduleCount?: number;
  tiltInfo: string;
  efficiencyPct: number;
  dailyYieldKwh: number;
  co2SavedKg: number;
  statusText: string;
  description: string;
}

export const ZONE_INFO: Record<SelectableZoneId, ZoneMetadata> = {
  'solar-main': {
    id: 'solar-main',
    title: '전면 곡면 태양광 어레이 (A동)',
    subtitle: '단결정 양면형 BIPV 아치형 캐노피',
    category: 'solar',
    capacityKw: 48.6,
    moduleCount: 90,
    tiltInfo: '곡률 14°~28° 아치 트러스',
    efficiencyPct: 21.8,
    dailyYieldKwh: 194.4,
    co2SavedKg: 89.2,
    statusText: '정상 발전 중',
    description:
      '전면 2층 옥상 위 아연도금 아치 트러스에 설치된 주력 태양광 어레이입니다. 강화 저철분 유리 코팅(clearcoat)으로 직사광과 확산광을 동시에 집광합니다.',
  },
  'solar-rear': {
    id: 'solar-rear',
    title: '후면 곡면 태양광 어레이 (B동)',
    subtitle: '고효율 단결정 아치형 보조 어레이',
    category: 'solar',
    capacityKw: 24.3,
    moduleCount: 45,
    tiltInfo: '곡률 16°~26° 아치 트러스',
    efficiencyPct: 21.4,
    dailyYieldKwh: 96.8,
    co2SavedKg: 44.4,
    statusText: '정상 발전 중',
    description:
      '후면 날개 옥상에 배치된 보조 태양광 설비로, 오전/오후 음영 간섭을 최소화하도록 전면 어레이와 간격을 두어 설계되었습니다.',
  },
  'building-main': {
    id: 'building-main',
    title: '본관 2층 사무동 및 1층 로비',
    subtitle: '적벽돌 조적 외벽 + 로이 복층 유리',
    category: 'building',
    capacityKw: 72.9,
    tiltInfo: '연면적 약 410㎡ · 2층 L자형',
    efficiencyPct: 96.2,
    dailyYieldKwh: 291.2,
    co2SavedKg: 133.6,
    statusText: '자급률 118% 달성',
    description:
      '2층 치장 적벽돌과 1층 화이트 스타코 마감, 고단열 알루미늄 커튼월 창호로 구성된 복합 건물입니다. 야간에는 실내 LED 조명이 자동 점등됩니다.',
  },
  'piloti-parking': {
    id: 'piloti-parking',
    title: '1층 필로티 주차장 & EV 충전존',
    subtitle: '태양광 직결 완속/급속 충전 베이 4면',
    category: 'parking',
    capacityKw: 22.0,
    tiltInfo: '주차 4면 · 7kW/11kW EV 충전기',
    efficiencyPct: 94.5,
    dailyYieldKwh: 64.0,
    co2SavedKg: 29.4,
    statusText: '2대 충전 대기 / 정상',
    description:
      '지붕 태양광과 연계된 필로티 하부 주차 공간입니다. 천장 매입형 LED 조명과 차량 멈춤턱, 벽부형 전기차 충전기가 배치되어 있습니다.',
  },
};

export function getLiveOutputKw(zone: ZoneMetadata, timeOfDay: TimeOfDay): {
  outputKw: number;
  irradiance: number;
  stateLabel: string;
} {
  if (zone.category === 'solar') {
    if (timeOfDay === 'day') {
      return {
        outputKw: Number((zone.capacityKw * 0.84).toFixed(1)),
        irradiance: 890,
        stateLabel: '최대 발전 구간',
      };
    }
    if (timeOfDay === 'sunset') {
      return {
        outputKw: Number((zone.capacityKw * 0.27).toFixed(1)),
        irradiance: 265,
        stateLabel: '일몰 저출력 구간',
      };
    }
    return {
      outputKw: 0.0,
      irradiance: 0,
      stateLabel: '야간 대기 모드 (ESS 방전)',
    };
  }

  if (zone.category === 'building') {
    if (timeOfDay === 'day') {
      return {
        outputKw: Number((zone.capacityKw * 0.84).toFixed(1)),
        irradiance: 890,
        stateLabel: '총합 발전 잉여 전력 송전 중',
      };
    }
    if (timeOfDay === 'sunset') {
      return {
        outputKw: Number((zone.capacityKw * 0.27).toFixed(1)),
        irradiance: 265,
        stateLabel: '조명 점등 · ESS 연계 운전',
      };
    }
    return {
      outputKw: 4.8,
      irradiance: 0,
      stateLabel: '야간 조명/보안 전력 공급 중',
    };
  }

  // piloti-parking
  if (timeOfDay === 'day') {
    return { outputKw: 11.4, irradiance: 890, stateLabel: '태양광 직결 EV 충전 중' };
  }
  if (timeOfDay === 'sunset') {
    return { outputKw: 7.2, irradiance: 265, stateLabel: '필로티 LED 점등 · 충전 중' };
  }
  return { outputKw: 3.6, irradiance: 0, stateLabel: '야간 보안등 · 심야 충전 대기' };
}
