import { useState, useEffect } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import type { AnalysisDataPoint } from '../engine/types';

interface AnalysisChartsProps {
  data: AnalysisDataPoint[];
}

interface TooltipPayloadEntry {
  color: string;
  name: string;
  value: number;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  label?: string;
}

const CustomTooltip = ({ active, payload, label }: CustomTooltipProps) => {
  if (active && payload && payload.length) {
    return (
      <div style={{
        backgroundColor: '#1e1e1e',
        border: '1px solid #3f3f3f',
        padding: '10px',
        color: '#e0e0e0',
        fontFamily: "'Roboto Mono', monospace",
        fontSize: '0.8rem',
      }}>
        <p style={{ margin: 0, fontWeight: 'bold', color: '#f39c12' }}>Time: {label}s</p>
        {payload.map((entry, index) => (
          <p key={index} style={{ color: entry.color, margin: '2px 0 0 0' }}>
            {entry.name}: {entry.value}
          </p>
        ))}
      </div>
    );
  }
  return null;
};

export function AnalysisCharts({ data }: AnalysisChartsProps) {
  const [selectedLinkId, setSelectedLinkId] = useState<string>('');

  useEffect(() => {
    if (data.length > 0 && !selectedLinkId) {
      const firstLink = Object.keys(data[0].links)[0];
      if (firstLink) setSelectedLinkId(firstLink);
    } else if (data.length > 0 && selectedLinkId && !data[0].links[selectedLinkId]) {
      const firstLink = Object.keys(data[0].links)[0];
      if (firstLink) setSelectedLinkId(firstLink);
    }
  }, [data, selectedLinkId]);

  if (!data || data.length === 0 || !selectedLinkId || !data[0].links[selectedLinkId]) {
    return (
      <div style={{
        color: '#a0a0a0', padding: '1rem', display: 'flex', alignItems: 'center',
        justifyContent: 'center', height: '100%', fontFamily: "'Roboto Mono', monospace",
        letterSpacing: '1px', textTransform: 'uppercase', fontSize: '0.85rem'
      }}>
        ▶ Press SIMULATE to begin analysis...
      </div>
    );
  }

  const linkInfo = data[0].links[selectedLinkId];
  const isTrans = linkInfo.type === 'translational';
  const posUnit = isTrans ? 'mm' : '°';
  const velUnit = isTrans ? 'mm/s' : 'rad/s';
  const accUnit = isTrans ? 'mm/s²' : 'rad/s²';
  
  const posLabel = isTrans ? 'Position' : 'Angle';
  const velLabel = isTrans ? 'Velocity' : 'Angular Vel.';
  const accLabel = isTrans ? 'Acceleration' : 'Angular Acc.';

  const chartData = data.map(d => {
    const l = d.links[selectedLinkId];
    return {
      time: d.time.toFixed(2),
      position: Number(l.position.toFixed(2)),
      velocity: Number(l.velocity.toFixed(2)),
      acceleration: Number(l.acceleration.toFixed(2)),
    };
  });

  const chartContainerStyle: React.CSSProperties = {
    flex: 1, backgroundColor: '#121212', border: '1px solid #3f3f3f',
    borderRadius: '2px', padding: '0.5rem', display: 'flex', flexDirection: 'column', minWidth: 0,
  };
  const titleStyle: React.CSSProperties = {
    fontSize: '0.7rem', marginBottom: '0.25rem', color: '#a0a0a0',
    textTransform: 'uppercase', letterSpacing: '1px', fontWeight: 700,
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', padding: '0.5rem' }}>
      <div style={{ marginBottom: '0.5rem', display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
        <label style={{ color: '#a0a0a0', fontSize: '0.8rem', fontWeight: 'bold' }}>ANALYZE LINK:</label>
        <select 
          value={selectedLinkId} 
          onChange={e => setSelectedLinkId(e.target.value)}
          style={{ backgroundColor: '#2c2c2c', color: '#fff', border: '1px solid #f39c12', padding: '0.2rem 0.5rem', borderRadius: '3px', fontFamily: "'Roboto Mono', monospace", outline: 'none' }}
        >
          {Object.values(data[0].links).map(l => (
            <option key={l.id} value={l.id}>{l.label}</option>
          ))}
        </select>
      </div>

      <div style={{ display: 'flex', width: '100%', flex: 1, gap: '0.75rem' }}>
        <div style={chartContainerStyle}>
          <h4 style={titleStyle}>📍 {posLabel} ({posUnit})</h4>
          <div style={{ flex: 1 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#2c2c2c" />
                <XAxis dataKey="time" stroke="#666" tick={{ fontSize: 9 }} />
                <YAxis stroke="#666" tick={{ fontSize: 9 }} domain={['auto', 'auto']} />
                <Tooltip content={<CustomTooltip />} />
                <Line type="monotone" dataKey="position" stroke="#f39c12" strokeWidth={2} dot={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div style={chartContainerStyle}>
          <h4 style={titleStyle}>⚡ {velLabel} ({velUnit})</h4>
          <div style={{ flex: 1 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#2c2c2c" />
                <XAxis dataKey="time" stroke="#666" tick={{ fontSize: 9 }} />
                <YAxis stroke="#666" tick={{ fontSize: 9 }} domain={['auto', 'auto']} />
                <Tooltip content={<CustomTooltip />} />
                <Line type="monotone" dataKey="velocity" stroke="#3498db" strokeWidth={2} dot={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div style={chartContainerStyle}>
          <h4 style={titleStyle}>🔺 {accLabel} ({accUnit})</h4>
          <div style={{ flex: 1 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#2c2c2c" />
                <XAxis dataKey="time" stroke="#666" tick={{ fontSize: 9 }} />
                <YAxis stroke="#666" tick={{ fontSize: 9 }} domain={['auto', 'auto']} />
                <Tooltip content={<CustomTooltip />} />
                <Line type="monotone" dataKey="acceleration" stroke="#e74c3c" strokeWidth={2} dot={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
