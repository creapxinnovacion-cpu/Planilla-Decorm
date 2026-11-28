import React, { useState } from 'react';
import { usePayroll } from '../../context/PayrollContext';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency } from '../../domain/permissions';
import {
  ShieldAlert,
  CheckCircle,
  FileSpreadsheet,
  AlertTriangle,
} from 'lucide-react';

export const PlanillaReviewView: React.FC = () => {
  const { user, maskSalaries } = useAuth();
  const { periodoActual, calculados, patronales, controles, resumen } = usePayroll();
  const [tabView, setTabView] = useState<'empleados' | 'patronal'>('empleados');

  const canSeeSalaries = (user?.role === 'owner' || user?.role === 'finanzas') && !maskSalaries;

  if (calculados.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center shadow-sm">
        <FileSpreadsheet className="w-12 h-12 text-slate-400 mx-auto mb-3" />
        <h3 className="text-base font-bold text-slate-800">Planilla aún no calculada</h3>
        <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
          La quincena <span className="font-semibold text-slate-700">{periodoActual}</span> se encuentra en estado inicial.
          Haz clic en &ldquo;Calcular Planilla Quincenal&rdquo; en el asistente superior para ejecutar el motor de cálculo
          en el servidor.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Resumen Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Total Bruto Quincenal
          </span>
          <p className="text-lg font-bold font-mono text-slate-900 mt-0.5">
            {formatCurrency(resumen?.total_bruto, !canSeeSalaries)}
          </p>
          <span className="text-[10px] text-slate-400">Devengado + Horas Extra + Bonos</span>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Total Retenciones Ley
          </span>
          <p className="text-lg font-bold font-mono text-amber-700 mt-0.5">
            {formatCurrency(resumen?.total_descuentos, !canSeeSalaries)}
          </p>
          <span className="text-[10px] text-slate-400">ISSS 3% + AFP 7.25% + ISR + Otros</span>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Líquido a Pagar (Caja)
          </span>
          <p className="text-lg font-bold font-mono text-emerald-600 mt-0.5">
            {formatCurrency(resumen?.total_liquido, !canSeeSalaries)}
          </p>
          <span className="text-[10px] text-slate-400">20 Colaboradores a depositar</span>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Cargas Patronales + Prov.
          </span>
          <p className="text-lg font-bold font-mono text-decorm-700 mt-0.5">
            {formatCurrency(resumen?.total_costo_empresa, !canSeeSalaries)}
          </p>
          <span className="text-[10px] text-slate-400">Costo total de planilla para Grupo Decorm</span>
        </div>
      </div>

      {/* Controles y Cuadre de Nómina */}
      {controles && (
        <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center space-x-2">
              <ShieldAlert className="w-4 h-4 text-decorm-600" />
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Auditoría y Controles Bloqueantes (El Salvador 2026)
              </h4>
            </div>
            {controles.aprobacion_permitida ? (
              <span className="inline-flex items-center space-x-1 text-emerald-700 text-xs font-bold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                <CheckCircle className="w-3.5 h-3.5" />
                <span>Cuadre en Cero ($0.00) · Listo para Aprobación</span>
              </span>
            ) : (
              <span className="inline-flex items-center space-x-1 text-red-700 text-xs font-bold bg-red-50 px-2 py-0.5 rounded border border-red-200">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Bloqueos Detectados</span>
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
            <div className="bg-white p-2 rounded border border-slate-200">
              <span className="text-slate-500">Diferencia de Cuadre:</span>
              <p className="font-mono font-bold text-slate-900 mt-0.5">
                ${controles.cuadre_liquido_cero.toFixed(2)}
              </p>
            </div>
            <div className="bg-white p-2 rounded border border-slate-200">
              <span className="text-slate-500">ISSS Empleado / Patronal:</span>
              <p className="font-mono font-bold text-slate-900 mt-0.5">
                ${controles.total_isss_emp.toFixed(2)} / ${controles.total_isss_pat.toFixed(2)}
              </p>
            </div>
            <div className="bg-white p-2 rounded border border-slate-200">
              <span className="text-slate-500">AFP Empleado / Patronal:</span>
              <p className="font-mono font-bold text-slate-900 mt-0.5">
                ${controles.total_afp_emp.toFixed(2)} / ${controles.total_afp_pat.toFixed(2)}
              </p>
            </div>
            <div className="bg-white p-2 rounded border border-slate-200">
              <span className="text-slate-500">INCAF 1% (≥10 empleados):</span>
              <p className="font-mono font-bold text-slate-900 mt-0.5">
                ${controles.total_incaf_pat.toFixed(2)}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Selector de Pestaña: Detalle Empleados vs Patronal */}
      <div className="flex space-x-2 border-b border-slate-200 pb-2">
        <button
          onClick={() => setTabView('empleados')}
          className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors ${
            tabView === 'empleados'
              ? 'bg-decorm-700 text-white'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          Detalle Empleados (Líquido)
        </button>
        <button
          onClick={() => setTabView('patronal')}
          className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors ${
            tabView === 'patronal'
              ? 'bg-decorm-700 text-white'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          Cargas Patronales y Provisiones
        </button>
      </div>

      {/* Main Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        {tabView === 'empleados' ? (
          <div className="overflow-x-auto">
            <table className="min-w-full text-xs text-left">
              <thead className="bg-slate-100 text-slate-700 uppercase tracking-wider font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">Empleado</th>
                  <th className="py-2.5 px-3">Taller</th>
                  <th className="py-2.5 px-2 text-right">Devengado</th>
                  <th className="py-2.5 px-2 text-right">Extras</th>
                  <th className="py-2.5 px-2 text-right">Comis.</th>
                  <th className="py-2.5 px-2 text-right font-bold">Bruto</th>
                  <th className="py-2.5 px-2 text-right text-amber-700">ISSS 3%</th>
                  <th className="py-2.5 px-2 text-right text-amber-700">AFP 7.25%</th>
                  <th className="py-2.5 px-2 text-right text-amber-700">ISR</th>
                  <th className="py-2.5 px-2 text-right text-amber-700">Otros</th>
                  <th className="py-2.5 px-2 text-right font-bold text-slate-900">Total Desc.</th>
                  <th className="py-2.5 px-3 text-right font-bold text-emerald-700">Líquido</th>
                  <th className="py-2.5 px-3 text-center">Código Verificación</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono">
                {calculados.map((c) => (
                  <tr key={c.llave_periodo_emp} className="hover:bg-slate-50 font-medium">
                    <td className="py-2 px-3 font-sans font-semibold text-slate-900">
                      <div>{c.nombre_completo}</div>
                      <span className="text-[10px] text-slate-400 font-mono">{c.id_empleado}</span>
                    </td>
                    <td className="py-2 px-3 font-sans text-slate-600">{c.centro_costo}</td>
                    <td className="py-2 px-2 text-right">{formatCurrency(c.salario_devengado, !canSeeSalaries)}</td>
                    <td className="py-2 px-2 text-right">{formatCurrency(c.horas_extra_monto, !canSeeSalaries)}</td>
                    <td className="py-2 px-2 text-right">{formatCurrency(c.comisiones_bonos, !canSeeSalaries)}</td>
                    <td className="py-2 px-2 text-right font-bold text-slate-900">
                      {formatCurrency(c.bruto, !canSeeSalaries)}
                    </td>
                    <td className="py-2 px-2 text-right text-amber-700">{formatCurrency(c.isss_emp, !canSeeSalaries)}</td>
                    <td className="py-2 px-2 text-right text-amber-700">{formatCurrency(c.afp_emp, !canSeeSalaries)}</td>
                    <td className="py-2 px-2 text-right text-amber-700">{formatCurrency(c.isr, !canSeeSalaries)}</td>
                    <td className="py-2 px-2 text-right text-amber-700">
                      {formatCurrency(c.otros_descuentos + c.adelantos, !canSeeSalaries)}
                    </td>
                    <td className="py-2 px-2 text-right font-bold text-slate-800">
                      {formatCurrency(c.total_descuentos, !canSeeSalaries)}
                    </td>
                    <td className="py-2 px-3 text-right font-bold text-emerald-700 bg-emerald-50/50">
                      {formatCurrency(c.liquido, !canSeeSalaries)}
                    </td>
                    <td className="py-2 px-3 text-center font-mono text-[11px] text-slate-500">
                      {c.codigo_verificacion}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-xs text-left">
              <thead className="bg-slate-100 text-slate-700 uppercase tracking-wider font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">Empleado</th>
                  <th className="py-2.5 px-3">Taller</th>
                  <th className="py-2.5 px-2 text-right">Bruto</th>
                  <th className="py-2.5 px-2 text-right">ISSS Pat (7.5%)</th>
                  <th className="py-2.5 px-2 text-right">AFP Pat (8.75%)</th>
                  <th className="py-2.5 px-2 text-right">INCAF (1%)</th>
                  <th className="py-2.5 px-2 text-right font-bold text-decorm-800">Total Cargas</th>
                  <th className="py-2.5 px-2 text-right">Aguinaldo</th>
                  <th className="py-2.5 px-2 text-right">Vacaciones</th>
                  <th className="py-2.5 px-2 text-right">Indemniz.</th>
                  <th className="py-2.5 px-3 text-right font-bold text-slate-900">Costo Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono">
                {patronales.map((p) => (
                  <tr key={p.llave_periodo_emp} className="hover:bg-slate-50 font-medium">
                    <td className="py-2 px-3 font-sans font-semibold text-slate-900">
                      <div>{p.nombre_completo}</div>
                      <span className="text-[10px] text-slate-400 font-mono">{p.id_empleado}</span>
                    </td>
                    <td className="py-2 px-3 font-sans text-slate-600">{p.centro_costo}</td>
                    <td className="py-2 px-2 text-right font-bold">{formatCurrency(p.bruto, !canSeeSalaries)}</td>
                    <td className="py-2 px-2 text-right">{formatCurrency(p.isss_pat, !canSeeSalaries)}</td>
                    <td className="py-2 px-2 text-right">{formatCurrency(p.afp_pat, !canSeeSalaries)}</td>
                    <td className="py-2 px-2 text-right">{formatCurrency(p.incaf_pat, !canSeeSalaries)}</td>
                    <td className="py-2 px-2 text-right font-bold text-decorm-800">
                      {formatCurrency(p.total_cargas_pat, !canSeeSalaries)}
                    </td>
                    <td className="py-2 px-2 text-right">{formatCurrency(p.prov_aguinaldo, !canSeeSalaries)}</td>
                    <td className="py-2 px-2 text-right">{formatCurrency(p.prov_vacaciones, !canSeeSalaries)}</td>
                    <td className="py-2 px-2 text-right">{formatCurrency(p.prov_indemnizacion, !canSeeSalaries)}</td>
                    <td className="py-2 px-3 text-right font-bold text-slate-900 bg-slate-50">
                      {formatCurrency(p.costo_total_empresa, !canSeeSalaries)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
