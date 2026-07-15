import { Component, useState, useEffect, useCallback, useRef, Suspense, lazy } from 'react';
import { useNavigate } from 'react-router-dom';
import PublishPanel from './PublishPanel';
import {
  BarChart, Bar, LineChart, Line,
  PieChart as RPieChart, Pie, Cell,
  AreaChart, Area,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts';
import {
  Save, Check, X, Eye, EyeOff, Trash2, GripVertical, ExternalLink, RefreshCw,
  ChevronLeft, BarChart2, TrendingUp, PieChart as LucidePie, Map, Hash, Table, Activity,
  AlignLeft, PanelRight, PanelRightClose,
} from 'lucide-react';

const MapChart       = lazy(() => import('../components/dashboard/MapChart'));
const CustomPieChart = lazy(() => import('../components/dashboard/CustomPieChart'));

import { API_BASE } from '../config';
const BACKEND = API_BASE;

// ── Constants ─────────────────────────────────────────────────────────────────

const MODULE_TYPES = [
  { id:'kpi',   label:'KPI Card',    icon:Hash,        desc:'Single stat number' },
  { id:'bar',   label:'Bar Chart',   icon:BarChart2,   desc:'Vertical bars' },
  { id:'hbar',  label:'Horiz. Bar',  icon:AlignLeft,   desc:'Horizontal bars' },
  { id:'line',  label:'Line Chart',  icon:TrendingUp,  desc:'Trend over time' },
  { id:'area',  label:'Area Chart',  icon:Activity,    desc:'Filled area' },
  { id:'pie',   label:'Pie Chart',   icon:LucidePie,   desc:'Circular segments' },
  { id:'donut', label:'Donut',       icon:LucidePie,   desc:'Pie with centre hole' },
  { id:'map',   label:'World Map',   icon:Map,         desc:'Geographic choropleth' },
  { id:'table', label:'Table',       icon:Table,       desc:'Ranked data list' },
];

const GROUPBY_OPTIONS = [
  { value:'country',     label:'Country' },
  { value:'region',      label:'Region' },
  { value:'attacktype1', label:'Attack Type' },
  { value:'targtype1',   label:'Target Type' },
  { value:'weaptype1',   label:'Weapon Type' },
  { value:'year',        label:'Year' },
  { value:'month',       label:'Month (YYYY-MM)' },
  { value:'dayweek',     label:'Day of Week' },
  { value:'doubter',     label:'Classification' },
  { value:'success',     label:'Attack Success' },
  { value:'tersex',      label:'Terrorist Sex' },
  { value:'marstat',     label:'Marital Status' },
  { value:'imstat',      label:'Immigration Status' },
];

const METRIC_OPTIONS = [
  { value:'count',     label:'Incident Count' },
  { value:'nkill',     label:'Total Killed' },
  { value:'nkillter',  label:'Terrorist Deaths' },
  { value:'nwoundter', label:'Terrorist Wounded' },
];

const KPI_OPTIONS = [
  { value:'total_incidents',    label:'Total Incidents' },
  { value:'total_killed',       label:'Total Killed' },
  { value:'total_ter_killed',   label:'Terrorist Deaths' },
  { value:'total_ter_wounded',  label:'Terrorist Wounded' },
  { value:'countries_affected', label:'Countries Affected' },
  { value:'years_covered',      label:'Years in Dataset' },
];

const KPI_META = {
  total_incidents:   'Total Incidents',
  total_killed:      'Total Killed',
  total_ter_killed:  'Terrorist Deaths',
  total_ter_wounded: 'Terrorist Wounded',
  countries_affected:'Countries Affected',
  years_covered:     'Years in Data',
};

const SIZE_OPTIONS = [
  { value:'small',  label:'S',  sub:'25%',  cols:3  },
  { value:'medium', label:'M',  sub:'50%',  cols:6  },
  { value:'large',  label:'L',  sub:'75%',  cols:9  },
  { value:'full',   label:'F',  sub:'100%', cols:12 },
];
const SIZE_COLS = { small:3, medium:6, large:9, full:12 };

const PIE_PALETTE = [
  '#3b82f6','#ef4444','#10b981','#f59e0b','#8b5cf6',
  '#ec4899','#06b6d4','#84cc16','#f97316','#a855f7','#0ea5e9','#eab308',
];

const COLOR_PRESETS = [
  '#3b82f6','#ef4444','#10b981','#f59e0b','#8b5cf6',
  '#ec4899','#06b6d4','#84cc16','#f97316','#a855f7',
  '#0ea5e9','#eab308','#14b8a6','#f43f5e','#64748b',
];

// "Aquamarine Factory" palette from brand color scheme
const FACTORY_PALETTE = [
  { hex:'#4100F5', name:'Klein Blue'  },
  { hex:'#CDF564', name:'Citric'      },
  { hex:'#9BF0E1', name:'Aquamarine'  },
  { hex:'#F037A5', name:'Fuchsia'     },
  { hex:'#FF4632', name:'Tangerine'   },
  { hex:'#191414', name:'Black'       },
];

const EMPTY_FILTERS = {
  dateStart:'', dateEnd:'', country:'', region:'', attacktype1:'', targtype1:'', weaptype1:'',
};

const THEMES = {
  dark: {
    bg:'#0f172a', cardBg:'#1e293b', cardBorder:'rgba(255,255,255,0.08)',
    text:'#e2e8f0', textMuted:'#94a3b8', inputBg:'#0f172a',
    inputBorder:'rgba(255,255,255,0.15)', axisColor:'#475569',
    gridColor:'rgba(255,255,255,0.05)',
  },
  light: {
    bg:'#f1f5f9', cardBg:'#ffffff', cardBorder:'#e2e8f0',
    text:'#0f172a', textMuted:'#64748b', inputBg:'#f8fafc',
    inputBorder:'#d1d9e6', axisColor:'#94a3b8',
    gridColor:'rgba(0,0,0,0.05)',
  },
};

const DEFAULT_CONFIG = {
  theme:'dark',
  dashboardTitle:'IATED Analytics Dashboard',
  modules:[
    { id:'1',  type:'kpi',   kpiField:'total_incidents',    title:'Total Incidents',           size:'small',  color:'#3b82f6', visible:true, sortOrder:0,  filters:{...EMPTY_FILTERS} },
    { id:'2',  type:'kpi',   kpiField:'total_killed',       title:'Total Killed',              size:'small',  color:'#ef4444', visible:true, sortOrder:1,  filters:{...EMPTY_FILTERS} },
    { id:'3',  type:'kpi',   kpiField:'countries_affected', title:'Countries Affected',        size:'small',  color:'#10b981', visible:true, sortOrder:2,  filters:{...EMPTY_FILTERS} },
    { id:'4',  type:'kpi',   kpiField:'years_covered',      title:'Years in Dataset',          size:'small',  color:'#f59e0b', visible:true, sortOrder:3,  filters:{...EMPTY_FILTERS} },
    { id:'5',  type:'map',   groupBy:'country',    metric:'count', limit:300, title:'Global Incident Map',        size:'full',   color:'#3b82f6', visible:true, sortOrder:4,  filters:{...EMPTY_FILTERS} },
    { id:'6',  type:'bar',   groupBy:'country',    metric:'count', limit:15,  title:'Top Countries by Incidents', size:'medium', color:'#3b82f6', visible:true, sortOrder:5,  filters:{...EMPTY_FILTERS} },
    { id:'7',  type:'line',  groupBy:'year',       metric:'count', limit:50,  title:'Incidents Over Time',        size:'medium', color:'#10b981', visible:true, sortOrder:6,  filters:{...EMPTY_FILTERS} },
    { id:'8',  type:'pie',   groupBy:'attacktype1',metric:'count', limit:10,  title:'Attack Types',               size:'medium', color:'#8b5cf6', visible:true, sortOrder:7,  filters:{...EMPTY_FILTERS} },
    { id:'9',  type:'donut', groupBy:'targtype1',  metric:'count', limit:10,  title:'Target Types',               size:'medium', color:'#ec4899', visible:true, sortOrder:8,  filters:{...EMPTY_FILTERS} },
    { id:'10', type:'hbar',  groupBy:'weaptype1',  metric:'count', limit:10,  title:'Weapon Types',               size:'medium', color:'#f59e0b', visible:true, sortOrder:9,  filters:{...EMPTY_FILTERS} },
    { id:'11', type:'area',  groupBy:'year',       metric:'nkill', limit:50,  title:'Killed Over Time',           size:'medium', color:'#ef4444', visible:true, sortOrder:10, filters:{...EMPTY_FILTERS} },
    { id:'12', type:'bar',   groupBy:'region',     metric:'count', limit:12,  title:'Incidents by Region',        size:'medium', color:'#06b6d4', visible:true, sortOrder:11, filters:{...EMPTY_FILTERS} },
    { id:'13', type:'table', groupBy:'country',    metric:'count', limit:20,  title:'Top Countries (Table)',      size:'medium', color:'#3b82f6', visible:true, sortOrder:12, filters:{...EMPTY_FILTERS} },
  ],
};

// ── Helpers ───────────────────────────────────────────────────────────────────

function uid() { return `m-${Date.now()}-${Math.random().toString(36).slice(2,6)}`; }

function makeModule(type, order) {
  const base = {
    id:uid(), type, title:MODULE_TYPES.find(t=>t.id===type)?.label||'New Module',
    size:'medium', color:'#3b82f6', visible:true, limit:15, metric:'count',
    sortOrder:order, filters:{...EMPTY_FILTERS},
  };
  if(type==='kpi')               return {...base, kpiField:'total_incidents', size:'small'};
  if(type==='map')               return {...base, groupBy:'country', size:'full', limit:300};
  if(type==='line'||type==='area') return {...base, groupBy:'year', size:'large', limit:50};
  if(type==='pie'||type==='donut') return {...base, groupBy:'attacktype1', size:'medium', limit:10};
  if(type==='hbar')              return {...base, groupBy:'country', size:'medium', color:'#f59e0b'};
  if(type==='table')             return {...base, groupBy:'country', size:'medium'};
  return {...base, groupBy:'country'};
}

function fmt(n) {
  const v = parseInt(n);
  if(isNaN(v)) return '—';
  if(v>=1_000_000) return (v/1_000_000).toFixed(1)+'M';
  if(v>=1_000)     return (v/1_000).toFixed(1)+'K';
  return v.toLocaleString();
}

// Returns rows with their module indices and remaining column space
function computeRowLayout(modules) {
  const rows = [];
  let rowMods = [], rowCols = 0;
  modules.forEach((mod, i) => {
    const cols = SIZE_COLS[mod.size] || 6;
    if(rowCols + cols > 12 && rowMods.length > 0) {
      rows.push({ mods: rowMods.slice(), remaining: 12 - rowCols });
      rowMods = [{ mod, idx: i }]; rowCols = cols;
    } else {
      rowMods.push({ mod, idx: i }); rowCols += cols;
    }
  });
  if(rowMods.length > 0) rows.push({ mods: rowMods, remaining: 12 - rowCols });
  return rows;
}

// Best size that fits in available columns (never wastes space)
function bestFitSize(availableCols) {
  if(availableCols >= 12) return 'full';
  if(availableCols >= 9)  return 'large';
  if(availableCols >= 6)  return 'medium';
  return 'small';
}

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

// ── Error boundary ────────────────────────────────────────────────────────────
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

// ── Chart rendering (matches PublicDashboard exactly) ─────────────────────────

function ChartTip({ active, payload, label, t }) {
  if(!active||!payload?.length) return null;
  return (
    <div style={{ background:t.cardBg, border:`1px solid ${t.cardBorder}`, borderRadius:'8px', padding:'0.5rem 0.85rem', fontSize:'0.78rem', color:t.text, boxShadow:'0 6px 20px rgba(0,0,0,0.35)' }}>
      <div style={{ fontWeight:700, marginBottom:'4px', color:t.textMuted }}>{label}</div>
      {payload.map((p,i)=><div key={i} style={{ color:p.color||t.text }}>{parseFloat(p.value).toLocaleString()}</div>)}
    </div>
  );
}

function Spinner({ t }) {
  return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'center', height:'100%', minHeight:'60px', color:t.textMuted }}>
      <RefreshCw size={18} style={{ animation:'spin 1s linear infinite' }}/>
      <style>{`@keyframes spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}`}</style>
    </div>
  );
}

function ChartContent({ mod, data, kpi, t }) {
  if(mod.type==='kpi') {
    const raw = kpi?.[mod.kpiField||'total_incidents'];
    return (
      <div style={{ display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', height:'100%', gap:'0.15rem', padding:'0.2rem 0.5rem 0.55rem' }}>
        <div style={{ fontSize:'1.8rem', fontWeight:800, color:mod.color||'#3b82f6', lineHeight:1.1, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', maxWidth:'100%' }}>
          {raw!=null ? fmt(raw) : '—'}
        </div>
        <div style={{ fontSize:'0.68rem', color:t.textMuted, textAlign:'center', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', maxWidth:'100%' }}>
          {KPI_META[mod.kpiField]||mod.kpiField}
        </div>
      </div>
    );
  }

  if(!data||data.length===0)
    return <div style={{ display:'flex', alignItems:'center', justifyContent:'center', height:'100%', minHeight:'60px', color:t.textMuted, fontSize:'0.8rem' }}>No data</div>;

  const color = mod.color||'#3b82f6';
  const tip = <ChartTip t={t}/>;

  if(mod.type==='map') return (
    <Suspense fallback={<Spinner t={t}/>}>
      <MapChart data={data} color={color} theme={t}/>
    </Suspense>
  );

  if(mod.type==='bar') return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top:5, right:10, left:0, bottom:data.length>8?65:35 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={t.gridColor} vertical={false}/>
        <XAxis dataKey="label" tick={{ fill:t.axisColor, fontSize:10 }} angle={data.length>8?-40:0} textAnchor={data.length>8?'end':'middle'} interval={0}/>
        <YAxis tick={{ fill:t.axisColor, fontSize:10 }}/>
        <Tooltip content={tip}/>
        <Bar dataKey="value" fill={color} radius={[4,4,0,0]} maxBarSize={48}/>
      </BarChart>
    </ResponsiveContainer>
  );

  if(mod.type==='hbar') {
    const rev=[...data].reverse();
    return (
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rev} layout="vertical" margin={{ top:5, right:25, left:125, bottom:5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={t.gridColor} horizontal={false}/>
          <XAxis type="number" tick={{ fill:t.axisColor, fontSize:10 }}/>
          <YAxis type="category" dataKey="label" tick={{ fill:t.axisColor, fontSize:10 }} width={120}/>
          <Tooltip content={tip}/>
          <Bar dataKey="value" fill={color} radius={[0,4,4,0]} maxBarSize={24}/>
        </BarChart>
      </ResponsiveContainer>
    );
  }

  if(mod.type==='line') return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top:5, right:20, left:0, bottom:5 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={t.gridColor}/>
        <XAxis dataKey="label" tick={{ fill:t.axisColor, fontSize:10 }}/>
        <YAxis tick={{ fill:t.axisColor, fontSize:10 }}/>
        <Tooltip content={tip}/>
        <Line type="monotone" dataKey="value" stroke={color} strokeWidth={2.5} dot={{ fill:color, r:3, strokeWidth:0 }} activeDot={{ r:5 }}/>
      </LineChart>
    </ResponsiveContainer>
  );

  if(mod.type==='area') {
    const gId=`ag-${mod.id}`;
    return (
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top:5, right:20, left:0, bottom:5 }}>
          <defs>
            <linearGradient id={gId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%"  stopColor={color} stopOpacity={0.45}/>
              <stop offset="95%" stopColor={color} stopOpacity={0.02}/>
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={t.gridColor}/>
          <XAxis dataKey="label" tick={{ fill:t.axisColor, fontSize:10 }}/>
          <YAxis tick={{ fill:t.axisColor, fontSize:10 }}/>
          <Tooltip content={tip}/>
          <Area type="monotone" dataKey="value" stroke={color} strokeWidth={2.5} fill={`url(#${gId})`} dot={false} activeDot={{ r:5 }}/>
        </AreaChart>
      </ResponsiveContainer>
    );
  }

  if(mod.type==='pie'||mod.type==='donut') {
    const piePalette = mod.palette==='factory' ? FACTORY_PALETTE.map(c=>c.hex) : undefined;
    return (
      <Suspense fallback={<Spinner t={t}/>}>
        <CustomPieChart data={data} donut={mod.type==='donut'} theme={t} palette={piePalette}/>
      </Suspense>
    );
  }

  if(mod.type==='table') return (
    <div style={{ overflowX:'auto', height:'100%', overflowY:'auto' }}>
      <table style={{ width:'100%', borderCollapse:'collapse', fontSize:'0.78rem' }}>
        <thead>
          <tr>
            {['#','Label','Value'].map(h=>(
              <th key={h} style={{ padding:'0.38rem 0.55rem', textAlign:h==='Value'?'right':'left', color:t.textMuted, borderBottom:`1px solid ${t.cardBorder}`, position:'sticky', top:0, background:t.cardBg, fontWeight:600 }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row,i)=>(
            <tr key={i} style={{ borderBottom:`1px solid ${t.cardBorder}` }}>
              <td style={{ padding:'0.32rem 0.55rem', color:t.textMuted, width:'28px' }}>{i+1}</td>
              <td style={{ padding:'0.32rem 0.55rem', color:t.text }}>{row.label}</td>
              <td style={{ padding:'0.32rem 0.55rem', textAlign:'right', color, fontWeight:600 }}>{parseFloat(row.value).toLocaleString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return null;
}

// ── Color picker ──────────────────────────────────────────────────────────────

function ColorPicker({ value, onChange }) {
  const swatch = (c, round) => (
    <button key={c} onClick={()=>onChange(c)} title={c} style={{
      width:'17px', height:'17px', borderRadius: round ? '50%' : '3px',
      background:c, padding:0, cursor:'pointer', flexShrink:0,
      border:value===c?'3px solid #0f172a':'2px solid rgba(0,0,0,0.1)',
      outline:value===c?`2px solid ${c}`:'none', outlineOffset:'1px',
    }}/>
  );
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:'6px' }}>
      <div style={{ display:'flex', flexWrap:'wrap', gap:'4px', alignItems:'center' }}>
        {COLOR_PRESETS.map(c => swatch(c, true))}
        <input type="color" value={value||'#3b82f6'} onChange={e=>onChange(e.target.value)}
          style={{ width:'20px', height:'20px', border:'1px solid #d1d9e6', borderRadius:'4px', cursor:'pointer', padding:'2px', background:'none', flexShrink:0 }}/>
      </div>
      <div>
        <div style={{ fontSize:'0.56rem', fontWeight:700, color:'#94a3b8', letterSpacing:'0.08em', textTransform:'uppercase', marginBottom:'4px' }}>
          Factory palette
        </div>
        <div style={{ display:'flex', gap:'4px', alignItems:'center' }}>
          {FACTORY_PALETTE.map(({ hex, name }) => (
            <button key={hex} onClick={()=>onChange(hex)} title={name} style={{
              width:'20px', height:'20px', borderRadius:'3px',
              background:hex, padding:0, cursor:'pointer', flexShrink:0,
              border:value===hex?'3px solid #0f172a':'2px solid rgba(0,0,0,0.1)',
              outline:value===hex?`2px solid ${hex}`:'none', outlineOffset:'1px',
            }}/>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Inline editor (span-12, injected directly after selected card) ────────────

const SL = {
  label:  { fontSize:'0.68rem', fontWeight:700, color:'#64748b', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom:'0.25rem', display:'block' },
  input:  { width:'100%', border:'1px solid #d1d9e6', borderRadius:'5px', padding:'0.32rem 0.55rem', fontSize:'0.8rem', background:'#fff', color:'#0f172a', boxSizing:'border-box', fontFamily:'inherit', outline:'none' },
  select: { width:'100%', border:'1px solid #d1d9e6', borderRadius:'5px', padding:'0.32rem 0.55rem', fontSize:'0.8rem', background:'#fff', color:'#0f172a', boxSizing:'border-box', fontFamily:'inherit', cursor:'pointer' },
};

function EField({ label, children }) {
  return <div style={{ marginBottom:'0.4rem' }}><label style={SL.label}>{label}</label>{children}</div>;
}

function InlineEditor({ mod, onChange, onClose, onApply, filterOpts }) {
  const updateFilter = (key, val) => onChange('filters', { ...(mod.filters||EMPTY_FILTERS), [key]:val });
  const clearFilters = () => onChange('filters', {...EMPTY_FILTERS});
  const hasFilters = mod.filters && Object.values(mod.filters).some(Boolean);

  return (
    <div style={{ width:'100%', background:'#fff', borderRadius:'14px', padding:'1rem 1.25rem' }}>
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:'0.9rem' }}>
        <div style={{ display:'flex', alignItems:'center', gap:'0.45rem' }}>
          <div style={{ width:'9px', height:'9px', borderRadius:'50%', background:mod.color||'#3b82f6' }}/>
          <span style={{ fontSize:'0.82rem', fontWeight:700, color:'#0f172a' }}>{mod.title||'Untitled'}</span>
          <span style={{ fontSize:'0.7rem', color:'#94a3b8' }}>{MODULE_TYPES.find(t=>t.id===mod.type)?.label}</span>
        </div>
        <div style={{ display:'flex', alignItems:'center', gap:'0.5rem' }}>
          <button onClick={onApply} style={{
            display:'flex', alignItems:'center', gap:'0.3rem',
            background:'#3b82f6', color:'#fff', border:'none',
            borderRadius:'6px', padding:'0.3rem 0.75rem',
            fontSize:'0.74rem', fontWeight:600, cursor:'pointer', fontFamily:'inherit',
          }}>
            <RefreshCw size={11}/> Apply &amp; refresh
          </button>
          <button onClick={onClose} style={{ background:'none', border:'none', cursor:'pointer', color:'#94a3b8', display:'flex', borderRadius:'5px', padding:'3px' }}>
            <X size={15}/>
          </button>
        </div>
      </div>

      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:'1.5rem' }}>

        {/* Chart type + data */}
        <div>
          <div style={SL.label}>Chart Type</div>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:'0.25rem', marginBottom:'0.75rem' }}>
            {MODULE_TYPES.map(tp=>{
              const Icon=tp.icon; const active=mod.type===tp.id;
              return (
                <button key={tp.id} onClick={()=>onChange('type',tp.id)} title={tp.desc} style={{
                  display:'flex', flexDirection:'column', alignItems:'center', gap:'2px',
                  padding:'0.35rem 0.1rem', border:`2px solid ${active?'#3b82f6':'#e2e8f0'}`,
                  borderRadius:'6px', cursor:'pointer', fontFamily:'inherit',
                  background:active?'#eff6ff':'#f8fafc', color:active?'#3b82f6':'#64748b',
                }}>
                  <Icon size={13}/>
                  <span style={{ fontSize:'0.55rem', fontWeight:600, lineHeight:1.1, textAlign:'center' }}>{tp.label}</span>
                </button>
              );
            })}
          </div>
          {mod.type==='kpi' ? (
            <EField label="KPI Metric">
              <select value={mod.kpiField||'total_incidents'} onChange={e=>onChange('kpiField',e.target.value)} style={SL.select}>
                {KPI_OPTIONS.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </EField>
          ) : (
            <>
              <EField label="Group By">
                <select value={mod.groupBy||'country'} onChange={e=>onChange('groupBy',e.target.value)} style={SL.select}>
                  {GROUPBY_OPTIONS.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </EField>
              <EField label="Metric">
                <select value={mod.metric||'count'} onChange={e=>onChange('metric',e.target.value)} style={SL.select}>
                  {METRIC_OPTIONS.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </EField>
              {mod.type!=='map' && (
                <EField label={`Limit: ${mod.limit||15}`}>
                  <input type="range" min={5} max={100} value={mod.limit||15}
                    onChange={e=>onChange('limit',parseInt(e.target.value))}
                    style={{ width:'100%', accentColor:mod.color||'#3b82f6' }}/>
                </EField>
              )}
            </>
          )}
        </div>

        {/* Appearance */}
        <div>
          <EField label="Title">
            <input value={mod.title||''} onChange={e=>onChange('title',e.target.value)} style={SL.input} placeholder="Module title..."/>
          </EField>
          <EField label="Size">
            <div style={{ display:'flex', gap:'0.25rem' }}>
              {SIZE_OPTIONS.map(s=>{
                const active=mod.size===s.value;
                return (
                  <button key={s.value} onClick={()=>onChange('size',s.value)} style={{
                    flex:1, padding:'0.28rem 0', border:`1px solid ${active?'#3b82f6':'#e2e8f0'}`,
                    borderRadius:'5px', cursor:'pointer', fontFamily:'inherit',
                    background:active?'#eff6ff':'#f8fafc', color:active?'#3b82f6':'#64748b',
                    display:'flex', flexDirection:'column', alignItems:'center', gap:'1px',
                  }}>
                    <span style={{ fontSize:'0.7rem', fontWeight:600 }}>{s.label}</span>
                    <span style={{ fontSize:'0.58rem', opacity:0.6 }}>{s.sub}</span>
                  </button>
                );
              })}
            </div>
          </EField>
          <EField label="Colour">
            <ColorPicker value={mod.color||'#3b82f6'} onChange={v=>onChange('color',v)}/>
          </EField>
          {(mod.type==='pie'||mod.type==='donut') && (
            <EField label="Chart Palette">
              <div style={{ display:'flex', gap:'0.25rem', marginBottom:'5px' }}>
                {[{value:'default',label:'Standard'},{value:'factory',label:'Factory'}].map(p=>{
                  const active=(mod.palette||'default')===p.value;
                  return (
                    <button key={p.value} onClick={()=>onChange('palette',p.value)} style={{
                      flex:1, padding:'0.28rem 0', border:`1px solid ${active?'#3b82f6':'#e2e8f0'}`,
                      borderRadius:'5px', cursor:'pointer', fontFamily:'inherit',
                      background:active?'#eff6ff':'#f8fafc', color:active?'#3b82f6':'#64748b',
                      fontSize:'0.72rem', fontWeight:600,
                    }}>{p.label}</button>
                  );
                })}
              </div>
              <div style={{ display:'flex', gap:'3px' }}>
                {((mod.palette==='factory') ? FACTORY_PALETTE.map(c=>c.hex) : ['#3b82f6','#ef4444','#10b981','#f59e0b','#8b5cf6','#ec4899']).map(c=>(
                  <div key={c} style={{ width:'13px', height:'13px', borderRadius:'2px', background:c, flexShrink:0 }}/>
                ))}
              </div>
            </EField>
          )}
          <EField label="Visibility">
            <label style={{ display:'flex', alignItems:'center', gap:'0.4rem', cursor:'pointer', fontSize:'0.8rem', color:'#475569', userSelect:'none' }}>
              <input type="checkbox" checked={mod.visible!==false} onChange={e=>onChange('visible',e.target.checked)}
                style={{ accentColor:'#3b82f6', width:'13px', height:'13px' }}/>
              Show on public dashboard
            </label>
          </EField>
        </div>

        {/* Per-chart filters */}
        <div>
          <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:'0.25rem' }}>
            <span style={SL.label}>Chart Filters</span>
            {hasFilters && (
              <button onClick={clearFilters} style={{ background:'none', border:'none', cursor:'pointer', color:'#f87171', fontSize:'0.66rem', fontWeight:600, padding:0, fontFamily:'inherit' }}>
                Clear all
              </button>
            )}
          </div>
          <p style={{ fontSize:'0.67rem', color:'#94a3b8', margin:'0 0 0.55rem', lineHeight:1.5 }}>
            Overrides global filters for this chart only.
          </p>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'0 0.4rem' }}>
            <EField label="From Date">
              <input type="date" value={mod.filters?.dateStart||''} onChange={e=>updateFilter('dateStart',e.target.value)} style={SL.input}/>
            </EField>
            <EField label="To Date">
              <input type="date" value={mod.filters?.dateEnd||''} onChange={e=>updateFilter('dateEnd',e.target.value)} style={SL.input}/>
            </EField>
          </div>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'0 0.5rem' }}>
            {[
              ['Country',     'country',     filterOpts.countries],
              ['Region',      'region',      filterOpts.regions],
              ['Attack Type', 'attacktype1', filterOpts.attackTypes],
              ['Target Type', 'targtype1',   filterOpts.targTypes],
              ['Weapon Type', 'weaptype1',   filterOpts.weapTypes],
            ].map(([lbl,key,opts])=>(
              <EField key={key} label={lbl}>
                <select value={mod.filters?.[key]||''} onChange={e=>updateFilter(key,e.target.value)} style={SL.select}>
                  <option value="">All</option>
                  {opts.map(o=><option key={o.code??o.value} value={o.value}>{o.value}</option>)}
                </select>
              </EField>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Palette tile (draggable from right panel into dashboard) ──────────────────

function PaletteTile({ tp, onDragStart }) {
  const Icon = tp.icon;
  const [hovered, setHovered] = useState(false);
  return (
    <div
      draggable
      onDragStart={e=>{ e.dataTransfer.effectAllowed='copy'; e.dataTransfer.setData('palettetype',tp.id); onDragStart(tp.id); }}
      onMouseEnter={()=>setHovered(true)}
      onMouseLeave={()=>setHovered(false)}
      style={{
        display:'flex', alignItems:'center', gap:'0.55rem',
        padding:'0.5rem 0.6rem',
        border:`1px solid ${hovered?'#93c5fd':'#e2e8f0'}`,
        borderRadius:'8px',
        cursor:'grab',
        background:hovered?'#eff6ff':'#f8fafc',
        userSelect:'none',
        marginBottom:'0.3rem',
        transition:'all 0.1s',
      }}
    >
      <Icon size={15} color={hovered?'#3b82f6':'#64748b'} style={{ flexShrink:0 }}/>
      <div>
        <div style={{ fontSize:'0.76rem', fontWeight:600, color:hovered?'#1d4ed8':'#0f172a' }}>{tp.label}</div>
        <div style={{ fontSize:'0.63rem', color:'#94a3b8' }}>{tp.desc}</div>
      </div>
    </div>
  );
}

// ── Slot card: always-visible "+" in available column space ───────────────────

function SlotCard({ availableCols, insertAt, isDragActive, pickerOpen,
  onDragOver, onDrop, onDragLeave, onOpen, onPickType }) {

  const colLabel = availableCols >= 12 ? '100%' : availableCols >= 9 ? '75%'
    : availableCols >= 6 ? '50%' : '25%';

  // Only show chart types that have enough columns to display properly
  const pickableTypes = availableCols < 6
    ? MODULE_TYPES.filter(tp => tp.id === 'kpi')
    : MODULE_TYPES;

  return (
    <div
      style={{
        gridColumn: `span ${availableCols}`,
        position:'relative',
        borderRadius:'12px',
        border: `2px dashed ${isDragActive ? '#3b82f6' : 'rgba(59,130,246,0.22)'}`,
        background: isDragActive ? 'rgba(59,130,246,0.10)' : 'rgba(59,130,246,0.03)',
        display:'flex', alignItems:'center', justifyContent:'center',
        cursor:'pointer', transition:'all 0.12s', minHeight:'60px', gap:'0.4rem',
        userSelect:'none',
      }}
      onDragOver={e=>{ e.preventDefault(); e.dataTransfer.dropEffect='copy'; onDragOver(); }}
      onDrop={e=>{ e.preventDefault(); onDrop(); }}
      onDragLeave={onDragLeave}
      onClick={e=>{ if(pickerOpen) e.stopPropagation(); onOpen(); }}
    >
      <span style={{ fontSize:'1.3rem', color: isDragActive ? '#3b82f6' : 'rgba(59,130,246,0.45)', lineHeight:1 }}>+</span>
      <span style={{ fontSize:'0.66rem', color:'rgba(59,130,246,0.45)', fontWeight:500 }}>{colLabel} slot</span>

      {/* Type picker dropdown */}
      {pickerOpen && (
        <div
          onClick={e=>e.stopPropagation()}
          style={{
            position:'absolute', top:'calc(100% + 6px)', left:'50%', transform:'translateX(-50%)',
            background:'#ffffff', border:'1px solid #e2e8f0', borderRadius:'10px',
            boxShadow:'0 8px 24px rgba(0,0,0,0.18)', zIndex:200,
            padding:'0.45rem 0.4rem', display:'grid', gridTemplateColumns:'1fr 1fr', gap:'3px',
            width:'220px',
          }}
        >
          {pickableTypes.map(tp => (
            <button key={tp.id} onClick={()=>onPickType(tp.id)} style={{
              display:'flex', flexDirection:'column', alignItems:'flex-start',
              background:'transparent', border:'1px solid transparent',
              borderRadius:'6px', padding:'0.3rem 0.5rem', cursor:'pointer',
              fontFamily:'inherit', transition:'all 0.1s',
              gap:'1px',
            }}
            onMouseEnter={e=>{ e.currentTarget.style.background='#f1f5f9'; e.currentTarget.style.borderColor='#e2e8f0'; }}
            onMouseLeave={e=>{ e.currentTarget.style.background='transparent'; e.currentTarget.style.borderColor='transparent'; }}
            >
              <span style={{ fontSize:'0.75rem', fontWeight:600, color:'#1e293b' }}>{tp.label}</span>
              <span style={{ fontSize:'0.63rem', color:'#94a3b8' }}>{tp.desc}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Admin card (real chart + hover/select edit overlay) ───────────────────────

function AdminCard({ mod, t, loading, isSelected, isDragOver, onSelect, onDelete, onToggleVisible, onDragStart, onDragOver, onDrop, onDragEnd, onResizeStart, children }) {
  const [hovered, setHovered] = useState(false);
  const cols  = SIZE_COLS[mod.size]||6;
  const isKpi = mod.type==='kpi';
  const isMap = mod.type==='map';
  const show  = hovered || isSelected;

  return (
    <div
      data-card-id={mod.id}
      onDragOver={e=>{ e.preventDefault(); onDragOver(); }}
      onDrop={e=>{ e.preventDefault(); onDrop(); }}
      onMouseEnter={()=>setHovered(true)}
      onMouseLeave={()=>setHovered(false)}
      onClick={()=>onSelect(isSelected?null:mod.id)}
      style={{
        gridColumn:`span ${cols}`,
        background:t.cardBg,
        borderRadius:'12px',
        border:`${isSelected||isDragOver?'2px':'1px'} solid ${isSelected?'#3b82f6':isDragOver?'#93c5fd':hovered?'rgba(59,130,246,0.35)':t.cardBorder}`,
        padding:isKpi?'0.6rem 1rem':'1rem',
        display:'flex', flexDirection:'column',
        height:'100%', overflow:'hidden', boxSizing:'border-box',
        cursor:'pointer',
        position:'relative',
        opacity:mod.visible?1:0.4,
        transition:'border-color 0.1s',
        userSelect:'none',
      }}
    >
      {/* Hover/selected action buttons */}
      {show && (
        <div style={{ position:'absolute', top:'6px', right:'6px', display:'flex', gap:'3px', zIndex:10 }}
          onClick={e=>e.stopPropagation()}>
          <button onClick={()=>onToggleVisible(mod.id)}
            style={{ background:t.cardBg, border:`1px solid ${t.cardBorder}`, cursor:'pointer', color:mod.visible?'#10b981':'#94a3b8', padding:'3px 4px', borderRadius:'5px', display:'flex', lineHeight:0 }}>
            {mod.visible?<Eye size={11}/>:<EyeOff size={11}/>}
          </button>
          <button onClick={()=>{ if(window.confirm(`Delete "${mod.title}"?`)) onDelete(mod.id); }}
            style={{ background:t.cardBg, border:`1px solid ${t.cardBorder}`, cursor:'pointer', color:'#f87171', padding:'3px 4px', borderRadius:'5px', display:'flex', lineHeight:0 }}>
            <Trash2 size={11}/>
          </button>
        </div>
      )}

      {/* Drag grip — the only drag initiator; keeps map/chart mouse events clean */}
      {show && (
        <div
          draggable
          onDragStart={e=>{ e.stopPropagation(); e.dataTransfer.setData('dragsrc','grid'); e.dataTransfer.effectAllowed='move'; onDragStart(); }}
          onDragEnd={e=>{ e.stopPropagation(); onDragEnd(); }}
          onClick={e=>e.stopPropagation()}
          style={{ position:'absolute', top:'7px', left:'7px', color:t.textMuted, opacity:0.45, cursor:'grab', zIndex:10 }}
        >
          <GripVertical size={13}/>
        </div>
      )}

      {/* Editing badge */}
      {isSelected && (
        <div style={{ position:'absolute', top:'6px', left:'50%', transform:'translateX(-50%)', background:'#3b82f6', color:'#fff', borderRadius:'10px', padding:'1px 8px', fontSize:'0.6rem', fontWeight:700, zIndex:10, whiteSpace:'nowrap' }}>
          editing
        </div>
      )}

      {/* Card title */}
      {!isKpi && mod.title && (
        <div style={{
          fontSize:'0.7rem', fontWeight:700, color:t.textMuted,
          textTransform:'uppercase', letterSpacing:'0.07em',
          marginBottom:'0.7rem', borderBottom:`1px solid ${t.cardBorder}`,
          paddingBottom:'0.45rem', paddingLeft:'1.2rem', paddingRight:'3.5rem',
        }}>
          {mod.title}
        </div>
      )}

      <div style={{ flex:1, minHeight:0, display:'flex', flexDirection:'column', paddingBottom:'0.5rem' }}>
        {loading?<Spinner t={t}/>:children}
      </div>

      {/* Resize handle — right edge, only shown on hover/select */}
      <div
        style={{
          position:'absolute', top:0, right:0, width:'10px', height:'100%',
          cursor:'col-resize', display:'flex', alignItems:'center', justifyContent:'center',
          zIndex:20, opacity: show ? 1 : 0, transition:'opacity 0.1s',
        }}
        onMouseDown={e=>{ e.stopPropagation(); e.preventDefault(); onResizeStart(e); }}
        onClick={e=>e.stopPropagation()}
        onDragStart={e=>{ e.stopPropagation(); e.preventDefault(); }}
      >
        <div style={{ width:'3px', height:'28px', background:'rgba(59,130,246,0.55)', borderRadius:'2px', pointerEvents:'none' }}/>
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export default function DashboardAdmin() {
  const navigate = useNavigate();
  const [adminView,    setAdminView]    = useState('dashboard'); // 'dashboard' | 'publish'
  const [config,       setConfig]       = useState(null);
  const [moduleData,   setModuleData]   = useState({});
  const [kpiData,      setKpiData]      = useState(null);
  const [loading,      setLoading]      = useState({});
  const [selectedId,   setSelectedId]   = useState(null);
  const [saveStatus,   setSaveStatus]   = useState('idle');
  const [paletteOpen,  setPaletteOpen]  = useState(true);
  const [filterOpts,   setFilterOpts]   = useState({ countries:[], regions:[], attackTypes:[], targTypes:[], weapTypes:[] });
  const [dragSrc,      setDragSrc]      = useState(null);
  const [dragOverCard, setDragOverCard] = useState(null);
  const [activeSlot,   setActiveSlot]   = useState(null);
  const [dragOverSlot, setDragOverSlot] = useState(null);
  const [fetchTick,    setFetchTick]    = useState(0);
  const [resizeDrag,   setResizeDrag]   = useState(null); // { size, x, y } during resize

  const gridRef       = useRef(null);
  const resizeDragRef = useRef(null); // avoids stale closure in mouseup handler

  const dataKey = config?.modules.map(m=>
    `${m.id}:${m.type}:${m.groupBy||''}:${m.metric||''}:${m.limit||20}:${JSON.stringify(m.filters||{})}`
  ).join('|') ?? '';

  useEffect(() => {
    fetch(`${BACKEND}/api/dashboard/config`)
      .then(r=>r.json()).then(setConfig).catch(()=>setConfig(DEFAULT_CONFIG));

    const get = url=>fetch(url).then(r=>r.json()).catch(()=>[]);
    Promise.all([
      get(`${BACKEND}/api/options/country`),
      get(`${BACKEND}/api/options/region`),
      get(`${BACKEND}/api/options/attacktype1`),
      get(`${BACKEND}/api/options/targtype1`),
      get(`${BACKEND}/api/options/weaptype1`),
    ]).then(([countries,regions,attackTypes,targTypes,weapTypes])=>
      setFilterOpts({countries,regions,attackTypes,targTypes,weapTypes})
    );
  }, []);

  useEffect(() => {
    if(!config) return;
    fetch(`${BACKEND}/api/dashboard/kpi`, { credentials: 'include' }).then(r=>r.json()).then(setKpiData).catch(()=>{});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config?.modules.length]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if(!config) return;
    config.modules.filter(m=>m.visible&&m.type!=='kpi').forEach(mod=>{
      const mf=mod.filters||{};
      const p=new URLSearchParams({ groupBy:mod.groupBy||'country', metric:mod.metric||'count', limit:String(mod.limit||20) });
      if(mf.dateStart)   p.append('dateStart',   mf.dateStart);
      if(mf.dateEnd)     p.append('dateEnd',     mf.dateEnd);
      if(mf.country)     p.append('country',     mf.country);
      if(mf.region)      p.append('region',      mf.region);
      if(mf.attacktype1) p.append('attacktype1', mf.attacktype1);
      if(mf.targtype1)   p.append('targtype1',   mf.targtype1);
      if(mf.weaptype1)   p.append('weaptype1',   mf.weaptype1);
      setLoading(prev=>({...prev,[mod.id]:true}));
      fetch(`${BACKEND}/api/dashboard/aggregated?${p}`, { credentials: 'include' })
        .then(r=>r.json())
        .then(d=>{ setModuleData(prev=>({...prev,[mod.id]:Array.isArray(d)?d:[]})); setLoading(prev=>({...prev,[mod.id]:false})); })
        .catch(()=>setLoading(prev=>({...prev,[mod.id]:false})));
    });
  }, [dataKey, fetchTick]); // re-fetches when data-relevant fields change or Apply pressed

  const handleApply = useCallback(() => {
    setSelectedId(null);
    setFetchTick(t => t + 1);
  }, []);

  const updateMod = useCallback((field, value) => {
    setConfig(prev=>({...prev,modules:prev.modules.map(m=>m.id===selectedId?{...m,[field]:value}:m)}));
  }, [selectedId]);

  const deleteModule = useCallback((id) => {
    setConfig(prev=>({...prev,modules:prev.modules.filter(m=>m.id!==id)}));
    if(selectedId===id) setSelectedId(null);
  }, [selectedId]);

  const toggleVisible = useCallback((id) => {
    setConfig(prev=>({...prev,modules:prev.modules.map(m=>m.id===id?{...m,visible:!m.visible}:m)}));
  }, []);

  const handleCardDragStart = useCallback((i) => setDragSrc({ source:'grid', index:i }), []);
  const handleCardDragOver  = useCallback((i) => { if(dragSrc?.source==='grid') setDragOverCard(i); }, [dragSrc]);
  const handleCardDrop      = useCallback((toIdx) => {
    if(dragSrc?.source!=='grid'||dragSrc.index===toIdx){ setDragSrc(null); setDragOverCard(null); return; }
    setConfig(prev=>{
      const mods=[...prev.modules]; const [moved]=mods.splice(dragSrc.index,1);
      mods.splice(toIdx,0,moved);
      return {...prev,modules:mods.map((m,i)=>({...m,sortOrder:i}))};
    });
    setDragSrc(null); setDragOverCard(null);
  }, [dragSrc]);
  const handleDragEnd = useCallback(()=>{ setDragSrc(null); setDragOverCard(null); setDragOverSlot(null); }, []);

  const handlePaletteDragStart = useCallback((type)=>setDragSrc({ source:'panel', type }), []);

  const handleSlotDragOver  = useCallback((insertAt)=>{ if(dragSrc?.source==='panel') setDragOverSlot(insertAt); }, [dragSrc]);
  const handleSlotDragLeave = useCallback(()=>setDragOverSlot(null), []);
  const handleSlotDrop      = useCallback((insertAt, size)=>{
    if(dragSrc?.source!=='panel') return;
    const newMod = { ...makeModule(dragSrc.type, insertAt), size };
    setConfig(prev=>{
      const mods=[...prev.modules]; mods.splice(insertAt,0,newMod);
      return {...prev,modules:mods.map((m,i)=>({...m,sortOrder:i}))};
    });
    setSelectedId(newMod.id);
    setDragSrc(null); setDragOverSlot(null);
  }, [dragSrc]);

  const insertModuleAt = useCallback((type, insertAt, size)=>{
    const newMod = { ...makeModule(type, insertAt), size };
    setConfig(prev=>{
      const mods=[...prev.modules]; mods.splice(insertAt,0,newMod);
      return {...prev,modules:mods.map((m,i)=>({...m,sortOrder:i}))};
    });
    setSelectedId(newMod.id);
    setActiveSlot(null);
  }, []);

  const handleResizeStart = useCallback((mod, e) => {
    const gridEl = gridRef.current;
    if (!gridEl) return;
    const card     = e.currentTarget.closest('[data-card-id]');
    const cardRect = card?.getBoundingClientRect();
    if (!cardRect) return;
    const gridRect = gridEl.getBoundingClientRect();
    const gap = 16; // 1rem
    const colUnit = (gridRect.width + gap) / 12; // width of 1 col + 1 gap

    const getSnappedSize = (clientX) => {
      const draggedWidth = clientX - cardRect.left;
      const rawCols = Math.round((draggedWidth + gap) / colUnit);
      const clamped = Math.max(3, Math.min(12, rawCols));
      const snapped = [3,6,9,12].reduce((a,b) => Math.abs(b-clamped) < Math.abs(a-clamped) ? b : a);
      return { 3:'small', 6:'medium', 9:'large', 12:'full' }[snapped];
    };

    const onMove = (moveE) => {
      const size = getSnappedSize(moveE.clientX);
      resizeDragRef.current = size;
      setResizeDrag({ size, x: moveE.clientX, y: moveE.clientY });
    };

    const onUp = () => {
      if (resizeDragRef.current) {
        setConfig(prev => ({
          ...prev,
          modules: prev.modules.map(m => m.id === mod.id ? { ...m, size: resizeDragRef.current } : m),
        }));
      }
      setResizeDrag(null);
      resizeDragRef.current = null;
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    };

    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  }, []);

  const saveConfig = async () => {
    setSaveStatus('saving');
    try {
      const csrf = document.cookie.match(/(?:^|;\s*)iated_csrf=([^;]*)/);
      const csrfToken = csrf ? decodeURIComponent(csrf[1]) : '';
      const res = await fetch(`${BACKEND}/api/dashboard/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken },
        credentials: 'include',
        body: JSON.stringify({ ...config, modules: config.modules.map((m, i) => ({ ...m, sortOrder: i })) }),
      });
      if (!res.ok) throw new Error();
      setSaveStatus('saved'); setTimeout(() => setSaveStatus('idle'), 2500);
    } catch { setSaveStatus('error'); setTimeout(() => setSaveStatus('idle'), 3000); }
  };

  if(!config) return <div style={{ padding:'2rem', color:'#64748b', fontFamily:'"Helvetica Neue",Helvetica' }}>Loading configuration...</div>;

  const t = THEMES[config.theme]||THEMES.dark;
  const modules = [...config.modules].sort((a,b)=>(a.sortOrder||0)-(b.sortOrder||0));
  const draggingFromPalette = dragSrc?.source==='panel';

  const saveBtn = {
    idle:   { bg:'#112a5c', label:<><Save size={12}/> Save</> },
    saving: { bg:'#3b82f6', label:'Saving...' },
    saved:  { bg:'#10b981', label:<><Check size={12}/> Saved</> },
    error:  { bg:'#ef4444', label:'Error' },
  }[saveStatus];

  // Build grid items: slot cards in available column spaces + chart cards
  const rowLayout = computeRowLayout(modules);
  const gridItems = [];
  rowLayout.forEach(row => {
    row.mods.forEach(({ mod, idx }) => {
      gridItems.push({ kind:'card', key:mod.id, mod, idx });
    });
    if(row.remaining >= 3) {
      const insertAt = row.mods[row.mods.length-1].idx + 1;
      gridItems.push({ kind:'slot', key:`slot-${insertAt}`, insertAt, availableCols: row.remaining });
    }
  });
  // Full-width slot at end for adding a new row
  gridItems.push({ kind:'slot', key:'slot-end', insertAt: modules.length, availableCols: 12 });

  return (
    <div style={{
      height:'100vh',
      display:'flex',
      flexDirection:'column',
      fontFamily:'"Helvetica Neue",Helvetica',
      overflow:'hidden',
    }}>

      {/* ── Admin toolbar ── */}
      <div style={{
        flexShrink:0, background:'#0b172a',
        borderBottom:'1px solid rgba(255,255,255,0.1)',
        padding:'0 1.25rem', height:'52px',
        display:'flex', alignItems:'center', gap:'0.75rem',
      }}>
        <button onClick={()=>navigate('/data-entry')} style={{
          display:'flex', alignItems:'center', gap:'0.2rem',
          background:'none', border:'none', color:'rgba(255,255,255,0.38)',
          cursor:'pointer', padding:'0.2rem 0.3rem', borderRadius:'5px', flexShrink:0,
          fontSize:'0.74rem', fontFamily:'inherit',
        }}>
          <ChevronLeft size={14}/> Back
        </button>

        <span style={{ fontSize:'0.68rem', fontWeight:700, color:'rgba(255,255,255,0.3)', letterSpacing:'0.1em', textTransform:'uppercase', flexShrink:0 }}>
          Dashboard Config
        </span>

        <input
          value={config.dashboardTitle||''}
          onChange={e=>setConfig(p=>({...p,dashboardTitle:e.target.value}))}
          placeholder="Dashboard title..."
          style={{
            background:'rgba(255,255,255,0.07)', border:'1px solid rgba(255,255,255,0.12)',
            borderRadius:'6px', color:'#e2e8f0', padding:'0.3rem 0.65rem',
            fontSize:'0.82rem', fontFamily:'inherit', outline:'none', width:'240px',
          }}
        />

        <div style={{ display:'flex', gap:'0.3rem' }}>
          {['dark','light'].map(th=>(
            <button key={th} onClick={()=>setConfig(p=>({...p,theme:th}))} style={{
              padding:'0.25rem 0.65rem', borderRadius:'5px', cursor:'pointer', fontFamily:'inherit',
              fontSize:'0.74rem', fontWeight:500,
              background:config.theme===th?'rgba(59,130,246,0.2)':'transparent',
              color:config.theme===th?'#93c5fd':'rgba(255,255,255,0.38)',
              border:`1px solid ${config.theme===th?'rgba(59,130,246,0.4)':'rgba(255,255,255,0.1)'}`,
            }}>
              {th==='dark'?'Dark':'Light'}
            </button>
          ))}
        </div>

        <div style={{ flex:1 }}/>

        {['dashboard','publish'].map(v => (
          <button key={v} onClick={() => setAdminView(v)} style={{
            padding:'0.25rem 0.75rem', borderRadius:'5px', cursor:'pointer', fontFamily:'inherit',
            fontSize:'0.74rem', fontWeight:600,
            background: adminView===v ? 'rgba(59,130,246,0.2)' : 'transparent',
            color: adminView===v ? '#93c5fd' : 'rgba(255,255,255,0.45)',
            border:`1px solid ${adminView===v ? 'rgba(59,130,246,0.4)' : 'rgba(255,255,255,0.1)'}`,
          }}>
            {v === 'dashboard' ? 'Layout' : 'Publish Data'}
          </button>
        ))}

        <a href="/" target="_blank" rel="noreferrer"
          style={{ display:'flex', alignItems:'center', gap:'0.3rem', color:'rgba(255,255,255,0.38)', fontSize:'0.74rem', textDecoration:'none', flexShrink:0 }}>
          <ExternalLink size={12}/> Live view
        </a>

        <button onClick={()=>setPaletteOpen(p=>!p)} style={{
          display:'flex', alignItems:'center', gap:'0.3rem',
          background:'rgba(255,255,255,0.07)', border:'1px solid rgba(255,255,255,0.12)',
          borderRadius:'6px', color:'rgba(255,255,255,0.55)', cursor:'pointer',
          padding:'0.3rem 0.6rem', fontSize:'0.74rem', fontFamily:'inherit',
        }}>
          {paletteOpen?<PanelRightClose size={13}/>:<PanelRight size={13}/>}
          {paletteOpen?'Hide charts':'Add charts'}
        </button>

        <button onClick={saveConfig} style={{
          display:'flex', alignItems:'center', gap:'0.35rem',
          background:saveBtn.bg, color:'#fff', border:'none',
          borderRadius:'6px', padding:'0.32rem 0.9rem',
          fontSize:'0.78rem', fontWeight:600, cursor:'pointer', fontFamily:'inherit', flexShrink:0,
        }}>
          {saveBtn.label}
        </button>
      </div>

      {/* ── Main content area ── */}
      <div style={{ flex:1, display:'flex', overflow:'hidden' }}>

        {/* Publish panel view */}
        {adminView === 'publish' && (
          <div style={{ flex:1, overflowY:'auto', background:'#f8fafc' }}>
            <PublishPanel />
          </div>
        )}

        {/* Dashboard canvas + palette */}
        {adminView === 'dashboard' && (<>
        <div style={{ flex:1, display:'flex', flexDirection:'column', overflow:'hidden', background:t.bg }}>

          {/* Grid: fills available space, rows sized equally to fit viewport */}
          <div ref={gridRef} style={{
            flex:1, overflow:'auto',
            display:'grid', gridTemplateColumns:'repeat(12,1fr)',
            gridTemplateRows: computeGridTemplateRows(modules.filter(m=>m.visible)),
            gridAutoRows: 'minmax(80px, auto)',
            gap:'1rem',
            padding:'1.25rem 1.5rem', boxSizing:'border-box',
          }}>
            {gridItems.map(item=>{
              if(item.kind==='slot') {
                return (
                  <SlotCard
                    key={item.key}
                    availableCols={item.availableCols}
                    insertAt={item.insertAt}
                    isDragActive={dragOverSlot===item.insertAt && draggingFromPalette}
                    pickerOpen={activeSlot===item.insertAt}
                    onDragOver={()=>handleSlotDragOver(item.insertAt)}
                    onDrop={()=>handleSlotDrop(item.insertAt, bestFitSize(item.availableCols))}
                    onDragLeave={handleSlotDragLeave}
                    onOpen={()=>setActiveSlot(activeSlot===item.insertAt ? null : item.insertAt)}
                    onPickType={(type)=>insertModuleAt(type, item.insertAt, bestFitSize(item.availableCols))}
                  />
                );
              }

              const { mod, idx } = item;
              return (
                <AdminCard
                  key={item.key}
                  mod={mod} t={t}
                  loading={loading[mod.id]}
                  isSelected={selectedId===mod.id}
                  isDragOver={dragOverCard===idx && dragSrc?.source==='grid' && dragSrc?.index!==idx}
                  onSelect={setSelectedId}
                  onDelete={deleteModule}
                  onToggleVisible={toggleVisible}
                  onDragStart={()=>handleCardDragStart(idx)}
                  onDragOver={()=>handleCardDragOver(idx)}
                  onDrop={()=>handleCardDrop(idx)}
                  onDragEnd={handleDragEnd}
                  onResizeStart={e=>handleResizeStart(mod, e)}
                >
                  <ChartErrorBoundary key={mod.id}>
                    <ChartContent mod={mod} data={moduleData[mod.id]||[]} kpi={kpiData} t={t}/>
                  </ChartErrorBoundary>
                </AdminCard>
              );
            })}
          </div>

        </div>

        {/* ── Module palette (right panel) ── */}
        {paletteOpen && (
          <div style={{
            width:'205px', flexShrink:0,
            background:'#ffffff', borderLeft:'1px solid #e2e8f0',
            display:'flex', flexDirection:'column', overflow:'hidden',
          }}>
            <div style={{ padding:'0.8rem 0.8rem 0.45rem', borderBottom:'1px solid #f1f5f9' }}>
              <div style={{ fontSize:'0.68rem', fontWeight:700, color:'#64748b', textTransform:'uppercase', letterSpacing:'0.07em', marginBottom:'0.2rem' }}>
                Chart Types
              </div>
              <div style={{ fontSize:'0.63rem', color:'#94a3b8', lineHeight:1.5 }}>
                Drag onto a slot, or click "+" to pick a type
              </div>
            </div>
            <div style={{ flex:1, overflowY:'auto', padding:'0.55rem 0.7rem' }}>
              {MODULE_TYPES.map(tp=><PaletteTile key={tp.id} tp={tp} onDragStart={handlePaletteDragStart}/>)}
            </div>
            <div style={{ padding:'0.6rem 0.75rem', borderTop:'1px solid #f1f5f9', fontSize:'0.63rem', color:'#c9d3dd' }}>
              {config.modules.length} charts &nbsp;·&nbsp; {config.modules.filter(m=>m.visible).length} visible
            </div>
          </div>
        )}
        </>)}
      </div>

      {/* Close slot picker when clicking outside */}
      {activeSlot !== null && (
        <div style={{ position:'fixed', inset:0, zIndex:99 }} onClick={()=>setActiveSlot(null)}/>
      )}

      {/* Resize drag size indicator */}
      {resizeDrag && (
        <div style={{
          position:'fixed', top: resizeDrag.y - 36, left: resizeDrag.x + 14,
          background:'#1e293b', color:'#93c5fd', border:'1px solid rgba(59,130,246,0.4)',
          borderRadius:'5px', padding:'2px 10px', fontSize:'0.72rem', fontWeight:700,
          zIndex:1000, pointerEvents:'none', boxShadow:'0 4px 12px rgba(0,0,0,0.4)',
        }}>
          {resizeDrag.size}
        </div>
      )}

      {/* ── Inline editor modal ── */}
      {selectedId && (() => {
        const mod = modules.find(m=>m.id===selectedId);
        if(!mod) return null;
        return (
          <>
            <div
              onClick={()=>setSelectedId(null)}
              style={{ position:'fixed', inset:0, zIndex:50, background:'rgba(0,0,0,0.5)' }}
            />
            <div style={{
              position:'fixed', zIndex:51,
              top:'50%', left:'50%', transform:'translate(-50%,-50%)',
              width:'min(1080px, 96vw)', maxHeight:'92vh',
              overflowY:'auto', borderRadius:'14px',
              boxShadow:'0 24px 64px rgba(0,0,0,0.5)',
            }}>
              <InlineEditor mod={mod} onChange={updateMod} onClose={()=>setSelectedId(null)} onApply={handleApply} filterOpts={filterOpts}/>
            </div>
          </>
        );
      })()}
    </div>
  );
}
