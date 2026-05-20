import { fetchFilteredGridData, fetchColumnOptions } from '../utils/api';
import { useState, useMemo } from 'react';
import { Search, Plus, X, Globe, Calendar, Shield, Users, Target, FileText, CheckCircle, SlidersHorizontal, Edit2, Lock, Check } from 'lucide-react';

export default function DataEntry() {
  // Modal Popup Toggle & Internal Navigation States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('context');
  const [isEditing, setIsEditing] = useState(false); 
  const [currentRecordId, setCurrentRecordId] = useState(null); 

  // Search filter for main grid table
  const [searchTerm, setSearchTerm] = useState('');

  // 🎛️ FLOATING DROPDOWN CONTROL STACK
  const [isFilterPanelOpen, setIsFilterPanelOpen] = useState(false);
  const [filterOptionSearch, setFilterOptionSearch] = useState('');
  const [selectedColumnFilters, setSelectedColumnFilters] = useState({});
  const [dynamicSuggestions, setDynamicSuggestions] = useState({});

  // Focused sub-option tracking state to show suggestion menus
  const [activeSuggestionField, setActiveSuggestionField] = useState(null);

  // 📡 LIVE DATABASE RECORDS STORAGE MATRIX
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);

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

  // 🗺️ TRANSLATION MATRIX: Maps raw database keys to your exact specified labels
  const columnDisplayNames = useMemo(() => ({
    id: "ID", date: "Date", dayweek: "Day of the week", country: "Country", region: "Region",
    provstate: "Province/State", city: "City", crit1: "Criterion 1", crit2: "Criterion 2",
    crit3: "Criterion 3", success: "Succes", doubter: "Doubter", polmov: "Political Motive",
    motive: "Motive", attacktype1: "Attack Type 1", attacktype2: "Attack Type 2",
    targtype1: "Target Type 1", targsubtype1: "Target Subtype 1", targtype2: "Target Type 2",
    targsubtype2: "Target Subtype 2", weaptype1: "Weapon Type 1", weapsubtype1: "Weapon Subtype 1",
    weaptype2: "Weapon Type 2", weapsubtype2: "Weapon Subtype 2", nkill: "Numer of kills",
    nkillter: "Numer of killers", nwound: "Number of dounded", nwoundter: "Number of wounded terrorists",
    terage: "Terrorist age", tersex: "Terrorist sex", countryres: "Terrorist country of residence",
    ternat: "Terrorist nationality 1", ternat2: "Terrorist nationality 2", marstat: "Terrorist marital status",
    imstat: "Terrorist immigration status", crim: "Terrorist criminal record", socmed: "Terrorist social media",
    announce: "Announce", helper: "Helper", query: "Query", intern_name: "Intern Name", review_by: "Review by",
    soctype1: "Social Media type 1", soctype2: "Social Media type 2", soctype3: "Social Media type 3"
  }), []);

  // 🗂️ COMPLETELY EXPANDED INPUT RENDERING CATEGORIES LIST
  const columnTypes = useMemo(() => ({
    date: "date",
    crit1: "binary", crit2: "binary", crit3: "binary", success: "binary", 
    crim: "binary", socmed: "binary", announce: "binary",
    // All numeric lookup classification fields now use the live server "suggest" panel box:
    dayweek: "suggest", country: "suggest", region: "suggest",
    attacktype1: "suggest", attacktype2: "suggest", 
    targtype1: "suggest", targsubtype1: "suggest", 
    targtype2: "suggest", targsubtype2: "suggest",
    weaptype1: "suggest", weapsubtype1: "suggest", 
    weaptype2: "suggest", weapsubtype2: "suggest",
    nkill: "numeric", nkillter: "numeric", nwound: "numeric", nwoundter: "numeric",
    terage: "suggest", tersex: "suggest", countryres: "suggest",
    ternat: "suggest", ternat2: "suggest", marstat: "suggest", imstat: "suggest",
    soctype1: "suggest", soctype2: "suggest", soctype3: "suggest"
    // Everything else (provstate, city, motive, polmov, helper, query, etc.) defaults to free-form text search!
  }), []);

  // 🔄 EXCLUSION ENGINE
  const filterableColumns = useMemo(() => {
    const forbiddenColumns = ['summary', 'cite1', 'cite2', 'cite3', 'socmed_link', 'id'];
    return Object.keys(formData)
      .filter(key => !forbiddenColumns.includes(key))
      .sort();
  }, [formData]);

  // 🔍 DROPDOWN MAIN SEARCH ENGINE
  const filteredOptionList = useMemo(() => {
    return filterableColumns.filter(column => {
      const cleanName = columnDisplayNames[column] || column;
      return cleanName.toLowerCase().includes(filterOptionSearch.toLowerCase());
    });
  }, [filterableColumns, filterOptionSearch, columnDisplayNames]);

  // 🔄 LIVE BACKEND SYNCHRONIZATION HOOK
  useMemo(() => {
    const loadLiveDatabaseRows = async () => {
      setLoading(true);
      const serverData = await fetchFilteredGridData(searchTerm, selectedColumnFilters);
      setRecords(serverData);
      setLoading(false);
    };

    const handler = setTimeout(() => {
      loadLiveDatabaseRows();
    }, 300);

    return () => clearTimeout(handler);
  }, [searchTerm, selectedColumnFilters]);

  const handleRowClick = (row) => {
    setCurrentRecordId(row.id);
    setFormData(row); 
    setIsEditing(false); 
    setIsModalOpen(true);
  };

  const handleOpenNewEntry = () => {
    setCurrentRecordId(null);
    setIsEditing(true); 
    setIsModalOpen(true);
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

  const handleToggle = (field) => {
    if (!isEditing) return; 
    setFormData(prev => ({ ...prev, [field]: prev[field] === 1 ? 0 : 1 }));
  };

  const handleInputChange = (field, value) => {
    if (!isEditing) return;
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleColumnFilterToggle = async (columnName) => {
    setSelectedColumnFilters(prev => {
      const updated = { ...prev };
      if (updated[columnName] !== undefined) {
        delete updated[columnName]; 
      } else {
        updated[columnName] = '';
      }
      return updated;
    });

    if (columnTypes[columnName] === 'suggest' && !dynamicSuggestions[columnName]) {
      const fullList = await fetchColumnOptions(columnName);
      setDynamicSuggestions(prev => ({
        ...prev,
        [columnName]: fullList
      }));
    }
  };

  const handleSubOptionValueChange = (columnName, value) => {
    setSelectedColumnFilters(prev => ({ ...prev, [columnName]: value }));
  };

  const handleClearAllFilters = () => {
    setSelectedColumnFilters({});
    setFilterOptionSearch('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (currentRecordId) {
      setRecords(records.map(r => r.id === currentRecordId ? { ...formData } : r));
    } else {
      const generatedId = `2026-${String(records.length + 1).padStart(4, '0')}`;
      const newEntry = { id: generatedId, ...formData };
      setRecords([newEntry, ...records]);
    }
    setIsModalOpen(false);
    setIsEditing(false);
    setActiveTab('context');
  };

  return (
    <div style={{ fontFamily: '"Inter", -apple-system, sans-serif', color: '#0f172a', height: '100%', width: '100%', boxSizing: 'border-box', position: 'relative' }}>
      
      {/* HEADER SECTION */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', marginBottom: '1.5rem', marginTop: '1rem' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 700, color: '#0f172a', margin: 0, letterSpacing: '-0.5px' }}>
          Incident Intake
        </h1>

        {/* TOOLBAR CONTROLS ROW */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', position: 'relative' }}>
          <button 
            type="button"
            onClick={handleOpenNewEntry}
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', backgroundColor: '#112a5c', color: '#ffffff', border: 'none', padding: '0.6rem 1.25rem', borderRadius: '8px', fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer', boxShadow: '0 2px 4px rgba(17,42,92,0.15)', transition: 'background-color 0.1s', whiteSpace: 'nowrap' }}
          >
            <Plus size={16} strokeWidth={2.5} />
            <span>Add Record</span>
          </button>

          <button 
            type="button"
            onClick={() => setIsFilterPanelOpen(!isFilterPanelOpen)}
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', backgroundColor: Object.keys(selectedColumnFilters).length > 0 ? '#f0fdf4' : '#ffffff', color: Object.keys(selectedColumnFilters).length > 0 ? '#166534' : '#334155', border: Object.keys(selectedColumnFilters).length > 0 ? '1px solid #bbf7d0' : '1px solid #e2e8f0', padding: '0.6rem 1.15rem', borderRadius: '8px', fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }}
          >
            <SlidersHorizontal size={14} style={{ color: Object.keys(selectedColumnFilters).length > 0 ? '#166534' : '#64748b' }} />
            <span>Filter {Object.keys(selectedColumnFilters).length > 0 && `(${Object.keys(selectedColumnFilters).length})`}</span>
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

          {/* ================= 🎛️ MASTER DROPDOWN INTERFACE ================= */}
          {isFilterPanelOpen && (
            <>
              <div onClick={() => { setIsFilterPanelOpen(false); setActiveSuggestionField(null); }} style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', zIndex: 2999 }} />

              <div style={{ 
                position: 'absolute', top: '2.75rem', left: '128px', backgroundColor: '#ffffff', 
                width: '360px', maxHeight: '460px', boxShadow: '0 10px 25px -5px rgba(15,23,42,0.15), 0 0 1px rgba(0,0,0,0.1)', 
                borderRadius: '12px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', overflow: 'hidden', zIndex: 3000 
              }}>
                
                <div style={{ padding: '0.75rem 1rem', backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                  <div style={{ position: 'relative' }}>
                    <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                    <input 
                      type="text"
                      placeholder="Search classification fields..."
                      value={filterOptionSearch}
                      onChange={(e) => setFilterOptionSearch(e.target.value)}
                      style={{ width: '100%', padding: '0.45rem 0.5rem 0.45rem 2rem', fontSize: '0.8rem', border: '1px solid #cbd5e1', borderRadius: '6px', outline: 'none', boxSizing: 'border-box' }}
                    />
                  </div>
                </div>

                <div style={{ flex: 1, padding: '0.5rem', overflowY: 'auto', backgroundColor: '#ffffff' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                    {filteredOptionList.map(column => {
                      const isChecked = selectedColumnFilters[column] !== undefined;
                      const inputType = columnTypes[column] || "text";
                      const currentValue = selectedColumnFilters[column] || '';

                      return (
                        <div key={column} style={{ display: 'flex', flexDirection: 'column', padding: '0.5rem 0.6rem', borderRadius: '8px', backgroundColor: isChecked ? '#f8fafc' : 'transparent', border: isChecked ? '1px solid #e2e8f0' : '1px solid transparent' }}>
                          
                          <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer', width: '100%' }}>
                            <div style={{ width: '14px', height: '14px', border: isChecked ? '1px solid #112a5c' : '1px solid #cbd5e1', borderRadius: '4px', backgroundColor: isChecked ? '#112a5c' : '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                              <input type="checkbox" checked={isChecked} onChange={() => handleColumnFilterToggle(column)} style={{ position: 'absolute', opacity: 0, cursor: 'pointer', width: '100%', height: '100%', margin: 0 }} />
                              {isChecked && <Check size={10} color="#ffffff" strokeWidth={3} />}
                            </div>
                            <span style={{ fontSize: '0.8rem', fontWeight: isChecked ? 600 : 500, color: isChecked ? '#112a5c' : '#334155' }}>
                              {columnDisplayNames[column] || column}
                            </span>
                          </label>

                          {/* SUB-OPTION RENDERING SLOTS */}
                          {isChecked && (
                            <div style={{ marginTop: '0.4rem', paddingLeft: '1.5rem', width: '100%', boxSizing: 'border-box', position: 'relative' }}>
                              {inputType === 'binary' && (
                                <div style={{ display: 'flex', gap: '0.35rem' }}>
                                  <button type="button" onClick={() => handleSubOptionValueChange(column, '1')} style={{ flex: 1, padding: '0.25rem', fontSize: '0.725rem', fontWeight: 600, border: '1px solid #cbd5e1', borderRadius: '4px', cursor: 'pointer', backgroundColor: currentValue === '1' ? '#047857' : '#ffffff', color: currentValue === '1' ? '#ffffff' : '#475569' }}>YES (1)</button>
                                  <button type="button" onClick={() => handleSubOptionValueChange(column, '0')} style={{ flex: 1, padding: '0.25rem', fontSize: '0.725rem', fontWeight: 600, border: '1px solid #cbd5e1', borderRadius: '4px', cursor: 'pointer', backgroundColor: currentValue === '0' ? '#ef4444' : '#ffffff', color: currentValue === '0' ? '#ffffff' : '#475569' }}>NO (0)</button>
                                </div>
                              )}

                              {inputType === 'date' && (
                                <input type="date" value={currentValue} onChange={(e) => handleSubOptionValueChange(column, e.target.value)} style={{ width: '100%', padding: '0.25rem 0.4rem', fontSize: '0.75rem', border: '1px solid #cbd5e1', borderRadius: '4px', color: '#0f172a', boxSizing: 'border-box' }} />
                              )}

                              {/* TEXT SEARCH INPUT + FULL REPOSITORY DISTINCT SUGGESTIONS MAP */}
                              {inputType === 'suggest' && (
                                <div style={{ position: 'relative', width: '100%' }}>
                                  <input 
                                    type="text" 
                                    placeholder="Type characters to query list..." 
                                    value={currentValue}
                                    onFocus={() => setActiveSuggestionField(column)}
                                    onChange={(e) => handleSubOptionValueChange(column, e.target.value)}
                                    style={{ width: '100%', padding: '0.25rem 0.4rem', fontSize: '0.75rem', border: '1px solid #cbd5e1', borderRadius: '4px', boxSizing: 'border-box' }}
                                  />
                                  {activeSuggestionField === column && (
                                    <div style={{ position: 'absolute', top: '100%', left: 0, width: '100%', backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '4px', boxShadow: '0 4px 6px rgba(0,0,0,0.05)', maxHeight: '160px', overflowY: 'auto', zIndex: 4000, boxSizing: 'border-box' }}>
                                      {(dynamicSuggestions[column] || [])
                                        .filter(val => String(val).toLowerCase().includes(String(currentValue).toLowerCase()))
                                        .map(val => (
                                          <div 
                                            key={val} 
                                            onClick={() => {
                                              handleSubOptionValueChange(column, String(val));
                                              setActiveSuggestionField(null); 
                                            }}
                                            style={{ padding: '0.35rem 0.5rem', fontSize: '0.725rem', color: '#334155', cursor: 'pointer', borderBottom: '1px solid #f1f5f9' }}
                                            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f1f5f9'}
                                            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                                          >
                                            {val}
                                          </div>
                                        ))}
                                      {(dynamicSuggestions[column] || []).filter(val => String(val).toLowerCase().includes(String(currentValue).toLowerCase())).length === 0 && (
                                        <div style={{ padding: '0.5rem', fontSize: '0.7rem', color: '#94a3b8', textAlign: 'center' }}>No unique records found</div>
                                      )}
                                    </div>
                                  )}
                                </div>
                              )}

                              {/* NUMERIC COUNTS FIELDS */}
                              {inputType === 'numeric' && (
                                <input type="number" placeholder="Enter continuous quantity count..." value={currentValue} onChange={(e) => handleSubOptionValueChange(column, e.target.value)} style={{ width: '100%', padding: '0.25rem 0.4rem', fontSize: '0.75rem', border: '1px solid #cbd5e1', borderRadius: '4px', boxSizing: 'border-box' }} />
                              )}

                              {/* FREE FORM TEXT FIELDS */}
                              {inputType === 'text' && (
                                <input type="text" placeholder="Search text string match..." value={currentValue} onChange={(e) => handleSubOptionValueChange(column, e.target.value)} style={{ width: '100%', padding: '0.25rem 0.4rem', fontSize: '0.75rem', border: '1px solid #cbd5e1', borderRadius: '4px', boxSizing: 'border-box' }} />
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div style={{ padding: '0.65rem 1rem', borderTop: '1px solid #e2e8f0', backgroundColor: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <button onClick={handleClearAllFilters} disabled={Object.keys(selectedColumnFilters).length === 0} style={{ background: 'none', border: 'none', color: '#ef4444', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer' }}>Reset</button>
                  <button onClick={() => { setIsFilterPanelOpen(false); setActiveSuggestionField(null); }} style={{ border: 'none', backgroundColor: '#112a5c', color: '#ffffff', padding: '0.4rem 0.85rem', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 600 }}>Close</button>
                </div>

              </div>
            </>
          )}

        </div>
      </div>

      {/* ACTIVE SELECTED CHIPS VISUAL FEEDBACK PANEL */}
      {Object.keys(selectedColumnFilters).length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1rem', alignItems: 'center', backgroundColor: '#f8fafc', padding: '0.5rem 0.75rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
          <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Active Filters:</span>
          {Object.keys(selectedColumnFilters).map(activeKey => {
            const rawVal = selectedColumnFilters[activeKey];
            let cleanValDisplay = rawVal;
            if (columnTypes[activeKey] === 'binary') {
              cleanValDisplay = rawVal === '1' ? 'YES' : rawVal === '0' ? 'NO' : 'Not Set';
            }
            return (
              <div key={activeKey} style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', backgroundColor: '#112a5c', color: '#ffffff', padding: '0.2rem 0.5rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 500 }}>
                <span>{columnDisplayNames[activeKey] || activeKey}: <strong>{cleanValDisplay || '...'}</strong></span>
                <X size={12} style={{ cursor: 'pointer' }} onClick={() => handleColumnFilterToggle(activeKey)} />
              </div>
            );
          })}
          <button onClick={handleClearAllFilters} style={{ background: 'none', border: 'none', color: '#ef4444', fontSize: '0.75rem', fontWeight: 600, padding: '0.2rem' }}>Clear All</button>
        </div>
      )}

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
              {loading ? (
                <tr>
                  <td colSpan="7" style={{ padding: '2rem', textAlign: 'center', color: '#64748b', fontWeight: 500 }}>
                    Querying backend matrix...
                  </td>
                </tr>
              ) : records.length === 0 ? (
                <tr>
                  <td colSpan="7" style={{ padding: '2rem', textAlign: 'center', color: '#94a3b8' }}>
                    No rows found matching current search criteria
                  </td>
                </tr>
              ) : (
                records.map((row) => (
                  <tr key={row.id} onClick={() => handleRowClick(row)} style={{ borderBottom: '1px solid #f1f5f9', cursor: 'pointer', transition: 'background-color 0.1s' }}>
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
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* POPUP REVIEW FORM MODAL */}
      {isModalOpen && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', backgroundColor: 'rgba(15,23,42,0.4)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000 }}>
          <div style={{ backgroundColor: '#ffffff', width: '850px', maxWidth: '95%', height: '80vh', borderRadius: '16px', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #f1f5f9', backgroundColor: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#112a5c', margin: 0 }}>
                    {currentRecordId ? `Incident Review Profile — #${currentRecordId}` : 'Global Incident Specification Log'}
                  </h2>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', padding: '0.15rem 0.4rem', borderRadius: '4px', backgroundColor: isEditing ? '#fffeb3' : '#e2e8f0', color: isEditing ? '#b45309' : '#475569' }}>
                    <Lock size={10} />
                    <span>{isEditing ? "Editing Mode" : "Read-Only Mode"}</span>
                  </span>
                </div>
              </div>
              <button type="button" onClick={() => setIsModalOpen(false)} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}><X size={20} /></button>
            </div>

            <div style={{ display: 'flex', backgroundColor: '#f1f5f9', borderBottom: '1px solid #e2e8f0', padding: '0.25rem 0.5rem 0 0.5rem' }}>
              {[{ id: 'context', label: 'Geography & Core', icon: <Globe size={14} /> }, { id: 'metrics', label: 'Metrics & Criteria', icon: <Shield size={14} /> }, { id: 'perpetrator', label: 'Perpetrator Profile', icon: <Users size={14} /> }, { id: 'target', label: 'Target & Weaponry', icon: <Target size={14} /> }, { id: 'citations', label: 'Sources & Review', icon: <FileText size={14} /> }].map(tab => (
                <button key={tab.id} type="button" onClick={() => setActiveTab(tab.id)} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.6rem 1rem', fontSize: '0.8rem', fontWeight: 600, border: 'none', background: 'none', borderBottom: activeTab === tab.id ? '2px solid #112a5c' : '2px solid transparent', color: activeTab === tab.id ? '#112a5c' : '#64748b' }}>
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>

            <form onSubmit={handleSubmit} style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
              <div style={{ flex: 1, padding: '1.5rem', overflowY: 'auto', backgroundColor: isEditing ? '#ffffff' : '#fcfdfe' }}>
                {activeTab === 'context' && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
                    <div><label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#475569', marginBottom: '0.4rem' }}>Incident Logging Date</label><input type="date" value={formData.date} onChange={(e) => handleInputChange('date', e.target.value)} disabled={!isEditing} style={{ width: '100%', padding: '0.5rem', border: '1px solid #cbd5e1', borderRadius: '6px' }} /></div>
                    <div><label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#475569', marginBottom: '0.4rem' }}>Day of the week (1=Sun, 7=Sat)</label><input type="number" value={formData.dayweek} onChange={(e) => handleInputChange('dayweek', e.target.value)} disabled={!isEditing} style={{ width: '100%', padding: '0.5rem', border: '1px solid #cbd5e1', borderRadius: '6px' }} /></div>
                    <div><label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#475569', marginBottom: '0.4rem' }}>Country Attribute Code</label><input type="number" value={formData.country} onChange={(e) => handleInputChange('country', e.target.value)} disabled={!isEditing} style={{ width: '100%', padding: '0.5rem', border: '1px solid #cbd5e1', borderRadius: '6px' }} /></div>
                    <div><label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#475569', marginBottom: '0.4rem' }}>Region Code</label><input type="number" value={formData.region} onChange={(e) => handleInputChange('region', e.target.value)} disabled={!isEditing} style={{ width: '100%', padding: '0.5rem', border: '1px solid #cbd5e1', borderRadius: '6px' }} /></div>
                    <div><label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#475569', marginBottom: '0.4rem' }}>Province / State</label><input type="text" value={formData.provstate} onChange={(e) => handleInputChange('provstate', e.target.value)} disabled={!isEditing} style={{ width: '100%', padding: '0.5rem', border: '1px solid #cbd5e1', borderRadius: '6px' }} /></div>
                    <div><label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#475569', marginBottom: '0.4rem' }}>City</label><input type="text" value={formData.city} onChange={(e) => handleInputChange('city', e.target.value)} disabled={!isEditing} style={{ width: '100%', padding: '0.5rem', border: '1px solid #cbd5e1', borderRadius: '6px' }} /></div>
                  </div>
                )}
              </div>
              <div style={{ padding: '1rem 1.5rem', borderTop: '1px solid #f1f5f9', backgroundColor: '#f8fafc', display: 'flex', justifyContent: 'flex-end' }}>
                <button type="button" onClick={() => setIsModalOpen(false)} style={{ border: '1px solid #cbd5e1', backgroundColor: '#ffffff', padding: '0.55rem 1.25rem', borderRadius: '6px', fontSize: '0.85rem', fontWeight: 600 }}>Close Window</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}