import type { AnalysisDataPoint } from './types';

export interface QuickReturnParams {
  groundLength: number; // Distance d between O4 (lever pivot) and O2 (crank pivot)
  crankLength: number;  // r: Crank length
  leverLength: number;  // L: Total length of the slotted lever
  rodLength: number;    // Lc: Connecting rod from lever tip to slider
  offset: number;       // h: Height of the slider rail from O4
  rpm: number;
}

export interface QuickReturnState {
  time: number;
  crankAngle: number;
  leverAngle: number;
  sliderPosition: number;
  sliderVelocity: number;
  sliderAcceleration: number;
  leverVelocity: number;
  leverAcceleration: number;
  
  // Joint positions
  O4: { x: number; y: number }; // Lever pivot (origin)
  O2: { x: number; y: number }; // Crank pivot
  A: { x: number; y: number };  // Crank pin
  B: { x: number; y: number };  // Lever tip
  C: { x: number; y: number };  // Slider
}

export class QuickReturnEngine {
  static calculateState(params: QuickReturnParams, time: number): QuickReturnState | null {
    const s0 = QuickReturnEngine.calcPos(params, time);
    if (!s0) return null;

    const dt = 1e-4;
    const s1 = QuickReturnEngine.calcPos(params, time - dt);
    const s2 = QuickReturnEngine.calcPos(params, time + dt);
    
    if (!s1 || !s2) return null;

    const vel = (s2.sliderPos - s1.sliderPos) / (2 * dt);
    const acc = (s2.sliderPos - 2 * s0.sliderPos + s1.sliderPos) / (dt * dt);

    const leverVel = (s2.leverAngle - s1.leverAngle) / (2 * dt);
    const leverAcc = (s2.leverAngle - 2 * s0.leverAngle + s1.leverAngle) / (dt * dt);

    return {
      time,
      crankAngle: s0.crankAngle,
      leverAngle: s0.leverAngle,
      sliderPosition: s0.sliderPos,
      sliderVelocity: vel,
      sliderAcceleration: acc,
      leverVelocity: leverVel,
      leverAcceleration: leverAcc,
      O4: s0.O4, O2: s0.O2, A: s0.A, B: s0.B, C: s0.C
    };
  }

  // Helper for numerical differentiation
  private static calcPos(params: QuickReturnParams, t: number) {
    const { groundLength: d, crankLength: r, leverLength: L, rodLength: Lc, offset: h, rpm } = params;
    const omega = (rpm * 2 * Math.PI) / 60;
    const theta = (omega * t) % (2 * Math.PI);
    const Ax = r * Math.cos(theta);
    const Ay = d + r * Math.sin(theta);
    const beta = Math.atan2(Ay, Ax);
    const By = L * Math.sin(beta);
    const dy = h - By;
    if (Math.abs(dy) > Lc) return null;
    const Bx = L * Math.cos(beta);
    const dx = Math.sqrt(Lc * Lc - dy * dy);
    
    return {
      crankAngle: theta,
      leverAngle: beta,
      sliderPos: Bx + dx,
      O4: { x: 0, y: 0 },
      O2: { x: 0, y: d },
      A: { x: Ax, y: Ay },
      B: { x: Bx, y: By },
      C: { x: Bx + dx, y: h }
    };
  }

  static toAnalysisPoint(state: QuickReturnState, rpm: number): AnalysisDataPoint {
    const omega = (rpm * 2 * Math.PI) / 60;
    return {
      time: state.time,
      crankAngle: state.crankAngle,
      links: {
        crank: {
          id: 'crank', label: 'Crank (L₂)', type: 'rotational',
          position: state.crankAngle * (180 / Math.PI), velocity: omega, acceleration: 0
        },
        lever: {
          id: 'lever', label: 'Slotted Lever', type: 'rotational',
          position: state.leverAngle * (180 / Math.PI), velocity: state.leverVelocity, acceleration: state.leverAcceleration
        },
        slider: {
          id: 'slider', label: 'Slider', type: 'translational',
          position: state.sliderPosition, velocity: state.sliderVelocity, acceleration: state.sliderAcceleration
        }
      }
    };
  }
}
