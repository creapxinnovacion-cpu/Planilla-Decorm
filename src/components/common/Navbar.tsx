import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { usePayroll } from '../../context/PayrollContext';
import { UserRole } from '../../types/payroll.types';
import {
  Shield,
  Eye,
  EyeOff,
  LogOut,
  RefreshCw,
  Building2,
  Calendar,
  Settings,
} from 'lucide-react';
import { AppsScriptClient } from '../../services/appsScriptClient';

interface NavbarProps {
  onOpenConfig: () => void;
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onOpenConfig, activeTab, setActiveTab }) => {
  const { user, maskSalaries, toggleMaskSalaries, logout, switchDemoRole } = useAuth();
  const { periodoActual, setPeriodoActual, periodos, refreshAll, isLoading } = usePayroll();

  const handleRoleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    switchDemoRole(e.target.value as UserRole);
  };

  const isMock = AppsScriptClient.isMockMode();

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-40 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo & Brand */}
          <div className="flex items-center space-x-3">
            <div className="bg-decorm-700 text-white p-2 rounded-lg shadow-sm flex items-center justify-center">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-bold text-lg text-slate-900 tracking-tight">GRUPO DECORM</span>
                <span className="bg-blue-100 text-blue-800 text-xs px-2 py-0.5 rounded-full font-semibold">
                  PLANILLA 2026
                </span>
                {isMock ? (
                  <span className="bg-amber-100 text-amber-800 text-[10px] px-2 py-0.5 rounded-full font-medium" title="Apps Script Mock Activo">
                    MODO DEMO
                  </span>
                ) : (
                  <span className="bg-emerald-100 text-emerald-800 text-[10px] px-2 py-0.5 rounded-full font-medium" title="Conectado a Google Apps Script">
                    GOOGLE SHEETS
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500">Nómina Quincenal El Salvador · Aislamiento Sensible</p>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="hidden md:flex space-x-1">
            <button
              onClick={() => setActiveTab('wizard')}
              className={`px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                activeTab === 'wizard' ? 'bg-decorm-50 text-decorm-700' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Ciclo Quincenal
            </button>
            <button
              onClick={() => setActiveTab('empleados')}
              className={`px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                activeTab === 'empleados' ? 'bg-decorm-50 text-decorm-700' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Personal (20)
            </button>
            <button
              onClick={() => setActiveTab('boletas')}
              className={`px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                activeTab === 'boletas' ? 'bg-decorm-50 text-decorm-700' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Boletas PDF
            </button>
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                activeTab === 'dashboard' ? 'bg-decorm-50 text-decorm-700' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Dashboard
            </button>
          </nav>

          {/* Actions & Role Switcher */}
          <div className="flex items-center space-x-3">
            {/* Period Selector */}
            <div className="flex items-center space-x-1 bg-slate-100 rounded-lg p-1 text-xs">
              <Calendar className="w-3.5 h-3.5 text-slate-500 ml-1" />
              <select
                value={periodoActual}
                onChange={(e) => setPeriodoActual(e.target.value)}
                className="bg-transparent border-none text-xs font-semibold text-slate-700 focus:ring-0 cursor-pointer"
              >
                {periodos.map((p) => (
                  <option key={p.periodo} value={p.periodo}>
                    {p.periodo} ({p.estado})
                  </option>
                ))}
              </select>
            </div>

            {/* Privacy Masking Toggle */}
            <button
              onClick={toggleMaskSalaries}
              title={maskSalaries ? 'Mostrar montos' : 'Enmascarar salarios (Modo Privacidad)'}
              className={`p-2 rounded-lg border text-sm flex items-center transition-all ${
                maskSalaries
                  ? 'bg-amber-50 border-amber-200 text-amber-700'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {maskSalaries ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>

            {/* Refresh */}
            <button
              onClick={refreshAll}
              disabled={isLoading}
              title="Sincronizar con Google Sheets"
              className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-decorm-600' : ''}`} />
            </button>

            {/* Role Switcher Pill */}
            <div className="flex items-center space-x-2 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1">
              <Shield className="w-3.5 h-3.5 text-decorm-600" />
              <select
                value={user?.role || 'owner'}
                onChange={handleRoleChange}
                className="bg-transparent border-none text-xs font-semibold text-slate-800 focus:ring-0 cursor-pointer"
              >
                <option value="owner">Manuel (Owner)</option>
                <option value="finanzas">Rocío (Finanzas)</option>
                <option value="asistente">Daniela (Asistente)</option>
                <option value="admin_tech">Cristian (Admin Tech)</option>
              </select>
            </div>

            {/* Config button */}
            <button
              onClick={onOpenConfig}
              title="Configuración de Conexión Apps Script"
              className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            >
              <Settings className="w-4 h-4" />
            </button>

            {/* Logout */}
            <button
              onClick={logout}
              title="Cerrar Sesión"
              className="p-2 rounded-lg border border-red-200 bg-red-50 text-red-600 hover:bg-red-100"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
