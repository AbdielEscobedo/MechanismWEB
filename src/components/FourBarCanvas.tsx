import { useEffect, useRef, useState, useMemo } from 'react';
import { Stage, Layer, Line, Circle, Group, Rect, Text, Arc } from 'react-konva';
import { FourBarEngine } from '../engine/FourBar';
import type { AnalysisDataPoint } from '../engine/types';

const C = {
  bg: '#121212', surface: '#1e1e1e', surfaceLight: '#2c2c2c', border: '#3f3f3f',
  textSec: '#a0a0a0', accent: '#f39c12', crank: '#e67e22', coupler: '#3498db',
  rocker: '#2ecc71', joint: '#ecf0f1', ground: '#555', trace: 'rgba(52,152,219,0.3)',
  danger: '#c0392b',
};

interface Props {
  groundLength: number; crankLength: number; couplerLength: number; rockerLength: number;
  rpm: number; isPlaying: boolean; onDataPoint: (dp: AnalysisDataPoint) => void;
  onInteractionStart?: () => void;
}

function Inner({ groundLength, crankLength, couplerLength, rockerLength, rpm, isPlaying, onDataPoint, onInteractionStart, w, h }:
  Props & { w: number; h: number }) {

  const [time, setTime] = useState(0);
  const [trace, setTrace] = useState<number[]>([]);

  // Viewport state
  const [scale, setScale] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (!isPlaying) return;
    let last = 0; let fid: number;
    const tick = (ts: number) => {
      if (last === 0) last = ts;
      const dt = Math.min((ts - last) / 1000, 0.05); last = ts;
      setTime(p => {
        const t = p + dt;
        const s = FourBarEngine.calculateState({ groundLength, crankLength, couplerLength, rockerLength, rpm }, t);
        if (s) {
          onDataPoint(FourBarEngine.toAnalysisPoint(s, rpm));
          // Trace the coupler midpoint
          const mx = (s.A.x + s.B.x) / 2;
          const my = (s.A.y + s.B.y) / 2;
          setTrace(prev => {
            const n = [...prev, mx, my];
            return n.length > 600 ? n.slice(n.length - 600) : n;
          });
        }
        return t;
      });
      fid = requestAnimationFrame(tick);
    };
    fid = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(fid);
  }, [isPlaying, groundLength, crankLength, couplerLength, rockerLength, rpm, onDataPoint]);

  const st = useMemo(() =>
    FourBarEngine.calculateState({ groundLength, crankLength, couplerLength, rockerLength, rpm }, time),
    [groundLength, crankLength, couplerLength, rockerLength, rpm, time]);

  if (!st) return (
    <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ color: C.danger, fontWeight: 'bold', fontSize: '1.1rem', textTransform: 'uppercase' }}>
        ⚠ GEOMETRY ERROR — Mechanism cannot assemble at this angle
      </div>
    </div>
  );

  const maxLink = Math.max(groundLength, crankLength, couplerLength, rockerLength);
  const baseSc = Math.max(0.5, Math.min(Math.min(w, h) / (5 * maxLink), 3));
  const cx = w * 0.35, cy = h * 0.55;

  const o2x = st.O2.x * baseSc, o2y = -st.O2.y * baseSc;
  const ax = st.A.x * baseSc, ay = -st.A.y * baseSc;
  const bx = st.B.x * baseSc, by = -st.B.y * baseSc;
  const o4x = st.O4.x * baseSc, o4y = -st.O4.y * baseSc;

  const scaledTrace = trace.map((v, i) => i % 2 === 0 ? v * baseSc : -v * baseSc);

  const grashofColor = st.grashof ? '#2ecc71' : '#e74c3c';
  const grashofText = st.grashof ? 'GRASHOF' : 'NON-GRASHOF';

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handleWheel = (e: any) => {
    e.evt.preventDefault();
    const stage = e.target.getStage();
    const oldScale = stage.scaleX();
    const pointer = stage.getPointerPosition();

    const mousePointTo = {
      x: (pointer.x - stage.x()) / oldScale,
      y: (pointer.y - stage.y()) / oldScale,
    };

    const direction = e.evt.deltaY > 0 ? -1 : 1;
    const scaleBy = 1.1;
    const newScale = direction > 0 ? oldScale * scaleBy : oldScale / scaleBy;

    setScale(newScale);
    setPos({
      x: pointer.x - mousePointTo.x * newScale,
      y: pointer.y - mousePointTo.y * newScale,
    });
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handleDragA = (e: any) => {
    if (onInteractionStart) onInteractionStart();
    const x = e.target.x() - o2x;
    const y = e.target.y() - o2y;
    
    let theta = Math.atan2(-y, x);
    if (theta < 0) theta += 2 * Math.PI;

    const omega = (rpm * 2 * Math.PI) / 60;
    setTime(theta / omega);
  };

  return (
    <Stage 
      width={w} height={h}
      onWheel={handleWheel}
      draggable
      x={pos.x} y={pos.y}
      scaleX={scale} scaleY={scale}
      onDragEnd={(e) => {
        if (e.target === e.target.getStage()) {
          setPos({ x: e.target.x(), y: e.target.y() });
        }
      }}
      style={{ cursor: 'grab' }}
    >
      <Layer>
        <Group x={cx} y={cy}>
          {/* Ground line */}
          <Line points={[-400, 0, 1000, 0]} stroke={C.border} strokeWidth={2} />
          {Array.from({ length: 80 }, (_, i) => {
            const gx = -200 + i * 20;
            return <Line key={i} points={[gx, 0, gx - 10, 12]} stroke={C.border} strokeWidth={1} />;
          })}

          {/* Ground link (dashed) */}
          <Line points={[o2x, o2y, o4x, o4y]} stroke={C.ground} strokeWidth={3} dash={[8, 6]} />

          {/* Crank circle */}
          <Arc x={o2x} y={o2y} innerRadius={crankLength * baseSc - 1} outerRadius={crankLength * baseSc}
            angle={360} fill="transparent" stroke={C.border} strokeWidth={1} dash={[4, 4]} />

          {/* Coupler midpoint trace */}
          {scaledTrace.length >= 4 && <Line points={scaledTrace} stroke={C.trace} strokeWidth={2} lineCap="round" />}

          {/* Crank (L2) */}
          <Line points={[o2x, o2y, ax, ay]} stroke={C.crank} strokeWidth={7} lineCap="round"
            shadowColor="black" shadowBlur={4} shadowOffsetY={2} shadowOpacity={0.5} />
          {/* Coupler (L3) */}
          <Line points={[ax, ay, bx, by]} stroke={C.coupler} strokeWidth={6} lineCap="round"
            shadowColor="black" shadowBlur={4} shadowOffsetY={2} shadowOpacity={0.5} />
          {/* Rocker (L4) */}
          <Line points={[o4x, o4y, bx, by]} stroke={C.rocker} strokeWidth={6} lineCap="round"
            shadowColor="black" shadowBlur={4} shadowOffsetY={2} shadowOpacity={0.5} />

          {/* Joints */}
          <Circle x={o2x} y={o2y} radius={10} fill={C.surface} stroke={C.accent} strokeWidth={3} />
          <Circle x={o2x} y={o2y} radius={4} fill={C.accent} />
          
          <Circle x={bx} y={by} radius={7} fill={C.surface} stroke={C.joint} strokeWidth={2} />
          <Circle x={bx} y={by} radius={3} fill={C.joint} />
          <Circle x={o4x} y={o4y} radius={10} fill={C.surface} stroke={C.accent} strokeWidth={3} />
          <Circle x={o4x} y={o4y} radius={4} fill={C.accent} />

          {/* Draggable Crank Pin (A) */}
          <Group 
            x={ax} y={ay} 
            draggable 
            onDragMove={handleDragA}
            onDragStart={() => { if(onInteractionStart) onInteractionStart(); }}
            onMouseEnter={e => {
              const stage = e.target.getStage();
              if(stage) stage.container().style.cursor = 'pointer';
            }}
            onMouseLeave={e => {
              const stage = e.target.getStage();
              if(stage) stage.container().style.cursor = 'grab';
            }}
          >
            <Circle x={0} y={0} radius={14} fill="transparent" />
            <Circle x={0} y={0} radius={7} fill={C.surface} stroke={C.joint} strokeWidth={2} />
            <Circle x={0} y={0} radius={3} fill={C.joint} />
          </Group>

          {/* Labels */}
          <Text x={o2x - 30} y={o2y + 18} text="O₂" fill={C.textSec} fontFamily="Roboto Mono" fontSize={11 / scale} />
          <Text x={ax + 12} y={ay - 22} text="A (Drag me)" fill={C.crank} fontFamily="Roboto Mono" fontSize={12 / scale} fontStyle="bold" />
          <Text x={bx + 10} y={by - 20} text="B" fill={C.textSec} fontFamily="Roboto Mono" fontSize={12 / scale} fontStyle="bold" />
          <Text x={o4x - 30} y={o4y + 18} text="O₄" fill={C.textSec} fontFamily="Roboto Mono" fontSize={11 / scale} />

          {/* Link labels */}
          <Text x={(o2x + ax) / 2 - 15} y={(o2y + ay) / 2 - 18} text="L₂" fill={C.crank} fontFamily="Roboto Mono" fontSize={10 / scale} />
          <Text x={(ax + bx) / 2 - 15} y={(ay + by) / 2 - 18} text="L₃" fill={C.coupler} fontFamily="Roboto Mono" fontSize={10 / scale} />
          <Text x={(o4x + bx) / 2 + 8} y={(o4y + by) / 2 - 18} text="L₄" fill={C.rocker} fontFamily="Roboto Mono" fontSize={10 / scale} />
        </Group>

        {/* HUD (Unscaled, pinned to top left relative to viewport) */}
        <Group x={(15 - pos.x) / scale} y={(15 - pos.y) / scale} scaleX={1/scale} scaleY={1/scale}>
          <Rect x={0} y={0} width={220} height={95} fill="rgba(0,0,0,0.6)" cornerRadius={3} />
          <Text x={10} y={10}
            text={`θ₂ = ${(st.theta2 * 180 / Math.PI).toFixed(1)}°\nθ₃ = ${(st.theta3 * 180 / Math.PI).toFixed(1)}°\nθ₄ = ${(st.theta4 * 180 / Math.PI).toFixed(1)}°\nω₄ = ${st.omega4.toFixed(1)} rad/s\nα₄ = ${st.alpha4.toFixed(0)} rad/s²`}
            fill={C.accent} fontFamily="Roboto Mono" fontSize={12} lineHeight={1.35} />
        </Group>

        {/* Grashof badge (Unscaled, pinned to bottom right relative to viewport) */}
        <Group x={(w - 150 - pos.x) / scale} y={(h - 35 - pos.y) / scale} scaleX={1/scale} scaleY={1/scale}>
          <Rect x={0} y={0} width={135} height={24} fill="rgba(0,0,0,0.5)" cornerRadius={3} />
          <Text x={10} y={5} text={grashofText} fill={grashofColor} fontFamily="Roboto Mono" fontSize={12} fontStyle="bold" />
        </Group>
      </Layer>
    </Stage>
  );
}

export function FourBarCanvas(props: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [dim, setDim] = useState({ w: 800, h: 400 });
  useEffect(() => {
    if (!ref.current) return;
    const obs = new ResizeObserver(e => setDim({ w: e[0].contentRect.width, h: e[0].contentRect.height }));
    obs.observe(ref.current);
    return () => obs.disconnect();
  }, []);
  const key = `${props.groundLength}-${props.crankLength}-${props.couplerLength}-${props.rockerLength}-${props.rpm}`;
  return (
    <div ref={ref} style={{ width: '100%', height: '100%' }}>
      <Inner key={key} {...props} w={dim.w} h={dim.h} />
    </div>
  );
}
