# 지붕형 곡면 태양광 3D 실사 뷰어 (solarN)

2층 적벽돌·필로티 L자형 건물과 옥상 곡면 태양광 어레이를 웹 브라우저에서 60fps 실시간 3D로 탐색할 수 있는 **React 19 + Vite 6 + React Three Fiber v9 + Three.js** 기반 인터랙티브 3D 뷰어입니다.

## 주요 기능

- **지붕 곡면 태양광 패널 PBR**: `MeshPhysicalMaterial` (`clearcoat: 1.0`) + 단결정 실리콘 셀/버스바 절차적 PBR 텍스처 + 아연도금 아치형 트러스 골조
- **2.5D Parallax Interior Mapping 창문**: 내부 모델링 없이도 사무실 천장 LED·블라인드·깊이감을 표현하며, 야간 전환 시 실내 조명이 자동 점등
- **3종 시간대 조명 & 대기 원근**: **낮 / 노을(골든아워) / 야간(블루아워)** 전환 (태양 고도·색온도·`Lightformer` HDRI·`fogExp2` 안개·선택적 `Bloom` + `ACESFilmicToneMapping`)
- **부지 디테일 & 동적 요소**: 필로티 주차장(매입형 LED·EV 충전기·주차선), 도로 주행 차량(바퀴 회전·야간 라이트 콘), 알파 리프 `InstancedMesh` 수목(바람 흔들림)
- **카메라 프리셋 & 설비 정보 HUD**: 항공 조감·지붕 태양광·보행자 시점·필로티 주차장 시점 전환, 360° 자동 회전, 각 구역 클릭 시 실시간 발전 출력(kW)·일사량·CO₂ 절감량 패널 표시
- **Blender GLB 1:1 교체 지원**: `src/scene/ModelLoader.tsx`의 `CustomBuildingGLB`를 통해 Blender에서 UV2 AO 베이크 및 Draco/WebP 압축한 `.glb` 파일로 바로 교체 가능

## 로컬 실행 및 빌드

```bash
npm install
npm run dev
```

프로덕션 빌드:

```bash
npm run build
```
