import { Settings, Play, Pause, Download, Cpu, Activity } from 'lucide-react';
import './App.css';
import { useState, useCallback } from 'react';
import { CrankSliderCanvas } from './components/CrankSliderCanvas';
import { FourBarCanvas } from './components/FourBarCanvas';
import { ScotchYokeCanvas } from './components/ScotchYokeCanvas';
import { QuickReturnCanvas } from './components/QuickReturnCanvas';
import { AnalysisCharts } from './components/AnalysisCharts';
import type { AnalysisDataPoint, MechanismType } from './engine/types';

const MAX_HISTORY = 150;

function App() {
  const [mechType, setMechType] = useState<MechanismType>('crank-slider');
  const [isPlaying, setIsPlaying] = useState(false);

  // Crank-Slider params
  const [crankLen, setCrankLen] = useState(40);
  const [rodLen, setRodLen] = useState(100);
  const [csRpm, setCsRpm] = useState(60);
  const [offset, setOffset] = useState(0);

  // Four-Bar params
  const [groundLen, setGroundLen] = useState(100);
  const [fbCrank, setFbCrank] = useState(30);
  const [couplerLen, setCouplerLen] = useState(80);
  const [rockerLen, setRockerLen] = useState(60);
  const [fbRpm, setFbRpm] = useState(30);

  // Scotch Yoke params
  const [syCrank, setSyCrank] = useState(40);
  const [syRpm, setSyRpm] = useState(60);

  // Quick Return params
  const [qrGround, setQrGround] = useState(100);
  const [qrCrank, setQrCrank] = useState(40);
  const [qrLever, setQrLever] = useState(300);
  const [qrRod, setQrRod] = useState(300);
  const [qrOffset, setQrOffset] = useState(0);
  const [qrRpm, setQrRpm] = useState(45);

  const [history, setHistory] = useState<AnalysisDataPoint[]>([]);

  const handleDataPoint = useCallback((dp: AnalysisDataPoint) => {
    setHistory(prev => {
      const n = [...prev, dp];
      return n.length > MAX_HISTORY ? n.slice(n.length - MAX_HISTORY) : n;
    });
  }, []);

  const switchMechanism = (type: MechanismType) => {
    setIsPlaying(false);
    setHistory([]);
    setMechType(type);
  };

  const exportCSV = () => {
    if (history.length === 0) return;
    
    // For CSV export, we'll export all links' data
    const firstPoint = history[0];
    const linkIds = Object.keys(firstPoint.links);
    
    let header = "Time(s),CrankAngle(rad)";
    linkIds.forEach(id => {
      const l = firstPoint.links[id];
      const unit = l.type === 'translational' ? 'mm' : 'deg';
      header += `,${l.label}_Pos(${unit}),${l.label}_Vel(${unit}/s),${l.label}_Acc(${unit}/s²)`;
    });
    header += "\n";

    const rows = history.map(h => {
      let row = `${h.time.toFixed(3)},${h.crankAngle.toFixed(3)}`;
      linkIds.forEach(id => {
        const l = h.links[id];
        row += `,${l.position.toFixed(3)},${l.velocity.toFixed(3)},${l.acceleration.toFixed(3)}`;
      });
      return row;
    }).join('\n');

    const blob = new Blob([header + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url;
    a.download = `${mechType}_full_analysis.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  const subtitle = 
    mechType === 'crank-slider' ? 'CRANK-SLIDER ENGINE' : 
    mechType === 'four-bar' ? 'FOUR-BAR LINKAGE' :
    mechType === 'scotch-yoke' ? 'SCOTCH YOKE' : 'QUICK RETURN (WHITWORTH)';

  return (
    <div className="app-layout">
      <nav className="top-nav">
        <h1><Cpu size={24} /> MechanismWEB <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>| {subtitle}</span></h1>
        <div style={{ display: 'flex', gap: '1rem' }}>
          <button className="primary" onClick={() => setIsPlaying(!isPlaying)}>
            {isPlaying ? <Pause size={16} /> : <Play size={16} />}
            {isPlaying ? 'PAUSE' : 'SIMULATE'}
          </button>
          <button onClick={exportCSV}><Download size={16} /> EXPORT CSV</button>
        </div>
      </nav>

      <aside className="sidebar panel">
        <div className="mech-tabs">
          <button className={mechType === 'crank-slider' ? 'tab active' : 'tab'} onClick={() => switchMechanism('crank-slider')}>
            Crank-Slider
          </button>
          <button className={mechType === 'four-bar' ? 'tab active' : 'tab'} onClick={() => switchMechanism('four-bar')}>
            Four-Bar
          </button>
          <button className={mechType === 'scotch-yoke' ? 'tab active' : 'tab'} onClick={() => switchMechanism('scotch-yoke')}>
            Scotch Yoke
          </button>
          <button className={mechType === 'quick-return' ? 'tab active' : 'tab'} onClick={() => switchMechanism('quick-return')}>
            Quick Return
          </button>
        </div>

        <div className="panel-header"><Settings size={16} /> PARAMETERS</div>
        <div className="panel-content">
          {mechType === 'crank-slider' && (
            <div className="param-group">
              <ParamSlider label="Crank Length (L₂) — mm" min={5} max={150} value={crankLen} onChange={v => { setCrankLen(v); setHistory([]); }} />
              <ParamSlider label="Rod Length (L₃) — mm" min={10} max={300} value={rodLen} onChange={v => { setRodLen(v); setHistory([]); }} />
              <ParamSlider label="Offset (e) — mm" min={-80} max={80} value={offset} onChange={v => { setOffset(v); setHistory([]); }} />
              <ParamSlider label="Input Speed — RPM" min={1} max={300} value={csRpm} onChange={v => { setCsRpm(v); setHistory([]); }} />
            </div>
          )}
          {mechType === 'four-bar' && (
            <div className="param-group">
              <ParamSlider label="Ground (L₁) — mm" min={20} max={200} value={groundLen} onChange={v => { setGroundLen(v); setHistory([]); }} />
              <ParamSlider label="Crank (L₂) — mm" min={5} max={150} value={fbCrank} onChange={v => { setFbCrank(v); setHistory([]); }} />
              <ParamSlider label="Coupler (L₃) — mm" min={10} max={200} value={couplerLen} onChange={v => { setCouplerLen(v); setHistory([]); }} />
              <ParamSlider label="Rocker (L₄) — mm" min={10} max={200} value={rockerLen} onChange={v => { setRockerLen(v); setHistory([]); }} />
              <ParamSlider label="Input Speed — RPM" min={1} max={120} value={fbRpm} onChange={v => { setFbRpm(v); setHistory([]); }} />
            </div>
          )}
          {mechType === 'scotch-yoke' && (
            <div className="param-group">
              <ParamSlider label="Crank Length (L₂) — mm" min={5} max={150} value={syCrank} onChange={v => { setSyCrank(v); setHistory([]); }} />
              <ParamSlider label="Input Speed — RPM" min={1} max={300} value={syRpm} onChange={v => { setSyRpm(v); setHistory([]); }} />
            </div>
          )}
          {mechType === 'quick-return' && (
            <div className="param-group">
              <ParamSlider label="Ground (O₄ to O₂) — mm" min={20} max={200} value={qrGround} onChange={v => { setQrGround(v); setHistory([]); }} />
              <ParamSlider label="Crank (L₂) — mm" min={5} max={150} value={qrCrank} onChange={v => { setQrCrank(v); setHistory([]); }} />
              <ParamSlider label="Slotted Lever (L) — mm" min={50} max={400} value={qrLever} onChange={v => { setQrLever(v); setHistory([]); }} />
              <ParamSlider label="Connecting Rod — mm" min={10} max={300} value={qrRod} onChange={v => { setQrRod(v); setHistory([]); }} />
              <ParamSlider label="Slider Offset (h) — mm" min={-100} max={300} value={qrOffset} onChange={v => { setQrOffset(v); setHistory([]); }} />
              <ParamSlider label="Input Speed — RPM" min={1} max={120} value={qrRpm} onChange={v => { setQrRpm(v); setHistory([]); }} />
            </div>
          )}
        </div>
      </aside>

      <main className="canvas-area">
        {mechType === 'crank-slider' && (
          <CrankSliderCanvas crankLength={crankLen} rodLength={rodLen} rpm={csRpm} offset={offset}
            isPlaying={isPlaying} onDataPoint={handleDataPoint} onInteractionStart={() => setIsPlaying(false)} />
        )}
        {mechType === 'four-bar' && (
          <FourBarCanvas groundLength={groundLen} crankLength={fbCrank} couplerLength={couplerLen}
            rockerLength={rockerLen} rpm={fbRpm} isPlaying={isPlaying} onDataPoint={handleDataPoint} onInteractionStart={() => setIsPlaying(false)} />
        )}
        {mechType === 'scotch-yoke' && (
          <ScotchYokeCanvas crankLength={syCrank} rpm={syRpm}
            isPlaying={isPlaying} onDataPoint={handleDataPoint} onInteractionStart={() => setIsPlaying(false)} />
        )}
        {mechType === 'quick-return' && (
          <QuickReturnCanvas groundLength={qrGround} crankLength={qrCrank} leverLength={qrLever} rodLength={qrRod} offset={qrOffset} rpm={qrRpm}
            isPlaying={isPlaying} onDataPoint={handleDataPoint} onInteractionStart={() => setIsPlaying(false)} />
        )}
      </main>

      <section className="analysis-panel panel">
        <div className="panel-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Activity size={16} /> KINEMATIC ANALYSIS
          </div>
        </div>
        <div className="panel-content" style={{ padding: 0 }}>
          <AnalysisCharts data={history} />
        </div>
      </section>
    </div>
  );
}

function ParamSlider({ label, min, max, value, onChange }: {
  label: string; min: number; max: number; value: number; onChange: (v: number) => void;
}) {
  return (
    <div className="param-item">
      <label>{label}</label>
      <input type="range" min={min} max={max} value={value} onChange={e => onChange(Number(e.target.value))} />
      <input type="number" value={value} onChange={e => onChange(Number(e.target.value))} />
    </div>
  );
}

export default App;
