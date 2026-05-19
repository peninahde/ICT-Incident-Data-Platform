import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';

export default function Layout() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  const toggleSidebar = () => setIsSidebarOpen(!isSidebarOpen);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', width: '100vw' }}>
      {/* 1. Universal Top Header Track */}
      <Header toggleSidebar={toggleSidebar} isSidebarOpen={isSidebarOpen} />
      
      {/* 2. Lower Split Workspace Zone */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden', position: 'relative' }}>
        <Sidebar isOpen={isSidebarOpen} toggleSidebar={toggleSidebar} />
        
        {/* Main Content Area naturally starts exactly where the sidebar ends */}
        <main style={{ 
          flex: 1, 
          padding: '2.5rem', 
          backgroundColor: '#f8fafc', 
          overflowY: 'auto',
          height: '100%'
        }}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}