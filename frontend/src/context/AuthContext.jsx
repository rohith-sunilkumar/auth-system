import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api, { setAccessToken, getAccessToken, registerLogoutCallback } from '../api/axios';

const AuthContext = createContext(null);

// Helper to decode JWT payload expiration
const getJwtExpiry = (token) => {
  try {
    const payloadBase64 = token.split('.')[1];
    const decodedPayload = JSON.parse(atob(payloadBase64));
    if (decodedPayload.exp) {
      return new Date(decodedPayload.exp * 1000);
    }
  } catch (err) {
    console.error('Failed to parse JWT exp:', err);
  }
  return new Date(Date.now() + 15 * 60 * 1000);
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tokenExpiry, setTokenExpiry] = useState(null);

  const logoutLocal = useCallback(() => {
    setUser(null);
    setAccessToken(null);
    setTokenExpiry(null);
  }, []);

  useEffect(() => {
    registerLogoutCallback(logoutLocal);
  }, [logoutLocal]);

  // Attempt transparent token refresh on initial app load / page reload
  useEffect(() => {
    const initAuth = async () => {
      try {
        const response = await api.post('/auth/refresh');
        const { accessToken, user: userData } = response.data;

        setAccessToken(accessToken);
        setUser(userData);
        setTokenExpiry(getJwtExpiry(accessToken));
      } catch (error) {
        // Session cookie missing or revoked
        logoutLocal();
      } finally {
        setLoading(false);
      }
    };

    initAuth();
  }, [logoutLocal]);

  // Proactive background token auto-rotation timer (rotates 5s before access token expires)
  useEffect(() => {
    if (!tokenExpiry || !user) return;

    const timeUntilExpiry = tokenExpiry.getTime() - Date.now();
    // Schedule proactive rotation 5 seconds before token expires
    const refreshDelay = Math.max(0, timeUntilExpiry - 5000);

    const timer = setTimeout(async () => {
      try {
        const response = await api.post('/auth/refresh');
        const { accessToken, user: userData } = response.data;

        setAccessToken(accessToken);
        setUser(userData);
        setTokenExpiry(getJwtExpiry(accessToken));
      } catch (err) {
        console.error('Proactive token auto-refresh failed:', err);
        logoutLocal();
      }
    }, refreshDelay);

    return () => clearTimeout(timer);
  }, [tokenExpiry, user, logoutLocal]);

  // User Login
  const login = async (email, password) => {
    const response = await api.post('/auth/login', { email, password });
    const { accessToken, user: userData } = response.data;

    setAccessToken(accessToken);
    setUser(userData);
    setTokenExpiry(getJwtExpiry(accessToken));
    return response.data;
  };

  // User Registration
  const registerUser = async (name, email, password, confirmPassword) => {
    const response = await api.post('/auth/register', { name, email, password, confirmPassword });
    return response.data;
  };

  // Single Device Logout
  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      logoutLocal();
    }
  };

  // All Devices Logout
  const logoutAll = async () => {
    try {
      await api.post('/auth/logout-all');
    } catch (error) {
      console.error('Logout all error:', error);
    } finally {
      logoutLocal();
    }
  };

  // Manual Trigger to Refresh Current User Profile
  const fetchMe = async () => {
    const response = await api.get('/auth/me');
    setUser(response.data.user);
    return response.data.user;
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', height: '100vh', justifyContent: 'center', alignItems: 'center', background: '#0f172a', color: '#f8fafc' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ width: '40px', height: '40px', border: '3px solid rgba(99, 102, 241, 0.2)', borderTopColor: '#6366f1', borderRadius: '50%', animation: 'spin 1s linear infinite', margin: '0 auto 1rem' }}></div>
          <p>Verifying secure session...</p>
        </div>
      </div>
    );
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        accessToken: getAccessToken(),
        tokenExpiry,
        login,
        registerUser,
        logout,
        logoutAll,
        fetchMe,
        isAuthenticated: !!user,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
