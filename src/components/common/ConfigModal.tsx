import React, { useState } from 'react';
import { AppsScriptClient } from '../../services/appsScriptClient';
import { Settings, X, RefreshCw, ShieldCheck, Database, CheckCircle2, AlertTriangle } from 'lucide-react';

interface ConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
}

export const ConfigModal: React.FC<ConfigModalProps> = ({ isOpen, onClose, onSaved }) => {
  const [isMock, setIsMock] = useState<boolean>(AppsScriptClient.isMockMode());
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [isTesting, setIsTesting] = useState<boolean>(false);

  const hasEnvUrl = Boolean(import.meta.env.VITE_APPS_SCRIPT_URL);

  if (!isOpen) return null;

  const handleSave = () => {
    AppsScriptClient.setMockMode(isMock);
    onSaved();
    onClose();
  };

  const handleTestConnection = async () => {
    setIsTesting(true);
    setTestResult(null);
    try {
      if (isMock) {
        setTestResult({ ok: true, message: 'Simulador Local Offline activo. No requiere conexión a Google Sheets.' });
      } else {
        const targetUrl = AppsScriptClient.getEndpointUrl();
        if (!targetUrl) {
          setTestResult({
            ok: false,
            message: 'No hay URL configurada en el archivo .env.local del servidor. Defina VITE_APPS_SCRIPT_URL en .env.local.',
          });
          return;
        }
        const res = await fetch(targetUrl, { method: 'GET' });
        const json = await res.json();
        if (json.ok) {
          setTestResult({
            ok: true,
            message: `Conexión verificada exitosamente con el backend Google Apps Script (${json.service} v${json.version}).`,
          });
        } else {
          setTestResult({ ok: false, message: 'El endpoint respondió pero con un formato no reconocido.' });
        }
      }
    } catch (err: any) {
      setTestResult({ ok: false, message: `Error de red al conectar con Google Sheets: ${err.message}` });
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
        <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Settings className="w-4 h-4 text-decorm-400" />
            <h3 className="font-bold text-sm tracking-tight">Estado de Conexión del Backend</h3>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4 text-xs">
          {/* Security Status Box */}
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg flex items-start space-x-2.5 text-emerald-950">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <div className="text-[11px] leading-tight space-y-1">
              <strong className="block text-emerald-900 font-semibold">Gestión de Variables Segura:</strong>
              <p className="text-emerald-800">
                La URL del backend está aislada en <code className="bg-emerald-100 px-1 py-0.5 rounded font-mono font-bold">.env.local</code>.
                No se muestra ni se permite ingresar URLs en la pantalla para proteger las credenciales contra ataques o accesos no autorizados.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-slate-700 font-semibold mb-1">Modo de Operación</label>
            <div className="flex items-center space-x-3 mt-1">
              <label className="flex items-center space-x-1.5 cursor-pointer">
                <input
                  type="radio"
                  name="mode"
                  checked={!isMock}
                  onChange={() => setIsMock(false)}
                  className="text-decorm-600 focus:ring-decorm-500"
                />
                <span className="font-medium text-slate-800">Google Apps Script Web App</span>
              </label>
              <label className="flex items-center space-x-1.5 cursor-pointer">
                <input
                  type="radio"
                  name="mode"
                  checked={isMock}
                  onChange={() => setIsMock(true)}
                  className="text-decorm-600 focus:ring-decorm-500"
                />
                <span className="font-medium text-slate-800">Modo Demo / Simulación Local</span>
              </label>
            </div>
          </div>

          {/* Backend Info Card */}
          <div className="border border-slate-200 rounded-lg p-3 bg-slate-50 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-slate-600 font-medium flex items-center space-x-1.5">
                <Database className="w-3.5 h-3.5 text-slate-500" />
                <span>Origen de Conexión</span>
              </span>
              {hasEnvUrl ? (
                <span className="inline-flex items-center space-x-1 text-[11px] font-semibold text-emerald-700 bg-emerald-100/70 px-2 py-0.5 rounded-full">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                  <span>Configurado en .env</span>
                </span>
              ) : (
                <span className="inline-flex items-center space-x-1 text-[11px] font-semibold text-amber-700 bg-amber-100/70 px-2 py-0.5 rounded-full">
                  <AlertTriangle className="w-3 h-3 text-amber-600" />
                  <span>Pendiente .env.local</span>
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500">
              {isMock
                ? 'Operando con el motor de cálculo y base de datos local en memoria.'
                : 'Conectando con Google Sheets mediante las credenciales configuradas en el entorno.'}
            </p>
          </div>

          {/* Test connection */}
          <div className="pt-1">
            <button
              type="button"
              onClick={handleTestConnection}
              disabled={isTesting}
              className="w-full py-2 px-3 rounded-lg border border-slate-300 hover:bg-slate-100 text-slate-700 font-semibold flex items-center justify-center space-x-2 transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isTesting ? 'animate-spin' : ''}`} />
              <span>Verificar Conectividad con Servidor</span>
            </button>

            {testResult && (
              <div
                className={`mt-2.5 p-2.5 rounded-lg text-[11px] font-medium flex items-start space-x-2 ${
                  testResult.ok ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-red-50 text-red-800 border border-red-200'
                }`}
              >
                <span>{testResult.ok ? '✓' : '✗'}</span>
                <span>{testResult.message}</span>
              </div>
            )}
          </div>
        </div>

        <div className="p-3 bg-slate-50 border-t border-slate-200 flex justify-end space-x-2 text-xs">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded border border-slate-300 text-slate-600 hover:bg-slate-100 font-medium"
          >
            Cerrar
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="px-4 py-1.5 rounded bg-decorm-700 hover:bg-decorm-800 text-white font-semibold"
          >
            Guardar Cambios
          </button>
        </div>
      </div>
    </div>
  );
};
