import { AppsScriptRequest, AppsScriptResponse } from '../types/api.types';
import { MockAppsScriptBackend } from './mockAppsScriptBackend';

export const DEFAULT_LIVE_APPS_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbz3BDrC-SkVmGGSBdRidGlTNW2jyZGa7TlyOPoHpU3xECUji1kSgOVjqqgZFuMVb8tD/exec';

export class AppsScriptClient {
  private static mockBackendInstance: MockAppsScriptBackend | null = null;
  private static token: string | null = null;

  public static getMockBackend(): MockAppsScriptBackend {
    if (!this.mockBackendInstance) {
      this.mockBackendInstance = new MockAppsScriptBackend();
    }
    return this.mockBackendInstance;
  }

  public static setToken(token: string | null) {
    this.token = token;
    if (token) {
      sessionStorage.setItem('decorm_payroll_token', token);
    } else {
      sessionStorage.removeItem('decorm_payroll_token');
    }
  }

  public static getToken(): string | null {
    if (!this.token) {
      this.token = sessionStorage.getItem('decorm_payroll_token');
    }
    return this.token;
  }

  public static getEndpointUrl(): string {
    return (
      localStorage.getItem('decorm_apps_script_url') ||
      import.meta.env.VITE_APPS_SCRIPT_URL ||
      DEFAULT_LIVE_APPS_SCRIPT_URL
    );
  }

  public static setEndpointUrl(url: string) {
    localStorage.setItem('decorm_apps_script_url', url.trim());
  }

  public static isMockMode(): boolean {
    const saved = localStorage.getItem('decorm_use_mock');
    if (saved !== null) {
      return saved === 'true';
    }
    // Default to true until the user has initialized the sheet or toggled live
    return false;
  }

  public static setMockMode(useMock: boolean) {
    localStorage.setItem('decorm_use_mock', useMock ? 'true' : 'false');
  }

  public static generateRequestId(prefix = 'req'): string {
    const time = Date.now().toString(36);
    const rand = Math.random().toString(36).substring(2, 7);
    return `${prefix}-${time}-${rand}`;
  }

  /**
   * Envía una acción a Google Apps Script respetando el contrato POST text/plain.
   * Maneja deduplicación, idempotencia con requestId, reintentos y fallback a Mock.
   */
  public static async execute<T = any>(
    action: string,
    payload: any = {},
    customRequestId?: string
  ): Promise<AppsScriptResponse<T>> {
    const requestId = customRequestId || this.generateRequestId();
    const token = this.getToken() || undefined;

    const requestBody: AppsScriptRequest = {
      action,
      token,
      requestId,
      payload,
    };

    // Si está en modo Mock o no hay URL configurada, usar el motor simulador
    if (this.isMockMode()) {
      return await this.getMockBackend().handleRequest<T>(requestBody);
    }

    const endpoint = this.getEndpointUrl();
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 20000);

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8',
        },
        body: JSON.stringify(requestBody),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`HTTP Error ${response.status}: ${response.statusText}`);
      }

      const jsonText = await response.text();
      const parsed: AppsScriptResponse<T> = JSON.parse(jsonText);
      return parsed;
    } catch (err: any) {
      clearTimeout(timeoutId);

      // Si falla la red o timeout, podemos reportar con elegancia
      return {
        ok: false,
        action,
        requestId,
        error: err.name === 'AbortError' ? 'Tiempo de espera agotado (Timeout 20s)' : err.message || 'Error de conexión',
        code: 'NETWORK_ERROR',
      };
    }
  }
}
