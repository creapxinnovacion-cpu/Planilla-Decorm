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
  error: string | null;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const DEMO_CREDENTIALS: Record<UserRole, { username: string; pin: string; name: string; title: string }> = {
  owner: { username: 'manuel', pin: '100001', name: 'Manuel Ruiz Calvio', title: 'Director General (Aprobador Final)' },
  finanzas: { username: 'rocio', pin: '200002', name: 'Rocío Maribel Salazar', title: 'Jefa de Finanzas (Cálculo & Pagos)' },
  asistente: { username: 'daniela', pin: '300003', name: 'Daniela Stephanie Flores', title: 'Asistente RRHH (Novedades & Boletas)' },
  admin_tech: { username: 'cristian', pin: '400004', name: 'Cristian Cajul', title: 'Soporte Técnico & Auditoría' },
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserSession | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [maskSalaries, setMaskSalaries] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Inicializar sesión por defecto con 'finanzas' o 'owner' para agilizar desarrollo y testing
  useEffect(() => {
    const initDefaultSession = async () => {
      try {
        const savedToken = AppsScriptClient.getToken();
        if (savedToken) {
          const res = await AppsScriptClient.execute<UserSession>('auth.me');
          if (res.ok && res.data) {
            setUser(res.data);
            setToken(savedToken);
            setIsLoading(false);
            return;
          }
        }
        // Demo login automático por defecto: Manuel (Owner)
        await switchDemoRole('owner');
      } catch (err: any) {
        console.error('Error inicializando sesión:', err);
      } finally {
        setIsLoading(false);
      }
    };
    initDefaultSession();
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
        setUser(data.user);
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
