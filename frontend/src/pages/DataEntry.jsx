import { fetchFilteredGridData, fetchUserPending } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useState, useMemo, useRef, useEffect } from 'react';
import { Search, Plus, X, SlidersHorizontal, Check, Download, FileSpreadsheet, Copy, ChevronDown } from 'lucide-react';
// 👇 Link up your brand new modal component
import IncidentModal from './IncidentModal';

export default function DataEntry() {
  // Modal Popup Toggle & Internal Navigation States
  const [isModalOpen, setIsModalOpen] = useState(false);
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

  // Export dropdown
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [copyConfirmed, setCopyConfirmed] = useState(false);
  const exportRef = useRef(null);

  // Pending submissions (for authenticated users)
  const { user } = useAuth();
  const [pendingRecords, setPendingRecords] = useState([]);

  useEffect(() => {
    if (user) {
      fetchUserPending().then(setPendingRecords);
    }
  }, [user]);

  // Comprehensive Form State mapped to your exact SQL CREATE TABLE schema fields
  const [formData, setFormData] = useState({
      date: '', dayweek: '', country: '', region: '', provstate: '', city: '', summary: '',
      crit1: '', crit2: '', crit3: '', success: '', doubter: '', polmov: '', motive: '',
      attacktype1: '', attacktype2: '', targtype1: '', targsubtype1: '', targtype2: '', targsubtype2: '',
      weaptype1: '', weapsubtype1: '', weaptype2: '', weapsubtype2: '',
      nkill: 0, nkillter: '', nwound: '', nwoundter: '',
      terage: '', tersex: '', countryres: '', ternat: '', ternat2: '', marstat: '', imstat: '',
      crim: '', socmed: '', announce: '', socmed_link: '',
      cite1: '', cite2: '', cite3: '', helper: '', query: '',
      intern_name: '', review_by: '', soctype1: '', soctype2: '', soctype3: ''
  });

  // 🗺️ TRANSLATION MATRIX: Maps raw database query keys to your exact specified labels
  const columnDisplayNames = useMemo(() => ({
    id: "ID", date: "Date", dayweek: "Day of the week", country: "Country", region: "Region",
    provstate: "Province/State", city: "City", crit1: "Criterion 1", crit2: "Criterion 2",
    crit3: "Criterion 3", success: "Succes", doubter: "Doubter", polmov: "Political Motive",
    motive: "Motive", attacktype1: "Attack Type 1", attacktype2: "Attack Type 2",
    targtype1: "Target Type 1", targsubtype1: "Target Subtype 1", targtype2: "Target Type 2",
    targsubtype2: "Target Subtype 2", weaptype1: "Weapon Type 1", weapsubtype1: "Weapon Subtype 1",
    weaptype2: "Weapon Type 2", weapsubtype2: "Weapon Subtype 2", nkill: "Numer of kills",
    nkillter: "Numer of killers", nwound: "Number of wounded", nwoundter: "Number of wounded terrorists",
    terage: "Terrorist age", tersex: "Terrorist sex", countryres: "Terrorist country of residence",
    ternat: "Terrorist nationality 1", ternat2: "Terrorist nationality 2", marstat: "Terrorist marital status",
    imstat: "Terrorist immigration status", crim: "Terrorist criminal record", socmed: "Terrorist social media",
    announce: "Announce", helper: "Helper", query: "Query", intern_name: "Intern Name", review_by: "Review by",
    soctype1: "Social Media type 1", soctype2: "Social Media type 2", soctype3: "Social Media type 3"
  }), []);

  // 🗂️ INPUT RENDERING BEHAVIOR MAP
  const columnTypes = useMemo(() => ({
    date: "date",
    success: "binary", crit1: "binary", crit2: "binary", crit3: "binary", 
    crim: "binary", socmed: "binary", announce: "binary", doubter: "binary",
    // All codebook-backed fields get searchable dropdown
    country: "suggest", region: "suggest",
    attacktype1: "suggest", attacktype2: "suggest",
    targtype1: "suggest", targtype2: "suggest",
    targsubtype1: "suggest", targsubtype2: "suggest",
    weaptype1: "suggest", weaptype2: "suggest",
    weapsubtype1: "suggest", weapsubtype2: "suggest",
    ternat: "suggest", ternat2: "suggest",
    countryres: "suggest", tersex: "suggest",
    marstat: "suggest", imstat: "suggest",
    dayweek: "suggest",
  }), []);

  // 🔄 EXCLUSION ENGINE
  const filterableColumns = useMemo(() => {
    const forbiddenColumns = ['summary', 'cite1', 'cite2', 'cite3', 'socmed_link', 'id', 'query'];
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

  // 🔗 Maps frontend state properties to match your backend textFilters array names perfectly
  const mappedFiltersForBackend = useMemo(() => {
    const mapped = {};
    Object.keys(selectedColumnFilters).forEach(key => {
      let backendKey = key;
      if (key === 'intern_name') backendKey = 'internName';
      if (key === 'review_by') backendKey = 'reviewBy';
      mapped[backendKey] = selectedColumnFilters[key];
    });
    return mapped;
  }, [selectedColumnFilters]);

  // 🔄 LIVE BACKEND SYNCHRONIZATION HOOK
  useMemo(() => {
    const loadLiveDatabaseRows = async () => {
      setLoading(true);
      const serverData = await fetchFilteredGridData(searchTerm, mappedFiltersForBackend);
      setRecords(serverData);
      setLoading(false);
    };

    const handler = setTimeout(() => {
      loadLiveDatabaseRows();
    }, 300);

    return () => clearTimeout(handler);
  }, [searchTerm, mappedFiltersForBackend]);

  const handleRowClick = (row) => {
    const weekdayMap = {
      "1": "Monday",
      "2": "Tuesday",
      "3": "Wednesday",
      "4": "Thursday",
      "5": "Friday",
      "6": "Saturday",
      "7": "Sunday",
      "0": "Unknown / Missing"
    };
    const displayDay = row.dayweek != null ? (weekdayMap[String(row.dayweek)] || '') : '';

    setCurrentRecordId(row.incident_id);
     setFormData({
      date: row.incident_date ? row.incident_date.split('T')[0] : '', dayweek: displayDay || '', country: row.country_name || '',
      region: row.region_name || '', provstate: row.provstate || '', city: row.city || '', 
      summary: row.summary || '', crit1: row.crit1 || '', crit2: row.crit2 || '',
      crit3: row.crit3 || '', success: row.success || '', doubter: row.doubter || '',
      polmov: row.polmov || '', motive: row.motive || '', attacktype1: row.attack_type || '',
      attacktype2: row.attacktype2 || '', targtype1: row.target_type || '', targsubtype1: row.target_subtype || '',
      targtype2: row.targtype2 || '', targsubtype2: row.targsubtype2 || '', weaptype1: row.weapon_type || '',
      weapsubtype1: row.weapon_subtype || '', weaptype2: row.weaptype2 || '', weapsubtype2: row.weapsubtype2 || '',
      nkill: row.nkill || 0, nkillter: row.nkillter ?? '', nwound: row.nwound || '', nwoundter: row.nwoundter ?? '',
      terage: row.terage || '', tersex: row.terrorist_sex || '', countryres: row.countryres_name || '',
      ternat: row.nationality_name || '', ternat2: row.nationality_name2 || '', marstat: row.marital_status || '',
      imstat: row.immigration_status || '', crim: row.crim || '', socmed: row.socmed || '',
      announce: row.announce || '', socmed_link: row.socmed_link || '',
      cite1: row.cite1 || '', cite2: row.cite2 || '', cite3: row.cite3 || '', helper: row.helper || '',
      query: row.query || '', intern_name: row.intern_name || '', review_by: row.reviewer_name || '',
      soctype1: row.soctype1 || '', soctype2: row.soctype2 || '', soctype3: row.soctype3 || ''
    });
    setIsEditing(false); 
    setIsModalOpen(true);
  };

  const handleAddRecordClick = () => {
    // 1. Wipe out any text residues to initialize a clean slate
  setFormData({
      date: '', dayweek: '', country: '', region: '', provstate: '', city: '', summary: '',
      crit1: '', crit2: '', crit3: '', success: '', doubter: '', polmov: '', motive: '',
      attacktype1: '', attacktype2: '', targtype1: '', targsubtype1: '', targtype2: '', targsubtype2: '',
      weaptype1: '', weapsubtype1: '', weaptype2: '', weapsubtype2: '',
      nkill: 0, nkillter: '', nwound: '', nwoundter: '',
      terage: '', tersex: '', countryres: '', ternat: '', ternat2: '', marstat: '', imstat: '',
      crim: '', socmed: '', announce: '', socmed_link: '',
      cite1: '', cite2: '', cite3: '', helper: '', query: '',
      intern_name: '', review_by: '', soctype1: '', soctype2: '', soctype3: ''
  });

    // 2. Set record to null so the application knows this is an INSERT
    setCurrentRecordId(null);
    
    // 3. Launch straight into active unlocked typing states
    setIsEditing(true); 
    setIsModalOpen(true);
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
      try {
        // Some fields share a codebook endpoint with another field
        const endpointAlias = {
          ternat: 'country', ternat2: 'country', countryres: 'country',
          attacktype2: 'attacktype1', targtype2: 'targtype1',
          weaptype2: 'weaptype1', targsubtype2: 'targsubtype1', weapsubtype2: 'weapsubtype1',
        };
        if (columnName === 'dayweek') {
          setDynamicSuggestions(prev => ({ ...prev, dayweek: ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday','Unknown'] }));
        } else {
          const endpoint = endpointAlias[columnName] || columnName;
          const response = await fetch(`http://localhost:5001/api/options/${endpoint}`);
          if (response.ok) {
            const list = await response.json();
            // Extract .value strings — API returns [{code, value}, ...]
            const values = list.map(item => (typeof item === 'object' && item.value !== undefined) ? item.value : String(item));
            setDynamicSuggestions(prev => ({ ...prev, [columnName]: values }));
          }
        }
      } catch (err) {
        console.error("Failed loading options lists:", err);
      }
    }
  };

  const handleSubOptionValueChange = (columnName, value) => {
    setSelectedColumnFilters(prev => ({ ...prev, [columnName]: value }));
  };

  const handleClearAllFilters = () => {
    setSelectedColumnFilters({});
    setFilterOptionSearch('');
  };

  // ── EXPORT HELPERS ──────────────────────────────────────────
  const exportHeaders = [
    'ID','Date','Country','Region','Province/State','City','Summary',
    'Criterion 1','Criterion 2','Criterion 3','Success','Doubter',
    'Political Motive','Motive','Attack Type 1','Attack Type 2',
    'Target Type 1','Target Subtype 1','Target Type 2','Target Subtype 2',
    'Weapon Type 1','Weapon Subtype 1','Weapon Type 2','Weapon Subtype 2',
    'Kills','Killer Count','Wounded','Wounded Terrorists',
    'Terrorist Age','Terrorist Sex','Country of Residence',
    'Nationality 1','Nationality 2','Marital Status','Immigration Status',
    'Criminal Record','Social Media','Announced','Social Media Link',
    'Citation 1','Citation 2','Citation 3','Helper','Query',
    'Intern Name','Reviewed By','Social Type 1','Social Type 2','Social Type 3',
  ];

  const buildExportRows = () =>
    records.map(r => [
      r.incident_id, r.incident_date?.split('T')[0],
      r.country_name, r.region_name, r.provstate, r.city, r.summary,
      r.crit1, r.crit2, r.crit3, r.success, r.doubter,
      r.polmov, r.motive, r.attack_type, r.attacktype2,
      r.target_type, r.target_subtype, r.targtype2, r.targsubtype2,
      r.weapon_type, r.weapon_subtype, r.weaptype2, r.weapsubtype2,
      r.nkill, r.nkillter, r.nwound, r.nwoundter,
      r.terage, r.terrorist_sex, r.countryres_name,
      r.nationality_name, r.nationality_name2, r.marital_status, r.immigration_status,
      r.crim, r.socmed, r.announce, r.socmed_link,
      r.cite1, r.cite2, r.cite3, r.helper, r.query,
      r.intern_name, r.reviewer_name, r.soctype1, r.soctype2, r.soctype3,
    ]);

  const filename = () => `IATED_incidents_${new Date().toISOString().split('T')[0]}`;

  const triggerDownload = (blob, name) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name; a.click();
    URL.revokeObjectURL(url);
  };

  const downloadCSV = () => {
    const esc = v => { const s = v == null ? '' : String(v); return /[,"\n]/.test(s) ? `"${s.replace(/"/g,'""')}"` : s; };
    const csv = [exportHeaders, ...buildExportRows()].map(r => r.map(esc).join(',')).join('\n');
    triggerDownload(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' }), filename() + '.csv');
    setIsExportOpen(false);
  };

  const downloadExcel = () => {
    const esc = v => String(v ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
    const xmlRows = [exportHeaders, ...buildExportRows()]
      .map(row => `<Row>${row.map(v => `<Cell><Data ss:Type="String">${esc(v)}</Data></Cell>`).join('')}</Row>`)
      .join('');
    const xml = `<?xml version="1.0"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Incidents"><Table>${xmlRows}</Table></Worksheet></Workbook>`;
    triggerDownload(new Blob([xml], { type: 'application/vnd.ms-excel' }), filename() + '.xls');
    setIsExportOpen(false);
  };

  const copyForSheets = () => {
    const tsv = [exportHeaders, ...buildExportRows()].map(r => r.map(v => v ?? '').join('\t')).join('\n');
    navigator.clipboard.writeText(tsv).then(() => {
      setCopyConfirmed(true);
      setTimeout(() => setCopyConfirmed(false), 2200);
    });
    setIsExportOpen(false);
  };

  return (
    <div style={{ fontFamily: '"Inter", -apple-system, sans-serif', color: '#0f172a', height: '100%', width: '100%', boxSizing: 'border-box', position: 'relative', paddingBottom: 'var(--footer-spacer)',
      overflowY: 'auto' }}>
      
      {/* HEADER SECTION */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', marginBottom: '1.5rem', marginTop: '1rem' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 700, color: '#0f172a', margin: 0, letterSpacing: '-0.5px' }}>
          Incident Intake
        </h1>

        {/* TOOLBAR CONTROLS ROW */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', position: 'relative' }}>
          <button 
            type="button"
            onClick={handleAddRecordClick}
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

          {/* ── EXPORT DROPDOWN ── */}
          <div style={{ position: 'relative' }} ref={exportRef}>
            <button
              type="button"
              onClick={() => setIsExportOpen(o => !o)}
              style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', backgroundColor: '#ffffff', color: '#334155', border: '1px solid #e2e8f0', padding: '0.6rem 1.15rem', borderRadius: '8px', fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }}
            >
              <Download size={14} style={{ color: '#64748b' }} />
              <span>Export</span>
              <ChevronDown size={13} style={{ color: '#94a3b8', marginLeft: '2px' }} />
            </button>

            {isExportOpen && (
              <>
                <div onClick={() => setIsExportOpen(false)} style={{ position: 'fixed', inset: 0, zIndex: 2999 }} />
                <div style={{ position: 'absolute', top: 'calc(100% + 6px)', left: 0, backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '10px', boxShadow: '0 8px 24px rgba(15,23,42,0.12)', zIndex: 3000, minWidth: '210px', overflow: 'hidden' }}>
                  <div style={{ padding: '0.4rem 0.5rem' }}>
                    <button type="button" onClick={downloadCSV} style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', width: '100%', padding: '0.6rem 0.75rem', background: 'none', border: 'none', borderRadius: '6px', fontSize: '0.83rem', fontWeight: 500, color: '#334155', cursor: 'pointer', textAlign: 'left' }}
                      onMouseEnter={e => e.currentTarget.style.backgroundColor = '#f8fafc'}
                      onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}>
                      <Download size={15} style={{ color: '#64748b', flexShrink: 0 }} />
                      <div>
                        <div style={{ fontWeight: 600 }}>Download CSV</div>
                        <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Opens in any spreadsheet app</div>
                      </div>
                    </button>

                    <button type="button" onClick={downloadExcel} style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', width: '100%', padding: '0.6rem 0.75rem', background: 'none', border: 'none', borderRadius: '6px', fontSize: '0.83rem', fontWeight: 500, color: '#334155', cursor: 'pointer', textAlign: 'left' }}
                      onMouseEnter={e => e.currentTarget.style.backgroundColor = '#f8fafc'}
                      onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}>
                      <FileSpreadsheet size={15} style={{ color: '#166534', flexShrink: 0 }} />
                      <div>
                        <div style={{ fontWeight: 600 }}>Download Excel</div>
                        <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Opens directly in Excel</div>
                      </div>
                    </button>

                    <div style={{ margin: '0.25rem 0.5rem', borderTop: '1px solid #f1f5f9' }} />

                    <button type="button" onClick={copyForSheets} style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', width: '100%', padding: '0.6rem 0.75rem', background: 'none', border: 'none', borderRadius: '6px', fontSize: '0.83rem', fontWeight: 500, color: '#334155', cursor: 'pointer', textAlign: 'left' }}
                      onMouseEnter={e => e.currentTarget.style.backgroundColor = '#f8fafc'}
                      onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}>
                      <Copy size={15} style={{ color: '#1d4ed8', flexShrink: 0 }} />
                      <div>
                        <div style={{ fontWeight: 600 }}>Copy for Google Sheets</div>
                        <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Paste into an open Sheet</div>
                      </div>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Copied confirmation toast */}
          {copyConfirmed && (
            <div style={{ position: 'fixed', bottom: '1.5rem', right: '1.5rem', backgroundColor: '#112a5c', color: '#ffffff', padding: '0.6rem 1.1rem', borderRadius: '8px', fontSize: '0.83rem', fontWeight: 600, zIndex: 9999, boxShadow: '0 4px 12px rgba(0,0,0,0.15)' }}>
              ✓ Copied — paste into Google Sheets
            </div>
          )}

          <div style={{ position: 'relative', flexShrink: 0 }}>
            <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', pointerEvents: 'none' }} />
            <input
              type="text"
              placeholder="Search records..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{ width: '260px', padding: '0.55rem 0.75rem 0.55rem 2.25rem', fontSize: '0.85rem', border: '1px solid #e2e8f0', borderRadius: '8px', outline: 'none', fontFamily: '"Inter", sans-serif', backgroundColor: '#ffffff', boxSizing: 'border-box', color: '#0f172a' }}
            />
          </div>

          {/* ================= 🎛️ MASTER DROPDOWN INTERFACE ================= */}
          {isFilterPanelOpen && (
            <>
              <div onClick={() => { setIsFilterPanelOpen(false); setActiveSuggestionField(null); }} style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', zIndex: 2999, backgroundColor: 'transparent' }} />

              <div style={{ 
                position: 'absolute', top: '2.75rem', left: '128px', backgroundColor: '#ffffff', 
                width: '360px', boxShadow: '0 10px 25px -5px rgba(15,23,42,0.15), 0 0 1px rgba(0,0,0,0.1)', 
                borderRadius: '12px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', overflow: 'hidden', zIndex: 3000 
              }}>
                
                <div style={{ padding: '0.75rem 1rem', backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0', flexShrink: 0 }}>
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

                <div style={{ flex: '1 1 auto', maxHeight: '320px', overflowY: 'auto', backgroundColor: '#ffffff', padding: '0.5rem 0.75rem' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {filteredOptionList.map(column => {
                      const isChecked = selectedColumnFilters[column] !== undefined;
                      const inputType = columnTypes[column] || "text";
                      const currentValue = selectedColumnFilters[column] || '';

                      const matchOptions = (dynamicSuggestions[column] || [])
                        .filter(val => String(val).toLowerCase().includes(String(currentValue).toLowerCase()));

                      return (
                        <div key={column} style={{ display: 'flex', flexDirection: 'column', padding: '0.6rem', borderRadius: '8px', backgroundColor: isChecked ? '#f8fafc' : 'transparent', border: isChecked ? '1px solid #e2e8f0' : '1px solid transparent', boxSizing: 'border-box', width: '100%' }}>
                          
                          <div onClick={() => handleColumnFilterToggle(column)} style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer', userSelect: 'none', width: '100%' }}>
                            <div style={{ width: '15px', height: '15px', border: isChecked ? '1px solid #112a5c' : '1px solid #cbd5e1', borderRadius: '4px', backgroundColor: isChecked ? '#112a5c' : '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                              {isChecked && <Check size={11} color="#ffffff" strokeWidth={3} />}
                            </div>
                            <span style={{ fontSize: '0.8rem', fontWeight: isChecked ? 600 : 500, color: isChecked ? '#112a5c' : '#334155' }}>
                              {columnDisplayNames[column] || column}
                            </span>
                          </div>

                          {/* SUB-OPTION INPUT BARS */}
                          {isChecked && (
                            <div style={{ marginTop: '0.5rem', paddingLeft: '1.6rem', width: '100%', boxSizing: 'border-box', position: 'relative' }}>
                              {inputType === 'binary' && (
                                <div style={{ display: 'flex', gap: '0.4rem' }}>
                                  <button type="button" onClick={() => handleSubOptionValueChange(column, '1')} style={{ flex: 1, padding: '0.3rem', fontSize: '0.725rem', fontWeight: 600, border: '1px solid #cbd5e1', borderRadius: '4px', cursor: 'pointer', backgroundColor: currentValue === '1' ? '#047857' : '#ffffff', color: currentValue === '1' ? '#ffffff' : '#475569' }}>YES</button>
                                  <button type="button" onClick={() => handleSubOptionValueChange(column, '0')} style={{ flex: 1, padding: '0.3rem', fontSize: '0.725rem', fontWeight: 600, border: '1px solid #cbd5e1', borderRadius: '4px', cursor: 'pointer', backgroundColor: currentValue === '0' ? '#ef4444' : '#ffffff', color: currentValue === '0' ? '#ffffff' : '#475569' }}>NO</button>
                                </div>
                              )}

                              {inputType === 'date' && (
                                <input type="date" value={currentValue} onChange={(e) => handleSubOptionValueChange(column, e.target.value)} style={{ width: '100%', padding: '0.3rem 0.5rem', fontSize: '0.775rem', border: '1px solid #cbd5e1', borderRadius: '4px', boxSizing: 'border-box' }} />
                              )}

                              {inputType === 'suggest' && (
                                <div style={{ position: 'relative', width: '100%' }}>
                                  <input 
                                    type="text" 
                                    placeholder="Type value to view options..." 
                                    value={currentValue}
                                    onFocus={() => setActiveSuggestionField(column)}
                                    onChange={(e) => handleSubOptionValueChange(column, e.target.value)}
                                    style={{ width: '100%', padding: '0.3rem 0.5rem', fontSize: '0.775rem', border: '1px solid #cbd5e1', borderRadius: '4px', boxSizing: 'border-box', backgroundColor: '#ffffff', color: '#0f172a' }}
                                  />
                                  {activeSuggestionField === column && (
                                    <div style={{ position: 'absolute', top: '100%', left: 0, width: '100%', backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '4px', boxShadow: '0 4px 6px rgba(0,0,0,0.05)', maxHeight: '140px', overflowY: 'auto', zIndex: 4000, boxSizing: 'border-box' }}>
                                      {matchOptions.map(val => (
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
                                      {matchOptions.length === 0 && (
                                        <div style={{ padding: '0.5rem', fontSize: '0.7rem', color: '#94a3b8', textAlign: 'center' }}>No records present in DB</div>
                                      )}
                                    </div>
                                  )}
                                </div>
                              )}

                              {inputType === 'text' && (
                                <input type="text" placeholder="Search text match..." value={currentValue} onChange={(e) => handleSubOptionValueChange(column, e.target.value)} style={{ width: '100%', padding: '0.3rem 0.5rem', fontSize: '0.775rem', border: '1px solid #cbd5e1', borderRadius: '4px', boxSizing: 'border-box' }} />
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div style={{ padding: '0.65rem 1rem', borderTop: '1px solid #e2e8f0', backgroundColor: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
                  <button type="button" onClick={handleClearAllFilters} disabled={Object.keys(selectedColumnFilters).length === 0} style={{ background: 'none', border: 'none', color: '#ef4444', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer' }}>Reset</button>
                  <button type="button" onClick={() => { setIsFilterPanelOpen(false); setActiveSuggestionField(null); }} style={{ border: 'none', backgroundColor: '#112a5c', color: '#ffffff', padding: '0.4rem 0.85rem', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer' }}>Close</button>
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
              cleanValDisplay = rawVal === '1' ? 'YES' : 'NO';
            }
            return (
              <div key={activeKey} style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', backgroundColor: '#112a5c', color: '#ffffff', padding: '0.2rem 0.5rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 500 }}>
                <span>{columnDisplayNames[activeKey] || activeKey}: <strong>{cleanValDisplay || '...'}</strong></span>
                <X size={12} style={{ cursor: 'pointer' }} onClick={() => handleColumnFilterToggle(activeKey)} />
              </div>
            );
          })}
          <button type="button" onClick={handleClearAllFilters} style={{ background: 'none', border: 'none', color: '#ef4444', fontSize: '0.75rem', fontWeight: 600, padding: '0.2rem', cursor: 'pointer' }}>Clear All</button>
        </div>
      )}

      {/* PENDING SUBMISSIONS — visible to interns for their own submissions */}
      {user?.role === 'authenticated' && pendingRecords.length > 0 && (
        <div style={{ marginBottom: '1.5rem' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#92400e', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '0.5rem' }}>
            Your Pending Submissions
          </div>
          <div style={{ backgroundColor: '#ffffff', border: '1px solid #fde68a', borderRadius: '12px', overflow: 'hidden' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.825rem', tableLayout: 'fixed' }}>
              <thead>
                <tr style={{ backgroundColor: '#fffbeb', borderBottom: '1px solid #fde68a' }}>
                  <th style={{ padding: '0.6rem 0.75rem', fontWeight: 600, color: '#92400e', width: '120px' }}>Submitted</th>
                  <th style={{ padding: '0.6rem 0.75rem', fontWeight: 600, color: '#92400e', width: '110px' }}>Country</th>
                  <th style={{ padding: '0.6rem 0.75rem', fontWeight: 600, color: '#92400e', width: '95px' }}>Date</th>
                  <th style={{ padding: '0.6rem 0.75rem', fontWeight: 600, color: '#92400e' }}>Summary</th>
                  <th style={{ padding: '0.6rem 0.75rem', fontWeight: 600, color: '#92400e', width: '100px', textAlign: 'center' }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {pendingRecords.map(p => {
                  const d = p.incident_data || {};
                  const statusColors = {
                    pending: { bg: '#fef3c7', color: '#92400e', border: '#fde68a' },
                    approved: { bg: '#d1fae5', color: '#065f46', border: '#6ee7b7' },
                    denied: { bg: '#fee2e2', color: '#991b1b', border: '#fca5a5' }
                  };
                  const sc = statusColors[p.status] || statusColors.pending;
                  return (
                    <tr key={p.id} style={{ borderBottom: '1px solid #fef3c7' }}>
                      <td style={{ padding: '0.5rem 0.75rem', color: '#78350f' }}>
                        {new Date(p.submitted_at).toLocaleDateString()}
                      </td>
                      <td style={{ padding: '0.5rem 0.75rem', color: '#334155' }}>{d.country || '—'}</td>
                      <td style={{ padding: '0.5rem 0.75rem', color: '#334155' }}>{d.date || '—'}</td>
                      <td style={{ padding: '0.5rem 0.75rem', color: '#475569', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {d.summary || '—'}
                        {p.status === 'denied' && p.denial_reason && (
                          <span style={{ marginLeft: '0.5rem', fontSize: '0.72rem', color: '#dc2626' }}>
                            Reason: {p.denial_reason}
                          </span>
                        )}
                      </td>
                      <td style={{ padding: '0.5rem 0.75rem', textAlign: 'center' }}>
                        <span style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', padding: '0.2rem 0.6rem', borderRadius: '20px', backgroundColor: sc.bg, color: sc.color, border: `1px solid ${sc.border}` }}>
                          {p.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* COMPACT HIGH-DENSITY GRID TABLE */}
      <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.02)' }}>
        <div style={{ overflowX: 'auto', width: '100%' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.825rem', tableLayout: 'fixed' }}>
            <thead>
              <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                <th style={{ padding: '0.65rem 0.75rem', fontWeight: 600, color: '#475569', width: '85px' }}>System ID</th>
                <th style={{ padding: '0.65rem 0.75rem', fontWeight: 600, color: '#475569', width: '95px' }}>Incident Date</th>
                <th style={{ padding: '0.65rem 0.75rem', fontWeight: 600, color: '#475569', width: '110px' }}>Country</th>
                <th style={{ padding: '0.65rem 0.75rem', fontWeight: 600, color: '#475569', width: '110px' }}>Region</th>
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
                  <tr key={row.incident_id} onClick={() => handleRowClick(row)} style={{ borderBottom: '1px solid #f1f5f9', cursor: 'pointer', transition: 'background-color 0.1s' }}>
                    <td style={{ padding: '0.55rem 0.75rem', fontWeight: 700, color: '#112a5c' }}>{row.incident_id}</td>
                    <td style={{ padding: '0.55rem 0.75rem', color: '#334155' }}>{row.incident_date ? row.incident_date.split('T')[0] : "N/A"}</td>
                    <td style={{ padding: '0.55rem 0.75rem', color: '#475569' }}>
                      <span style={{ backgroundColor: '#e2e8f0', padding: '0.15rem 0.35rem', borderRadius: '4px', fontSize: '0.725rem', fontWeight: 600, color: '#0f172a' }}>{row.country_name || "N/A"}</span>
                    </td>
                    <td style={{ padding: '0.55rem 0.75rem', color: '#64748b', fontWeight: 500 }}>{row.region_name || "N/A"}</td>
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

      {/* Clean, single-line Modal Hookup down here 👇 */}
      <IncidentModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        currentRecordId={currentRecordId}
        formData={formData}
        setFormData={setFormData}
        isEditing={isEditing}
        setIsEditing={setIsEditing}
        userRole={user?.role}
        onPendingSubmitted={() => fetchUserPending().then(setPendingRecords)}
      />
    </div>
  );
}