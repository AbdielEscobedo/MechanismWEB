// Shared types for all mechanism engines

export interface AnalysisConfig {
  positionLabel: string;
  positionUnit: string;
  velocityLabel: string;
  velocityUnit: string;
  accelerationLabel: string;
  accelerationUnit: string;
}

export type MechanismType = 'crank-slider' | 'four-bar' | 'scotch-yoke' | 'quick-return';

export type MotionType = 'translational' | 'rotational';

export interface LinkKinematics {
  id: string;
  label: string;
  type: MotionType;
  position: number;
  velocity: number;
  acceleration: number;
}

export interface AnalysisDataPoint {
  time: number;
  crankAngle: number;
  links: Record<string, LinkKinematics>;
}
