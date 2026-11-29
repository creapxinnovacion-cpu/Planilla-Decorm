import { describe, it, expect } from 'vitest';
import {
  canExecuteAction,
  canTransitionEstado,
  canRoleViewSalaries,
  maskDui,
} from '../../src/domain/permissions';

describe('Permissions & RBAC Rules (Unit Tests)', () => {
  it('Valida permisos estrictos por rol según SDD', () => {
    // Owner
    expect(canExecuteAction('owner', 'planilla.setEstado')).toBe(true);
    expect(canExecuteAction('owner', 'boletas.data')).toBe(true);
    expect(canExecuteAction('owner', 'empleados.baja')).toBe(true);

    // Finanzas
    expect(canExecuteAction('finanzas', 'planilla.calcular')).toBe(true);
    expect(canExecuteAction('finanzas', 'novedades.upsert')).toBe(true);
    expect(canExecuteAction('finanzas', 'boletas.data')).toBe(true);

    // Asistente / Ventas (Daniela con CRUD completo de empleados)
    expect(canExecuteAction('asistente', 'novedades.upsert')).toBe(true);
    expect(canExecuteAction('asistente', 'boletas.data')).toBe(true);
    expect(canExecuteAction('asistente', 'boletas.marcarEntregada')).toBe(true);
    expect(canExecuteAction('asistente', 'planilla.calcular')).toBe(false); // No puede calcular
    expect(canExecuteAction('asistente', 'planilla.setEstado')).toBe(false); // No puede cambiar estado
    expect(canExecuteAction('asistente', 'empleados.create')).toBe(true);
    expect(canExecuteAction('asistente', 'empleados.update')).toBe(true);
    expect(canExecuteAction('asistente', 'empleados.baja')).toBe(true);
    expect(canExecuteAction('ventas', 'empleados.create')).toBe(true);
    expect(canExecuteAction('ventas', 'empleados.update')).toBe(true);
    expect(canExecuteAction('ventas', 'empleados.baja')).toBe(true);

    // Admin Tech
    expect(canExecuteAction('admin_tech', 'log.list')).toBe(true);
    expect(canExecuteAction('admin_tech', 'users.upsert')).toBe(true);
    expect(canExecuteAction('admin_tech', 'planilla.calcular')).toBe(false);
  });

  it('Valida matriz de separación de funciones en transiciones de estado', () => {
    // Finanzas puede calcular y marcar revisada
    expect(canTransitionEstado('finanzas', 'Borrador', 'Calculada')).toBe(true);
    expect(canTransitionEstado('finanzas', 'Calculada', 'Revisada')).toBe(true);

    // Solo Owner puede Aprobar
    expect(canTransitionEstado('owner', 'Revisada', 'Aprobada')).toBe(true);
    expect(canTransitionEstado('finanzas', 'Revisada', 'Aprobada')).toBe(false);
    expect(canTransitionEstado('asistente', 'Revisada', 'Aprobada')).toBe(false);

    // Finanzas marca Pagada
    expect(canTransitionEstado('finanzas', 'Aprobada', 'Pagada')).toBe(true);
    expect(canTransitionEstado('owner', 'Aprobada', 'Pagada')).toBe(false);

    // Solo Owner cierra o reabre
    expect(canTransitionEstado('owner', 'Pagada', 'Cerrada')).toBe(true);
    expect(canTransitionEstado('owner', 'Cerrada', 'Borrador')).toBe(true);
    expect(canTransitionEstado('finanzas', 'Cerrada', 'Borrador')).toBe(false);
  });

  it('Valida enmascaramiento de salarios y datos sensibles según rol', () => {
    expect(canRoleViewSalaries('owner')).toBe(true);
    expect(canRoleViewSalaries('finanzas')).toBe(true);
    expect(canRoleViewSalaries('asistente')).toBe(false); // Daniela no ve salarios
    expect(canRoleViewSalaries('admin_tech')).toBe(false);

    expect(maskDui('02345678-9')).toBe('****-78-9');
    expect(maskDui('')).toBe('••••-••••');
  });
});
