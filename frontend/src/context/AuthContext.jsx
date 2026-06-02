import React, { createContext, useState, useEffect, useContext } from 'react';
import { io } from 'socket.io-client';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token') || '');
  const [socket, setSocket] = useState(null);
  const [loading, setLoading] = useState(true);

  // Sync token with local storage
  useEffect(() => {
    if (token) {
      localStorage.setItem('token', token);
    } else {
      localStorage.removeItem('token');
      setUser(null);
    }
  }, [token]);

  // Connect / Disconnect socket based on auth state
  useEffect(() => {
    if (token) {
      const backendUrl = import.meta.env.VITE_BACKEND_URL || 'http://localhost:5000';
      const newSocket = io(backendUrl, {
        transports: ['websocket'],
        credentials: true
      });
      
      setSocket(newSocket);

      newSocket.on('connect', () => {
        console.log('🔌 Connected to real-time Pizza server');
      });

      return () => {
        newSocket.close();
        setSocket(null);
      };
    }
  }, [token]);

  // Initial user recovery from token
  useEffect(() => {
    const recoverUser = async () => {
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        // Quick verification check or restore user info from token claims (since it's a demo, we can also store user profile in localStorage for speed, or call verify api)
        const cachedUser = localStorage.getItem('user');
        if (cachedUser) {
          setUser(JSON.parse(cachedUser));
        } else {
          // Fallback if cache cleared
          setToken('');
        }
      } catch (err) {
        setToken('');
      } finally {
        setLoading(false);
      }
    };
    recoverUser();
  }, [token]);

  const login = (jwtToken, userProfile) => {
    localStorage.setItem('user', JSON.stringify(userProfile));
    setToken(jwtToken);
    setUser(userProfile);
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken('');
    setUser(null);
  };

  // Centralized fetch wrapper to handle auth headers automatically
  const apiFetch = async (endpoint, options = {}) => {
    const backendUrl = import.meta.env.VITE_BACKEND_URL || 'http://localhost:5000';
    const url = `${backendUrl}${endpoint}`;
    
    const headers = {
      'Content-Type': 'application/json',
      ...options.headers,
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(url, {
      ...options,
      headers,
    });

    if (response.status === 401) {
      // Auto logout on token expiration
      logout();
      throw new Error('Session expired. Please log in again.');
    }

    return response;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        socket,
        loading,
        login,
        logout,
        apiFetch,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
export default AuthContext;
