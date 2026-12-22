import { createContext, useContext } from 'react';

// Holds { user, loading, login, register, logout }, provided by AuthProvider
export const AuthContext = createContext(null);

// Any component can call useAuth() to read the logged-in user or log out
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside <AuthProvider>');
  }
  return context;
}