import {
  Sun,
  Sunset,
  Moon,
  RotateCw,
  Camera,
  Zap,
  Building2,
  Car,
  X,
  Gauge,
  Sparkles,
  Leaf,
  Activity,
} from 'lucide-react';
import {
  CAMERA_PRESETS,
  CameraPreset,
  QualityMode,
  QualityTier,
  SelectableZoneId,
  TIME_PRESETS,
  TimeOfDay,
  ZONE_INFO,
  getLiveOutputKw,
} from '../types';

interface HudOverlayProps {
  timeOfDay: TimeOfDay;
  onChangeTime: (t: TimeOfDay) => void;
  cameraPreset: CameraPreset;
  onSelectCamera: (p: CameraPreset) => void;
  autoRotate: boolean;
  onToggleAutoRotate: () => void;
  qualityMode: QualityMode;
  activeQuality: QualityTier;
  onCycleQuality: () => void;
  selectedZone: SelectableZoneId | null;
  onSelectZone: (id: SelectableZoneId | null) => void;
}

export function HudOverlay({
  timeOfDay,
  onChangeTime,
  cameraPreset,
  onSelectCamera,
  autoRotate,
  onToggleAutoRotate,
  qualityMode,
  activeQuality,
  onCycleQuality,
  selectedZone,
  onSelectZone,
}: HudOverlayProps) {
  const zone = selectedZone ? ZONE_INFO[selectedZone] : null;
  const live = zone ? getLiveOutputKw(zone, timeOfDay) : null;

  const totalSolarKw =
    getLiveOutputKw(ZONE_INFO['solar-main'], timeOfDay).outputKw +
    getLiveOutputKw(ZONE_INFO['solar-rear'], timeOfDay).outputKw;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4 sm:p-5">
      {/* ==================== TOP BAR ==================== */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        {/* Top-Left Brand & Total Solar Status */}
        <div className="pointer-events-auto flex flex-col gap-2">
          <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-slate-950/70 px-4 py-2.5 shadow-2xl backdrop-blur-md">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/20 text-sky-300 ring-1 ring-sky-400/30">
              <Sun className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-semibold tracking-tight text-white sm:text-base">
                  지붕형 곡면 태양광 3D 실사 뷰어
                </h1>
                <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-medium text-emerald-300 ring-1 ring-emerald-400/30">
                  WebGL PBR
                </span>
              </div>
              <p className="text-[11px] text-slate-300/85">
                {TIME_PRESETS[timeOfDay].label} · 총 실시간 발전량{' '}
                <span className="font-semibold text-amber-300">
                  {totalSolarKw.toFixed(1)} kW
                </span>{' '}
                / 72.9 kWp
              </p>
            </div>
          </div>

          {/* Quick Zone Selector Chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'solar-main', label: 'A동 태양광', icon: Zap },
                { id: 'solar-rear', label: 'B동 태양광', icon: Zap },
                { id: 'building-main', label: '본관 건물', icon: Building2 },
                { id: 'piloti-parking', label: '필로티 주차', icon: Car },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = selectedZone === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectZone(active ? null : item.id)}
                  className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition backdrop-blur-md ${
                    active
                      ? 'border-sky-400/70 bg-sky-500/30 text-white shadow-lg shadow-sky-500/20'
                      : 'border-white/15 bg-slate-950/60 text-slate-200 hover:border-white/30 hover:bg-slate-900/80'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 text-sky-300" />
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Top-Right Time-of-Day, Rotation & Quality Controls */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          {/* Day / Sunset / Night Switcher */}
          <div className="flex items-center gap-1 rounded-2xl border border-white/15 bg-slate-950/70 p-1 shadow-xl backdrop-blur-md">
            {(
              [
                { id: 'day', label: '낮', icon: Sun },
                { id: 'sunset', label: '노을', icon: Sunset },
                { id: 'night', label: '야간', icon: Moon },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = timeOfDay === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeTime(item.id)}
                  className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                    active
                      ? 'bg-amber-400/25 text-amber-200 ring-1 ring-amber-300/40'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* 360 Turntable Toggle */}
          <button
            type="button"
            onClick={onToggleAutoRotate}
            className={`flex items-center gap-1.5 rounded-2xl border px-3 py-2 text-xs font-medium shadow-xl backdrop-blur-md transition ${
              autoRotate
                ? 'border-sky-400/50 bg-sky-500/25 text-sky-100'
                : 'border-white/15 bg-slate-950/70 text-slate-300 hover:bg-slate-900/85 hover:text-white'
            }`}
            title="360° 자동 회전 전환"
          >
            <RotateCw className={`h-3.5 w-3.5 ${autoRotate ? 'animate-spin' : ''}`} />
            360° 회전
          </button>

          {/* Quality Tier Toggle */}
          <button
            type="button"
            onClick={onCycleQuality}
            className="flex items-center gap-1.5 rounded-2xl border border-white/15 bg-slate-950/70 px-3 py-2 text-xs font-medium text-slate-200 shadow-xl backdrop-blur-md transition hover:bg-slate-900/85"
            title="렌더링 화질 전환 (자동 / 고화질 / 경량)"
          >
            <Gauge className="h-3.5 w-3.5 text-emerald-300" />
            {qualityMode === 'auto'
              ? `자동 (${activeQuality === 'high' ? '고화질' : '경량'})`
              : qualityMode === 'high'
                ? '고화질'
                : '경량 모드'}
          </button>
        </div>
      </div>

      {/* ==================== RIGHT FLOATING INSPECTOR CARD ==================== */}
      {zone && live && (
        <div className="pointer-events-auto my-auto ml-auto w-full max-w-xs rounded-2xl border border-white/15 bg-slate-950/80 p-4 text-slate-100 shadow-2xl backdrop-blur-xl">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="inline-flex items-center gap-1 rounded-md bg-sky-500/20 px-2 py-0.5 text-[10px] font-semibold text-sky-300 ring-1 ring-sky-400/30">
                <Sparkles className="h-3 w-3" />
                {zone.statusText}
              </span>
              <h2 className="mt-1.5 text-sm font-bold text-white">{zone.title}</h2>
              <p className="text-[11px] text-slate-400">{zone.subtitle}</p>
            </div>
            <button
              type="button"
              onClick={() => onSelectZone(null)}
              className="rounded-lg p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
              aria-label="정보 패널 닫기"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <p className="mt-2.5 text-xs leading-relaxed text-slate-300">{zone.description}</p>

          {/* Metrics Grid */}
          <div className="mt-3.5 grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
              <div className="flex items-center gap-1 text-[10px] text-slate-400">
                <Activity className="h-3 w-3 text-amber-300" />
                실시간 출력
              </div>
              <div className="mt-0.5 text-base font-bold text-amber-300">
                {live.outputKw.toFixed(1)} <span className="text-xs font-normal">kW</span>
              </div>
              <div className="text-[10px] text-slate-400">{live.stateLabel}</div>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
              <div className="flex items-center gap-1 text-[10px] text-slate-400">
                <Zap className="h-3 w-3 text-sky-300" />
                설비 용량
              </div>
              <div className="mt-0.5 text-base font-bold text-white">
                {zone.capacityKw} <span className="text-xs font-normal">kWp</span>
              </div>
              <div className="text-[10px] text-slate-400">
                {zone.moduleCount ? `${zone.moduleCount}매 모듈` : zone.tiltInfo}
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
              <div className="text-[10px] text-slate-400">금일 누적 발전</div>
              <div className="mt-0.5 text-sm font-semibold text-slate-100">
                {zone.dailyYieldKwh} kWh
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
              <div className="flex items-center gap-1 text-[10px] text-slate-400">
                <Leaf className="h-3 w-3 text-emerald-400" />
                CO₂ 절감
              </div>
              <div className="mt-0.5 text-sm font-semibold text-emerald-300">
                {zone.co2SavedKg} kg
              </div>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5 text-[11px] text-slate-400">
            <span>일사량: {live.irradiance} W/m²</span>
            <span>효율: {zone.efficiencyPct}%</span>
          </div>
        </div>
      )}

      {/* ==================== BOTTOM CAMERA PRESET BAR ==================== */}
      <div className="flex flex-col items-center gap-2">
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-slate-950/75 p-1.5 shadow-2xl backdrop-blur-md">
          <div className="hidden items-center gap-1 px-2 text-xs text-slate-400 sm:flex">
            <Camera className="h-3.5 w-3.5" />
            시점
          </div>
          {(Object.keys(CAMERA_PRESETS) as CameraPreset[]).map((key) => {
            const p = CAMERA_PRESETS[key];
            const active = cameraPreset === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onSelectCamera(key)}
                className={`rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? 'bg-sky-500/30 text-white ring-1 ring-sky-400/50'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        <p className="hidden text-[11px] text-slate-300/75 drop-shadow sm:block">
          좌클릭 드래그: 회전 · 우클릭 드래그: 이동 · 휠: 줌 · 태양광/건물 클릭: 설비 정보 확인
        </p>
      </div>
    </div>
  );
}
