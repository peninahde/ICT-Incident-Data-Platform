import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import PublicDashboard from './pages/PublicDashboard';
import SupersetDashboard from './pages/SupersetDashboard';
import DashboardAdmin from './pages/DashboardAdmin';
import DataEntry from './pages/DataEntry';
import Codebook from './pages/Codebook';
import CodebookDetail from './pages/CodebookDetail';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public homepage — internal dashboard system */}
        <Route path="/" element={<PublicDashboard />} />

        {/* V1 fallback — Superset embedded dashboard (kept on the back burner) */}
        <Route path="/dashboard-v1" element={<SupersetDashboard />} />

        {/* Dashboard admin — full-screen like public dashboard, no Layout wrapper */}
        <Route path="/dashboard-admin" element={<DashboardAdmin />} />

        {/* Authenticated app pages — wrapped in the Layout shell */}
        <Route path="/" element={<Layout />}>
          <Route path="data-entry"      element={<DataEntry />} />
          <Route path="codebook"        element={<Codebook />} />
          <Route path="codebook/:id"    element={<CodebookDetail />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
