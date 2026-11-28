import React, { useState } from 'react';
import { usePayroll } from '../../context/PayrollContext';
import { useAuth } from '../../context/AuthContext';
import { maskDui } from '../../domain/permissions';
import { numeroALetrasUSD } from '../../domain/numberToWords';
import {
  FileText,
  Printer,
  Download,
  CheckCircle,
  Lock,
  Search,
} from 'lucide-react';

export const BoletasView: React.FC = () => {
  const { user } = useAuth();
  const {
    periodoActual,
    periodos,
    calculados,
    empleados,
    marcarBoletaEntregada,
  } = usePayroll();

  const [selectedEmpId, setSelectedEmpId] = useState<string>(calculados[0]?.id_empleado || 'EMP-001');
  const [searchTerm, setSearchTerm] = useState<string>('');

  const currentPeriodoObj = periodos.find((p) => p.periodo === periodoActual);
  const estadoActual = currentPeriodoObj?.estado || 'Borrador';

  // Role validation: Asistente only sees boletas when periodo is Aprobada, Pagada, or Cerrada
  const isAsistente = user?.role === 'asistente';
  const isPeriodoListo = estadoActual === 'Aprobada' || estadoActual === 'Pagada' || estadoActual === 'Cerrada';

  if (isAsistente && !isPeriodoListo) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center shadow-sm max-w-lg mx-auto">
        <Lock className="w-12 h-12 text-amber-500 mx-auto mb-3" />
        <h3 className="text-base font-bold text-slate-900">Boletas no habilitadas aún</h3>
        <p className="text-xs text-slate-500 mt-2">
          De acuerdo a la política de separación de funciones, el rol <span className="font-semibold">Asistente</span> puede
          emitir boletas una vez el periodo ha sido <span className="font-semibold text-emerald-700">Aprobado</span> por
          Dirección General.
        </p>
        <span className="inline-block mt-3 bg-amber-50 text-amber-800 text-xs px-3 py-1 rounded-full font-medium">
          Estado actual: {estadoActual}
        </span>
      </div>
    );
  }

  const selectedCalculo = calculados.find((c) => c.id_empleado === selectedEmpId) || calculados[0];
  const selectedEmp = empleados.find((e) => e.id_empleado === selectedEmpId);

  const filteredList = calculados.filter(
    (c) =>
      c.nombre_completo.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.id_empleado.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handlePrint = () => {
    window.print();
  };

  const handleMarcarEntregada = async (id: string) => {
    await marcarBoletaEntregada(id);
  };

  return (
    <div className="space-y-4">
      {/* Header and Bulk Actions */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center space-x-2">
            <FileText className="w-5 h-5 text-decorm-700" />
            <span>Emisión de Boletas de Pago — Quincena {periodoActual}</span>
          </h2>
          <p className="text-xs text-slate-500">
            Formato oficial Grupo Decorm (Media Carta con línea de corte). Firma de Manuel Ruiz Calvio y código de validación.
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={handlePrint}
            className="inline-flex items-center space-x-1.5 bg-decorm-700 hover:bg-decorm-800 text-white px-3 py-1.5 rounded-lg text-xs font-semibold shadow-sm transition-colors"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Imprimir Boleta / PDF</span>
          </button>
          <button
            onClick={() => alert(`Lote de 20 boletas PDF empaquetado en ZIP para ${periodoActual}`)}
            className="inline-flex items-center space-x-1.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 px-3 py-1.5 rounded-lg text-xs font-semibold shadow-sm"
          >
            <Download className="w-3.5 h-3.5 text-decorm-600" />
            <span>Descargar ZIP (20 Boletas)</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Selector List */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col h-[650px]">
          <div className="p-3 border-b border-slate-200 bg-slate-50">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                placeholder="Buscar colaborador..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:ring-1 focus:ring-decorm-500"
              />
            </div>
          </div>

          <div className="overflow-y-auto divide-y divide-slate-100 flex-1">
            {filteredList.map((c) => {
              const isSelected = c.id_empleado === selectedEmpId;
              return (
                <button
                  key={c.id_empleado}
                  onClick={() => setSelectedEmpId(c.id_empleado)}
                  className={`w-full text-left p-3 flex items-center justify-between text-xs transition-colors ${
                    isSelected ? 'bg-decorm-50 text-decorm-900 font-semibold' : 'hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <div>
                    <div className="font-medium">{c.nombre_completo}</div>
                    <div className="text-[10px] text-slate-400">
                      {c.id_empleado} · {c.centro_costo}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono font-bold text-slate-900">${c.liquido.toFixed(2)}</div>
                    {c.boleta_entregada ? (
                      <span className="text-[10px] text-emerald-600 font-medium flex items-center justify-end space-x-0.5">
                        <CheckCircle className="w-3 h-3" />
                        <span>Firmada</span>
                      </span>
                    ) : (
                      <span className="text-[10px] text-amber-600 font-medium">Pendiente</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Official Boleta Preview Canvas (Media Carta) */}
        <div className="md:col-span-2">
          {selectedCalculo && selectedEmp ? (
            <div className="space-y-3">
              {/* Delivery Status Bar */}
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 flex items-center justify-between text-xs">
                <div className="flex items-center space-x-2">
                  <span className="text-slate-600">Estado de entrega física:</span>
                  {selectedCalculo.boleta_entregada ? (
                    <span className="bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded text-[10px]">
                      Entregada ✓
                    </span>
                  ) : (
                    <span className="bg-amber-100 text-amber-800 font-bold px-2 py-0.5 rounded text-[10px]">
                      Pendiente de firma
                    </span>
                  )}
                </div>

                {!selectedCalculo.boleta_entregada && (
                  <button
                    onClick={() => handleMarcarEntregada(selectedCalculo.id_empleado)}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1 rounded text-xs font-semibold shadow-xs"
                  >
                    Marcar como Entregada / Firmada
                  </button>
                )}
              </div>

              {/* Printable Boleta Document Card */}
              <div
                id="boleta-printable"
                className="bg-white border-2 border-slate-300 rounded-xl p-6 shadow-md text-slate-900 font-sans print:border-none print:shadow-none print:p-0"
              >
                {/* Header */}
                <div className="border-b-2 border-slate-900 pb-3 flex items-start justify-between">
                  <div>
                    <h1 className="text-lg font-black tracking-wider text-slate-950 uppercase">GRUPO DECORM</h1>
                    <p className="text-[11px] font-semibold text-slate-600 uppercase">
                      Industria y Servicios de Madera · El Salvador
                    </p>
                    <p className="text-[10px] text-slate-500">BOLETA DE PAGO DE SALARIOS (RECIBO QUINCENAL)</p>
                  </div>
                  <div className="text-right">
                    <span className="bg-slate-100 border border-slate-300 px-2 py-0.5 rounded text-xs font-mono font-bold text-slate-800">
                      {selectedCalculo.codigo_verificacion}
                    </span>
                    <p className="text-[11px] text-slate-600 font-medium mt-1">
                      Período: <span className="font-bold text-slate-900">{periodoActual}</span>
                    </p>
                    <p className="text-[10px] text-slate-500">
                      Fecha de Pago: {currentPeriodoObj?.fecha_pago || '15/11/2026'}
                    </p>
                  </div>
                </div>

                {/* Employee Meta Details */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2 py-3 border-b border-slate-200 text-xs">
                  <div>
                    <span className="text-[10px] text-slate-500 uppercase">Empleado:</span>
                    <p className="font-bold text-slate-900">{selectedCalculo.nombre_completo}</p>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 uppercase">Código / DUI:</span>
                    <p className="font-mono font-semibold text-slate-800">
                      {selectedCalculo.id_empleado} · {maskDui(selectedEmp.dui)}
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 uppercase">Cargo:</span>
                    <p className="font-semibold text-slate-800">{selectedEmp.cargo}</p>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 uppercase">Taller / Centro:</span>
                    <p className="font-semibold text-slate-800">{selectedCalculo.centro_costo}</p>
                  </div>
                </div>

                {/* Earnings & Deductions Columns */}
                <div className="grid grid-cols-2 gap-4 py-3 text-xs border-b border-slate-200">
                  {/* Devengos */}
                  <div>
                    <h4 className="font-bold text-slate-900 border-b border-slate-200 pb-1 mb-2 uppercase text-[11px] tracking-wider text-decorm-700">
                      I. Ingresos Devengados
                    </h4>
                    <div className="space-y-1.5 font-mono">
                      <div className="flex justify-between">
                        <span className="font-sans text-slate-600">
                          Salario Base Quincenal ({selectedCalculo.dias_pagados} días):
                        </span>
                        <span className="font-semibold">${selectedCalculo.salario_devengado.toFixed(2)}</span>
                      </div>
                      {selectedCalculo.horas_extra_monto > 0 && (
                        <div className="flex justify-between">
                          <span className="font-sans text-slate-600">Horas Extraordinarias:</span>
                          <span className="font-semibold">${selectedCalculo.horas_extra_monto.toFixed(2)}</span>
                        </div>
                      )}
                      {selectedCalculo.comisiones_bonos > 0 && (
                        <div className="flex justify-between">
                          <span className="font-sans text-slate-600">Comisiones / Bonos:</span>
                          <span className="font-semibold">${selectedCalculo.comisiones_bonos.toFixed(2)}</span>
                        </div>
                      )}
                      <div className="flex justify-between pt-1 border-t border-slate-100 font-bold text-slate-900">
                        <span className="font-sans">Total Devengado (Bruto):</span>
                        <span>${selectedCalculo.bruto.toFixed(2)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Descuentos */}
                  <div>
                    <h4 className="font-bold text-slate-900 border-b border-slate-200 pb-1 mb-2 uppercase text-[11px] tracking-wider text-amber-700">
                      II. Descuentos y Retenciones
                    </h4>
                    <div className="space-y-1.5 font-mono">
                      <div className="flex justify-between">
                        <span className="font-sans text-slate-600">ISSS Empleado (3.00%):</span>
                        <span className="font-semibold">${selectedCalculo.isss_emp.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="font-sans text-slate-600">AFP Empleado (7.25%):</span>
                        <span className="font-semibold">${selectedCalculo.afp_emp.toFixed(2)}</span>
                      </div>
                      {selectedCalculo.isr > 0 && (
                        <div className="flex justify-between">
                          <span className="font-sans text-slate-600">Impuesto sobre la Renta (ISR):</span>
                          <span className="font-semibold">${selectedCalculo.isr.toFixed(2)}</span>
                        </div>
                      )}
                      {selectedCalculo.adelantos > 0 && (
                        <div className="flex justify-between">
                          <span className="font-sans text-slate-600">Anticipos / Adelantos:</span>
                          <span className="font-semibold">${selectedCalculo.adelantos.toFixed(2)}</span>
                        </div>
                      )}
                      {selectedCalculo.otros_descuentos > 0 && (
                        <div className="flex justify-between">
                          <span className="font-sans text-slate-600">
                            Otros ({selectedCalculo.concepto_descuento || 'Varios'}):
                          </span>
                          <span className="font-semibold">${selectedCalculo.otros_descuentos.toFixed(2)}</span>
                        </div>
                      )}
                      <div className="flex justify-between pt-1 border-t border-slate-100 font-bold text-amber-800">
                        <span className="font-sans">Total Retenciones:</span>
                        <span>${selectedCalculo.total_descuentos.toFixed(2)}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Net Pay Callout */}
                <div className="my-3 p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                      LÍQUIDO A PAGAR RECIBIDO:
                    </span>
                    <p className="text-xs font-bold text-slate-800 mt-0.5">
                      {numeroALetrasUSD(selectedCalculo.liquido)}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-2xl font-black font-mono text-emerald-700">
                      ${selectedCalculo.liquido.toFixed(2)}
                    </span>
                    <span className="text-[10px] text-slate-400 block font-mono">USD</span>
                  </div>
                </div>

                {/* Legal Signatures */}
                <div className="grid grid-cols-2 gap-12 mt-8 pt-4 border-t border-slate-200 text-center text-xs">
                  <div>
                    <div className="border-b border-slate-400 w-3/4 mx-auto mb-1 h-8"></div>
                    <p className="font-bold text-slate-900">Manuel Ruiz Calvio</p>
                    <p className="text-[10px] text-slate-500">Director General · Patrono</p>
                    <p className="text-[9px] text-slate-400 mt-0.5 font-mono">Firma autorizada</p>
                  </div>
                  <div>
                    <div className="border-b border-slate-400 w-3/4 mx-auto mb-1 h-8"></div>
                    <p className="font-bold text-slate-900">{selectedCalculo.nombre_completo}</p>
                    <p className="text-[10px] text-slate-500">Firma de Recibido Conforme</p>
                    <p className="text-[9px] text-slate-400 mt-0.5 font-mono">DUI: {maskDui(selectedEmp.dui)}</p>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white p-8 rounded-xl border border-slate-200 text-center text-slate-400">
              Selecciona un empleado para previsualizar su boleta.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
