import { useEffect, useRef, useState, useMemo } from 'react';
import { Stage, Layer, Line, Circle, Group, Rect, Text, Arc } from 'react-konva';
import { QuickReturnEngine } from '../engine/QuickReturn';
import type { AnalysisDataPoint } from '../engine/types';

const C = {
  bg: '#121212', surface: '#1e1e1e', surfaceLight: '#2c2c2c', border: '#3f3f3f',
  textSec: '#a0a0a0', accent: '#f39c12', crank: '#e67e22', lever: '#9b59b6',
  rod: '#bdc3c7', slider: '#f39c12', joint: '#ecf0f1', ground: '#555', trace: 'rgba(243,156,18,0.3)',
  danger: '#c0392b',
};

interface Props {
  groundLength: number; crankLength: number; leverLength: number; rodLength: number; offset: number; rpm: number;
  isPlaying: boolean; onDataPoint: (dp: AnalysisDataPoint) => void;
  onInteractionStart?: () => void;
}

function Inner({ groundLength, crankLength, leverLength, rodLength, offset, rpm, isPlaying, onDataPoint, onInteractionStart, w, h }:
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
        const s = QuickReturnEngine.calculateState({ groundLength, crankLength, leverLength, rodLength, offset, rpm }, t);
        if (s) {
          onDataPoint(QuickReturnEngine.toAnalysisPoint(s, rpm));
          setTrace(prev => {
            const n = [...prev, s.C.x, s.C.y];
            return n.length > 600 ? n.slice(n.length - 600) : n;
          });
        }
        return t;
      });
      fid = requestAnimationFrame(tick);
    };
    fid = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(fid);
  }, [isPlaying, groundLength, crankLength, leverLength, rodLength, offset, rpm, onDataPoint]);

  const st = useMemo(() =>
    QuickReturnEngine.calculateState({ groundLength, crankLength, leverLength, rodLength, offset, rpm }, time),
    [groundLength, crankLength, leverLength, rodLength, offset, rpm, time]);

  if (!st) return (
    <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ color: C.danger, fontWeight: 'bold', fontSize: '1.1rem', textTransform: 'uppercase' }}>
        ⚠ GEOMETRY ERROR — Slider cannot be reached
      </div>
    </div>
  );

  const baseSc = Math.max(0.5, Math.min(Math.min(w, h) / (2.5 * Math.max(leverLength, rodLength + offset)), 4));
  const cx = w * 0.3, cy = h * 0.7; // Lower origin since O4 is at bottom

  const o4x = st.O4.x * baseSc, o4y = -st.O4.y * baseSc;
  const o2x = st.O2.x * baseSc, o2y = -st.O2.y * baseSc;
  const ax = st.A.x * baseSc, ay = -st.A.y * baseSc;
  const bx = st.B.x * baseSc, by = -st.B.y * baseSc;
  const cx_p = st.C.x * baseSc, cy_p = -st.C.y * baseSc;

  const scaledTrace = trace.map((v, i) => i % 2 === 0 ? v * baseSc : -v * baseSc);
  const offsetY = -offset * baseSc;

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
          {/* Ground structure */}
          <Line points={[o4x, o4y, o2x, o2y]} stroke={C.ground} strokeWidth={6} />
          
          {/* Slider rail */}
          <Line points={[-200, offsetY - 2, 800, offsetY - 2]} stroke={C.ground} strokeWidth={3} />
          <Line points={[-200, offsetY + 2, 800, offsetY + 2]} stroke={C.ground} strokeWidth={3} />

          {/* Crank circle */}
          <Arc x={o2x} y={o2y} innerRadius={crankLength * baseSc - 1} outerRadius={crankLength * baseSc}
            angle={360} fill="transparent" stroke={C.border} strokeWidth={1} dash={[4, 4]} />

          {/* Trace */}
          {scaledTrace.length >= 4 && <Line points={scaledTrace} stroke={C.trace} strokeWidth={2} lineCap="round" />}

          {/* Slotted Lever */}
          <Line points={[o4x, o4y, bx, by]} stroke={C.lever} strokeWidth={14} lineCap="round"
            shadowColor="black" shadowBlur={4} shadowOffsetY={2} shadowOpacity={0.5} />
          <Line points={[o4x, o4y, bx, by]} stroke={C.bg} strokeWidth={4} lineCap="round" />

          {/* Crank */}
          <Line points={[o2x, o2y, ax, ay]} stroke={C.crank} strokeWidth={7} lineCap="round"
            shadowColor="black" shadowBlur={4} shadowOffsetY={2} shadowOpacity={0.5} />

          {/* Connecting Rod */}
          <Line points={[bx, by, cx_p, cy_p]} stroke={C.rod} strokeWidth={6} lineCap="round"
            shadowColor="black" shadowBlur={4} shadowOffsetY={2} shadowOpacity={0.5} />

          {/* Slider block */}
          <Rect x={cx_p - 24} y={cy_p - 18} width={48} height={36} fill={C.surfaceLight} stroke={C.slider}
            strokeWidth={2} cornerRadius={3} shadowColor="black" shadowBlur={6} shadowOffsetY={3} shadowOpacity={0.5} />

          {/* Joints */}
          <Circle x={o4x} y={o4y} radius={10} fill={C.surface} stroke={C.accent} strokeWidth={3} />
          <Circle x={o4x} y={o4y} radius={4} fill={C.accent} />
          <Circle x={o2x} y={o2y} radius={10} fill={C.surface} stroke={C.accent} strokeWidth={3} />
          <Circle x={o2x} y={o2y} radius={4} fill={C.accent} />
          
          <Circle x={bx} y={by} radius={7} fill={C.surface} stroke={C.joint} strokeWidth={2} />
          <Circle x={bx} y={by} radius={3} fill={C.joint} />
          <Circle x={cx_p} y={cy_p} radius={7} fill={C.surface} stroke={C.slider} strokeWidth={2} />
          <Circle x={cx_p} y={cy_p} radius={3} fill={C.slider} />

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
          <Text x={o4x - 30} y={o4y + 20} text="O₄" fill={C.textSec} fontFamily="Roboto Mono" fontSize={11 / scale} />
          <Text x={o2x - 30} y={o2y + 20} text="O₂" fill={C.textSec} fontFamily="Roboto Mono" fontSize={11 / scale} />
          <Text x={ax + 15} y={ay - 15} text="A" fill={C.crank} fontFamily="Roboto Mono" fontSize={12 / scale} fontStyle="bold" />
          <Text x={bx + 10} y={by - 20} text="B" fill={C.textSec} fontFamily="Roboto Mono" fontSize={12 / scale} fontStyle="bold" />
          <Text x={cx_p + 30} y={cy_p - 10} text="C" fill={C.textSec} fontFamily="Roboto Mono" fontSize={12 / scale} />
        </Group>

        {/* HUD */}
        <Group x={(15 - pos.x) / scale} y={(15 - pos.y) / scale} scaleX={1/scale} scaleY={1/scale}>
          <Rect x={0} y={0} width={210} height={80} fill="rgba(0,0,0,0.6)" cornerRadius={3} />
          <Text x={10} y={10}
            text={`θ = ${(st.crankAngle * 180 / Math.PI).toFixed(1)}°\nPos = ${st.sliderPosition.toFixed(1)} mm\nVel = ${st.sliderVelocity.toFixed(1)} mm/s\nAcc = ${st.sliderAcceleration.toFixed(0)} mm/s²`}
            fill={C.accent} fontFamily="Roboto Mono" fontSize={13} lineHeight={1.4} />
        </Group>
      </Layer>
    </Stage>
  );
}

export function QuickReturnCanvas(props: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [dim, setDim] = useState({ w: 800, h: 400 });
  useEffect(() => {
    if (!ref.current) return;
    const obs = new ResizeObserver(e => setDim({ w: e[0].contentRect.width, h: e[0].contentRect.height }));
    obs.observe(ref.current);
    return () => obs.disconnect();
  }, []);
  const key = `${props.groundLength}-${props.crankLength}-${props.leverLength}-${props.rodLength}-${props.offset}-${props.rpm}`;
  return (
    <div ref={ref} style={{ width: '100%', height: '100%' }}>
      <Inner key={key} {...props} w={dim.w} h={dim.h} />
    </div>
  );
}
