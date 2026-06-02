import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import DataEntry from './pages/DataEntry';
import Codebook from './pages/Codebook';
import CodebookDetail from './pages/CodebookDetail';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* The master Layout shell wraps all our pages */}
        <Route path="/" element={<Layout />}>
          
          {/* Landing on the base URL automatically forwards the user to /dashboard */}
          <Route index element={<Navigate to="/dashboard" replace />} />
          
          {/* These pages mount inside the Layout's <Outlet /> box */}
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="data-entry" element={<DataEntry />} />
          
          {/* Codebook List Page */}
          <Route path="codebook" element={<Codebook />} />
          
          {/* Codebook Dynamic Detail Page: 
              DO NOT wrap this in <Layout /> again! 
              The parent <Route path="/"> already provides the Layout.
          */}
          <Route path="codebook/:id" element={<CodebookDetail />} />
          
        </Route>
      </Routes>
    </BrowserRouter>
  );
}