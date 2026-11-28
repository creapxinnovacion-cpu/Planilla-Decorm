import React, { useEffect, useState } from 'react';
import { usePayroll } from '../../context/PayrollContext';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency } from '../../domain/permissions';
import { AppsScriptClient } from '../../services/appsScriptClient';
import { AuditLogEntry } from '../../types/payroll.types';
import {
  TrendingUp,
  Users,
  CreditCard,
  Building,
  Shield,
  FileCheck,
} from 'lucide-react';

export const DashboardView: React.FC = () => {
  const { user, maskSalaries } = useAuth();
  const { periodoActual, periodos, calculados, patronales, resumen, empleados } = usePayroll();
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);

  const canSeeSalaries = (user?.role === 'owner' || user?.role === 'finanzas') && !maskSalaries;

  useEffect(() => {
    if (user?.role === 'admin_tech' || user?.role === 'owner') {
      AppsScriptClient.execute<AuditLogEntry[]>('log.list').then((res) => {
        if (res.ok && res.data) setLogs(res.data);
      });
    }
  }, [user]);

  const currentPeriodoObj = periodos.find((p) => p.periodo === periodoActual);
  const estadoActual = currentPeriodoObj?.estado || 'Borrador';

  // Cost by Centro de Costo (Taller Central, Santa Ana, Sonsonate)
  const costByTaller = ['Taller Central', 'Santa Ana', 'Sonsonate'].map((taller) => {
    const list = calculados.filter((c) => c.centro_costo === taller);
    const patList = patronales.filter((p) => p.centro_costo === taller);
    const totalBruto = list.reduce((a, b) => a + b.bruto, 0);
    const totalLiquido = list.reduce((a, b) => a + b.liquido, 0);
    const totalCostoEmpresa = patList.reduce((a, b) => a + b.costo_total_empresa, 0);
    return {
      taller,
      count: list.length,
      totalBruto,
      totalLiquido,
      totalCostoEmpresa,
    };
  });

  return (
    <div className="space-y-4">
      {/* Role Title */}
      <div className="flex items-center justify-between bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-decorm-700">
            Vista del Dashboard
          </span>
          <h2 className="text-base font-bold text-slate-900">
            {user?.role === 'owner' && 'Resumen Ejecutivo de Nómina — Dirección General'}
            {user?.role === 'finanzas' && 'Control Previsional, Contable y Dispersión Bancaria'}
            {user?.role === 'asistente' && 'Monitoreo Operativo de Novedades y Boletas'}
            {user?.role === 'admin_tech' && 'Consola Técnica y Bitácora de Auditoría (_LOG)'}
          </h2>
          <p className="text-xs text-slate-500">
            Período Activo: <span className="font-semibold text-slate-800">{periodoActual}</span> · Estado:{' '}
            <span className="font-semibold text-decorm-700">{estadoActual}</span>
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Colaboradores Activos</span>
            <Users className="w-4 h-4 text-decorm-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-1">{empleados.filter((e) => e.estado === 'Activo').length}</p>
          <span className="text-[10px] text-slate-400">100% Personal enrolado</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Caja Líquida Requerida</span>
            <CreditCard className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold font-mono text-emerald-600 mt-1">
            {canSeeSalaries ? formatCurrency(resumen?.total_liquido) : '$ ••••••'}
          </p>
          <span className="text-[10px] text-slate-400">Depósito neto a colaboradores</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Cargas Patronales 2026</span>
            <TrendingUp className="w-4 h-4 text-decorm-700" />
          </div>
          <p className="text-2xl font-bold font-mono text-decorm-700 mt-1">
            {canSeeSalaries ? formatCurrency(resumen?.total_cargas_pat) : '$ ••••••'}
          </p>
          <span className="text-[10px] text-slate-400">ISSS (7.5%) + AFP (8.75%) + INCAF (1%)</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Boletas Entregadas</span>
            <FileCheck className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {calculados.filter((c) => c.boleta_entregada).length} / {calculados.length || 20}
          </p>
          <span className="text-[10px] text-slate-400">Firmas físicas registradas</span>
        </div>
      </div>

      {/* Workshop Cost Distribution */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center space-x-2">
          <Building className="w-4 h-4 text-decorm-600" />
          <span>Distribución por Centro de Costo (Talleres Grupo Decorm)</span>
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {costByTaller.map((w) => (
            <div key={w.taller} className="border border-slate-200 rounded-lg p-3 bg-slate-50/50">
              <div className="flex justify-between items-center mb-1">
                <span className="font-bold text-xs text-slate-900">{w.taller}</span>
                <span className="bg-slate-200 text-slate-700 text-[10px] px-2 py-0.5 rounded-full font-medium">
                  {w.count} personas
                </span>
              </div>
              <div className="space-y-1 font-mono text-xs mt-2">
                <div className="flex justify-between text-slate-600">
                  <span className="font-sans">Bruto:</span>
                  <span>{canSeeSalaries ? formatCurrency(w.totalBruto) : '$ ••••••'}</span>
                </div>
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span className="font-sans">Líquido:</span>
                  <span>{canSeeSalaries ? formatCurrency(w.totalLiquido) : '$ ••••••'}</span>
                </div>
                <div className="flex justify-between text-slate-800 font-bold pt-1 border-t border-slate-200">
                  <span className="font-sans">Costo Total:</span>
                  <span>{canSeeSalaries ? formatCurrency(w.totalCostoEmpresa) : '$ ••••••'}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Audit Log (Visible for Admin Tech and Owner) */}
      {(user?.role === 'admin_tech' || user?.role === 'owner') && (
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900 mb-2 flex items-center space-x-2">
            <Shield className="w-4 h-4 text-decorm-600" />
            <span>Bitácora de Auditoría en Tiempo Real (_LOG)</span>
          </h3>
          <p className="text-xs text-slate-500 mb-3">
            Registro inmutable de mutaciones, inicios de sesión y transacciones atómicas.
          </p>
          <div className="overflow-x-auto max-h-60 border border-slate-200 rounded-lg">
            <table className="min-w-full text-xs text-left">
              <thead className="bg-slate-100 text-slate-700 uppercase font-semibold border-b border-slate-200 sticky top-0">
                <tr>
                  <th className="py-2 px-3">Fecha / Hora</th>
                  <th className="py-2 px-3">Usuario</th>
                  <th className="py-2 px-3">Acción</th>
                  <th className="py-2 px-3">Detalle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono">
                {logs.length > 0 ? (
                  logs.slice(0, 15).map((l) => (
                    <tr key={l.log_id} className="hover:bg-slate-50">
                      <td className="py-1.5 px-3 text-slate-500">{new Date(l.timestamp).toLocaleTimeString()}</td>
                      <td className="py-1.5 px-3 font-semibold text-slate-800">{l.user_id}</td>
                      <td className="py-1.5 px-3 text-decorm-700 font-bold">{l.action}</td>
                      <td className="py-1.5 px-3 text-slate-600 truncate max-w-xs">{l.after_json || '-'}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="py-4 text-center text-slate-400 font-sans">
                      Sin registros recientes en bitácora.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
