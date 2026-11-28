import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { usePayroll } from '../../context/PayrollContext';
import {
  Eye,
  EyeOff,
  LogOut,
  RefreshCw,
  Building2,
  Calendar,
  Settings,
  KeyRound,
  User,
} from 'lucide-react';
import { AppsScriptClient } from '../../services/appsScriptClient';
import { ChangePinModal } from '../auth/ChangePinModal';

interface NavbarProps {
  onOpenConfig: () => void;
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export function formatPeriodoLabel(periodo: string): string {
  // Ej: "2026-11-Q1" -> "1ª quincena nov 2026"
  const match = periodo.match(/^(\d{4})-(\d{2})-Q([12])$/);
  if (!match) return periodo;
  const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const monthIdx = parseInt(match[2], 10) - 1;
  const quincena = match[3] === '1' ? '1ª quincena' : '2ª quincena';
  const mesNombre = meses[monthIdx] || match[2];
  return `${quincena} ${mesNombre} ${match[1]}`;
}

export const Navbar: React.FC<NavbarProps> = ({ onOpenConfig, activeTab, setActiveTab }) => {
  const { user, maskSalaries, toggleMaskSalaries, logout } = useAuth();
  const { periodoActual, setPeriodoActual, periodos, refreshAll, isLoading } = usePayroll();
  const [changePinOpen, setChangePinOpen] = useState<boolean>(false);

  const isMock = AppsScriptClient.isMockMode();
  const currentPeriodoObj = periodos.find((p) => p.periodo === periodoActual);
  const estadoActual = currentPeriodoObj?.estado || 'Borrador';

  // Solo mostrar el primer nombre: Manuel, Rocío, Daniela, Cristian
  const userFirstNames: Record<string, string> = {
    manuel: 'Manuel',
    rocio: 'Rocío',
    daniela: 'Daniela',
    cristian: 'Cristian',
  };
  const displayName = user ? (userFirstNames[user.username.toLowerCase()] || user.nombre.split(' ')[0]) : 'Usuario';
  const canChangePin = user && ['manuel', 'rocio', 'cristian'].includes(user.username.toLowerCase());

  return (
    <>
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 min-h-[64px]">
            {/* Logo & Brand */}
            <div className="flex items-center space-x-3 shrink-0">
              <div className="bg-decorm-700 text-white p-2 rounded-lg shadow-xs flex items-center justify-center shrink-0">
                <Building2 className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center space-x-2 whitespace-nowrap">
                  <span className="font-bold text-base md:text-lg text-slate-900 tracking-tight">GRUPO DECORM</span>
                  <span className="bg-blue-100 text-blue-800 text-[11px] px-2 py-0.5 rounded-full font-semibold">
                    PLANILLA 2026
                  </span>
                  {isMock ? (
                    <span
                      className="bg-amber-100 text-amber-800 text-[10px] px-2 py-0.5 rounded-full font-medium"
                      title="Simulación Local Offline"
                    >
                      MODO DEMO
                    </span>
                  ) : (
                    <span
                      className="bg-emerald-100 text-emerald-800 text-[10px] px-2 py-0.5 rounded-full font-medium"
                      title="Conectado a Google Sheets Apps Script"
                    >
                      GOOGLE SHEETS
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 whitespace-nowrap truncate max-w-[280px] sm:max-w-none">
                  Nómina Quincenal El Salvador · Aislamiento Confidencial
                </p>
              </div>
            </div>

            {/* Navigation Links */}
            <nav className="hidden lg:flex items-center space-x-1 shrink-0">
              <button
                onClick={() => setActiveTab('wizard')}
                className={`px-3 py-2 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
                  activeTab === 'wizard' ? 'bg-decorm-50 text-decorm-700' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Ciclo Quincenal
              </button>
              <button
                onClick={() => setActiveTab('empleados')}
                className={`px-3 py-2 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
                  activeTab === 'empleados' ? 'bg-decorm-50 text-decorm-700' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Personal (20)
              </button>
              <button
                onClick={() => setActiveTab('boletas')}
                className={`px-3 py-2 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
                  activeTab === 'boletas' ? 'bg-decorm-50 text-decorm-700' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Boletas PDF
              </button>
              <button
                onClick={() => setActiveTab('dashboard')}
                className={`px-3 py-2 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
                  activeTab === 'dashboard' ? 'bg-decorm-50 text-decorm-700' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Dashboard
              </button>
            </nav>

            {/* Actions & User State */}
            <div className="flex items-center space-x-2 shrink-0">
              {/* Friendly Period Selector */}
              <div className="flex items-center space-x-1.5 bg-slate-100 rounded-lg px-2 py-1.5 text-xs border border-slate-200">
                <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <select
                  aria-label="Seleccionar quincena"
                  value={periodoActual}
                  onChange={(e) => setPeriodoActual(e.target.value)}
                  className="bg-transparent border-none text-xs font-semibold text-slate-800 focus:ring-0 cursor-pointer pr-1 py-0"
                >
                  {periodos.map((p) => (
                    <option key={p.periodo} value={p.periodo}>
                      {formatPeriodoLabel(p.periodo)}
                    </option>
                  ))}
                </select>
                <span className="bg-slate-200 text-slate-700 text-[10px] px-1.5 py-0.5 rounded font-bold uppercase">
                  {estadoActual}
                </span>
              </div>

              {/* Privacy Masking Toggle */}
              <button
                onClick={toggleMaskSalaries}
                aria-label={maskSalaries ? 'Mostrar montos' : 'Enmascarar salarios para reunión o proyección'}
                title={maskSalaries ? 'Mostrar montos' : 'Enmascarar salarios (Modo Privacidad ••••)'}
                className={`p-2 rounded-lg border text-sm flex items-center transition-all ${
                  maskSalaries
                    ? 'bg-amber-50 border-amber-300 text-amber-700 ring-2 ring-amber-200'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {maskSalaries ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>

              {/* Refresh */}
              <button
                onClick={refreshAll}
                disabled={isLoading}
                aria-label="Sincronizar datos con Google Sheets"
                title="Sincronizar con Google Sheets"
                className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-decorm-600' : ''}`} />
              </button>

              {/* User Badge: Displays Logged-In User Name */}
              <div className="flex items-center space-x-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1">
                <User className="w-3.5 h-3.5 text-decorm-700 shrink-0" />
                <span className="text-xs font-bold text-slate-800 tracking-tight">
                  {displayName}
                </span>

                {canChangePin && (
                  <button
                    onClick={() => setChangePinOpen(true)}
                    title="Cambiar PIN / Contraseña"
                    aria-label="Cambiar PIN"
                    className="ml-1 text-slate-400 hover:text-decorm-700 p-0.5 rounded hover:bg-slate-100 transition-colors"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Config button: Visible solo para roles autorizados (Manuel y Cristian) */}
              {(user?.role === 'owner' || user?.role === 'admin_tech') && (
                <button
                  onClick={onOpenConfig}
                  aria-label="Configuración de conexión Apps Script"
                  title="Configuración de Conexión Apps Script (Técnica)"
                  className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                >
                  <Settings className="w-4 h-4" />
                </button>
              )}

              {/* Cerrar Sesión Button: Programado para desloguear y volver a login */}
              <button
                onClick={logout}
                aria-label="Cerrar Sesión"
                title="Cerrar Sesión y Salir al Login"
                className="p-2 rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-red-600 hover:bg-red-50 hover:border-red-200 transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Modal para Cambio de PIN */}
      <ChangePinModal isOpen={changePinOpen} onClose={() => setChangePinOpen(false)} />
    </>
  );
};
