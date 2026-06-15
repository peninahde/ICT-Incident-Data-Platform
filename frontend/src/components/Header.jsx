import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Menu, LogOut } from 'lucide-react';

export default function Header({ toggleSidebar, isSidebarOpen }) {
  const navigate = useNavigate();

  const headerStyle = {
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
  };

  const menuToggleButtonStyle = {
    background: 'none',
    border: 'none',
    color: '#ffffff',
    cursor: 'pointer',
    display: isSidebarOpen ? 'none' : 'flex',
    alignItems: 'center',
    padding: '0.25rem'
  };

  return (
    <header style={headerStyle}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
        <button onClick={toggleSidebar} style={menuToggleButtonStyle} aria-label="Toggle Menu">
          <Menu size={20} />
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', borderLeft: isSidebarOpen ? 'none' : '1px solid rgba(255,255,255,0.15)', paddingLeft: isSidebarOpen ? '0' : '1rem' }}>
          <img
            src="/ict-logo.png"
            alt="ICT Logo"
            style={{ height: '44px', width: 'auto', objectFit: 'contain', display: 'block' }}
          />
          <span style={{
            fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, sans-serif',
            fontSize: '1.3rem',
            fontWeight: '900',
            letterSpacing: '-0.2px',
            color: '#ffffff',
            textTransform: 'uppercase'
          }}>
            IATED
          </span>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
        <div style={{ fontSize: '0.85rem', color: '#e2e8f0', fontFamily: '"Inter", sans-serif' }}>
          <span style={{ fontWeight: 500 }}>System Administrator</span>
        </div>

        <button
          onClick={() => navigate('/')}
          title="Back to public dashboard"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
            background: 'rgba(255,255,255,0.08)',
            border: '1px solid rgba(255,255,255,0.15)',
            borderRadius: '6px',
            color: '#e2e8f0',
            fontSize: '0.8rem',
            fontWeight: 500,
            fontFamily: '"Inter", sans-serif',
            padding: '0.35rem 0.85rem',
            cursor: 'pointer',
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
