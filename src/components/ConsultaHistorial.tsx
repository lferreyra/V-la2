import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, CalendarClock, Gauge, Loader2, MessageCircle, SearchX, Wrench, AlertTriangle } from 'lucide-react';
import { storageRepository } from '../services/storageRepository';
import { WHATSAPP_CONFIG } from '../utils/whatsapp';
import {
  normalizarDni,
  normalizarPatenteConsulta,
  patenteParaMostrar,
  type ConsultaPublica,
} from '../utils/consultaPublica';
import type { OrderStatus } from '../types';

/** Pausa mínima entre dos consultas (anti-abuso básico; el `list` ya está negado en las reglas). */
const PAUSA_ENTRE_CONSULTAS_MS = 1500;

export type EstadoConsulta =
  | { tipo: 'inicial' }
  | { tipo: 'cargando' }
  | { tipo: 'encontrado'; datos: ConsultaPublica }
  | { tipo: 'no-encontrado'; patente: string }
  | { tipo: 'error' };

const ETIQUETA_ESTADO: Record<OrderStatus, string> = {
  recibido: 'Recibido',
  'inspección': 'En revisión',
  presupuesto: 'Presupuesto',
  aprobado: 'Aprobado',
  'en trabajo': 'En trabajo',
  listo: 'Listo para retirar',
  cerrado: 'Terminado',
};

const fechaLarga = (iso?: string | null) => {
  if (!iso) return '';
  const valor = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso}T12:00:00` : iso;
  const d = new Date(valor);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('es-AR', { day: 'numeric', month: 'short', year: 'numeric' });
};

const km = (n?: number | null) => (n ? `${n.toLocaleString('es-AR')} km` : '');

const linkWhatsApp = (patente?: string) =>
  WHATSAPP_CONFIG.createCustomUrl(
    patente
      ? `Hola V-LA, quiero consultar el historial de mi auto patente ${patente}.`
      : 'Hola V-LA, quiero consultar el historial de mi auto.',
  );

/** Panel de resultado (también se usa para previsualizar con datos de ejemplo). */
export const ResultadoConsulta: React.FC<{ estado: EstadoConsulta }> = ({ estado }) => {
  if (estado.tipo === 'inicial' || estado.tipo === 'cargando') return null;

  if (estado.tipo === 'no-encontrado' || estado.tipo === 'error') {
    const noEsta = estado.tipo === 'no-encontrado';
    return (
      <div className="a-res a-res-no" role="status" aria-live="polite" id="consulta-sin-resultado">
        <span className="a-ic">{noEsta ? <SearchX /> : <AlertTriangle />}</span>
        <div>
          <b>{noEsta ? 'No encontramos un auto con esa patente y DNI' : 'No pudimos consultar el historial ahora'}</b>
          <p>
            {noEsta
              ? 'Revisá los datos o escribinos por WhatsApp y te lo pasamos.'
              : 'Probá de nuevo en un rato o escribinos por WhatsApp.'}
          </p>
          <a
            className="a-btn wa"
            href={linkWhatsApp(noEsta ? estado.patente : undefined)}
            target="_blank"
            rel="noopener noreferrer"
          >
            <MessageCircle /> Escribinos por WhatsApp
          </a>
        </div>
      </div>
    );
  }

  const d = estado.datos;
  const visitas = Array.isArray(d.visitas) ? d.visitas : [];
  const prox = d.proximoService;
  const auto = [d.marca, d.modelo].filter(Boolean).join(' ');
  const detalle = [d.version, d.anio ? String(d.anio) : ''].filter(Boolean).join(' · ');

  return (
    <div className="a-res" role="status" aria-live="polite" id="consulta-resultado">
      <div className="a-reshd">
        <span className="a-plate">
          <small>AR</small>
          {d.patente}
        </span>
        <div>
          <b>{auto || 'Tu auto'}</b>
          <span>
            {[detalle, d.kmActual ? `${km(d.kmActual)} registrados` : ''].filter(Boolean).join(' · ')}
          </span>
        </div>
      </div>

      {prox && (
        <div className="a-prox">
          <span className="a-ic"><CalendarClock /></span>
          <div>
            <small>Próximo service</small>
            <b>{prox.titulo}</b>
            <span>{[fechaLarga(prox.fecha), prox.km ? `o a los ${km(prox.km)}` : ''].filter(Boolean).join(' ')}</span>
          </div>
        </div>
      )}

      {visitas.length === 0 ? (
        <p className="a-resvacio">Todavía no hay visitas cargadas para este auto.</p>
      ) : (
        <ol className="a-tl">
          {visitas.map((v, i) => (
            <li key={`${v.fecha}-${i}`}>
              <div className="a-tlhd">
                <span className="a-tlfe">{fechaLarga(v.fecha)}</span>
                {v.km ? (
                  <span className="a-tlkm"><Gauge /> {km(v.km)}</span>
                ) : null}
                <span className={`a-tlst ${v.estado === 'cerrado' || v.estado === 'listo' ? 'ok' : ''}`}>
                  {ETIQUETA_ESTADO[v.estado] || v.estado}
                </span>
              </div>
              {(v.motivo || v.trabajos) && (
                <p className="a-tltx">
                  {v.motivo && <b>{v.motivo}</b>}
                  {v.motivo && v.trabajos ? ' — ' : ''}
                  {v.trabajos}
                </p>
              )}
              {v.repuestos?.length > 0 && (
                <ul className="a-tlrp">
                  {v.repuestos.map((r, j) => (
                    <li key={j}><Wrench /> {r}</li>
                  ))}
                </ul>
              )}
              {v.recomendaciones && <p className="a-tlrec">Recomendación: {v.recomendaciones}</p>}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
};

/** Formulario Patente + DNI de la landing, con el resultado debajo. */
export const ConsultaHistorial: React.FC = () => {
  const [patente, setPatente] = useState('');
  const [dni, setDni] = useState('');
  const [estado, setEstado] = useState<EstadoConsulta>({ tipo: 'inicial' });
  const [enPausa, setEnPausa] = useState(false);
  const [errorForm, setErrorForm] = useState<string | null>(null);
  const resultadoRef = useRef<HTMLDivElement>(null);
  const temporizador = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(temporizador.current), []);

  useEffect(() => {
    if (estado.tipo !== 'inicial' && estado.tipo !== 'cargando') {
      resultadoRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [estado]);

  const cargando = estado.tipo === 'cargando';

  const consultar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cargando || enPausa) return;
    const p = normalizarPatenteConsulta(patente);
    const n = normalizarDni(dni);
    if (p.length < 5 || p.length > 8) {
      setErrorForm('Escribí la patente completa (ej. AB 123 CD o ABC 123).');
      return;
    }
    if (n.length < 6 || n.length > 9) {
      setErrorForm('Escribí el DNI del titular, solo números.');
      return;
    }
    setErrorForm(null);
    setEstado({ tipo: 'cargando' });
    try {
      const datos = await storageRepository.buscarConsultaPublica(p, n);
      setEstado(datos ? { tipo: 'encontrado', datos } : { tipo: 'no-encontrado', patente: patenteParaMostrar(p) });
    } catch (err) {
      console.warn('Consulta de historial fallida', err);
      setEstado({ tipo: 'error' });
    } finally {
      setEnPausa(true);
      temporizador.current = window.setTimeout(() => setEnPausa(false), PAUSA_ENTRE_CONSULTAS_MS);
    }
  };

  return (
    <>
      <form className="a-form" onSubmit={consultar} noValidate>
        <input
          className="a-in"
          type="text"
          name="patente"
          placeholder="Patente · AB 123 CD"
          aria-label="Patente"
          autoComplete="off"
          maxLength={12}
          value={patente}
          onChange={(e) => setPatente(e.target.value)}
        />
        <input
          className="a-in"
          type="text"
          name="dni"
          inputMode="numeric"
          placeholder="DNI del titular"
          aria-label="DNI del titular"
          autoComplete="off"
          maxLength={12}
          value={dni}
          onChange={(e) => setDni(e.target.value.replace(/[^\d.\s]/g, ''))}
        />
        <button id="btn-landing-consultar-historial" type="submit" className="a-btn or" disabled={cargando || enPausa}>
          {cargando ? <Loader2 className="a-spin" /> : null}
          Ver {cargando ? null : <ArrowRight />}
        </button>
      </form>
      {errorForm && <p className="a-formerr" role="alert">{errorForm}</p>}
      <p className="a-formnota">Solo ves el historial si la patente y el DNI coinciden con los del titular.</p>
      <div ref={resultadoRef}>
        <ResultadoConsulta estado={estado} />
      </div>
    </>
  );
};
