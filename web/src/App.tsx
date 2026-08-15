import { Routes, Route } from 'react-router-dom';
import { Layout } from '@/components/layout/Layout';
import { ToastProvider } from '@/context/ToastContext';
import Home from '@/pages/Home';
import Downloads from '@/pages/Downloads';
import History from '@/pages/History';
import Dashboard from '@/pages/Dashboard';
import Settings from '@/pages/Settings';

export default function App() {
  return (
    <ToastProvider>
      <Layout>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/downloads" element={<Downloads />} />
          <Route path="/history" element={<History />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </Layout>
    </ToastProvider>
  );
}
