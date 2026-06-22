import { useState, useEffect } from 'react';
import { CheckCircle, XCircle, ChevronDown, ChevronUp, Clock } from 'lucide-react';

const API = 'http://localhost:5001/api';

function getAuthHeaders() {
  const token = localStorage.getItem('iated_token');
  return token ? { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' };
}

const FIELD_LABELS = {
  date: 'Date', dayweek: 'Day of Week', country: 'Country', region: 'Region',
  provstate: 'Province/State', city: 'City', summary: 'Summary', motive: 'Motive',
  attacktype1: 'Attack Type 1', attacktype2: 'Attack Type 2',
  targtype1: 'Target Type 1', targtype2: 'Target Type 2',
  weaptype1: 'Weapon Type 1', weaptype2: 'Weapon Type 2',
  nkill: 'Kills', nwound: 'Wounded', intern_name: 'Intern Name', review_by: 'Review By'
};

const SUMMARY_FIELDS = ['date', 'country', 'city', 'attacktype1', 'targtype1', 'nkill', 'intern_name'];

export default function AdminReview() {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState(null);
  const [denyModal, setDenyModal] = useState(null); // { id }
  const [denyReason, setDenyReason] = useState('');
  const [processing, setProcessing] = useState(null);
  const [filter, setFilter] = useState('pending'); // 'pending' | 'all'

  const fetchEntries = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/admin/pending`, { headers: getAuthHeaders() });
      const data = await res.json();
      setEntries(data);
    } catch (err) {
      console.error('Failed to fetch pending entries:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchEntries(); }, []);

  const approve = async (id) => {
    setProcessing(id);
    try {
      const res = await fetch(`${API}/admin/pending/${id}/approve`, {
        method: 'POST',
        headers: getAuthHeaders()
      });
      if (res.ok) fetchEntries();
      else { const err = await res.json(); alert('Approve failed: ' + err.error); }
    } catch (err) {
      alert('Network error');
    } finally {
      setProcessing(null);
    }
  };

  const deny = async (id) => {
    setProcessing(id);
    try {
      const res = await fetch(`${API}/admin/pending/${id}/deny`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ reason: denyReason })
      });
      if (res.ok) { setDenyModal(null); setDenyReason(''); fetchEntries(); }
      else { const err = await res.json(); alert('Deny failed: ' + err.error); }
    } catch (err) {
      alert('Network error');
    } finally {
      setProcessing(null);
    }
  };

  const statusBadge = (status) => {
    const styles = {
      pending: { bg: '#fef3c7', color: '#92400e', border: '#fde68a' },
      approved: { bg: '#d1fae5', color: '#065f46', border: '#6ee7b7' },
      denied: { bg: '#fee2e2', color: '#991b1b', border: '#fca5a5' }
    };
    const s = styles[status] || styles.pending;
    return (
      <span style={{
        fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px',
        padding: '0.2rem 0.6rem', borderRadius: '20px',
        backgroundColor: s.bg, color: s.color, border: `1px solid ${s.border}`
      }}>
        {status}
      </span>
    );
  };

  const displayed = filter === 'pending' ? entries.filter(e => e.status === 'pending') : entries;

  return (
    <div style={{ fontFamily: '"Inter", -apple-system, sans-serif', color: '#0f172a', height: '100%', padding: '24px 24px 48px 24px', boxSizing: 'border-box', overflowY: 'auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', marginTop: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 700, margin: 0, color: '#0f172a' }}>
            Review Data Submissions
          </h1>
          <p style={{ margin: '0.25rem 0 0 0', color: '#64748b', fontSize: '0.9rem' }}>
            Approve or deny entries submitted by research interns
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          {['pending', 'all'].map(f => (
            <button key={f} onClick={() => setFilter(f)} style={{
              padding: '0.5rem 1rem', borderRadius: '6px', fontSize: '0.85rem', fontWeight: 600,
              cursor: 'pointer', border: '1px solid #e2e8f0',
              backgroundColor: filter === f ? '#112a5c' : '#ffffff',
              color: filter === f ? '#ffffff' : '#334155'
            }}>
              {f === 'pending' ? 'Pending' : 'All Submissions'}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', color: '#64748b', padding: '3rem' }}>Loading submissions...</div>
      ) : displayed.length === 0 ? (
        <div style={{
          backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px',
          padding: '3rem', textAlign: 'center', color: '#64748b'
        }}>
          <Clock size={40} style={{ margin: '0 auto 1rem auto', display: 'block', color: '#94a3b8' }} />
          <p style={{ fontWeight: 600, fontSize: '1rem', margin: '0 0 0.25rem 0' }}>No pending submissions</p>
          <p style={{ fontSize: '0.85rem', margin: 0 }}>New entries submitted by interns will appear here for review.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {displayed.map(entry => {
            const d = entry.incident_data || {};
            const isExpanded = expandedId === entry.id;
            const isPending = entry.status === 'pending';

            return (
              <div key={entry.id} style={{
                backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px',
                overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
              }}>
                {/* Summary row */}
                <div style={{
                  padding: '1rem 1.25rem',
                  display: 'flex', alignItems: 'center', gap: '1rem',
                  backgroundColor: isExpanded ? '#f8fafc' : '#ffffff'
                }}>
                  <div style={{ flex: 1, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: '0.5rem 1rem' }}>
                    <div>
                      <div style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 600, textTransform: 'uppercase' }}>Submitted by</div>
                      <div style={{ fontSize: '0.85rem', fontWeight: 600, color: '#0f172a' }}>{entry.submitter_name}</div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{new Date(entry.submitted_at).toLocaleDateString()}</div>
                    </div>
                    {SUMMARY_FIELDS.map(field => d[field] ? (
                      <div key={field}>
                        <div style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 600, textTransform: 'uppercase' }}>{FIELD_LABELS[field] || field}</div>
                        <div style={{ fontSize: '0.85rem', color: '#334155' }}>{String(d[field]).substring(0, 40)}</div>
                      </div>
                    ) : null)}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexShrink: 0 }}>
                    {statusBadge(entry.status)}
                    {isPending && (
                      <>
                        <button
                          onClick={() => approve(entry.id)}
                          disabled={processing === entry.id}
                          style={{
                            display: 'flex', alignItems: 'center', gap: '0.35rem',
                            padding: '0.45rem 1rem', borderRadius: '6px', border: 'none',
                            backgroundColor: '#166534', color: '#ffffff', fontSize: '0.8rem',
                            fontWeight: 600, cursor: 'pointer'
                          }}
                        >
                          <CheckCircle size={14} />
                          Approve
                        </button>
                        <button
                          onClick={() => { setDenyModal({ id: entry.id }); setDenyReason(''); }}
                          disabled={processing === entry.id}
                          style={{
                            display: 'flex', alignItems: 'center', gap: '0.35rem',
                            padding: '0.45rem 1rem', borderRadius: '6px',
                            border: '1px solid #fca5a5', backgroundColor: '#fef2f2',
                            color: '#dc2626', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer'
                          }}
                        >
                          <XCircle size={14} />
                          Deny
                        </button>
                      </>
                    )}
                    {entry.status === 'denied' && entry.denial_reason && (
                      <span style={{ fontSize: '0.78rem', color: '#dc2626', maxWidth: '180px' }}>
                        Reason: {entry.denial_reason}
                      </span>
                    )}
                    <button
                      onClick={() => setExpandedId(isExpanded ? null : entry.id)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', padding: '0.25rem' }}
                    >
                      {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                    </button>
                  </div>
                </div>

                {/* Expanded detail */}
                {isExpanded && (
                  <div style={{ padding: '1.25rem', borderTop: '1px solid #f1f5f9', backgroundColor: '#fafafa' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '1rem' }}>
                      {Object.entries(d).map(([key, val]) => {
                        if (!val && val !== 0) return null;
                        return (
                          <div key={key}>
                            <div style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 600, textTransform: 'uppercase', marginBottom: '0.2rem' }}>
                              {FIELD_LABELS[key] || key}
                            </div>
                            <div style={{ fontSize: '0.85rem', color: '#334155', wordBreak: 'break-word' }}>
                              {String(val)}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Deny modal */}
      {denyModal && (
        <div style={{
          position: 'fixed', inset: 0, backgroundColor: 'rgba(15,23,42,0.5)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 3000
        }}>
          <div style={{
            backgroundColor: '#ffffff', borderRadius: '12px', padding: '1.75rem',
            width: '420px', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.3)'
          }}>
            <h3 style={{ margin: '0 0 0.5rem 0', color: '#0f172a' }}>Deny Submission</h3>
            <p style={{ margin: '0 0 1.25rem 0', color: '#64748b', fontSize: '0.875rem' }}>
              Optionally provide a reason for the intern.
            </p>
            <textarea
              value={denyReason}
              onChange={e => setDenyReason(e.target.value)}
              placeholder="Reason for denial (optional)"
              rows={3}
              style={{
                width: '100%', padding: '0.6rem', borderRadius: '6px',
                border: '1px solid #cbd5e1', fontFamily: 'inherit',
                fontSize: '0.875rem', resize: 'none', boxSizing: 'border-box', outline: 'none'
              }}
            />
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '1.25rem' }}>
              <button
                onClick={() => setDenyModal(null)}
                style={{ padding: '0.55rem 1.25rem', borderRadius: '6px', border: '1px solid #e2e8f0', backgroundColor: '#ffffff', cursor: 'pointer', fontSize: '0.875rem' }}
              >
                Cancel
              </button>
              <button
                onClick={() => deny(denyModal.id)}
                disabled={processing === denyModal.id}
                style={{ padding: '0.55rem 1.25rem', borderRadius: '6px', border: 'none', backgroundColor: '#dc2626', color: '#ffffff', fontWeight: 700, cursor: 'pointer', fontSize: '0.875rem' }}
              >
                {processing === denyModal.id ? 'Denying...' : 'Confirm Deny'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
