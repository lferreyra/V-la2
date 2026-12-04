import React, { useState } from 'react';
import { Lock, Loader2, AlertCircle, ArrowLeft } from 'lucide-react';
import { BotonIngresarGoogle } from './AdminLoginModal';
import type { EstadoSesion } from '../services/storageRepository';

interface AccesoRestringidoProps {
  estadoSesion: EstadoSesion;
  /** true si hay admin pero todavía no llegaron los datos de Firestore. */
  cargandoDatos?: boolean;
  ultimoRechazo: string | null;
  onVolver: () => void;
}

/** Lo que ve cualquiera que no sea admin al entrar a una vista interna. */
export const AccesoRestringido: React.FC<AccesoRestringidoProps> = ({
  estadoSesion,
  cargandoDatos,
  ultimoRechazo,
  onVolver,
}) => {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (estadoSesion === 'cargando' || cargandoDatos) {
    return (
      <div id="acceso-cargando" className="max-w-md mx-auto px-4 py-24 flex flex-col items-center gap-3 text-[#9AA8B6] text-sm">
        <Loader2 className="w-6 h-6 animate-spin text-[#00CCF2]" />
        <span>{cargandoDatos ? 'Cargando datos del taller…' : 'Revisando sesión…'}</span>
      </div>
    );
  }

  return (
    <div id="acceso-restringido" className="max-w-md mx-auto px-4 py-16 sm:py-24">
      <div className="rounded-3xl bg-[#131416] border border-white/[0.1] p-6 sm:p-8 space-y-5 shadow-[0_25px_70px_rgba(0,0,0,0.6)]">
        <div className="w-12 h-12 rounded-2xl bg-[#F21616]/15 border border-[#F21616]/40 text-[#F21616] flex items-center justify-center">
          <Lock className="w-6 h-6" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-xl font-black text-[#F4F7F8] tracking-tight">Sistema interno del taller</h1>
          <p className="text-sm text-[#9AA8B6] leading-relaxed">
            Recepción, órdenes, historial y panel de administración son solo para el personal autorizado. Ingresá con la
            cuenta de Google del taller.
          </p>
        </div>

        <BotonIngresarGoogle id="btn-gate-login-google" onError={setErrorMsg} />

        {ultimoRechazo && (
          <div className="p-3 rounded-xl bg-[#F21616]/15 border border-[#F21616]/40 text-[#F21616] text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              La cuenta <strong className="break-all">{ultimoRechazo}</strong> no tiene acceso de administrador.
            </span>
          </div>
        )}
        {errorMsg && (
          <div className="p-3 rounded-xl bg-[#F21616]/15 border border-[#F21616]/40 text-[#F21616] text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <button
          type="button"
          id="btn-gate-volver"
          onClick={onVolver}
          className="w-full py-2.5 rounded-xl text-xs font-semibold text-[#9AA8B6] hover:text-white flex items-center justify-center gap-2 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Volver a la web
        </button>
      </div>
    </div>
  );
};
