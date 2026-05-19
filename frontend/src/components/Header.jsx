import { useState } from 'react';
import { Menu, Search } from 'lucide-react';

export default function Header({ toggleSidebar, isSidebarOpen }) {
  const [showSearch, setShowSearch] = useState(false);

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

      <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <div style={{
            width: showSearch ? '240px' : '0px',
            opacity: showSearch ? 1 : 0,
            overflow: 'hidden',
            transition: 'width 0.25s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.15s'
          }}>
            <input 
              type="text" 
              /* CHANGE SEARCH PLACEHOLDER TEXT HERE */
              placeholder="Search dataset records..." 
              style={{ backgroundColor: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: '4px', padding: '0.35rem 0.75rem', color: '#ffffff', fontSize: '0.85rem', width: '100%', outline: 'none', fontFamily: '"Inter", sans-serif' }}
            />
          </div>
          <button onClick={() => setShowSearch(!showSearch)} style={{ background: 'none', border: 'none', color: '#e2e8f0', cursor: 'pointer' }}>
            <Search size={18} />
          </button>
        </div>
        
        {/* CHANGE ADMIN TEXT STATE HERE */}
        <div style={{ fontSize: '0.85rem', color: '#e2e8f0', borderLeft: '1px solid rgba(255,255,255,0.15)', paddingLeft: '1.5rem', fontFamily: '"Inter", sans-serif' }}>
          <span style={{ fontWeight: 500 }}>System Administrator</span>
        </div>
      </div>
    </header>
  );
}