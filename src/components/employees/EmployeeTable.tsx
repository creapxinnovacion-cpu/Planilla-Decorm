import React, { useState } from 'react';
import { usePayroll } from '../../context/PayrollContext';
import { useAuth } from '../../context/AuthContext';
import { Empleado, CentroCosto, TipoSalario } from '../../types/payroll.types';
import { formatCurrency, maskDui } from '../../domain/permissions';
import { Plus, UserX, Edit2, X } from 'lucide-react';

export const EmployeeTable: React.FC = () => {
  const { user, maskSalaries } = useAuth();
  const { empleados, crearEmpleado, actualizarEmpleado, darBajaEmpleado } = usePayroll();

  const [filterTaller, setFilterTaller] = useState<string>('TODOS');
  const [filterEstado, setFilterEstado] = useState<string>('Activo');
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [editingEmp, setEditingEmp] = useState<Empleado | null>(null);

  const canManage = user?.role === 'owner' || user?.role === 'finanzas';
  const canSeeSalaries = (user?.role === 'owner' || user?.role === 'finanzas') && !maskSalaries;

  const filtered = empleados.filter((e) => {
    if (filterTaller !== 'TODOS' && e.centro_costo !== filterTaller) return false;
    if (filterEstado !== 'TODOS' && e.estado !== filterEstado) return false;
    return true;
  });

  const handleOpenCreate = () => {
    setEditingEmp(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (emp: Empleado) => {
    setEditingEmp(emp);
    setModalOpen(true);
  };

  const handleBaja = async (emp: Empleado) => {
    if (user?.role !== 'owner') {
      alert('Solo el Propietario (Manuel Ruiz Calvio) puede dar de baja lógica a un empleado.');
      return;
    }
    if (window.confirm(`¿Dar de baja lógica a ${emp.nombre_completo}? El historial se preservará intacto.`)) {
      await darBajaEmpleado(emp.id_empleado);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const payload: Partial<Empleado> = {
      nombre_completo: String(formData.get('nombre_completo') || '').trim(),
      dui: String(formData.get('dui') || '').trim(),
      nit: String(formData.get('nit') || '').trim(),
      cargo: String(formData.get('cargo') || '').trim(),
      centro_costo: formData.get('centro_costo') as CentroCosto,
      tipo_salario: formData.get('tipo_salario') as TipoSalario,
      salario_mensual: Number(formData.get('salario_mensual') || 0),
      afp: formData.get('afp') as 'Crecer' | 'Confia',
      aplica_isss: formData.get('aplica_isss') as 'Sí' | 'No',
      banco: String(formData.get('banco') || '').trim(),
      num_cuenta: String(formData.get('num_cuenta') || '').trim(),
      fecha_ingreso: String(formData.get('fecha_ingreso') || ''),
    };

    if (editingEmp) {
      await actualizarEmpleado({ ...payload, id_empleado: editingEmp.id_empleado });
    } else {
      await crearEmpleado(payload);
    }
    setModalOpen(false);
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      {/* Header and Filters */}
      <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50">
        <div>
          <h2 className="text-base font-bold text-slate-900">Maestro de Personal — Grupo Decorm</h2>
          <p className="text-xs text-slate-500">
            Control de colaboradores por centro de costo. Baja lógica sin eliminación física de registros.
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
            <option value="Activo">Activos</option>
            <option value="Retirado">Retirados</option>
            <option value="TODOS">Todos los Estados</option>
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
              <th className="py-2.5 px-3">AFP / ISSS</th>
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
                  {emp.afp} · ISSS: {emp.aplica_isss}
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
                    {emp.estado === 'Activo' && user?.role === 'owner' && (
                      <button
                        onClick={() => handleBaja(emp)}
                        title="Baja lógica"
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
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-lg w-full overflow-hidden border border-slate-200">
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-bold text-slate-900 text-sm">
                {editingEmp ? `Editar Empleado (${editingEmp.id_empleado})` : 'Registrar Nuevo Empleado'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-4 space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Nombre Completo *</label>
                <input
                  name="nombre_completo"
                  defaultValue={editingEmp?.nombre_completo || ''}
                  required
                  className="w-full border border-slate-300 rounded px-2.5 py-1.5 focus:ring-1 focus:ring-decorm-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">DUI *</label>
                  <input
                    name="dui"
                    defaultValue={editingEmp?.dui || ''}
                    placeholder="00000000-0"
                    required
                    className="w-full border border-slate-300 rounded px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">NIT</label>
                  <input
                    name="nit"
                    defaultValue={editingEmp?.nit || ''}
                    className="w-full border border-slate-300 rounded px-2.5 py-1.5"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Centro de Costo</label>
                  <select
                    name="centro_costo"
                    defaultValue={editingEmp?.centro_costo || 'Taller Central'}
                    className="w-full border border-slate-300 rounded px-2.5 py-1.5"
                  >
                    <option value="Taller Central">Taller Central</option>
                    <option value="Santa Ana">Santa Ana</option>
                    <option value="Sonsonate">Sonsonate</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Cargo</label>
                  <input
                    name="cargo"
                    defaultValue={editingEmp?.cargo || ''}
                    required
                    className="w-full border border-slate-300 rounded px-2.5 py-1.5"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Salario Mensual (USD) *</label>
                  <input
                    name="salario_mensual"
                    type="number"
                    step="0.01"
                    min="408.80"
                    defaultValue={editingEmp?.salario_mensual || 408.8}
                    required
                    className="w-full border border-slate-300 rounded px-2.5 py-1.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">AFP</label>
                  <select
                    name="afp"
                    defaultValue={editingEmp?.afp || 'Crecer'}
                    className="w-full border border-slate-300 rounded px-2.5 py-1.5"
                  >
                    <option value="Crecer">Crecer</option>
                    <option value="Confia">Confia</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Banco</label>
                  <input
                    name="banco"
                    defaultValue={editingEmp?.banco || 'Banco Agrícola'}
                    className="w-full border border-slate-300 rounded px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Cuenta Bancaria</label>
                  <input
                    name="num_cuenta"
                    defaultValue={editingEmp?.num_cuenta || ''}
                    className="w-full border border-slate-300 rounded px-2.5 py-1.5 font-mono"
                  />
                </div>
              </div>
              <div className="pt-2 flex justify-end space-x-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-3 py-1.5 rounded border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded bg-decorm-700 hover:bg-decorm-800 text-white font-semibold"
                >
                  Guardar Empleado
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
