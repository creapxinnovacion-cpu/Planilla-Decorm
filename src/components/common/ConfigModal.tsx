import React, { useState } from 'react';
import { AppsScriptClient } from '../../services/appsScriptClient';
import { Settings, X, RefreshCw } from 'lucide-react';

interface ConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
}

export const ConfigModal: React.FC<ConfigModalProps> = ({ isOpen, onClose, onSaved }) => {
  const [url, setUrl] = useState<string>(AppsScriptClient.getEndpointUrl());
  const [isMock, setIsMock] = useState<boolean>(AppsScriptClient.isMockMode());
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [isTesting, setIsTesting] = useState<boolean>(false);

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
        const res = await fetch(url, { method: 'GET' });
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
    <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-xl shadow-xl max-w-md w-full overflow-hidden border border-slate-200">
        <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Settings className="w-4 h-4 text-decorm-700" />
            <h3 className="font-bold text-slate-900 text-sm">Configuración de Conexión Apps Script</h3>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4 text-xs">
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
              En modo demo puedes probar cálculos, flujos y boletas sin necesidad de desplegar el libro en Google Drive.
            </p>
          </div>

          {!isMock && (
            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                URL de Despliegue de Apps Script (doPost Web App)
              </label>
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://script.google.com/macros/s/.../exec"
                className="w-full border border-slate-300 rounded px-2.5 py-1.5 font-mono text-[11px] focus:ring-1 focus:ring-decorm-500"
              />
              <p className="text-[10px] text-slate-400 mt-1">
                Asegúrate de que el despliegue esté configurado como &ldquo;Ejecutar como: Yo&rdquo; y &ldquo;Quién tiene acceso: Cualquier persona&rdquo;.
              </p>
            </div>
          )}

          {/* Test connection */}
          <div className="pt-2">
            <button
              type="button"
              onClick={handleTestConnection}
              disabled={isTesting || (!isMock && !url)}
              className="w-full py-1.5 px-3 rounded border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold flex items-center justify-center space-x-1.5 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isTesting ? 'animate-spin' : ''}`} />
              <span>Probar Conectividad</span>
            </button>

            {testResult && (
              <div
                className={`mt-2 p-2 rounded text-[11px] font-medium flex items-start space-x-1.5 ${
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
            Cancelar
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
