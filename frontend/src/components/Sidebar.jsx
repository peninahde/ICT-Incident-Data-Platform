import { NavLink } from 'react-router-dom';
import { FileInput, BookOpen, LayoutDashboard, ClipboardCheck, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Sidebar({ isOpen, toggleSidebar }) {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const sidebarWidth = 240;

  const sidebarStyle = {
    width: isOpen ? `${sidebarWidth}px` : '0px',
    backgroundColor: '#112a5c',
    color: '#94a3b8',
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    transition: 'width 0.2s cubic-bezier(0.4, 0, 0.2, 1), padding 0.2s, opacity 0.2s',
    borderRight: isOpen ? '1px solid rgba(255,255,255,0.08)' : 'none',
    overflow: 'hidden',
    whiteSpace: 'nowrap',
    opacity: isOpen ? 1 : 0,
    padding: isOpen ? '1.5rem 0.75rem' : '1.5rem 0px',
    boxSizing: 'border-box',
    fontFamily: '"Inter", -apple-system, sans-serif'
  };

  const brandContainerStyle = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: '2.5rem',
    padding: '0 0.5rem'
  };

  const arrowButtonStyle = {
    background: 'none',
    border: 'none',
    color: '#ffffff',
    fontSize: '1.25rem',
    cursor: 'pointer',
    padding: '0.25rem 0.5rem',
    borderRadius: '4px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: 'background-color 0.15s'
  };

  const linkStyle = ({ isActive }) => ({
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    padding: '0.65rem 1rem',
    color: isActive ? '#ffffff' : '#94a3b8',
    backgroundColor: isActive ? '#0b1c3f' : 'transparent',
    textDecoration: 'none',
    borderRadius: '6px',
    marginBottom: '0.35rem',
    fontSize: '0.85rem',
    fontWeight: isActive ? '600' : '400',
    transition: 'all 0.15s ease'
  });

  const sectionLabel = {
    fontSize: '0.65rem',
    fontWeight: 700,
    color: 'rgba(255,255,255,0.3)',
    textTransform: 'uppercase',
    letterSpacing: '0.8px',
    padding: '0 0.5rem',
    marginTop: '1.25rem',
    marginBottom: '0.5rem'
  };

  return (
    <aside style={sidebarStyle}>
      <div style={brandContainerStyle}>
        <span style={{ fontSize: '0.8rem', fontWeight: '700', color: 'rgba(255,255,255,0.6)', letterSpacing: '0.8px' }}>
          NAVIGATION
        </span>
        <button
          onClick={toggleSidebar}
          style={arrowButtonStyle}
          title="Hide Sidebar"
          onMouseEnter={(e) => e.target.style.backgroundColor = 'rgba(255,255,255,0.08)'}
          onMouseLeave={(e) => e.target.style.backgroundColor = 'transparent'}
        >
          ←
        </button>
      </div>

      <nav style={{ flex: 1 }}>
        <NavLink to="/data-entry" style={linkStyle}>
          <FileInput size={16} />
          <span>Incident Intake</span>
        </NavLink>

        {isAdmin && (
          <>
            <div style={sectionLabel}>Admin</div>

            <NavLink to="/admin/review" style={linkStyle}>
              <ClipboardCheck size={16} />
              <span>Review Submissions</span>
            </NavLink>

            <NavLink to="/codebook" style={linkStyle}>
              <BookOpen size={16} />
              <span>Codebook Registry</span>
            </NavLink>

            <NavLink to="/admin/users" style={linkStyle}>
              <Users size={16} />
              <span>User Management</span>
            </NavLink>

            <NavLink to="/dashboard-admin" style={linkStyle}>
              <LayoutDashboard size={16} />
              <span>Dashboard Config</span>
            </NavLink>
          </>
        )}
      </nav>

      <div style={{ padding: '0.5rem 1rem', fontSize: '0.75rem', color: 'rgba(255,255,255,0.3)' }}>
        System v1.0.0
      </div>
    </aside>
  );
}
