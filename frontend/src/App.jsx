import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import DataEntry from './pages/DataEntry';
import Codebook from './pages/Codebook';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* The master Layout shell wraps all our pages */}
        <Route path="/" element={<Layout />}>
          
          {/* Landing on the base URL automatically forwards the user to /dashboard */}
          <Route index element={<Navigate to="/dashboard" replace />} />
          
          {/* These pages dynamically mount right inside the Layout's <Outlet /> box */}
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="data-entry" element={<DataEntry />} />
          <Route path="codebook" element={<Codebook />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}