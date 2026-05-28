import { useState } from 'react';
import { X, Globe, Shield, Users, Target, FileText, CheckCircle, Edit2, Lock } from 'lucide-react';

export default function IncidentModal({
  isOpen,
  onClose,
  currentRecordId,
  formData,
  setFormData,
  isEditing,
  setIsEditing
}) {
  // Local state to manage active inner tabs inside the popup
  const [activeTab, setActiveTab] = useState('context');

  const [suggestions, setSuggestions] = useState([]);
  const [activeDropdownField, setActiveDropdownField] = useState(null);
  const [allOptionsCache, setAllOptionsCache] = useState({});

  const handleFieldFocus = async (fieldId) => {
    // Only fetch for specific codebook lookup types
    const lookups = ['country', 'region', 'attacktype1', 'targtype1', 'weaptype1'];
    if (!lookups.includes(fieldId)) return;

    setActiveDropdownField(fieldId);

    // If we already downloaded this list earlier, use the cache to avoid network lag
    if (allOptionsCache[fieldId]) {
      setSuggestions(allOptionsCache[fieldId]);
      return;
    }

    try {
      const response = await fetch(`http://localhost:5001/api/options/${fieldId}`);
      if (response.ok) {
        const list = await response.json(); // Array of strings from your DB
        setAllOptionsCache(prev => ({ ...prev, [fieldId]: list }));
        setSuggestions(list);
      }
    } catch (err) {
      console.error("Failed fetching live autocomplete specs:", err);
    }
  };
  // If modal toggle is closed, don't mount or render anything to the screen
  if (!isOpen) return null;

  // 🗺️ DYNAMIC FIELD GRID ARCHITECTURE SCHEMAS
  const contextFields = [
    { id: 'date', label: 'Incident Date', type: 'text' },
    { id: 'dayweek', label: 'Day of the week', type: 'text' },
    { id: 'country', label: 'Country', type: 'text' },
    { id: 'region', label: 'Region', type: 'text' },
    { id: 'provstate', label: 'Province / State', type: 'text' },
    { id: 'city', label: 'City', type: 'text' }
  ];

  const terroristFields = [
    { id: 'terage', label: 'Terrorist Age', type: 'text' },
    { id: 'tersex', label: 'Terrorist Sex', type: 'text' },
    { id: 'ternat', label: 'Terrorist Nationality 1', type: 'text' },
    { id: 'ternat2', label: 'Terrorist Nationality 2', type: 'text' }
  ];

  const targetFields = [
    { id: 'targtype1', label: 'Primary Attack Target', type: 'text' },
    { id: 'targsubtype1', label: 'Target Subtype', type: 'text' },
    { id: 'weaptype1', label: 'Weapon Type', type: 'text' },
    { id: 'weapsubtype1', label: 'Weapon Subtype', type: 'text' }
  ];

  // 🛠️ UNIVERSAL INPUT CHANGE HANDLER
  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  // 🎛️ AUTOMATED FIELD ELEMENT GENERATOR
  const renderDynamicGridFields = (fieldSchema) => {
    return fieldSchema.map((field) => {
      // Filter list down live based on what the user has typed so far
      const currentInputValue = formData[field.id] || '';
      const filteredMatches = suggestions.filter(option => 
        String(option).toLowerCase().includes(String(currentInputValue).toLowerCase())
      );

      return (
        <div key={field.id} style={{ position: 'relative' }}>
          <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#475569', marginBottom: '0.4rem' }}>
            {field.label}
          </label>
          <input 
            type={field.type} 
            value={currentInputValue} 
            disabled={!isEditing}
            onFocus={() => handleFieldFocus(field.id)}
            onBlur={() => setTimeout(() => setActiveDropdownField(null), 200)} // Minor delay to allow click registration
            onChange={(e) => {
              handleInputChange(field.id, e.target.value);
              setActiveDropdownField(field.id);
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

          {/* 🥞 POPUP DROPDOWN MENU PANEL */}
          {isEditing && activeDropdownField === field.id && filteredMatches.length > 0 && (
            <div style={{ 
              position: 'absolute', top: '100%', left: 0, width: '100%', 
              backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '6px', 
              boxShadow: '0 4px 12px rgba(15,23,42,0.08)', maxHeight: '160px', 
              overflowY: 'auto', zIndex: 5000, marginTop: '2px', boxSizing: 'border-box' 
            }}>
              {filteredMatches.map((option) => (
                <div 
                  key={option} 
                  onMouseDown={() => {
                    handleInputChange(field.id, String(option));
                    setActiveDropdownField(null);
                  }}
                  style={{ padding: '0.5rem 0.75rem', fontSize: '0.8rem', color: '#334155', cursor: 'pointer', borderBottom: '1px solid #f1f5f9' }}
                  onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f1f5f9'}
                  onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                >
                  {option}
                </div>
              ))}
            </div>
          )}
        </div>
      );
    });
  };

  return (
    <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', backgroundColor: 'rgba(15,23,42,0.4)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000 }}>
      <style>{`
        input, textarea, select {
          color: #0f172a !important;
          -webkit-text-fill-color: #0f172a !important; /* Fix for Chrome/Safari */
          opacity: 1 !important; /* Fix for iOS/Firefox wash-out */
        }
      `}</style>
      <div style={{ backgroundColor: '#ffffff', width: '850px', maxWidth: '95%', height: '80vh', borderRadius: '16px', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        
        {/* MODAL HEADER */}
        <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #f1f5f9', backgroundColor: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#112a5c', margin: 0 }}>
                {currentRecordId ? `Incident Review Profile — #${currentRecordId}` : 'New Incident Intake Entry Specification'}              </h2>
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
            
            {/* TAB 1: GEOGRAPHY & CORE */}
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

            {/* TAB 2: METRICS & CRITERIA */}
            {activeTab === 'metrics' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
                <div><label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#475569', marginBottom: '0.4rem' }}>Criterion 1 </label><input type="text" value={formData.crit1 === 1 ? 'Yes' : 'No'} disabled={!isEditing} onChange={(e) => handleInputChange('crit1', e.target.value === 'Yes' ? 1 : 0)} style={{ width: '100%', padding: '0.5rem', border: '1px solid #cbd5e1', borderRadius: '6px', backgroundColor: !isEditing ? '#f8fafc' : '#ffffff' }} /></div>
                <div><label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#475569', marginBottom: '0.4rem' }}>Criterion 2 </label><input type="text" value={formData.crit2 === 1 ? 'Yes' : 'No'} disabled={!isEditing} onChange={(e) => handleInputChange('crit2', e.target.value === 'Yes' ? 1 : 0)} style={{ width: '100%', padding: '0.5rem', border: '1px solid #cbd5e1', borderRadius: '6px', backgroundColor: !isEditing ? '#f8fafc' : '#ffffff' }} /></div>
                <div><label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#475569', marginBottom: '0.4rem' }}>Criterion 3 </label><input type="text" value={formData.crit3 === 1 ? 'Yes' : 'No'} disabled={!isEditing} onChange={(e) => handleInputChange('crit3', e.target.value === 'Yes' ? 1 : 0)} style={{ width: '100%', padding: '0.5rem', border: '1px solid #cbd5e1', borderRadius: '6px', backgroundColor: !isEditing ? '#f8fafc' : '#ffffff' }} /></div>
                <div><label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#475569', marginBottom: '0.4rem' }}>Success Status</label><input type="text" value={formData.success === 1 ? 'Success' : 'Failed'} disabled={!isEditing} onChange={(e) => handleInputChange('success', e.target.value === 'Success' ? 1 : 0)} style={{ width: '100%', padding: '0.5rem', border: '1px solid #cbd5e1', borderRadius: '6px', backgroundColor: !isEditing ? '#f8fafc' : '#ffffff' }} /></div>
                <div><label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#475569', marginBottom: '0.4rem' }}>Doubter Status</label><input type="text" value={formData.doubter || ''} disabled={!isEditing} onChange={(e) => handleInputChange('doubter', e.target.value)} style={{ width: '100%', padding: '0.5rem', border: '1px solid #cbd5e1', borderRadius: '6px', backgroundColor: !isEditing ? '#f8fafc' : '#ffffff' }} /></div>
                <div style={{ gridColumn: 'span 2' }}><label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#475569', marginBottom: '0.4rem' }}>Motive Narrative</label><textarea value={formData.motive || ''} disabled={!isEditing} onChange={(e) => handleInputChange('motive', e.target.value)} style={{ width: '100%', padding: '0.5rem', border: '1px solid #cbd5e1', borderRadius: '6px', minHeight: '60px', fontFamily: 'inherit', resize: 'none', backgroundColor: !isEditing ? '#f8fafc' : '#ffffff' }} /></div>
              </div>
            )}

            {/* TAB 3: TERRORIST PROFILE */}
            {activeTab === 'terrorist' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
                {renderDynamicGridFields(terroristFields)}
                
                <div style={{ gridColumn: 'span 2' }}>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#475569', marginBottom: '0.4rem' }}>Terrorist Immigration Status</label>
                  <input type="text" value={formData.imstat || ''} disabled={!isEditing} onChange={(e) => handleInputChange('imstat', e.target.value)} style={{ width: '100%', padding: '0.5rem', border: '1px solid #cbd5e1', borderRadius: '6px', backgroundColor: !isEditing ? '#f8fafc' : '#ffffff', color: '#0f172a' }} />
                </div>
              </div>
            )}

            {/* TAB 4: TARGET & WEAPONRY */}
            {activeTab === 'target' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
                {renderDynamicGridFields(targetFields)}
              </div>
            )}

            {/* TAB 5: SOURCES & REVIEW */}
            {activeTab === 'citations' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                <div><label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#475569', marginBottom: '0.4rem' }}>Primary Citation Source</label><input type="text" value={formData.cite1 || ''} disabled={!isEditing} onChange={(e) => handleInputChange('cite1', e.target.value)} style={{ width: '100%', padding: '0.5rem', border: '1px solid #cbd5e1', borderRadius: '6px', backgroundColor: !isEditing ? '#f8fafc' : '#ffffff' }} /></div>
                <div><label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#475569', marginBottom: '0.4rem' }}>Secondary Citation Source</label><input type="text" value={formData.cite2 || ''} disabled={!isEditing} onChange={(e) => handleInputChange('cite2', e.target.value)} style={{ width: '100%', padding: '0.5rem', border: '1px solid #cbd5e1', borderRadius: '6px', backgroundColor: !isEditing ? '#f8fafc' : '#ffffff' }} /></div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
                  <div><label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#475569', marginBottom: '0.4rem' }}>Processing Intern Name</label><input type="text" value={formData.intern_name || ''} disabled={!isEditing} onChange={(e) => handleInputChange('intern_name', e.target.value)} style={{ width: '100%', padding: '0.5rem', border: '1px solid #cbd5e1', borderRadius: '6px', backgroundColor: !isEditing ? '#f8fafc' : '#ffffff' }} /></div>
                  <div><label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#475569', marginBottom: '0.4rem' }}>Reviewer Auditor Identity</label><input type="text" value={formData.review_by || ''} disabled={!isEditing} onChange={(e) => handleInputChange('review_by', e.target.value)} style={{ width: '100%', padding: '0.5rem', border: '1px solid #cbd5e1', borderRadius: '6px', backgroundColor: !isEditing ? '#f8fafc' : '#ffffff' }} /></div>
                </div>
              </div>
            )}

          </div>

          {/* DOCK ACTION CONTROL CONTROLS FOOTER */}
          <div style={{ padding: '1rem 1.5rem', borderTop: '1px solid #f1f5f9', backgroundColor: '#f8fafc', display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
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
                  onClick={() => setIsEditing(false)} 
                  style={{ border: '1px solid #cbd5e1', backgroundColor: '#cbd5e1', color: '#334155', padding: '0.55rem 1.25rem', borderRadius: '6px', fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer' }}
                >
                  Cancel
                </button>
                <button 
                  type="button" 
                  onClick={async () => {
                    try {
                      const response = await fetch('http://localhost:5001/api/incidents', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(formData)
                      });

                      if (response.ok) {
                        const newRecord = await response.json();
                        console.log("Successfully saved new entry:", newRecord);
                        setIsEditing(false);
                        onClose(); // Close modal on success
                        window.location.reload(); // Force grid refresh to show new row
                      } else {
                        console.error("Server validation failed handling intake mapping.");
                      }
                    } catch (err) {
                      console.error("Network fault dispatching record payload:", err);
                    }
                  }} 
                  style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', border: 'none', backgroundColor: '#166534', color: '#ffffff', padding: '0.55rem 1.25rem', borderRadius: '6px', fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer', boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}
                >
                  <CheckCircle size={14} />
                  <span>Save Changes</span>
                </button>
              </>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}