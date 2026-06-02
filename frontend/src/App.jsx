import React from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import Auth from './components/Auth';
import UserDashboard from './components/UserDashboard';
import AdminDashboard from './components/AdminDashboard';
import { Pizza, LogOut, User as UserIcon, RefreshCw } from 'lucide-react';

const MainAppContent = () => {
  const { user, loading, logout } = useAuth();

  if (loading) {
    return (
      <div style={{ display: 'flex', flex1: 1, height: '100vh', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: '1rem', color: 'var(--text-secondary)' }}>
        <RefreshCw className="animate-spin" size={36} style={{ color: 'var(--accent)' }} />
        <span style={{ fontSize: '0.95rem', fontWeight: 500, letterSpacing: '0.5px' }}>Loading application session...</span>
      </div>
    );
  }

  if (!user) {
    return <Auth />;
  }

  return (
    <div className="app-container">
      {/* GLOBAL HIGH-FIDELITY APP HEADER */}
      <header>
        <div className="logo">
          <Pizza size={24} style={{ color: 'var(--accent)' }} />
          <span>Pizza<span>aria</span></span>
        </div>

        <div className="nav-user">
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
            <span style={{ fontWeight: '600', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <UserIcon size={14} style={{ color: 'var(--accent)' }} /> {user.username}
            </span>
            <span className="role-tag">{user.role}</span>
          </div>

          <button className="btn btn-secondary btn-sm" style={{ gap: '0.35rem' }} onClick={logout}>
            <LogOut size={14} /> Sign Out
          </button>
        </div>
      </header>

      {/* DASHBOARDS ROUTER SEGMENT */}
      <main style={{ flex: 1 }}>
        {user.role === 'admin' ? <AdminDashboard /> : <UserDashboard />}
      </main>
    </div>
  );
};

function App() {
  return (
    <AuthProvider>
      <MainAppContent />
    </AuthProvider>
  );
}

export default App;
