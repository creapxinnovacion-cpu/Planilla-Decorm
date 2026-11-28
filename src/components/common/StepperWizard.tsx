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
  Check,
  ArrowRight,
} from 'lucide-react';

const STEPS: { id: PeriodoEstado; label: string; icon: any }[] = [
  { id: 'Borrador', label: '1. Novedades', icon: FileEdit },
  { id: 'Calculada', label: '2. Calcular', icon: Calculator },
  { id: 'Revisada', label: '3. Revisar', icon: CheckCircle2 },
  { id: 'Aprobada', label: '4. Aprobar', icon: Award },
  { id: 'Pagada', label: '5. Pagar', icon: CreditCard },
  { id: 'Cerrada', label: '6. Boletas / Cerrar', icon: FileText },
];

export const StepperWizard: React.FC<{
  onNavigateToBoletas?: () => void;
  onNavigateToCalculo?: () => void;
}> = ({ onNavigateToBoletas, onNavigateToCalculo }) => {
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

  // Compact, contextual action bar tailored to current step (No jargon, elegant height)
  const renderCompactActionBanner = () => {
    if (!user) return null;

    if (estadoActual === 'Borrador') {
      return (
        <div className="bg-blue-50 border border-blue-200 rounded-lg px-4 py-2.5 flex items-center justify-between text-xs text-blue-900 shadow-2xs">
          <div className="flex items-center space-x-2">
            <span className="font-bold bg-blue-600 text-white px-2 py-0.5 rounded text-[10px] uppercase">
              Paso 1: Novedades
            </span>
            <span className="text-slate-700">
              Registra incidencias quincenales en la grilla. Los cambios se guardan automáticamente.
            </span>
          </div>

          {(user.role === 'finanzas' || user.role === 'owner') && (
            <button
              onClick={() => calcularPlanilla()}
              disabled={isLoading}
              className="bg-decorm-700 hover:bg-decorm-800 text-white font-semibold px-3 py-1.5 rounded-lg flex items-center space-x-1.5 shadow-xs transition-transform active:scale-95 disabled:opacity-50"
            >
              <Calculator className="w-3.5 h-3.5" />
              <span>{isLoading ? 'Calculando...' : 'Calcular Planilla Quincenal'}</span>
              <ArrowRight className="w-3.5 h-3.5 ml-1" />
            </button>
          )}
        </div>
      );
    }

    if (estadoActual === 'Calculada') {
      return (
        <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-2.5 flex items-center justify-between text-xs text-amber-950 shadow-2xs">
          <div className="flex items-center space-x-2">
            <span className="font-bold bg-amber-600 text-white px-2 py-0.5 rounded text-[10px] uppercase">
              Paso 2: Planilla Calculada
            </span>
            <span className="text-slate-700">
              Verifica los totales devengados, deducciones de ley (ISSS/AFP/ISR) y cuadre en cero.
            </span>
          </div>

          {(user.role === 'finanzas' || user.role === 'owner') && (
            <div className="flex items-center space-x-2">
              <button
                onClick={() => cambiarEstado('Revisada')}
                disabled={isLoading}
                className="bg-emerald-700 hover:bg-emerald-800 text-white font-semibold px-3 py-1.5 rounded-lg flex items-center space-x-1.5 shadow-xs transition-transform active:scale-95"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Marcar como Revisada</span>
              </button>
              <button
                onClick={() => cambiarEstado('Borrador', 'Reabierto para corrección de novedades')}
                className="bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 px-2.5 py-1.5 rounded-lg flex items-center space-x-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Volver a Novedades</span>
              </button>
            </div>
          )}
        </div>
      );
    }

    if (estadoActual === 'Revisada') {
      const puedeAprobar = user.role === 'owner' && controles?.aprobacion_permitida;
      return (
        <div className="bg-purple-50 border border-purple-200 rounded-lg px-4 py-2.5 flex items-center justify-between text-xs text-purple-950 shadow-2xs">
          <div className="flex items-center space-x-2">
            <span className="font-bold bg-purple-700 text-white px-2 py-0.5 rounded text-[10px] uppercase">
              Paso 3: Lista para Aprobación
            </span>
            <span className="text-slate-700">
              Al aprobar, la planilla se congela y no se podrá editar sin autorización de Manuel Ruiz.
            </span>
          </div>

          <div className="flex items-center space-x-2">
            {user.role === 'owner' ? (
              <button
                onClick={() => cambiarEstado('Aprobada')}
                disabled={!puedeAprobar || isLoading}
                className="bg-emerald-700 hover:bg-emerald-800 text-white font-bold px-3.5 py-1.5 rounded-lg flex items-center space-x-1.5 shadow-xs transition-transform active:scale-95 disabled:opacity-50"
              >
                <Award className="w-3.5 h-3.5" />
                <span>Aprobar Planilla</span>
              </button>
            ) : (
              <span className="text-purple-800 font-semibold bg-purple-100 px-2.5 py-1 rounded">
                Pendiente de aprobación por Manuel Ruiz Calvio
              </span>
            )}
            {(user.role === 'owner' || user.role === 'finanzas') && (
              <button
                onClick={() => cambiarEstado('Borrador', 'Devuelto para corrección')}
                className="bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 px-2.5 py-1.5 rounded-lg flex items-center space-x-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Devolver a Novedades</span>
              </button>
            )}
          </div>
        </div>
      );
    }

    if (estadoActual === 'Aprobada') {
      return (
        <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-4 py-2.5 flex items-center justify-between text-xs text-emerald-950 shadow-2xs">
          <div className="flex items-center space-x-2">
            <span className="font-bold bg-emerald-600 text-white px-2 py-0.5 rounded text-[10px] uppercase">
              Paso 4: Planilla Aprobada
            </span>
            <span className="text-slate-700">
              Códigos de verificación generados. Emisión de boletas autorizada para todos los roles.
            </span>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={onNavigateToBoletas}
              className="bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-100 font-semibold px-3 py-1.5 rounded-lg flex items-center space-x-1"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Ver Boletas PDF</span>
            </button>
            {(user.role === 'finanzas' || user.role === 'owner') && (
              <button
                onClick={() => cambiarEstado('Pagada')}
                disabled={isLoading}
                className="bg-emerald-700 hover:bg-emerald-800 text-white font-semibold px-3 py-1.5 rounded-lg flex items-center space-x-1.5 shadow-xs"
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>Marcar como Pagada</span>
              </button>
            )}
          </div>
        </div>
      );
    }

    if (estadoActual === 'Pagada') {
      return (
        <div className="bg-teal-50 border border-teal-200 rounded-lg px-4 py-2.5 flex items-center justify-between text-xs text-teal-950 shadow-2xs">
          <div className="flex items-center space-x-2">
            <span className="font-bold bg-teal-700 text-white px-2 py-0.5 rounded text-[10px] uppercase">
              Paso 5: Pago Dispersado
            </span>
            <span className="text-slate-700">
              Pagos bancarios concluidos. Listo para el cierre definitivo de quincena y respaldo en Drive.
            </span>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={onNavigateToBoletas}
              className="bg-white border border-teal-300 text-teal-800 hover:bg-teal-100 font-semibold px-3 py-1.5 rounded-lg flex items-center space-x-1"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Emitir Boletas</span>
            </button>
            {user.role === 'owner' && (
              <button
                onClick={() => cambiarEstado('Cerrada')}
                disabled={isLoading}
                className="bg-slate-900 hover:bg-slate-800 text-white font-semibold px-3 py-1.5 rounded-lg flex items-center space-x-1 shadow-xs"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Cerrar Quincena</span>
              </button>
            )}
          </div>
        </div>
      );
    }

    if (estadoActual === 'Cerrada') {
      return (
        <div className="bg-slate-100 border border-slate-300 rounded-lg px-4 py-2.5 flex items-center justify-between text-xs text-slate-900 shadow-2xs">
          <div className="flex items-center space-x-2">
            <span className="font-bold bg-slate-800 text-white px-2 py-0.5 rounded text-[10px] uppercase">
              Paso 6: Quincena Cerrada
            </span>
            <span className="text-slate-600">
              Período cerrado y respaldado. Puedes descargar boletas y reportes históricos.
            </span>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={onNavigateToBoletas}
              className="bg-white border border-slate-300 text-slate-800 hover:bg-slate-50 font-semibold px-3 py-1.5 rounded-lg flex items-center space-x-1"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Boletas PDF</span>
            </button>
            {user.role === 'owner' && (
              <button
                onClick={() => {
                  const motivo = prompt('Ingrese el motivo obligatorio para reabrir este periodo:');
                  if (motivo) cambiarEstado('Borrador', `Reapertura: ${motivo}`);
                }}
                className="bg-red-50 border border-red-200 text-red-700 hover:bg-red-100 font-medium px-2.5 py-1.5 rounded-lg flex items-center space-x-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reabrir Quincena</span>
              </button>
            )}
          </div>
        </div>
      );
    }

    return null;
  };

  return (
    <div className="space-y-3">
      {/* Stepper Card with Perfectly Centered Connectors */}
      <div className="bg-white px-4 py-4 rounded-xl border border-slate-200 shadow-xs">
        <div className="relative flex items-center justify-between">
          {/* Centered Connector Line across exact center of 40px circles (top-5 = 20px) */}
          <div className="absolute top-5 left-6 right-6 h-0.5 bg-slate-200 -z-0 -translate-y-1/2" />
          <div
            className="absolute top-5 left-6 h-0.5 bg-emerald-500 -z-0 -translate-y-1/2 transition-all duration-300"
            style={{ width: `${Math.min(100, Math.max(0, (currentIndex / (STEPS.length - 1)) * 100))}%` }}
          />

          {STEPS.map((step, idx) => {
            const Icon = step.icon;
            const isCompleted = idx < currentIndex;
            const isCurrent = idx === currentIndex;
            const isClickable = idx <= currentIndex || (idx === currentIndex + 1 && estadoActual === 'Borrador');

            return (
              <div
                key={step.id}
                onClick={() => {
                  if (step.id === 'Borrador') onNavigateToCalculo?.();
                  if (step.id === 'Cerrada' || step.id === 'Aprobada') onNavigateToBoletas?.();
                }}
                className={`relative z-10 flex flex-col items-center group ${
                  isClickable ? 'cursor-pointer' : 'cursor-default'
                }`}
              >
                {/* Circle */}
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold transition-all shadow-xs ${
                    isCompleted
                      ? 'bg-emerald-600 text-white border-2 border-emerald-600'
                      : isCurrent
                      ? 'bg-decorm-700 text-white ring-4 ring-decorm-100 border-2 border-decorm-700'
                      : 'bg-white text-slate-500 border-2 border-slate-300 group-hover:border-slate-400'
                  }`}
                >
                  {isCompleted ? <Check className="w-5 h-5 stroke-[2.5]" /> : <Icon className="w-4 h-4" />}
                </div>

                {/* Label */}
                <span
                  className={`mt-1.5 text-[11px] font-semibold whitespace-nowrap ${
                    isCurrent
                      ? 'text-decorm-800 font-bold'
                      : isCompleted
                      ? 'text-slate-800'
                      : 'text-slate-400 group-hover:text-slate-600'
                  }`}
                >
                  {step.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Contextual Action Banner */}
      {renderCompactActionBanner()}
    </div>
  );
};
