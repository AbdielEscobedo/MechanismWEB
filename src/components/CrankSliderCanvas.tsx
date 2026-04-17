import { useEffect, useRef, useState, useMemo } from 'react';
import { Stage, Layer, Line, Circle, Group, Rect, Text, Arc } from 'react-konva';
import { CrankSliderEngine } from '../engine/CrankSlider';
import type { AnalysisDataPoint } from '../engine/types';

const C = {
  bg: '#121212', surface: '#1e1e1e', surfaceLight: '#2c2c2c', border: '#3f3f3f',
  textSec: '#a0a0a0', accent: '#f39c12', crank: '#e67e22', rod: '#bdc3c7',
  slider: '#f39c12', joint: '#ecf0f1', ground: '#555', trace: 'rgba(243,156,18,0.3)',
  danger: '#c0392b',
};

interface Props {
  crankLength: number; rodLength: number; rpm: number; offset: number;
  isPlaying: boolean; onDataPoint: (dp: AnalysisDataPoint) => void;
  onInteractionStart?: () => void;
}

function Inner({ crankLength, rodLength, rpm, offset, isPlaying, onDataPoint, onInteractionStart, w, h }:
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
        const s = CrankSliderEngine.calculateState({ crankLength, rodLength, rpm, offset }, t);
        if (s) {
          onDataPoint(CrankSliderEngine.toAnalysisPoint(s, rpm));
          setTrace(prev => {
            const n = [...prev, s.sliderPin.x, s.sliderPin.y];
            return n.length > 600 ? n.slice(n.length - 600) : n;
          });
        }
        return t;
      });
      fid = requestAnimationFrame(tick);
    };
    fid = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(fid);
  }, [isPlaying, crankLength, rodLength, rpm, offset, onDataPoint]);

  const st = useMemo(() =>
    CrankSliderEngine.calculateState({ crankLength, rodLength, rpm, offset }, time),
    [crankLength, rodLength, rpm, offset, time]);

  if (!st) return (
    <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ color: C.danger, fontWeight: 'bold', fontSize: '1.1rem', textTransform: 'uppercase' }}>
        ⚠ GEOMETRY ERROR — Check link lengths and offset
      </div>
    </div>
  );

  const baseSc = Math.max(1, Math.min(Math.min(w, h) / (3 * (crankLength + rodLength)), 4));
  const cx = w * 0.35, cy = h * 0.5;
  const ax = st.crankPin.x * baseSc, ay = -st.crankPin.y * baseSc;
  const bx = st.sliderPin.x * baseSc, by = -st.sliderPin.y * baseSc;
  const scaledTrace = trace.map((v, i) => i % 2 === 0 ? v * baseSc : -v * baseSc);
  const offsetY = -offset * baseSc; // slider rail at this y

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
    const x = e.target.x();
    const y = e.target.y();
    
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
          {/* Ground hatches */}
          {Array.from({ length: 80 }, (_, i) => {
            const gx = -200 + i * 20;
            return <Line key={i} points={[gx, 0, gx - 10, 12]} stroke={C.border} strokeWidth={1} />;
          })}
          <Line points={[-400, 0, 1000, 0]} stroke={C.border} strokeWidth={2} />

          {/* Crank circle */}
          <Arc x={0} y={0} innerRadius={crankLength * baseSc - 1} outerRadius={crankLength * baseSc}
            angle={360} fill="transparent" stroke={C.border} strokeWidth={1} dash={[4, 4]} />

          {/* Trace */}
          {scaledTrace.length >= 4 && <Line points={scaledTrace} stroke={C.trace} strokeWidth={2} lineCap="round" />}

          {/* Slider rail at offset height */}
          <Line points={[-200, offsetY - 2, 1000, offsetY - 2]} stroke={C.ground} strokeWidth={3} />
          <Line points={[-200, offsetY + 2, 1000, offsetY + 2]} stroke={C.ground} strokeWidth={3} />

          {/* Offset indicator dashed line */}
          {offset !== 0 && <Line points={[0, 0, 0, offsetY]} stroke={C.accent} strokeWidth={1} dash={[6, 4]} />}
          {offset !== 0 && <Text x={5} y={offsetY / 2 - 7} text={`e=${offset}`} fill={C.accent} fontFamily="Roboto Mono" fontSize={10 / scale} />}

          {/* Connecting Rod */}
          <Line points={[ax, ay, bx, by]} stroke={C.rod} strokeWidth={6} lineCap="round"
            shadowColor="black" shadowBlur={4} shadowOffsetY={2} shadowOpacity={0.5} />
          {/* Crank */}
          <Line points={[0, 0, ax, ay]} stroke={C.crank} strokeWidth={7} lineCap="round"
            shadowColor="black" shadowBlur={4} shadowOffsetY={2} shadowOpacity={0.5} />
          {/* Slider block */}
          <Rect x={bx - 24} y={by - 18} width={48} height={36} fill={C.surfaceLight} stroke={C.slider}
            strokeWidth={2} cornerRadius={3} shadowColor="black" shadowBlur={6} shadowOffsetY={3} shadowOpacity={0.5} />

          {/* Joints */}
          <Circle x={0} y={0} radius={10} fill={C.surface} stroke={C.accent} strokeWidth={3} />
          <Circle x={0} y={0} radius={4} fill={C.accent} />
          
          <Circle x={bx} y={by} radius={7} fill={C.surface} stroke={C.slider} strokeWidth={2} />
          <Circle x={bx} y={by} radius={3} fill={C.slider} />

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
          <Text x={-30} y={20} text="O₂" fill={C.textSec} fontFamily="Roboto Mono" fontSize={11 / scale} />
          <Text x={ax + 12} y={ay - 22} text="A (Drag me)" fill={C.crank} fontFamily="Roboto Mono" fontSize={12 / scale} fontStyle="bold" />
          <Text x={bx + 30} y={by - 8} text="B" fill={C.textSec} fontFamily="Roboto Mono" fontSize={11 / scale} />
        </Group>

        {/* HUD (Unscaled, pinned to top left relative to viewport) */}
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

export function CrankSliderCanvas(props: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [dim, setDim] = useState({ w: 800, h: 400 });
  useEffect(() => {
    if (!ref.current) return;
    const obs = new ResizeObserver(e => setDim({ w: e[0].contentRect.width, h: e[0].contentRect.height }));
    obs.observe(ref.current);
    return () => obs.disconnect();
  }, []);
  const key = `${props.crankLength}-${props.rodLength}-${props.rpm}-${props.offset}`;
  return (
    <div ref={ref} style={{ width: '100%', height: '100%' }}>
      <Inner key={key} {...props} w={dim.w} h={dim.h} />
    </div>
  );
}
