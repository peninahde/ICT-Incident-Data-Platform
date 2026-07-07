import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import PublicDashboard from './pages/PublicDashboard';
import SupersetDashboard from './pages/SupersetDashboard';
import DashboardAdmin from './pages/DashboardAdmin';
import DataEntry from './pages/DataEntry';
import Codebook from './pages/Codebook';
import CodebookDetail from './pages/CodebookDetail';
import AdminReview from './pages/AdminReview';
import UserManagement from './pages/UserManagement';
import Login from './pages/Login';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public — accessible to everyone */}
          <Route path="/" element={<PublicDashboard />} />
          <Route path="/login" element={<Login />} />

          {/* V1 fallback */}
          <Route path="/dashboard-v1" element={<SupersetDashboard />} />

          {/* Admin only — full-screen, no Layout wrapper */}
          <Route path="/dashboard-admin" element={
            <ProtectedRoute roles={['admin']}>
              <DashboardAdmin />
            </ProtectedRoute>
          } />

          {/* Authenticated app pages — wrapped in Layout */}
          <Route path="/" element={
            <ProtectedRoute roles={['admin', 'authenticated']}>
              <Layout />
            </ProtectedRoute>
          }>
            <Route path="data-entry" element={<DataEntry />} />

            {/* Admin only pages */}
            <Route path="codebook" element={
              <ProtectedRoute roles={['admin']}>
                <Codebook />
              </ProtectedRoute>
            } />
            <Route path="codebook/:id" element={
              <ProtectedRoute roles={['admin']}>
                <CodebookDetail />
              </ProtectedRoute>
            } />
            <Route path="admin/review" element={
              <ProtectedRoute roles={['admin']}>
                <AdminReview />
              </ProtectedRoute>
            } />
            <Route path="admin/users" element={
              <ProtectedRoute roles={['admin']}>
                <UserManagement />
              </ProtectedRoute>
            } />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
