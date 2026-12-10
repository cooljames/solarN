import { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { TimeOfDay } from '../types';
import { RealisticCar } from './RealisticCar';
import { RealisticHumans } from './RealisticHumans';

interface TrafficSystemProps {
  timeOfDay: TimeOfDay;
}

export function TrafficSystem({ timeOfDay }: TrafficSystemProps) {
  const nightFactor = timeOfDay === 'night' ? 1.0 : timeOfDay === 'sunset' ? 0.55 : 0.0;

  // Moving vehicles along front road (z = 10.45 / 13.95) & side road (x = -19.4 / -16.2)
  const frontCar1 = useRef<THREE.Group>(null);
  const frontCar2 = useRef<THREE.Group>(null);
  const sideCar1 = useRef<THREE.Group>(null);
  const sideCar2 = useRef<THREE.Group>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const span = 120;

    if (frontCar1.current) {
      frontCar1.current.position.x = ((t * 7.2 + 20) % span) - span * 0.5;
    }
    if (frontCar2.current) {
      frontCar2.current.position.x = span * 0.5 - ((t * 6.4 + 45) % span);
    }
    if (sideCar1.current) {
      sideCar1.current.position.z = ((t * 6.8 + 10) % span) - span * 0.5;
    }
    if (sideCar2.current) {
      sideCar2.current.position.z = span * 0.5 - ((t * 5.8 + 55) % span);
    }
  });

  return (
    <group name="traffic-and-figures">
      {/* 3 Parked Vehicles under Piloti Bays */}
      <RealisticCar
        variant="suv"
        color="#1a1f28"
        position={[1.65, 0.08, -0.35]}
        rotationY={Math.PI}
        nightFactor={nightFactor * 0.25}
        plateText="142하 7810"
        isEv
      />
      <RealisticCar
        variant="sedan"
        color="#1e40af"
        position={[5.15, 0.08, -0.35]}
        rotationY={Math.PI}
        nightFactor={nightFactor * 0.25}
        plateText="238나 5192"
        isEv
      />
      <RealisticCar
        variant="sedan"
        color="#881b25"
        position={[8.65, 0.08, -0.35]}
        rotationY={Math.PI}
        nightFactor={nightFactor * 0.25}
        plateText="319서 2044"
      />

      {/* 4 Moving Vehicles along Perpendicular Roads */}
      <group ref={frontCar1} position={[0, 0.03, 13.95]} rotation={[0, Math.PI / 2, 0]}>
        <RealisticCar
          variant="sedan"
          color="#e5e9f0"
          nightFactor={nightFactor}
          speed={7.2}
          plateText="105가 3381"
        />
      </group>
      <group ref={frontCar2} position={[0, 0.03, 10.45]} rotation={[0, -Math.PI / 2, 0]}>
        <RealisticCar
          variant="suv"
          color="#27313f"
          nightFactor={nightFactor}
          speed={6.4}
          plateText="264마 9012"
          isEv
        />
      </group>
      <group ref={sideCar1} position={[-19.4, 0.03, 0]} rotation={[0, 0, 0]}>
        <RealisticCar
          variant="suv"
          color="#cbd5e1"
          nightFactor={nightFactor}
          speed={6.8}
          plateText="182버 6405"
        />
      </group>
      <group ref={sideCar2} position={[-16.2, 0.03, 0]} rotation={[0, Math.PI, 0]}>
        <RealisticCar
          variant="sedan"
          color="#334155"
          nightFactor={nightFactor}
          speed={5.8}
          plateText="304주 1179"
        />
      </group>

      {/* Articulated Animated & Conversing Pedestrians */}
      <RealisticHumans />
    </group>
  );
}
