import type { AnalysisDataPoint } from './types';

export interface ScotchYokeParams {
  crankLength: number;
  rpm: number;
}

export interface ScotchYokeState {
  time: number;
  crankAngle: number;
  crankPin: { x: number; y: number };
  yokePosition: number;
  yokeVelocity: number;
  yokeAcceleration: number;
}

export class ScotchYokeEngine {
  static calculateState(params: ScotchYokeParams, time: number): ScotchYokeState {
    const { crankLength: r, rpm } = params;

    const omega = (rpm * 2 * Math.PI) / 60;
    const theta = (omega * time) % (2 * Math.PI);

    // Crank pin coordinates
    const pinX = r * Math.cos(theta);
    const pinY = r * Math.sin(theta);

    // The yoke is driven horizontally by the x-coordinate of the pin
    const yokePos = pinX;
    
    // Velocity: v = dx/dt = -r * omega * sin(theta)
    const yokeVel = -r * omega * Math.sin(theta);
    
    // Acceleration: a = dv/dt = -r * omega^2 * cos(theta)
    const yokeAcc = -r * omega * omega * Math.cos(theta);

    return {
      time,
      crankAngle: theta,
      crankPin: { x: pinX, y: pinY },
      yokePosition: yokePos,
      yokeVelocity: yokeVel,
      yokeAcceleration: yokeAcc,
    };
  }

  static toAnalysisPoint(state: ScotchYokeState, rpm: number): AnalysisDataPoint {
    const omega = (rpm * 2 * Math.PI) / 60;
    return {
      time: state.time,
      crankAngle: state.crankAngle,
      links: {
        crank: {
          id: 'crank', label: 'Crank (L₂)', type: 'rotational',
          position: state.crankAngle * (180 / Math.PI), velocity: omega, acceleration: 0
        },
        yoke: {
          id: 'yoke', label: 'Yoke', type: 'translational',
          position: state.yokePosition, velocity: state.yokeVelocity, acceleration: state.yokeAcceleration
        }
      }
    };
  }
}
