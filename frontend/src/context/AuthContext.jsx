/*
 * context/AuthContext.jsx - Who is logged in, shared with every component.
 *
 * Stores the JWT and the user in localStorage so a page refresh keeps you
 * logged in. login() calls POST /auth/login, register() calls
 * POST /auth/register (creates a new shop); logout() clears everything.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import client, { setUnauthorizedHandler, tokenStore } from '../api/client.js';
import { useToast } from '../components/Toast.jsx';

const AuthContext = createContext(null);
const USER_KEY = 'user';

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => tokenStore.get());
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem(USER_KEY) || 'null'));
  const navigate = useNavigate();
  const toast = useToast();

  const login = useCallback(async (email, password) => {
    // OAuth2 password flow expects a form body with "username" and "password".
    const form = new URLSearchParams({ username: email, password });
    const { data } = await client.post('/auth/login', form);
    tokenStore.set(data.access_token);
    localStorage.setItem(USER_KEY, JSON.stringify(data.user));
    setToken(data.access_token);
    setUser(data.user);
    return data.user;
  }, []);

  // Sign up: creates a new shop and logs straight into it (the API returns a token).
  const register = useCallback(async (details) => {
    const { data } = await client.post('/auth/register', details);
    tokenStore.set(data.access_token);
    localStorage.setItem(USER_KEY, JSON.stringify(data.user));
    setToken(data.access_token);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(() => {
    tokenStore.clear();
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
  }, []);

  // If any request comes back 401 (expired token), log out and go to login.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      logout();
      toast.error('Your session has expired. Please log in again.');
      navigate('/login', { replace: true });
    });
  }, [logout, navigate, toast]);

  const value = useMemo(
    () => ({ token, user, isAuthenticated: Boolean(token), login, register, logout }),
    [token, user, login, register, logout],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
