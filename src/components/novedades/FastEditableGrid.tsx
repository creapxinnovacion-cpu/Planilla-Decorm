import React, { useState, useMemo } from 'react';
import { usePayroll } from '../../context/PayrollContext';
import { useAuth } from '../../context/AuthContext';
import { NovedadPeriodo } from '../../types/payroll.types';
import { Copy, CheckCircle2, Clock, AlertCircle, Minus, ArrowRight } from 'lucide-react';
import { round2 } from '../../domain/calcEngine';
import { formatCurrency, canRoleViewSalaries } from '../../domain/permissions';
import { getPeriodoAnterior } from '../../domain/periods';

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

export const FastEditableGrid: React.FC = () => {
  const { user } = useAuth();
  const {
    periodoActual,
    periodos,
    empleados,
    novedades,
    upsertNovedad,
    copiarNovedadesAnterior,
    calcularPlanilla,
    isLoading,
  } = usePayroll();

  const currentPeriodoObj = periodos.find((p) => p.periodo === periodoActual);
  const isEditable = currentPeriodoObj?.estado === 'Borrador';

  const [savingStatusMap, setSavingStatusMap] = useState<Record<string, SaveStatus>>({});

  const activos = useMemo(() => empleados.filter((e) => e.estado === 'Activo'), [empleados]);

  // Live calculation of totals for the fixed bottom bar
  const totals = useMemo(() => {
    let totalDevengado = 0;
    let totalDescuentos = 0;

    activos.forEach((emp) => {
      const nov = novedades.find((n) => n.id_empleado === emp.id_empleado);
      const salarioMensual = emp.salario_mensual || 0;
      const dias = nov?.dias_laborados !== undefined ? Number(nov.dias_laborados) : 15;
      const devengado = dias >= 15 ? salarioMensual / 2 : (salarioMensual / 30) * dias;

      const valorHora = salarioMensual / 30 / 8;
      const extras =
        (nov?.horas_extra_diurnas || 0) * valorHora * 2.0 +
        (nov?.horas_extra_nocturnas || 0) * valorHora * 2.5;
      const comisiones = Number(nov?.comisiones_bonos || 0);
      const bruto = devengado + extras + comisiones;

      const isss = Math.min(bruto, 500) * 0.03;
      const afp = bruto * 0.0725;
      const adelantos = Number(nov?.adelantos || 0);
      const otros = Number(nov?.otros_descuentos || 0);

      const descuentos = isss + afp + adelantos + otros;

      totalDevengado += bruto;
      totalDescuentos += descuentos;
    });

    return {
      bruto: round2(totalDevengado),
      descuentos: round2(totalDescuentos),
      liquido: round2(totalDevengado - totalDescuentos),
    };
  }, [activos, novedades]);

  const handleCellBlur = async (idEmpleado: string, field: keyof NovedadPeriodo, value: any) => {
    if (!isEditable) return;

    const existing = novedades.find((n) => n.id_empleado === idEmpleado) || {
      periodo: periodoActual,
      id_empleado: idEmpleado,
      dias_laborados: 15,
      dias_incapacidad: 0,
      dias_permiso: 0,
      dias_ausencia: 0,
      horas_extra_diurnas: 0,
      horas_extra_nocturnas: 0,
      comisiones_bonos: 0,
      adelantos: 0,
      otros_descuentos: 0,
      concepto_descuento: '',
    };

    setSavingStatusMap((prev) => ({ ...prev, [idEmpleado]: 'saving' }));
    const updated = {
      ...existing,
      [field]: typeof value === 'number' ? value : value,
    };

    const ok = await upsertNovedad(updated);
    if (ok) {
      setSavingStatusMap((prev) => ({ ...prev, [idEmpleado]: 'saved' }));
      setTimeout(() => {
        setSavingStatusMap((prev) => ({ ...prev, [idEmpleado]: 'idle' }));
      }, 2500);
    } else {
      setSavingStatusMap((prev) => ({ ...prev, [idEmpleado]: 'error' }));
    }
  };

  const handleCopiarAnterior = async () => {
    if (!window.confirm(`¿Copiar la plantilla base de la quincena anterior hacia ${periodoActual}?`)) {
      return;
    }
    const ant = getPeriodoAnterior(periodoActual);
    await copiarNovedadesAnterior(ant);
  };

  const canSeeSalaries = user ? canRoleViewSalaries(user.role) : false;

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-xs flex flex-col overflow-hidden">
      {/* Header and Toolbar */}
      <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70">
        <div>
          <div className="flex items-center space-x-2">
            <h2 className="text-sm font-bold text-slate-900">Grilla Rápida de Novedades</h2>
            <span className="bg-slate-200 text-slate-700 text-[10px] px-2 py-0.5 rounded font-mono font-bold">
              {activos.length} colaboradores
            </span>
            {isEditable ? (
              <span className="bg-emerald-100 text-emerald-800 text-[10px] px-2 py-0.5 rounded-full font-semibold">
                Captura Habilitada
              </span>
            ) : (
              <span className="bg-slate-200 text-slate-600 text-[10px] px-2 py-0.5 rounded-full font-medium">
                Solo Lectura ({currentPeriodoObj?.estado})
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-500">
            Navega entre celdas con Tab y Enter. Autoguardado con confirmación de estado por fila.
          </p>
        </div>

        {isEditable && (user?.role === 'asistente' || user?.role === 'finanzas') && (
          <button
            onClick={handleCopiarAnterior}
            className="inline-flex items-center space-x-1.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 px-2.5 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors"
          >
            <Copy className="w-3.5 h-3.5 text-decorm-700" />
            <span>Copiar Quincena Anterior</span>
          </button>
        )}
      </div>

      {/* Spreadsheet Density Table Container (Max height with single fluid scroll) */}
      <div className="overflow-x-auto max-h-[520px] relative">
        <table className="min-w-full text-xs text-left border-collapse">
          <thead className="bg-slate-100 text-slate-700 sticky top-0 z-20 font-semibold border-b border-slate-300 shadow-2xs">
            <tr className="h-10">
              {/* Sticky First Column */}
              <th className="py-2 px-3 sticky left-0 z-30 bg-slate-100 min-w-[230px] w-64 border-r border-slate-300">
                Colaborador
              </th>
              <th className="py-2 px-2 text-right w-24">Días lab. (días)</th>
              <th className="py-2 px-2 text-right w-24">Extra diurna (h)</th>
              <th className="py-2 px-2 text-right w-24">Extra noct. (h)</th>
              <th className="py-2 px-2 text-right w-24">Comisiones ($)</th>
              <th className="py-2 px-2 text-right w-24">Adelantos ($)</th>
              <th className="py-2 px-2 text-right w-24">Otros desc. ($)</th>
              <th className="py-2 px-3 min-w-[190px]">Concepto de descuento</th>
              <th className="py-2 px-3 text-center min-w-[125px] w-32">Estado</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200">
            {activos.map((emp) => {
              const nov = novedades.find((n) => n.id_empleado === emp.id_empleado) || {
                periodo: periodoActual,
                id_empleado: emp.id_empleado,
                dias_laborados: 15,
                dias_incapacidad: 0,
                dias_permiso: 0,
                dias_ausencia: 0,
                horas_extra_diurnas: 0,
                horas_extra_nocturnas: 0,
                comisiones_bonos: 0,
                adelantos: 0,
                otros_descuentos: 0,
                concepto_descuento: '',
              };

              const saveStatus = savingStatusMap[emp.id_empleado] || 'idle';
              const hasMissingConcept = nov.otros_descuentos > 0 && !nov.concepto_descuento?.trim();

              return (
                <tr key={emp.id_empleado} className="h-11 hover:bg-blue-50/30 transition-colors">
                  {/* Sticky First Column: Employee Name + compact subtext */}
                  <td className="py-1 px-3 sticky left-0 z-10 bg-white border-r border-slate-200/80 shadow-2xs font-medium">
                    <div className="truncate font-semibold text-slate-900 text-xs" title={emp.nombre_completo}>
                      {emp.nombre_completo}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">
                      {emp.id_empleado} · {emp.cargo} ({emp.centro_costo})
                    </div>
                  </td>

                  {/* Días laborados (días) */}
                  <td className="py-1 px-1 text-right">
                    <input
                      type="number"
                      inputMode="numeric"
                      min="0"
                      max="15"
                      disabled={!isEditable}
                      defaultValue={nov.dias_laborados}
                      aria-label={`Días laborados — ${emp.nombre_completo}`}
                      onBlur={(e) => handleCellBlur(emp.id_empleado, 'dias_laborados', Number(e.target.value))}
                      className={`h-8 w-24 rounded border px-2 text-right tabular-nums text-xs transition-all ${
                        nov.dias_laborados < 15
                          ? 'border-amber-300 bg-amber-50/70 text-amber-900 font-bold'
                          : 'border-transparent bg-transparent text-slate-800'
                      } hover:border-slate-300 hover:bg-slate-50 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500`}
                    />
                  </td>

                  {/* Extra diurna (h) */}
                  <td className="py-1 px-1 text-right">
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      disabled={!isEditable}
                      defaultValue={nov.horas_extra_diurnas || ''}
                      placeholder="—"
                      aria-label={`Horas extra diurnas — ${emp.nombre_completo}`}
                      onBlur={(e) => handleCellBlur(emp.id_empleado, 'horas_extra_diurnas', Number(e.target.value))}
                      className={`h-8 w-24 rounded border px-2 text-right tabular-nums text-xs transition-all ${
                        nov.horas_extra_diurnas > 0
                          ? 'border-blue-300 bg-blue-50/70 text-blue-900 font-bold'
                          : 'border-transparent bg-transparent text-slate-400 placeholder:text-slate-300'
                      } hover:border-slate-300 hover:bg-slate-50 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500`}
                    />
                  </td>

                  {/* Extra nocturna (h) */}
                  <td className="py-1 px-1 text-right">
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      disabled={!isEditable}
                      defaultValue={nov.horas_extra_nocturnas || ''}
                      placeholder="—"
                      aria-label={`Horas extra nocturnas — ${emp.nombre_completo}`}
                      onBlur={(e) => handleCellBlur(emp.id_empleado, 'horas_extra_nocturnas', Number(e.target.value))}
                      className={`h-8 w-24 rounded border px-2 text-right tabular-nums text-xs transition-all ${
                        nov.horas_extra_nocturnas > 0
                          ? 'border-blue-300 bg-blue-50/70 text-blue-900 font-bold'
                          : 'border-transparent bg-transparent text-slate-400 placeholder:text-slate-300'
                      } hover:border-slate-300 hover:bg-slate-50 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500`}
                    />
                  </td>

                  {/* Comisiones ($) */}
                  <td className="py-1 px-1 text-right">
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      disabled={!isEditable}
                      defaultValue={nov.comisiones_bonos || ''}
                      placeholder="—"
                      aria-label={`Comisiones y bonos ($) — ${emp.nombre_completo}`}
                      onBlur={(e) => handleCellBlur(emp.id_empleado, 'comisiones_bonos', Number(e.target.value))}
                      className={`h-8 w-24 rounded border px-2 text-right tabular-nums text-xs transition-all ${
                        nov.comisiones_bonos > 0
                          ? 'border-emerald-300 bg-emerald-50/70 text-emerald-900 font-bold'
                          : 'border-transparent bg-transparent text-slate-400 placeholder:text-slate-300'
                      } hover:border-slate-300 hover:bg-slate-50 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500`}
                    />
                  </td>

                  {/* Adelantos ($) */}
                  <td className="py-1 px-1 text-right">
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      disabled={!isEditable}
                      defaultValue={nov.adelantos || ''}
                      placeholder="—"
                      aria-label={`Adelantos ($) — ${emp.nombre_completo}`}
                      onBlur={(e) => handleCellBlur(emp.id_empleado, 'adelantos', Number(e.target.value))}
                      className={`h-8 w-24 rounded border px-2 text-right tabular-nums text-xs transition-all ${
                        nov.adelantos > 0
                          ? 'border-amber-300 bg-amber-50/70 text-amber-900 font-bold'
                          : 'border-transparent bg-transparent text-slate-400 placeholder:text-slate-300'
                      } hover:border-slate-300 hover:bg-slate-50 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500`}
                    />
                  </td>

                  {/* Otros descuentos ($) */}
                  <td className="py-1 px-1 text-right">
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      disabled={!isEditable}
                      defaultValue={nov.otros_descuentos || ''}
                      placeholder="—"
                      aria-label={`Otros descuentos ($) — ${emp.nombre_completo}`}
                      onBlur={(e) => handleCellBlur(emp.id_empleado, 'otros_descuentos', Number(e.target.value))}
                      className={`h-8 w-24 rounded border px-2 text-right tabular-nums text-xs transition-all ${
                        hasMissingConcept
                          ? 'border-red-400 bg-red-50 text-red-900 font-bold'
                          : nov.otros_descuentos > 0
                          ? 'border-amber-300 bg-amber-50/70 text-amber-900 font-bold'
                          : 'border-transparent bg-transparent text-slate-400 placeholder:text-slate-300'
                      } hover:border-slate-300 hover:bg-slate-50 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500`}
                    />
                  </td>

                  {/* Concepto de descuento */}
                  <td className="py-1 px-2">
                    <input
                      type="text"
                      disabled={!isEditable}
                      defaultValue={nov.concepto_descuento || ''}
                      placeholder={hasMissingConcept ? 'Obligatorio por descuento *' : 'Opcional'}
                      aria-label={`Concepto de descuento — ${emp.nombre_completo}`}
                      onBlur={(e) => handleCellBlur(emp.id_empleado, 'concepto_descuento', e.target.value)}
                      className={`h-8 w-full rounded border px-2 text-xs transition-all ${
                        hasMissingConcept
                          ? 'border-red-400 bg-red-50 text-red-900 placeholder:text-red-500 font-medium'
                          : 'border-transparent bg-transparent text-slate-800 placeholder:text-slate-400'
                      } hover:border-slate-300 hover:bg-slate-50 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500`}
                    />
                  </td>

                  {/* Estado Visible de Guardado (4 Estados con Ícono y Texto) */}
                  <td className="py-1 px-3 text-center whitespace-nowrap">
                    {saveStatus === 'idle' && (
                      <span className="text-slate-400 text-[11px] font-medium flex items-center justify-center space-x-1">
                        <Minus className="w-3 h-3 text-slate-300" />
                        <span>Sin cambios</span>
                      </span>
                    )}
                    {saveStatus === 'saving' && (
                      <span className="text-amber-600 text-[11px] font-semibold flex items-center justify-center space-x-1 animate-pulse">
                        <Clock className="w-3.5 h-3.5 animate-spin" />
                        <span>Guardando…</span>
                      </span>
                    )}
                    {saveStatus === 'saved' && (
                      <span className="text-emerald-700 text-[11px] font-bold flex items-center justify-center space-x-1 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Guardado ✓</span>
                      </span>
                    )}
                    {saveStatus === 'error' && (
                      <span className="text-red-700 text-[11px] font-bold flex items-center justify-center space-x-1 bg-red-50 px-1.5 py-0.5 rounded border border-red-200">
                        <AlertCircle className="w-3.5 h-3.5 text-red-600" />
                        <span>Error (reintentar)</span>
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Fixed Bottom Bar: Totales en Vivo y Acción Principal para Avanzar */}
      <div className="bg-slate-900 text-white px-4 py-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 shadow-md">
        <div className="flex items-center space-x-6 text-xs">
          <div>
            <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Total Bruto Proyectado</span>
            <span className="font-mono font-bold text-sm text-slate-100">
              {formatCurrency(totals.bruto, !canSeeSalaries)}
            </span>
          </div>

          <div>
            <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Total Descuentos Estimados</span>
            <span className="font-mono font-bold text-sm text-amber-400">
              {formatCurrency(totals.descuentos, !canSeeSalaries)}
            </span>
          </div>

          <div className="border-l border-slate-700 pl-6">
            <span className="text-[10px] text-emerald-400 uppercase tracking-wider block font-bold">Líquido a Pagar</span>
            <span className="font-mono font-black text-base text-emerald-400">
              {formatCurrency(totals.liquido, !canSeeSalaries)}
            </span>
          </div>
        </div>

        {isEditable && (user?.role === 'finanzas' || user?.role === 'owner') && (
          <button
            onClick={() => calcularPlanilla()}
            disabled={isLoading}
            className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black px-4 py-2 rounded-lg text-xs flex items-center space-x-2 shadow-sm transition-transform active:scale-95 disabled:opacity-50"
          >
            <span>Continuar a 2. Calcular Planilla</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
};
