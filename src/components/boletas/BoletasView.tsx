import React, { useState, useMemo } from 'react';
import { usePayroll } from '../../context/PayrollContext';
import { useAuth } from '../../context/AuthContext';
import { maskDui } from '../../domain/permissions';
import { numeroALetrasUSD } from '../../domain/numberToWords';
import { PayrollCalcEngine, DEFAULT_CONFIG_2026_SV } from '../../domain/calcEngine';
import {
  FileText,
  Printer,
  Download,
  CheckCircle,
  Search,
  Check,
  Calculator,
  UserCheck,
} from 'lucide-react';

export const BoletasView: React.FC = () => {
  const { user } = useAuth();
  const {
    periodoActual,
    periodos,
    calculados,
    empleados,
    novedades,
    marcarBoletaEntregada,
    calcularPlanilla,
    isLoading,
  } = usePayroll();

  const currentPeriodoObj = periodos.find((p) => p.periodo === periodoActual);
  const estadoActual = currentPeriodoObj?.estado || 'Borrador';
  const fechaPago = currentPeriodoObj?.fecha_pago || '2026-11-15';

  const [selectedEmpId, setSelectedEmpId] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [downloadSuccess, setDownloadSuccess] = useState<boolean>(false);

  const activos = useMemo(() => empleados.filter((e) => e.estado === 'Activo'), [empleados]);

  // Set initial selected employee once employees are loaded
  const effectiveEmpId = selectedEmpId || activos[0]?.id_empleado || 'EMP-001';

  // Build complete list of boletas: if snapshot exists in `calculados`, use it;
  // otherwise generate Live Estimate from CalcEngine based on current novedades!
  const boletasList = useMemo(() => {
    return activos.map((emp) => {
      const existingCalc = calculados.find((c) => c.id_empleado === emp.id_empleado);
      if (existingCalc) {
        return {
          emp,
          calculo: existingCalc,
          isOfficialSnapshot: true,
        };
      }

      // Compute on-the-fly estimated boleta from CalcEngine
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

      const res = PayrollCalcEngine.calcularEmpleado(
        emp,
        nov,
        DEFAULT_CONFIG_2026_SV,
        activos.length,
        fechaPago
      );

      return {
        emp,
        calculo: res.calculo,
        isOfficialSnapshot: false,
      };
    });
  }, [activos, calculados, novedades, periodoActual, fechaPago]);

  const filteredBoletas = useMemo(() => {
    if (!searchTerm.trim()) return boletasList;
    const term = searchTerm.toLowerCase().trim();
    return boletasList.filter(
      (b) =>
        b.emp.nombre_completo.toLowerCase().includes(term) ||
        b.emp.id_empleado.toLowerCase().includes(term) ||
        b.emp.cargo.toLowerCase().includes(term) ||
        b.emp.centro_costo.toLowerCase().includes(term)
    );
  }, [boletasList, searchTerm]);

  const activeBoleta = useMemo(() => {
    return boletasList.find((b) => b.emp.id_empleado === effectiveEmpId) || boletasList[0];
  }, [boletasList, effectiveEmpId]);

  const handlePrint = () => {
    window.print();
  };

  const handleMarcarEntregada = async (id: string) => {
    await marcarBoletaEntregada(id);
  };

  const handleDownloadBatch = () => {
    // Generate text receipt export for the batch
    const receipts = boletasList.map((b) => ({
      codigo: b.calculo.codigo_verificacion,
      periodo: periodoActual,
      empleado: b.emp.nombre_completo,
      dui: maskDui(b.emp.dui),
      cargo: b.emp.cargo,
      taller: b.emp.centro_costo,
      bruto: `$${b.calculo.bruto.toFixed(2)}`,
      liquido: `$${b.calculo.liquido.toFixed(2)}`,
      liquido_letras: numeroALetrasUSD(b.calculo.liquido),
      descuentos: {
        isss: `$${b.calculo.isss_emp.toFixed(2)}`,
        afp: `$${b.calculo.afp_emp.toFixed(2)}`,
        isr: `$${b.calculo.isr.toFixed(2)}`,
        adelantos: `$${b.calculo.adelantos.toFixed(2)}`,
        otros: `$${b.calculo.otros_descuentos.toFixed(2)}`,
      },
    }));

    const blob = new Blob([JSON.stringify({ lote: periodoActual, boletas: receipts }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `BOLETAS_DECORM_${periodoActual}.json`;
    a.click();
    URL.revokeObjectURL(url);

    setDownloadSuccess(true);
    setTimeout(() => setDownloadSuccess(false), 3000);
  };

  return (
    <div className="space-y-4">
      {/* Header and Bulk Actions */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center space-x-2">
            <FileText className="w-5 h-5 text-decorm-700" />
            <h2 className="text-base font-bold text-slate-900">
              Emisión de Boletas de Pago — Quincena {periodoActual}
            </h2>
            <span className="bg-slate-100 text-slate-700 text-xs px-2 py-0.5 rounded font-mono font-bold">
              {boletasList.length} boletas listas
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Formato oficial Grupo Decorm (Media Carta con línea de corte). Certificación legal y código de validación.
          </p>
        </div>

        <div className="flex items-center space-x-2">
          {estadoActual === 'Borrador' && (user?.role === 'finanzas' || user?.role === 'owner') && (
            <button
              onClick={() => calcularPlanilla()}
              disabled={isLoading}
              className="inline-flex items-center space-x-1.5 bg-blue-50 border border-blue-200 hover:bg-blue-100 text-blue-800 px-3 py-1.5 rounded-lg text-xs font-semibold shadow-2xs transition-colors"
            >
              <Calculator className="w-3.5 h-3.5 text-blue-700" />
              <span>Calcular Oficial</span>
            </button>
          )}

          <button
            onClick={handlePrint}
            className="inline-flex items-center space-x-1.5 bg-decorm-700 hover:bg-decorm-800 text-white px-3 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Imprimir Boleta Actual</span>
          </button>

          <button
            onClick={handleDownloadBatch}
            className="inline-flex items-center space-x-1.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 px-3 py-1.5 rounded-lg text-xs font-semibold shadow-xs"
          >
            {downloadSuccess ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-emerald-700">Lote Descargado ✓</span>
              </>
            ) : (
              <>
                <Download className="w-3.5 h-3.5 text-decorm-700" />
                <span>Descargar Lote Completo</span>
              </>
            )}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Left Column: Search & Employee Selector (NEVER EMPTY) */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden flex flex-col h-[650px]">
          <div className="p-3 border-b border-slate-200 bg-slate-50">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                placeholder="Buscar por nombre, ID o taller..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:ring-1 focus:ring-decorm-500 focus:border-decorm-500 bg-white"
              />
            </div>
            <div className="flex justify-between items-center text-[10px] text-slate-500 mt-2 px-0.5">
              <span>Mostrando {filteredBoletas.length} colaboradores</span>
              <span>{filteredBoletas.filter((b) => b.calculo.boleta_entregada).length} entregadas</span>
            </div>
          </div>

          <div className="overflow-y-auto divide-y divide-slate-100 flex-1">
            {filteredBoletas.map(({ emp, calculo, isOfficialSnapshot }) => {
              const isSelected = emp.id_empleado === activeBoleta?.emp.id_empleado;
              return (
                <button
                  key={emp.id_empleado}
                  onClick={() => setSelectedEmpId(emp.id_empleado)}
                  className={`w-full text-left p-3 flex items-center justify-between text-xs transition-colors ${
                    isSelected
                      ? 'bg-decorm-50 text-decorm-900 font-semibold border-l-4 border-decorm-700'
                      : 'hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <div className="min-w-0 pr-2">
                    <div className="font-semibold text-slate-900 truncate">{emp.nombre_completo}</div>
                    <div className="text-[10px] text-slate-400 truncate">
                      {emp.id_empleado} · {emp.cargo}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="font-mono font-bold text-slate-900">${calculo.liquido.toFixed(2)}</div>
                    <div className="flex items-center justify-end space-x-1 mt-0.5">
                      {calculo.boleta_entregada ? (
                        <span className="text-[10px] text-emerald-600 font-semibold flex items-center space-x-0.5">
                          <CheckCircle className="w-3 h-3" />
                          <span>Entregada</span>
                        </span>
                      ) : isOfficialSnapshot ? (
                        <span className="text-[10px] text-blue-600 font-medium">Oficial</span>
                      ) : (
                        <span className="text-[10px] text-amber-600 font-medium">Estimada</span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}

            {filteredBoletas.length === 0 && (
              <div className="p-8 text-center text-slate-400 text-xs">
                No se encontraron colaboradores para &ldquo;{searchTerm}&rdquo;.
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Official Media Carta Boleta Document */}
        <div className="lg:col-span-2">
          {activeBoleta ? (
            <div className="space-y-3">
              {/* Status and Action Ribbon */}
              <div className="bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5 flex items-center justify-between text-xs">
                <div className="flex items-center space-x-2">
                  <span className="text-slate-600">Estado de la boleta:</span>
                  {activeBoleta.isOfficialSnapshot ? (
                    <span className="bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded text-[10px]">
                      Snapshot Oficial Aprobado ✓
                    </span>
                  ) : (
                    <span className="bg-amber-100 text-amber-800 font-bold px-2 py-0.5 rounded text-[10px]">
                      Cálculo en Vivo (Borrador)
                    </span>
                  )}

                  {activeBoleta.calculo.boleta_entregada ? (
                    <span className="bg-blue-100 text-blue-800 font-semibold px-2 py-0.5 rounded text-[10px] flex items-center space-x-1">
                      <UserCheck className="w-3 h-3" />
                      <span>Firmada físicamente</span>
                    </span>
                  ) : (
                    <span className="text-slate-400 text-[10px]">Pendiente de firma física</span>
                  )}
                </div>

                {!activeBoleta.calculo.boleta_entregada && (
                  <button
                    onClick={() => handleMarcarEntregada(activeBoleta.emp.id_empleado)}
                    className="bg-emerald-700 hover:bg-emerald-800 text-white px-2.5 py-1 rounded text-xs font-semibold shadow-2xs transition-colors"
                  >
                    Marcar como Entregada / Firmada
                  </button>
                )}
              </div>

              {/* Printable Boleta Document Card (Official Media Carta Form) */}
              <div
                id="boleta-printable"
                className="bg-white border-2 border-slate-300 rounded-xl p-6 shadow-sm text-slate-900 font-sans print:border-none print:shadow-none print:p-0"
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
                      {activeBoleta.calculo.codigo_verificacion}
                    </span>
                    <p className="text-[11px] text-slate-600 font-medium mt-1">
                      Período: <span className="font-bold text-slate-900">{periodoActual}</span>
                    </p>
                    <p className="text-[10px] text-slate-500">Fecha de Pago: {fechaPago}</p>
                  </div>
                </div>

                {/* Employee Meta Details */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2 py-3 border-b border-slate-200 text-xs">
                  <div>
                    <span className="text-[10px] text-slate-500 uppercase">Colaborador:</span>
                    <p className="font-bold text-slate-900">{activeBoleta.emp.nombre_completo}</p>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 uppercase">Código / DUI:</span>
                    <p className="font-mono font-semibold text-slate-800">
                      {activeBoleta.emp.id_empleado} · {maskDui(activeBoleta.emp.dui)}
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 uppercase">Cargo:</span>
                    <p className="font-semibold text-slate-800">{activeBoleta.emp.cargo}</p>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 uppercase">Taller / Centro:</span>
                    <p className="font-semibold text-slate-800">{activeBoleta.emp.centro_costo}</p>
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
                          Salario Base Quincenal ({activeBoleta.calculo.dias_pagados} días):
                        </span>
                        <span className="font-semibold">${activeBoleta.calculo.salario_devengado.toFixed(2)}</span>
                      </div>
                      {activeBoleta.calculo.horas_extra_monto > 0 && (
                        <div className="flex justify-between">
                          <span className="font-sans text-slate-600">Horas Extraordinarias:</span>
                          <span className="font-semibold">${activeBoleta.calculo.horas_extra_monto.toFixed(2)}</span>
                        </div>
                      )}
                      {activeBoleta.calculo.comisiones_bonos > 0 && (
                        <div className="flex justify-between">
                          <span className="font-sans text-slate-600">Comisiones / Bonos:</span>
                          <span className="font-semibold">${activeBoleta.calculo.comisiones_bonos.toFixed(2)}</span>
                        </div>
                      )}
                      <div className="flex justify-between pt-1 border-t border-slate-100 font-bold text-slate-900">
                        <span className="font-sans">Total Devengado (Bruto):</span>
                        <span>${activeBoleta.calculo.bruto.toFixed(2)}</span>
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
                        <span className="font-semibold">${activeBoleta.calculo.isss_emp.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="font-sans text-slate-600">AFP Empleado (7.25%):</span>
                        <span className="font-semibold">${activeBoleta.calculo.afp_emp.toFixed(2)}</span>
                      </div>
                      {activeBoleta.calculo.isr > 0 && (
                        <div className="flex justify-between">
                          <span className="font-sans text-slate-600">Impuesto sobre la Renta (ISR):</span>
                          <span className="font-semibold">${activeBoleta.calculo.isr.toFixed(2)}</span>
                        </div>
                      )}
                      {activeBoleta.calculo.adelantos > 0 && (
                        <div className="flex justify-between">
                          <span className="font-sans text-slate-600">Anticipos / Adelantos:</span>
                          <span className="font-semibold">${activeBoleta.calculo.adelantos.toFixed(2)}</span>
                        </div>
                      )}
                      {activeBoleta.calculo.otros_descuentos > 0 && (
                        <div className="flex justify-between">
                          <span className="font-sans text-slate-600">
                            Otros ({activeBoleta.calculo.concepto_descuento || 'Varios'}):
                          </span>
                          <span className="font-semibold">${activeBoleta.calculo.otros_descuentos.toFixed(2)}</span>
                        </div>
                      )}
                      <div className="flex justify-between pt-1 border-t border-slate-100 font-bold text-amber-800">
                        <span className="font-sans">Total Retenciones:</span>
                        <span>${activeBoleta.calculo.total_descuentos.toFixed(2)}</span>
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
                      {numeroALetrasUSD(activeBoleta.calculo.liquido)}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-2xl font-black font-mono text-emerald-700">
                      ${activeBoleta.calculo.liquido.toFixed(2)}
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
                    <p className="font-bold text-slate-900">{activeBoleta.emp.nombre_completo}</p>
                    <p className="text-[10px] text-slate-500">Firma de Recibido Conforme</p>
                    <p className="text-[9px] text-slate-400 mt-0.5 font-mono">DUI: {maskDui(activeBoleta.emp.dui)}</p>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white p-8 rounded-xl border border-slate-200 text-center text-slate-400 text-xs">
              Cargando colaboradores para emisión de boletas...
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
