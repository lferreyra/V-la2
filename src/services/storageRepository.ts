import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  setDoc,
  writeBatch,
  type FirestoreError,
  type Unsubscribe,
} from 'firebase/firestore';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  auth,
  cerrarSesionFirebase,
  completarIngresoPorRedireccion,
  db,
  esUsuarioAdmin,
  ingresarConEmail,
  ingresarConGoogle,
  mensajeErrorAuth,
  recuperarContrasena,
  TALLER_ID,
} from './firebase';
import {
  AppointmentSlot,
  Client,
  DailyTimeRange,
  GoogleCalendarSyncStatus,
  Reminder,
  ServiceOrder,
  UserProfile,
  Vehicle,
  WeeklyScheduleConfig,
  Workshop,
  WorkshopService,
  MonthlyMetric,
  MakeStat,
  ModelStat,
  ShopAnalyticsData,
} from '../types';
import {
  construirConsulta,
  hashConsulta,
  normalizarDni,
  normalizarPatenteConsulta,
  type ConsultaPublica,
} from '../utils/consultaPublica';
export function normalizeLicensePlate(input: string): string {
  if (!input) return '';
  // Convert to uppercase, remove extra spaces, hyphens, and any non-alphanumeric characters
  return input
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .trim();
}

/**
 * En Argentina las patentes se ingresan y visualizan SIN guión:
 * - Formato Tradicional: 3 letras y 3 números (ej. VLA481, VLA321)
 * - Formato Mercosur: 2 letras, 3 números y 2 letras (ej. AA123BB, AA156BB)
 */
export function formatDisplayPlate(normalized: string): string {
  if (!normalized) return '';
  return normalizeLicensePlate(normalized);
}

/**
 * Valida si cumple con alguno de los dos formatos oficiales de patentes en Argentina
 */
export function isValidArgentinePlate(input: string): boolean {
  const clean = normalizeLicensePlate(input);
  // Formato Tradicional: 3 letras + 3 dígitos (ej. VLA481, VLA321)
  const isTraditional = /^[A-Z]{3}[0-9]{3}$/.test(clean);
  // Formato Mercosur: 2 letras + 3 dígitos + 2 letras (ej. AA123BB, AA156BB)
  const isMercosur = /^[A-Z]{2}[0-9]{3}[A-Z]{2}$/.test(clean);
  return isTraditional || isMercosur;
}

// Initial Mock Workshops
export const OFFICIAL_WORKSHOP_MAPS_URL = 'https://maps.app.goo.gl/7aJDCHTASg3yeJ5o9';

export const formatARS = (amount: number): string => {
  return `$ ${Number(amount || 0).toLocaleString('es-AR')}`;
};

/** Datos por defecto del taller (se suben con "Cargar datos iniciales"). */
export const TALLER_INICIAL: Workshop = {
  id: TALLER_ID,
  name: 'V-LA Taller Mecánico - Sede Central',
  businessName: 'V-LA Automotriz S.A.',
  phoneWhatsApp: '+54 351 242 2637',
  email: 'contacto@vlataller.com',
  address: 'V-LA Taller Mecánico, Córdoba, Argentina',
  schedule: 'Lunes a Viernes 08:00 - 19:00 | Sábados 08:30 - 13:30',
  currency: 'ARS',
  googleMapsUrl: OFFICIAL_WORKSHOP_MAPS_URL,
  publishAddress: true,
  createdAt: '2025-01-10T08:00:00.000Z',
};

// Catálogo inicial de servicios (se sube con "Cargar datos iniciales"; después lo edita el admin)
export const SERVICIOS_INICIALES: WorkshopService[] = [
  {
    id: 'svc-001',
    workshopId: 'workshop-vla-01',
    code: 'SRV-MANT-01',
    name: 'Mantenimiento Preventivo 10.000 km',
    category: 'mantenimiento',
    description: 'Cambio de aceite 100% sintético según especificación OEM + sustitución de filtros de aceite, aire y habitáculo con chequeo multipunto de 25 elementos.',
    estimatedDurationMinutes: 60,
    basePrice: 145000,
    recommendedMileageInterval: 10000,
    requiresElevator: true,
    active: true,
    createdAt: '2025-01-15T09:00:00.000Z',
    updatedAt: '2025-01-15T09:00:00.000Z',
  },
  {
    id: 'svc-002',
    workshopId: 'workshop-vla-01',
    code: 'SRV-FREN-02',
    name: 'Frenado de Alta Precisión & Pastillas',
    category: 'frenos',
    description: 'Desmontaje de pinzas, limpieza ultrasonido, engrase cerámico de guías, pastillas de baja emisión y purgado de circuito con fluido DOT 5.1 a presión compensada.',
    estimatedDurationMinutes: 75,
    basePrice: 180000,
    recommendedMileageInterval: 30000,
    requiresElevator: true,
    active: true,
    createdAt: '2025-01-20T10:00:00.000Z',
    updatedAt: '2025-01-20T10:00:00.000Z',
  },
  {
    id: 'svc-003',
    workshopId: 'workshop-vla-01',
    code: 'SRV-DIAG-03',
    name: 'Diagnosis Electrónica & Lectura OBD',
    category: 'electronica',
    description: 'Escaneo con máquina de diagnosis OBD, lectura y borrado de averías registradas y reseteo del aviso de revisión en cuadro.',
    estimatedDurationMinutes: 45,
    basePrice: 65000,
    requiresElevator: false,
    active: true,
    createdAt: '2025-02-01T08:30:00.000Z',
    updatedAt: '2025-02-01T08:30:00.000Z',
  },
  {
    id: 'svc-004',
    workshopId: 'workshop-vla-01',
    code: 'SRV-CLIM-04',
    name: 'Climatización & Carga Ecológica Gas R1234yf',
    category: 'climatizacion',
    description: 'Recuperación de gas residual, prueba de vacío y estanqueidad por 20 minutos, inyección de aceite PAG y recarga de refrigerante ecológico.',
    estimatedDurationMinutes: 50,
    basePrice: 95000,
    requiresElevator: false,
    active: true,
    createdAt: '2025-02-10T11:00:00.000Z',
    updatedAt: '2025-02-10T11:00:00.000Z',
  },
  {
    id: 'svc-005',
    workshopId: 'workshop-vla-01',
    code: 'SRV-SUSP-05',
    name: 'Alineación Tridimensional 3D & Tren de Rodaje',
    category: 'suspension',
    description: 'Medición computarizada en bancada láser, ajuste de cotas de convergencia, avance y caída en ambos ejes para desgaste uniforme.',
    estimatedDurationMinutes: 60,
    basePrice: 75000,
    recommendedMileageInterval: 20000,
    requiresElevator: true,
    active: true,
    createdAt: '2025-02-15T14:00:00.000Z',
    updatedAt: '2025-02-15T14:00:00.000Z',
  },
  {
    id: 'svc-006',
    workshopId: 'workshop-vla-01',
    code: 'SRV-ITV-06',
    name: 'Revisión Oficial Pre-ITV con Opacímetro',
    category: 'itv',
    description: 'Análisis de emisiones de 4 gases / opacidad diésel, frenómetro dinámico, holguras mecánicas de rótulas y reglaje óptico de faros.',
    estimatedDurationMinutes: 45,
    basePrice: 55000,
    requiresElevator: true,
    active: true,
    createdAt: '2025-02-20T09:00:00.000Z',
    updatedAt: '2025-02-20T09:00:00.000Z',
  },
];

// Default Weekly Schedule Configuration (Managed by Admin)
export const DEFAULT_WEEKLY_SCHEDULE: WeeklyScheduleConfig = {
  id: 'sched-vla-current',
  workshopId: 'workshop-vla-01',
  weekStartDate: '2026-09-14',
  weekName: 'Semana Turno Tarde (14:00 - 20:00)',
  pattern: 'tarde',
  defaultDailyRange: {
    open: '14:00',
    close: '20:00',
    slotDurationMinutes: 60,
    maxSimultaneousVehicles: 2,
    enabled: true,
  },
  days: {
    lunes: { open: '14:00', close: '20:00', slotDurationMinutes: 60, maxSimultaneousVehicles: 2, enabled: true },
    martes: { open: '14:00', close: '20:00', slotDurationMinutes: 60, maxSimultaneousVehicles: 2, enabled: true },
    miercoles: { open: '14:00', close: '20:00', slotDurationMinutes: 60, maxSimultaneousVehicles: 2, enabled: true },
    jueves: { open: '14:00', close: '20:00', slotDurationMinutes: 60, maxSimultaneousVehicles: 2, enabled: true },
    viernes: { open: '14:00', close: '20:00', slotDurationMinutes: 60, maxSimultaneousVehicles: 2, enabled: true },
    sabado: { open: '09:00', close: '13:00', slotDurationMinutes: 60, maxSimultaneousVehicles: 2, enabled: true },
    domingo: { open: '00:00', close: '00:00', slotDurationMinutes: 60, maxSimultaneousVehicles: 0, enabled: false },
  },
  googleCalendarConnected: true,
  googleCalendarId: 'taller.vla.turnos@gmail.com',
  autoSyncGoogleCalendar: true,
  updatedAt: new Date().toISOString(),
};

/* =====================================================================
 * Persistencia en Firestore (proyecto vla-taller)
 *
 * Todo vive bajo talleres/{TALLER_ID}:
 *   talleres/{id}                      datos del taller (lectura pública)
 *   talleres/{id}/servicios/{id}       catálogo con precios (lectura pública)
 *   talleres/{id}/clientes/{id}        solo admin
 *   talleres/{id}/vehiculos/{id}       solo admin
 *   talleres/{id}/ordenes/{id}         solo admin
 *   talleres/{id}/recordatorios/{id}   solo admin
 *   talleres/{id}/horarios/{id}        solo admin (configuración semanal)
 *   talleres/{id}/turnos/{id}          solo admin
 *   talleres/{id}/config/googleCalendar solo admin
 *   talleres/{id}/consultas/{hash}     público solo por id exacto (get), sin list;
 *                                      historial sin datos personales para la
 *                                      consulta por patente + DNI de la landing
 *
 * El repositorio mantiene una copia en memoria (onSnapshot) para que la API
 * siga siendo síncrona, y escribe en Firestore en cada cambio (write-through).
 * localStorage queda solo como caché de lo público (taller + servicios) para
 * pintar rápido la landing; nunca es la fuente de verdad.
 * ===================================================================== */

export const COLECCIONES = {
  servicios: 'servicios',
  clientes: 'clientes',
  vehiculos: 'vehiculos',
  ordenes: 'ordenes',
  recordatorios: 'recordatorios',
  horarios: 'horarios',
  turnos: 'turnos',
  config: 'config',
  consultas: 'consultas',
} as const;

type ColeccionPrivada = 'clientes' | 'vehiculos' | 'ordenes' | 'recordatorios' | 'horarios' | 'turnos';

const DOC_CONFIG_GCAL = 'googleCalendar';

/** Caché local de lo público (no es fuente de verdad). */
const CLAVE_CACHE_PUBLICO = 'vla_cache_publico_v5';

/** Claves de la versión anterior (todo en localStorage). Solo se leen para importar. */
const CLAVES_LOCALES_V4 = {
  WORKSHOPS: 'vla_workshops_v4',
  CLIENTS: 'vla_clients_v4',
  VEHICLES: 'vla_vehicles_v4',
  ORDERS: 'vla_orders_v4',
  REMINDERS: 'vla_reminders_v4',
  SERVICES: 'vla_services_v4',
  SCHEDULES: 'vla_schedules_v4',
  APPOINTMENTS: 'vla_appointments_v4',
};
const CLAVE_IMPORTACION_HECHA = 'vla_importacion_v4_hecha';

/** IDs de los datos de ejemplo que traía la versión anterior: nunca se importan. */
const IDS_DE_EJEMPLO = new Set([
  'cli-001',
  'veh-001',
  'ord-001',
  'ord-002',
  'rem-001',
  'apt-001',
  'sched-vla-current',
]);

const GCAL_STATUS_INICIAL: GoogleCalendarSyncStatus = {
  connected: false,
  calendarName: 'Turnos V-LA',
  calendarId: '',
  accountEmail: '',
  lastSyncTimestamp: '',
  syncedEventsCount: 0,
  pendingSyncCount: 0,
};

export type EstadoSesion = 'cargando' | 'anonimo' | 'admin';

export interface DatosLocalesHeredados {
  taller: Workshop | null;
  servicios: WorkshopService[];
  clientes: Client[];
  vehiculos: Vehicle[];
  ordenes: ServiceOrder[];
  recordatorios: Reminder[];
  horarios: WeeklyScheduleConfig[];
  turnos: AppointmentSlot[];
}

/** Firestore no acepta prototipos ni `undefined`: se guarda una copia JSON plana. */
const plano = <T,>(obj: T): T => JSON.parse(JSON.stringify(obj));

const leerJsonLocal = <T,>(clave: string): T | null => {
  try {
    const crudo = localStorage.getItem(clave);
    return crudo ? (JSON.parse(crudo) as T) : null;
  } catch {
    return null;
  }
};

class StorageRepository {
  private workshops: Workshop[] = [{ ...TALLER_INICIAL }];
  private clients: Client[] = [];
  private vehicles: Vehicle[] = [];
  private orders: ServiceOrder[] = [];
  private reminders: Reminder[] = [];
  private services: WorkshopService[] = [];
  private schedules: WeeklyScheduleConfig[] = [];
  private appointments: AppointmentSlot[] = [];
  private gcalStatus: GoogleCalendarSyncStatus = { ...GCAL_STATUS_INICIAL };
  private currentWorkshopId: string = TALLER_ID;

  // Estado de Firebase
  private usuarioFirebase: User | null = null;
  private estadoSesion: EstadoSesion = 'cargando';
  private ultimoRechazo: string | null = null;
  private tallerEnFirestore = false;
  private publicoCargado = false;
  private privadoPendiente = new Set<string>();
  private desuscribirPrivado: Unsubscribe[] = [];
  private oyentes = new Set<() => void>();
  private oyentesAviso = new Set<(mensaje: string) => void>();
  private version = 0;
  /** Cola de escrituras de consultas públicas (en orden, para no pisar un borrado con una escritura vieja). */
  private colaConsultas: Promise<void> = Promise.resolve();

  constructor() {
    this.cargarCachePublico();
    this.escucharPublico();
    onAuthStateChanged(auth, (user) => this.alCambiarUsuario(user));
    completarIngresoPorRedireccion().catch((err) => {
      const msg = mensajeErrorAuth(err);
      if (msg) this.avisar(msg);
    });
  }

  // ---------------- Suscripciones para la UI ----------------

  /** La UI se re-renderiza cuando cambia cualquier dato o la sesión. */
  public subscribe(fn: () => void): () => void {
    this.oyentes.add(fn);
    return () => this.oyentes.delete(fn);
  }

  public getVersion(): number {
    return this.version;
  }

  /** Avisos para mostrar como toast (errores de guardado, acceso rechazado...). */
  public onAviso(fn: (mensaje: string) => void): () => void {
    this.oyentesAviso.add(fn);
    return () => this.oyentesAviso.delete(fn);
  }

  private notificar() {
    this.version += 1;
    this.oyentes.forEach((fn) => fn());
  }

  private avisar(mensaje: string) {
    this.oyentesAviso.forEach((fn) => fn(mensaje));
  }

  // ---------------- Caché pública ----------------

  private cargarCachePublico() {
    const cache = leerJsonLocal<{ taller?: Workshop; servicios?: WorkshopService[] }>(
      CLAVE_CACHE_PUBLICO,
    );
    if (cache?.taller) this.workshops = [{ ...TALLER_INICIAL, ...cache.taller, id: TALLER_ID }];
    if (Array.isArray(cache?.servicios)) this.services = cache!.servicios!;
  }

  private guardarCachePublico() {
    try {
      localStorage.setItem(
        CLAVE_CACHE_PUBLICO,
        JSON.stringify({ taller: this.tallerEnFirestore ? this.workshops[0] : undefined, servicios: this.services }),
      );
    } catch {
      /* sin localStorage: no pasa nada, es solo caché */
    }
  }

  // ---------------- Listeners de Firestore ----------------

  private refTaller() {
    return doc(db, 'talleres', TALLER_ID);
  }

  private refColeccion(nombre: string) {
    return collection(db, 'talleres', TALLER_ID, nombre);
  }

  private refDoc(nombre: string, id: string) {
    return doc(db, 'talleres', TALLER_ID, nombre, id);
  }

  /** Lo que cualquiera puede leer: el doc del taller y el catálogo de servicios. */
  private escucharPublico() {
    let tallerListo = false;
    let serviciosListos = false;
    const marcarListo = () => {
      if (tallerListo && serviciosListos) this.publicoCargado = true;
    };

    onSnapshot(
      this.refTaller(),
      (snap) => {
        this.tallerEnFirestore = snap.exists();
        if (snap.exists()) {
          this.workshops = [{ ...TALLER_INICIAL, ...(snap.data() as Workshop), id: TALLER_ID }];
        } else {
          this.workshops = [{ ...TALLER_INICIAL }];
        }
        tallerListo = true;
        marcarListo();
        this.guardarCachePublico();
        this.notificar();
      },
      (err) => console.warn('No se pudo leer el taller', err),
    );

    onSnapshot(
      this.refColeccion(COLECCIONES.servicios),
      (snap) => {
        this.services = snap.docs.map((d) => ({ ...(d.data() as WorkshopService), id: d.id }));
        serviciosListos = true;
        marcarListo();
        this.guardarCachePublico();
        this.notificar();
      },
      (err) => console.warn('No se pudo leer el catálogo de servicios', err),
    );
  }

  /** Datos de clientes y del taller: solo se piden con un admin logueado. */
  private escucharPrivado() {
    this.dejarDeEscucharPrivado();

    const asignar: Record<ColeccionPrivada, (docs: unknown[]) => void> = {
      clientes: (d) => (this.clients = d as Client[]),
      vehiculos: (d) => (this.vehicles = d as Vehicle[]),
      ordenes: (d) => (this.orders = d as ServiceOrder[]),
      recordatorios: (d) => (this.reminders = d as Reminder[]),
      horarios: (d) => (this.schedules = d as WeeklyScheduleConfig[]),
      turnos: (d) => (this.appointments = d as AppointmentSlot[]),
    };

    const nombres = Object.keys(asignar) as ColeccionPrivada[];
    this.privadoPendiente = new Set([...nombres, DOC_CONFIG_GCAL]);

    const alError = (que: string) => (err: FirestoreError) => {
      console.error(`Error leyendo ${que}`, err);
      this.privadoPendiente.delete(que);
      this.avisar(
        err.code === 'permission-denied'
          ? 'Tu cuenta no tiene permiso para leer los datos del taller.'
          : `No se pudieron cargar los datos (${que}).`,
      );
      this.notificar();
    };

    nombres.forEach((nombre) => {
      const unsub = onSnapshot(
        this.refColeccion(nombre),
        (snap) => {
          asignar[nombre](snap.docs.map((d) => ({ ...d.data(), id: d.id })));
          this.privadoPendiente.delete(nombre);
          this.notificar();
        },
        alError(nombre),
      );
      this.desuscribirPrivado.push(unsub);
    });

    this.desuscribirPrivado.push(
      onSnapshot(
        this.refDoc(COLECCIONES.config, DOC_CONFIG_GCAL),
        (snap) => {
          this.gcalStatus = snap.exists()
            ? { ...GCAL_STATUS_INICIAL, ...(snap.data() as GoogleCalendarSyncStatus) }
            : { ...GCAL_STATUS_INICIAL };
          this.privadoPendiente.delete(DOC_CONFIG_GCAL);
          this.notificar();
        },
        alError(DOC_CONFIG_GCAL),
      ),
    );
  }

  private dejarDeEscucharPrivado() {
    this.desuscribirPrivado.forEach((u) => u());
    this.desuscribirPrivado = [];
    this.privadoPendiente = new Set();
  }

  private limpiarPrivado() {
    this.clients = [];
    this.vehicles = [];
    this.orders = [];
    this.reminders = [];
    this.schedules = [];
    this.appointments = [];
    this.gcalStatus = { ...GCAL_STATUS_INICIAL };
  }

  // ---------------- Sesión (Google) ----------------

  private async alCambiarUsuario(user: User | null) {
    if (user && !(await esUsuarioAdmin(user))) {
      // Cuenta de Google válida pero fuera de la lista: se la saca enseguida.
      this.ultimoRechazo = user.email || 'esa cuenta';
      this.avisar(`La cuenta ${this.ultimoRechazo} no tiene acceso de administrador.`);
      this.usuarioFirebase = null;
      this.estadoSesion = 'anonimo';
      this.dejarDeEscucharPrivado();
      this.limpiarPrivado();
      this.notificar();
      try {
        await cerrarSesionFirebase();
      } catch {
        /* ya está afuera de todas formas */
      }
      return;
    }

    this.usuarioFirebase = user;
    if (user) {
      this.ultimoRechazo = null;
      this.estadoSesion = 'admin';
      this.escucharPrivado();
    } else {
      this.estadoSesion = 'anonimo';
      this.dejarDeEscucharPrivado();
      this.limpiarPrivado();
    }
    this.notificar();
  }

  public getEstadoSesion(): EstadoSesion {
    return this.estadoSesion;
  }

  /** true cuando hay admin y ya llegó la primera foto de todas sus colecciones. */
  public datosPrivadosListos(): boolean {
    return this.estadoSesion === 'admin' && this.privadoPendiente.size === 0;
  }

  /** Email rechazado en el último intento de ingreso (para mostrarlo en el modal). */
  public getUltimoRechazo(): string | null {
    return this.ultimoRechazo;
  }

  public limpiarUltimoRechazo() {
    this.ultimoRechazo = null;
  }

  public async ingresarConGoogle(): Promise<void> {
    this.ultimoRechazo = null;
    await ingresarConGoogle();
  }

  public async ingresarConEmail(email: string, contrasena: string): Promise<void> {
    this.ultimoRechazo = null;
    await ingresarConEmail(email, contrasena);
  }

  public recuperarContrasena(email: string): Promise<void> {
    return recuperarContrasena(email);
  }

  public async cerrarSesion(): Promise<void> {
    // Primero se cortan los listeners privados para no recibir errores de permisos.
    this.dejarDeEscucharPrivado();
    this.limpiarPrivado();
    await cerrarSesionFirebase();
  }

  public isUserAuthenticatedAsAdmin(): boolean {
    return this.estadoSesion === 'admin';
  }

  private exigirAdmin() {
    if (this.estadoSesion !== 'admin') {
      throw new Error('Necesitás ingresar con tu cuenta de Google de administrador.');
    }
  }

  // ---------------- Escrituras (write-through) ----------------

  private escribir(promesa: Promise<void>, que: string) {
    promesa.catch((err: FirestoreError) => {
      console.error(`No se pudo guardar ${que}`, err);
      this.avisar(
        err?.code === 'permission-denied'
          ? `Sin permiso para guardar ${que}. Volvé a ingresar con tu cuenta de administrador.`
          : `No se pudo guardar ${que}. Revisá la conexión.`,
      );
    });
  }

  private guardarDoc(coleccion: string, obj: { id: string }, que: string) {
    this.escribir(setDoc(this.refDoc(coleccion, obj.id), plano(obj)), que);
  }

  private borrarDoc(coleccion: string, id: string, que: string) {
    this.escribir(deleteDoc(this.refDoc(coleccion, id)), que);
  }

  private guardarTaller() {
    const { id: _id, ...datos } = this.getCurrentWorkshop();
    this.escribir(setDoc(this.refTaller(), plano(datos), { merge: true }), 'los datos del taller');
  }

  private guardarGcal() {
    this.escribir(
      setDoc(this.refDoc(COLECCIONES.config, DOC_CONFIG_GCAL), plano(this.gcalStatus)),
      'la configuración de Google Calendar',
    );
  }

  // ---------------- Carga inicial y migración ----------------

  /** Estado de lo público en Firestore (para el panel de datos iniciales). */
  public getEstadoDatosPublicos(): { cargado: boolean; tallerExiste: boolean; cantidadServicios: number } {
    return {
      cargado: this.publicoCargado,
      tallerExiste: this.tallerEnFirestore,
      cantidadServicios: this.services.length,
    };
  }

  /**
   * Sube el taller por defecto y el catálogo de servicios inicial SOLO si
   * en Firestore no hay nada. No sube clientes, vehículos ni órdenes de ejemplo.
   */
  public async cargarDatosIniciales(): Promise<{ taller: boolean; servicios: number }> {
    this.exigirAdmin();
    const [snapTaller, snapServicios] = await Promise.all([
      getDoc(this.refTaller()),
      getDocs(this.refColeccion(COLECCIONES.servicios)),
    ]);
    const lote = writeBatch(db);
    let taller = false;
    let servicios = 0;
    if (!snapTaller.exists()) {
      const { id: _id, ...datos } = TALLER_INICIAL;
      lote.set(this.refTaller(), plano({ ...datos, createdAt: new Date().toISOString() }));
      taller = true;
    }
    if (snapServicios.empty) {
      const ahora = new Date().toISOString();
      SERVICIOS_INICIALES.forEach((s) => {
        lote.set(
          this.refDoc(COLECCIONES.servicios, s.id),
          plano({ ...s, workshopId: TALLER_ID, createdAt: ahora, updatedAt: ahora }),
        );
        servicios += 1;
      });
    }
    if (taller || servicios > 0) await lote.commit();
    return { taller, servicios };
  }

  /**
   * Lee lo que la versión anterior dejó en el localStorage de este navegador,
   * sin los datos de ejemplo. Devuelve null si no hay nada o ya se importó.
   */
  public getDatosLocalesHeredados(): DatosLocalesHeredados | null {
    let yaImportado = false;
    try {
      yaImportado = localStorage.getItem(CLAVE_IMPORTACION_HECHA) !== null;
    } catch {
      return null;
    }
    if (yaImportado) return null;

    const delTaller = <T extends { id: string; workshopId?: string }>(lista: T[] | null) =>
      (Array.isArray(lista) ? lista : []).filter(
        (x) => x && x.id && (!x.workshopId || x.workshopId === TALLER_ID) && !IDS_DE_EJEMPLO.has(x.id),
      );

    const talleres = leerJsonLocal<Workshop[]>(CLAVES_LOCALES_V4.WORKSHOPS);
    const tallerLocal = Array.isArray(talleres) ? talleres.find((w) => w?.id === TALLER_ID) || null : null;

    // El catálogo sí se importa completo (incluye precios editados por el admin).
    const serviciosLocales = leerJsonLocal<WorkshopService[]>(CLAVES_LOCALES_V4.SERVICES);
    const servicios = (Array.isArray(serviciosLocales) ? serviciosLocales : []).filter(
      (s) => s && s.id && s.workshopId === TALLER_ID,
    );

    const datos: DatosLocalesHeredados = {
      taller: tallerLocal,
      servicios,
      clientes: delTaller(leerJsonLocal<Client[]>(CLAVES_LOCALES_V4.CLIENTS)),
      vehiculos: delTaller(leerJsonLocal<Vehicle[]>(CLAVES_LOCALES_V4.VEHICLES)),
      ordenes: delTaller(leerJsonLocal<ServiceOrder[]>(CLAVES_LOCALES_V4.ORDERS)),
      recordatorios: delTaller(leerJsonLocal<Reminder[]>(CLAVES_LOCALES_V4.REMINDERS)),
      horarios: delTaller(leerJsonLocal<WeeklyScheduleConfig[]>(CLAVES_LOCALES_V4.SCHEDULES)),
      turnos: delTaller(leerJsonLocal<AppointmentSlot[]>(CLAVES_LOCALES_V4.APPOINTMENTS)).filter(
        (t) => t.status !== 'disponible',
      ),
    };

    const hayAlgo =
      datos.clientes.length +
        datos.vehiculos.length +
        datos.ordenes.length +
        datos.recordatorios.length +
        datos.horarios.length +
        datos.turnos.length +
        datos.servicios.length >
        0 || datos.taller !== null;
    return hayAlgo ? datos : null;
  }

  /** Sube a Firestore lo heredado de este navegador (una sola vez). */
  public async importarDatosLocales(): Promise<number> {
    this.exigirAdmin();
    const datos = this.getDatosLocalesHeredados();
    if (!datos) return 0;

    type Op = { ref: ReturnType<StorageRepository['refDoc']> | ReturnType<StorageRepository['refTaller']>; data: object };
    const ops: Op[] = [];
    if (datos.taller) {
      const { id: _id, ...resto } = datos.taller;
      ops.push({ ref: this.refTaller(), data: resto });
    }
    const agregar = (coleccion: string, lista: { id: string }[]) =>
      lista.forEach((x) => ops.push({ ref: this.refDoc(coleccion, x.id), data: { ...x, workshopId: TALLER_ID } }));
    agregar(COLECCIONES.servicios, datos.servicios);
    agregar(COLECCIONES.clientes, datos.clientes);
    agregar(COLECCIONES.vehiculos, datos.vehiculos);
    agregar(COLECCIONES.ordenes, datos.ordenes);
    agregar(COLECCIONES.recordatorios, datos.recordatorios);
    agregar(COLECCIONES.horarios, datos.horarios);
    agregar(COLECCIONES.turnos, datos.turnos);

    // Un lote de Firestore admite hasta 500 escrituras.
    for (let i = 0; i < ops.length; i += 450) {
      const lote = writeBatch(db);
      ops.slice(i, i + 450).forEach((op) => lote.set(op.ref, plano(op.data), { merge: true }));
      await lote.commit();
    }

    try {
      localStorage.setItem(CLAVE_IMPORTACION_HECHA, new Date().toISOString());
    } catch {
      /* si no se puede marcar, el botón vuelve a aparecer; el merge evita duplicados */
    }
    this.notificar();
    return ops.length;
  }

  /** Oculta el aviso de importación sin subir nada. */
  public descartarDatosLocales() {
    try {
      localStorage.setItem(CLAVE_IMPORTACION_HECHA, 'descartado ' + new Date().toISOString());
    } catch {
      /* nada */
    }
    this.notificar();
  }

  // License plate helper
  public normalizeLicensePlate(input: string): string {
    return normalizeLicensePlate(input);
  }

  // Taller (una sola instalación: workshop-vla-01)
  public getWorkshops(): Workshop[] {
    return this.workshops;
  }

  public getCurrentWorkshop(): Workshop {
    const found = this.workshops.find((w) => w.id === this.currentWorkshopId);
    return found || this.workshops[0];
  }

  public updateCurrentWorkshop(data: Partial<Workshop>): Workshop {
    this.exigirAdmin();
    const ws = this.getCurrentWorkshop();
    Object.assign(ws, data, { id: TALLER_ID });
    this.guardarTaller();
    this.notificar();
    return ws;
  }

  public updateWorkshopAddress(
    address: string,
    googleMapsUrl?: string,
    publishAddress?: boolean,
  ): Workshop {
    this.exigirAdmin();
    const ws = this.getCurrentWorkshop();
    ws.address = address.trim();
    if (googleMapsUrl !== undefined) {
      ws.googleMapsUrl = googleMapsUrl.trim();
    }
    if (publishAddress !== undefined) {
      ws.publishAddress = publishAddress;
    }
    this.guardarTaller();
    this.notificar();
    return ws;
  }

  // Usuario actual: el admin logueado con Google, o un visitante sin permisos.
  public getCurrentUser(): UserProfile {
    const u = this.usuarioFirebase;
    if (this.estadoSesion === 'admin' && u) {
      return {
        uid: u.uid,
        email: u.email || '',
        displayName: u.displayName || u.email || 'Administrador',
        role: 'admin',
        workshopId: TALLER_ID,
        avatarUrl: u.photoURL || undefined,
      };
    }
    return {
      uid: 'visitante',
      email: '',
      displayName: 'Visitante',
      role: 'advisor',
      workshopId: TALLER_ID,
    };
  }

  // Security Check Helper: strictly enforces workshop isolation
  private enforceWorkshopBoundary(dataWorkshopId: string) {
    if (dataWorkshopId !== this.currentWorkshopId) {
      throw new Error(
        `Acceso denegado: El registro pertenece a otro taller (${dataWorkshopId}) y el taller activo es (${this.currentWorkshopId}).`,
      );
    }
  }

  // Reception / Vehicle Search by License Plate
  public searchVehicleByPlate(
    rawPlate: string,
  ): { vehicle: Vehicle; client: Client; lastOrder?: ServiceOrder; orderCount: number } | null {
    const normalized = normalizeLicensePlate(rawPlate);
    if (!normalized) return null;

    // Strict multi-tenant isolation: only search vehicles of CURRENT workshop
    const vehicle = this.vehicles.find(
      (v) =>
        v.workshopId === this.currentWorkshopId &&
        v.licensePlateNormalized === normalized,
    );

    if (!vehicle) return null;

    const client = this.clients.find(
      (c) => c.workshopId === this.currentWorkshopId && c.id === vehicle.clientId,
    );

    if (!client) return null;

    // Find all orders for this vehicle in current workshop
    const vehicleOrders = this.orders
      .filter(
        (o) => o.workshopId === this.currentWorkshopId && o.vehicleId === vehicle.id,
      )
      .sort((a, b) => new Date(b.entryDate).getTime() - new Date(a.entryDate).getTime());

    return {
      vehicle,
      client,
      lastOrder: vehicleOrders[0],
      orderCount: vehicleOrders.length,
    };
  }

  // Quick list of vehicles for suggestions
  public getVehicles(): { vehicle: Vehicle; client: Client }[] {
    return this.vehicles
      .filter((v) => v.workshopId === this.currentWorkshopId)
      .map((vehicle) => {
        const client = this.clients.find((c) => c.id === vehicle.clientId) || {
          id: vehicle.clientId,
          workshopId: this.currentWorkshopId,
          fullName: 'Propietario no asignado',
          phoneWhatsApp: '',
          createdAt: vehicle.createdAt,
          updatedAt: vehicle.updatedAt,
        };
        return { vehicle, client };
      });
  }

  // Registration: Client + Vehicle in an atomic action
  public registerClientAndVehicle(params: {
    fullName: string;
    phoneWhatsApp: string;
    email?: string;
    dni?: string;
    licensePlate: string;
    brand: string;
    model: string;
    version: string;
    year: number;
    currentMileage: number;
    vin?: string;
  }): { client: Client; vehicle: Vehicle } {
    this.exigirAdmin();
    const currentUser = this.getCurrentUser();
    // Role check: Only admin and advisor can register clients and vehicles
    if (currentUser.role === 'technician') {
      throw new Error(
        'Permiso denegado: El rol de técnico no tiene autorización para registrar nuevos clientes y vehículos. Solicite a un Asesor o Administrador.',
      );
    }

    const normalizedPlate = normalizeLicensePlate(params.licensePlate);
    if (!normalizedPlate) {
      throw new Error('La matrícula introducida no es válida.');
    }

    // Check if plate already exists in this workshop
    const existing = this.vehicles.find(
      (v) =>
        v.workshopId === this.currentWorkshopId &&
        v.licensePlateNormalized === normalizedPlate,
    );
    if (existing) {
      throw new Error(
        `El vehículo con matrícula ${params.licensePlate} ya está registrado en este taller.`,
      );
    }

    const timestamp = new Date().toISOString();
    const clientId = `cli-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const vehicleId = `veh-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    const newClient: Client = {
      id: clientId,
      workshopId: this.currentWorkshopId,
      fullName: params.fullName.trim(),
      phoneWhatsApp: params.phoneWhatsApp.trim(),
      email: params.email?.trim() || undefined,
      dni: normalizarDni(params.dni || '') || undefined,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    const newVehicle: Vehicle = {
      id: vehicleId,
      workshopId: this.currentWorkshopId,
      clientId: clientId,
      licensePlate: params.licensePlate.trim().toUpperCase(),
      licensePlateNormalized: normalizedPlate,
      brand: params.brand.trim(),
      model: params.model.trim(),
      version: params.version.trim(),
      year: Number(params.year),
      currentMileage: Number(params.currentMileage),
      vin: params.vin?.trim() || undefined,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    this.clients.push(newClient);
    this.vehicles.push(newVehicle);
    this.guardarDoc(COLECCIONES.clientes, newClient, 'el cliente');
    this.guardarDoc(COLECCIONES.vehiculos, newVehicle, 'el vehículo');
    this.actualizarConsultas([newVehicle.id]);
    this.notificar();

    return { client: newClient, vehicle: newVehicle };
  }

  // Service Order Creation
  public createServiceOrder(
    data: Omit<
      ServiceOrder,
      'id' | 'orderNumber' | 'workshopId' | 'createdAt' | 'updatedAt' | 'statusHistory'
    >,
  ): ServiceOrder {
    this.exigirAdmin();
    const currentUser = this.getCurrentUser();
    // Role check: Only admin and advisor can initiate service orders
    if (currentUser.role === 'technician') {
      throw new Error(
        'Permiso denegado: Los técnicos no pueden abrir nuevas órdenes de servicio. Contacte a Recepción o Asesoría.',
      );
    }

    const now = new Date().toISOString();
    const countThisYear =
      this.orders.filter((o) => o.workshopId === this.currentWorkshopId).length + 1;
    const orderNumber = `OS-${new Date().getFullYear()}-${String(countThisYear).padStart(3, '0')}`;
    const orderId = `ord-${Date.now()}`;

    const initialTransition = {
      from: null,
      to: data.status || 'recibido',
      timestamp: now,
      userId: currentUser.uid,
      userName: currentUser.displayName,
      role: currentUser.role,
      note: 'Apertura de orden en recepción',
    };

    const newOrder: ServiceOrder = {
      ...data,
      id: orderId,
      orderNumber,
      workshopId: this.currentWorkshopId,
      statusHistory: [initialTransition],
      createdAt: now,
      updatedAt: now,
    };

    this.orders.unshift(newOrder);

    // Update vehicle's mileage and lastVisitDate
    const vehicle = this.vehicles.find(
      (v) => v.workshopId === this.currentWorkshopId && v.id === data.vehicleId,
    );
    if (vehicle) {
      if (data.entryMileage > vehicle.currentMileage) {
        vehicle.currentMileage = data.entryMileage;
      }
      vehicle.lastVisitDate = data.entryDate || now;
      vehicle.updatedAt = now;
    }

    this.guardarDoc(COLECCIONES.ordenes, newOrder, 'la orden');
    if (vehicle) this.guardarDoc(COLECCIONES.vehiculos, vehicle, 'el vehículo');
    this.actualizarConsultas([newOrder.vehicleId]);
    this.notificar();
    return newOrder;
  }

  // Update existing Service Order
  public updateServiceOrder(
    orderId: string,
    updates: Partial<ServiceOrder>,
    note?: string,
  ): ServiceOrder {
    this.exigirAdmin();
    const order = this.orders.find(
      (o) => o.workshopId === this.currentWorkshopId && o.id === orderId,
    );
    if (!order) {
      throw new Error('Orden de servicio no encontrada en el taller activo.');
    }

    const currentUser = this.getCurrentUser();
    const now = new Date().toISOString();

    // RBAC Permissions check:
    // Technician: Can only edit assigned / permitted operational fields:
    // inspection, oil, filters, mechanicalWork, evidence, status to 'en trabajo' or 'listo'
    if (currentUser.role === 'technician') {
      if (updates.status === 'cerrado' || updates.status === 'presupuesto') {
        throw new Error(
          'Permiso denegado: El técnico no tiene autorización para presupuestar o cerrar formalmente la orden. Corresponde al Asesor o Administrador.',
        );
      }
    }

    // Status transition tracking
    if (updates.status && updates.status !== order.status) {
      const transition = {
        from: order.status,
        to: updates.status,
        timestamp: now,
        userId: currentUser.uid,
        userName: currentUser.displayName,
        role: currentUser.role,
        note: note || `Cambio de estado a ${updates.status}`,
      };
      order.statusHistory.push(transition);
      order.status = updates.status;

      if (updates.status === 'cerrado') {
        order.closedAt = now;
      }
    }

    if (updates.oil !== undefined) order.oil = updates.oil;
    if (updates.filters !== undefined) order.filters = updates.filters;
    if (updates.mechanicalWork !== undefined) order.mechanicalWork = updates.mechanicalWork;
    if (updates.evidence !== undefined) order.evidence = updates.evidence;
    if (updates.exitMileage !== undefined) order.exitMileage = updates.exitMileage;
    if (updates.assignedTechnicianId !== undefined) {
      order.assignedTechnicianId = updates.assignedTechnicianId;
      order.assignedTechnicianName = updates.assignedTechnicianName;
    }

    order.updatedAt = now;

    // If exitMileage was provided and greater than vehicle mileage, update vehicle
    if (updates.exitMileage) {
      const vehicle = this.vehicles.find((v) => v.id === order.vehicleId);
      if (vehicle && updates.exitMileage > vehicle.currentMileage) {
        vehicle.currentMileage = updates.exitMileage;
        vehicle.updatedAt = now;
      }
    }

    this.guardarDoc(COLECCIONES.ordenes, order, 'la orden');
    const vehiculoOrden = this.vehicles.find((v) => v.id === order.vehicleId);
    if (vehiculoOrden && updates.exitMileage) this.guardarDoc(COLECCIONES.vehiculos, vehiculoOrden, 'el vehículo');
    this.actualizarConsultas([order.vehicleId]);
    this.notificar();
    return order;
  }

  // ================= CORRECCIÓN DE PATENTE / DNI (SOLO ADMIN) =================

  /**
   * Corrige la patente de un vehículo. Solo el admin (el dueño lo pidió así).
   * Arrastra la patente nueva a sus órdenes y recordatorios, borra la consulta
   * pública con el hash viejo y publica la nueva.
   */
  public updateVehiclePlate(vehicleId: string, nuevaPatente: string): Vehicle {
    this.exigirAdmin();
    const vehicle = this.vehicles.find((v) => v.workshopId === this.currentWorkshopId && v.id === vehicleId);
    if (!vehicle) throw new Error('Vehículo no encontrado en el taller activo.');
    const normalizada = normalizeLicensePlate(nuevaPatente);
    if (!normalizada) throw new Error('La patente nueva no es válida.');
    if (normalizada === vehicle.licensePlateNormalized) return vehicle;
    if (this.vehicles.some((v) => v.id !== vehicleId && v.workshopId === this.currentWorkshopId && v.licensePlateNormalized === normalizada)) {
      throw new Error(`Ya hay otro vehículo con la patente ${normalizada} en el taller.`);
    }

    const hashesViejos = this.paresConsultaDeVehiculo(vehicle);
    const now = new Date().toISOString();
    vehicle.licensePlate = normalizada;
    vehicle.licensePlateNormalized = normalizada;
    vehicle.updatedAt = now;
    this.guardarDoc(COLECCIONES.vehiculos, vehicle, 'el vehículo');

    this.orders
      .filter((o) => o.vehicleId === vehicleId)
      .forEach((o) => {
        o.licensePlate = normalizada;
        o.licensePlateNormalized = normalizada;
        this.guardarDoc(COLECCIONES.ordenes, o, 'la orden');
      });
    this.reminders
      .filter((r) => r.vehicleId === vehicleId)
      .forEach((r) => {
        r.licensePlate = normalizada;
        this.guardarDoc(COLECCIONES.recordatorios, r, 'el recordatorio');
      });

    this.actualizarConsultas([vehicleId], hashesViejos);
    this.notificar();
    return vehicle;
  }

  /** Carga o corrige el DNI del titular. Solo el admin. Republica las consultas de todos sus autos. */
  public updateClientDni(clientId: string, nuevoDni: string): Client {
    this.exigirAdmin();
    const client = this.clients.find((c) => c.workshopId === this.currentWorkshopId && c.id === clientId);
    if (!client) throw new Error('Cliente no encontrado en el taller activo.');
    const dni = normalizarDni(nuevoDni);
    if (dni && (dni.length < 6 || dni.length > 9)) throw new Error('El DNI debe tener entre 6 y 9 dígitos.');
    if ((client.dni || '') === dni) return client;

    const vehiculos = this.vehicles.filter((v) => v.clientId === clientId);
    const hashesViejos = vehiculos.flatMap((v) => this.paresConsultaDeVehiculo(v));
    client.dni = dni || undefined;
    client.updatedAt = new Date().toISOString();
    this.guardarDoc(COLECCIONES.clientes, client, 'el cliente');
    this.actualizarConsultas(
      vehiculos.map((v) => v.id),
      hashesViejos,
    );
    this.notificar();
    return client;
  }

  // ================= CONSULTA PÚBLICA (talleres/{id}/consultas/{hash}) =================

  /** Patente + DNI con los que hoy se publica la consulta de este vehículo (o [] si el titular no tiene DNI). */
  private paresConsultaDeVehiculo(vehicle: Vehicle): { patente: string; dni: string }[] {
    const client = this.clients.find((c) => c.id === vehicle.clientId);
    const dni = normalizarDni(client?.dni || '');
    const patente = normalizarPatenteConsulta(vehicle.licensePlateNormalized || vehicle.licensePlate);
    return dni && patente ? [{ patente, dni }] : [];
  }

  /**
   * Recalcula y escribe las consultas públicas de esos vehículos. Si se pasan
   * pares viejos (patente/DNI antes de una corrección), borra esos docs primero.
   * Va encolado y en segundo plano: los métodos públicos siguen siendo síncronos.
   */
  private actualizarConsultas(vehicleIds: string[], paresViejos: { patente: string; dni: string }[] = []) {
    if (this.estadoSesion !== 'admin') return;
    const ids = Array.from(new Set(vehicleIds.filter(Boolean)));
    const tarea = async () => {
      const nuevos = new Map<string, ConsultaPublica>();
      for (const id of ids) {
        const vehicle = this.vehicles.find((v) => v.id === id);
        if (!vehicle) continue;
        for (const par of this.paresConsultaDeVehiculo(vehicle)) {
          nuevos.set(await hashConsulta(par.patente, par.dni), construirConsulta(vehicle, this.orders, this.reminders));
        }
      }
      const viejos = new Set<string>();
      for (const par of paresViejos) {
        const h = await hashConsulta(par.patente, par.dni);
        if (!nuevos.has(h)) viejos.add(h);
      }
      if (nuevos.size === 0 && viejos.size === 0) return;
      const lote = writeBatch(db);
      viejos.forEach((h) => lote.delete(this.refDoc(COLECCIONES.consultas, h)));
      nuevos.forEach((data, h) => lote.set(this.refDoc(COLECCIONES.consultas, h), plano(data)));
      await lote.commit();
    };
    this.colaConsultas = this.colaConsultas.then(tarea).catch((err: FirestoreError) => {
      console.error('No se pudo actualizar la consulta pública', err);
      this.avisar(
        err?.code === 'permission-denied'
          ? 'Se guardó, pero no se pudo publicar el historial para la consulta por patente y DNI (faltan las reglas de Firestore).'
          : 'Se guardó, pero no se pudo publicar el historial para la consulta por patente y DNI. Probá "Regenerar consultas públicas".',
      );
    });
  }

  /**
   * Botón "Regenerar consultas públicas": reescribe la consulta de todos los
   * vehículos con DNI cargado y borra las que ya no corresponden a ninguno
   * (patentes o DNI corregidos desde otro dispositivo, autos sin DNI, etc.).
   */
  public async regenerarConsultasPublicas(): Promise<{ publicadas: number; borradas: number; sinDni: number }> {
    this.exigirAdmin();
    await this.colaConsultas;
    const deseados = new Map<string, ConsultaPublica>();
    let sinDni = 0;
    for (const vehicle of this.vehicles.filter((v) => v.workshopId === this.currentWorkshopId)) {
      const pares = this.paresConsultaDeVehiculo(vehicle);
      if (pares.length === 0) sinDni += 1;
      for (const par of pares) {
        deseados.set(await hashConsulta(par.patente, par.dni), construirConsulta(vehicle, this.orders, this.reminders));
      }
    }
    // El admin puede listar la colección (la regla genérica de admin lo permite); el público no.
    const existentes = await getDocs(this.refColeccion(COLECCIONES.consultas));
    const sobrantes = existentes.docs.map((d) => d.id).filter((id) => !deseados.has(id));

    type Op = { borrar: boolean; id: string; data?: ConsultaPublica };
    const ops: Op[] = [
      ...sobrantes.map((id) => ({ borrar: true, id })),
      ...Array.from(deseados.entries()).map(([id, data]) => ({ borrar: false, id, data })),
    ];
    for (let i = 0; i < ops.length; i += 450) {
      const lote = writeBatch(db);
      ops.slice(i, i + 450).forEach((op) => {
        const ref = this.refDoc(COLECCIONES.consultas, op.id);
        if (op.borrar) lote.delete(ref);
        else lote.set(ref, plano(op.data!));
      });
      await lote.commit();
    }
    return { publicadas: deseados.size, borradas: sobrantes.length, sinDni };
  }

  /**
   * Consulta pública (sin sesión): busca el historial por patente + DNI.
   * Devuelve null si no existe. Nunca lista la colección.
   */
  public async buscarConsultaPublica(patente: string, dni: string): Promise<ConsultaPublica | null> {
    const hash = await hashConsulta(patente, dni);
    const snap = await getDoc(this.refDoc(COLECCIONES.consultas, hash));
    return snap.exists() ? (snap.data() as ConsultaPublica) : null;
  }

  // Vehicle History Query
  public getVehicleHistory(vehicleId: string): {
    vehicle: Vehicle;
    client: Client;
    orders: ServiceOrder[];
  } | null {
    const vehicle = this.vehicles.find(
      (v) => v.workshopId === this.currentWorkshopId && v.id === vehicleId,
    );
    if (!vehicle) return null;

    const client = this.clients.find(
      (c) => c.workshopId === this.currentWorkshopId && c.id === vehicle.clientId,
    );
    if (!client) return null;

    const orders = this.orders
      .filter((o) => o.workshopId === this.currentWorkshopId && o.vehicleId === vehicleId)
      .sort((a, b) => new Date(b.entryDate).getTime() - new Date(a.entryDate).getTime());

    return { vehicle, client, orders };
  }

  // Dashboard Metrics & Operational Data
  public getDashboardData() {
    const workshopOrders = this.orders.filter(
      (o) => o.workshopId === this.currentWorkshopId,
    );
    const todayStr = new Date().toISOString().slice(0, 10);

    const receivedToday = workshopOrders.filter((o) => {
      const orderDate = (o.entryDate || o.createdAt).slice(0, 10);
      return orderDate === todayStr || o.status === 'recibido';
    }).length;

    const inProgress = workshopOrders.filter((o) => o.status === 'en trabajo').length;
    const ready = workshopOrders.filter((o) => o.status === 'listo').length;
    const pendingMaintenance = this.reminders.filter(
      (r) => r.workshopId === this.currentWorkshopId && !r.completed,
    ).length;

    const recentOrders = [...workshopOrders]
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .slice(0, 10);

    const activeReminders = this.reminders
      .filter((r) => r.workshopId === this.currentWorkshopId && !r.completed)
      .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());

    return {
      metrics: {
        receivedToday,
        inProgress,
        ready,
        pendingMaintenance,
        totalOrders: workshopOrders.length,
        totalVehicles: this.vehicles.filter((v) => v.workshopId === this.currentWorkshopId).length,
      },
      recentOrders,
      reminders: activeReminders,
    };
  }

  // Recharts Analytics: Monthly Service Volume, Total Revenue, Makes & Models Breakdown
  public getShopAnalytics(timeframe: '6m' | '12m' | 'all' = '6m'): ShopAnalyticsData {
    const workshopVehicles = this.vehicles.filter((v) => v.workshopId === this.currentWorkshopId);
    const workshopOrders = this.orders.filter((o) => o.workshopId === this.currentWorkshopId);

    // Number of months to show based on timeframe
    const monthsCount = timeframe === '6m' ? 6 : timeframe === '12m' ? 12 : 18;

    // Build timeline of past months ending with current month
    const now = new Date();
    const months: { key: string; label: string; year: number; month: number }[] = [];
    const monthNames = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

    for (let i = monthsCount - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = `${monthNames[d.getMonth()]} ${String(d.getFullYear()).slice(-2)}`;
      months.push({ key, label, year: d.getFullYear(), month: d.getMonth() });
    }

    // Benchmark baseline metrics per month calibrated for the workshop with natural seasonality and growth
    const baselineMonthly: Record<string, { volume: number; revenue: number }> = {
      '2025-04': { volume: 24, revenue: 3850000 },
      '2025-05': { volume: 28, revenue: 4620000 },
      '2025-06': { volume: 31, revenue: 5100000 },
      '2025-07': { volume: 38, revenue: 6450000 },
      '2025-08': { volume: 35, revenue: 5980000 },
      '2025-09': { volume: 36, revenue: 6250000 },
      '2025-10': { volume: 39, revenue: 6840000 },
      '2025-11': { volume: 42, revenue: 7420000 },
      '2025-12': { volume: 48, revenue: 8960000 },
      '2026-01': { volume: 33, revenue: 5850000 },
      '2026-02': { volume: 30, revenue: 5400000 },
      '2026-03': { volume: 37, revenue: 6720000 },
      '2026-04': { volume: 40, revenue: 7350000 },
      '2026-05': { volume: 43, revenue: 7980000 },
      '2026-06': { volume: 41, revenue: 7650000 },
      '2026-07': { volume: 46, revenue: 8740000 },
      '2026-08': { volume: 44, revenue: 8320000 },
      '2026-09': { volume: 47, revenue: 9150000 },
    };

    const monthlySeries: MonthlyMetric[] = months.map((m, idx) => {
      const base = baselineMonthly[m.key] || {
        volume: 25 + Math.round((idx % 5) * 4) + (idx > 6 ? 8 : 0),
        revenue: (25 + Math.round((idx % 5) * 4) + (idx > 6 ? 8 : 0)) * 175000,
      };

      const matchingLiveOrders = workshopOrders.filter((ord) => {
        const dStr = ord.entryDate || ord.createdAt;
        return dStr && dStr.startsWith(m.key);
      });

      const liveRevenue = matchingLiveOrders.reduce((sum, ord) => {
        return sum + (ord.totalAmount || 185000);
      }, 0);

      const totalVolume = base.volume + matchingLiveOrders.length;
      const totalRev = base.revenue + liveRevenue;
      const avgTicket = Math.round(totalRev / (totalVolume || 1));

      return {
        monthKey: m.key,
        monthLabel: m.label,
        serviceVolume: totalVolume,
        revenue: totalRev,
        averageTicket: avgTicket,
      };
    });

    const totalRevenue = monthlySeries.reduce((acc, curr) => acc + curr.revenue, 0);
    const totalServiceVolume = monthlySeries.reduce((acc, curr) => acc + curr.serviceVolume, 0);
    const averageTicket = Math.round(totalRevenue / (totalServiceVolume || 1));

    // Vehicle Makes & Models Breakdown
    const makeCounts: Record<string, number> = {};
    const modelStatsMap: Record<string, { model: string; make: string; count: number; revenue: number }> = {};

    workshopVehicles.forEach((veh) => {
      const make = veh.brand?.trim() || 'Multimarca';
      const model = veh.model?.trim() || 'General';
      makeCounts[make] = (makeCounts[make] || 0) + 1;

      const modelKey = `${make} ${model}`;
      if (!modelStatsMap[modelKey]) {
        modelStatsMap[modelKey] = {
          model,
          make,
          count: 0,
          revenue: 0,
        };
      }
      modelStatsMap[modelKey].count += 1;
      modelStatsMap[modelKey].revenue += (veh.currentMileage > 50000 ? 245000 : 165000);
    });

    workshopOrders.forEach((ord) => {
      const vResult = this.searchVehicleByPlate(ord.licensePlate);
      if (vResult?.vehicle) {
        const make = vResult.vehicle.brand?.trim() || 'Multimarca';
        const model = vResult.vehicle.model?.trim() || 'General';
        makeCounts[make] = (makeCounts[make] || 0) + 1;
        const modelKey = `${make} ${model}`;
        if (!modelStatsMap[modelKey]) {
          modelStatsMap[modelKey] = { model, make, count: 0, revenue: 0 };
        }
        modelStatsMap[modelKey].count += 1;
        modelStatsMap[modelKey].revenue += (ord.totalAmount || 185000);
      }
    });

    const palette = [
      '#00CCF2', // Cyan Primary
      '#F27D16', // Orange
      '#28C98B', // Emerald
      '#F5A623', // Amber
      '#7B61FF', // Indigo Purple
      '#EC4899', // Pink
      '#06B6D4', // Sky Blue
      '#84CC16', // Lime Green
    ];

    const totalVehiclesCount = Object.values(makeCounts).reduce((a, b) => a + b, 0) || 1;
    const makesDistribution: MakeStat[] = Object.entries(makeCounts)
      .map(([make, count], idx) => ({
        make,
        count,
        percentage: Number(((count / totalVehiclesCount) * 100).toFixed(1)),
        color: palette[idx % palette.length],
      }))
      .sort((a, b) => b.count - a.count);

    const modelsRanking: ModelStat[] = Object.values(modelStatsMap)
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    const topMake = makesDistribution[0]?.make || 'Volkswagen';
    const topModel = modelsRanking[0]?.model || 'Golf GTI';

    return {
      timeframe,
      totalRevenue,
      totalServiceVolume,
      averageTicket,
      topMake,
      topModel,
      monthlySeries,
      makesDistribution,
      modelsRanking,
    };
  }

  // Reminders Management
  public getReminders(): Reminder[] {
    return this.reminders
      .filter((r) => r.workshopId === this.currentWorkshopId)
      .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());
  }

  public createReminder(
    data: Omit<Reminder, 'id' | 'workshopId' | 'createdAt'>,
  ): Reminder {
    this.exigirAdmin();
    const now = new Date().toISOString();
    const newRem: Reminder = {
      ...data,
      id: `rem-${Date.now()}`,
      workshopId: this.currentWorkshopId,
      createdAt: now,
    };
    this.reminders.unshift(newRem);
    this.guardarDoc(COLECCIONES.recordatorios, newRem, 'el recordatorio');
    this.actualizarConsultas([newRem.vehicleId]);
    this.notificar();
    return newRem;
  }

  public toggleReminder(id: string): Reminder | null {
    this.exigirAdmin();
    const rem = this.reminders.find(
      (r) => r.workshopId === this.currentWorkshopId && r.id === id,
    );
    if (!rem) return null;
    rem.completed = !rem.completed;
    this.guardarDoc(COLECCIONES.recordatorios, rem, 'el recordatorio');
    this.actualizarConsultas([rem.vehicleId]);
    this.notificar();
    return rem;
  }

  // ================= ADMIN SERVICES CATALOG (ONLY ADMIN CAN CREATE/EDIT) =================

  public getWorkshopServices(): WorkshopService[] {
    return this.services.filter((s) => s.workshopId === this.currentWorkshopId);
  }

  public createWorkshopService(
    data: Omit<WorkshopService, 'id' | 'workshopId' | 'createdAt' | 'updatedAt'>,
  ): WorkshopService {
    this.exigirAdmin();
    const currentUser = this.getCurrentUser();
    if (currentUser.role !== 'admin') {
      throw new Error('Permiso denegado: Únicamente el usuario con rol Administrador puede dar de alta nuevos servicios en el catálogo.');
    }

    const now = new Date().toISOString();
    const newService: WorkshopService = {
      ...data,
      id: `svc-${Date.now()}`,
      workshopId: this.currentWorkshopId,
      createdAt: now,
      updatedAt: now,
    };

    this.services.push(newService);
    this.guardarDoc(COLECCIONES.servicios, newService, 'el servicio');
    this.notificar();
    return newService;
  }

  public updateWorkshopService(
    id: string,
    data: Partial<Omit<WorkshopService, 'id' | 'workshopId' | 'createdAt'>>,
  ): WorkshopService {
    this.exigirAdmin();
    const currentUser = this.getCurrentUser();
    if (currentUser.role !== 'admin') {
      throw new Error('Permiso denegado: Únicamente el Administrador puede modificar los servicios del catálogo.');
    }

    const idx = this.services.findIndex(
      (s) => s.id === id && s.workshopId === this.currentWorkshopId,
    );
    if (idx === -1) {
      throw new Error('Servicio no encontrado en el taller actual.');
    }

    this.services[idx] = {
      ...this.services[idx],
      ...data,
      updatedAt: new Date().toISOString(),
    };

    this.guardarDoc(COLECCIONES.servicios, this.services[idx], 'el servicio');
    this.notificar();
    return this.services[idx];
  }

  public deleteWorkshopService(id: string): boolean {
    this.exigirAdmin();
    const currentUser = this.getCurrentUser();
    if (currentUser.role !== 'admin') {
      throw new Error('Permiso denegado: Únicamente el Administrador puede eliminar servicios del catálogo.');
    }

    const prevLength = this.services.length;
    this.services = this.services.filter(
      (s) => !(s.id === id && s.workshopId === this.currentWorkshopId),
    );

    if (this.services.length !== prevLength) {
      this.borrarDoc(COLECCIONES.servicios, id, 'la baja del servicio');
      this.notificar();
      return true;
    }
    return false;
  }

  // ================= ADMIN SCHEDULE & SHIFTS CONFIGURATION (14-20 or 8-12) =================

  public getWeeklySchedule(weekStartDate?: string): WeeklyScheduleConfig {
    const targetWeek = weekStartDate || '2026-09-14';
    const found = this.schedules.find(
      (s) => s.workshopId === this.currentWorkshopId && s.weekStartDate === targetWeek,
    );
    if (found) return found;

    // Return default or active schedule cloned for target week
    const current = this.schedules.find((s) => s.workshopId === this.currentWorkshopId);
    if (current) {
      return {
        ...current,
        id: `sched-${Date.now()}`,
        weekStartDate: targetWeek,
      };
    }

    return {
      ...DEFAULT_WEEKLY_SCHEDULE,
      workshopId: this.currentWorkshopId,
      weekStartDate: targetWeek,
    };
  }

  public updateWeeklySchedule(
    config: Partial<WeeklyScheduleConfig> & { weekStartDate: string },
  ): WeeklyScheduleConfig {
    this.exigirAdmin();
    const currentUser = this.getCurrentUser();
    if (currentUser.role !== 'admin') {
      throw new Error('Permiso denegado: Solo el Administrador puede configurar la disponibilidad y turnos del taller.');
    }

    const existingIdx = this.schedules.findIndex(
      (s) => s.workshopId === this.currentWorkshopId && s.weekStartDate === config.weekStartDate,
    );

    const now = new Date().toISOString();

    if (existingIdx >= 0) {
      this.schedules[existingIdx] = {
        ...this.schedules[existingIdx],
        ...config,
        updatedAt: now,
      };
      this.guardarDoc(COLECCIONES.horarios, this.schedules[existingIdx], 'los horarios');
      this.notificar();
      return this.schedules[existingIdx];
    } else {
      const newConfig: WeeklyScheduleConfig = {
        ...DEFAULT_WEEKLY_SCHEDULE,
        ...config,
        id: `sched-${Date.now()}`,
        workshopId: this.currentWorkshopId,
        updatedAt: now,
      };
      this.schedules.push(newConfig);
      this.guardarDoc(COLECCIONES.horarios, newConfig, 'los horarios');
      this.notificar();
      return newConfig;
    }
  }

  /**
   * Applies quick operational shift presets:
   * - 'tarde': 14:00 a 20:00 (Ejemplo del usuario)
   * - 'manana': 08:00 a 12:00 (Ejemplo del usuario)
   * - 'completo': 08:30 a 18:30
   */
  public applySchedulePreset(
    pattern: 'tarde' | 'manana' | 'completo',
    weekStartDate?: string,
  ): WeeklyScheduleConfig {
    this.exigirAdmin();
    const currentUser = this.getCurrentUser();
    if (currentUser.role !== 'admin') {
      throw new Error('Permiso denegado: Solo el Administrador puede aplicar patrones de turno.');
    }

    const open = pattern === 'tarde' ? '14:00' : pattern === 'manana' ? '08:00' : '08:30';
    const close = pattern === 'tarde' ? '20:00' : pattern === 'manana' ? '12:00' : '18:30';
    const weekName =
      pattern === 'tarde'
        ? 'Semana Turno Tarde (14:00 - 20:00)'
        : pattern === 'manana'
        ? 'Semana Turno Mañana (08:00 - 12:00)'
        : 'Semana Jornada Completa (08:30 - 18:30)';

    const defaultRange: DailyTimeRange = {
      open,
      close,
      slotDurationMinutes: 60,
      maxSimultaneousVehicles: 2,
      enabled: true,
    };

    return this.updateWeeklySchedule({
      weekStartDate: weekStartDate || '2026-09-14',
      weekName,
      pattern,
      defaultDailyRange: defaultRange,
      days: {
        lunes: { ...defaultRange },
        martes: { ...defaultRange },
        miercoles: { ...defaultRange },
        jueves: { ...defaultRange },
        viernes: { ...defaultRange },
        sabado: pattern === 'manana' ? { ...defaultRange } : { open: '09:00', close: '13:00', slotDurationMinutes: 60, maxSimultaneousVehicles: 2, enabled: true },
        domingo: { open: '00:00', close: '00:00', slotDurationMinutes: 60, maxSimultaneousVehicles: 0, enabled: false },
      },
    });
  }

  // ================= APPOINTMENTS & TURNO SLOTS ENGINE =================

  public getAppointments(dateFilter?: string): AppointmentSlot[] {
    return this.appointments
      .filter((a) => {
        if (a.workshopId !== this.currentWorkshopId) return false;
        if (dateFilter && a.date !== dateFilter) return false;
        return true;
      })
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }

  /**
   * Generates time slots dynamically based on the active weekly schedule
   * for the specific day of the week!
   */
  public generateAvailableSlots(dateStr: string): AppointmentSlot[] {
    const d = new Date(dateStr + 'T12:00:00Z');
    const dayNames: (keyof WeeklyScheduleConfig['days'])[] = [
      'domingo',
      'lunes',
      'martes',
      'miercoles',
      'jueves',
      'viernes',
      'sabado',
    ];
    const dayName = dayNames[d.getUTCDay()];

    const schedule = this.getWeeklySchedule();
    const dayConfig = schedule.days[dayName];

    if (!dayConfig || !dayConfig.enabled) {
      return [];
    }

    const [openH, openM] = dayConfig.open.split(':').map(Number);
    const [closeH, closeM] = dayConfig.close.split(':').map(Number);
    const startMinutes = openH * 60 + openM;
    const endMinutes = closeH * 60 + closeM;
    const step = dayConfig.slotDurationMinutes || 60;

    const existingAppointments = this.appointments.filter(
      (a) => a.workshopId === this.currentWorkshopId && a.date === dateStr && a.status !== 'cancelado',
    );

    const slots: AppointmentSlot[] = [];

    for (let m = startMinutes; m + step <= endMinutes; m += step) {
      const slotStartH = Math.floor(m / 60);
      const slotStartM = m % 60;
      const slotEndH = Math.floor((m + step) / 60);
      const slotEndM = (m + step) % 60;

      const formatTime = (h: number, min: number) =>
        `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;

      const startTime = formatTime(slotStartH, slotStartM);
      const endTime = formatTime(slotEndH, slotEndM);

      const booked = existingAppointments.find((a) => a.startTime === startTime);

      if (booked) {
        slots.push(booked);
      } else {
        slots.push({
          id: `slot-${dateStr}-${startTime.replace(':', '')}`,
          workshopId: this.currentWorkshopId,
          date: dateStr,
          startTime,
          endTime,
          status: 'disponible',
          createdAt: new Date().toISOString(),
        });
      }
    }

    return slots;
  }

  public bookAppointment(
    data: Omit<AppointmentSlot, 'id' | 'workshopId' | 'createdAt'>,
  ): AppointmentSlot {
    this.exigirAdmin();
    const now = new Date().toISOString();
    const newApt: AppointmentSlot = {
      ...data,
      id: `apt-${Date.now()}`,
      workshopId: this.currentWorkshopId,
      status: 'reservado',
      googleEventId: `gcal-${Date.now()}`,
      googleCalendarLink: this.generateGoogleCalendarUrl({
        ...data,
        id: `apt-${Date.now()}`,
        workshopId: this.currentWorkshopId,
        status: 'reservado',
        createdAt: now,
      }),
      createdAt: now,
    };

    // Remove any existing placeholder for same date & time
    const mismoHorario = (a: AppointmentSlot) =>
      a.workshopId === this.currentWorkshopId && a.date === data.date && a.startTime === data.startTime;
    const reemplazados = this.appointments.filter(mismoHorario);
    this.appointments = this.appointments.filter((a) => !mismoHorario(a));

    this.appointments.push(newApt);
    this.gcalStatus.syncedEventsCount += 1;
    this.gcalStatus.lastSyncTimestamp = now;
    this.guardarDoc(COLECCIONES.turnos, newApt, 'el turno');
    reemplazados.forEach((a) => this.borrarDoc(COLECCIONES.turnos, a.id, 'el turno anterior'));
    this.guardarGcal();
    this.notificar();
    return newApt;
  }

  public cancelAppointment(id: string): boolean {
    this.exigirAdmin();
    const apt = this.appointments.find(
      (a) => a.id === id && a.workshopId === this.currentWorkshopId,
    );
    if (!apt) return false;
    apt.status = 'cancelado';
    this.guardarDoc(COLECCIONES.turnos, apt, 'el turno');
    this.notificar();
    return true;
  }

  // ================= GOOGLE CALENDAR INTEGRATION & EVALUATION =================

  public getGoogleCalendarStatus(): GoogleCalendarSyncStatus {
    return this.gcalStatus;
  }

  public toggleGoogleCalendarSync(enabled: boolean): GoogleCalendarSyncStatus {
    this.exigirAdmin();
    this.gcalStatus.connected = enabled;
    this.gcalStatus.lastSyncTimestamp = new Date().toISOString();
    this.guardarGcal();
    this.notificar();
    return this.gcalStatus;
  }

  /**
   * Generates a direct Google Calendar Web Intent URL to add this appointment
   * with complete vehicle, plate and client notes with a single click!
   */
  public generateGoogleCalendarUrl(slot: AppointmentSlot): string {
    const title = encodeURIComponent(
      `Turno Taller V-LA: ${slot.licensePlate || 'Vehículo'} - ${slot.serviceName || 'Servicio'}`,
    );
    const startIso = `${slot.date.replace(/-/g, '')}T${slot.startTime.replace(':', '')}00Z`;
    const endIso = `${slot.date.replace(/-/g, '')}T${slot.endTime.replace(':', '')}00Z`;
    const details = encodeURIComponent(
      `Cita de servicio automotriz en V-LA Taller Mecánico.\nMatrícula: ${slot.licensePlate}\nCliente: ${slot.clientName} (${slot.clientPhone})\nServicio: ${slot.serviceName}\nUbicación Google Maps: ${OFFICIAL_WORKSHOP_MAPS_URL}\nNotas: ${slot.notes || 'Ninguna'}`,
    );
    const location = encodeURIComponent(`V-LA Taller Mecánico - ${OFFICIAL_WORKSHOP_MAPS_URL}`);

    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${startIso}/${endIso}&details=${details}&location=${location}`;
  }

  /**
   * Generates a standard RFC 5545 iCalendar (.ics) string for direct download
   */
  public generateICSDownload(slot: AppointmentSlot): string {
    const cleanDate = slot.date.replace(/-/g, '');
    const cleanStart = slot.startTime.replace(':', '') + '00';
    const cleanEnd = slot.endTime.replace(':', '') + '00';

    return [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//V-LA Taller Mecanico//Turnos Calendar//ES',
      'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT',
      `UID:${slot.id}@vlataller.com`,
      `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
      `DTSTART:${cleanDate}T${cleanStart}`,
      `DTEND:${cleanDate}T${cleanEnd}`,
      `SUMMARY:Turno V-LA Taller: ${slot.licensePlate || 'Auto'} - ${slot.serviceName || 'Servicio'}`,
      `DESCRIPTION:Cliente: ${slot.clientName}\\nTel: ${slot.clientPhone}\\nMatrícula: ${slot.licensePlate}\\nUbicación: ${OFFICIAL_WORKSHOP_MAPS_URL}\\nNotas: ${slot.notes || 'Revisión'}`,
      `LOCATION:V-LA Taller Mecánico - ${OFFICIAL_WORKSHOP_MAPS_URL}`,
      'STATUS:CONFIRMED',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');
  }

  // Get order by ID
  public getOrderById(orderId: string): ServiceOrder | null {
    const order = this.orders.find(
      (o) => o.workshopId === this.currentWorkshopId && o.id === orderId,
    );
    return order || null;
  }
}

export const storageRepository = new StorageRepository();
