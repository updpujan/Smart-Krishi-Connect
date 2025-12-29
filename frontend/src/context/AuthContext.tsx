import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import api from '../utils/api';
import { User, AuthResponse } from '../types';

interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (data: any, isAdmin?: boolean) => Promise<void>;
  registerOnly: (data: any, isAdmin?: boolean) => Promise<void>;
  logout: () => void;
  isAuthenticated: boolean;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const storedToken = localStorage.getItem('token');
    const storedUser = localStorage.getItem('user');

    if (storedToken && storedUser) {
      setToken(storedToken);
      setUser(JSON.parse(storedUser));
      // Verify token by fetching user data
      fetchUser();
    } else {
      setLoading(false);
    }
  }, []);

  const fetchUser = async () => {
    try {
      const response = await api.get('/auth/me');
      if (response.data.success) {
        setUser(response.data.data);
        localStorage.setItem('user', JSON.stringify(response.data.data));
      }
    } catch (error) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  const login = async (email: string, password: string) => {
    const response = await api.post<AuthResponse>('/auth/login', { email, password });
    if (response.data.success) {
      const { token, ...userData } = response.data.data;
      setToken(token);
      setUser(userData as User);
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(userData));
    } else {
      throw new Error(response.data.message || 'Login failed');
    }
  };

  const register = async (data: any, isAdmin = false) => {
    const endpoint = isAdmin ? '/auth/admin/register' : '/auth/register';
    const response = await api.post<AuthResponse>(endpoint, { ...data, role: isAdmin ? 'admin' : 'user' });
    if (response.data.success) {
      const { token, ...userData } = response.data.data;
      setToken(token);
      setUser(userData as User);
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(userData));
    } else {
      throw new Error(response.data.message || 'Registration failed');
    }
  };

  // Register without auto-login - just saves data and returns success
  const registerOnly = async (data: any, isAdmin = false) => {
    const endpoint = isAdmin ? '/auth/admin/register' : '/auth/register';
    const response = await api.post(endpoint, { ...data, role: isAdmin ? 'admin' : 'user' });
    if (response.data.success) {
      // Don't set token or user - just return success
      return response.data;
    } else {
      throw new Error(response.data.message || 'Registration failed');
    }
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        login,
        register,
        registerOnly,
        logout,
        isAuthenticated: !!token && !!user,
        loading,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

