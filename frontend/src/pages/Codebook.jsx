import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Lock } from 'lucide-react';

const CODEBOOKS = [
  { name: 'Attack Type', id: 'attacktype1' },
  { name: 'Country', id: 'country' },
  { name: 'Region', id: 'region' },
  { name: 'Immigration Status', id: 'imstat' },
  { name: 'Marital Status', id: 'marstat' },
  { name: 'Target Type', id: 'targtype1' },
  { name: 'Target Subtype', id: 'targsubtype1' },
  { name: 'Terrorist Sex', id: 'tersex' },
  { name: 'Weapon Type', id: 'weaptype1' },
  { name: 'Weapon Subtype', id: 'weapsubtype1' }
];

const Codebook = () => {
  const [viewMode, setViewMode] = useState('grid');
  const navigate = useNavigate();
  const { user } = useAuth();

  if (user?.role !== 'admin') {
    return (
      <div style={{ fontFamily: '"Inter", -apple-system, sans-serif', padding: '3rem 2rem', textAlign: 'center', color: '#64748b' }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1rem' }}>
          <div style={{ width: '56px', height: '56px', borderRadius: '50%', backgroundColor: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Lock size={24} color="#64748b" />
          </div>
        </div>
        <h2 style={{ color: '#0f172a', marginBottom: '0.5rem' }}>Admin Access Required</h2>
        <p>The Codebook Registry is only accessible to administrators.</p>
      </div>
    );
  }

  return (
    // Reusing the same wrapper div style from DataEntry.jsx
    <div style={{ fontFamily: '"Inter", -apple-system, sans-serif', color: '#0f172a', height: '100%', padding: '24px 24px 48px 24px', boxSizing: 'border-box', paddingBottom: '100px', overflowY: 'auto'}}>
      
      {/* HEADER: Matching the Incident Intake Title and Toolbar area */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', marginBottom: '1.5rem', marginTop: '1rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 700, margin: 0, color: '#0f172a'}}>Codebook Registry</h1>
          <button 
            onClick={() => setViewMode(viewMode === 'grid' ? 'table' : 'grid')}
            style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', padding: '0.6rem 1.25rem', borderRadius: '8px', cursor: 'pointer', fontWeight: 600, color: '#0f172a' }}
          >
            Switch to {viewMode === 'grid' ? 'Table' : 'Grid'} View
          </button>
        </div>
      </div>

      {/* RENDER LOGIC */}
      {viewMode === 'grid' ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1.5rem' }}>
          {CODEBOOKS.map((book) => (
            <div key={book.id} style={{ padding: '24px', border: '1px solid #e2e8f0', borderRadius: '12px', backgroundColor: '#ffffff' }}>
              <h2 style={{ fontSize: '1.1rem', marginBottom: '1.5rem', color: '#0f172a'}}>{book.name}</h2>
              <button 
                onClick={() => navigate(`/codebook/${book.id}?name=${encodeURIComponent(book.name)}`)}
                style={{ backgroundColor: '#112a5c', color: '#ffffff', width: '100%', padding: '0.75rem', borderRadius: '8px', border: 'none', cursor: 'pointer', fontWeight: 600 }}
              >
                Manage Entries
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                <th style={{ padding: '1rem' }}>Codebook Name</th>
                <th style={{ padding: '1rem', textAlign: 'right' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {CODEBOOKS.map((book) => (
                <tr key={book.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '1rem', fontWeight: 600 }}>{book.name}</td>
                  <td style={{ padding: '1rem', textAlign: 'right' }}>
                    <button onClick={() => navigate(`/codebook/${book.id}?name=${encodeURIComponent(book.name)}`)} style={{ padding: '0.5rem 1rem', borderRadius: '6px', border: 'none', backgroundColor: '#112a5c', cursor: 'pointer' }}>Manage</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div style={{ height: '50px' }}></div>
    </div>
  );
};

export default Codebook;