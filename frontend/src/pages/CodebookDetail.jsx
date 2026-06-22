import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus, X, Check } from 'lucide-react';

const BACKEND = 'http://localhost:5001';

const SUBTYPE_IDS = ['targsubtype1', 'targsubtype2', 'weapsubtype1', 'weapsubtype2'];

export default function CodebookDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const params = new URLSearchParams(window.location.search);
  const friendlyName = params.get('name');
  const formattedTitle = friendlyName
    ? `${friendlyName} Codebook`
    : id.replace(/([A-Z]|\d+)/g, ' $1').trim().toUpperCase() + ' CODEBOOK';

  const isSubtype = SUBTYPE_IDS.includes(id);

  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showForm, setShowForm] = useState(false);
  const [parentCode, setParentCode] = useState('');
  const [code, setCode] = useState('');
  const [value, setValue] = useState('');
  const [saveState, setSaveState] = useState(null); // null | 'saving' | 'success' | { error: string }

  const fetchCodebook = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${BACKEND}/api/options/${id}`);
      setData(await res.json());
    } catch (err) {
      console.error('Failed to load codebook:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchCodebook(); }, [id]);

  const openForm = () => {
    setParentCode('');
    setCode('');
    setValue('');
    setSaveState(null);
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setSaveState(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!code.trim() || !value.trim() || (isSubtype && !parentCode.trim())) return;
    setSaveState('saving');
    try {
      const body = isSubtype
        ? { parent_code: parentCode.trim(), code: code.trim(), value: value.trim() }
        : { code: code.trim(), value: value.trim() };

      const token = localStorage.getItem('iated_token');
      const res = await fetch(`${BACKEND}/api/codebook/entry/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify(body),
      });

      let json = {};
      try { json = await res.json(); } catch (_) { /* response was not JSON */ }

      if (!res.ok) {
        setSaveState({ error: json.error || `Server error (${res.status}) — the backend may need to be restarted` });
      } else {
        setSaveState('success');
        await fetchCodebook();
        setTimeout(() => { closeForm(); }, 1200);
      }
    } catch (err) {
      setSaveState({ error: 'Could not reach server — check that the backend is running on port 5001' });
    }
  };

  const inputStyle = {
    width: '100%',
    border: '1px solid #cbd5e1',
    borderRadius: '6px',
    padding: '0.45rem 0.65rem',
    fontSize: '0.85rem',
    color: '#0f172a',
    background: '#fff',
    boxSizing: 'border-box',
    outline: 'none',
    fontFamily: 'inherit',
  };

  const labelStyle = {
    display: 'block',
    fontSize: '0.72rem',
    fontWeight: 700,
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    marginBottom: '5px',
  };

  return (
    <div style={{ padding: '24px', fontFamily: '"Inter", sans-serif' }}>
      <button
        onClick={() => navigate('/codebook')}
        style={{
          display: 'flex', alignItems: 'center', gap: '8px',
          marginBottom: '16px', background: 'none', border: 'none',
          color: '#64748b', cursor: 'pointer', fontSize: '0.85rem', fontWeight: 600,
        }}
      >
        <ArrowLeft size={16} /> Back to Registry
      </button>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 700, color: '#0f172a', margin: 0 }}>{formattedTitle}</h1>
        {!showForm && (
          <button
            onClick={openForm}
            style={{
              display: 'flex', alignItems: 'center', gap: '6px',
              background: '#112a5c', color: '#fff', border: 'none',
              borderRadius: '8px', padding: '0.55rem 1.1rem',
              fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
            }}
          >
            <Plus size={15} /> Add Entry
          </button>
        )}
      </div>

      {/* ── Add Entry Form ── */}
      {showForm && (
        <div style={{
          background: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px',
          padding: '1.25rem 1.5rem', marginBottom: '20px',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
            <span style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0f172a' }}>New Entry</span>
            <button
              onClick={closeForm}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', display: 'flex', padding: '2px' }}
            >
              <X size={16} />
            </button>
          </div>

          <form onSubmit={handleSubmit}>
            <div style={{ display: 'grid', gridTemplateColumns: isSubtype ? '1fr 1fr 2fr' : '1fr 2fr', gap: '1rem', marginBottom: '1rem' }}>
              {isSubtype && (
                <div>
                  <label style={labelStyle}>Parent Type Code</label>
                  <input
                    type="number"
                    value={parentCode}
                    onChange={e => setParentCode(e.target.value)}
                    placeholder="e.g. 3"
                    autoComplete="off"
                    required
                    style={inputStyle}
                  />
                </div>
              )}
              <div>
                <label style={labelStyle}>{isSubtype ? 'Subtype Code' : 'Code'}</label>
                <input
                  type="number"
                  value={code}
                  onChange={e => setCode(e.target.value)}
                  placeholder="e.g. 15"
                  autoComplete="off"
                  required
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Value (Label)</label>
                <input
                  type="text"
                  value={value}
                  onChange={e => setValue(e.target.value)}
                  placeholder="e.g. Car Bomb"
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  required
                  style={inputStyle}
                />
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <button
                type="submit"
                disabled={saveState === 'saving'}
                style={{
                  display: 'flex', alignItems: 'center', gap: '6px',
                  background: saveState === 'success' ? '#10b981' : '#112a5c',
                  color: '#fff', border: 'none', borderRadius: '7px',
                  padding: '0.5rem 1.1rem', fontSize: '0.84rem', fontWeight: 600,
                  cursor: saveState === 'saving' ? 'not-allowed' : 'pointer',
                  opacity: saveState === 'saving' ? 0.7 : 1,
                  fontFamily: 'inherit', transition: 'background 0.15s',
                }}
              >
                {saveState === 'success'
                  ? <><Check size={14} /> Saved</>
                  : saveState === 'saving'
                    ? 'Saving...'
                    : 'Save Entry'
                }
              </button>
              <button
                type="button"
                onClick={closeForm}
                style={{
                  background: 'none', border: '1px solid #e2e8f0', borderRadius: '7px',
                  padding: '0.5rem 1rem', fontSize: '0.84rem', fontWeight: 500,
                  color: '#64748b', cursor: 'pointer', fontFamily: 'inherit',
                }}
              >
                Cancel
              </button>
              {saveState?.error && (
                <span style={{ fontSize: '0.8rem', color: '#ef4444', fontWeight: 500 }}>
                  {saveState.error}
                </span>
              )}
            </div>
          </form>
        </div>
      )}

      {/* ── Entries Table ── */}
      {loading ? (
        <p style={{ color: '#94a3b8' }}>Loading...</p>
      ) : data.length === 0 ? (
        <p style={{ color: '#94a3b8', marginTop: '20px' }}>No entries found for this codebook.</p>
      ) : (
        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
            <thead>
              <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                {Object.keys(data[0]).map(key => (
                  <th key={key} style={{ padding: '12px 16px', fontWeight: 600, textTransform: 'uppercase', color: '#475569', fontSize: '0.75rem', letterSpacing: '0.5px' }}>
                    {key.replace(/_/g, ' ')}
                  </th>
                ))}
                <th style={{ padding: '12px 16px', textAlign: 'right', fontWeight: 600, textTransform: 'uppercase', color: '#475569', fontSize: '0.75rem' }}>
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {data.map((row, rowIndex) => (
                <tr
                  key={rowIndex}
                  style={{ borderBottom: '1px solid #f1f5f9' }}
                  onMouseEnter={e => e.currentTarget.style.backgroundColor = '#f8fafc'}
                  onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}
                >
                  {Object.keys(data[0]).map(key => (
                    <td key={key} style={{ padding: '12px 16px', color: key === 'value' ? '#0f172a' : '#64748b', fontWeight: key === 'value' ? 600 : 400 }}>
                      {row[key] !== null && row[key] !== undefined
                        ? row[key].toString()
                        : <span style={{ color: '#cbd5e1', fontStyle: 'italic' }}>—</span>}
                    </td>
                  ))}
                  <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                    <button style={{ padding: '4px 12px', borderRadius: '4px', border: '1px solid #cbd5e1', backgroundColor: '#f8fafc', cursor: 'pointer', fontSize: '0.8rem', color: '#334155', fontWeight: 500, fontFamily: 'inherit' }}>
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ padding: '10px 16px', borderTop: '1px solid #f1f5f9', backgroundColor: '#f8fafc', fontSize: '0.75rem', color: '#94a3b8' }}>
            {data.length} entries
          </div>
        </div>
      )}
    </div>
  );
}
