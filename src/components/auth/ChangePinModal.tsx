import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { KeyRound, X, Check, AlertCircle } from 'lucide-react';

interface ChangePinModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ChangePinModal: React.FC<ChangePinModalProps> = ({ isOpen, onClose }) => {
  const { user, changePin } = useAuth();
  const [newPin, setNewPin] = useState<string>('');
  const [confirmPin, setConfirmPin] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  if (!isOpen) return null;

  const allowedUsers = ['manuel', 'rocio', 'cristian'];
  const canChange = user && allowedUsers.includes(user.username);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!canChange) {
      setError('Solo Manuel, Rocío y Cristian tienen autorización para cambiar contraseña.');
      return;
    }

    if (!/^\d{4,6}$/.test(newPin)) {
      setError('El nuevo PIN debe contener entre 4 y 6 dígitos numéricos.');
      return;
    }

    if (newPin !== confirmPin) {
      setError('Los PINs ingresados no coinciden.');
      return;
    }

    setIsSubmitting(true);
    const res = await changePin(newPin);
    setIsSubmitting(false);

    if (res.ok) {
      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        onClose();
      }, 2000);
    } else {
      setError(res.error || 'Error al actualizar el PIN.');
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full overflow-hidden border border-slate-200">
        <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <KeyRound className="w-4 h-4 text-decorm-700" />
            <h3 className="font-bold text-slate-900 text-sm">Cambiar PIN / Contraseña</h3>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5">
          {!canChange ? (
            <div className="text-center py-4 space-y-2">
              <AlertCircle className="w-10 h-10 text-amber-500 mx-auto" />
              <h4 className="font-bold text-slate-900 text-sm">Acceso Restringido</h4>
              <p className="text-xs text-slate-500">
                De acuerdo a las políticas de seguridad, el cambio de contraseña está reservado únicamente para{' '}
                <strong className="text-slate-700">Manuel</strong>, <strong className="text-slate-700">Rocío</strong> y{' '}
                <strong className="text-slate-700">Cristian</strong>.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-3 px-4 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
              >
                Cerrar
              </button>
            </div>
          ) : success ? (
            <div className="text-center py-6 space-y-2">
              <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
                <Check className="w-6 h-6 stroke-[3]" />
              </div>
              <h4 className="font-bold text-slate-900 text-sm">PIN Actualizado</h4>
              <p className="text-xs text-slate-500">
                Tu nuevo PIN ha sido registrado y se utilizará en tu próximo inicio de sesión.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              <div>
                <span className="text-[11px] text-slate-500">Usuario activo:</span>
                <p className="font-bold text-slate-900 text-sm">{user?.nombre || user?.username}</p>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Nuevo PIN (4 a 6 dígitos)</label>
                <input
                  type="password"
                  required
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={6}
                  value={newPin}
                  onChange={(e) => {
                    const clean = e.target.value.replace(/\D/g, '').slice(0, 6);
                    setNewPin(clean);
                  }}
                  onKeyDown={(e) => {
                    if (
                      !/^\d$/.test(e.key) &&
                      !['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Tab', 'Enter'].includes(e.key) &&
                      !e.ctrlKey &&
                      !e.metaKey
                    ) {
                      e.preventDefault();
                    }
                  }}
                  placeholder="ej: 123456"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 font-mono tracking-widest text-center text-sm focus:ring-1 focus:ring-decorm-500"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Confirmar Nuevo PIN</label>
                <input
                  type="password"
                  required
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={6}
                  value={confirmPin}
                  onChange={(e) => {
                    const clean = e.target.value.replace(/\D/g, '').slice(0, 6);
                    setConfirmPin(clean);
                  }}
                  onKeyDown={(e) => {
                    if (
                      !/^\d$/.test(e.key) &&
                      !['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Tab', 'Enter'].includes(e.key) &&
                      !e.ctrlKey &&
                      !e.metaKey
                    ) {
                      e.preventDefault();
                    }
                  }}
                  placeholder="repetir PIN"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 font-mono tracking-widest text-center text-sm focus:ring-1 focus:ring-decorm-500"
                />
              </div>

              {error && (
                <div className="p-2.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 font-medium">
                  {error}
                </div>
              )}

              <div className="pt-2 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-1.5 rounded-lg bg-decorm-700 hover:bg-decorm-800 text-white font-bold disabled:opacity-50"
                >
                  {isSubmitting ? 'Guardando...' : 'Guardar PIN'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
