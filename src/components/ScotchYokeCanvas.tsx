import { useEffect, useRef, useState, useMemo } from 'react';
import { Stage, Layer, Line, Circle, Group, Rect, Text, Arc } from 'react-konva';
import { ScotchYokeEngine } from '../engine/ScotchYoke';
import type { AnalysisDataPoint } from '../engine/types';

const C = {
  bg: '#121212', surface: '#1e1e1e', surfaceLight: '#2c2c2c', border: '#3f3f3f',
  textSec: '#a0a0a0', accent: '#f39c12', crank: '#e67e22', yoke: '#9b59b6',
  joint: '#ecf0f1', ground: '#555', trace: 'rgba(155,89,182,0.3)',
};

interface Props {
  crankLength: number; rpm: number;
  isPlaying: boolean; onDataPoint: (dp: AnalysisDataPoint) => void;
  onInteractionStart?: () => void;
}

function Inner({ crankLength, rpm, isPlaying, onDataPoint, onInteractionStart, w, h }:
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
        const s = ScotchYokeEngine.calculateState({ crankLength, rpm }, t);
        onDataPoint(ScotchYokeEngine.toAnalysisPoint(s, rpm));
        
        // Trace the end of the yoke rod
        const rodEndX = s.yokePosition + 150; 
        setTrace(prev => {
          const n = [...prev, rodEndX, 0];
          return n.length > 600 ? n.slice(n.length - 600) : n;
        });
        
        return t;
      });
      fid = requestAnimationFrame(tick);
    };
    fid = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(fid);
  }, [isPlaying, crankLength, rpm, onDataPoint]);

  const st = useMemo(() =>
    ScotchYokeEngine.calculateState({ crankLength, rpm }, time),
    [crankLength, rpm, time]);

  const baseSc = Math.max(1, Math.min(Math.min(w, h) / (4 * crankLength), 4));
  const cx = w * 0.4, cy = h * 0.5;

  const ax = st.crankPin.x * baseSc, ay = -st.crankPin.y * baseSc;
  const yokeX = st.yokePosition * baseSc;

  const scaledTrace = trace.map((v, i) => i % 2 === 0 ? v * baseSc : -v * baseSc);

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

  const yokeHeight = crankLength * baseSc * 2 + 60; // slot height slightly larger than 2*crankLength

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
          {/* Ground hatches for the rod guide */}
          {Array.from({ length: 20 }, (_, i) => {
            const gx = 100 * baseSc + i * 20;
            return <Line key={`t_${i}`} points={[gx, -15, gx - 10, -27]} stroke={C.border} strokeWidth={1} />;
          })}
          {Array.from({ length: 20 }, (_, i) => {
            const gx = 100 * baseSc + i * 20;
            return <Line key={`b_${i}`} points={[gx, 15, gx - 10, 27]} stroke={C.border} strokeWidth={1} />;
          })}
          {/* Guide rails */}
          <Line points={[100 * baseSc, -15, 400 * baseSc, -15]} stroke={C.border} strokeWidth={2} />
          <Line points={[100 * baseSc, 15, 400 * baseSc, 15]} stroke={C.border} strokeWidth={2} />

          {/* Crank circle */}
          <Arc x={0} y={0} innerRadius={crankLength * baseSc - 1} outerRadius={crankLength * baseSc}
            angle={360} fill="transparent" stroke={C.border} strokeWidth={1} dash={[4, 4]} />

          {/* Trace */}
          {scaledTrace.length >= 4 && <Line points={scaledTrace} stroke={C.trace} strokeWidth={2} lineCap="round" />}

          {/* YOKE COMPONENT */}
          <Group x={yokeX} y={0}>
            {/* The output rod extending right */}
            <Rect x={10} y={-5} width={400 * baseSc} height={10} fill={C.surfaceLight} stroke={C.yoke} strokeWidth={2} />
            
            {/* The vertical slotted frame */}
            <Rect x={-15} y={-yokeHeight/2} width={30} height={yokeHeight} fill={C.surfaceLight} stroke={C.yoke} strokeWidth={2} cornerRadius={4} shadowColor="black" shadowBlur={4} shadowOffsetY={2} shadowOpacity={0.5} />
            {/* The slot itself */}
            <Rect x={-5} y={-yokeHeight/2 + 10} width={10} height={yokeHeight - 20} fill={C.bg} stroke={C.bg} strokeWidth={1} cornerRadius={2} />
          </Group>

          {/* Crank */}
          <Line points={[0, 0, ax, ay]} stroke={C.crank} strokeWidth={7} lineCap="round"
            shadowColor="black" shadowBlur={4} shadowOffsetY={2} shadowOpacity={0.5} />

          {/* Joints */}
          <Circle x={0} y={0} radius={10} fill={C.surface} stroke={C.accent} strokeWidth={3} />
          <Circle x={0} y={0} radius={4} fill={C.accent} />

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
            {/* Sliding block inside the yoke slot */}
            <Rect x={-10} y={-10} width={20} height={20} fill={C.surfaceLight} stroke={C.joint} strokeWidth={2} cornerRadius={2} />
            <Circle x={0} y={0} radius={3} fill={C.joint} />
          </Group>

          {/* Labels */}
          <Text x={-30} y={20} text="O₂" fill={C.textSec} fontFamily="Roboto Mono" fontSize={11 / scale} />
          <Text x={ax + 15} y={ay - 15} text="A (Drag me)" fill={C.crank} fontFamily="Roboto Mono" fontSize={12 / scale} fontStyle="bold" />
        </Group>

        {/* HUD (Unscaled) */}
        <Group x={(15 - pos.x) / scale} y={(15 - pos.y) / scale} scaleX={1/scale} scaleY={1/scale}>
          <Rect x={0} y={0} width={210} height={80} fill="rgba(0,0,0,0.6)" cornerRadius={3} />
          <Text x={10} y={10}
            text={`θ = ${(st.crankAngle * 180 / Math.PI).toFixed(1)}°\nPos = ${st.yokePosition.toFixed(1)} mm\nVel = ${st.yokeVelocity.toFixed(1)} mm/s\nAcc = ${st.yokeAcceleration.toFixed(0)} mm/s²`}
            fill={C.accent} fontFamily="Roboto Mono" fontSize={13} lineHeight={1.4} />
        </Group>
      </Layer>
    </Stage>
  );
}

export function ScotchYokeCanvas(props: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [dim, setDim] = useState({ w: 800, h: 400 });
  useEffect(() => {
    if (!ref.current) return;
    const obs = new ResizeObserver(e => setDim({ w: e[0].contentRect.width, h: e[0].contentRect.height }));
    obs.observe(ref.current);
    return () => obs.disconnect();
  }, []);
  const key = `${props.crankLength}-${props.rpm}`;
  return (
    <div ref={ref} style={{ width: '100%', height: '100%' }}>
      <Inner key={key} {...props} w={dim.w} h={dim.h} />
    </div>
  );
}
