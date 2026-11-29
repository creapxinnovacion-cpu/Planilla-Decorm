import { UserRole, PeriodoEstado } from '../types/payroll.types';

export const ROLE_PERMISSIONS: Record<UserRole, string[]> = {
  owner: [
    'auth.me',
    'auth.logout',
    'auth.changePin',
    'empleados.list',
    'empleados.create',
    'empleados.update',
    'empleados.baja',
    'periodos.list',
    'periodos.open',
    'periodos.close',
    'periodos.reopen',
    'novedades.list',
    'planilla.get',
    'planilla.setEstado',
    'boletas.data',
    'boletas.marcarEntregada',
    'dashboard.get',
    'controles.get',
    'config.get',
    'users.list',
    'log.list',
  ],
  finanzas: [
    'auth.me',
    'auth.logout',
    'auth.changePin',
    'empleados.list',
    'empleados.create',
    'empleados.update',
    'periodos.list',
    'periodos.open',
    'novedades.list',
    'novedades.upsert',
    'novedades.batch',
    'novedades.copiarAnterior',
    'planilla.calcular',
    'planilla.get',
    'planilla.setEstado',
    'boletas.data',
    'boletas.marcarEntregada',
    'dashboard.get',
    'controles.get',
    'config.get',
    'config.set',
    'export.bancario',
    'export.previsional',
    'users.list',
    'log.list',
  ],
  asistente: [
    'auth.me',
    'auth.logout',
    'empleados.list',
    'empleados.create',
    'empleados.update',
    'empleados.baja',
    'periodos.list',
    'novedades.list',
    'novedades.upsert',
    'novedades.batch',
    'novedades.copiarAnterior',
    'boletas.data',
    'boletas.marcarEntregada',
    'dashboard.get',
  ],
  ventas: [
    'auth.me',
    'auth.logout',
    'empleados.list',
    'empleados.create',
    'empleados.update',
    'empleados.baja',
    'periodos.list',
    'novedades.list',
    'novedades.upsert',
    'novedades.batch',
    'novedades.copiarAnterior',
    'boletas.data',
    'boletas.marcarEntregada',
    'dashboard.get',
    'controles.get',
  ],
  admin_tech: [
    'auth.me',
    'auth.logout',
    'auth.changePin',
    'empleados.list',
    'periodos.list',
    'dashboard.get',
    'config.get',
    'config.set',
    'users.list',
    'users.upsert',
    'log.list',
    'backup.run',
  ],
};

export const TRANSICIONES_PERMITIDAS: Record<string, UserRole[]> = {
  'Borrador->Calculada': ['finanzas'],
  'Calculada->Revisada': ['finanzas'],
  'Calculada->Borrador': ['finanzas'],
  'Revisada->Aprobada': ['owner'],
  'Revisada->Borrador': ['finanzas', 'owner'],
  'Aprobada->Pagada': ['finanzas'],
  'Aprobada->Borrador': ['owner'],
  'Pagada->Cerrada': ['owner'],
  'Cerrada->Borrador': ['owner'],
};

export function canExecuteAction(role: UserRole, action: string): boolean {
  const permissions = ROLE_PERMISSIONS[role] || [];
  return permissions.includes(action);
}

export function canTransitionEstado(role: UserRole, fromEstado: PeriodoEstado, toEstado: PeriodoEstado): boolean {
  const key = `${fromEstado}->${toEstado}`;
  const roles = TRANSICIONES_PERMITIDAS[key] || [];
  return roles.includes(role);
}

export function canRoleViewSalaries(role: UserRole): boolean {
  return role === 'owner' || role === 'finanzas';
}

export function maskDui(dui: string): string {
  if (!dui) return '••••-••••';
  const clean = dui.trim();
  if (clean.length < 5) return '••••';
  return `****-${clean.slice(-4)}`;
}

export function formatCurrency(amount: number | null | undefined, masked = false): string {
  if (masked || amount === null || amount === undefined) {
    return '$ ••••••';
  }
  return new Intl.NumberFormat('es-SV', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  }).format(amount);
}
