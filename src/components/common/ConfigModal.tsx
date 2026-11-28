import React, { useState } from 'react';
import { AppsScriptClient } from '../../services/appsScriptClient';
import { Settings, X, RefreshCw, Eye, EyeOff, ShieldCheck, ShieldAlert } from 'lucide-react';

interface ConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
}

export const ConfigModal: React.FC<ConfigModalProps> = ({ isOpen, onClose, onSaved }) => {
  const [url, setUrl] = useState<string>(AppsScriptClient.getEndpointUrl());
  const [showUrl, setShowUrl] = useState<boolean>(false);
  const [isMock, setIsMock] = useState<boolean>(AppsScriptClient.isMockMode());
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [isTesting, setIsTesting] = useState<boolean>(false);

  const isEnvConfigured = Boolean(import.meta.env.VITE_APPS_SCRIPT_URL);

  if (!isOpen) return null;

  const handleSave = () => {
    AppsScriptClient.setEndpointUrl(url);
    AppsScriptClient.setMockMode(isMock);
    onSaved();
    onClose();
  };

  const handleTestConnection = async () => {
    setIsTesting(true);
    setTestResult(null);
    try {
      if (isMock) {
        setTestResult({ ok: true, message: 'Mock Apps Script Backend funcionando correctamente (100% Offline).' });
      } else {
        const targetUrl = url || import.meta.env.VITE_APPS_SCRIPT_URL;
        if (!targetUrl) {
          setTestResult({ ok: false, message: 'No hay URL configurada en .env ni en el formulario.' });
          return;
        }
        const res = await fetch(targetUrl, { method: 'GET' });
        const json = await res.json();
        if (json.ok) {
          setTestResult({
            ok: true,
            message: `Conexión exitosa con ${json.service} v${json.version} (${json.company})`,
          });
        } else {
          setTestResult({ ok: false, message: 'La URL respondió pero no con el servicio PLANILLA_2026_API.' });
        }
      }
    } catch (err: any) {
      setTestResult({ ok: false, message: `Error al conectar: ${err.message}` });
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
            <h3 className="font-bold text-sm tracking-tight">Conexión Segura Apps Script</h3>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4 text-xs">
          {/* Security Banner */}
          <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg flex items-start space-x-2 text-amber-900">
            <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-[11px] leading-tight">
              <strong>Protección de Credenciales:</strong> La URL de ejecución de Apps Script contiene acceso de API confidencial. Está enmascarada por seguridad visual y se gestiona mediante <code className="bg-amber-100 px-1 rounded">.env.local</code> fuera de Git.
            </div>
          </div>

          <div>
            <label className="block text-slate-700 font-semibold mb-1">Modo de Operación</label>
            <div className="flex items-center space-x-3 mt-1">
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
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              En modo demo puedes probar cálculos, flujos y boletas sin conexión a internet ni a Google Drive.
            </p>
          </div>

          {!isMock && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-slate-700 font-semibold">
                  URL de Despliegue (Enmascarada)
                </label>
                {isEnvConfigured && (
                  <span className="inline-flex items-center space-x-1 text-[10px] text-emerald-700 font-medium bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                    <ShieldCheck className="w-3 h-3 text-emerald-600" />
                    <span>Cargada desde .env.local</span>
                  </span>
                )}
              </div>

              <div className="relative">
                <input
                  type={showUrl ? 'text' : 'password'}
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://script.google.com/macros/s/••••••••/exec"
                  className="w-full border border-slate-300 rounded px-2.5 py-1.5 pr-8 font-mono text-[11px] focus:ring-1 focus:ring-decorm-500 tracking-wider bg-slate-50 focus:bg-white"
                />
                <button
                  type="button"
                  onClick={() => setShowUrl(!showUrl)}
                  className="absolute right-2 top-2 text-slate-400 hover:text-slate-600"
                  title={showUrl ? 'Ocultar URL' : 'Mostrar URL'}
                >
                  {showUrl ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
              <p className="text-[10px] text-slate-400 mt-1">
                La URL real se almacena cifrada en sesión o en <code className="bg-slate-100 px-1 rounded">.env.local</code>.
              </p>
            </div>
          )}

          {/* Test connection */}
          <div className="pt-2">
            <button
              type="button"
              onClick={handleTestConnection}
              disabled={isTesting || (!isMock && !url && !import.meta.env.VITE_APPS_SCRIPT_URL)}
              className="w-full py-1.5 px-3 rounded border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold flex items-center justify-center space-x-1.5 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isTesting ? 'animate-spin' : ''}`} />
              <span>Probar Conectividad con Servidor</span>
            </button>

            {testResult && (
              <div
                className={`mt-2 p-2.5 rounded text-[11px] font-medium flex items-start space-x-1.5 ${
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
            Guardar Configuración
          </button>
        </div>
      </div>
    </div>
  );
};
