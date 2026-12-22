import { useCallback, useEffect, useState } from 'react';
import api, { tokenStorage, setUnauthorizedHandler } from '../api/client';
import { AuthContext } from './AuthContext';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // Only show "loading" at start if there is a saved token to check
  const [loading, setLoading] = useState(() => Boolean(tokenStorage.get()));

  const logout = useCallback(() => {
    tokenStorage.clear();
    setUser(null);
  }, []);

  // If any API call is rejected with 401 while carrying a token, log out
  useEffect(() => {
    setUnauthorizedHandler(logout);
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  // On page load: if a token is saved, ask the server who it belongs to
  useEffect(() => {
    if (!tokenStorage.get()) return;

    let ignore = false;
    api
      .get('/auth/me')
      .then((res) => {
        if (!ignore) setUser(res.data.data.user);
      })
      .catch(() => {
        if (!ignore) logout(); // expired or invalid token
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [logout]);

  async function login(email, password) {
    const res = await api.post('/auth/login', { email, password });
    tokenStorage.set(res.data.data.token);
    setUser(res.data.data.user);
  }

  async function register(name, email, password) {
    const res = await api.post('/auth/register', { name, email, password });
    tokenStorage.set(res.data.data.token);
    setUser(res.data.data.user);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}