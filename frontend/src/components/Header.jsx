import { useNavigate } from 'react-router-dom';
import { Menu, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Header({ toggleSidebar, isSidebarOpen }) {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const roleBadgeStyle = {
    fontSize: '0.65rem',
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
    padding: '0.15rem 0.5rem',
    borderRadius: '20px',
    backgroundColor: user?.role === 'admin' ? 'rgba(251,191,36,0.2)' : 'rgba(99,102,241,0.2)',
    color: user?.role === 'admin' ? '#fbbf24' : '#a5b4fc',
    border: user?.role === 'admin' ? '1px solid rgba(251,191,36,0.3)' : '1px solid rgba(99,102,241,0.3)'
  };

  return (
    <header style={{
      height: '64px',
      backgroundColor: '#112a5c',
      color: '#ffffff',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '0 1.5rem',
      zIndex: 1001,
      boxShadow: '0 2px 4px rgba(0,0,0,0.05)',
      borderBottom: '1px solid rgba(255,255,255,0.08)',
      boxSizing: 'border-box'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
        <button
          onClick={toggleSidebar}
          style={{
            background: 'none', border: 'none', color: '#ffffff', cursor: 'pointer',
            display: isSidebarOpen ? 'none' : 'flex', alignItems: 'center', padding: '0.25rem'
          }}
          aria-label="Toggle Menu"
        >
          <Menu size={20} />
        </button>

        <div style={{
          display: 'flex', alignItems: 'center', gap: '0.75rem',
          borderLeft: isSidebarOpen ? 'none' : '1px solid rgba(255,255,255,0.15)',
          paddingLeft: isSidebarOpen ? '0' : '1rem'
        }}>
          <img src="/ict-logo.png" alt="ICT Logo" style={{ height: '44px', width: 'auto', objectFit: 'contain' }} />
          <span style={{
            fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, sans-serif',
            fontSize: '1.3rem', fontWeight: '900', letterSpacing: '-0.2px',
            color: '#ffffff', textTransform: 'uppercase'
          }}>
            IATED
          </span>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        {user && (
          <>
            <span style={roleBadgeStyle}>{user.role === 'admin' ? 'Admin' : 'Intern'}</span>
          </>
        )}

        <button
          onClick={handleLogout}
          title="Log out"
          style={{
            display: 'flex', alignItems: 'center', gap: '0.4rem',
            background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.15)',
            borderRadius: '6px', color: '#e2e8f0', fontSize: '0.8rem', fontWeight: 500,
            fontFamily: '"Inter", sans-serif', padding: '0.35rem 0.85rem', cursor: 'pointer',
          }}
          onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.15)'}
          onMouseLeave={e => e.currentTarget.style.background = 'rgba(255,255,255,0.08)'}
        >
          <LogOut size={14} />
          Log out
        </button>
      </div>
    </header>
  );
}
