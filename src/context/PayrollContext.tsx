import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  Empleado,
  NovedadPeriodo,
  PeriodoNomina,
  CalculoEmpleado,
  PatronalEmpleado,
  ControlesCuadre,
  PeriodoEstado,
} from '../types/payroll.types';
import { AppsScriptClient } from '../services/appsScriptClient';
import { useAuth } from './AuthContext';

import {
  getCurrentQuincena,
  generatePeriodosHastaMesActual,
  filterPeriodosHastaMesActual,
  getPeriodoAnterior,
} from '../domain/periods';

interface PayrollContextType {
  periodoActual: string;
  setPeriodoActual: (p: string) => void;
  periodos: PeriodoNomina[];
  empleados: Empleado[];
  novedades: NovedadPeriodo[];
  calculados: CalculoEmpleado[];
  patronales: PatronalEmpleado[];
  controles: ControlesCuadre | null;
  resumen: any | null;
  isLoading: boolean;
  error: string | null;
  refreshAll: () => Promise<void>;
  upsertNovedad: (nov: Partial<NovedadPeriodo>) => Promise<boolean>;
  copiarNovedadesAnterior: (periodoOrigen?: string) => Promise<boolean>;
  calcularPlanilla: () => Promise<boolean>;
  cambiarEstado: (nuevoEstado: PeriodoEstado, comentario?: string) => Promise<boolean>;
  marcarBoletaEntregada: (idEmpleado: string) => Promise<boolean>;
  crearEmpleado: (emp: Partial<Empleado>) => Promise<boolean>;
  actualizarEmpleado: (emp: Partial<Empleado>) => Promise<boolean>;
  darBajaEmpleado: (idEmpleado: string) => Promise<boolean>;
  abrirNuevoPeriodo: (periodo: string, fechaPago: string) => Promise<boolean>;
  reabrirPeriodo: (periodo: string, motivo: string) => Promise<boolean>;
  cerrarPeriodo: (periodo: string) => Promise<boolean>;
}

const PayrollContext = createContext<PayrollContextType | undefined>(undefined);

const DEFAULT_PERIODOS_INIT: PeriodoNomina[] = generatePeriodosHastaMesActual(new Date());
const DEFAULT_PERIODO_ACTUAL = getCurrentQuincena(new Date());

export const PayrollProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [periodoActual, setPeriodoActual] = useState<string>(DEFAULT_PERIODO_ACTUAL);
  const [periodos, setPeriodos] = useState<PeriodoNomina[]>(DEFAULT_PERIODOS_INIT);
  const [empleados, setEmpleados] = useState<Empleado[]>([]);
  const [novedades, setNovedades] = useState<NovedadPeriodo[]>([]);
  const [calculados, setCalculados] = useState<CalculoEmpleado[]>([]);
  const [patronales, setPatronales] = useState<PatronalEmpleado[]>([]);
  const [controles, setControles] = useState<ControlesCuadre | null>(null);
  const [resumen, setResumen] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const refreshAll = useCallback(async () => {
    if (!user) return;
    setIsLoading(true);
    setError(null);
    try {
      // 1. Periodos (Filtrados para que no sobrepasen el mes actual)
      const pRes = await AppsScriptClient.execute<PeriodoNomina[]>('periodos.list');
      if (pRes.ok && pRes.data) {
        const validos = filterPeriodosHastaMesActual(pRes.data);
        setPeriodos(validos.length > 0 ? validos : generatePeriodosHastaMesActual());
      }

      // 2. Empleados
      const eRes = await AppsScriptClient.execute<Empleado[]>('empleados.list');
      if (eRes.ok && eRes.data) {
        setEmpleados(eRes.data);
      }

      // 3. Novedades
      const nRes = await AppsScriptClient.execute<NovedadPeriodo[]>('novedades.list', { periodo: periodoActual });
      if (nRes.ok && nRes.data) {
        setNovedades(nRes.data);
      }

      // 4. Planilla get
      const plRes = await AppsScriptClient.execute<any>('planilla.get', { periodo: periodoActual });
      if (plRes.ok && plRes.data) {
        setCalculados(plRes.data.calculados || []);
        setPatronales(plRes.data.patronales || []);
        setResumen(plRes.data.resumen || null);
      }

      // 5. Controles
      const cRes = await AppsScriptClient.execute<ControlesCuadre>('controles.get', { periodo: periodoActual });
      if (cRes.ok && cRes.data) {
        setControles(cRes.data);
      }
    } catch (err: any) {
      setError(err.message || 'Error cargando datos de planilla');
    } finally {
      setIsLoading(false);
    }
  }, [user, periodoActual]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const upsertNovedad = async (nov: Partial<NovedadPeriodo>): Promise<boolean> => {
    const res = await AppsScriptClient.execute('novedades.upsert', { ...nov, periodo: periodoActual });
    if (res.ok) {
      await refreshAll();
      return true;
    } else {
      setError(res.error || 'Error guardando novedad');
      return false;
    }
  };

  const copiarNovedadesAnterior = async (periodoOrigen?: string): Promise<boolean> => {
    const origen = periodoOrigen || getPeriodoAnterior(periodoActual);
    const res = await AppsScriptClient.execute('novedades.copiarAnterior', {
      periodoDestino: periodoActual,
      periodoOrigen: origen,
    });
    if (res.ok) {
      await refreshAll();
      return true;
    } else {
      setError(res.error || 'Error copiando novedades');
      return false;
    }
  };

  const calcularPlanilla = async (): Promise<boolean> => {
    setIsLoading(true);
    const res = await AppsScriptClient.execute('planilla.calcular', { periodo: periodoActual });
    setIsLoading(false);
    if (res.ok) {
      await refreshAll();
      return true;
    } else {
      setError(res.error || 'Error calculando planilla');
      return false;
    }
  };

  const cambiarEstado = async (nuevoEstado: PeriodoEstado, comentario?: string): Promise<boolean> => {
    setIsLoading(true);
    const res = await AppsScriptClient.execute('planilla.setEstado', {
      periodo: periodoActual,
      nuevo_estado: nuevoEstado,
      comentario,
    });
    setIsLoading(false);
    if (res.ok) {
      await refreshAll();
      return true;
    } else {
      setError(res.error || `No se pudo cambiar al estado ${nuevoEstado}`);
      return false;
    }
  };

  const marcarBoletaEntregada = async (idEmpleado: string): Promise<boolean> => {
    const res = await AppsScriptClient.execute('boletas.marcarEntregada', {
      periodo: periodoActual,
      id_empleado: idEmpleado,
    });
    if (res.ok) {
      await refreshAll();
      return true;
    }
    return false;
  };

  const crearEmpleado = async (emp: Partial<Empleado>): Promise<boolean> => {
    const res = await AppsScriptClient.execute('empleados.create', emp);
    if (res.ok) {
      await refreshAll();
      return true;
    } else {
      setError(res.error || 'Error creando empleado');
      return false;
    }
  };

  const actualizarEmpleado = async (emp: Partial<Empleado>): Promise<boolean> => {
    const res = await AppsScriptClient.execute('empleados.update', emp);
    if (res.ok) {
      await refreshAll();
      return true;
    } else {
      setError(res.error || 'Error actualizando empleado');
      return false;
    }
  };

  const darBajaEmpleado = async (idEmpleado: string): Promise<boolean> => {
    const res = await AppsScriptClient.execute('empleados.baja', { id_empleado: idEmpleado });
    if (res.ok) {
      await refreshAll();
      return true;
    } else {
      setError(res.error || 'Error dando de baja al empleado');
      return false;
    }
  };

  const abrirNuevoPeriodo = async (periodo: string, fechaPago: string): Promise<boolean> => {
    const res = await AppsScriptClient.execute('periodos.open', { periodo, fecha_pago: fechaPago });
    if (res.ok) {
      setPeriodoActual(periodo);
      await refreshAll();
      return true;
    } else {
      setError(res.error || 'Error abriendo quincena');
      return false;
    }
  };

  const reabrirPeriodo = async (periodo: string, motivo: string): Promise<boolean> => {
    const res = await AppsScriptClient.execute('periodos.reopen', { periodo, motivo });
    if (res.ok) {
      await refreshAll();
      return true;
    } else {
      setError(res.error || 'Error reabriendo periodo');
      return false;
    }
  };

  const cerrarPeriodo = async (periodo: string): Promise<boolean> => {
    const res = await AppsScriptClient.execute('periodos.close', { periodo });
    if (res.ok) {
      await refreshAll();
      return true;
    } else {
      setError(res.error || 'Error cerrando periodo');
      return false;
    }
  };

  return (
    <PayrollContext.Provider
      value={{
        periodoActual,
        setPeriodoActual,
        periodos,
        empleados,
        novedades,
        calculados,
        patronales,
        controles,
        resumen,
        isLoading,
        error,
        refreshAll,
        upsertNovedad,
        copiarNovedadesAnterior,
        calcularPlanilla,
        cambiarEstado,
        marcarBoletaEntregada,
        crearEmpleado,
        actualizarEmpleado,
        darBajaEmpleado,
        abrirNuevoPeriodo,
        reabrirPeriodo,
        cerrarPeriodo,
      }}
    >
      {children}
    </PayrollContext.Provider>
  );
};

export const usePayroll = () => {
  const context = useContext(PayrollContext);
  if (!context) {
    throw new Error('usePayroll must be used within a PayrollProvider');
  }
  return context;
};
