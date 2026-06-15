import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import PublicDashboard from './pages/PublicDashboard';
import DataEntry from './pages/DataEntry';
import Codebook from './pages/Codebook';
import CodebookDetail from './pages/CodebookDetail';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public homepage — full-screen dashboard, no Layout shell */}
        <Route path="/" element={<PublicDashboard />} />

        {/* Authenticated app pages — wrapped in the Layout shell */}
        <Route path="/" element={<Layout />}>
          <Route path="data-entry" element={<DataEntry />} />
          <Route path="codebook" element={<Codebook />} />
          <Route path="codebook/:id" element={<CodebookDetail />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}