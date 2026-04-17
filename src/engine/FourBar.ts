import type { AnalysisDataPoint } from './types';

export interface FourBarParams {
  groundLength: number;  // L1 — distance between fixed pivots O2 and O4
  crankLength: number;   // L2 — input crank
  couplerLength: number; // L3 — coupler
  rockerLength: number;  // L4 — output rocker
  rpm: number;
}

export interface FourBarState {
  time: number;
  theta2: number; // crank angle (input)
  theta3: number; // coupler angle
  theta4: number; // rocker angle
  omega3: number; // coupler angular velocity
  omega4: number; // rocker angular velocity
  alpha3: number; // coupler angular acceleration
  alpha4: number; // rocker angular acceleration
  // Joint positions (O2 at origin, O4 at (L1, 0))
  O2: { x: number; y: number };
  A: { x: number; y: number };  // crank-coupler joint
  B: { x: number; y: number };  // coupler-rocker joint
  O4: { x: number; y: number };
  grashof: boolean;
}

export class FourBarEngine {
  static checkGrashof(p: FourBarParams): boolean {
    const links = [p.groundLength, p.crankLength, p.couplerLength, p.rockerLength].sort((a, b) => a - b);
    return (links[0] + links[3]) <= (links[1] + links[2]);
  }

  static calculateState(params: FourBarParams, time: number): FourBarState | null {
    const { groundLength: L1, crankLength: L2, couplerLength: L3, rockerLength: L4, rpm } = params;

    const omega2 = (rpm * 2 * Math.PI) / 60;
    const theta2 = (omega2 * time) % (2 * Math.PI);

    // Geometric approach (more stable than Freudenstein's half-angle)
    const Ax = L2 * Math.cos(theta2);
    const Ay = L2 * Math.sin(theta2);

    // Distance squared from A to O4
    const dx = L1 - Ax;
    const dy = 0 - Ay;
    const S2 = dx * dx + dy * dy;
    const S = Math.sqrt(S2);

    // Triangle A-O4-B has sides L3, L4, and S. 
    // Find angle gamma at O4: L3^2 = L4^2 + S^2 - 2 * L4 * S * cos(gamma)
    const cosGamma = (L4 * L4 + S2 - L3 * L3) / (2 * L4 * S);
    
    // Check if mechanism can assemble
    if (Math.abs(cosGamma) > 1.0) {
      if (Math.abs(cosGamma) - 1.0 < 1e-6) {
        // Tolerance for floating point errors near full extension
        return null; // will be handled by clamping if we wanted, but returning null is safe
      }
      return null;
    }
    
    const gamma = Math.acos(Math.max(-1, Math.min(1, cosGamma)));

    // Angle of vector O4 -> A
    const psi = Math.atan2(-dy, -dx); // Note: A - O4 is (-dx, -dy)

    // Two assembly modes: open (- gamma) and crossed (+ gamma)
    // We'll use the open configuration
    const theta4 = psi - gamma;

    // Now find theta3. Vector A -> B is B - A
    const Bx = L1 + L4 * Math.cos(theta4);
    const By = L4 * Math.sin(theta4);
    
    const theta3 = Math.atan2(By - Ay, Bx - Ax);

    const cosT2 = Math.cos(theta2);
    const sinT2 = Math.sin(theta2);
    const cosT3 = Math.cos(theta3);
    const sinT3 = Math.sin(theta3);
    const cosT4 = Math.cos(theta4);
    const sinT4 = Math.sin(theta4);

    // Velocity analysis
    const det = L3 * L4 * Math.sin(theta3 - theta4);
    if (Math.abs(det) < 1e-10) return null; // Singular position

    const omega3 = (L2 * omega2 * Math.sin(theta4 - theta2)) / (L3 * Math.sin(theta3 - theta4));
    const omega4 = (L2 * omega2 * Math.sin(theta3 - theta2)) / (L4 * Math.sin(theta3 - theta4));

    // Acceleration analysis (constant omega2, alpha2 = 0)
    const rhsX = L2 * omega2 * omega2 * cosT2 + L3 * omega3 * omega3 * cosT3 - L4 * omega4 * omega4 * cosT4;
    const rhsY = L2 * omega2 * omega2 * sinT2 + L3 * omega3 * omega3 * sinT3 - L4 * omega4 * omega4 * sinT4;

    const alpha3 = (rhsX * (-L4 * cosT4) - L4 * sinT4 * rhsY) / det;
    const alpha4 = ((-L3 * sinT3) * rhsY - rhsX * (L3 * cosT3)) / det;

    // Joint positions
    const O2 = { x: 0, y: 0 };
    const Apt = { x: L2 * cosT2, y: L2 * sinT2 };
    const Bpt = { x: L1 + L4 * cosT4, y: L4 * sinT4 };
    const O4 = { x: L1, y: 0 };

    return {
      time,
      theta2,
      theta3,
      theta4,
      omega3,
      omega4,
      alpha3,
      alpha4,
      O2,
      A: Apt,
      B: Bpt,
      O4,
      grashof: this.checkGrashof(params),
    };
  }

  static toAnalysisPoint(state: FourBarState, rpm: number): AnalysisDataPoint {
    const omega2 = (rpm * 2 * Math.PI) / 60;
    return {
      time: state.time,
      crankAngle: state.theta2,
      links: {
        crank: {
          id: 'crank', label: 'Crank (L₂)', type: 'rotational',
          position: state.theta2 * (180 / Math.PI), velocity: omega2, acceleration: 0
        },
        coupler: {
          id: 'coupler', label: 'Coupler (L₃)', type: 'rotational',
          position: state.theta3 * (180 / Math.PI), velocity: state.omega3, acceleration: state.alpha3
        },
        rocker: {
          id: 'rocker', label: 'Rocker (L₄)', type: 'rotational',
          position: state.theta4 * (180 / Math.PI), velocity: state.omega4, acceleration: state.alpha4
        }
      }
    };
  }
}
