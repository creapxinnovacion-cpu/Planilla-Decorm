import React, { useState } from 'react';
import { useAuth, DEMO_CREDENTIALS } from '../../context/AuthContext';
import { UserRole } from '../../types/payroll.types';
import { Building2, Shield, Lock, User, ArrowRight, Eye, EyeOff } from 'lucide-react';

export const LoginView: React.FC = () => {
  const { login, error, clearError, isLoading } = useAuth();
  const [username, setUsername] = useState<string>('manuel');
  const [pin, setPin] = useState<string>('123456');
  const [showPin, setShowPin] = useState<boolean>(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await login(username, pin);
  };

  const handleSelectQuickUser = (role: UserRole) => {
    clearError();
    const cred = DEMO_CREDENTIALS[role];
    setUsername(cred.username);
    setPin('123456');
  };

  return (
    <div className="min-h-screen bg-slate-900 flex flex-col justify-center py-12 sm:px-6 lg:px-8 relative overflow-hidden">
      {/* Background Decor */}
      <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#38bdf8_1px,transparent_1px)] [background-size:16px_16px] pointer-events-none" />

      {/* Header and Logo */}
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center relative z-10">
        <div className="mx-auto w-12 h-12 bg-decorm-700 text-white rounded-xl flex items-center justify-center shadow-lg shadow-decorm-700/30">
          <Building2 className="w-6 h-6" />
        </div>
        <h1 className="mt-4 text-2xl font-black text-white tracking-tight uppercase">GRUPO DECORM</h1>
        <p className="mt-1 text-xs text-slate-400">
          Sistema Planillero 2026 · El Salvador · Acceso Confidencial
        </p>
      </div>

      {/* Main Card */}
      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md relative z-10 px-4 sm:px-0">
        <div className="bg-white py-8 px-6 shadow-2xl rounded-2xl sm:px-8 border border-slate-200">
          <div className="mb-6">
            <h2 className="text-base font-bold text-slate-900">Iniciar Sesión</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Ingresa tus credenciales o selecciona un usuario autorizado.
            </p>
          </div>

          {/* Quick Select User Avatars */}
          <div className="mb-6">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
              Selección Rápida de Colaborador:
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleSelectQuickUser('owner')}
                className={`p-2.5 rounded-lg border text-left text-xs transition-all flex items-center space-x-2 ${
                  username === 'manuel'
                    ? 'border-decorm-700 bg-decorm-50/80 text-decorm-900 ring-2 ring-decorm-200 font-bold'
                    : 'border-slate-200 hover:border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="w-7 h-7 rounded-full bg-slate-800 text-white flex items-center justify-center text-xs font-bold shrink-0">
                  M
                </div>
                <div className="min-w-0">
                  <div className="truncate font-semibold">Manuel</div>
                  <div className="text-[10px] text-slate-400 truncate">Director General</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleSelectQuickUser('finanzas')}
                className={`p-2.5 rounded-lg border text-left text-xs transition-all flex items-center space-x-2 ${
                  username === 'rocio'
                    ? 'border-decorm-700 bg-decorm-50/80 text-decorm-900 ring-2 ring-decorm-200 font-bold'
                    : 'border-slate-200 hover:border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="w-7 h-7 rounded-full bg-emerald-700 text-white flex items-center justify-center text-xs font-bold shrink-0">
                  R
                </div>
                <div className="min-w-0">
                  <div className="truncate font-semibold">Rocío</div>
                  <div className="text-[10px] text-slate-400 truncate">Finanzas</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleSelectQuickUser('asistente')}
                className={`p-2.5 rounded-lg border text-left text-xs transition-all flex items-center space-x-2 ${
                  username === 'daniela'
                    ? 'border-decorm-700 bg-decorm-50/80 text-decorm-900 ring-2 ring-decorm-200 font-bold'
                    : 'border-slate-200 hover:border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="w-7 h-7 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs font-bold shrink-0">
                  D
                </div>
                <div className="min-w-0">
                  <div className="truncate font-semibold">Daniela</div>
                  <div className="text-[10px] text-slate-400 truncate">Ventas / Planilla</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleSelectQuickUser('admin_tech')}
                className={`p-2.5 rounded-lg border text-left text-xs transition-all flex items-center space-x-2 ${
                  username === 'cristian'
                    ? 'border-decorm-700 bg-decorm-50/80 text-decorm-900 ring-2 ring-decorm-200 font-bold'
                    : 'border-slate-200 hover:border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="w-7 h-7 rounded-full bg-purple-700 text-white flex items-center justify-center text-xs font-bold shrink-0">
                  C
                </div>
                <div className="min-w-0">
                  <div className="truncate font-semibold">Cristian</div>
                  <div className="text-[10px] text-slate-400 truncate">Soporte Técnico</div>
                </div>
              </button>
            </div>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Usuario
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  required
                  autoComplete="username"
                  maxLength={25}
                  value={username}
                  onChange={(e) => {
                    const clean = e.target.value.toLowerCase().replace(/[^a-z0-9_.-]/g, '').slice(0, 25);
                    setUsername(clean);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === ' ') e.preventDefault();
                  }}
                  placeholder="ej: manuel, rocio, daniela, cristian"
                  className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-xs focus:ring-1 focus:ring-decorm-500 focus:border-decorm-500 bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                PIN de Acceso (Solo 6 dígitos numéricos)
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type={showPin ? 'text' : 'password'}
                  required
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={6}
                  autoComplete="one-time-code"
                  value={pin}
                  onChange={(e) => {
                    const clean = e.target.value.replace(/\D/g, '').slice(0, 6);
                    setPin(clean);
                  }}
                  onKeyDown={(e) => {
                    if (
                      !/^\d$/.test(e.key) &&
                      !['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Tab', 'Enter'].includes(e.key) &&
                      !e.ctrlKey &&
                      !e.metaKey
                    ) {
                      e.preventDefault();
                    }
                  }}
                  onPaste={(e) => {
                    e.preventDefault();
                    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
                    setPin(pasted);
                  }}
                  placeholder="123456"
                  className="w-full pl-9 pr-10 py-2 border border-slate-300 rounded-lg text-xs font-mono tracking-widest focus:ring-1 focus:ring-decorm-500 focus:border-decorm-500 bg-white"
                />
                <button
                  type="button"
                  onClick={() => setShowPin(!showPin)}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                >
                  {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <span className="block text-[11px] text-slate-400 mt-1 font-mono">
                PIN universal asignado: <strong className="text-slate-700">123456</strong>
              </span>
            </div>

            {error && (
              <div className="p-2.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 font-medium">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-decorm-700 hover:bg-decorm-800 text-white font-bold py-2.5 px-4 rounded-lg text-xs flex items-center justify-center space-x-2 shadow-sm transition-transform active:scale-98 disabled:opacity-50"
            >
              <span>{isLoading ? 'Verificando...' : 'Acceder al Sistema'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Security Footer */}
          <div className="mt-6 pt-4 border-t border-slate-200 flex items-center justify-center text-xs text-slate-500">
            <span className="flex items-center space-x-1.5 text-slate-600 font-medium">
              <Shield className="w-3.5 h-3.5 text-decorm-700" />
              <span>Autenticación Segura · Grupo Decorm 2026</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
