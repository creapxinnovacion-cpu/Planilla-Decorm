import React, { useState } from 'react';
import { usePayroll } from '../../context/PayrollContext';
import { useAuth } from '../../context/AuthContext';
import { NovedadPeriodo } from '../../types/payroll.types';
import { Copy, CheckCircle2, Clock } from 'lucide-react';

export const FastEditableGrid: React.FC = () => {
  const { user } = useAuth();
  const {
    periodoActual,
    periodos,
    empleados,
    novedades,
    upsertNovedad,
    copiarNovedadesAnterior,
  } = usePayroll();

  const currentPeriodoObj = periodos.find((p) => p.periodo === periodoActual);
  const isEditable = currentPeriodoObj?.estado === 'Borrador';

  const [savingId, setSavingId] = useState<string | null>(null);
  const [lastSavedId, setLastSavedId] = useState<string | null>(null);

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

    setSavingId(idEmpleado);
    const updated = {
      ...existing,
      [field]: typeof value === 'number' ? value : value,
    };

    const ok = await upsertNovedad(updated);
    setSavingId(null);
    if (ok) {
      setLastSavedId(idEmpleado);
      setTimeout(() => setLastSavedId(null), 2000);
    }
  };

  const handleCopiarAnterior = async () => {
    if (!window.confirm(`¿Copiar la plantilla de novedades de la quincena anterior hacia ${periodoActual}?`)) {
      return;
    }
    await copiarNovedadesAnterior('2026-10-Q2');
  };

  const activos = empleados.filter((e) => e.estado === 'Activo');

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      {/* Header and Toolbar */}
      <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center space-x-2">
            <span>Grilla Rápida de Novedades ({periodoActual})</span>
            {isEditable ? (
              <span className="bg-blue-100 text-blue-700 text-xs px-2 py-0.5 rounded-full font-medium">
                Edición Habilitada
              </span>
            ) : (
              <span className="bg-amber-100 text-amber-800 text-xs px-2 py-0.5 rounded-full font-medium">
                Solo Lectura ({currentPeriodoObj?.estado})
              </span>
            )}
          </h2>
          <p className="text-xs text-slate-500">
            Navega entre celdas con Tab/Enter. El guardado se ejecuta en servidor automáticamente por fila.
          </p>
        </div>

        {isEditable && (user?.role === 'asistente' || user?.role === 'finanzas') && (
          <button
            onClick={handleCopiarAnterior}
            className="inline-flex items-center space-x-1.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 px-3 py-1.5 rounded-lg text-xs font-semibold shadow-sm transition-colors"
          >
            <Copy className="w-3.5 h-3.5 text-decorm-600" />
            <span>Copiar Quincena Anterior</span>
          </button>
        )}
      </div>

      {/* Table */}
      <div className="overflow-x-auto max-h-[600px]">
        <table className="min-w-full text-xs text-left">
          <thead className="bg-slate-100 text-slate-700 uppercase tracking-wider sticky top-0 z-10 font-semibold border-b border-slate-200">
            <tr>
              <th className="py-2.5 px-3">Empleado</th>
              <th className="py-2.5 px-3">Taller / Cargo</th>
              <th className="py-2.5 px-2 text-center w-20">Días Lab.</th>
              <th className="py-2.5 px-2 text-center w-24">Extra Diurna</th>
              <th className="py-2.5 px-2 text-center w-24">Extra Noct.</th>
              <th className="py-2.5 px-2 text-center w-24">Comisiones</th>
              <th className="py-2.5 px-2 text-center w-24">Adelantos</th>
              <th className="py-2.5 px-2 text-center w-24">Otros Desc.</th>
              <th className="py-2.5 px-3 min-w-[180px]">Concepto Descuento</th>
              <th className="py-2.5 px-2 text-center w-16">Estado</th>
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

              const isSaving = savingId === emp.id_empleado;
              const isSaved = lastSavedId === emp.id_empleado;

              return (
                <tr key={emp.id_empleado} className="hover:bg-blue-50/40 transition-colors">
                  <td className="py-2 px-3 font-semibold text-slate-800">
                    <div>{emp.nombre_completo}</div>
                    <span className="text-[10px] text-slate-400 font-normal">{emp.id_empleado}</span>
                  </td>
                  <td className="py-2 px-3 text-slate-600">
                    <div>{emp.centro_costo}</div>
                    <span className="text-[10px] text-slate-400">{emp.cargo}</span>
                  </td>
                  {/* Dias laborados */}
                  <td className="py-1 px-1 text-center">
                    <input
                      type="number"
                      step="1"
                      min="0"
                      max="15"
                      disabled={!isEditable}
                      defaultValue={nov.dias_laborados}
                      onBlur={(e) => handleCellBlur(emp.id_empleado, 'dias_laborados', Number(e.target.value))}
                      className="w-16 text-center py-1 px-1.5 border border-slate-300 rounded focus:ring-1 focus:ring-decorm-500 focus:border-decorm-500 disabled:bg-slate-100"
                    />
                  </td>
                  {/* Horas extra diurnas */}
                  <td className="py-1 px-1 text-center">
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      disabled={!isEditable}
                      defaultValue={nov.horas_extra_diurnas}
                      onBlur={(e) => handleCellBlur(emp.id_empleado, 'horas_extra_diurnas', Number(e.target.value))}
                      className="w-18 text-center py-1 px-1.5 border border-slate-300 rounded focus:ring-1 focus:ring-decorm-500 focus:border-decorm-500 disabled:bg-slate-100"
                    />
                  </td>
                  {/* Horas extra nocturnas */}
                  <td className="py-1 px-1 text-center">
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      disabled={!isEditable}
                      defaultValue={nov.horas_extra_nocturnas}
                      onBlur={(e) => handleCellBlur(emp.id_empleado, 'horas_extra_nocturnas', Number(e.target.value))}
                      className="w-18 text-center py-1 px-1.5 border border-slate-300 rounded focus:ring-1 focus:ring-decorm-500 focus:border-decorm-500 disabled:bg-slate-100"
                    />
                  </td>
                  {/* Comisiones */}
                  <td className="py-1 px-1 text-center">
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      disabled={!isEditable}
                      defaultValue={nov.comisiones_bonos}
                      onBlur={(e) => handleCellBlur(emp.id_empleado, 'comisiones_bonos', Number(e.target.value))}
                      className="w-20 text-center py-1 px-1.5 border border-slate-300 rounded focus:ring-1 focus:ring-decorm-500 focus:border-decorm-500 disabled:bg-slate-100"
                    />
                  </td>
                  {/* Adelantos */}
                  <td className="py-1 px-1 text-center">
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      disabled={!isEditable}
                      defaultValue={nov.adelantos}
                      onBlur={(e) => handleCellBlur(emp.id_empleado, 'adelantos', Number(e.target.value))}
                      className="w-20 text-center py-1 px-1.5 border border-slate-300 rounded focus:ring-1 focus:ring-decorm-500 focus:border-decorm-500 disabled:bg-slate-100"
                    />
                  </td>
                  {/* Otros descuentos */}
                  <td className="py-1 px-1 text-center">
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      disabled={!isEditable}
                      defaultValue={nov.otros_descuentos}
                      onBlur={(e) => handleCellBlur(emp.id_empleado, 'otros_descuentos', Number(e.target.value))}
                      className={`w-20 text-center py-1 px-1.5 border rounded focus:ring-1 focus:ring-decorm-500 disabled:bg-slate-100 ${
                        nov.otros_descuentos > 0 && !nov.concepto_descuento
                          ? 'border-red-400 bg-red-50 text-red-700'
                          : 'border-slate-300'
                      }`}
                    />
                  </td>
                  {/* Concepto descuento */}
                  <td className="py-1 px-2">
                    <input
                      type="text"
                      disabled={!isEditable}
                      placeholder={nov.otros_descuentos > 0 ? 'Concepto obligatorio *' : 'Opcional'}
                      defaultValue={nov.concepto_descuento || ''}
                      onBlur={(e) => handleCellBlur(emp.id_empleado, 'concepto_descuento', e.target.value)}
                      className={`w-full py-1 px-2 border rounded text-xs focus:ring-1 focus:ring-decorm-500 disabled:bg-slate-100 ${
                        nov.otros_descuentos > 0 && !nov.concepto_descuento
                          ? 'border-red-400 bg-red-50'
                          : 'border-slate-300'
                      }`}
                    />
                  </td>
                  {/* Status Indicator */}
                  <td className="py-1 px-2 text-center">
                    {isSaving && <Clock className="w-4 h-4 text-amber-500 animate-spin mx-auto" />}
                    {isSaved && <CheckCircle2 className="w-4 h-4 text-emerald-600 mx-auto" />}
                    {!isSaving && !isSaved && <span className="text-slate-300 text-xs">✓</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
