import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export default function CodebookDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  const formattedTitle = id.replace(/([A-Z]|\d+)/g, ' $1').trim().toUpperCase() + " CODEBOOK";

  useEffect(() => {
    const fetchCodebook = async () => {
      setLoading(true);
      try {
        const response = await fetch(`http://localhost:5001/api/options/${id}`);
        const result = await response.json();
        setData(result);
      } catch (err) {
        console.error("Failed to load codebook:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchCodebook();
  }, [id]);
    console.log("DEBUG: Data received from API:", data);
  return (
    <div style={{ padding: '24px', fontFamily: '"Inter", sans-serif' }}>
        <button 
        onClick={() => navigate('/codebook')}
        style={{ 
            display: 'flex', alignItems: 'center', gap: '8px',
            marginBottom: '16px', background: 'none', border: 'none', 
            color: '#64748b', cursor: 'pointer', fontSize: '0.85rem', fontWeight: 600 
        }}
      >
        <ArrowLeft size={16} /> Back to Registry
      </button>
      <h1 style={{ fontSize: '1.75rem', fontWeight: 700, color: '#0f172a' }}>{formattedTitle}</h1>
      
      {loading ? <p>Loading...</p> : (
        <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', marginTop: '20px', overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
            <thead>
              <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                {/* Get headers from the first object's keys ONLY */}
                {data.length > 0 && typeof data[0] === 'object' ? (
                  Object.keys(data[0]).map((key) => (
                    <th key={key} style={{ padding: '12px 16px', fontWeight: 600, textTransform: 'uppercase' }}>
                      {key.replace(/_/g, ' ')}
                    </th>
                  ))
                ) : (
                  <th style={{ padding: '12px 16px' }}>Data</th>
                )}
                <th style={{ padding: '12px 16px', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.map((row, rowIndex) => (
                <tr key={rowIndex} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  {/* Map through the specific columns defined by the object's keys */}
                  {typeof row === 'object' ? (
                    Object.keys(data[0]).map((key) => (
                      <td key={key} style={{ padding: '12px 16px', fontWeight: 500 }}>
                        {row[key] !== null ? row[key].toString() : 'NULL'}
                      </td>
                    ))
                  ) : (
                    <td colSpan="100%" style={{ padding: '12px 16px' }}>{row}</td>
                  )}
                  <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                    <button style={{ padding: '4px 12px', borderRadius: '4px', border: '1px solid #e2e8f0', cursor: 'pointer' }}>Edit</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      </div>
  );
}