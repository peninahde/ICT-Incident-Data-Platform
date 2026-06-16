import { useState, useEffect, useMemo, useCallback, useRef } from 'react';

const GEO_URL = 'https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json';

// Latitude crop: cut off Antarctica and extreme Arctic
const LAT_MAX = 82;
const LAT_MIN = -58;

// GTD country name → Natural Earth / world-atlas country name
const NAME_MAP = {
  'United States':                'United States of America',
  'United Kingdom':               'United Kingdom',
  'South Korea':                  'South Korea',
  'North Korea':                  'North Korea',
  'Czech Republic':               'Czechia',
  'Republic of Congo':            'Republic of the Congo',
  'Democratic Republic of Congo': 'Democratic Republic of the Congo',
  'Ivory Coast':                  "Côte d'Ivoire",
  'Russia':                       'Russia',
  'Iran':                         'Iran',
  'Syria':                        'Syria',
  'Bosnia-Herzegovina':           'Bosnia and Herz.',
  'Macedonia':                    'North Macedonia',
  'Kosovo':                       'Kosovo',
  'Palestinian Authority':        'Palestine',
  'West Bank and Gaza Strip':     'Palestine',
  'Tanzania':                     'Tanzania',
  'Vietnam':                      'Vietnam',
  'Laos':                         'Laos',
  'Bolivia':                      'Bolivia',
  'Venezuela':                    'Venezuela',
};

function hexToRgb(hex) {
  const h = (hex || '#3b82f6').replace('#', '');
  return {
    r: parseInt(h.slice(0, 2), 16) || 0,
    g: parseInt(h.slice(2, 4), 16) || 0,
    b: parseInt(h.slice(4, 6), 16) || 0,
  };
}

function buildColor(value, maxValue, hex) {
  if (!value || maxValue === 0) return null;
  const { r, g, b } = hexToRgb(hex);
  const intensity = Math.pow(value / maxValue, 0.45);
  const alpha = 0.15 + intensity * 0.85;
  return `rgba(${r},${g},${b},${alpha})`;
}

// Mercator y value (0..1 over full world)
function mercatorY(lat) {
  const clamped = Math.max(-89.9, Math.min(89.9, lat));
  const sinLat = Math.sin(clamped * Math.PI / 180);
  return 0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI);
}

// Precompute crop bounds (constants, computed once)
const Y_TOP   = mercatorY(LAT_MAX);
const Y_BOT   = mercatorY(LAT_MIN);
const Y_RANGE = Y_BOT - Y_TOP;

// Project [lng, lat] → SVG coordinates in a 1000×500 viewBox
function project(lng, lat) {
  const x = ((lng + 180) / 360) * 1000;
  const y = ((mercatorY(lat) - Y_TOP) / Y_RANGE) * 500;
  return { x, y };
}

// Convert a coordinate ring to an SVG path string.
// Handles anti-meridian crossings by starting a new subpath (M) instead of
// drawing a line across the entire map.
function ringToPath(ring) {
  if (!ring || ring.length < 2) return '';
  let d = '';
  let prevLng = null;
  for (const pt of ring) {
    const lng = pt[0];
    const lat = Math.max(LAT_MIN - 5, Math.min(LAT_MAX + 5, pt[1]));
    const { x, y } = project(lng, lat);
    const px = x.toFixed(1);
    const py = y.toFixed(1);
    if (prevLng !== null && Math.abs(lng - prevLng) > 180) {
      d += ` M${px},${py}`;          // anti-meridian jump → lift pen
    } else {
      d += d === '' ? `M${px},${py}` : ` L${px},${py}`;
    }
    prevLng = lng;
  }
  return d + ' Z';
}

function geometryToPath(geometry) {
  if (!geometry) return '';
  const rings =
    geometry.type === 'Polygon'      ? geometry.coordinates :
    geometry.type === 'MultiPolygon' ? geometry.coordinates.flat(1) : [];
  return rings.map(ringToPath).filter(Boolean).join(' ');
}

// Inline topojson → features (avoids library import)
function topojsonToFeatures(world) {
  const arcs = world.arcs || [];
  const sc   = world.transform?.scale     || [1, 1];
  const tr   = world.transform?.translate || [0, 0];

  function arcToCoords(idx) {
    const rev = idx < 0;
    const arc = arcs[rev ? ~idx : idx];
    if (!arc) return [];
    let cx = 0, cy = 0;
    const pts = arc.map(pt => { cx += pt[0]; cy += pt[1]; return [cx * sc[0] + tr[0], cy * sc[1] + tr[1]]; });
    return rev ? pts.reverse() : pts;
  }

  return (world.objects?.countries?.geometries || []).map(geom => {
    const resolveRing = arcs => arcs.flatMap(arcToCoords);
    let geometry = null;
    if (geom.type === 'Polygon') {
      geometry = { type: 'Polygon', coordinates: geom.arcs.map(resolveRing) };
    } else if (geom.type === 'MultiPolygon') {
      geometry = { type: 'MultiPolygon', coordinates: geom.arcs.map(rs => rs.map(resolveRing)) };
    }
    return { id: geom.id, name: geom.properties?.name || '', geometry };
  });
}

export default function MapChart({ data = [], color = '#3b82f6', theme = {} }) {
  const [features, setFeatures] = useState([]);
  const [tooltip, setTooltip]   = useState(null);
  const [zoom, setZoom]         = useState({ scale: 1, tx: 0, ty: 0 });
  const dragging                = useRef(null);
  const svgWrapRef              = useRef(null);

  useEffect(() => {
    fetch(GEO_URL)
      .then(r => r.json())
      .then(world => setFeatures(topojsonToFeatures(world)))
      .catch(() => {});
  }, []);

  const { dataMap, maxValue } = useMemo(() => {
    const map = {};
    let max = 0;
    data.forEach(d => {
      const name = NAME_MAP[d.label] || d.label;
      const val = parseFloat(d.value) || 0;
      map[name] = val;
      if (val > max) max = val;
    });
    return { dataMap: map, maxValue: max };
  }, [data]);

  // Zoom centered on mouse position
  const handleWheel = useCallback(e => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.25 : 1 / 1.25;
    const rect = svgWrapRef.current?.getBoundingClientRect();
    if (!rect) return;
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    setZoom(z => {
      const newScale = Math.max(1, Math.min(10, z.scale * factor));
      const sf = newScale / z.scale;
      return { scale: newScale, tx: mx - (mx - z.tx) * sf, ty: my - (my - z.ty) * sf };
    });
  }, []);

  const handleMouseDown = useCallback(e => {
    dragging.current = { sx: e.clientX, sy: e.clientY, tx: zoom.tx, ty: zoom.ty };
  }, [zoom.tx, zoom.ty]);

  const handleMouseMove = useCallback(e => {
    if (!dragging.current) return;
    setZoom(z => ({
      ...z,
      tx: dragging.current.tx + (e.clientX - dragging.current.sx),
      ty: dragging.current.ty + (e.clientY - dragging.current.sy),
    }));
  }, []);

  const handleMouseUp = useCallback(() => { dragging.current = null; }, []);

  const resetZoom = useCallback(() => setZoom({ scale: 1, tx: 0, ty: 0 }), []);

  const isDark    = theme.bg && (theme.bg.startsWith('#0') || theme.bg.startsWith('#1'));
  const emptyFill = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.07)';
  const strokeCol = isDark ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.14)';

  const isZoomed = zoom.scale !== 1 || zoom.tx !== 0 || zoom.ty !== 0;

  return (
    <div
      ref={svgWrapRef}
      style={{ width:'100%', height:'100%', minHeight:'180px', position:'relative', overflow:'hidden', cursor: zoom.scale > 1 ? 'grab' : 'default' }}
      onWheel={handleWheel}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      {features.length > 0 ? (
        <svg
          viewBox="0 0 1000 500"
          style={{
            display:'block', width:'100%', height:'100%',
            transform: `translate(${zoom.tx}px, ${zoom.ty}px) scale(${zoom.scale})`,
            transformOrigin: '0 0',
          }}
          preserveAspectRatio="xMidYMid meet"
        >
          {features.map(feat => {
            const value = dataMap[feat.name] || 0;
            const fill  = value > 0 ? (buildColor(value, maxValue, color) || emptyFill) : emptyFill;
            const d     = geometryToPath(feat.geometry);
            if (!d) return null;
            return (
              <path
                key={feat.id}
                d={d}
                fill={fill}
                stroke={strokeCol}
                strokeWidth={0.5}
                onMouseEnter={e => {
                  if (value > 0) setTooltip({ name: feat.name, value, x: e.clientX, y: e.clientY });
                }}
                onMouseMove={e => {
                  if (tooltip) setTooltip(t => ({ ...t, x: e.clientX, y: e.clientY }));
                }}
                onMouseLeave={() => setTooltip(null)}
              />
            );
          })}
        </svg>
      ) : (
        <div style={{ display:'flex', alignItems:'center', justifyContent:'center', height:'100%', color: theme.textMuted || '#94a3b8', fontSize:'0.8rem' }}>
          Loading map...
        </div>
      )}

      {/* Zoom reset */}
      {isZoomed && (
        <button
          onClick={resetZoom}
          style={{
            position:'absolute', top:'8px', right:'8px',
            background: theme.cardBg || '#1e293b',
            border: `1px solid ${theme.cardBorder || 'rgba(255,255,255,0.12)'}`,
            borderRadius:'5px', color: theme.textMuted || '#94a3b8',
            fontSize:'0.68rem', padding:'3px 8px', cursor:'pointer', fontFamily:'inherit',
          }}
        >
          Reset
        </button>
      )}

      {/* Tooltip */}
      {tooltip && (
        <div style={{
          position:'fixed', top: tooltip.y + 12, left: tooltip.x + 12, pointerEvents:'none', zIndex:999,
          background: theme.cardBg || '#1e293b',
          border: `1px solid ${theme.cardBorder || 'rgba(255,255,255,0.1)'}`,
          borderRadius:'8px', padding:'0.35rem 0.7rem',
          fontSize:'0.78rem', color: theme.text || '#e2e8f0',
          boxShadow:'0 4px 12px rgba(0,0,0,0.35)',
          display:'flex', gap:'0.4rem', alignItems:'center',
        }}>
          <strong>{tooltip.name}</strong>
          <span style={{ color, fontWeight:600 }}>
            {parseFloat(tooltip.value).toLocaleString()}
          </span>
        </div>
      )}

      {/* Legend */}
      {maxValue > 0 && (
        <div style={{
          position:'absolute', bottom:'8px', right:'8px',
          display:'flex', flexDirection:'column', gap:'3px', alignItems:'flex-end',
          pointerEvents:'none',
        }}>
          <span style={{ fontSize:'0.62rem', color: theme.textMuted || '#94a3b8' }}>
            {maxValue.toLocaleString()} max
          </span>
          <div style={{
            width:'72px', height:'7px', borderRadius:'4px',
            background: `linear-gradient(to right, rgba(${Object.values(hexToRgb(color)).join(',')},0.15), ${color})`,
            border: `1px solid ${theme.cardBorder || 'rgba(255,255,255,0.1)'}`,
          }} />
          <span style={{ fontSize:'0.62rem', color: theme.textMuted || '#94a3b8' }}>0</span>
        </div>
      )}
    </div>
  );
}
