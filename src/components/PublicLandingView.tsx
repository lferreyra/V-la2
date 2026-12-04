import React, { useEffect, useRef, useState } from 'react';
import {
  ShieldCheck,
  FileText,
  History,
  ArrowRight,
  CalendarDays,
  Droplet,
  Disc,
  MonitorDot,
  Snowflake,
  Gauge,
  Cog,
  Wrench,
  MapPin,
  Clock,
  ExternalLink,
  MessageCircle,
  Lock,
  LogIn,
  type LucideIcon,
} from 'lucide-react';
import {
  storageRepository,
  formatARS,
  OFFICIAL_WORKSHOP_MAPS_URL,
} from '../services/storageRepository';
import { WHATSAPP_CONFIG } from '../utils/whatsapp';
import type { ServiceCategory } from '../types';
import { ConsultaHistorial } from './ConsultaHistorial';
import './PublicLandingView.css';

// Página de citas de Google Calendar del taller (opción A, Lucas 2026-12-03)
export const TURNOS_URL = 'https://calendar.app.google/AGFvvx8Ua8VYvijN7';

interface PublicLandingViewProps {
  onEnterApp: () => void;
}

const foto = (nombre: string) => `/landing/${nombre}.jpg`;

/* Video del hero: Pexels (licencia libre), video 20693184, 1280x720, 20 s, sin audio. */
const HERO_VIDEO = '/landing/hero-taller-capot.mp4';
const HERO_POSTER = '/landing/hero-taller-capot-poster.jpg';

const prefiereMenosMovimiento = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Video de fondo en loop, mudo. Con "reducir movimiento" queda solo el póster. */
const HeroVideo: React.FC = () => {
  const ref = useRef<HTMLVideoElement>(null);
  const [quieto, setQuieto] = useState(prefiereMenosMovimiento);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    const alCambiar = () => setQuieto(mq.matches);
    mq.addEventListener?.('change', alCambiar);
    return () => mq.removeEventListener?.('change', alCambiar);
  }, []);

  useEffect(() => {
    const v = ref.current;
    if (!v || quieto) return;
    // React no escribe el atributo `muted`: se fuerza la propiedad para que el autoplay no se bloquee.
    v.muted = true;
    v.play().catch(() => {
      /* si el navegador no deja reproducir, queda el póster */
    });
  }, [quieto]);

  return (
    <>
      <div className="a-ph" style={{ backgroundImage: `url(${HERO_POSTER})` }} role="img" aria-label="Mecánico revisando el motor de un auto con el capot abierto" />
      {!quieto && (
        <video
          ref={ref}
          className="a-vid"
          src={HERO_VIDEO}
          poster={HERO_POSTER}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          aria-hidden="true"
          tabIndex={-1}
        />
      )}
    </>
  );
};

const ICONO_POR_CATEGORIA: Record<ServiceCategory, LucideIcon> = {
  mantenimiento: Droplet,
  frenos: Disc,
  electronica: MonitorDot,
  climatizacion: Snowflake,
  suspension: Gauge,
  motor: Cog,
  itv: ShieldCheck,
};

const FOTO_POR_CATEGORIA: Partial<Record<ServiceCategory, string>> = {
  mantenimiento: 'servicio-aceite',
  frenos: 'servicio-frenos',
  suspension: 'servicio-frenos',
  electronica: 'servicio-diagnostico',
  climatizacion: 'servicio-diagnostico',
  itv: 'servicio-diagnostico',
  motor: 'servicio-aceite',
};
const FOTOS_EN_ORDEN = ['servicio-aceite', 'servicio-frenos', 'servicio-diagnostico'];

interface ServicioLanding {
  id: string;
  category: ServiceCategory;
  name: string;
  description: string;
  basePrice: number;
  estimatedDurationMinutes: number;
}

/* Catalogo de respaldo (el del mockup aprobado) por si el taller no cargo servicios */
const SERVICIOS_RESPALDO: ServicioLanding[] = [
  { id: 'fb-1', category: 'mantenimiento', name: 'Mantenimiento 10.000 km', description: 'Aceite sintético, filtros de aceite, aire y habitáculo, y chequeo de 25 puntos.', basePrice: 145000, estimatedDurationMinutes: 60 },
  { id: 'fb-2', category: 'frenos', name: 'Frenos y pastillas', description: 'Limpieza de pinzas, pastillas nuevas y purgado del circuito con líquido DOT 5.1.', basePrice: 180000, estimatedDurationMinutes: 75 },
  { id: 'fb-3', category: 'electronica', name: 'Diagnóstico por escáner', description: 'Lectura y borrado de fallas por OBD y reseteo del aviso de service.', basePrice: 65000, estimatedDurationMinutes: 45 },
  { id: 'fb-4', category: 'climatizacion', name: 'Aire acondicionado', description: 'Carga de gas R1234yf y prueba de pérdidas', basePrice: 95000, estimatedDurationMinutes: 50 },
  { id: 'fb-5', category: 'suspension', name: 'Alineación 3D', description: 'Medición láser y ajuste en ambos ejes', basePrice: 75000, estimatedDurationMinutes: 60 },
  { id: 'fb-6', category: 'itv', name: 'Revisión pre-VTV', description: 'Gases, frenos, tren delantero y luces', basePrice: 55000, estimatedDurationMinutes: 45 },
];

const tienePrecio = (s: ServicioLanding) => typeof s.basePrice === 'number' && s.basePrice > 0;

const linkServicio = (s: ServicioLanding) =>
  WHATSAPP_CONFIG.createCustomUrl(
    tienePrecio(s)
      ? `Hola V-LA, quiero solicitar un turno para "${s.name}" (${formatARS(s.basePrice)}), ¿qué disponibilidad tienen?`
      : `Hola V-LA, quiero solicitar un turno y consultar presupuesto para "${s.name}", ¿qué disponibilidad tienen?`,
  );

/* "V-LA Taller Mecánico, Córdoba, Argentina" -> "Córdoba · Argentina" */
const ciudadDesdeDireccion = (direccion?: string): string => {
  const partes = (direccion || '').split(',').map((p) => p.trim()).filter(Boolean);
  if (partes.length >= 2) return partes.slice(-2).join(' · ');
  return partes[0] || '';
};

export const PublicLandingView: React.FC<PublicLandingViewProps> = ({ onEnterApp }) => {
  const workshop = storageRepository.getCurrentWorkshop();
  const isAddressPublished = workshop.publishAddress !== false;
  const mapsUrl = workshop.googleMapsUrl || OFFICIAL_WORKSHOP_MAPS_URL;
  const direccion = workshop.address || 'V-LA Taller Mecánico, Córdoba, Argentina';

  const catalogo = storageRepository.getWorkshopServices().filter((s) => s.active);
  const servicios: ServicioLanding[] = catalogo.length > 0 ? catalogo : SERVICIOS_RESPALDO;
  const destacados = servicios.slice(0, 3);
  const resto = servicios.slice(3);

  const horarios = (workshop.schedule || 'Lunes a Viernes 08:00 - 19:00')
    .split('|')
    .map((h) => h.trim())
    .filter(Boolean);
  const ciudad = isAddressPublished ? ciudadDesdeDireccion(workshop.address) : '';

  return (
    <div className="vla-a" id="public-landing-page">
      {/* ---------- HERO ---------- */}
      <section className="a-hero">
        <HeroVideo />
        <div className="a-tag">
          {ciudad && (
            <>
              {ciudad}
              <br />
            </>
          )}
          {horarios[0]}
        </div>
        <div className="a-wrap">
          <div className="a-eye c">Taller mecánico · mecánica general</div>
          <h1 className="a-h1">
            Tu auto
            <br />
            en manos
            <br />
            <span className="a-grad">de confianza</span>
          </h1>
          <p className="a-sub">
            Service, frenos, diagnóstico y revisiones de todas las marcas. Presupuesto antes de tocar nada.
          </p>
          <div className="a-ctas">
            <a id="btn-landing-turno-online" className="a-btn or" href={TURNOS_URL} target="_blank" rel="noopener noreferrer">
              Sacar turno online <ArrowRight />
            </a>
            <a
              id="btn-landing-whatsapp-cta"
              className="a-btn ol"
              href={WHATSAPP_CONFIG.bookingUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MessageCircle /> WhatsApp
            </a>
          </div>
          <div className="a-trust">
            <div>
              <span className="a-ic"><CalendarDays /></span>
              <span>Turno<br />online</span>
            </div>
            <div>
              <span className="a-ic"><History /></span>
              <span>Historial<br />por patente</span>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- SERVICIOS ---------- */}
      <section className="a-sv" id="servicios-catalogo">
        <div className="a-wrap">
          <div className="a-svh">
            <div>
              <div className="a-eye dk">Nuestros servicios</div>
              <h2 className="a-h2">
                Todo lo que
                <br />
                tu auto necesita
              </h2>
            </div>
            <p>
              Precios finales publicados en pesos. Si aparece otra pieza para cambiar, te avisamos antes y decidís vos.
            </p>
          </div>

          <div className="a-cards">
            {destacados.map((s, idx) => {
              const Icono = ICONO_POR_CATEGORIA[s.category] || Wrench;
              const imagen = FOTO_POR_CATEGORIA[s.category] || FOTOS_EN_ORDEN[idx % FOTOS_EN_ORDEN.length];
              return (
                <a
                  key={s.id}
                  className="a-cd"
                  href={linkServicio(s)}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={`Pedir turno para ${s.name} por WhatsApp`}
                >
                  <div className="a-ph" style={{ backgroundImage: `url(${foto(imagen)})` }} />
                  <span className="a-ic"><Icono /></span>
                  <h3>{s.name}</h3>
                  <p>{s.description}</p>
                  <div className="a-row">
                    <b className="a-price">{tienePrecio(s) ? formatARS(s.basePrice) : 'A consultar'}</b>
                    <span>{s.estimatedDurationMinutes || 60} min</span>
                  </div>
                </a>
              );
            })}
          </div>

          {resto.length > 0 && (
            <div className="a-more">
              {resto.map((s) => (
                <a
                  key={s.id}
                  href={linkServicio(s)}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={`Pedir turno para ${s.name} por WhatsApp`}
                >
                  <div>
                    {s.name}
                    <small>{s.description}</small>
                  </div>
                  <b className="a-price">{tienePrecio(s) ? formatARS(s.basePrice) : 'A consultar'}</b>
                </a>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ---------- TURNOS ONLINE (Google Calendar) ---------- */}
      <section className="a-tu" id="turnos">
        <div className="a-wrap a-tug">
          <div>
            <div className="a-eye c">Turnos online</div>
            <h2 className="a-h2">
              Elegí día
              <br />
              <span className="a-grad">y horario</span>
            </h2>
            <p className="a-lead">Reservá tu turno en un minuto. Ves solo los horarios libres del taller y queda agendado en el momento.</p>
            <ul className="a-tul">
              <li><CalendarDays /> Horarios reales del taller</li>
              <li><Wrench /> Contanos qué necesita tu auto al reservar</li>
              <li><MessageCircle /> ¿Dudas? Escribinos por WhatsApp</li>
            </ul>
            <a className="a-btn or" href={TURNOS_URL} target="_blank" rel="noopener noreferrer">
              Elegir día y horario <ArrowRight />
            </a>
          </div>
          <a className="a-tucard" href={TURNOS_URL} target="_blank" rel="noopener noreferrer" aria-label="Abrir la agenda de turnos">
            <div className="a-tuhd">
              <span className="a-eye c">Agenda V-LA</span>
              <b>Turno de taller · 60 min</b>
            </div>
            <div className="a-tudias">
              {['Lun', 'Mar', 'Mié', 'Jue', 'Vie'].map((d, i) => (
                <span key={d} className={i === 2 ? 'on' : ''}><small>{d}</small>{9 + i}</span>
              ))}
            </div>
            <div className="a-tuhs">
              {['09:00', '10:00', '11:00', '12:00', '13:00'].map((h, i) => (
                <span key={h} className={i === 1 ? 'on' : i === 3 ? 'off' : ''}>{h}</span>
              ))}
            </div>
            <div className="a-tupie">
              <span>Horarios reales del taller</span>
              <span className="a-tugo">Reservar <ExternalLink /></span>
            </div>
          </a>
        </div>
      </section>

      {/* ---------- HISTORIAL ---------- */}
      <section className="a-cta" id="historial-publico">
        <div className="a-ph" style={{ backgroundImage: `url(${foto('historial-manos')})` }} />
        <div className="a-wrap">
          <div className="a-eye">Después de cada service</div>
          <h2 className="a-h2 xl">
            Consultá el historial
            <br />
            <span className="a-grad">de tu auto</span>
          </h2>
          <div className="a-box">
            <span className="a-ic"><FileText /></span>
            <div>
              <b>Cada visita, con fecha y kilometraje</b>
              <span>Qué se cambió, con qué repuesto y cuándo toca el próximo service.</span>
            </div>
          </div>
          <ConsultaHistorial />
        </div>
      </section>

      {/* ---------- UBICACION ---------- */}
      <section className="a-loc" id="workshop-location-section">
        <div className="a-wrap">
          <div className="a-locg">
            <div>
              <div className="a-eye c">{isAddressPublished ? 'Cómo llegar' : 'Ubicación con turno'}</div>
              <h2 className="a-h2">
                {isAddressPublished ? 'Visitanos' : 'Atención'}
                <br />
                <span className="a-grad">{isAddressPublished ? 'en el taller' : 'con turno'}</span>
              </h2>
              <p className="a-lead">
                {isAddressPublished
                  ? 'Elevadores, escáner multimarca y estación de aire acondicionado. Recibimos tu auto por patente.'
                  : 'Para evitar esperas, la dirección exacta y la ubicación de Google Maps se pasan por WhatsApp cuando se confirma tu turno.'}
              </p>
              <div className="a-facts">
                <div className="a-fact">
                  <span className="a-ic">{isAddressPublished ? <MapPin /> : <Lock />}</span>
                  <div>
                    <small>Dirección</small>
                    <b>{isAddressPublished ? direccion : 'Se coordina por WhatsApp'}</b>
                  </div>
                </div>
                <div className="a-fact or">
                  <span className="a-ic"><Clock /></span>
                  <div>
                    <small>Horario</small>
                    {horarios.map((h) => (
                      <b key={h}>{h}</b>
                    ))}
                  </div>
                </div>
              </div>
              <div className="a-actions">
                {isAddressPublished && (
                  <a className="a-btn ol" href={mapsUrl} target="_blank" rel="noopener noreferrer">
                    <MapPin /> Cómo llegar <ExternalLink />
                  </a>
                )}
                <a className="a-btn wa" href={WHATSAPP_CONFIG.bookingUrl} target="_blank" rel="noopener noreferrer">
                  <MessageCircle /> {isAddressPublished ? 'Consultar por WhatsApp' : 'Pedir turno y ubicación'}
                </a>
              </div>
            </div>

            <div className="a-map">
              {isAddressPublished ? (
                <>
                  <iframe
                    title="Ubicación del taller en Google Maps"
                    loading="lazy"
                    allowFullScreen
                    referrerPolicy="no-referrer-when-downgrade"
                    src={`https://maps.google.com/maps?q=${encodeURIComponent(direccion)}&t=&z=15&ie=UTF8&iwloc=&output=embed`}
                  />
                  <a className="a-maptag" href={mapsUrl} target="_blank" rel="noopener noreferrer">
                    <MapPin /> Abrir pantalla completa
                  </a>
                </>
              ) : (
                <div className="a-private">
                  <span className="a-ic"><Lock /></span>
                  <h3>Dirección reservada</h3>
                  <p>
                    Solo los clientes con turno asignado reciben la dirección y la ubicación exacta. Así tu auto tiene su lugar
                    reservado y no hay filas.
                  </p>
                </div>
              )}
            </div>
          </div>

          <button type="button" className="a-internal" onClick={onEnterApp}>
            <LogIn /> Sistema interno
          </button>
        </div>
      </section>
    </div>
  );
};
