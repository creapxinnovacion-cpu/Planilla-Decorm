import React, { createContext, useContext, useState, useEffect } from 'react';
import { UserRole, UserSession } from '../types/payroll.types';
import { AppsScriptClient } from '../services/appsScriptClient';

interface AuthContextType {
  user: UserSession | null;
  token: string | null;
  isLoading: boolean;
  maskSalaries: boolean;
  toggleMaskSalaries: () => void;
  login: (username: string, pin: string) => Promise<boolean>;
  logout: () => void;
  switchDemoRole: (role: UserRole) => Promise<void>;
  changePin: (newPin: string) => Promise<{ ok: boolean; error?: string }>;
  error: string | null;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const DEMO_CREDENTIALS: Record<UserRole, { username: string; pin: string; name: string; title: string }> = {
  owner: { username: 'manuel', pin: '123456', name: 'Manuel Ruiz Calvio', title: 'Director General' },
  finanzas: { username: 'rocio', pin: '123456', name: 'Rocío Maribel Salazar', title: 'Jefa de Finanzas' },
  asistente: { username: 'daniela', pin: '123456', name: 'Daniela Stephanie Flores', title: 'Ventas / Planilla' },
  ventas: { username: 'daniela', pin: '123456', name: 'Daniela Stephanie Flores', title: 'Ventas / Planilla' },
  admin_tech: { username: 'cristian', pin: '123456', name: 'Cristian Cajul', title: 'Soporte Técnico' },
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserSession | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [maskSalaries, setMaskSalaries] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const initSession = async () => {
      try {
        const savedToken = AppsScriptClient.getToken();
        if (savedToken) {
          const res = await AppsScriptClient.execute<UserSession>('auth.me');
          if (res.ok && res.data) {
            const normUser: UserSession = {
              ...res.data,
              role: String(res.data.role || '').toLowerCase().trim() as UserRole,
            };
            setUser(normUser);
            setToken(savedToken);
          } else {
            AppsScriptClient.setToken(null);
            setToken(null);
            setUser(null);
          }
        }
      } catch (err: any) {
        console.error('Error restaurando sesión:', err);
        AppsScriptClient.setToken(null);
        setToken(null);
        setUser(null);
      } finally {
        setIsLoading(false);
      }
    };
    initSession();
  }, []);

  const login = async (username: string, pin: string): Promise<boolean> => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await AppsScriptClient.execute('auth.login', { username, pin });
      if (res.ok && res.data) {
        const data = res.data;
        AppsScriptClient.setToken(data.token);
        setToken(data.token);
        const normUser: UserSession = {
          ...data.user,
          role: String(data.user.role || '').toLowerCase().trim() as UserRole,
        };
        setUser(normUser);
        setIsLoading(false);
        return true;
      } else {
        setError(res.error || 'Credenciales inválidas');
        setIsLoading(false);
        return false;
      }
    } catch (err: any) {
      setError(err.message || 'Error de comunicación');
      setIsLoading(false);
      return false;
    }
  };

  const logout = async () => {
    try {
      if (token) {
        await AppsScriptClient.execute('auth.logout');
      }
    } catch (err) {
      console.warn('Logout error', err);
    } finally {
      AppsScriptClient.setToken(null);
      setToken(null);
      setUser(null);
    }
  };

  const switchDemoRole = async (role: UserRole) => {
    const creds = DEMO_CREDENTIALS[role];
    if (creds) {
      await login(creds.username, creds.pin);
    }
  };

  const changePin = async (newPin: string): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await AppsScriptClient.execute('auth.changePin', { newPin });
      if (res.ok) {
        return { ok: true };
      }
      return { ok: false, error: res.error || 'No se pudo actualizar el PIN.' };
    } catch (err: any) {
      return { ok: false, error: err.message || 'Error al cambiar PIN.' };
    }
  };

  const toggleMaskSalaries = () => setMaskSalaries((prev) => !prev);
  const clearError = () => setError(null);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        maskSalaries,
        toggleMaskSalaries,
        login,
        logout,
        switchDemoRole,
        changePin,
        error,
        clearError,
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
