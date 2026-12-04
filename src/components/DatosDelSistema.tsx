import React, { useState } from 'react';
import { Database, UploadCloud, Loader2, CheckCircle2, AlertCircle, X, RefreshCw } from 'lucide-react';
import { storageRepository } from '../services/storageRepository';

/**
 * Tarjeta del panel admin para la puesta en marcha:
 *  - "Cargar datos iniciales": sube el taller y el catálogo por defecto si Firestore está vacío.
 *  - "Importar datos de este navegador": migra (una vez) lo que la versión anterior
 *    guardaba en localStorage, sin los datos de ejemplo. Pide confirmación dentro de la UI.
 *  - "Regenerar consultas públicas": reescribe el historial público (sin datos personales)
 *    que la landing consulta por patente + DNI, y borra los que ya no corresponden.
 * Se re-renderiza con App (que escucha al repositorio), así que lee el estado en cada render.
 */
export const DatosDelSistema: React.FC = () => {
  const [trabajando, setTrabajando] = useState<'semilla' | 'importar' | 'consultas' | null>(null);
  const [confirmarImportacion, setConfirmarImportacion] = useState(false);
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null);

  const publico = storageRepository.getEstadoDatosPublicos();
  const heredados = storageRepository.getDatosLocalesHeredados();
  const faltaSemilla = publico.cargado && (!publico.tallerExiste || publico.cantidadServicios === 0);

  const cargarIniciales = async () => {
    setTrabajando('semilla');
    setMensaje(null);
    try {
      const r = await storageRepository.cargarDatosIniciales();
      const partes = [r.taller ? 'datos del taller' : '', r.servicios ? `${r.servicios} servicios` : ''].filter(Boolean);
      setMensaje({
        ok: true,
        texto: partes.length ? `Listo: se cargaron ${partes.join(' y ')}.` : 'Ya había datos en la nube: no se tocó nada.',
      });
    } catch (err) {
      console.error(err);
      setMensaje({ ok: false, texto: 'No se pudieron cargar los datos iniciales. Revisá la conexión y probá de nuevo.' });
    } finally {
      setTrabajando(null);
    }
  };

  const importar = async () => {
    setTrabajando('importar');
    setMensaje(null);
    try {
      const n = await storageRepository.importarDatosLocales();
      setMensaje({ ok: true, texto: `Importación terminada: ${n} registros subidos a la nube.` });
      setConfirmarImportacion(false);
    } catch (err) {
      console.error(err);
      setMensaje({ ok: false, texto: 'La importación falló a mitad de camino. Podés reintentar: no duplica registros.' });
    } finally {
      setTrabajando(null);
    }
  };

  const regenerarConsultas = async () => {
    setTrabajando('consultas');
    setMensaje(null);
    try {
      const r = await storageRepository.regenerarConsultasPublicas();
      setMensaje({
        ok: true,
        texto:
          `Consultas públicas al día: ${r.publicadas} publicadas` +
          (r.borradas ? `, ${r.borradas} viejas borradas` : '') +
          (r.sinDni ? `. ${r.sinDni} ${r.sinDni === 1 ? 'auto no tiene' : 'autos no tienen'} DNI del titular cargado y no se pueden consultar.` : '.'),
      });
    } catch (err: unknown) {
      console.error(err);
      const code = (err as { code?: string })?.code;
      setMensaje({
        ok: false,
        texto:
          code === 'permission-denied'
            ? 'Firestore rechazó la escritura: hay que publicar las reglas nuevas (colección consultas).'
            : 'No se pudieron regenerar las consultas públicas. Revisá la conexión y probá de nuevo.',
      });
    } finally {
      setTrabajando(null);
    }
  };

  const resumen = heredados
    ? [
        [heredados.clientes.length, 'clientes'],
        [heredados.vehiculos.length, 'vehículos'],
        [heredados.ordenes.length, 'órdenes'],
        [heredados.recordatorios.length, 'recordatorios'],
        [heredados.turnos.length, 'turnos'],
        [heredados.servicios.length, 'servicios del catálogo'],
        [heredados.horarios.length, 'configuraciones de horario'],
      ].filter(([n]) => (n as number) > 0)
    : [];

  return (
    <div
      id="panel-datos-del-sistema"
      className="mb-8 p-5 rounded-3xl bg-[#131416] border border-[#00CCF2]/30 space-y-4 shadow-[0_10px_30px_rgba(0,204,242,0.08)]"
    >
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-2xl bg-[#00CCF2]/15 border border-[#00CCF2]/30 text-[#00CCF2] flex items-center justify-center">
          <Database className="w-5 h-5" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-[#F4F7F8]">Datos del sistema</h3>
          <p className="text-xs text-[#9AA8B6]">Puesta en marcha de la base en la nube (Firestore).</p>
        </div>
      </div>

      {faltaSemilla && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-white/[0.03] border border-white/[0.08]">
          <p className="text-xs text-[#CFD6DC] leading-relaxed">
            La nube todavía no tiene {!publico.tallerExiste ? 'los datos del taller' : ''}
            {!publico.tallerExiste && publico.cantidadServicios === 0 ? ' ni ' : ''}
            {publico.cantidadServicios === 0 ? 'el catálogo de servicios' : ''}. Se cargan los valores por defecto (sin
            clientes ni órdenes de ejemplo) y después los editás desde este panel.
          </p>
          <button
            id="btn-cargar-datos-iniciales"
            type="button"
            disabled={trabajando !== null}
            onClick={cargarIniciales}
            className="shrink-0 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#00CCF2] to-[#00B4D8] text-[#0D0D0D] font-bold text-xs flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            {trabajando === 'semilla' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Database className="w-4 h-4" />}
            Cargar datos iniciales
          </button>
        </div>
      )}

      {heredados && (
        <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-3">
          <p className="text-xs text-[#CFD6DC] leading-relaxed">
            Este navegador tiene datos guardados por la versión anterior del sistema
            {resumen.length ? `: ${resumen.map(([n, t]) => `${n} ${t}`).join(', ')}` : ''}
            {heredados.taller ? (resumen.length ? ', más los datos del taller' : ': datos del taller') : ''}. Los datos de
            ejemplo no se suben.
          </p>
          {!confirmarImportacion ? (
            <div className="flex flex-col sm:flex-row gap-2">
              <button
                id="btn-importar-datos-navegador"
                type="button"
                disabled={trabajando !== null}
                onClick={() => setConfirmarImportacion(true)}
                className="px-4 py-2.5 rounded-xl bg-[#F27D16] text-[#0D0D0D] font-bold text-xs flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                <UploadCloud className="w-4 h-4" /> Importar datos de este navegador
              </button>
              <button
                type="button"
                disabled={trabajando !== null}
                onClick={() => storageRepository.descartarDatosLocales()}
                className="px-4 py-2.5 rounded-xl bg-white/[0.06] border border-white/[0.1] text-[#9AA8B6] font-semibold text-xs cursor-pointer"
              >
                No importar
              </button>
            </div>
          ) : (
            <div
              id="confirmar-importacion"
              className="p-3 rounded-xl bg-[#F27D16]/10 border border-[#F27D16]/40 space-y-3"
            >
              <p className="text-xs text-[#F4F7F8] leading-relaxed">
                Se van a subir estos registros a la nube y van a quedar visibles en todos los dispositivos del taller. Si un
                registro ya existe con el mismo identificador, se actualiza con la versión de este navegador. ¿Seguimos?
              </p>
              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  id="btn-confirmar-importacion"
                  type="button"
                  disabled={trabajando !== null}
                  onClick={importar}
                  className="px-4 py-2.5 rounded-xl bg-[#F27D16] text-[#0D0D0D] font-bold text-xs flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                >
                  {trabajando === 'importar' ? <Loader2 className="w-4 h-4 animate-spin" /> : <UploadCloud className="w-4 h-4" />}
                  Sí, importar
                </button>
                <button
                  type="button"
                  disabled={trabajando !== null}
                  onClick={() => setConfirmarImportacion(false)}
                  className="px-4 py-2.5 rounded-xl bg-white/[0.06] border border-white/[0.1] text-[#F4F7F8] font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer"
                >
                  <X className="w-4 h-4" /> Cancelar
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-white/[0.03] border border-white/[0.08]">
        <p className="text-xs text-[#CFD6DC] leading-relaxed">
          Historial público por patente + DNI: se actualiza solo cada vez que guardás una orden, un recordatorio o
          corregís una patente o un DNI. Usá este botón si cambiaste datos desde otro lado o para ponerlo todo al día.
        </p>
        <button
          id="btn-regenerar-consultas"
          type="button"
          disabled={trabajando !== null}
          onClick={regenerarConsultas}
          className="shrink-0 px-4 py-2.5 rounded-xl bg-white/[0.06] border border-[#00CCF2]/40 text-[#00CCF2] font-bold text-xs flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
        >
          {trabajando === 'consultas' ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
          Regenerar consultas públicas
        </button>
      </div>

      {mensaje && (
        <div
          className={`p-3 rounded-xl text-xs flex items-start gap-2 border ${
            mensaje.ok
              ? 'bg-[#28C98B]/10 border-[#28C98B]/40 text-[#28C98B]'
              : 'bg-[#F21616]/15 border-[#F21616]/40 text-[#F21616]'
          }`}
        >
          {mensaje.ok ? <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" /> : <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />}
          <span className="flex-1">{mensaje.texto}</span>
          <button type="button" onClick={() => setMensaje(null)} aria-label="Cerrar aviso" className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
