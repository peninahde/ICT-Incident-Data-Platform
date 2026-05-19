import { useState } from 'react';
import { Search, Plus, X, Globe, Calendar, Shield, Users, Target, FileText, CheckCircle, SlidersHorizontal, Edit2, Lock } from 'lucide-react';

export default function DataEntry() {
  // Modal Popup Toggle & Internal Navigation States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('context');
  const [isEditing, setIsEditing] = useState(false); // CORE VIEW/EDIT TOGGLE CONTROL FLAG
  const [currentRecordId, setCurrentRecordId] = useState(null); // Tracks if viewing an existing item

  // Search filter for main grid table
  const [searchTerm, setSearchTerm] = useState('');

  // Sample Mock row displaying your actual schema columns
  const [records, setRecords] = useState([
    { id: "2026-0001", date: "2026-05-19", dayweek: 3, country: 97, region: 10, provstate: "Tel Aviv", city: "Herzliya", success: 1, summary: "Anomalous cyber-telemetry reconnaissance signature intercepted over localized research servers.", crit1: 1, crit2: 0, crit3: 1, doubter: "No", polmov: "Unknown", motive: "Espionage", attacktype1: 3, attacktype2: "", targtype1: 8, targsubtype1: 49, weaptype1: 6, weapsubtype1: 16, nkill: 0, nwound: "0", terage: "Unknown", tersex: 1, intern_name: "Avi", review_by: "Prof. Ohad" }
  ]);

  // Comprehensive Form State mapped to your exact SQL CREATE TABLE schema fields
  const [formData, setFormData] = useState({
    date: '', dayweek: '', country: '', region: '', provstate: '', city: '', summary: '',
    crit1: 0, crit2: 0, crit3: 0, success: 1, doubter: '', polmov: '', motive: '',
    attacktype1: '', attacktype2: '', targtype1: '', targsubtype1: '', targtype2: '', targsubtype2: '',
    weaptype1: '', weapsubtype1: '', weaptype2: '', weapsubtype2: '',
    nkill: 0, nkillter: 0, nwound: '', nwoundter: 0,
    terage: '', tersex: '', countryres: '', ternat: '', ternat2: '', marstat: '', imstat: '',
    crim: 0, socmed: 0, announce: 0, socmed_link: '',
    cite1: '', cite2: '', cite3: '', helper: '', query: '',
    intern_name: '', review_by: '', soctype1: '', soctype2: '', soctype3: ''
  });

  // Handle row selection click: opens in protected READ-ONLY mode
  const handleRowClick = (row) => {
    setCurrentRecordId(row.id);
    setFormData(row); // Load the row data parameters straight into form fields
    setIsEditing(false); // STRICLY ENFORCE READ-ONLY STATUS ON FIRST OPEN
    setIsModalOpen(true);
  };

  // Triggered by clicking "+ Add Record" button
  const handleOpenNewEntry = () => {
    setCurrentRecordId(null);
    setIsEditing(true); // ENFORCE EDIT MODE IMMEDIATELY FOR BRAND NEW ENTRIES
    setIsModalOpen(true);
    // Reset Form Fields
    setFormData({
      date: '', dayweek: '', country: '', region: '', provstate: '', city: '', summary: '',
      crit1: 0, crit2: 0, crit3: 0, success: 1, doubter: '', polmov: '', motive: '',
      attacktype1: '', attacktype2: '', targtype1: '', targsubtype1: '', targtype2: '', targsubtype2: '',
      weaptype1: '', weapsubtype1: '', weaptype2: '', weapsubtype2: '',
      nkill: 0, nkillter: 0, nwound: '', nwoundter: 0,
      terage: '', tersex: '', countryres: '', ternat: '', ternat2: '', marstat: '', imstat: '',
      crim: 0, socmed: 0, announce: 0, socmed_link: '',
      cite1: '', cite2: '', cite3: '', helper: '', query: '',
      intern_name: '', review_by: '', soctype1: '', soctype2: '', soctype3: ''
    });
  };

  // Handle Binary Switch Toggles (Flips 1 and 0) - Prevented if Read-Only
  const handleToggle = (field) => {
    if (!isEditing) return; 
    setFormData(prev => ({ ...prev, [field]: prev[field] === 1 ? 0 : 1 }));
  };

  // Handle Standard Text/Numeric Inputs - Prevented if Read-Only
  const handleInputChange = (field, value) => {
    if (!isEditing) return;
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  // Handle Form Submission (Handles both NEW inserts and EXISTING modifications)
  const handleSubmit = (e) => {
    e.preventDefault();
    
    if (currentRecordId) {
      // SCENARIO A: MODIFIED EXISTING RECORD WORKFLOW
      setRecords(records.map(r => r.id === currentRecordId ? { ...formData } : r));
    } else {
      // SCENARIO B: FRESH ENTRY CREATION WORKFLOW
      const generatedId = `2026-${String(records.length + 1).padStart(4, '0')}`;
      const newEntry = { id: generatedId, ...formData };
      setRecords([newEntry, ...records]);
    }

    setIsModalOpen(false);
    setIsEditing(false);
    setActiveTab('context');
  };

  return (
    <div style={{ fontFamily: '"Inter", -apple-system, sans-serif', color: '#0f172a', height: '100%', width: '100%', boxSizing: 'border-box' }}>
      
      {/* 1. TITLE HEADER */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', marginBottom: '1.5rem', marginTop: '1rem' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 700, color: '#0f172a', margin: 0, letterSpacing: '-0.5px' }}>
          Incident Intake
        </h1>

        {/* TOOLBAR CONTROLS ROW */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <button 
            onClick={handleOpenNewEntry}
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', backgroundColor: '#112a5c', color: '#ffffff', border: 'none', padding: '0.6rem 1.25rem', borderRadius: '8px', fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer', boxShadow: '0 2px 4px rgba(17,42,92,0.15)', transition: 'background-color 0.1s', whiteSpace: 'nowrap' }}
            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#0b1c3f'}
            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#112a5c'}
          >
            <Plus size={16} strokeWidth={2.5} />
            <span>Add Record</span>
          </button>

          <button 
            onClick={() => console.log('Filter action toggled')}
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', backgroundColor: '#ffffff', color: '#334155', border: '1px solid #e2e8f0', padding: '0.6rem 1.15rem', borderRadius: '8px', fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer', transition: 'background-color 0.1s', whiteSpace: 'nowrap' }}
            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f8fafc'}
            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#ffffff'}
          >
            <SlidersHorizontal size={14} style={{ color: '#64748b' }} />
            <span>Filter</span>
          </button>

          <div style={{ position: 'relative', width: '300px' }}>
            <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
            <input 
              type="text"
              placeholder="Search active data grid..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{ width: '100%', padding: '0.55rem 0.75rem 0.55rem 2.25rem', fontSize: '0.85rem', border: '1px solid #e2e8f0', borderRadius: '8px', outline: 'none', fontFamily: '"Inter", sans-serif', backgroundColor: '#ffffff', boxSizing: 'border-box' }}
            />
          </div>
        </div>
      </div>

      {/* 2. COMPACT HIGH-DENSITY GRID TABLE */}
      <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.02)' }}>
        <div style={{ overflowX: 'auto', width: '100%' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.825rem', tableLayout: 'fixed' }}>
            <thead>
              <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                <th style={{ padding: '0.65rem 0.75rem', fontWeight: 600, color: '#475569', width: '85px' }}>System ID</th>
                <th style={{ padding: '0.65rem 0.75rem', fontWeight: 600, color: '#475569', width: '95px' }}>Incident Date</th>
                <th style={{ padding: '0.65rem 0.75rem', fontWeight: 600, color: '#475569', width: '65px' }}>Country</th>
                <th style={{ padding: '0.65rem 0.75rem', fontWeight: 600, color: '#475569', width: '60px' }}>Region</th>
                <th style={{ padding: '0.65rem 0.75rem', fontWeight: 600, color: '#475569', width: '110px' }}>Province/State</th>
                <th style={{ padding: '0.65rem 0.75rem', fontWeight: 600, color: '#475569', width: '95px' }}>City</th>
                <th style={{ padding: '0.65rem 1rem', fontWeight: 600, color: '#475569' }}>Incident Narrative Summary</th>
              </tr>
            </thead>
            <tbody>
              {records.filter(r => r.summary.toLowerCase().includes(searchTerm.toLowerCase())).map((row) => (
                <tr 
                  key={row.id} 
                  onClick={() => handleRowClick(row)} // Launches modal in view-only template
                  style={{ borderBottom: '1px solid #f1f5f9', cursor: 'pointer', transition: 'background-color 0.1s' }} 
                  onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f8fafc'} 
                  onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                >
                  <td style={{ padding: '0.55rem 0.75rem', fontWeight: 700, color: '#112a5c' }}>{row.id}</td>
                  <td style={{ padding: '0.55rem 0.75rem', color: '#334155' }}>{row.date || "N/A"}</td>
                  <td style={{ padding: '0.55rem 0.75rem', color: '#475569' }}>
                    <span style={{ backgroundColor: '#e2e8f0', padding: '0.15rem 0.35rem', borderRadius: '4px', fontSize: '0.725rem', fontWeight: 600, color: '#0f172a' }}>{row.country}</span>
                  </td>
                  <td style={{ padding: '0.55rem 0.75rem', color: '#64748b', fontWeight: 500 }}>{row.region}</td>
                  <td style={{ padding: '0.55rem 0.75rem', color: '#334155', fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{row.provstate || "N/A"}</td>
                  <td style={{ padding: '0.55rem 0.75rem', color: '#334155', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{row.city || "N/A"}</td>
                  <td style={{ padding: '0.55rem 1rem', color: '#475569', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={row.summary}>{row.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 3. INTAKE / REVIEW FORM POPUP MODAL */}
      {isModalOpen && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', backgroundColor: 'rgba(15,23,42,0.4)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000 }}>
          <div style={{ backgroundColor: '#ffffff', width: '850px', maxWidth: '95%', height: '80vh', borderRadius: '16px', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            
            {/* Modal Header Strip */}
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #f1f5f9', backgroundColor: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#112a5c', margin: 0 }}>
                    {currentRecordId ? `Incident Review Profile — #${currentRecordId}` : 'Global Incident Specification Log'}
                  </h2>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', padding: '0.15rem 0.4rem', borderRadius: '4px', backgroundColor: isEditing ? '#fffeb3' : '#e2e8f0', color: isEditing ? '#b45309' : '#475569' }}>
                    {isEditing ? <Edit2 size={10} /> : <Lock size={10} />}
                    <span>{isEditing ? "Editing Mode" : "Read-Only Mode"}</span>
                  </span>
                </div>
                <p style={{ margin: '0.15rem 0 0 0', color: '#64748b', fontSize: '0.75rem' }}>Compile internal schema classifications across standard categorical tracks.</p>
              </div>
              <button onClick={() => setIsModalOpen(false)} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: '0.25rem', borderRadius: '50%' }} onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#e2e8f0'} onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}><X size={20} /></button>
            </div>

            {/* Modal Internal Navigation Sub-tabs */}
            <div style={{ display: 'flex', backgroundColor: '#f1f5f9', borderBottom: '1px solid #e2e8f0', padding: '0.25rem 0.5rem 0 0.5rem' }}>
              {[
                { id: 'context', label: 'Geography & Core', icon: <Globe size={14} /> },
                { id: 'metrics', label: 'Metrics & Criteria', icon: <Shield size={14} /> },
                { id: 'perpetrator', label: 'Perpetrator Profile', icon: <Users size={14} /> },
                { id: 'target', label: 'Target & Weaponry', icon: <Target size={14} /> },
                { id: 'citations', label: 'Sources & Review', icon: <FileText size={14} /> }
              ].map(tab => (
                <button key={tab.id} type="button" onClick={() => setActiveTab(tab.id)} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.6rem 1rem', fontSize: '0.8rem', fontWeight: 600, border: 'none', background: 'none', cursor: 'pointer', borderBottom: activeTab === tab.id ? '2px solid #112a5c' : '2px solid transparent', color: activeTab === tab.id ? '#112a5c' : '#64748b' }}>
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>

            {/* Modal Inputs Workspace */}
            <form onSubmit={handleSubmit} style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
              <div style={{ flex: 1, padding: '1.5rem', overflowY: 'auto', boxSizing: 'border-box', backgroundColor: isEditing ? '#ffffff' : '#fcfdfe' }}>
                
                {/* TAB: GEOGRAPHY & CORE */}
                {activeTab === 'context' && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
                    <div>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.75rem', fontWeight: 600, color: '#475569', textTransform: 'uppercase', marginBottom: '0.4rem' }}>
                        <Calendar size={14} style={{ color: '#64748b' }} />
                        <span>Incident Logging Date</span>
                      </label>
                      <input type="date" value={formData.date} disabled={!isEditing} onChange={(e) => handleInputChange('date', e.target.value)} style={{ width: '100%', padding: '0.5rem', fontSize: '0.85rem', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box', backgroundColor: isEditing ? '#ffffff' : '#f1f5f9', color: '#0f172a' }} required />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#475569', textTransform: 'uppercase', marginBottom: '0.4rem' }}>Day of the Week (1=Sun, 7=Sat)</label>
                      <input type="number" min="1" max="7" placeholder="e.g. 3" disabled={!isEditing} value={formData.dayweek} onChange={(e) => handleInputChange('dayweek', e.target.value)} style={{ width: '100%', padding: '0.5rem', fontSize: '0.85rem', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box', backgroundColor: isEditing ? '#ffffff' : '#f1f5f9' }} required />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#475569', textTransform: 'uppercase', marginBottom: '0.4rem' }}>Country Attribute Code</label>
                      <input type="number" placeholder="e.g. 97" disabled={!isEditing} value={formData.country} onChange={(e) => handleInputChange('country', e.target.value)} style={{ width: '100%', padding: '0.5rem', fontSize: '0.85rem', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box', backgroundColor: isEditing ? '#ffffff' : '#f1f5f9' }} required />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#475569', textTransform: 'uppercase', marginBottom: '0.4rem' }}>Region Code</label>
                      <input type="number" placeholder="e.g. 10" disabled={!isEditing} value={formData.region} onChange={(e) => handleInputChange('region', e.target.value)} style={{ width: '100%', padding: '0.5rem', fontSize: '0.85rem', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box', backgroundColor: isEditing ? '#ffffff' : '#f1f5f9' }} required />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#475569', textTransform: 'uppercase', marginBottom: '0.4rem' }}>Province / State</label>
                      <input type="text" placeholder="e.g. Tel Aviv" disabled={!isEditing} value={formData.provstate} onChange={(e) => handleInputChange('provstate', e.target.value)} style={{ width: '100%', padding: '0.5rem', fontSize: '0.85rem', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box', backgroundColor: isEditing ? '#ffffff' : '#f1f5f9' }} />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#475569', textTransform: 'uppercase', marginBottom: '0.4rem' }}>City</label>
                      <input type="text" placeholder="e.g. Herzliya" disabled={!isEditing} value={formData.city} onChange={(e) => handleInputChange('city', e.target.value)} style={{ width: '100%', padding: '0.5rem', fontSize: '0.85rem', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box', backgroundColor: isEditing ? '#ffffff' : '#f1f5f9' }} />
                    </div>
                  </div>
                )}

                {/* TAB: METRICS & CRITERIA */}
                {activeTab === 'metrics' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem' }}>
                      {[
                        { id: 'crit1', label: 'Criterion 1 Flag' },
                        { id: 'crit2', label: 'Criterion 2 Flag' },
                        { id: 'crit3', label: 'Criterion 3 Flag' },
                        { id: 'success', label: 'Success Metric State' }
                      ].map(field => (
                        <div key={field.id} style={{ border: '1px solid #cbd5e1', padding: '0.75rem', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', backgroundColor: formData[field.id] === 1 ? '#ecfdf5' : '#f8fafc' }}>
                          <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#334155' }}>{field.label}</span>
                          <button type="button" onClick={() => handleToggle(field.id)} disabled={!isEditing} style={{ border: 'none', padding: '0.35rem 0.75rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700, cursor: isEditing ? 'pointer' : 'not-allowed', backgroundColor: formData[field.id] === 1 ? '#047857' : '#64748b', color: '#ffffff', opacity: isEditing ? 1 : 0.65 }}>
                            {formData[field.id] === 1 ? 'YES (1)' : 'NO (0)'}
                          </button>
                        </div>
                      ))}
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#475569', textTransform: 'uppercase', marginBottom: '0.4rem' }}>Primary Narrative Summary</label>
                      <textarea value={formData.summary} disabled={!isEditing} onChange={(e) => handleInputChange('summary', e.target.value)} style={{ width: '100%', height: '120px', padding: '0.5rem', fontSize: '0.85rem', border: '1px solid #cbd5e1', borderRadius: '6px', resize: 'none', boxSizing: 'border-box', backgroundColor: isEditing ? '#ffffff' : '#f1f5f9' }} required />
                    </div>
                  </div>
                )}

                {/* TAB: PERPETRATOR PROFILE */}
                {activeTab === 'perpetrator' && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#475569', textTransform: 'uppercase', marginBottom: '0.4rem' }}>Perpetrator Age Vector (Text)</label>
                      <input type="text" disabled={!isEditing} value={formData.terage} onChange={(e) => handleInputChange('terage', e.target.value)} style={{ width: '100%', padding: '0.5rem', fontSize: '0.85rem', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box', backgroundColor: isEditing ? '#ffffff' : '#f1f5f9' }} />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#475569', textTransform: 'uppercase', marginBottom: '0.4rem' }}>Perpetrator Sex (Numeric)</label>
                      <input type="number" disabled={!isEditing} value={formData.tersex} onChange={(e) => handleInputChange('tersex', e.target.value)} style={{ width: '100%', padding: '0.5rem', fontSize: '0.85rem', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box', backgroundColor: isEditing ? '#ffffff' : '#f1f5f9' }} />
                    </div>
                  </div>
                )}

                {/* TAB: TARGET & WEAPONRY */}
                {activeTab === 'target' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem' }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', marginBottom: '0.3rem' }}>Attack Type 1</label>
                        <input type="number" disabled={!isEditing} value={formData.attacktype1} onChange={(e) => handleInputChange('attacktype1', e.target.value)} style={{ width: '100%', padding: '0.45rem', fontSize: '0.8rem', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box', backgroundColor: isEditing ? '#ffffff' : '#f1f5f9' }} />
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', marginBottom: '0.3rem' }}>Target Type 1</label>
                        <input type="number" disabled={!isEditing} value={formData.targtype1} onChange={(e) => handleInputChange('targtype1', e.target.value)} style={{ width: '100%', padding: '0.45rem', fontSize: '0.8rem', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box', backgroundColor: isEditing ? '#ffffff' : '#f1f5f9' }} />
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', marginBottom: '0.3rem' }}>Weapon Type 1</label>
                        <input type="number" disabled={!isEditing} value={formData.weaptype1} onChange={(e) => handleInputChange('weaptype1', e.target.value)} style={{ width: '100%', padding: '0.45rem', fontSize: '0.8rem', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box', backgroundColor: isEditing ? '#ffffff' : '#f1f5f9' }} />
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', marginBottom: '0.3rem' }}>Confirmed Killed</label>
                        <input type="number" disabled={!isEditing} value={formData.nkill} onChange={(e) => handleInputChange('nkill', e.target.value)} style={{ width: '100%', padding: '0.45rem', fontSize: '0.8rem', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box', backgroundColor: isEditing ? '#ffffff' : '#f1f5f9' }} />
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB: SOURCES & REVIEW */}
                {activeTab === 'citations' && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#475569', textTransform: 'uppercase', marginBottom: '0.4rem' }}>Logged By (Intern Name)</label>
                      <input type="text" disabled={!isEditing} value={formData.intern_name} onChange={(e) => handleInputChange('intern_name', e.target.value)} style={{ width: '100%', padding: '0.5rem', fontSize: '0.85rem', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box', backgroundColor: isEditing ? '#ffffff' : '#f1f5f9' }} />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#475569', textTransform: 'uppercase', marginBottom: '0.4rem' }}>Reviewed By Authority</label>
                      <input type="text" disabled={!isEditing} value={formData.review_by} onChange={(e) => handleInputChange('review_by', e.target.value)} style={{ width: '100%', padding: '0.5rem', fontSize: '0.85rem', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box', backgroundColor: isEditing ? '#ffffff' : '#f1f5f9' }} />
                    </div>
                  </div>
                )}

              </div>

              {/* Modal Control Footer (DYNAMIC BASED ON STATE LOGIC) */}
              <div style={{ padding: '1rem 1.5rem', borderTop: '1px solid #f1f5f9', backgroundColor: '#f8fafc', display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button type="button" onClick={() => setIsModalOpen(false)} style={{ border: '1px solid #cbd5e1', backgroundColor: '#ffffff', color: '#334155', padding: '0.55rem 1.25rem', borderRadius: '6px', fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer' }}>
                  Close Window
                </button>
                
                {!isEditing ? (
                  <button 
                    type="button" 
                    onClick={(e) => {
                      e.preventDefault(); // Extra safety lock to kill any hidden form submits
                      setIsEditing(true);
                    }}
                    style={{ border: 'none', backgroundColor: '#475569', color: '#ffffff', padding: '0.55rem 1.5rem', borderRadius: '6px', fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem' }}
                  >
                    <Edit2 size={14} />
                    <span>Unlock & Edit Profile</span>
                  </button>
                ) : (
                  <button 
                    type="submit" 
                    style={{ border: 'none', backgroundColor: '#112a5c', color: '#ffffff', padding: '0.55rem 1.5rem', borderRadius: '6px', fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem' }}
                  >
                    <CheckCircle size={14} />
                    <span>Save Changes</span>
                  </button>
                )}
              </div>
            </form>

          </div>
        </div>
      )}

    </div>
  );
}