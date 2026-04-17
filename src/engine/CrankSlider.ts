import type { AnalysisDataPoint } from './types';

export interface CrankSliderParams {
  crankLength: number;
  rodLength: number;
  rpm: number;
  offset: number; // eccentricity — vertical distance from crank center to slider line
}

export interface CrankSliderState {
  time: number;
  crankAngle: number;
  crankPin: { x: number; y: number };
  sliderPin: { x: number; y: number };
  rodAngle: number;
  sliderPosition: number;
  sliderVelocity: number;
  sliderAcceleration: number;
  rodVelocity: number;
  rodAcceleration: number;
}

export class CrankSliderEngine {
  static calculateState(params: CrankSliderParams, time: number): CrankSliderState | null {
    const s0 = CrankSliderEngine.calcPos(params, time);
    if (!s0) return null;

    const dt = 1e-4;
    const s1 = CrankSliderEngine.calcPos(params, time - dt);
    const s2 = CrankSliderEngine.calcPos(params, time + dt);

    if (!s1 || !s2) return null;

    // Use exact formulas for slider if desired, or just use numerical everywhere for consistency.
    // We already have exact for slider, but let's use exact for slider, numerical for rod.
    // Or just use numerical for both for guaranteed consistency.
    const sliderVel = (s2.sliderPosition - s1.sliderPosition) / (2 * dt);
    const sliderAcc = (s2.sliderPosition - 2 * s0.sliderPosition + s1.sliderPosition) / (dt * dt);

    const rodVel = (s2.rodAngle - s1.rodAngle) / (2 * dt);
    const rodAcc = (s2.rodAngle - 2 * s0.rodAngle + s1.rodAngle) / (dt * dt);

    return {
      time,
      crankAngle: s0.crankAngle,
      crankPin: s0.crankPin,
      sliderPin: s0.sliderPin,
      rodAngle: s0.rodAngle,
      sliderPosition: s0.sliderPosition,
      sliderVelocity: sliderVel,
      sliderAcceleration: sliderAcc,
      rodVelocity: rodVel,
      rodAcceleration: rodAcc,
    };
  }

  private static calcPos(params: CrankSliderParams, time: number) {
    const { crankLength: r, rodLength: l, rpm, offset: e } = params;
    const omega = (rpm * 2 * Math.PI) / 60;
    const theta = (omega * time) % (2 * Math.PI);
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);

    const ax = r * cosT;
    const ay = r * sinT;

    const sinPhi = (r * sinT - e) / l;
    if (Math.abs(sinPhi) > 1) return null;
    const cosPhi = Math.sqrt(1 - sinPhi * sinPhi);
    const phi = Math.asin(sinPhi);

    const bx = r * cosT + l * cosPhi;
    return {
      crankAngle: theta,
      rodAngle: phi,
      sliderPosition: bx,
      crankPin: { x: ax, y: ay },
      sliderPin: { x: bx, y: e }
    };
  }

  static toAnalysisPoint(state: CrankSliderState, rpm: number): AnalysisDataPoint {
    const omega = (rpm * 2 * Math.PI) / 60;
    return {
      time: state.time,
      crankAngle: state.crankAngle,
      links: {
        crank: {
          id: 'crank', label: 'Crank (L₂)', type: 'rotational',
          position: state.crankAngle, velocity: omega, acceleration: 0
        },
        rod: {
          id: 'rod', label: 'Conn. Rod (L₃)', type: 'rotational',
          position: state.rodAngle, velocity: state.rodVelocity, acceleration: state.rodAcceleration
        },
        slider: {
          id: 'slider', label: 'Slider (L₄)', type: 'translational',
          position: state.sliderPosition, velocity: state.sliderVelocity, acceleration: state.sliderAcceleration
        }
      }
    };
  }
}
