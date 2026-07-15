import { useState, useEffect } from 'react';
import { ChevronDown, ChevronRight, Globe, Upload, RefreshCw, Check } from 'lucide-react';

import { API_BASE } from '../config';
const BACKEND = API_BASE;
const getCsrf = () => { const m = document.cookie.match(/(?:^|;\s*)iated_csrf=([^;]*)/); return m ? decodeURIComponent(m[1]) : ''; };
const authHdr = () => ({ 'Content-Type': 'application/json', 'X-CSRF-Token': getCsrf() });

// ── Reusable checklist section ─────────────────────────────────────────────────
function CheckSection({ title, items, selected, onToggle, onSelectAll, onClearAll, codeKey = 'code', labelKey = 'value', searchable = false }) {
  const [open, setOpen]     = useState(false);
  const [search, setSearch] = useState('');

  const filtered  = searchable && search ? items.filter(it => it[labelKey].toLowerCase().includes(search.toLowerCase())) : items;
  const allSelected = items.length > 0 && items.every(it => selected.has(String(it[codeKey])));
  const noneSelected = selected.size === 0;

  return (
    <div style={{ borderBottom: '1px solid #e2e8f0' }}>
      <button
        onClick={() => setOpen(o => !o)}
        style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.85rem 1rem', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit' }}
      >
        <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#0f172a' }}>{title}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          {selected.size > 0 && (
            <span style={{ fontSize: '0.7rem', backgroundColor: '#dbeafe', color: '#1d4ed8', borderRadius: '10px', padding: '1px 8px', fontWeight: 600 }}>
              {selected.size} selected
            </span>
          )}
          {open ? <ChevronDown size={14} color="#94a3b8" /> : <ChevronRight size={14} color="#94a3b8" />}
        </div>
      </button>

      {open && (
        <div style={{ padding: '0 1rem 1rem' }}>
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.6rem' }}>
            <button onClick={onSelectAll} style={btnSm(allSelected ? '#1d4ed8' : '#64748b')}>Select All</button>
            <button onClick={onClearAll}  style={btnSm(noneSelected ? '#64748b' : '#ef4444')}>Clear</button>
          </div>
          {searchable && (
            <input
              value={search} onChange={e => setSearch(e.target.value)}
              placeholder={`Search ${title.toLowerCase()}...`}
              style={{ width: '100%', boxSizing: 'border-box', padding: '0.35rem 0.6rem', border: '1px solid #e2e8f0', borderRadius: '6px', fontSize: '0.78rem', marginBottom: '0.5rem', outline: 'none' }}
            />
          )}
          <div style={{ maxHeight: '160px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '2px' }}>
            {filtered.map(it => {
              const code = String(it[codeKey]);
              const checked = selected.has(code);
              return (
                <label key={code} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '3px 4px', cursor: 'pointer', borderRadius: '4px' }}
                  onMouseEnter={e => e.currentTarget.style.background = '#f8fafc'}
                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                >
                  <input type="checkbox" checked={checked} onChange={() => onToggle(code)} style={{ accentColor: '#2563eb', width: '13px', height: '13px' }} />
                  <span style={{ fontSize: '0.78rem', color: '#334155' }}>{it[labelKey]}</span>
                </label>
              );
            })}
            {filtered.length === 0 && <span style={{ fontSize: '0.75rem', color: '#94a3b8', padding: '4px' }}>No results</span>}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Tree section for types with subtypes ────────────────────────────────────────
function TreeSection({ title, parents, subtypes, selectedTypes, selectedSubs, onToggleType, onToggleSub, onSelectAllTypes, onClearTypes, parentCodeKey = 'code', subParentKey = 'parent_code', subCodeKey = 'subtype_code' }) {
  const [open, setOpen]           = useState(false);
  const [expandedParents, setExp] = useState(new Set());

  const toggleParent = (code) => setExp(prev => {
    const next = new Set(prev);
    next.has(code) ? next.delete(code) : next.add(code);
    return next;
  });

  const allTypesSelected = parents.length > 0 && parents.every(p => selectedTypes.has(String(p[parentCodeKey])));

  return (
    <div style={{ borderBottom: '1px solid #e2e8f0' }}>
      <button
        onClick={() => setOpen(o => !o)}
        style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.85rem 1rem', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit' }}
      >
        <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#0f172a' }}>{title}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          {(selectedTypes.size > 0 || selectedSubs.size > 0) && (
            <span style={{ fontSize: '0.7rem', backgroundColor: '#dbeafe', color: '#1d4ed8', borderRadius: '10px', padding: '1px 8px', fontWeight: 600 }}>
              {selectedTypes.size} types, {selectedSubs.size} subtypes
            </span>
          )}
          {open ? <ChevronDown size={14} color="#94a3b8" /> : <ChevronRight size={14} color="#94a3b8" />}
        </div>
      </button>

      {open && (
        <div style={{ padding: '0 1rem 1rem' }}>
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.75rem' }}>
            <button onClick={onSelectAllTypes} style={btnSm(allTypesSelected ? '#1d4ed8' : '#64748b')}>Select All Types</button>
            <button onClick={onClearTypes}     style={btnSm(selectedTypes.size === 0 && selectedSubs.size === 0 ? '#64748b' : '#ef4444')}>Clear All</button>
          </div>
          <div style={{ maxHeight: '280px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '2px' }}>
            {parents.map(parent => {
              const pCode = String(parent[parentCodeKey]);
              const pChecked = selectedTypes.has(pCode);
              const children = subtypes.filter(s => String(s[subParentKey]) === pCode);
              const isExpanded = expandedParents.has(pCode);

              return (
                <div key={pCode}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '3px 4px', borderRadius: '4px' }}
                    onMouseEnter={e => e.currentTarget.style.background = '#f8fafc'}
                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                  >
                    <input type="checkbox" checked={pChecked} onChange={() => onToggleType(pCode)} style={{ accentColor: '#2563eb', width: '13px', height: '13px', flexShrink: 0 }} />
                    <span style={{ fontSize: '0.78rem', color: '#1e293b', fontWeight: 600, flex: 1 }}>{parent.value}</span>
                    {children.length > 0 && (
                      <button onClick={() => toggleParent(pCode)}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '2px', color: '#94a3b8', display: 'flex' }}>
                        {isExpanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                      </button>
                    )}
                  </div>

                  {isExpanded && children.length > 0 && (
                    <div style={{ paddingLeft: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1px', marginBottom: '4px' }}>
                      {children.map(sub => {
                        const sCode = String(sub[subCodeKey]);
                        const sChecked = selectedSubs.has(`${pCode}:${sCode}`);
                        return (
                          <label key={sCode} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '2px 4px', cursor: 'pointer', borderRadius: '4px' }}
                            onMouseEnter={e => e.currentTarget.style.background = '#f8fafc'}
                            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                          >
                            <input type="checkbox" checked={sChecked} onChange={() => onToggleSub(`${pCode}:${sCode}`)} style={{ accentColor: '#7c3aed', width: '12px', height: '12px' }} />
                            <span style={{ fontSize: '0.74rem', color: '#475569' }}>{sub.value}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function btnSm(color) {
  return { fontSize: '0.7rem', fontWeight: 600, color: '#fff', background: color, border: 'none', borderRadius: '5px', padding: '3px 10px', cursor: 'pointer', fontFamily: 'inherit' };
}

// ── Main PublishPanel ──────────────────────────────────────────────────────────
export default function PublishPanel() {
  const [status,        setStatus]       = useState(null);
  const [mode,          setMode]         = useState('everything'); // 'everything' | 'custom'
  const [dateStart,     setDateStart]    = useState('');
  const [dateEnd,       setDateEnd]      = useState('');
  const [countries,     setCountries]    = useState(new Set());
  const [regions,       setRegions]      = useState(new Set());
  const [attackTypes,   setAttackTypes]  = useState(new Set());
  const [targTypes,     setTargTypes]    = useState(new Set());
  const [targSubs,      setTargSubs]     = useState(new Set()); // "parentCode:subCode"
  const [weapTypes,     setWeapTypes]    = useState(new Set());
  const [weapSubs,      setWeapSubs]     = useState(new Set());
  const [opts,          setOpts]         = useState({ countries:[], regions:[], attackTypes:[], targTypes:[], targSubtypes:[], weapTypes:[], weapSubtypes:[] });
  const [preview,       setPreview]      = useState(null);
  const [publishing,    setPublishing]   = useState(false);
  const [publishResult, setPublishResult]= useState(null);

  useEffect(() => {
    fetch(`${BACKEND}/api/admin/publish/status`, { headers: authHdr(), credentials: 'include' })
      .then(r => r.json()).then(setStatus).catch(() => {});

    const get = url => fetch(url).then(r => r.json()).catch(() => []);
    Promise.all([
      get(`${BACKEND}/api/options/country`),
      get(`${BACKEND}/api/options/region`),
      get(`${BACKEND}/api/options/attacktype1`),
      get(`${BACKEND}/api/options/targtype1`),
      get(`${BACKEND}/api/options/targsubtypes`),
      get(`${BACKEND}/api/options/weaptype1`),
      get(`${BACKEND}/api/options/weapsubtypes`),
    ]).then(([countries, regions, attackTypes, targTypes, targSubtypes, weapTypes, weapSubtypes]) =>
      setOpts({ countries, regions, attackTypes, targTypes, targSubtypes, weapTypes, weapSubtypes })
    );
  }, []);

  const toggle = (setter, code) => setter(prev => { const n = new Set(prev); n.has(code) ? n.delete(code) : n.add(code); return n; });
  const selectAll = (setter, items, codeKey = 'code') => setter(new Set(items.map(it => String(it[codeKey]))));
  const clearSet  = (setter) => setter(new Set());

  const buildBody = () => ({
    everything: mode === 'everything',
    dateStart: dateStart || undefined,
    dateEnd:   dateEnd   || undefined,
    countries:   [...countries],
    regions:     [...regions],
    attackTypes: [...attackTypes],
    targTypes:   [...targTypes],
    targSubtypes: [...targSubs].map(k => k.split(':')[1]),
    weapTypes:   [...weapTypes],
    weapSubtypes: [...weapSubs].map(k => k.split(':')[1]),
  });

  const fetchPreview = async () => {
    setPreview('loading');
    try {
      const r = await fetch(`${BACKEND}/api/admin/publish/preview`, { method: 'POST', headers: authHdr(), credentials: 'include', body: JSON.stringify(buildBody()) });
      const d = await r.json();
      setPreview(d.count);
    } catch { setPreview('error'); }
  };

  const publish = async () => {
    setPublishing(true); setPublishResult(null);
    try {
      const r = await fetch(`${BACKEND}/api/admin/publish`, { method: 'POST', headers: authHdr(), credentials: 'include', body: JSON.stringify(buildBody()) });
      const d = await r.json();
      if (d.success) {
        setPublishResult({ ok: true, count: d.record_count });
        const updated = await fetch(`${BACKEND}/api/admin/publish/status`, { headers: authHdr(), credentials: 'include' }).then(r => r.json()).catch(() => null);
        if (updated) setStatus(updated);
      } else {
        setPublishResult({ ok: false, msg: d.error });
      }
    } catch (err) {
      setPublishResult({ ok: false, msg: err.message });
    } finally { setPublishing(false); }
  };

  const fmtDate = iso => iso ? new Date(iso).toLocaleString() : '—';

  return (
    <div style={{ fontFamily: '"Inter", -apple-system, sans-serif', maxWidth: '680px', margin: '0 auto', padding: '2rem 1.5rem' }}>

      {/* Header */}
      <div style={{ marginBottom: '1.5rem' }}>
        <h1 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0f172a', margin: '0 0 0.25rem' }}>Publish Dashboard Data</h1>
        <p style={{ fontSize: '0.82rem', color: '#64748b', margin: 0 }}>
          The public dashboard reads only from the published snapshot — not the live database.
        </p>
      </div>

      {/* Last published */}
      {status && (
        <div style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '0.85rem 1rem', marginBottom: '1.5rem', display: 'flex', gap: '2rem' }}>
          <div>
            <div style={{ fontSize: '0.68rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Last Published</div>
            <div style={{ fontSize: '0.82rem', color: '#1e293b', fontWeight: 600, marginTop: '2px' }}>{fmtDate(status.lastPublished?.published_at)}</div>
          </div>
          <div>
            <div style={{ fontSize: '0.68rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Records in Snapshot</div>
            <div style={{ fontSize: '0.82rem', color: '#1e293b', fontWeight: 600, marginTop: '2px' }}>{status.snapshotCount?.toLocaleString() ?? '—'}</div>
          </div>
        </div>
      )}

      {/* Mode picker */}
      <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.5rem' }}>
        {[
          { id: 'everything', label: 'Publish Everything', desc: 'All records in the live database' },
          { id: 'custom',     label: 'Custom Filter',      desc: 'Choose exactly what to include' },
        ].map(m => (
          <button key={m.id} onClick={() => { setMode(m.id); setPreview(null); }} style={{
            flex: 1, padding: '0.75rem 1rem', borderRadius: '10px', cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left',
            border: `2px solid ${mode === m.id ? '#2563eb' : '#e2e8f0'}`,
            background: mode === m.id ? '#eff6ff' : '#fff',
          }}>
            <div style={{ fontSize: '0.82rem', fontWeight: 700, color: mode === m.id ? '#1d4ed8' : '#1e293b' }}>{m.label}</div>
            <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '2px' }}>{m.desc}</div>
          </button>
        ))}
      </div>

      {/* Custom filters */}
      {mode === 'custom' && (
        <div style={{ border: '1px solid #e2e8f0', borderRadius: '12px', overflow: 'hidden', marginBottom: '1.5rem' }}>

          {/* Date range */}
          <div style={{ padding: '0.85rem 1rem', borderBottom: '1px solid #e2e8f0' }}>
            <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.6rem' }}>Date Range</div>
            <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
              <div style={{ flex: 1 }}>
                <label style={labelSt}>From</label>
                <input type="date" value={dateStart} onChange={e => { setDateStart(e.target.value); setPreview(null); }} style={inputSt} />
              </div>
              <div style={{ flex: 1 }}>
                <label style={labelSt}>To</label>
                <input type="date" value={dateEnd} onChange={e => { setDateEnd(e.target.value); setPreview(null); }} style={inputSt} />
              </div>
              {(dateStart || dateEnd) && (
                <button onClick={() => { setDateStart(''); setDateEnd(''); setPreview(null); }}
                  style={{ fontSize: '0.72rem', color: '#ef4444', background: 'none', border: 'none', cursor: 'pointer', marginTop: '18px' }}>
                  Clear
                </button>
              )}
            </div>
          </div>

          <CheckSection title="Country" items={opts.countries} selected={countries}
            onToggle={c => { toggle(setCountries, c); setPreview(null); }}
            onSelectAll={() => { selectAll(setCountries, opts.countries); setPreview(null); }}
            onClearAll={() => { clearSet(setCountries); setPreview(null); }}
            searchable />

          <CheckSection title="Region" items={opts.regions} selected={regions}
            onToggle={c => { toggle(setRegions, c); setPreview(null); }}
            onSelectAll={() => { selectAll(setRegions, opts.regions); setPreview(null); }}
            onClearAll={() => { clearSet(setRegions); setPreview(null); }} />

          <CheckSection title="Attack Type" items={opts.attackTypes} selected={attackTypes}
            onToggle={c => { toggle(setAttackTypes, c); setPreview(null); }}
            onSelectAll={() => { selectAll(setAttackTypes, opts.attackTypes); setPreview(null); }}
            onClearAll={() => { clearSet(setAttackTypes); setPreview(null); }} />

          <TreeSection title="Target Type + Subtypes"
            parents={opts.targTypes} subtypes={opts.targSubtypes}
            selectedTypes={targTypes} selectedSubs={targSubs}
            onToggleType={c => { toggle(setTargTypes, c); setPreview(null); }}
            onToggleSub={k => { toggle(setTargSubs, k); setPreview(null); }}
            onSelectAllTypes={() => { selectAll(setTargTypes, opts.targTypes); setPreview(null); }}
            onClearTypes={() => { clearSet(setTargTypes); clearSet(setTargSubs); setPreview(null); }} />

          <TreeSection title="Weapon Type + Subtypes"
            parents={opts.weapTypes} subtypes={opts.weapSubtypes}
            selectedTypes={weapTypes} selectedSubs={weapSubs}
            onToggleType={c => { toggle(setWeapTypes, c); setPreview(null); }}
            onToggleSub={k => { toggle(setWeapSubs, k); setPreview(null); }}
            onSelectAllTypes={() => { selectAll(setWeapTypes, opts.weapTypes); setPreview(null); }}
            onClearTypes={() => { clearSet(setWeapTypes); clearSet(setWeapSubs); setPreview(null); }}
            subParentKey="parent_code" />
        </div>
      )}

      {/* Preview + Publish */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
        {mode === 'custom' && (
          <button onClick={fetchPreview} disabled={preview === 'loading'} style={{
            display: 'flex', alignItems: 'center', gap: '0.4rem',
            padding: '0.6rem 1.1rem', borderRadius: '8px', border: '1px solid #e2e8f0',
            background: '#f8fafc', color: '#334155', fontSize: '0.82rem', fontWeight: 600,
            cursor: preview === 'loading' ? 'not-allowed' : 'pointer', fontFamily: 'inherit',
          }}>
            <RefreshCw size={13} style={{ animation: preview === 'loading' ? 'spin 1s linear infinite' : 'none' }} />
            Preview count
          </button>
        )}

        {preview !== null && preview !== 'loading' && preview !== 'error' && (
          <span style={{ fontSize: '0.82rem', color: '#1d4ed8', fontWeight: 600 }}>
            {Number(preview).toLocaleString()} records will be published
          </span>
        )}
        {preview === 'error' && <span style={{ fontSize: '0.82rem', color: '#ef4444' }}>Preview failed</span>}

        <div style={{ flex: 1 }} />

        <button onClick={publish} disabled={publishing} style={{
          display: 'flex', alignItems: 'center', gap: '0.5rem',
          padding: '0.65rem 1.4rem', borderRadius: '8px', border: 'none',
          background: publishing ? '#94a3b8' : '#112a5c',
          color: '#fff', fontSize: '0.85rem', fontWeight: 700,
          cursor: publishing ? 'not-allowed' : 'pointer', fontFamily: 'inherit',
        }}>
          <Upload size={14} />
          {publishing ? 'Publishing...' : mode === 'everything' ? 'Publish Everything' : 'Publish Selected Data'}
        </button>
      </div>

      {/* Result banner */}
      {publishResult && (
        <div style={{
          marginTop: '1rem', padding: '0.75rem 1rem', borderRadius: '8px',
          background: publishResult.ok ? '#f0fdf4' : '#fef2f2',
          border: `1px solid ${publishResult.ok ? '#bbf7d0' : '#fecaca'}`,
          display: 'flex', alignItems: 'center', gap: '0.5rem',
          fontSize: '0.82rem', fontWeight: 600,
          color: publishResult.ok ? '#166534' : '#991b1b',
        }}>
          {publishResult.ok ? <Check size={14} /> : null}
          {publishResult.ok
            ? `Published successfully — ${publishResult.count.toLocaleString()} records now live on the public dashboard`
            : `Publish failed: ${publishResult.msg}`}
        </div>
      )}

      <style>{`@keyframes spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}`}</style>
    </div>
  );
}

const labelSt = { display: 'block', fontSize: '0.7rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: '4px' };
const inputSt = { width: '100%', boxSizing: 'border-box', padding: '0.4rem 0.6rem', border: '1px solid #e2e8f0', borderRadius: '6px', fontSize: '0.8rem', color: '#1e293b', outline: 'none' };
