import { Component, useState, useEffect, useCallback, Suspense, lazy } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, AreaChart, Area,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts';
import {
  Maximize2, Minimize2, SlidersHorizontal, RefreshCw, X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const MapChart       = lazy(() => import('../components/dashboard/MapChart'));
const CustomPieChart = lazy(() => import('../components/dashboard/CustomPieChart'));

const BACKEND = 'http://localhost:5001';

const EMPTY_FILTERS = { dateStart:'', dateEnd:'', country:'', region:'', attacktype1:'', targtype1:'', weaptype1:'' };

const DEFAULT_CONFIG = {
  theme: 'dark',
  dashboardTitle: 'IATED Analytics Dashboard',
  modules: [
    { id:'1', type:'kpi',   kpiField:'total_incidents',    title:'Total Incidents',       size:'small',  color:'#3b82f6', visible:true, sortOrder:0,  filters:{...EMPTY_FILTERS} },
    { id:'2', type:'kpi',   kpiField:'total_killed',       title:'Total Killed',          size:'small',  color:'#ef4444', visible:true, sortOrder:1,  filters:{...EMPTY_FILTERS} },
    { id:'3', type:'kpi',   kpiField:'countries_affected', title:'Countries Affected',    size:'small',  color:'#10b981', visible:true, sortOrder:2,  filters:{...EMPTY_FILTERS} },
    { id:'4', type:'kpi',   kpiField:'years_covered',      title:'Years in Dataset',      size:'small',  color:'#f59e0b', visible:true, sortOrder:3,  filters:{...EMPTY_FILTERS} },
    { id:'5', type:'map',   groupBy:'country', metric:'count', limit:300, title:'Global Incident Map',        size:'full',   color:'#3b82f6', visible:true, sortOrder:4,  filters:{...EMPTY_FILTERS} },
    { id:'6', type:'bar',   groupBy:'country', metric:'count', limit:15,  title:'Top Countries by Incidents', size:'large',  color:'#3b82f6', visible:true, sortOrder:5,  filters:{...EMPTY_FILTERS} },
    { id:'7', type:'line',  groupBy:'year',    metric:'count', limit:50,  title:'Incidents Over Time',        size:'medium', color:'#10b981', visible:true, sortOrder:6,  filters:{...EMPTY_FILTERS} },
    { id:'8', type:'pie',   groupBy:'attacktype1', metric:'count', limit:10, title:'Attack Types',            size:'medium', color:'#8b5cf6', visible:true, sortOrder:7,  filters:{...EMPTY_FILTERS} },
    { id:'9', type:'donut', groupBy:'targtype1',   metric:'count', limit:10, title:'Target Types',            size:'medium', color:'#ec4899', visible:true, sortOrder:8,  filters:{...EMPTY_FILTERS} },
    { id:'10',type:'hbar',  groupBy:'weaptype1',   metric:'count', limit:10, title:'Weapon Types',            size:'medium', color:'#f59e0b', visible:true, sortOrder:9,  filters:{...EMPTY_FILTERS} },
    { id:'11',type:'area',  groupBy:'year',    metric:'nkill', limit:50,  title:'Killed Over Time',           size:'medium', color:'#ef4444', visible:true, sortOrder:10, filters:{...EMPTY_FILTERS} },
    { id:'12',type:'bar',   groupBy:'region',  metric:'count', limit:12,  title:'Incidents by Region',        size:'medium', color:'#06b6d4', visible:true, sortOrder:11, filters:{...EMPTY_FILTERS} },
    { id:'13',type:'table', groupBy:'country', metric:'count', limit:20,  title:'Top Countries (Table)',      size:'medium', color:'#3b82f6', visible:true, sortOrder:12, filters:{...EMPTY_FILTERS} },
  ],
};

const PIE_PALETTE = [
  '#3b82f6','#ef4444','#10b981','#f59e0b','#8b5cf6',
  '#ec4899','#06b6d4','#84cc16','#f97316','#a855f7',
  '#0ea5e9','#eab308',
];

const THEMES = {
  dark: {
    bg:          '#0f172a',
    cardBg:      '#1e293b',
    cardBorder:  'rgba(255,255,255,0.08)',
    text:        '#e2e8f0',
    textMuted:   '#94a3b8',
    headerBg:    '#0b172a',
    inputBg:     '#0f172a',
    inputBorder: 'rgba(255,255,255,0.15)',
    axisColor:   '#475569',
    gridColor:   'rgba(255,255,255,0.05)',
    scrollbar:   'rgba(255,255,255,0.12)',
  },
  light: {
    bg:          '#f1f5f9',
    cardBg:      '#ffffff',
    cardBorder:  '#e2e8f0',
    text:        '#0f172a',
    textMuted:   '#64748b',
    headerBg:    '#ffffff',
    inputBg:     '#f8fafc',
    inputBorder: '#d1d9e6',
    axisColor:   '#94a3b8',
    gridColor:   'rgba(0,0,0,0.05)',
    scrollbar:   'rgba(0,0,0,0.15)',
  },
};

const SIZE_COLS = { small: 3, medium: 6, large: 9, full: 12 };

// Proportional row heights: KPI rows are compact, map/pie rows get more vertical space
function computeGridTemplateRows(modules) {
  const rows = [];
  let rowTypes = [];
  let rowCols = 0;
  modules.forEach(mod => {
    const cols = SIZE_COLS[mod.size] || 6;
    if (rowCols + cols > 12 && rowTypes.length > 0) {
      rows.push(rowTypes);
      rowTypes = [mod.type];
      rowCols = cols;
    } else {
      rowTypes.push(mod.type);
      rowCols += cols;
    }
    if (rowCols >= 12) { rows.push(rowTypes); rowTypes = []; rowCols = 0; }
  });
  if (rowTypes.length) rows.push(rowTypes);
  return rows.map(types => {
    if (types.every(t => t === 'kpi'))                    return 'minmax(90px, 0.5fr)';
    if (types.some(t => t === 'map'))                     return 'minmax(400px, 4fr)';
    if (types.some(t => t === 'pie' || t === 'donut'))    return 'minmax(220px, 1.8fr)';
    return 'minmax(180px, 1fr)';
  }).join(' ');
}

const KPI_META = {
  total_incidents:  'Total Incidents',
  total_killed:     'Total Killed',
  total_ter_killed: 'Terrorist Deaths',
  total_ter_wounded:'Terrorist Wounded',
  countries_affected:'Countries Affected',
  years_covered:    'Years in Data',
};

function fmt(n) {
  const v = parseInt(n);
  if (isNaN(v)) return '—';
  if (v >= 1_000_000) return (v / 1_000_000).toFixed(1) + 'M';
  if (v >= 1_000)     return (v / 1_000).toFixed(1) + 'K';
  return v.toLocaleString();
}

// ── Recharts custom tooltip ──────────────────────────────────────────────────
function ChartTip({ active, payload, label, t }) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{
      background: t.cardBg, border: `1px solid ${t.cardBorder}`,
      borderRadius: '8px', padding: '0.5rem 0.85rem',
      fontSize: '0.78rem', color: t.text, boxShadow: '0 6px 20px rgba(0,0,0,0.35)',
    }}>
      <div style={{ fontWeight: 700, marginBottom: '4px', color: t.textMuted }}>{label}</div>
      {payload.map((p, i) => (
        <div key={i} style={{ color: p.color || t.text }}>
          {parseFloat(p.value).toLocaleString()}
        </div>
      ))}
    </div>
  );
}

// ── Spinner ──────────────────────────────────────────────────────────────────
function Spinner({ t }) {
  return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'center', height:'100%', minHeight:'80px', color: t.textMuted }}>
      <RefreshCw size={22} style={{ animation:'spin 1s linear infinite' }} />
      <style>{`@keyframes spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}`}</style>
    </div>
  );
}

// ── KPI card ─────────────────────────────────────────────────────────────────
function KPIContent({ mod, kpi }) {
  const raw = kpi ? kpi[mod.kpiField || 'total_incidents'] : null;
  return (
    <div style={{ display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', height:'100%', gap:'0.15rem', padding:'0.2rem 0.5rem 0.55rem' }}>
      <div style={{ fontSize:'1.8rem', fontWeight:800, color: mod.color || '#3b82f6', lineHeight:1.1, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', maxWidth:'100%' }}>
        {raw !== null && raw !== undefined ? fmt(raw) : '—'}
      </div>
      <div style={{ fontSize:'0.68rem', color:'inherit', opacity:0.65, textAlign:'center', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', maxWidth:'100%' }}>
        {KPI_META[mod.kpiField] || mod.kpiField}
      </div>
    </div>
  );
}

// ── Error boundary — prevents one chart crash from white-screening the page ───
class ChartErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(e) { return { error: e }; }
  componentDidCatch(e) { console.error('Chart render error:', e); }
  render() {
    if (this.state.error) {
      const msg = this.state.error?.message || String(this.state.error);
      return (
        <div style={{ display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', height:'100%', minHeight:'60px', color:'#f87171', fontSize:'0.72rem', textAlign:'center', padding:'0.5rem', gap:'4px' }}>
          <span style={{ fontWeight:700 }}>Chart error</span>
          <span style={{ opacity:0.8, fontSize:'0.65rem', maxWidth:'100%', wordBreak:'break-word' }}>{msg}</span>
        </div>
      );
    }
    return this.props.children;
  }
}

// ── Chart renderer ───────────────────────────────────────────────────────────
function ChartContent({ mod, data, kpi, t }) {
  if (mod.type === 'kpi') return <KPIContent mod={mod} kpi={kpi} />;

  if (!data || data.length === 0) {
    return (
      <div style={{ display:'flex', alignItems:'center', justifyContent:'center', height:'100%', minHeight:'60px', color: t.textMuted, fontSize:'0.82rem' }}>
        No data
      </div>
    );
  }

  const color = mod.color || '#3b82f6';
  const tip   = <ChartTip t={t} />;

  if (mod.type === 'map') {
    return (
      <Suspense fallback={<Spinner t={t} />}>
        <MapChart data={data} color={color} theme={t} />
      </Suspense>
    );
  }

  if (mod.type === 'bar') {
    return (
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top:5, right:10, left:0, bottom:data.length > 8 ? 70 : 40 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={t.gridColor} vertical={false} />
          <XAxis dataKey="label" tick={{ fill: t.axisColor, fontSize:11 }}
            angle={data.length > 8 ? -40 : 0} textAnchor={data.length > 8 ? 'end' : 'middle'} interval={0} />
          <YAxis tick={{ fill: t.axisColor, fontSize:11 }} />
          <Tooltip content={tip} />
          <Bar dataKey="value" fill={color} radius={[4,4,0,0]} name={mod.title} maxBarSize={48} />
        </BarChart>
      </ResponsiveContainer>
    );
  }

  if (mod.type === 'hbar') {
    const rev = [...data].reverse();
    return (
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rev} layout="vertical" margin={{ top:5, right:30, left:130, bottom:5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={t.gridColor} horizontal={false} />
          <XAxis type="number" tick={{ fill: t.axisColor, fontSize:11 }} />
          <YAxis type="category" dataKey="label" tick={{ fill: t.axisColor, fontSize:11 }} width={125} />
          <Tooltip content={tip} />
          <Bar dataKey="value" fill={color} radius={[0,4,4,0]} name={mod.title} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    );
  }

  if (mod.type === 'line') {
    return (
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top:5, right:20, left:0, bottom:5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={t.gridColor} />
          <XAxis dataKey="label" tick={{ fill: t.axisColor, fontSize:11 }} />
          <YAxis tick={{ fill: t.axisColor, fontSize:11 }} />
          <Tooltip content={tip} />
          <Line type="monotone" dataKey="value" stroke={color} strokeWidth={2.5}
            dot={{ fill: color, r:3, strokeWidth:0 }} activeDot={{ r:5 }} name={mod.title} />
        </LineChart>
      </ResponsiveContainer>
    );
  }

  if (mod.type === 'area') {
    const gId = `ag-${mod.id}`;
    return (
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top:5, right:20, left:0, bottom:5 }}>
          <defs>
            <linearGradient id={gId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%"  stopColor={color} stopOpacity={0.45} />
              <stop offset="95%" stopColor={color} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={t.gridColor} />
          <XAxis dataKey="label" tick={{ fill: t.axisColor, fontSize:11 }} />
          <YAxis tick={{ fill: t.axisColor, fontSize:11 }} />
          <Tooltip content={tip} />
          <Area type="monotone" dataKey="value" stroke={color} strokeWidth={2.5}
            fill={`url(#${gId})`} dot={false} activeDot={{ r:5 }} name={mod.title} />
        </AreaChart>
      </ResponsiveContainer>
    );
  }

  if (mod.type === 'pie' || mod.type === 'donut') {
    const FACTORY_COLORS = ['#4100F5','#CDF564','#9BF0E1','#F037A5','#FF4632','#191414'];
    const piePalette = mod.palette === 'factory' ? FACTORY_COLORS : undefined;
    return (
      <Suspense fallback={<Spinner t={t} />}>
        <CustomPieChart data={data} donut={mod.type === 'donut'} theme={t} palette={piePalette} />
      </Suspense>
    );
  }

  if (mod.type === 'table') {
    return (
      <div style={{ overflowX:'auto', height:'100%', overflowY:'auto' }}>
        <table style={{ width:'100%', borderCollapse:'collapse', fontSize:'0.8rem' }}>
          <thead>
            <tr>
              {['#','Label','Value'].map(h => (
                <th key={h} style={{
                  padding:'0.4rem 0.6rem', textAlign: h === 'Value' ? 'right' : 'left',
                  color: t.textMuted, borderBottom:`1px solid ${t.cardBorder}`,
                  position:'sticky', top:0, background: t.cardBg, fontWeight:600,
                }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((row, i) => (
              <tr key={i} style={{ borderBottom:`1px solid ${t.cardBorder}` }}>
                <td style={{ padding:'0.35rem 0.6rem', color: t.textMuted, width:'30px' }}>{i+1}</td>
                <td style={{ padding:'0.35rem 0.6rem', color: t.text }}>{row.label}</td>
                <td style={{ padding:'0.35rem 0.6rem', textAlign:'right', color, fontWeight:600 }}>
                  {parseFloat(row.value).toLocaleString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return null;
}

// ── Module card ──────────────────────────────────────────────────────────────
function ModuleCard({ mod, t, loading, children }) {
  const cols    = SIZE_COLS[mod.size] || 6;
  const isKpi   = mod.type === 'kpi';
  const isMap   = mod.type === 'map';

  return (
    <div style={{
      gridColumn: `span ${cols}`,
      background: t.cardBg,
      borderRadius: '12px',
      border: `1px solid ${t.cardBorder}`,
      padding: isKpi ? '0.6rem 1rem' : '1rem',
      display:'flex', flexDirection:'column',
      height: '100%', overflow:'hidden', boxSizing:'border-box',
    }}>
      {!isKpi && mod.title && (
        <div style={{
          fontSize:'0.72rem', fontWeight:700, color: t.textMuted,
          textTransform:'uppercase', letterSpacing:'0.07em',
          marginBottom:'0.75rem',
          borderBottom: `1px solid ${t.cardBorder}`, paddingBottom:'0.5rem',
        }}>
          {mod.title}
        </div>
      )}
      <div style={{ flex:1, minHeight:0, display:'flex', flexDirection:'column', paddingBottom:'0.5rem' }}>
        {loading ? <Spinner t={t} /> : children}
      </div>
    </div>
  );
}

// ── Select filter ────────────────────────────────────────────────────────────
function FilterSelect({ label, value, onChange, options, t }) {
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:'4px' }}>
      <label style={{ fontSize:'0.72rem', fontWeight:600, color: t.textMuted, textTransform:'uppercase', letterSpacing:'0.05em' }}>
        {label}
      </label>
      <select value={value} onChange={e => onChange(e.target.value)} style={{
        background: t.inputBg, border:`1px solid ${t.inputBorder}`,
        borderRadius:'6px', color: t.text, padding:'0.38rem 0.6rem',
        fontSize:'0.8rem', cursor:'pointer', minWidth:'150px',
      }}>
        <option value="">All</option>
        {options.map(o => <option key={o.code ?? o.value} value={o.value}>{o.value}</option>)}
      </select>
    </div>
  );
}

// ── Main component ───────────────────────────────────────────────────────────
export default function PublicDashboard() {
  const navigate = useNavigate();
  const { user, login } = useAuth();

  const [config, setConfig]             = useState(null);
  const [theme, setTheme]               = useState('dark');
  const [filters, setFilters]           = useState({ dateStart:'', dateEnd:'', country:'', region:'', attacktype1:'', targtype1:'', weaptype1:'' });
  const [filterOpts, setFilterOpts]     = useState({ countries:[], regions:[], attackTypes:[], targTypes:[], weapTypes:[] });
  const [moduleData, setModuleData]     = useState({});
  const [kpiData, setKpiData]           = useState(null);
  const [loading, setLoading]           = useState({});
  const [showFilters, setShowFilters]   = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Login modal state
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [loginEmail, setLoginEmail]         = useState('');
  const [loginPassword, setLoginPassword]   = useState('');
  const [loginError, setLoginError]         = useState('');
  const [loginLoading, setLoginLoading]     = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    setLoginLoading(true);
    try {
      await login(loginEmail, loginPassword);
      setShowLoginModal(false);
      navigate('/data-entry');
    } catch (err) {
      setLoginError(err.message);
    } finally {
      setLoginLoading(false);
    }
  };

  const t = THEMES[theme] || THEMES.dark;

  // Load config — theme is set by admin config only, not toggleable by public
  useEffect(() => {
    fetch(`${BACKEND}/api/dashboard/config`)
      .then(r => r.json())
      .then(cfg => { setConfig(cfg); setTheme(cfg.theme || 'dark'); })
      .catch(() => { setConfig(DEFAULT_CONFIG); setTheme(DEFAULT_CONFIG.theme); });
  }, []);

  // Load filter option lists
  useEffect(() => {
    const get = url => fetch(url).then(r => r.json()).catch(() => []);
    Promise.all([
      get(`${BACKEND}/api/options/country`),
      get(`${BACKEND}/api/options/region`),
      get(`${BACKEND}/api/options/attacktype1`),
      get(`${BACKEND}/api/options/targtype1`),
      get(`${BACKEND}/api/options/weaptype1`),
    ]).then(([countries, regions, attackTypes, targTypes, weapTypes]) =>
      setFilterOpts({ countries, regions, attackTypes, targTypes, weapTypes })
    );
  }, []);

  // Build URLSearchParams from global filters, optionally merged with per-module filters.
  // Per-module values take precedence over global values when both are set.
  const filterParams = useCallback((extra = {}, modFilters = {}) => {
    const merged = {
      dateStart:   modFilters.dateStart   || filters.dateStart,
      dateEnd:     modFilters.dateEnd     || filters.dateEnd,
      country:     modFilters.country     || filters.country,
      region:      modFilters.region      || filters.region,
      attacktype1: modFilters.attacktype1 || filters.attacktype1,
      targtype1:   modFilters.targtype1   || filters.targtype1,
      weaptype1:   modFilters.weaptype1   || filters.weaptype1,
    };
    const p = new URLSearchParams();
    if (merged.dateStart)   p.append('dateStart',   merged.dateStart);
    if (merged.dateEnd)     p.append('dateEnd',     merged.dateEnd);
    if (merged.country)     p.append('country',     merged.country);
    if (merged.region)      p.append('region',      merged.region);
    if (merged.attacktype1) p.append('attacktype1', merged.attacktype1);
    if (merged.targtype1)   p.append('targtype1',   merged.targtype1);
    if (merged.weaptype1)   p.append('weaptype1',   merged.weaptype1);
    Object.entries(extra).forEach(([k, v]) => v !== undefined && v !== '' && p.append(k, v));
    return p.toString();
  }, [filters]);

  // Load KPI
  useEffect(() => {
    fetch(`${BACKEND}/api/dashboard/kpi?${filterParams()}`)
      .then(r => r.json()).then(setKpiData).catch(() => {});
  }, [filterParams]);

  // Load per-module chart data — per-module filters take precedence over global filters
  useEffect(() => {
    if (!config) return;
    config.modules
      .filter(m => m.visible && m.type !== 'kpi')
      .forEach(mod => {
        const qs = filterParams(
          { groupBy: mod.groupBy, metric: mod.metric || 'count', limit: mod.limit || 20 },
          mod.filters || {},
        );
        setLoading(p => ({ ...p, [mod.id]: true }));
        fetch(`${BACKEND}/api/dashboard/aggregated?${qs}`)
          .then(r => r.json())
          .then(d => {
            setModuleData(p => ({ ...p, [mod.id]: Array.isArray(d) ? d : [] }));
            setLoading(p => ({ ...p, [mod.id]: false }));
          })
          .catch(() => setLoading(p => ({ ...p, [mod.id]: false })));
      });
  }, [config, filterParams]);

  // Fullscreen
  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
    else document.exitFullscreen().catch(() => {});
  }, []);
  useEffect(() => {
    const h = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', h);
    return () => document.removeEventListener('fullscreenchange', h);
  }, []);

  const setFilter = (k, v) => setFilters(p => ({ ...p, [k]: v }));
  const clearFilters = () => setFilters({ dateStart:'', dateEnd:'', country:'', region:'', attacktype1:'', targtype1:'', weaptype1:'' });
  const activeCount  = Object.values(filters).filter(Boolean).length;

  if (!config) {
    return (
      <div style={{ background:'#0f172a', minHeight:'100vh', display:'flex', alignItems:'center', justifyContent:'center', color:'#94a3b8', fontFamily:'"Inter",sans-serif', fontSize:'0.9rem' }}>
        Loading dashboard…
      </div>
    );
  }

  const modules = [...(config.modules || [])]
    .filter(m => m.visible)
    .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));

  // ── Btn helpers ──
  const btnBase = {
    display:'flex', alignItems:'center', justifyContent:'center',
    border:`1px solid ${t.cardBorder}`, borderRadius:'6px',
    background: t.cardBg, color: t.textMuted, cursor:'pointer', fontFamily:'inherit',
  };

  return (
    <>
    <div style={{
      background: t.bg, height:'100vh', overflow:'hidden',
      display:'flex', flexDirection:'column',
      fontFamily:'"Helvetica Neue",Helvetica', color: t.text,
    }}>

      {/* ── HEADER ── */}
      <header style={{
        flexShrink:0, zIndex:200,
        background: t.headerBg, borderBottom:`1px solid ${t.cardBorder}`,
        height:'60px', display:'flex', alignItems:'center',
        padding:'0 1.5rem', gap:'0.65rem',
      }}>
        {/* Logo */}
        <div style={{ display:'flex', flexDirection:'column', alignItems:'flex-start', flexShrink:0 }}>
          <span style={{ fontSize:'1.35rem', fontWeight:900, color: t.text, letterSpacing:'0.3em', lineHeight:1 }}>IATED</span>
          <div style={{ width:'28px', height:'2px', background:'#3b82f6', borderRadius:'1px', marginTop:'3px' }} />
        </div>

        {config.dashboardTitle && (
          <span style={{ fontSize:'0.78rem', color: t.textMuted, fontWeight:500, letterSpacing:'0.02em' }}>
            {config.dashboardTitle}
          </span>
        )}

        <div style={{ flex:1 }} />

        {/* Filters button */}
        <button
          onClick={() => setShowFilters(p => !p)}
          style={{
            ...btnBase,
            gap:'0.4rem', padding:'0.38rem 0.75rem', fontSize:'0.78rem', fontWeight:500,
            background: showFilters ? '#3b82f6' : t.cardBg,
            color:      showFilters ? '#fff'    : t.textMuted,
            border:     `1px solid ${showFilters ? '#3b82f6' : t.cardBorder}`,
          }}
        >
          <SlidersHorizontal size={14} />
          Filters
          {activeCount > 0 && (
            <span style={{ background:'#ef4444', color:'#fff', borderRadius:'10px', padding:'0 5px', fontSize:'0.68rem', fontWeight:700 }}>
              {activeCount}
            </span>
          )}
        </button>

        {/* Fullscreen */}
        <button onClick={toggleFullscreen} style={{ ...btnBase, width:'32px', height:'32px' }}>
          {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
        </button>

        {/* Login / Enter System */}
        {user ? (
          <button onClick={() => navigate('/data-entry')} style={{
            background:'#112a5c', color:'#fff', border:'none',
            borderRadius:'6px', padding:'0.38rem 1rem',
            fontSize:'0.78rem', fontWeight:600, cursor:'pointer', fontFamily:'inherit',
          }}>
            Enter System →
          </button>
        ) : (
          <button onClick={() => setShowLoginModal(true)} style={{
            background:'#112a5c', color:'#fff', border:'none',
            borderRadius:'6px', padding:'0.38rem 1rem',
            fontSize:'0.78rem', fontWeight:600, cursor:'pointer', fontFamily:'inherit',
          }}>
            Login
          </button>
        )}
      </header>

      {/* ── FILTER PANEL ── */}
      {showFilters && (
        <div style={{
          flexShrink:0,
          background: t.cardBg, borderBottom:`1px solid ${t.cardBorder}`,
          padding:'1rem 1.5rem', display:'flex', flexWrap:'wrap', gap:'1rem', alignItems:'flex-end',
        }}>
          {/* Date range */}
          {[['dateStart','From Date'],['dateEnd','To Date']].map(([key, lbl]) => (
            <div key={key} style={{ display:'flex', flexDirection:'column', gap:'4px' }}>
              <label style={{ fontSize:'0.72rem', fontWeight:600, color: t.textMuted, textTransform:'uppercase', letterSpacing:'0.05em' }}>{lbl}</label>
              <input type="date" value={filters[key]} onChange={e => setFilter(key, e.target.value)}
                style={{ background: t.inputBg, border:`1px solid ${t.inputBorder}`, borderRadius:'6px', color: t.text, padding:'0.38rem 0.6rem', fontSize:'0.8rem' }} />
            </div>
          ))}

          <FilterSelect label="Country"     value={filters.country}     onChange={v => setFilter('country', v)}     options={filterOpts.countries}   t={t} />
          <FilterSelect label="Region"      value={filters.region}      onChange={v => setFilter('region', v)}      options={filterOpts.regions}     t={t} />
          <FilterSelect label="Attack Type" value={filters.attacktype1} onChange={v => setFilter('attacktype1', v)} options={filterOpts.attackTypes}  t={t} />
          <FilterSelect label="Target Type" value={filters.targtype1}   onChange={v => setFilter('targtype1', v)}   options={filterOpts.targTypes}    t={t} />
          <FilterSelect label="Weapon Type" value={filters.weaptype1}   onChange={v => setFilter('weaptype1', v)}   options={filterOpts.weapTypes}    t={t} />

          {activeCount > 0 && (
            <button onClick={clearFilters} style={{
              display:'flex', alignItems:'center', gap:'0.4rem',
              background:'#ef4444', color:'#fff', border:'none',
              borderRadius:'6px', padding:'0.42rem 0.8rem',
              fontSize:'0.78rem', fontWeight:500, cursor:'pointer', fontFamily:'inherit', alignSelf:'flex-end',
            }}>
              <X size={13} /> Clear All
            </button>
          )}
        </div>
      )}

      {/* ── DASHBOARD GRID ── */}
      <div style={{
        flex:1, overflow:'auto',
        display:'grid', gridTemplateColumns:'repeat(12,1fr)',
        gridTemplateRows: computeGridTemplateRows(modules),
        gap:'1rem', padding:'1.25rem 1.5rem', boxSizing:'border-box',
        alignContent:'start',
      }}>
        {modules.map(mod => (
          <ModuleCard key={mod.id} mod={mod} t={t} loading={loading[mod.id]}>
            <ChartErrorBoundary key={mod.id}>
              <ChartContent
                mod={mod}
                data={moduleData[mod.id] || []}
                kpi={kpiData}
                t={t}
              />
            </ChartErrorBoundary>
          </ModuleCard>
        ))}
      </div>
    </div>

    {/* ── LOGIN MODAL ── */}
    {showLoginModal && (
      <div style={{
        position:'fixed', inset:0,
        backgroundColor:'rgba(0,0,0,0.6)', backdropFilter:'blur(4px)',
        display:'flex', alignItems:'center', justifyContent:'center', zIndex:9000
      }}>
        <div style={{
          backgroundColor:'#1e293b', borderRadius:'16px', padding:'2rem',
          width:'100%', maxWidth:'360px',
          border:'1px solid rgba(255,255,255,0.1)',
          boxShadow:'0 25px 50px -12px rgba(0,0,0,0.7)'
        }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'1.5rem' }}>
            <div>
              <div style={{ fontSize:'1.1rem', fontWeight:700, color:'#ffffff' }}>Sign in</div>
              <div style={{ fontSize:'0.78rem', color:'#94a3b8', marginTop:'2px' }}>Access the data management system</div>
            </div>
            <button onClick={() => { setShowLoginModal(false); setLoginError(''); }} style={{ background:'none', border:'none', color:'#64748b', cursor:'pointer', padding:'4px' }}>
              <X size={18} />
            </button>
          </div>

          {loginError && (
            <div style={{ backgroundColor:'rgba(239,68,68,0.1)', border:'1px solid rgba(239,68,68,0.25)', borderRadius:'8px', padding:'0.65rem 0.85rem', marginBottom:'1.25rem', fontSize:'0.82rem', color:'#fca5a5' }}>
              {loginError}
            </div>
          )}

          <form onSubmit={handleLogin} style={{ display:'flex', flexDirection:'column', gap:'1rem' }}>
            <div>
              <label style={{ display:'block', fontSize:'0.75rem', fontWeight:600, color:'#94a3b8', marginBottom:'0.4rem', textTransform:'uppercase', letterSpacing:'0.5px' }}>Email</label>
              <input
                type="email" value={loginEmail} onChange={e => setLoginEmail(e.target.value)}
                required placeholder="you@example.com" autoFocus
                style={{ width:'100%', padding:'0.6rem 0.85rem', borderRadius:'8px', border:'1px solid rgba(255,255,255,0.12)', backgroundColor:'rgba(255,255,255,0.05)', color:'#ffffff', fontSize:'0.875rem', outline:'none', boxSizing:'border-box' }}
              />
            </div>
            <div>
              <label style={{ display:'block', fontSize:'0.75rem', fontWeight:600, color:'#94a3b8', marginBottom:'0.4rem', textTransform:'uppercase', letterSpacing:'0.5px' }}>Password</label>
              <input
                type="password" value={loginPassword} onChange={e => setLoginPassword(e.target.value)}
                required placeholder="••••••••"
                style={{ width:'100%', padding:'0.6rem 0.85rem', borderRadius:'8px', border:'1px solid rgba(255,255,255,0.12)', backgroundColor:'rgba(255,255,255,0.05)', color:'#ffffff', fontSize:'0.875rem', outline:'none', boxSizing:'border-box' }}
              />
            </div>
            <button type="submit" disabled={loginLoading} style={{ marginTop:'0.25rem', padding:'0.7rem', borderRadius:'8px', border:'none', backgroundColor: loginLoading ? '#475569' : '#2563eb', color:'#ffffff', fontSize:'0.875rem', fontWeight:700, cursor: loginLoading ? 'not-allowed' : 'pointer' }}>
              {loginLoading ? 'Signing in...' : 'Sign in'}
            </button>
          </form>
        </div>
      </div>
    )}
    </>
  );
}
