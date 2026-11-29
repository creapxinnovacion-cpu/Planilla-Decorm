import React, { useState, useMemo } from 'react';
import { usePayroll } from '../../context/PayrollContext';
import { useAuth } from '../../context/AuthContext';
import { maskDui } from '../../domain/permissions';
import { numeroALetrasUSD } from '../../domain/numberToWords';
import { PayrollCalcEngine, DEFAULT_CONFIG_2026_SV } from '../../domain/calcEngine';
import { Empleado, CalculoEmpleado } from '../../types/payroll.types';
import {
  FileText,
  Printer,
  CheckCircle,
  Search,
  Check,
  Calculator,
  UserCheck,
  Scissors,
  Layers,
  FileSpreadsheet,
} from 'lucide-react';

interface BoletaData {
  emp: Empleado;
  calculo: CalculoEmpleado;
  isOfficialSnapshot: boolean;
}

// Sub-componente: Comprobante Oficial de Pago (Media Carta)
const BoletaCard: React.FC<{
  data: BoletaData;
  periodo: string;
  fechaPago: string;
  isCompact?: boolean;
}> = ({ data, periodo, fechaPago, isCompact = false }) => {
  const { emp, calculo } = data;

  return (
    <div
      className={`bg-white rounded-lg border border-slate-300 text-slate-900 font-sans box-border ${
        isCompact ? 'p-3.5 text-[11px] leading-tight' : 'p-5 text-xs'
      }`}
    >
      {/* Header */}
      <div className="border-b-2 border-slate-900 pb-2 flex items-start justify-between">
        <div>
          <h1 className="text-sm font-black tracking-wider text-slate-950 uppercase">GRUPO DECORM</h1>
          <p className="text-[10px] font-semibold text-slate-600 uppercase">
            Industria y Servicios de Madera · El Salvador
          </p>
          <p className="text-[9px] text-slate-500 font-medium tracking-tight">
            BOLETA DE PAGO DE SALARIOS (RECIBO QUINCENAL)
          </p>
        </div>
        <div className="text-right">
          <span className="bg-slate-100 border border-slate-300 px-2 py-0.5 rounded text-[11px] font-mono font-bold text-slate-800 inline-block">
            {calculo.codigo_verificacion}
          </span>
          <p className="text-[10px] text-slate-700 font-medium mt-0.5">
            Período: <span className="font-bold text-slate-900">{periodo}</span>
          </p>
          <p className="text-[9px] text-slate-500">Fecha de Pago: {fechaPago}</p>
        </div>
      </div>

      {/* Employee Metadata */}
      <div className="grid grid-cols-4 gap-2 py-2 border-b border-slate-200 text-[10px]">
        <div>
          <span className="text-[9px] text-slate-400 uppercase font-semibold block">Colaborador:</span>
          <p className="font-bold text-slate-900 truncate">{emp.nombre_completo}</p>
        </div>
        <div>
          <span className="text-[9px] text-slate-400 uppercase font-semibold block">Código / DUI:</span>
          <p className="font-mono font-semibold text-slate-800">
            {emp.id_empleado} · {maskDui(emp.dui)}
          </p>
        </div>
        <div>
          <span className="text-[9px] text-slate-400 uppercase font-semibold block">Cargo:</span>
          <p className="font-semibold text-slate-800 truncate">{emp.cargo}</p>
        </div>
        <div>
          <span className="text-[9px] text-slate-400 uppercase font-semibold block">Taller / Centro:</span>
          <p className="font-semibold text-slate-800 truncate">{emp.centro_costo}</p>
        </div>
      </div>

      {/* Devengos y Descuentos */}
      <div className="grid grid-cols-2 gap-4 py-2 border-b border-slate-200">
        {/* I. Ingresos Devengados */}
        <div>
          <h4 className="font-bold text-decorm-800 border-b border-slate-200 pb-0.5 mb-1 uppercase text-[10px] tracking-wider">
            I. Ingresos Devengados
          </h4>
          <div className="space-y-1 font-mono text-[10px]">
            <div className="flex justify-between">
              <span className="font-sans text-slate-600">Salario Base ({calculo.dias_pagados} días):</span>
              <span className="font-semibold">${calculo.salario_devengado.toFixed(2)}</span>
            </div>
            {calculo.horas_extra_monto > 0 && (
              <div className="flex justify-between">
                <span className="font-sans text-slate-600">Horas Extra:</span>
                <span className="font-semibold">${calculo.horas_extra_monto.toFixed(2)}</span>
              </div>
            )}
            {calculo.comisiones_bonos > 0 && (
              <div className="flex justify-between">
                <span className="font-sans text-slate-600">Comisiones / Bonos:</span>
                <span className="font-semibold">${calculo.comisiones_bonos.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between pt-0.5 border-t border-slate-100 font-bold text-slate-900">
              <span className="font-sans">Total Devengado:</span>
              <span>${calculo.bruto.toFixed(2)}</span>
            </div>
          </div>
        </div>

        {/* II. Descuentos y Retenciones */}
        <div>
          <h4 className="font-bold text-amber-800 border-b border-slate-200 pb-0.5 mb-1 uppercase text-[10px] tracking-wider">
            II. Descuentos y Retenciones
          </h4>
          <div className="space-y-1 font-mono text-[10px]">
            <div className="flex justify-between">
              <span className="font-sans text-slate-600">ISSS Empleado (3%):</span>
              <span className="font-semibold">${calculo.isss_emp.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span className="font-sans text-slate-600">AFP Empleado (7.25%):</span>
              <span className="font-semibold">${calculo.afp_emp.toFixed(2)}</span>
            </div>
            {calculo.isr > 0 && (
              <div className="flex justify-between">
                <span className="font-sans text-slate-600">Impuesto sobre la Renta (ISR):</span>
                <span className="font-semibold">${calculo.isr.toFixed(2)}</span>
              </div>
            )}
            {calculo.adelantos > 0 && (
              <div className="flex justify-between">
                <span className="font-sans text-slate-600">Anticipos / Adelantos:</span>
                <span className="font-semibold">${calculo.adelantos.toFixed(2)}</span>
              </div>
            )}
            {calculo.otros_descuentos > 0 && (
              <div className="flex justify-between">
                <span className="font-sans text-slate-600">Otros ({calculo.concepto_descuento || 'Varios'}):</span>
                <span className="font-semibold">${calculo.otros_descuentos.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between pt-0.5 border-t border-slate-100 font-bold text-amber-900">
              <span className="font-sans">Total Retenciones:</span>
              <span>${calculo.total_descuentos.toFixed(2)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Líquido a Pagar Callout */}
      <div className="my-2 p-2 bg-slate-50 border border-slate-200 rounded flex items-center justify-between">
        <div className="min-w-0 pr-2">
          <span className="text-[9px] uppercase font-bold text-slate-500 tracking-wider block">
            LÍQUIDO A PAGAR RECIBIDO:
          </span>
          <p className="text-[10px] font-bold text-slate-800 truncate">
            {numeroALetrasUSD(calculo.liquido)}
          </p>
        </div>
        <div className="text-right shrink-0">
          <span className="text-lg font-black font-mono text-emerald-700">
            ${calculo.liquido.toFixed(2)}
          </span>
          <span className="text-[9px] text-slate-400 block font-mono">USD</span>
        </div>
      </div>

      {/* Firmas Legales */}
      <div className="grid grid-cols-2 gap-8 pt-2 text-center text-[10px]">
        <div>
          <div className="border-b border-slate-400 w-3/4 mx-auto mb-1 h-5"></div>
          <p className="font-bold text-slate-900 leading-tight">Manuel Ruiz Calvio</p>
          <p className="text-[9px] text-slate-500">Director General · Patrono</p>
          <p className="text-[8px] text-slate-400 font-mono">Firma autorizada</p>
        </div>
        <div>
          <div className="border-b border-slate-400 w-3/4 mx-auto mb-1 h-5"></div>
          <p className="font-bold text-slate-900 truncate leading-tight">{emp.nombre_completo}</p>
          <p className="text-[9px] text-slate-500">Firma de Recibido Conforme</p>
          <p className="text-[8px] text-slate-400 font-mono">DUI: {maskDui(emp.dui)}</p>
        </div>
      </div>
    </div>
  );
};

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
  const [viewMode, setViewMode] = useState<'single' | 'batch'>('single');
  const [downloadSuccess, setDownloadSuccess] = useState<boolean>(false);

  const activos = useMemo(() => empleados.filter((e) => e.estado === 'Activo'), [empleados]);

  // Set initial selected employee once employees are loaded
  const effectiveEmpId = selectedEmpId || activos[0]?.id_empleado || 'EMP-001';

  // Build complete list of boletas (Official snapshot if exists, otherwise on-the-fly estimated)
  const boletasList: BoletaData[] = useMemo(() => {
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

  // Group boletas into pairs for 2-per-page Letter paper layout (Ahorro del 50% de papel)
  const boletaPairs = useMemo(() => {
    const pairs: [BoletaData, BoletaData | null][] = [];
    for (let i = 0; i < filteredBoletas.length; i += 2) {
      pairs.push([filteredBoletas[i], filteredBoletas[i + 1] || null]);
    }
    return pairs;
  }, [filteredBoletas]);

  const handlePrintSingle = () => {
    setViewMode('single');
    setTimeout(() => {
      window.print();
    }, 150);
  };

  const handlePrintBatch = () => {
    setViewMode('batch');
    setTimeout(() => {
      window.print();
    }, 200);
  };

  const handleMarcarEntregada = async (id: string) => {
    await marcarBoletaEntregada(id);
  };

  // Genera y descarga el archivo HTML autónomo optimizado para 2 boletas por página (Letter)
  const handleDownloadPrintableHTML = () => {
    const pagesHtml = boletaPairs
      .map(([b1, b2]) => {
        const renderHtmlCard = (b: BoletaData) => `
          <div class="boleta-card">
            <div class="header">
              <div>
                <div class="company-name">GRUPO DECORM</div>
                <div class="company-sub">Industria y Servicios de Madera · El Salvador</div>
                <div class="doc-title">BOLETA DE PAGO DE SALARIOS (RECIBO QUINCENAL)</div>
              </div>
              <div class="meta-right">
                <span class="code-badge">${b.calculo.codigo_verificacion}</span>
                <div class="period-text">Período: <strong>${periodoActual}</strong></div>
                <div class="date-text">Fecha de Pago: ${fechaPago}</div>
              </div>
            </div>

            <div class="emp-grid">
              <div><span class="label">Colaborador:</span><div class="val font-bold">${b.emp.nombre_completo}</div></div>
              <div><span class="label">Código / DUI:</span><div class="val mono">${b.emp.id_empleado} · ${maskDui(b.emp.dui)}</div></div>
              <div><span class="label">Cargo:</span><div class="val">${b.emp.cargo}</div></div>
              <div><span class="label">Taller / Centro:</span><div class="val">${b.emp.centro_costo}</div></div>
            </div>

            <div class="calc-grid">
              <div>
                <div class="col-title text-blue">I. Ingresos Devengados</div>
                <div class="row"><span>Salario Base (${b.calculo.dias_pagados} días):</span><strong>$${b.calculo.salario_devengado.toFixed(2)}</strong></div>
                ${b.calculo.horas_extra_monto > 0 ? `<div class="row"><span>Horas Extra:</span><strong>$${b.calculo.horas_extra_monto.toFixed(2)}</strong></div>` : ''}
                ${b.calculo.comisiones_bonos > 0 ? `<div class="row"><span>Comisiones / Bonos:</span><strong>$${b.calculo.comisiones_bonos.toFixed(2)}</strong></div>` : ''}
                <div class="row total-row"><span>Total Devengado:</span><strong>$${b.calculo.bruto.toFixed(2)}</strong></div>
              </div>

              <div>
                <div class="col-title text-amber">II. Descuentos y Retenciones</div>
                <div class="row"><span>ISSS Empleado (3%):</span><strong>$${b.calculo.isss_emp.toFixed(2)}</strong></div>
                <div class="row"><span>AFP Empleado (7.25%):</span><strong>$${b.calculo.afp_emp.toFixed(2)}</strong></div>
                ${b.calculo.isr > 0 ? `<div class="row"><span>Impuesto sobre la Renta (ISR):</span><strong>$${b.calculo.isr.toFixed(2)}</strong></div>` : ''}
                ${b.calculo.adelantos > 0 ? `<div class="row"><span>Anticipos / Adelantos:</span><strong>$${b.calculo.adelantos.toFixed(2)}</strong></div>` : ''}
                ${b.calculo.otros_descuentos > 0 ? `<div class="row"><span>Otros (${b.calculo.concepto_descuento || 'Varios'}):</span><strong>$${b.calculo.otros_descuentos.toFixed(2)}</strong></div>` : ''}
                <div class="row total-row text-amber"><span>Total Retenciones:</span><strong>$${b.calculo.total_descuentos.toFixed(2)}</strong></div>
              </div>
            </div>

            <div class="net-banner">
              <div>
                <span class="net-label">LÍQUIDO A PAGAR RECIBIDO:</span>
                <div class="net-words">${numeroALetrasUSD(b.calculo.liquido)}</div>
              </div>
              <div class="net-amount">$${b.calculo.liquido.toFixed(2)} <span class="usd">USD</span></div>
            </div>

            <div class="sig-grid">
              <div>
                <div class="sig-line"></div>
                <div class="font-bold">Manuel Ruiz Calvio</div>
                <div class="sig-sub">Director General · Patrono</div>
                <div class="sig-small">Firma autorizada</div>
              </div>
              <div>
                <div class="sig-line"></div>
                <div class="font-bold">${b.emp.nombre_completo}</div>
                <div class="sig-sub">Firma de Recibido Conforme</div>
                <div class="sig-small">DUI: ${maskDui(b.emp.dui)}</div>
              </div>
            </div>
          </div>
        `;

        return `
          <div class="page-container">
            ${renderHtmlCard(b1)}

            <div class="cut-line">
              <span class="cut-label">✂ - - - - - - - - - - - - - - - - - - - - - - - LÍNEA DE CORTE (MEDIA CARTA) - - - - - - - - - - - - - - - - - - - - - - ✂</span>
            </div>

            ${b2 ? renderHtmlCard(b2) : '<div class="empty-half">Espacio disponible (Fin de lote)</div>'}
          </div>
        `;
      })
      .join('\n');

    const htmlContent = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <title>Lote de Boletas Quincena ${periodoActual} — Grupo Decorm</title>
  <style>
    @page {
      size: letter portrait;
      margin: 8mm 10mm;
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      background: #f8fafc;
      color: #0f172a;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .page-container {
      width: 100%;
      max-width: 215.9mm;
      min-height: 260mm;
      height: 260mm;
      margin: 0 auto 15mm;
      padding: 4mm 2mm;
      background: white;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      page-break-after: always;
      break-after: page;
      box-shadow: 0 4px 12px rgba(0,0,0,0.08);
    }
    @media print {
      body { background: white; }
      .page-container {
        margin: 0;
        box-shadow: none;
        height: 262mm;
      }
    }
    .boleta-card {
      border: 1.5px solid #cbd5e1;
      border-radius: 8px;
      padding: 12px 16px;
      height: 123mm;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .header {
      display: flex;
      justify-content: space-between;
      border-bottom: 2px solid #0f172a;
      padding-bottom: 6px;
    }
    .company-name { font-size: 15px; font-weight: 900; letter-spacing: 0.5px; }
    .company-sub { font-size: 9px; font-weight: 700; color: #475569; text-transform: uppercase; }
    .doc-title { font-size: 8.5px; color: #64748b; font-weight: 600; }
    .meta-right { text-align: right; }
    .code-badge { background: #f1f5f9; border: 1px solid #cbd5e1; padding: 2px 6px; border-radius: 4px; font-family: monospace; font-size: 10px; font-weight: 700; }
    .period-text { font-size: 9.5px; margin-top: 2px; }
    .date-text { font-size: 8.5px; color: #64748b; }
    .emp-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 8px;
      padding: 6px 0;
      border-bottom: 1px solid #e2e8f0;
      font-size: 9.5px;
    }
    .label { font-size: 8px; text-transform: uppercase; color: #64748b; font-weight: 700; display: block; }
    .val { font-size: 9.5px; }
    .mono { font-family: monospace; }
    .calc-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
      padding: 6px 0;
      border-bottom: 1px solid #e2e8f0;
    }
    .col-title { font-size: 9px; font-weight: 800; text-transform: uppercase; border-bottom: 1px solid #e2e8f0; padding-bottom: 2px; margin-bottom: 4px; letter-spacing: 0.5px; }
    .text-blue { color: #0369a1; }
    .text-amber { color: #b45309; }
    .row { display: flex; justify-content: space-between; font-size: 9px; font-family: monospace; margin-bottom: 2px; }
    .row span { font-family: sans-serif; color: #334155; }
    .total-row { border-top: 1px solid #f1f5f9; padding-top: 2px; font-weight: 800; color: #0f172a; }
    .net-banner {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 6px 12px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin: 4px 0;
    }
    .net-label { font-size: 8px; font-weight: 800; color: #64748b; letter-spacing: 0.5px; }
    .net-words { font-size: 9px; font-weight: 700; color: #1e293b; margin-top: 1px; }
    .net-amount { font-size: 18px; font-weight: 900; font-family: monospace; color: #047857; text-align: right; }
    .usd { font-size: 9px; color: #64748b; font-weight: normal; }
    .sig-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 30px;
      text-align: center;
      padding-top: 4px;
    }
    .sig-line { border-bottom: 1px solid #94a3b8; width: 80%; margin: 0 auto 4px; height: 16px; }
    .sig-sub { font-size: 8.5px; color: #64748b; }
    .sig-small { font-size: 7.5px; color: #94a3b8; font-family: monospace; }
    .cut-line {
      text-align: center;
      padding: 6px 0;
      color: #64748b;
      font-size: 9px;
      font-family: monospace;
      letter-spacing: 1px;
    }
    .empty-half {
      height: 123mm;
      border: 2px dashed #cbd5e1;
      border-radius: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #94a3b8;
      font-size: 11px;
    }
  </style>
</head>
<body>
  ${pagesHtml}
</body>
</html>`;

    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `LOTE_BOLETAS_DECORM_${periodoActual}_2_POR_PAGINA.html`;
    a.click();
    URL.revokeObjectURL(url);

    setDownloadSuccess(true);
    setTimeout(() => setDownloadSuccess(false), 3000);
  };

  return (
    <div className="space-y-4">
      {/* Print Specific CSS Styles injected for Browser Print */}
      <style>{`
        @media print {
          @page {
            size: letter portrait;
            margin: 6mm 8mm;
          }
          body {
            background: white !important;
          }
          .no-print {
            display: none !important;
          }
          .print-batch-page {
            display: flex !important;
            flex-direction: column !important;
            justify-content: space-between !important;
            height: 262mm !important;
            max-height: 265mm !important;
            page-break-after: always !important;
            break-after: page !important;
            box-sizing: border-box !important;
            padding: 2mm 0 !important;
          }
          .print-boleta-slot {
            height: 124mm !important;
            box-sizing: border-box !important;
            overflow: hidden !important;
          }
          .print-cut-line {
            height: 8mm !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
          }
        }
      `}</style>

      {/* Header and Bulk Actions */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3 no-print">
        <div>
          <div className="flex items-center space-x-2">
            <FileText className="w-5 h-5 text-decorm-700" />
            <h2 className="text-base font-bold text-slate-900">
              Emisión de Boletas de Pago — Quincena {periodoActual}
            </h2>
            <span className="bg-slate-100 text-slate-700 text-xs px-2 py-0.5 rounded font-mono font-bold">
              {boletasList.length} boletas ({boletaPairs.length} hojas)
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Formato oficial Grupo Decorm optimizado: <strong className="text-slate-700 font-semibold">2 comprobantes por página de papel Carta</strong> con línea de corte punteada para ahorrar 50% de papel.
          </p>
        </div>

        <div className="flex items-center space-x-2">
          {/* View Mode Toggle */}
          <div className="bg-slate-100 p-0.5 rounded-lg border border-slate-200 flex items-center text-xs">
            <button
              onClick={() => setViewMode('single')}
              className={`px-3 py-1.5 rounded-md font-semibold transition-all ${
                viewMode === 'single'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Boleta Individual
            </button>
            <button
              onClick={() => setViewMode('batch')}
              className={`px-3 py-1.5 rounded-md font-semibold flex items-center space-x-1.5 transition-all ${
                viewMode === 'batch'
                  ? 'bg-white text-decorm-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Layers className="w-3.5 h-3.5 text-decorm-700" />
              <span>Vista de Lote (2 por Página)</span>
            </button>
          </div>

          {estadoActual === 'Borrador' && (user?.role === 'finanzas' || user?.role === 'owner' || user?.role === 'ventas') && (
            <button
              onClick={() => calcularPlanilla()}
              disabled={isLoading}
              className="inline-flex items-center space-x-1.5 bg-blue-50 border border-blue-200 hover:bg-blue-100 text-blue-800 px-3 py-1.5 rounded-lg text-xs font-semibold shadow-2xs transition-colors"
            >
              <Calculator className="w-3.5 h-3.5 text-blue-700" />
              <span>Calcular Oficial</span>
            </button>
          )}

          {viewMode === 'single' ? (
            <button
              onClick={handlePrintSingle}
              className="inline-flex items-center space-x-1.5 bg-decorm-700 hover:bg-decorm-800 text-white px-3 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Imprimir Boleta Actual</span>
            </button>
          ) : (
            <button
              onClick={handlePrintBatch}
              className="inline-flex items-center space-x-1.5 bg-decorm-700 hover:bg-decorm-800 text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors ring-2 ring-decorm-500/20"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Imprimir Lote (2 por Página)</span>
            </button>
          )}

          <button
            onClick={handleDownloadPrintableHTML}
            title="Descargar archivo HTML listo para imprimir o guardar como PDF en 2 por página"
            className="inline-flex items-center space-x-1.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 px-3 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors"
          >
            {downloadSuccess ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-emerald-700 font-bold">Lote Descargado ✓</span>
              </>
            ) : (
              <>
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                <span>Descargar Lote HTML / PDF</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* MODE 1: SINGLE BOLETA VIEW */}
      {viewMode === 'single' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Left Column: Search & Employee Selector */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden flex flex-col h-[650px] no-print">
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

          {/* Right Column: Single Boleta Preview & Print */}
          <div className="lg:col-span-2">
            {activeBoleta ? (
              <div className="space-y-3">
                {/* Ribbon */}
                <div className="bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5 flex items-center justify-between text-xs no-print">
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

                {/* Printable Document */}
                <div id="boleta-printable">
                  <BoletaCard
                    data={activeBoleta}
                    periodo={periodoActual}
                    fechaPago={fechaPago}
                    isCompact={false}
                  />
                </div>
              </div>
            ) : (
              <div className="bg-white p-8 rounded-xl border border-slate-200 text-center text-slate-400 text-xs">
                Cargando colaboradores para emisión de boletas...
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODE 2: BATCH VIEW (2 BOLETAS PER LETTER PAGE) */}
      {viewMode === 'batch' && (
        <div className="space-y-6">
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-900 flex items-center justify-between no-print">
            <div className="flex items-center space-x-2">
              <Scissors className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                <strong>Modo de Ahorro de Papel Activado:</strong> Cada página física de tamaño Carta (Letter) contiene exactamente <strong>2 boletas de pago</strong> divididas por una línea de corte central.
              </span>
            </div>
            <button
              onClick={handlePrintBatch}
              className="bg-amber-700 hover:bg-amber-800 text-white px-3 py-1 rounded-md text-xs font-semibold shrink-0"
            >
              Mandar a Imprimir ({boletaPairs.length} Hojas)
            </button>
          </div>

          {/* Render Paired Pages */}
          <div className="space-y-8">
            {boletaPairs.map(([b1, b2], pageIdx) => (
              <div
                key={`page-${pageIdx}`}
                className="print-batch-page bg-white rounded-xl border-2 border-slate-300 p-6 shadow-md max-w-4xl mx-auto space-y-4 print:border-none print:shadow-none print:p-0 print:max-w-none print:rounded-none"
              >
                {/* Page Number indicator (screen only) */}
                <div className="flex items-center justify-between text-[11px] text-slate-400 pb-1 border-b border-slate-100 no-print">
                  <span className="font-semibold text-slate-600">
                    Hoja Física {pageIdx + 1} de {boletaPairs.length} (Papel Carta)
                  </span>
                  <span>
                    Comprobantes: {b1.emp.id_empleado} {b2 ? `y ${b2.emp.id_empleado}` : '(Última boleta impar)'}
                  </span>
                </div>

                {/* Slot 1: Top Boleta (Media Carta) */}
                <div className="print-boleta-slot">
                  <BoletaCard
                    data={b1}
                    periodo={periodoActual}
                    fechaPago={fechaPago}
                    isCompact={true}
                  />
                </div>

                {/* Central Dotted Cut Line with Scissors */}
                <div className="print-cut-line py-1 flex items-center justify-center text-slate-400 text-[10px] font-mono">
                  <div className="border-t border-dashed border-slate-400 flex-1"></div>
                  <div className="px-3 flex items-center space-x-1 text-slate-500 font-semibold uppercase tracking-wider text-[9px]">
                    <Scissors className="w-3.5 h-3.5" />
                    <span>Línea de Corte (Media Carta)</span>
                    <Scissors className="w-3.5 h-3.5 rotate-180" />
                  </div>
                  <div className="border-t border-dashed border-slate-400 flex-1"></div>
                </div>

                {/* Slot 2: Bottom Boleta (Media Carta) */}
                <div className="print-boleta-slot">
                  {b2 ? (
                    <BoletaCard
                      data={b2}
                      periodo={periodoActual}
                      fechaPago={fechaPago}
                      isCompact={true}
                    />
                  ) : (
                    <div className="h-full border-2 border-dashed border-slate-200 rounded-lg p-6 flex items-center justify-center text-slate-400 text-xs font-mono">
                      Espacio libre de corte (Fin del lote quincenal)
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
