import { useEffect, useRef, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { embedDashboard } from '@superset-ui/embedded-sdk';
import { Maximize2, Minimize2 } from 'lucide-react';

const DASHBOARD_ID = '76b99acf-0641-458d-834a-641325dfb359';
const SUPERSET_URL = 'http://localhost:8088';
const BACKEND_URL = 'http://localhost:5001';
const HEADER_HEIGHT = 72;

// Walks the SDK-injected subtree and stamps inline dimensions so nothing
// can override them (inline styles beat !important in stylesheets for iframes).
function forceFill(container) {
  if (!container) return;
  Array.from(container.children).forEach(child => {
    child.style.width = '100%';
    child.style.height = '100%';
    child.style.display = 'block';
    child.style.border = 'none';
  });
  const iframe = container.querySelector('iframe');
  if (iframe) {
    iframe.style.width = '100%';
    iframe.style.height = '100%';
    iframe.style.border = 'none';
    iframe.style.display = 'block';
    // Required for fullscreen requests originating inside the iframe
    iframe.setAttribute('allowfullscreen', '');
    iframe.setAttribute('allow', 'fullscreen');
  }
}

export default function PublicDashboard() {
  const containerRef = useRef(null);
  const [error, setError] = useState(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const navigate = useNavigate();

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  }, []);

  useEffect(() => {
    const onFullscreenChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  useEffect(() => {
    if (!containerRef.current) return;
    let cancelled = false;

    // MutationObserver catches the moment the SDK appends the iframe/wrapper
    // and immediately forces the correct dimensions via inline styles.
    const observer = new MutationObserver(() => forceFill(containerRef.current));
    observer.observe(containerRef.current, { childList: true, subtree: true });

    async function mount() {
      try {
        await embedDashboard({
          id: DASHBOARD_ID,
          supersetDomain: SUPERSET_URL,
          mountPoint: containerRef.current,
          fetchGuestToken: async () => {
            const res = await fetch(
              `${BACKEND_URL}/api/superset/guest-token?dashboardId=${DASHBOARD_ID}`
            );
            const data = await res.json();
            if (!data.token) throw new Error('No token returned');
            return data.token;
          },
          dashboardUiConfig: {
            hideTitle: true,
            hideChartControls: false,
            hideTab: false,
          },
        });
        // Belt-and-suspenders: force fill again after embedDashboard resolves
        if (!cancelled) forceFill(containerRef.current);
      } catch (err) {
        if (!cancelled) setError(err.message);
      }
    }

    // rAF ensures the browser has computed the container's layout dimensions
    // before the SDK reads offsetWidth/offsetHeight to size the iframe.
    const raf = requestAnimationFrame(() => {
      if (!cancelled) mount();
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, []);

  return (
    // Absolute-position layout is more reliable than flex+calc for iframes
    // because the iframe needs a concrete pixel ancestor to inherit from.
    <div style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden' }}>
      <style>{`
        body, html { margin: 0; padding: 0; }
        /* CSS fallback — inline styles from forceFill() are the primary fix */
        #superset-mount > * { width: 100% !important; height: 100% !important; display: block !important; }
        #superset-mount iframe { width: 100% !important; height: 100% !important; border: none !important; display: block !important; }
      `}</style>

      {/* Public header — white, seamless with the Superset white background */}
      <header style={{
        position: 'absolute',
        top: 0, left: 0, right: 0,
        height: `${HEADER_HEIGHT}px`,
        backgroundColor: '#f8fafc',
        display: 'grid',
        gridTemplateColumns: '1fr auto 1fr',
        alignItems: 'center',
        padding: '0 2rem',
        zIndex: 100,
        boxSizing: 'border-box',
        borderBottom: '1px solid #e8edf3',
      }}>

        {/* Left — empty, keeps IATED truly centred */}
        <div />

        {/* Centre — IATED */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px' }}>
          <span style={{
            fontFamily: '"Inter", -apple-system, sans-serif',
            fontSize: '1.65rem',
            fontWeight: 900,
            color: '#0f172a',
            letterSpacing: '0.35em',
            textTransform: 'uppercase',
            userSelect: 'none',
            lineHeight: 1,
          }}>
            IATED
          </span>
          {/* thin accent line — the only colour on the page */}
          <div style={{ width: '32px', height: '2px', borderRadius: '1px', backgroundColor: '#112a5c', opacity: 0.6 }} />
        </div>

        {/* Right — fullscreen + login */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', justifyContent: 'flex-end' }}>
          <button
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            style={{
              background: 'transparent',
              border: '1px solid #d1d9e6',
              borderRadius: '6px',
              color: '#475569',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '32px',
              height: '32px',
              cursor: 'pointer',
              flexShrink: 0,
            }}
            onMouseEnter={e => e.currentTarget.style.borderColor = '#94a3b8'}
            onMouseLeave={e => e.currentTarget.style.borderColor = '#d1d9e6'}
          >
            {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>

          <button
            onClick={() => navigate('/data-entry')}
            style={{
              backgroundColor: '#112a5c',
              color: '#ffffff',
              border: 'none',
              borderRadius: '6px',
              padding: '0.4rem 1.1rem',
              fontSize: '0.8rem',
              fontWeight: 600,
              fontFamily: '"Inter", sans-serif',
              cursor: 'pointer',
              letterSpacing: '0.04em',
            }}
            onMouseEnter={e => e.currentTarget.style.backgroundColor = '#1a3a7a'}
            onMouseLeave={e => e.currentTarget.style.backgroundColor = '#112a5c'}
          >
            Login
          </button>
        </div>
      </header>

      {error && (
        <div style={{
          position: 'absolute',
          top: `${HEADER_HEIGHT}px`,
          left: 0, right: 0,
          background: '#fef2f2',
          borderBottom: '1px solid #fecaca',
          padding: '0.6rem 1.5rem',
          color: '#991b1b',
          fontSize: '0.85rem',
          zIndex: 99,
        }}>
          Could not load dashboard: {error}
        </div>
      )}

      <div
        ref={containerRef}
        id="superset-mount"
        style={{
          position: 'absolute',
          top: `${HEADER_HEIGHT}px`,
          left: 0,
          right: 0,
          bottom: 0,
        }}
      />
    </div>
  );
}
