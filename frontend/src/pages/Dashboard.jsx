import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  User,
  Mail,
  Shield,
  LogOut,
  KeyRound,
  RefreshCw,
  CheckCircle2,
  Lock,
  Cpu,
  Layers,
  Clock,
  Laptop,
} from 'lucide-react';

const Dashboard = () => {
  const { user, accessToken, tokenExpiry, logout, logoutAll, fetchMe } = useAuth();
  const [loadingMe, setLoadingMe] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [timeRemaining, setTimeRemaining] = useState('');
  const [loginTime] = useState(new Date().toLocaleTimeString());

  // Token Expiry Countdown Timer
  useEffect(() => {
    if (!tokenExpiry) return;

    const interval = setInterval(() => {
      const now = new Date();
      const diff = Math.max(0, Math.floor((tokenExpiry - now) / 1000));
      const minutes = Math.floor(diff / 60);
      const seconds = diff % 60;
      setTimeRemaining(`${minutes}m ${seconds < 10 ? '0' : ''}${seconds}s`);
    }, 1000);

    return () => clearInterval(interval);
  }, [tokenExpiry]);

  const handleTestProtectedApi = async () => {
    setLoadingMe(true);
    setTestResult(null);
    setErrorMsg('');

    try {
      const data = await fetchMe();
      setTestResult({
        message: 'Successfully called protected endpoint /api/auth/me using Bearer token!',
        userData: data,
        timestamp: new Date().toLocaleTimeString(),
      });
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Protected call failed');
    } finally {
      setLoadingMe(false);
    }
  };

  return (
    <div className="dashboard-layout">
      {/* Top Navbar */}
      <header className="dashboard-nav">
        <div className="nav-brand">
          <Shield size={24} className="brand-icon" />
          <span className="brand-title">SecureAuth Architecture</span>
        </div>
        <div className="nav-user">
          <span className="user-badge">{user?.role?.toUpperCase()}</span>
          <span className="user-name-text">{user?.name}</span>
          <button onClick={logout} className="btn btn-outline-danger btn-sm">
            <LogOut size={16} /> Logout
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="dashboard-main">
        <div className="welcome-banner">
          <div className="welcome-content">
            <h1>Welcome back, {user?.name}! 👋</h1>
            <p>
              Your session is protected with <strong>JWT Access Tokens (In-Memory)</strong> and{' '}
              <strong>HttpOnly Refresh Cookies</strong> with automatic token rotation.
            </p>
          </div>
          <div className="banner-badge">
            <span className="live-dot"></span> Active Secure Session
          </div>
        </div>

        <div className="dashboard-grid">
          {/* User Profile Card */}
          <div className="card profile-card">
            <div className="card-header">
              <User size={20} className="card-header-icon" />
              <h3>Profile Details</h3>
            </div>
            <div className="card-body">
              <div className="info-row">
                <span className="info-label">
                  <User size={16} /> User Name:
                </span>
                <span className="info-value">{user?.name}</span>
              </div>
              <div className="info-row">
                <span className="info-label">
                  <Mail size={16} /> Email:
                </span>
                <span className="info-value">{user?.email}</span>
              </div>
              <div className="info-row">
                <span className="info-label">
                  <Shield size={16} /> Role:
                </span>
                <span className="role-pill">{user?.role}</span>
              </div>
              <div className="info-row">
                <span className="info-label">
                  <Clock size={16} /> Login Time:
                </span>
                <span className="info-value">{loginTime}</span>
              </div>
              <div className="info-row">
                <span className="info-label">
                  <Laptop size={16} /> Current Device:
                </span>
                <span className="info-value monospace text-truncate" style={{ maxWidth: '180px' }}>
                  {navigator.userAgent.split(' ')[0]} ({navigator.platform})
                </span>
              </div>
            </div>
          </div>

          {/* Security & Token Status Card */}
          <div className="card security-card">
            <div className="card-header">
              <Lock size={20} className="card-header-icon" />
              <h3>Security Status</h3>
            </div>
            <div className="card-body">
              <div className="security-item">
                <CheckCircle2 size={18} color="#000000" />
                <div>
                  <strong>Access Token Location:</strong>
                  <p>In-Memory React State (Not localStorage)</p>
                </div>
              </div>
              <div className="security-item">
                <CheckCircle2 size={18} color="#000000" />
                <div>
                  <strong>Refresh Token Storage:</strong>
                  <p>HttpOnly, SameSite Cookie (Bcrypt Hashed in MySQL)</p>
                </div>
              </div>
              <div className="security-item">
                <CheckCircle2 size={18} color="#000000" />
                <div>
                  <strong>Token Rotation & Reuse Detection:</strong>
                  <p>Active - Single use refresh tokens</p>
                </div>
              </div>
            </div>
          </div>

          {/* Active Token Debugger Card */}
          <div className="card token-card">
            <div className="card-header">
              <Cpu size={20} className="card-header-icon" />
              <h3>Current Access Token & Live Countdown</h3>
            </div>
            <div className="card-body">
              <div className="info-row mb-2">
                <span className="info-label">
                  <Clock size={16} /> Expiry Countdown:
                </span>
                <span className="role-pill" style={{ background: '#000000', color: '#ffffff', border: 'none' }}>
                  {timeRemaining || '15m 00s'}
                </span>
              </div>
              <div className="token-preview">
                {accessToken ? (
                  <p className="monospace text-truncate">{accessToken}</p>
                ) : (
                  <p className="text-muted">No token in memory</p>
                )}
              </div>
              <p className="hint-text">
                Automatically rotated when expired via Axios Interceptor without forcing re-login.
              </p>
            </div>
          </div>

          {/* Axios Interceptor Test & Actions Card */}
          <div className="card actions-card">
            <div className="card-header">
              <Layers size={20} className="card-header-icon" />
              <h3>Actions & Interceptor Test</h3>
            </div>
            <div className="card-body">
              <p>Test the protected API endpoint or execute session logouts:</p>

              <div className="action-buttons">
                <button
                  onClick={handleTestProtectedApi}
                  disabled={loadingMe}
                  className="btn btn-secondary"
                >
                  <RefreshCw size={16} className={loadingMe ? 'spin' : ''} />
                  Test Protected Endpoint (/api/auth/me)
                </button>

                <button onClick={logout} className="btn btn-warning">
                  <LogOut size={16} /> Logout (This Device)
                </button>

                <button onClick={logoutAll} className="btn btn-danger">
                  <Shield size={16} /> Logout (All Devices)
                </button>
              </div>

              {testResult && (
                <div className="test-success-box">
                  <div className="test-box-header">
                    <CheckCircle2 size={16} color="#10b981" />
                    <strong>Endpoint Verified ({testResult.timestamp})</strong>
                  </div>
                  <p>{testResult.message}</p>
                </div>
              )}

              {errorMsg && <div className="alert alert-error mt-3">{errorMsg}</div>}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Dashboard;
