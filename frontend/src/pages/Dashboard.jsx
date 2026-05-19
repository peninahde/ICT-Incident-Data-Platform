import { useState } from 'react';
import { Layout, RotateCcw, ExternalLink } from 'lucide-react';

export default function DashboardWorkspace() {
  // Use a key to force the iframe to unmount and remount when resetting to default
  const [iframeKey, setIframeKey] = useState(0);

  // Core URL Configuration
  // "dashboard/1/" is your default master template.
  // "standalone=0" ensures the complete drag-and-drop studio interface renders inside your app.
  const DEFAULT_MASTER_URL = "http://localhost:8088/superset/dashboard/1/?standalone=0";

  // Quick utility function to wipe client changes and reload the base master layout
  const handleResetToDefault = () => {
    setIframeKey(prev => prev + 1);
  };

  return (
    <div style={{ fontFamily: '"Inter", sans-serif', color: '#0f172a', height: '100%', width: '100%', display: 'flex', flexDirection: 'column', boxSizing: 'border-box' }}>
      
      {/* 1. MANAGEMENT UTILITY HEADER BAR */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', marginTop: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 700, color: '#0f172a', margin: 0, letterSpacing: '-0.5px' }}>
            IATED Dashboard
          </h1>
          <p style={{ margin: '0.2rem 0 0 0', color: '#64748b', fontSize: '0.85rem' }}>
            Full customization studio workspace. Drag, filter, and modify views across live datasets.
          </p>
        </div>

        {/* WORKSPACE OPERATION TOOLS */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          
          {/* RESET BUTTON: Reloads your pristine default view template */}
          <button 
            onClick={handleResetToDefault}
            style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', backgroundColor: '#ffffff', color: '#334155', border: '1px solid #e2e8f0', padding: '0.55rem 1rem', borderRadius: '8px', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer', transition: 'background-color 0.1s' }}
            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f8fafc'}
            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#ffffff'}
          >
            <RotateCcw size={14} />
            <span>Reset to Default View</span>
          </button>
          
          {/* EXTERNAL LAB LINK: Opens full-screen studio tab outside your frame block */}
          <a 
            href="http://localhost:8088/superset/dashboard/1/?standalone=0" 
            target="_blank" 
            rel="noreferrer"
            style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', backgroundColor: '#112a5c', color: '#ffffff', textDecoration: 'none', padding: '0.55rem 1rem', borderRadius: '8px', fontSize: '0.8rem', fontWeight: 600, boxShadow: '0 2px 4px rgba(17,42,92,0.1)' }}
          >
            <span>Open Native Studio</span>
            <ExternalLink size={14} />
          </a>
        </div>
      </div>

      {/* 2. THE CUSTOMIZER APPLICATION CANVAS INTERFACE */}
      <div style={{ flex: 1, backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', overflow: 'hidden', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.01)', position: 'relative', minHeight: '650px' }}>
        <iframe
          key={iframeKey}
          src={DEFAULT_MASTER_URL}
          title="Interactive Analytics Studio"
          style={{
            width: '100%',
            height: '100%',
            border: 'none',
            position: 'absolute',
            top: 0,
            left: 0
          }}
          allowFullScreen
        />
      </div>

    </div>
  );
}