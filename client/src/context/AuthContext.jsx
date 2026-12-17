import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import axiosClient from '../api/axiosClient';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => sessionStorage.getItem('attendance_token'));
  const [recentTransactions, setRecentTransactions] = useState([]);
  const [loading, setLoading] = useState(true);

  const hydrateUser = useCallback(async () => {
    const storedToken = sessionStorage.getItem('attendance_token');
    if (!storedToken) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const { data } = await axiosClient.get('/auth/me');
      setUser(data.user);
      setRecentTransactions(data.recentLeaveTransactions || []);
      setToken(storedToken);
    } catch {
      sessionStorage.removeItem('attendance_token');
      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Clear any legacy cross-tab localStorage token
    localStorage.removeItem('attendance_token');
    hydrateUser();
  }, [hydrateUser]);

  const login = async (email, password) => {
    const { data } = await axiosClient.post('/auth/login', { email, password });
    sessionStorage.setItem('attendance_token', data.token);
    setToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const register = async (payload) => {
    const { data } = await axiosClient.post('/auth/register', payload);
    sessionStorage.setItem('attendance_token', data.token);
    setToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const logout = () => {
    sessionStorage.removeItem('attendance_token');
    setToken(null);
    setUser(null);
    setRecentTransactions([]);
  };

  const refreshUser = async () => {
    await hydrateUser();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        token,
        recentTransactions,
        loading,
        login,
        register,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
