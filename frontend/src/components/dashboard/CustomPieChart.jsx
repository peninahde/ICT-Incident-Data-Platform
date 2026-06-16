import { useState } from 'react';

const PALETTE = [
  '#3b82f6','#ef4444','#10b981','#f59e0b','#8b5cf6',
  '#ec4899','#06b6d4','#84cc16','#f97316','#a855f7',
  '#0ea5e9','#eab308',
];

function pt(r, deg) {
  const rad = deg * Math.PI / 180;
  return { x: 50 + r * Math.cos(rad), y: 50 + r * Math.sin(rad) };
}

function arcPath(start, end, outerR, innerR, expanded) {
  const R = expanded ? outerR + 2.5 : outerR;
  const large = (end - start) > 180 ? 1 : 0;
  const p1 = pt(R, start), p2 = pt(R, end);
  if (innerR === 0) {
    return `M50,50 L${p1.x.toFixed(2)},${p1.y.toFixed(2)} A${R},${R} 0 ${large} 1 ${p2.x.toFixed(2)},${p2.y.toFixed(2)} Z`;
  }
  const p3 = pt(innerR, end), p4 = pt(innerR, start);
  return `M${p1.x.toFixed(2)},${p1.y.toFixed(2)} A${R},${R} 0 ${large} 1 ${p2.x.toFixed(2)},${p2.y.toFixed(2)} L${p3.x.toFixed(2)},${p3.y.toFixed(2)} A${innerR},${innerR} 0 ${large} 0 ${p4.x.toFixed(2)},${p4.y.toFixed(2)} Z`;
}

export default function CustomPieChart({ data = [], donut = false, theme = {} }) {
  const [hovered, setHovered] = useState(null);

  const total = data.reduce((s, d) => s + (parseFloat(d.value) || 0), 0);
  if (!data.length || total === 0) return null;

  const R   = 42;
  const rIn = donut ? R * 0.48 : 0;

  let angle = -90;
  const slices = data.map((d, i) => {
    const value = parseFloat(d.value) || 0;
    const sweep = (value / total) * 360;
    const slice = { label: d.label, value, start: angle, end: angle + sweep, fill: PALETTE[i % PALETTE.length] };
    angle += sweep;
    return slice;
  });

  const hov = slices.find(s => s.label === hovered);
  const t = theme;

  return (
    <div style={{ position:'relative', width:'100%', height:'100%', display:'flex', flexDirection:'column', minHeight:0 }}>
      <svg
        viewBox="0 0 100 100"
        style={{ flex:1, minHeight:0, display:'block', width:'100%', overflow:'visible' }}
      >
        {slices.map(s => {
          const isHov = hovered === s.label;
          const mid = (s.start + s.end) / 2;
          const pct = (s.value / total) * 100;
          const lR  = rIn > 0 ? (R + rIn) / 2 : R * 0.62;
          const lp  = pt(lR, mid);

          return (
            <g
              key={s.label}
              onMouseEnter={() => setHovered(s.label)}
              onMouseLeave={() => setHovered(null)}
              style={{ cursor:'pointer' }}
            >
              <path
                d={arcPath(s.start, s.end, R, rIn, isHov)}
                fill={s.fill}
                opacity={hovered && !isHov ? 0.45 : 1}
              />
              {pct > 4 && (
                <text
                  x={lp.x} y={lp.y}
                  textAnchor="middle" dominantBaseline="middle"
                  fontSize="3.6" fontWeight="700" fill="#fff"
                  style={{ pointerEvents:'none', userSelect:'none' }}
                >
                  {pct.toFixed(0)}%
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {/* Hover tooltip */}
      {hov && (
        <div style={{
          position:'absolute', top:'6px', left:'6px', pointerEvents:'none',
          background: t.cardBg || '#1e293b',
          border: `1px solid ${t.cardBorder || 'rgba(255,255,255,0.12)'}`,
          borderRadius:'7px', padding:'0.3rem 0.65rem',
          fontSize:'0.76rem', color: t.text || '#e2e8f0',
          boxShadow:'0 4px 14px rgba(0,0,0,0.35)',
          display:'flex', gap:'0.5rem', alignItems:'center',
        }}>
          <span style={{ width:'9px', height:'9px', borderRadius:'2px', background:hov.fill, flexShrink:0, display:'inline-block' }}/>
          <span style={{ fontWeight:600 }}>{hov.label}</span>
          <span style={{ color: t.textMuted || '#94a3b8' }}>
            {hov.value.toLocaleString()} &nbsp;·&nbsp; {(hov.value / total * 100).toFixed(1)}%
          </span>
        </div>
      )}
    </div>
  );
}
