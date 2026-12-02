import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './lib/auth';
import { configured } from './lib/supabase';
import Layout from './components/Layout';
import { Button, Loading } from './components/ui';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import { Materials, Products, Suppliers, Customers, Locations } from './pages/MasterData';
import Bom from './pages/Bom';
import InboundList from './pages/inbound/InboundList';
import InboundForm from './pages/inbound/InboundForm';
import InboundView from './pages/inbound/InboundView';
import Qc from './pages/Qc';
import BatchList from './pages/production/BatchList';
import BatchNew from './pages/production/BatchNew';
import BatchView from './pages/production/BatchView';
import ShipmentList from './pages/outbound/ShipmentList';
import ShipmentForm from './pages/outbound/ShipmentForm';
import ShipmentView from './pages/outbound/ShipmentView';
import Stock from './pages/Stock';
import Reports from './pages/Reports';
import Trace from './pages/Trace';
import Users from './pages/Users';
import Settings from './pages/Settings';

export default function App() {
  const { session, profile, loading, signOut } = useAuth();

  if (!configured) {
    return (
      <div className="mx-auto max-w-xl p-6">
        <h1 className="mb-3 text-2xl font-bold">Дастур созланмаган</h1>
        <p className="text-slate-700">
          <code>.env</code> файлида <code>VITE_SUPABASE_URL</code> ва <code>VITE_SUPABASE_ANON_KEY</code> қийматлари йўқ.
          README файлидаги кўрсатмага қаранг.
        </p>
      </div>
    );
  }
  if (loading) return <Loading />;
  if (!session) return <Login />;
  if (!profile || !profile.active) {
    return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 p-6 text-center">
        <div className="text-5xl">⏳</div>
        <h1 className="text-2xl font-bold">Рухсат кутилмоқда</h1>
        <p className="text-slate-700">
          Сиз рўйхатдан ўтдингиз ({session.user.email}). Администратор сизга рол бериб, ҳисобингизни
          фаоллаштиргандан кейин тизимдан фойдалана оласиз.
        </p>
        <Button variant="secondary" onClick={() => window.location.reload()}>Янгилаш</Button>
        <Button variant="ghost" onClick={signOut}>Чиқиш</Button>
      </div>
    );
  }

  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/inbound" element={<InboundList />} />
        <Route path="/inbound/new" element={<InboundForm />} />
        <Route path="/inbound/:id" element={<InboundView />} />
        <Route path="/qc" element={<Qc />} />
        <Route path="/production" element={<BatchList />} />
        <Route path="/production/new" element={<BatchNew />} />
        <Route path="/production/:id" element={<BatchView />} />
        <Route path="/outbound" element={<ShipmentList />} />
        <Route path="/outbound/new" element={<ShipmentForm />} />
        <Route path="/outbound/:id" element={<ShipmentView />} />
        <Route path="/stock" element={<Stock />} />
        <Route path="/reports" element={<Reports />} />
        <Route path="/trace" element={<Trace />} />
        <Route path="/materials" element={<Materials />} />
        <Route path="/products" element={<Products />} />
        <Route path="/products/:id/bom" element={<Bom />} />
        <Route path="/suppliers" element={<Suppliers />} />
        <Route path="/customers" element={<Customers />} />
        <Route path="/locations" element={<Locations />} />
        <Route path="/users" element={<Users />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}
