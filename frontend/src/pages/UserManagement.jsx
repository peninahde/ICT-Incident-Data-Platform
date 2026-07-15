import { useState, useEffect } from 'react';
import { UserPlus, Trash2, ShieldCheck, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { csrfHeaders } from '../utils/api';
import { API_BASE } from '../config';

const BACKEND = API_BASE;

const ROLE_LABELS = {
  admin: 'Admin',
  authenticated: 'Researcher / Intern',
};

const ROLE_BADGE = {
  admin: { background: '#1e3a8a', color: '#bfdbfe' },
  authenticated: { background: '#374151', color: '#d1d5db' },
};

const card = {
  background: '#ffffff',
  borderRadius: '10px',
  border: '1px solid #e2e8f0',
  padding: '1.75rem',
  marginBottom: '1.5rem',
  boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
};

const label = {
  display: 'block',
  fontSize: '0.8rem',
  fontWeight: 600,
  color: '#475569',
  marginBottom: '0.4rem',
  textTransform: 'uppercase',
  letterSpacing: '0.4px',
};

const input = {
  width: '100%',
  padding: '0.55rem 0.75rem',
  border: '1px solid #cbd5e1',
  borderRadius: '6px',
  fontSize: '0.875rem',
  color: '#1e293b',
  background: '#f8fafc',
  boxSizing: 'border-box',
};

export default function UserManagement() {
  const { user: me } = useAuth();

  const [users, setUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(true);

  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'authenticated' });
  const [showPw, setShowPw] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');

  const [deleteConfirm, setDeleteConfirm] = useState(null); // id being confirmed

  async function loadUsers() {
    setLoadingUsers(true);
    try {
      const res = await fetch(`${BACKEND}/api/admin/users`, { credentials: 'include' });
      if (res.ok) setUsers(await res.json());
    } finally {
      setLoadingUsers(false);
    }
  }

  useEffect(() => { loadUsers(); }, []);

  async function handleCreate(e) {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');
    setSaving(true);
    try {
      const res = await fetch(`${BACKEND}/api/admin/users`, {
        method: 'POST',
        headers: csrfHeaders(),
        credentials: 'include',
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) { setFormError(data.error || 'Failed to create user'); return; }
      setFormSuccess(`Account created for ${data.email}`);
      setForm({ name: '', email: '', password: '', role: 'authenticated' });
      loadUsers();
    } catch {
      setFormError('Network error — try again');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    try {
      const res = await fetch(`${BACKEND}/api/admin/users/${id}`, {
        method: 'DELETE',
        headers: csrfHeaders(),
        credentials: 'include',
      });
      if (res.ok) {
        setUsers(u => u.filter(x => x.id !== id));
        setDeleteConfirm(null);
      }
    } catch {
      // silent — list refresh on next load
    }
  }

  return (
    <div style={{ maxWidth: 720, margin: '0 auto', fontFamily: '"Inter", -apple-system, sans-serif', paddingBottom: '3rem' }}>
      <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.4rem' }}>
        User Management
      </h1>
      <p style={{ fontSize: '0.875rem', color: '#64748b', marginBottom: '2rem' }}>
        Create and manage researcher accounts. Users receive their credentials directly from you.
      </p>

      {/* ── Create new user ── */}
      <div style={card}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1.25rem' }}>
          <UserPlus size={18} color="#1e3a8a" />
          <h2 style={{ fontSize: '1rem', fontWeight: 600, color: '#1e293b', margin: 0 }}>
            Create New Account
          </h2>
        </div>

        <form onSubmit={handleCreate}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
            <div>
              <label style={label}>Full Name</label>
              <input
                style={input}
                type="text"
                placeholder="Jane Smith"
                value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                required
              />
            </div>
            <div>
              <label style={label}>Email Address</label>
              <input
                style={input}
                type="email"
                placeholder="jane@example.com"
                value={form.email}
                onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                required
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.25rem' }}>
            <div>
              <label style={label}>Password</label>
              <div style={{ position: 'relative' }}>
                <input
                  style={{ ...input, paddingRight: '3rem' }}
                  type={showPw ? 'text' : 'password'}
                  placeholder="Min. 8 characters"
                  value={form.password}
                  onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                  required
                  minLength={8}
                />
                <button
                  type="button"
                  onClick={() => setShowPw(v => !v)}
                  style={{
                    position: 'absolute', right: '0.6rem', top: '50%', transform: 'translateY(-50%)',
                    background: 'none', border: 'none', cursor: 'pointer',
                    fontSize: '0.72rem', color: '#64748b', fontWeight: 600,
                  }}
                >
                  {showPw ? 'HIDE' : 'SHOW'}
                </button>
              </div>
            </div>
            <div>
              <label style={label}>Role</label>
              <select
                style={{ ...input, cursor: 'pointer' }}
                value={form.role}
                onChange={e => setForm(f => ({ ...f, role: e.target.value }))}
              >
                <option value="authenticated">Researcher / Intern</option>
                <option value="admin">Admin</option>
              </select>
            </div>
          </div>

          {formError && (
            <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', borderRadius: '6px', padding: '0.65rem 0.875rem', fontSize: '0.85rem', marginBottom: '1rem' }}>
              {formError}
            </div>
          )}
          {formSuccess && (
            <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', color: '#166534', borderRadius: '6px', padding: '0.65rem 0.875rem', fontSize: '0.85rem', marginBottom: '1rem' }}>
              {formSuccess}
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            style={{
              background: saving ? '#94a3b8' : '#1e3a8a',
              color: '#ffffff',
              border: 'none',
              borderRadius: '6px',
              padding: '0.6rem 1.25rem',
              fontSize: '0.875rem',
              fontWeight: 600,
              cursor: saving ? 'not-allowed' : 'pointer',
            }}
          >
            {saving ? 'Creating…' : 'Create Account'}
          </button>
        </form>
      </div>

      {/* ── Existing users ── */}
      <div style={card}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1.25rem' }}>
          <ShieldCheck size={18} color="#1e3a8a" />
          <h2 style={{ fontSize: '1rem', fontWeight: 600, color: '#1e293b', margin: 0 }}>
            Existing Accounts
          </h2>
          <span style={{ marginLeft: 'auto', fontSize: '0.8rem', color: '#64748b' }}>
            {users.length} {users.length === 1 ? 'user' : 'users'}
          </span>
        </div>

        {loadingUsers ? (
          <p style={{ color: '#94a3b8', fontSize: '0.875rem' }}>Loading…</p>
        ) : users.length === 0 ? (
          <p style={{ color: '#94a3b8', fontSize: '0.875rem' }}>No users found.</p>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid #e2e8f0' }}>
                {['Name', 'Email', 'Role', ''].map(h => (
                  <th key={h} style={{ textAlign: 'left', padding: '0.5rem 0.75rem', fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {users.map(u => (
                <tr key={u.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '0.75rem', color: '#1e293b', fontWeight: 500 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <User size={14} color="#94a3b8" />
                      {u.name}
                      {u.id === me?.id && (
                        <span style={{ fontSize: '0.7rem', color: '#64748b', background: '#f1f5f9', borderRadius: '4px', padding: '0 0.4rem' }}>you</span>
                      )}
                    </div>
                  </td>
                  <td style={{ padding: '0.75rem', color: '#475569' }}>{u.email}</td>
                  <td style={{ padding: '0.75rem' }}>
                    <span style={{
                      ...ROLE_BADGE[u.role],
                      borderRadius: '4px',
                      padding: '0.2rem 0.55rem',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                    }}>
                      {ROLE_LABELS[u.role] ?? u.role}
                    </span>
                  </td>
                  <td style={{ padding: '0.75rem', textAlign: 'right' }}>
                    {u.id !== me?.id && (
                      deleteConfirm === u.id ? (
                        <span style={{ display: 'inline-flex', gap: '0.5rem', alignItems: 'center' }}>
                          <span style={{ fontSize: '0.78rem', color: '#ef4444' }}>Delete {u.name}?</span>
                          <button
                            onClick={() => handleDelete(u.id)}
                            style={{ background: '#ef4444', color: '#fff', border: 'none', borderRadius: '4px', padding: '0.25rem 0.6rem', fontSize: '0.78rem', cursor: 'pointer', fontWeight: 600 }}
                          >
                            Yes
                          </button>
                          <button
                            onClick={() => setDeleteConfirm(null)}
                            style={{ background: '#e2e8f0', color: '#475569', border: 'none', borderRadius: '4px', padding: '0.25rem 0.6rem', fontSize: '0.78rem', cursor: 'pointer' }}
                          >
                            Cancel
                          </button>
                        </span>
                      ) : (
                        <button
                          onClick={() => setDeleteConfirm(u.id)}
                          title="Delete user"
                          style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', padding: '0.25rem' }}
                          onMouseEnter={e => e.currentTarget.style.color = '#ef4444'}
                          onMouseLeave={e => e.currentTarget.style.color = '#94a3b8'}
                        >
                          <Trash2 size={15} />
                        </button>
                      )
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
