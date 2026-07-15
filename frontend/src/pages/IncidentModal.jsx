import { useState } from 'react';
import { X, Globe, Shield, Users, Target, FileText, CheckCircle, Edit2, Lock, AlertTriangle, ClipboardCheck } from 'lucide-react';
import { API_BASE } from '../config';

export default function IncidentModal({
  isOpen,
  onClose,
  currentRecordId,
  formData,
  setFormData,
  isEditing,
  setIsEditing,
  userRole,
  onPendingSubmitted
}) {
  const [activeTab, setActiveTab] = useState('context');
  const [activeDropdownField, setActiveDropdownField] = useState(null);
  const [allOptionsCache, setAllOptionsCache] = useState({});
  const [isFetching, setIsFetching] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pendingSuccess, setPendingSuccess] = useState(false);
  const [codebookRequestField, setCodebookRequestField] = useState(null);

  const isAdmin = userRole === 'admin';
  const getAuthHeader = () => {
    const match = document.cookie.match(/(?:^|;\s*)iated_csrf=([^;]*)/);
    const csrf = match ? decodeURIComponent(match[1]) : '';
    return { 'X-CSRF-Token': csrf };
  };

  const handleFieldFocus = async (fieldId) => {
    // 🌍 THE MASTER UI WHITELIST: Every field here gets a dropdown menu!
    const lookups = [
      'country', 'region', 'provstate', 'city', 'countryres', 'ternat', 'ternat2', 'dayweek',
      'tersex', 'marstat', 'imstat',
      'attacktype1', 'attacktype2',
      'targtype1', 'targtype2', 'targsubtype1', 'targsubtype2',
      'weaptype1', 'weaptype2', 'weapsubtype1', 'weapsubtype2',
      'success', 'crit1', 'crit2', 'crit3', 'crim', 'socmed', 'announce', 'doubter',
      'polmov'
    ];

    if (!lookups.includes(fieldId)) return;

    setActiveDropdownField(fieldId);

    // If we already downloaded this list earlier, use the cache
    if (allOptionsCache[fieldId]) return;

    const binaryFields = ['success', 'crit1', 'crit2', 'crit3', 'crim', 'socmed', 'announce'];
    if (fieldId === 'dayweek') {
      setAllOptionsCache(prev => ({ ...prev, dayweek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday', 'Unknown'] }));
      return;
    }
    if (binaryFields.includes(fieldId)) {
      setAllOptionsCache(prev => ({ ...prev, [fieldId]: ['Yes', 'No'] }));
      return;
    }
    
    if (fieldId === 'doubter') {
      setAllOptionsCache(prev => ({ ...prev, [fieldId]: ['Doubt', 'Terrorism', 'Unknown'] }));
      return;
  }

    // Fields that share another field's codebook endpoint
    const endpointAlias = {
      'ternat': 'country', 'ternat2': 'country', 'countryres': 'country',
      'attacktype2': 'attacktype1', 'targtype2': 'targtype1',
      'weaptype2': 'weaptype1', 'targsubtype2': 'targsubtype1', 'weapsubtype2': 'weapsubtype1',
    };

    // Free-text fields: fetch distinct existing values from DB to help with consistency
    const freeTextFields = ['provstate', 'city', 'polmov'];

    setIsFetching(true);
    try {
      let values = [];
      if (freeTextFields.includes(fieldId)) {
        const response = await fetch(`${API_BASE}/api/distinct/${fieldId}`);
        if (response.ok) {
          const list = await response.json();
          values = list.map(item => String(item)).filter(Boolean);
        }
      } else {
        const endpoint = endpointAlias[fieldId] || fieldId;
        const response = await fetch(`${API_BASE}/api/options/${endpoint}`);
        if (response.ok) {
          const list = await response.json();
          values = list.map(item => (typeof item === 'object' && item.value !== undefined) ? item.value : String(item));
        } else {
          console.error(`Backend rejected lookup for: ${fieldId}`);
        }
      }
      setAllOptionsCache(prev => ({ ...prev, [fieldId]: values }));
    } catch (err) {
      console.error(`Failed fetching options for ${fieldId}:`, err);
    } finally {
      setIsFetching(false);
    }
  };

  if (!isOpen) return null;

  // 🗺️ DYNAMIC FIELD GRID ARCHITECTURE SCHEMAS
  const contextFields = [
    { id: 'date', label: 'Incident Date', type: 'date_input' },
    { id: 'dayweek', label: 'Day of the week', type: 'text' },
    { id: 'country', label: 'Country', type: 'text' },
    { id: 'region', label: 'Region', type: 'text' },
    { id: 'provstate', label: 'Province / State', type: 'text' },
    { id: 'city', label: 'City', type: 'text' }
  ];

  const metricFields = [
    { id: 'success', label: 'Success Status', type: 'text' },
    { id: 'crit1', label: 'Criterion 1', type: 'text' },
    { id: 'crit2', label: 'Criterion 2', type: 'text' },
    { id: 'crit3', label: 'Criterion 3', type: 'text' },
    { id: 'doubter', label: 'Doubter Status', type: 'text' },
    { id: 'polmov', label: 'Political Movement', type: 'text' },
    { id: 'crim', label: 'Criminal Motive Suspected?', type: 'text' },
    { id: 'socmed', label: 'Social Media Evidence?', type: 'text' },
    { id: 'soctype1', label: 'Social Media Type 1', type: 'text' },
    { id: 'soctype2', label: 'Social Media Type 2', type: 'text' },
    { id: 'soctype3', label: 'Social Media Type 3', type: 'text' },
    { id: 'announce', label: 'Responsibility Announced?', type: 'text' }
  ];

  const terroristFields = [
    { id: 'terage', label: 'Terrorist Age', type: 'text' },
    { id: 'tersex', label: 'Terrorist Sex', type: 'text' },
    { id: 'ternat', label: 'Terrorist Nationality 1', type: 'text' },
    { id: 'ternat2', label: 'Terrorist Nationality 2', type: 'text' },
    { id: 'imstat', label: 'Terrorist Immigration Status', type: 'text' },
    { id: 'marstat', label: 'Terrorist Marital Status', type: 'text' },
    { id: 'countryres', label: 'Terrorist Country of Residence', type: 'text' },
    { id: 'nkillter', label: 'Number of Terrorists', type: 'text' },
    { id: 'nwoundter', label: 'Number of Wounded Terrorists', type: 'text' }
  ];

  const targetFields = [
    { id: 'targtype1', label: 'Primary Attack Target', type: 'text' },
    { id: 'targtype2', label: 'Secondary Attack Target', type: 'text' },
    { id: 'targsubtype1', label: 'Target Subtype 1', type: 'text' },
    { id: 'targsubtype2', label: 'Target Subtype 2', type: 'text' },
    { id: 'weaptype1', label: 'Primary Weapon Type', type: 'text' },
    { id: 'weaptype2', label: 'Secondary Weapon Type', type: 'text' },
    { id: 'weapsubtype1', label: 'Weapon Subtype 1', type: 'text' },
    { id: 'weapsubtype2', label: 'Weapon Subtype 2', type: 'text' }
  ];

  const citationFields = [
    { id: 'cite1', label: 'Primary Citation', type: 'text' },
    { id: 'cite2', label: 'Secondary Citation', type: 'text' },
    { id: 'cite3', label: 'Tertiary Citation', type: 'text' },
    { id: 'socmed_link', label: 'Social Media Link', type: 'text' },
    { id: 'helper', label: 'Helper', type: 'text' },
    { id: 'query', label: 'Query', type: 'text' },
    { id: 'intern_name', label: 'Intern Name', type: 'text' },
    { id: 'review_by', label: 'Reviewer', type: 'text' }
  ];

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const renderDynamicGridFields = (fieldSchema) => {
    return fieldSchema.map((field) => {
      const fieldOptions = allOptionsCache[field.id] || [];
      const currentInputValue = formData[field.id] || '';
      const safeSearchStr = String(currentInputValue).toLowerCase();
      
      const filteredMatches = fieldOptions.filter(option => 
        String(option).toLowerCase().includes(safeSearchStr)
      );

      const isDropdownOpen = isEditing && activeDropdownField === field.id;

      // Define which fields are true codebook lookups (show admin warning when no match)
      const codebookFields = [
        'country', 'region', 'countryres', 'ternat', 'ternat2',
        'tersex', 'marstat', 'imstat',
        'attacktype1', 'attacktype2',
        'targtype1', 'targtype2', 'targsubtype1', 'targsubtype2',
        'weaptype1', 'weaptype2', 'weapsubtype1', 'weapsubtype2',
        'success', 'crit1', 'crit2', 'crit3', 'crim', 'socmed', 'announce', 'doubter', 'dayweek'
      ];
      const isCodebookField = codebookFields.includes(field.id);

      // Date validation helper
      const isValidDate = (str) => {
        if (!str || str.length < 8) return false;
        const parts = str.split('/');
        if (parts.length !== 3) return false;
        const [dd, mm, yyyy] = parts;
        if (!dd || !mm || !yyyy || yyyy.length !== 4) return false;
        const d = new Date(`${yyyy}-${mm}-${dd}`);
        return !isNaN(d.getTime());
      };

      if (field.type === 'date_input') {
        const dateError = isEditing && currentInputValue && !isValidDate(currentInputValue);
        return (
          <div key={field.id}>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#475569', marginBottom: '0.4rem' }}>
              {field.label}
            </label>
            <input
              type="text"
              value={currentInputValue}
              disabled={!isEditing}
              placeholder="DD/MM/YYYY"
              onChange={(e) => handleInputChange(field.id, e.target.value)}
              style={{
                width: '100%', padding: '0.5rem',
                border: `1px solid ${dateError ? '#ef4444' : '#cbd5e1'}`,
                borderRadius: '6px',
                backgroundColor: !isEditing ? '#f8fafc' : '#ffffff',
                outline: 'none', boxSizing: 'border-box',
                color: currentInputValue ? '#0f172a' : '#94a3b8'
              }}
            />
            {dateError && (
              <div style={{ fontSize: '0.72rem', color: '#ef4444', marginTop: '0.25rem' }}>
                Please use DD/MM/YYYY format (e.g. 03/10/2019)
              </div>
            )}
          </div>
        );
      }

      return (
        <div key={field.id} style={{ position: 'relative' }}>
          <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#475569', marginBottom: '0.4rem' }}>
            {field.label}
          </label>
          <input 
            type="text"
            value={currentInputValue} 
            disabled={!isEditing}
            onFocus={() => handleFieldFocus(field.id)}
            onClick={() => handleFieldFocus(field.id)}
            onBlur={() => setTimeout(() => setActiveDropdownField(null), 250)}
            onChange={(e) => {
              handleInputChange(field.id, e.target.value);
              if (isCodebookField || ['provstate','city','polmov'].includes(field.id)) {
                setActiveDropdownField(field.id);
              }
            }}
            style={{ 
              width: '100%', 
              padding: '0.5rem', 
              border: '1px solid #cbd5e1', 
              borderRadius: '6px', 
              backgroundColor: !isEditing ? '#f8fafc' : '#ffffff', 
              transition: 'background-color 0.15s ease',
              outline: 'none',
              boxSizing: 'border-box'
            }} 
          />

          {/* 🥞 BULLETPROOF POPUP DROPDOWN MENU */}
          {isDropdownOpen && (
            <div style={{ 
              position: 'absolute', top: '100%', left: 0, width: '100%', 
              backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '6px', 
              boxShadow: '0 10px 25px -5px rgba(15,23,42,0.2)', maxHeight: '200px', 
              overflowY: 'auto', zIndex: 99999, marginTop: '4px', boxSizing: 'border-box' 
            }}>
              {isFetching && !allOptionsCache[field.id] ? (
                <div style={{ padding: '0.75rem', fontSize: '0.8rem', color: '#64748b', fontStyle: 'italic', textAlign: 'center' }}>
                  Loading options...
                </div>
              ) : filteredMatches.length > 0 ? (
                filteredMatches.map((option, index) => (
                  <div 
                    key={`${option}-${index}`} 
                    onMouseDown={(e) => {
                      e.preventDefault(); 
                      // 🌟 Save the text directly to the form
                      handleInputChange(field.id, String(option));
                      setActiveDropdownField(null);
                    }}
                    style={{ padding: '0.5rem 0.75rem', fontSize: '0.8rem', color: '#334155', cursor: 'pointer', borderBottom: '1px solid #f1f5f9' }}
                    onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f1f5f9'}
                    onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                  >
                    {option}
                  </div>
                ))
              ) : currentInputValue.length === 0 ? null : (
                <div style={{ padding: '0.75rem', fontSize: '0.8rem', textAlign: 'center' }}>
                  {['provstate', 'city'].includes(field.id) ? (
                    <span style={{ color: '#64748b', fontStyle: 'italic' }}>No existing match — your entry will be saved as typed</span>
                  ) : isAdmin ? (
                    <div>
                      <div style={{ color: '#94a3b8', marginBottom: '0.4rem' }}>No matches in codebook.</div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#b45309', fontWeight: 600, fontSize: '0.75rem', backgroundColor: '#fef3c7', padding: '0.4rem 0.6rem', borderRadius: '4px', border: '1px solid #fde68a' }}>
                        <AlertTriangle size={12} /> Add this value in the Codebook Registry first.
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div style={{ color: '#94a3b8', marginBottom: '0.5rem' }}>No matches in codebook.</div>
                      <button
                        type="button"
                        onMouseDown={(e) => { e.preventDefault(); setCodebookRequestField(field.label || field.id); setActiveDropdownField(null); }}
                        style={{ fontSize: '0.75rem', fontWeight: 600, color: '#1d4ed8', backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '4px', padding: '0.35rem 0.65rem', cursor: 'pointer' }}
                      >
                        Request new code from admin
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      );
    });
  };

  if (pendingSuccess) {
    return (
      <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15,23,42,0.4)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000 }}>
        <div style={{ backgroundColor: '#ffffff', borderRadius: '16px', padding: '2.5rem', textAlign: 'center', maxWidth: '400px', width: '90%', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1rem' }}>
            <div style={{ width: '56px', height: '56px', borderRadius: '50%', backgroundColor: '#dcfce7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <ClipboardCheck size={28} color="#16a34a" />
            </div>
          </div>
          <h2 style={{ fontSize: '1.2rem', fontWeight: 700, color: '#0f172a', margin: '0 0 0.5rem 0' }}>Submitted for Review</h2>
          <p style={{ color: '#64748b', fontSize: '0.9rem', margin: '0 0 1.5rem 0' }}>
            Your entry has been submitted and is awaiting admin approval. You can track its status in the "Your Pending Submissions" section.
          </p>
          <button
            onClick={() => { setPendingSuccess(false); onClose(); }}
            style={{ padding: '0.65rem 1.5rem', borderRadius: '8px', border: 'none', backgroundColor: '#112a5c', color: '#ffffff', fontWeight: 700, cursor: 'pointer', fontSize: '0.9rem' }}
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
    <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', backgroundColor: 'rgba(15,23,42,0.4)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000 }}>
      <style>{`
        input, textarea, select {
          color: #0f172a !important;
          -webkit-text-fill-color: #0f172a !important; 
          opacity: 1 !important; 
        }
      `}</style>
      <div style={{ backgroundColor: '#ffffff', width: '850px', maxWidth: '95%', height: '80vh', borderRadius: '16px', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        
        {/* MODAL HEADER */}
        <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #f1f5f9', backgroundColor: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#112a5c', margin: 0 }}>
                {currentRecordId ? `Incident Review Profile — #${currentRecordId}` : 'New Incident Intake Form'}
              </h2>
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', padding: '0.15rem 0.4rem', borderRadius: '4px', backgroundColor: isEditing ? '#fef3c7' : '#e2e8f0', color: isEditing ? '#b45309' : '#475569' }}>
                {isEditing ? <Edit2 size={10} /> : <Lock size={10} />}
                <span>{isEditing ? 'Editing Mode' : 'Read-Only Mode'}</span>
              </span>
            </div>
          </div>
          <button type="button" onClick={onClose} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}><X size={20} /></button>
        </div>

        {/* MODAL NAVIGATION TABS BAR */}
        <div style={{ display: 'flex', backgroundColor: '#f1f5f9', borderBottom: '1px solid #e2e8f0', padding: '0.25rem 0.5rem 0 0.5rem' }}>
          {[
            { id: 'context', label: 'Geography & Core', icon: <Globe size={14} /> },
            { id: 'metrics', label: 'Metrics & Criteria', icon: <Shield size={14} /> },
            { id: 'terrorist', label: 'Terrorist Profile', icon: <Users size={14} /> },
            { id: 'target', label: 'Target & Weaponry', icon: <Target size={14} /> },
            { id: 'citations', label: 'Sources & Review', icon: <FileText size={14} /> }
          ].map(tab => (
            <button key={tab.id} type="button" onClick={() => setActiveTab(tab.id)} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.6rem 1rem', fontSize: '0.8rem', fontWeight: 600, border: 'none', background: 'none', borderBottom: activeTab === tab.id ? '2px solid #112a5c' : '2px solid transparent', color: activeTab === tab.id ? '#112a5c' : '#64748b', cursor: 'pointer' }}>
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* MODAL SHEET CONTENT PANELS FORM CONTAINER */}
        <form style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', color: '#0f172a' }}>
          <div style={{ flex: 1, padding: '1.5rem', overflowY: 'auto', backgroundColor: '#fcfdfe' }}>
            
            {activeTab === 'context' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
                  {renderDynamicGridFields(contextFields)}
                </div>

                <div style={{ marginTop: '0.5rem' }}>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#112a5c', marginBottom: '0.4rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    Incident Narrative Summary
                  </label>
                  <textarea 
                    value={formData.summary || ''} 
                    disabled={!isEditing}
                    onChange={(e) => handleInputChange('summary', e.target.value)}
                    style={{ 
                      width: '100%', 
                      height: '140px', 
                      padding: '0.75rem 1rem', 
                      border: '1px solid #cbd5e1', 
                      borderRadius: '8px', 
                      backgroundColor: !isEditing ? '#f8fafc' : '#ffffff', 
                      color: '#0f172a', 
                      fontSize: '0.85rem', 
                      lineHeight: '1.5',
                      resize: 'none',
                      fontFamily: 'inherit',
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
              </div>
            )}

            {activeTab === 'metrics' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
                {renderDynamicGridFields(metricFields)}
                <div style={{ gridColumn: 'span 2' }}>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#475569', marginBottom: '0.4rem' }}>Motive Narrative</label>
                  <textarea value={formData.motive || ''} disabled={!isEditing} onChange={(e) => handleInputChange('motive', e.target.value)} style={{ width: '100%', padding: '0.5rem', border: '1px solid #cbd5e1', borderRadius: '6px', minHeight: '60px', fontFamily: 'inherit', resize: 'none', backgroundColor: !isEditing ? '#f8fafc' : '#ffffff' }} />
                </div>
              </div>
            )}

            {activeTab === 'terrorist' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
                {renderDynamicGridFields(terroristFields)}
              </div>
            )}

            {activeTab === 'target' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
                {renderDynamicGridFields(targetFields)}
              </div>
            )}

            {activeTab === 'citations' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
                {renderDynamicGridFields(citationFields)}
              </div>
            )}

          </div>

          {/* DOCK ACTION CONTROL CONTROLS FOOTER */}
          <div style={{ padding: '1rem 1.5rem', borderTop: '1px solid #f1f5f9', backgroundColor: '#f8fafc', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
            {/* DELETE — admin only, existing records in read-only mode */}
            <div>
              {isAdmin && currentRecordId && !isEditing && (
                confirmDelete ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ fontSize: '0.8rem', color: '#991b1b', fontWeight: 600 }}>Delete this record?</span>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const res = await fetch(`http://localhost:5001/api/incidents/${currentRecordId}`, {
                            method: 'DELETE',
                            headers: getAuthHeader(),
                            credentials: 'include',
                          });
                          if (res.ok) { onClose(); window.location.reload(); }
                          else console.error("Delete failed");
                        } catch (err) { console.error("Delete error:", err); }
                      }}
                      style={{ border: 'none', backgroundColor: '#dc2626', color: '#fff', padding: '0.4rem 0.85rem', borderRadius: '6px', fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer' }}
                    >
                      Yes, Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      style={{ border: '1px solid #cbd5e1', backgroundColor: '#fff', color: '#334155', padding: '0.4rem 0.85rem', borderRadius: '6px', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer' }}
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    style={{ border: '1px solid #fecaca', backgroundColor: '#fef2f2', color: '#dc2626', padding: '0.5rem 1rem', borderRadius: '6px', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer' }}
                  >
                    🗑 Delete Record
                  </button>
                )
              )}
            </div>

            <div style={{ display: 'flex', gap: '0.75rem' }}>
              {!isEditing ? (
                <>
                  <button 
                    type="button" 
                    onClick={() => setIsEditing(true)} 
                    style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', border: '1px solid #cbd5e1', backgroundColor: '#ffffff', color: '#334155', padding: '0.55rem 1.25rem', borderRadius: '6px', fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer' }}
                  >
                    <Edit2 size={14} />
                    <span>Edit Entry</span>
                  </button>
                  <button 
                    type="button" 
                    onClick={onClose} 
                    style={{ border: '1px solid #cbd5e1', backgroundColor: '#94a3b8', color: '#ffffff', padding: '0.55rem 1.25rem', borderRadius: '6px', fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer' }}
                  >
                    Close Window
                  </button>
                </>
              ) : (
                <>
                  <button 
                    type="button" 
                    onClick={() => { setIsEditing(false); setConfirmDelete(false); }} 
                    style={{ border: '1px solid #cbd5e1', backgroundColor: '#cbd5e1', color: '#334155', padding: '0.55rem 1.25rem', borderRadius: '6px', fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer' }}
                  >
                    Cancel
                  </button>
                  <button 
                    type="button" 
                    onClick={async () => {
                      try {
                        // Use PUT for existing records, POST for new ones
                        const isNew = !currentRecordId;
                        const url = isNew
                          ? 'http://localhost:5001/api/incidents'
                          : `http://localhost:5001/api/incidents/${currentRecordId}`;
                        const method = isNew ? 'POST' : 'PUT';

                        // Convert DD/MM/YYYY → YYYY-MM-DD for backend
                        let submittable = { ...formData };
                        if (submittable.date && submittable.date.includes('/')) {
                          const parts = submittable.date.split('/');
                          if (parts.length === 3) {
                            submittable.date = `${parts[2]}-${parts[1]}-${parts[0]}`;
                          }
                        }
                        // Convert dayweek display name → number
                        const dayMap = { 'Monday': '1', 'Tuesday': '2', 'Wednesday': '3', 'Thursday': '4', 'Friday': '5', 'Saturday': '6', 'Sunday': '7', 'Unknown': '0' };
                        if (submittable.dayweek && dayMap[submittable.dayweek]) {
                          submittable.dayweek = dayMap[submittable.dayweek];
                        }
                        const response = await fetch(url, {
                          method,
                          headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
                          credentials: 'include',
                          body: JSON.stringify(submittable)
                        });

                        if (response.ok) {
                          const result = await response.json();
                          if (result.pending) {
                            // Authenticated user: entry queued for approval
                            setIsEditing(false);
                            setPendingSuccess(true);
                            if (onPendingSubmitted) onPendingSubmitted();
                          } else {
                            setIsEditing(false);
                            onClose();
                            window.location.reload();
                          }
                        } else {
                          const err = await response.json();
                          console.error("Save failed:", err);
                          alert(`Save failed: ${err.error || 'Unknown error'}`);
                        }
                      } catch (err) {
                        console.error("Network fault dispatching record payload:", err);
                      }
                    }} 
                    style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', border: 'none', backgroundColor: '#166534', color: '#ffffff', padding: '0.55rem 1.25rem', borderRadius: '6px', fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer', boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}
                  >
                    <CheckCircle size={14} />
                    <span>{currentRecordId ? 'Save Changes' : 'Create Record'}</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>

    {/* Codebook request popup for non-admin users */}
    {codebookRequestField && (
      <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15,23,42,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 3000 }}>
        <div style={{ backgroundColor: '#ffffff', borderRadius: '12px', padding: '1.75rem', maxWidth: '380px', width: '90%', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.3)' }}>
          <h3 style={{ margin: '0 0 0.75rem 0', color: '#0f172a', fontSize: '1rem', fontWeight: 700 }}>
            New Code Required
          </h3>
          <p style={{ margin: '0 0 1.25rem 0', color: '#64748b', fontSize: '0.875rem', lineHeight: 1.5 }}>
            The value you entered for <strong>{codebookRequestField}</strong> does not exist in the codebook.
            Please request from the admin a new code for this entry before submitting.
          </p>
          <button
            onClick={() => setCodebookRequestField(null)}
            style={{ width: '100%', padding: '0.65rem', borderRadius: '8px', border: 'none', backgroundColor: '#112a5c', color: '#ffffff', fontWeight: 700, cursor: 'pointer', fontSize: '0.875rem' }}
          >
            Understood
          </button>
        </div>
      </div>
    )}
    </>
  );
}