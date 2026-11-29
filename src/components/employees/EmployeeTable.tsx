import React, { useState } from 'react';
import { usePayroll } from '../../context/PayrollContext';
import { useAuth } from '../../context/AuthContext';
import { Empleado, CentroCosto, TipoSalario } from '../../types/payroll.types';
import { formatCurrency, maskDui, canRoleViewSalaries } from '../../domain/permissions';
import { Plus, Edit2, UserX, X, CheckCircle2, AlertCircle } from 'lucide-react';

export const EmployeeTable: React.FC = () => {
  const { empleados, crearEmpleado, actualizarEmpleado, darBajaEmpleado, isLoading } = usePayroll();
  const { user } = useAuth();
  const [filterTaller, setFilterTaller] = useState<string>('TODOS');
  const [filterEstado, setFilterEstado] = useState<string>('Activo');
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [editingEmp, setEditingEmp] = useState<Empleado | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ text: string; error?: boolean } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const [formDui, setFormDui] = useState<string>('');

  const userRole = String(user?.role || '').toLowerCase().trim();
  const canSeeSalaries = user ? canRoleViewSalaries(userRole) : false;
  // Daniela (ventas/asistente), Manuel (owner) y Rocío (finanzas) pueden crear y editar
  const canManage = ['owner', 'finanzas', 'ventas', 'asistente'].includes(userRole);
  // Eliminación o baja lógica restringida exclusivamente a Manuel (owner) y Rocío (finanzas)
  const canDelete = userRole === 'owner' || userRole === 'finanzas';

  const filtered = empleados.filter((emp) => {
    if (filterTaller !== 'TODOS' && emp.centro_costo !== filterTaller) return false;
    if (filterEstado !== 'TODOS' && emp.estado !== filterEstado) return false;
    return true;
  });

  const handleOpenCreate = () => {
    setEditingEmp(null);
    setFormDui('');
    setStatusMsg(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (emp: Empleado) => {
    setEditingEmp(emp);
    setFormDui(emp.dui || '');
    setStatusMsg(null);
    setModalOpen(true);
  };

  const handleBaja = async (emp: Empleado) => {
    if (!canDelete) {
      alert('Operación restringida: Solo Manuel (Director General) y Rocío (Finanzas) tienen autorización para dar de baja o eliminar registros.');
      return;
    }
    if (window.confirm(`¿Dar de baja lógica a ${emp.nombre_completo}? El historial se preservará intacto.`)) {
      const ok = await darBajaEmpleado(emp.id_empleado);
      if (ok) {
        setStatusMsg({ text: `Baja procesada correctamente para ${emp.nombre_completo}` });
      } else {
        setStatusMsg({ text: `Error al procesar la baja de ${emp.nombre_completo}`, error: true });
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSubmitting(true);
    setStatusMsg(null);

    const formData = new FormData(e.currentTarget);
    const aplicaIsss = formData.get('aplica_isss') === 'on' ? 'Sí' : 'No';
    const aplicaAfp = formData.get('aplica_afp') === 'on' ? 'Sí' : 'No';
    const rawRenta = (formData.get('aplica_renta') as 'Sí' | 'No' | '10%') || 'Sí';
    const afpVal = aplicaAfp === 'No' ? 'Ninguna' : String(formData.get('afp') || 'Crecer');

    const payload: Partial<Empleado> = {
      nombre_completo: String(formData.get('nombre_completo') || '').trim(),
      dui: String(formData.get('dui') || '').trim(),
      nit: String(formData.get('nit') || '').trim(),
      cargo: String(formData.get('cargo') || '').trim(),
      centro_costo: formData.get('centro_costo') as CentroCosto,
      tipo_salario: 'Mensual' as TipoSalario,
      salario_mensual: Number(formData.get('salario_mensual') || 0),
      afp: afpVal,
      aplica_isss: aplicaIsss as 'Sí' | 'No',
      aplica_afp: aplicaAfp as 'Sí' | 'No',
      aplica_renta: rawRenta,
      banco: String(formData.get('banco') || 'Banco Agrícola').trim(),
      num_cuenta: String(formData.get('num_cuenta') || '').trim(),
      fecha_ingreso: String(formData.get('fecha_ingreso') || new Date().toISOString().split('T')[0]),
    };

    let ok = false;
    if (editingEmp) {
      ok = await actualizarEmpleado({ ...payload, id_empleado: editingEmp.id_empleado });
      if (ok) {
        setStatusMsg({ text: `Empleado "${payload.nombre_completo}" actualizado exitosamente.` });
      } else {
        setStatusMsg({ text: `Error al actualizar empleado.`, error: true });
      }
    } else {
      ok = await crearEmpleado(payload);
      if (ok) {
        setStatusMsg({ text: `Empleado "${payload.nombre_completo}" registrado exitosamente en planilla.` });
      } else {
        setStatusMsg({ text: `Error al registrar nuevo empleado.`, error: true });
      }
    }

    setIsSubmitting(false);
    if (ok) {
      setModalOpen(false);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      {/* Status banner */}
      {statusMsg && (
        <div
          className={`px-4 py-2 text-xs font-semibold flex items-center justify-between border-b ${
            statusMsg.error
              ? 'bg-red-50 text-red-800 border-red-200'
              : 'bg-emerald-50 text-emerald-800 border-emerald-200'
          }`}
        >
          <div className="flex items-center space-x-1.5">
            {statusMsg.error ? <AlertCircle className="w-4 h-4 text-red-600" /> : <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
            <span>{statusMsg.text}</span>
          </div>
          <button onClick={() => setStatusMsg(null)} className="text-slate-400 hover:text-slate-600">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Header and Filters */}
      <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50">
        <div>
          <h2 className="text-base font-bold text-slate-900">Maestro de Personal — Grupo Decorm</h2>
          <p className="text-xs text-slate-500">
            Control de colaboradores por centro de costo y régimen previsional. Baja lógica sin eliminación física.
          </p>
        </div>

        <div className="flex items-center space-x-2">
          {/* Taller Filter */}
          <select
            value={filterTaller}
            onChange={(e) => setFilterTaller(e.target.value)}
            className="text-xs border-slate-300 rounded-lg py-1.5 px-2.5 bg-white text-slate-700 font-medium"
          >
            <option value="TODOS">Todos los Talleres</option>
            <option value="Administración">Administración</option>
            <option value="Taller Central">Taller Central</option>
            <option value="Santa Ana">Santa Ana</option>
            <option value="Sonsonate">Sonsonate</option>
          </select>

          {/* Estado Filter */}
          <select
            value={filterEstado}
            onChange={(e) => setFilterEstado(e.target.value)}
            className="text-xs border-slate-300 rounded-lg py-1.5 px-2.5 bg-white text-slate-700 font-medium"
          >
            <option value="TODOS">Todos los Estados</option>
            <option value="Activo">Solo Activos</option>
            <option value="Inactivo">Inactivos</option>
            <option value="Retirado">Retirados (Baja)</option>
          </select>

          {canManage && (
            <button
              onClick={handleOpenCreate}
              className="inline-flex items-center space-x-1.5 bg-decorm-700 hover:bg-decorm-800 text-white px-3 py-1.5 rounded-lg text-xs font-semibold shadow-sm transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nuevo Empleado</span>
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="min-w-full text-xs text-left">
          <thead className="bg-slate-100 text-slate-700 uppercase tracking-wider font-semibold border-b border-slate-200">
            <tr>
              <th className="py-2.5 px-3">ID</th>
              <th className="py-2.5 px-3">Nombre Completo</th>
              <th className="py-2.5 px-3">DUI</th>
              <th className="py-2.5 px-3">Centro de Costo</th>
              <th className="py-2.5 px-3">Cargo</th>
              <th className="py-2.5 px-3">Régimen / Descuentos</th>
              <th className="py-2.5 px-3 text-right">Salario Mensual</th>
              <th className="py-2.5 px-3 text-center">Estado</th>
              {canManage && <th className="py-2.5 px-3 text-center w-24">Acciones</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {filtered.map((emp) => (
              <tr key={emp.id_empleado} className="hover:bg-slate-50 transition-colors">
                <td className="py-2 px-3 font-mono font-medium text-slate-500">{emp.id_empleado}</td>
                <td className="py-2 px-3 font-semibold text-slate-900">{emp.nombre_completo}</td>
                <td className="py-2 px-3 text-slate-600 font-mono">
                  {canSeeSalaries ? emp.dui : maskDui(emp.dui)}
                </td>
                <td className="py-2 px-3">
                  <span className="bg-slate-100 text-slate-800 px-2 py-0.5 rounded text-[11px] font-medium">
                    {emp.centro_costo}
                  </span>
                </td>
                <td className="py-2 px-3 text-slate-600">{emp.cargo}</td>
                <td className="py-2 px-3 text-slate-600">
                  <div className="flex flex-col space-y-0.5">
                    <span className="font-medium text-slate-800">
                      {emp.aplica_afp === 'No' ? 'Sin AFP' : `AFP: ${emp.afp}`} · ISSS: {emp.aplica_isss || 'Sí'}
                    </span>
                    <span className="text-[10px] text-slate-500">
                      Renta: {emp.aplica_renta === '10%' ? '10% Serv. Prof.' : emp.aplica_renta === 'No' ? 'Exento ($0)' : 'Tabla Ley 2026'}
                    </span>
                  </div>
                </td>
                <td className="py-2 px-3 text-right font-mono font-semibold text-slate-900">
                  {canSeeSalaries ? formatCurrency(emp.salario_mensual) : '$ ••••••'}
                </td>
                <td className="py-2 px-3 text-center">
                  <span
                    className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      emp.estado === 'Activo' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                    }`}
                  >
                    {emp.estado}
                  </span>
                </td>
                {canManage && (
                  <td className="py-2 px-3 text-center space-x-1">
                    <button
                      onClick={() => handleOpenEdit(emp)}
                      title="Editar ficha"
                      className="p-1 rounded text-slate-500 hover:text-decorm-600 hover:bg-slate-100"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    {emp.estado === 'Activo' && canDelete && (
                      <button
                        onClick={() => handleBaja(emp)}
                        title="Baja lógica (Solo Manuel y Rocío)"
                        className="p-1 rounded text-slate-400 hover:text-red-600 hover:bg-red-50"
                      >
                        <UserX className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Modal Crear / Editar */}
      {modalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <h3 className="font-bold text-sm tracking-tight">
                {editingEmp ? `Editar Empleado — ${editingEmp.id_empleado}` : 'Registrar Nuevo Empleado'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-white transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-4 space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Nombre Completo *</label>
                <input
                  name="nombre_completo"
                  defaultValue={editingEmp?.nombre_completo || ''}
                  required
                  maxLength={80}
                  placeholder="ej. Cristian Alejandro Cajul Blanco"
                  onChange={(e) => {
                    e.target.value = e.target.value.replace(/[<>"'`/\\]/g, '').slice(0, 80);
                  }}
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 focus:ring-1 focus:ring-decorm-500 focus:border-decorm-500 bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">DUI (00000000-0) *</label>
                  <input
                    name="dui"
                    value={formDui}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, '').slice(0, 9);
                      if (digits.length > 8) {
                        setFormDui(`${digits.slice(0, 8)}-${digits.slice(8)}`);
                      } else {
                        setFormDui(digits);
                      }
                    }}
                    maxLength={10}
                    inputMode="numeric"
                    placeholder="00000000-0"
                    required
                    className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">NIT</label>
                  <input
                    name="nit"
                    defaultValue={editingEmp?.nit || ''}
                    placeholder="Solo dígitos y guiones"
                    maxLength={17}
                    onChange={(e) => {
                      e.target.value = e.target.value.replace(/[^\d-]/g, '').slice(0, 17);
                    }}
                    className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Centro de Costo</label>
                  <select
                    name="centro_costo"
                    defaultValue={editingEmp?.centro_costo || 'Taller Central'}
                    className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white font-medium"
                  >
                    <option value="Administración">Administración</option>
                    <option value="Taller Central">Taller Central</option>
                    <option value="Santa Ana">Santa Ana</option>
                    <option value="Sonsonate">Sonsonate</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Cargo *</label>
                  <input
                    name="cargo"
                    defaultValue={editingEmp?.cargo || ''}
                    placeholder="ej. Bodega, Operario, Gerente"
                    required
                    maxLength={50}
                    onChange={(e) => {
                      e.target.value = e.target.value.replace(/[<>"'`/\\]/g, '').slice(0, 50);
                    }}
                    className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Salario Mensual (USD) *</label>
                  <input
                    name="salario_mensual"
                    type="number"
                    step="0.01"
                    min="0.01"
                    defaultValue={editingEmp?.salario_mensual || 408.8}
                    required
                    onKeyDown={(e) => {
                      if (['-', '+', 'e', 'E'].includes(e.key)) {
                        e.preventDefault();
                      }
                    }}
                    className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 font-mono font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Institución AFP</label>
                  <select
                    name="afp"
                    defaultValue={editingEmp?.afp || 'Crecer'}
                    className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
                  >
                    <option value="Crecer">Crecer</option>
                    <option value="Confia">Confía</option>
                    <option value="Ninguna">Ninguna (Sin AFP)</option>
                  </select>
                </div>
              </div>

              {/* Sección de Checks de Descuentos y Beneficios de Ley */}
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2.5">
                <div className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center justify-between">
                  <span>Descuentos y Beneficios de Ley</span>
                  <span className="text-[10px] text-slate-500 font-normal">Configuración Tributaria</span>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <label className="flex items-center space-x-2 cursor-pointer bg-white p-2 rounded border border-slate-200 hover:border-slate-300">
                    <input
                      type="checkbox"
                      name="aplica_isss"
                      defaultChecked={editingEmp ? editingEmp.aplica_isss === 'Sí' : true}
                      className="w-4 h-4 text-decorm-700 rounded border-slate-300 focus:ring-decorm-500"
                    />
                    <span className="font-semibold text-slate-800">Aplica ISSS (3%)</span>
                  </label>

                  <label className="flex items-center space-x-2 cursor-pointer bg-white p-2 rounded border border-slate-200 hover:border-slate-300">
                    <input
                      type="checkbox"
                      name="aplica_afp"
                      defaultChecked={editingEmp ? editingEmp.aplica_afp !== 'No' : true}
                      className="w-4 h-4 text-decorm-700 rounded border-slate-300 focus:ring-decorm-500"
                    />
                    <span className="font-semibold text-slate-800">Aplica AFP (7.25%)</span>
                  </label>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Régimen de Renta / Retención ISR
                  </label>
                  <select
                    name="aplica_renta"
                    defaultValue={editingEmp?.aplica_renta || 'Sí'}
                    className="w-full border border-slate-300 rounded px-2.5 py-1.5 bg-white text-slate-800 font-medium"
                  >
                    <option value="Sí">Retención de Ley (Tabla Quincenal ISR 2026)</option>
                    <option value="10%">Retención Fija 10% (Servicios Profesionales / Sin beneficios)</option>
                    <option value="No">Exento / No aplica retención de renta ($0.00)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Banco</label>
                  <input
                    name="banco"
                    defaultValue={editingEmp?.banco || 'Banco Agrícola'}
                    maxLength={40}
                    onChange={(e) => {
                      e.target.value = e.target.value.replace(/[<>"'`/\\]/g, '').slice(0, 40);
                    }}
                    className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Cuenta Bancaria</label>
                  <input
                    name="num_cuenta"
                    defaultValue={editingEmp?.num_cuenta || ''}
                    placeholder="Solo números y guiones"
                    maxLength={30}
                    onChange={(e) => {
                      e.target.value = e.target.value.replace(/[^\d-]/g, '').slice(0, 30);
                    }}
                    className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 font-mono"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end space-x-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || isLoading}
                  className="px-4 py-1.5 rounded-lg bg-decorm-700 hover:bg-decorm-800 text-white font-semibold flex items-center space-x-1.5 disabled:opacity-50"
                >
                  <span>{isSubmitting ? 'Guardando en Sheets...' : 'Guardar Empleado'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
