import React, { useEffect, useRef, useState } from 'react';
import { ShieldCheck, X, CheckCircle2, AlertCircle, LogOut, Loader2, Mail, Lock, Eye, EyeOff } from 'lucide-react';
import { storageRepository, type EstadoSesion } from '../services/storageRepository';
import { mensajeErrorAuth } from '../services/firebase';
import { UserProfile } from '../types';

interface AdminLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  estadoSesion: EstadoSesion;
  currentUser: UserProfile;
  ultimoRechazo: string | null;
}

/** Logo "G" de Google (SVG oficial simplificado, sin dependencias). */
export const LogoGoogle: React.FC<{ className?: string }> = ({ className }) => (
  <svg className={className} viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
    <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
  </svg>
);

/** Botón "Ingresar con Google" reutilizable (modal y pantallas bloqueadas). */
export const BotonIngresarGoogle: React.FC<{ id?: string; onError?: (msg: string) => void }> = ({
  id,
  onError,
}) => {
  const [enCurso, setEnCurso] = useState(false);
  const handleClick = async () => {
    setEnCurso(true);
    try {
      await storageRepository.ingresarConGoogle();
    } catch (err) {
      const msg = mensajeErrorAuth(err);
      if (msg && onError) onError(msg);
    } finally {
      setEnCurso(false);
    }
  };
  return (
    <button
      id={id}
      type="button"
      onClick={handleClick}
      disabled={enCurso}
      className="w-full py-3 px-5 rounded-2xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.12] disabled:opacity-70 text-[#F4F7F8] font-semibold text-sm flex items-center justify-center gap-3 transition-all cursor-pointer active:scale-[0.98]"
    >
      {enCurso ? <Loader2 className="w-5 h-5 animate-spin" /> : <LogoGoogle className="w-5 h-5" />}
      <span>{enCurso ? 'Abriendo Google…' : 'Ingresar con Google'}</span>
    </button>
  );
};

/**
 * Formulario de ingreso: email + contraseña (principal, cuentas creadas por el dueño
 * en Firebase Auth) y Google como alternativa. No hay alta de cuentas nuevas.
 */
export const FormularioIngreso: React.FC<{ idPrefijo: string }> = ({ idPrefijo }) => {
  const [email, setEmail] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [verContrasena, setVerContrasena] = useState(false);
  const [enCurso, setEnCurso] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const ingresar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setEnCurso(true);
    try {
      await storageRepository.ingresarConEmail(email, contrasena);
    } catch (err) {
      setErrorMsg(mensajeErrorAuth(err) || 'No se pudo ingresar. Probá de nuevo.');
    } finally {
      setEnCurso(false);
    }
  };

  const olvide = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    if (!email.trim()) {
      setErrorMsg('Escribí tu email arriba y volvé a tocar "¿Olvidaste tu contraseña?".');
      return;
    }
    try {
      await storageRepository.recuperarContrasena(email);
      setInfoMsg(`Si ${email.trim()} tiene una cuenta, te llegó un mail para elegir una contraseña nueva.`);
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/user-not-found') {
        // No revelamos qué emails existen
        setInfoMsg(`Si ${email.trim()} tiene una cuenta, te llegó un mail para elegir una contraseña nueva.`);
      } else {
        setErrorMsg(mensajeErrorAuth(err) || 'No se pudo enviar el mail. Probá de nuevo.');
      }
    }
  };

  const campo =
    'w-full pl-10 pr-4 py-3 rounded-xl bg-[#1A1C20] border border-white/[0.1] text-sm text-[#F4F7F8] placeholder-[#9AA8B6]/60 focus:border-[#00CCF2] focus:ring-1 focus:ring-[#00CCF2] outline-none';

  return (
    <div className="space-y-4">
      <form onSubmit={ingresar} className="space-y-3" id={`${idPrefijo}-form-email`}>
        <label className="block space-y-1.5">
          <span className="text-xs font-semibold text-[#F4F7F8]">Email</span>
          <span className="relative block">
            <Mail className="w-4 h-4 text-[#9AA8B6] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id={`${idPrefijo}-email`}
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tu@email.com"
              className={campo}
            />
          </span>
        </label>
        <label className="block space-y-1.5">
          <span className="text-xs font-semibold text-[#F4F7F8]">Contraseña</span>
          <span className="relative block">
            <Lock className="w-4 h-4 text-[#9AA8B6] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id={`${idPrefijo}-password`}
              type={verContrasena ? 'text' : 'password'}
              required
              autoComplete="current-password"
              value={contrasena}
              onChange={(e) => setContrasena(e.target.value)}
              placeholder="••••••••"
              className={`${campo} pr-11`}
            />
            <button
              type="button"
              onClick={() => setVerContrasena(!verContrasena)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9AA8B6] hover:text-white p-1 cursor-pointer"
              aria-label={verContrasena ? 'Ocultar contraseña' : 'Ver contraseña'}
            >
              {verContrasena ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </span>
        </label>
        <div className="flex justify-end">
          <button
            type="button"
            id={`${idPrefijo}-olvide`}
            onClick={olvide}
            className="text-[11px] font-semibold text-[#00CCF2] hover:underline cursor-pointer"
          >
            ¿Olvidaste tu contraseña?
          </button>
        </div>
        <button
          id={`${idPrefijo}-ingresar`}
          type="submit"
          disabled={enCurso}
          className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-r from-[#00CCF2] via-[#00B4D8] to-[#0099B8] hover:brightness-110 disabled:opacity-70 text-[#0D0D0D] font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all shadow-[0_0_25px_rgba(0,204,242,0.35)] cursor-pointer active:scale-[0.98]"
        >
          {enCurso ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
          <span>Ingresar</span>
        </button>
      </form>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-[#F21616]/15 border border-[#F21616]/40 text-[#F21616] text-xs flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}
      {infoMsg && (
        <div className="p-3 rounded-xl bg-[#00CCF2]/10 border border-[#00CCF2]/40 text-[#00CCF2] text-xs flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{infoMsg}</span>
        </div>
      )}

      <div className="flex items-center gap-3 text-[10px] uppercase tracking-widest text-[#9AA8B6]">
        <span className="flex-1 h-px bg-white/[0.08]" />o<span className="flex-1 h-px bg-white/[0.08]" />
      </div>
      <BotonIngresarGoogle id={`${idPrefijo}-google`} onError={setErrorMsg} />
    </div>
  );
};

export const AdminLoginModal: React.FC<AdminLoginModalProps> = ({
  isOpen,
  onClose,
  estadoSesion,
  currentUser,
  ultimoRechazo,
}) => {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const estadoAlAbrir = useRef<EstadoSesion | null>(null);

  // Al abrir, se recuerda el estado; si pasa de anónimo a admin, el modal se cierra solo.
  useEffect(() => {
    if (isOpen) {
      estadoAlAbrir.current = estadoSesion;
      setErrorMsg(null);
    } else {
      estadoAlAbrir.current = null;
      storageRepository.limpiarUltimoRechazo();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && estadoSesion === 'admin' && estadoAlAbrir.current !== 'admin') onClose();
  }, [isOpen, estadoSesion, onClose]);

  if (!isOpen) return null;

  const esAdmin = estadoSesion === 'admin';

  return (
    <div
      id="modal-admin-login"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-admin-login-titulo"
    >
      <div className="relative w-full max-w-md rounded-3xl bg-[#131416] border border-white/[0.12] shadow-[0_25px_70px_rgba(0,0,0,0.8)] overflow-hidden">
        <div className="relative p-6 pb-4 border-b border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#F21616] to-[#F27D16] text-white flex items-center justify-center shadow-[0_0_20px_rgba(242,22,22,0.4)]">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h3 id="modal-admin-login-titulo" className="text-base font-black text-[#F4F7F8] tracking-tight">
                Ingreso del taller
              </h3>
              <p className="text-[11px] text-[#9AA8B6]">Solo cuentas autorizadas</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-[#9AA8B6] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Cerrar ventana de ingreso"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {esAdmin ? (
            <div className="p-4 rounded-2xl bg-[#00CCF2]/10 border border-[#00CCF2]/30 space-y-3">
              <div className="flex items-center gap-2 text-[#00CCF2] font-bold text-xs">
                <CheckCircle2 className="w-4 h-4" />
                <span>Sesión activa</span>
              </div>
              <p className="text-xs text-[#F4F7F8] font-semibold break-all">{currentUser.email}</p>
              <p className="text-xs text-[#9AA8B6] leading-relaxed">
                Tenés acceso a recepción, órdenes, historial, catálogo y turnos. Los cambios se guardan en la nube y se ven en
                todos los dispositivos.
              </p>
              <button
                type="button"
                id="btn-admin-logout"
                onClick={async () => {
                  await storageRepository.cerrarSesion();
                  onClose();
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-white/[0.08] hover:bg-[#F21616]/20 hover:text-[#F21616] border border-white/[0.1] text-xs font-semibold text-[#F4F7F8] flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Cerrar sesión</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-xs text-[#9AA8B6] leading-relaxed">
                Ingresá con la cuenta del taller. Si la cuenta no está autorizada, no se abre nada y la sesión se cierra.
              </p>

              {estadoSesion === 'cargando' ? (
                <div className="flex items-center justify-center gap-2 text-xs text-[#9AA8B6] py-3">
                  <Loader2 className="w-4 h-4 animate-spin" /> Revisando sesión…
                </div>
              ) : (
                <FormularioIngreso idPrefijo="admin-login" />
              )}

              {ultimoRechazo && (
                <div
                  id="admin-login-rechazo"
                  className="p-3 rounded-xl bg-[#F21616]/15 border border-[#F21616]/40 text-[#F21616] text-xs flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    La cuenta <strong className="break-all">{ultimoRechazo}</strong> no tiene acceso de administrador. Ingresá con
                    una cuenta autorizada.
                  </span>
                </div>
              )}

              {errorMsg && (
                <div className="p-3 rounded-xl bg-[#F21616]/15 border border-[#F21616]/40 text-[#F21616] text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
