import React from 'react';
import { usePayroll } from '../../context/PayrollContext';
import { useAuth } from '../../context/AuthContext';
import { PeriodoEstado } from '../../types/payroll.types';
import {
  FileEdit,
  Calculator,
  CheckCircle2,
  Award,
  CreditCard,
  FileText,
  RotateCcw,
} from 'lucide-react';

const STEPS: { id: PeriodoEstado; label: string; icon: any }[] = [
  { id: 'Borrador', label: '1. Novedades', icon: FileEdit },
  { id: 'Calculada', label: '2. Calcular', icon: Calculator },
  { id: 'Revisada', label: '3. Revisar', icon: CheckCircle2 },
  { id: 'Aprobada', label: '4. Aprobar', icon: Award },
  { id: 'Pagada', label: '5. Pagar', icon: CreditCard },
  { id: 'Cerrada', label: '6. Boletas / Cerrar', icon: FileText },
];

export const StepperWizard: React.FC<{ onNavigateToBoletas?: () => void }> = ({ onNavigateToBoletas }) => {
  const { user } = useAuth();
  const {
    periodoActual,
    periodos,
    calcularPlanilla,
    cambiarEstado,
    controles,
    isLoading,
  } = usePayroll();

  const currentPeriodoObj = periodos.find((p) => p.periodo === periodoActual);
  const estadoActual = currentPeriodoObj?.estado || 'Borrador';

  const getStepIndex = (estado: PeriodoEstado) => STEPS.findIndex((s) => s.id === estado);
  const currentIndex = getStepIndex(estadoActual);

  // Render role-specific call to action
  const renderRoleCTA = () => {
    if (!user) return null;

    if (user.role === 'asistente') {
      return (
        <div className="bg-gradient-to-r from-blue-500 to-indigo-600 text-white p-4 rounded-xl shadow-md flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-blue-100">
              Rol: Asistente de RRHH (Daniela)
            </span>
            <h3 className="text-lg font-bold">Captura Quincenal de Novedades</h3>
            <p className="text-sm text-blue-100">
              Ingresa días laborados, horas extras diurnas/nocturnas, comisiones y adelantos en la grilla rápida.
            </p>
          </div>
          {estadoActual === 'Aprobada' || estadoActual === 'Pagada' || estadoActual === 'Cerrada' ? (
            <button
              onClick={onNavigateToBoletas}
              className="bg-white text-blue-700 hover:bg-blue-50 font-semibold px-4 py-2 rounded-lg text-sm flex items-center space-x-2 transition-transform hover:scale-105"
            >
              <FileText className="w-4 h-4" />
              <span>Emitir Boletas PDF</span>
            </button>
          ) : (
            <div className="text-xs bg-blue-700/60 px-3 py-1.5 rounded-lg border border-blue-400/40">
              Período en {estadoActual}
            </div>
          )}
        </div>
      );
    }

    if (user.role === 'finanzas') {
      return (
        <div className="bg-gradient-to-r from-emerald-600 to-teal-700 text-white p-4 rounded-xl shadow-md flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-100">
              Rol: Jefa de Finanzas (Rocío)
            </span>
            <h3 className="text-lg font-bold">Gestión de Cálculo y Dispersión</h3>
            <p className="text-sm text-emerald-100">
              Aplica tasas 2026 en servidor, verifica controles bloqueantes y prepara dispersión.
            </p>
          </div>
          <div className="flex items-center space-x-2">
            {estadoActual === 'Borrador' && (
              <button
                onClick={() => calcularPlanilla()}
                disabled={isLoading}
                className="bg-white text-emerald-700 hover:bg-emerald-50 font-semibold px-4 py-2 rounded-lg text-sm flex items-center space-x-2 shadow-sm transition-transform hover:scale-105 disabled:opacity-50"
              >
                <Calculator className="w-4 h-4" />
                <span>{isLoading ? 'Calculando...' : 'Calcular Planilla Quincenal'}</span>
              </button>
            )}
            {estadoActual === 'Calculada' && (
              <button
                onClick={() => cambiarEstado('Revisada')}
                disabled={isLoading}
                className="bg-white text-teal-800 hover:bg-teal-50 font-semibold px-4 py-2 rounded-lg text-sm flex items-center space-x-2 shadow-sm transition-transform hover:scale-105"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Marcar como Revisada</span>
              </button>
            )}
            {estadoActual === 'Aprobada' && (
              <button
                onClick={() => cambiarEstado('Pagada')}
                disabled={isLoading}
                className="bg-white text-teal-800 hover:bg-teal-50 font-semibold px-4 py-2 rounded-lg text-sm flex items-center space-x-2 shadow-sm transition-transform hover:scale-105"
              >
                <CreditCard className="w-4 h-4" />
                <span>Marcar como Pagada</span>
              </button>
            )}
            {estadoActual !== 'Borrador' && estadoActual !== 'Cerrada' && (
              <button
                onClick={() => cambiarEstado('Borrador', 'Devuelto por Finanzas')}
                disabled={isLoading}
                className="bg-emerald-800/80 hover:bg-emerald-900 text-white font-medium px-3 py-2 rounded-lg text-xs flex items-center space-x-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Devolver a Borrador</span>
              </button>
            )}
          </div>
        </div>
      );
    }

    if (user.role === 'owner') {
      const puedeAprobar = estadoActual === 'Revisada' && controles?.aprobacion_permitida;
      return (
        <div className="bg-gradient-to-r from-slate-900 to-decorm-900 text-white p-4 rounded-xl shadow-md flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-amber-400">
              Rol: Director General (Manuel Ruiz)
            </span>
            <h3 className="text-lg font-bold">Autorización Ejecutiva de Nómina</h3>
            <p className="text-sm text-slate-300">
              Aprobación final con congelamiento de snapshot inmutable y firma digital de boletas.
            </p>
          </div>
          <div className="flex items-center space-x-2">
            {estadoActual === 'Revisada' && (
              <button
                onClick={() => cambiarEstado('Aprobada')}
                disabled={!puedeAprobar || isLoading}
                className="bg-amber-400 text-slate-950 hover:bg-amber-300 font-bold px-5 py-2.5 rounded-lg text-sm flex items-center space-x-2 shadow-md transition-transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Award className="w-4 h-4" />
                <span>Aprobar Planilla</span>
              </button>
            )}
            {estadoActual === 'Pagada' && (
              <button
                onClick={() => cambiarEstado('Cerrada')}
                disabled={isLoading}
                className="bg-emerald-500 text-white hover:bg-emerald-600 font-bold px-4 py-2 rounded-lg text-sm flex items-center space-x-2 shadow-sm"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Cerrar Quincena</span>
              </button>
            )}
            {(estadoActual === 'Revisada' || estadoActual === 'Aprobada') && (
              <button
                onClick={() => cambiarEstado('Borrador', 'Devuelto por Manuel Ruiz Calvio')}
                disabled={isLoading}
                className="bg-red-500/80 hover:bg-red-600 text-white font-medium px-3 py-2 rounded-lg text-xs flex items-center space-x-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Devolver con Comentario</span>
              </button>
            )}
          </div>
        </div>
      );
    }

    return null;
  };

  return (
    <div className="space-y-4">
      {/* Role CTA Banner */}
      {renderRoleCTA()}

      {/* Stepper Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex items-center justify-between">
          {STEPS.map((step, idx) => {
            const Icon = step.icon;
            const isCompleted = idx < currentIndex;
            const isCurrent = idx === currentIndex;

            return (
              <div key={step.id} className="flex-1 flex items-center">
                <div className="flex flex-col items-center flex-1">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold transition-colors ${
                      isCompleted
                        ? 'bg-emerald-100 text-emerald-700 border-2 border-emerald-500'
                        : isCurrent
                        ? 'bg-decorm-600 text-white shadow-md ring-4 ring-decorm-100'
                        : 'bg-slate-100 text-slate-400 border border-slate-200'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <span
                    className={`mt-2 text-xs font-semibold ${
                      isCurrent ? 'text-decorm-700' : isCompleted ? 'text-slate-800' : 'text-slate-400'
                    }`}
                  >
                    {step.label}
                  </span>
                </div>
                {idx < STEPS.length - 1 && (
                  <div
                    className={`h-0.5 flex-1 transition-colors ${
                      idx < currentIndex ? 'bg-emerald-400' : 'bg-slate-200'
                    }`}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
