/**
 * Consulta pública del historial por patente + DNI.
 *
 * El admin publica, por cada vehículo cuyo titular tiene DNI cargado, un doc en
 *   talleres/{TALLER_ID}/consultas/{hash}
 * donde hash = SHA-256 hex de `patenteNormalizada + "|" + dniNormalizado`.
 * Las reglas permiten `get` a cualquiera y niegan `list`: solo encuentra el doc
 * quien ya conoce la patente y el DNI. El doc NO lleva datos personales
 * (ni nombre, ni teléfono, ni email, ni DNI, ni precios).
 */
import type { OrderStatus, Reminder, ServiceOrder, Vehicle } from '../types';

/** Patente: mayúsculas, sin espacios, puntos ni guiones (solo A-Z y 0-9). */
export const normalizarPatenteConsulta = (patente: string): string =>
  (patente || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

/** DNI: solo dígitos. */
export const normalizarDni = (dni: string): string => (dni || '').replace(/\D/g, '');

/** SHA-256 hex de "PATENTE|DNI" (normalizados). Requiere contexto seguro (https o localhost). */
export async function hashConsulta(patente: string, dni: string): Promise<string> {
  const texto = `${normalizarPatenteConsulta(patente)}|${normalizarDni(dni)}`;
  const datos = new TextEncoder().encode(texto);
  const digest = await crypto.subtle.digest('SHA-256', datos);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/** "AB123CD" -> "AB 123 CD"; "ABC123" -> "ABC 123"; otros formatos quedan como están. */
export function patenteParaMostrar(patente: string): string {
  const p = normalizarPatenteConsulta(patente);
  let m = /^([A-Z]{2})(\d{3})([A-Z]{2})$/.exec(p);
  if (m) return `${m[1]} ${m[2]} ${m[3]}`;
  m = /^([A-Z]{3})(\d{3})$/.exec(p);
  if (m) return `${m[1]} ${m[2]}`;
  return p;
}

export interface VisitaPublica {
  fecha: string; // ISO
  km: number | null;
  motivo: string;
  trabajos: string;
  repuestos: string[];
  recomendaciones: string;
  estado: OrderStatus;
}

export interface ProximoServicePublico {
  titulo: string;
  fecha: string | null; // ISO o YYYY-MM-DD
  km: number | null;
}

/** Forma exacta del doc talleres/{id}/consultas/{hash}. */
export interface ConsultaPublica {
  patente: string; // para mostrar, ej. "AB 123 CD"
  marca: string;
  modelo: string;
  version: string;
  anio: number | null;
  kmActual: number | null;
  visitas: VisitaPublica[]; // de la más reciente a la más vieja
  proximoService: ProximoServicePublico | null;
  actualizado: string; // ISO
}

const texto = (s?: string) => (s || '').trim();

function repuestosDeOrden(o: ServiceOrder): string[] {
  const lista: string[] = [];
  if (o.oil?.done === 'si') {
    const detalle = [o.oil.brand, o.oil.viscosity, o.oil.specification].map(texto).filter(Boolean).join(' ');
    lista.push(detalle ? `Aceite ${detalle}` : 'Cambio de aceite');
  }
  if (o.filters?.done === 'si') {
    (o.filters.items || []).forEach((f) => {
      const marca = texto(f.brand);
      lista.push(`Filtro ${String(f.type || '').toLowerCase()}${marca ? ` (${marca})` : ''}`);
    });
  }
  const notas = texto(o.mechanicalWork?.partsReplacedNotes);
  if (notas) lista.push(notas);
  return lista;
}

/**
 * Arma el doc público de un vehículo. Solo copia datos del auto y de las visitas;
 * no recibe el cliente para que sea imposible filtrar datos personales.
 */
export function construirConsulta(
  vehiculo: Vehicle,
  ordenes: ServiceOrder[],
  recordatorios: Reminder[],
): ConsultaPublica {
  const visitas: VisitaPublica[] = ordenes
    .filter((o) => o.vehicleId === vehiculo.id)
    .sort((a, b) => new Date(b.entryDate || b.createdAt).getTime() - new Date(a.entryDate || a.createdAt).getTime())
    .map((o) => ({
      fecha: o.entryDate || o.createdAt,
      km: Number(o.exitMileage || o.entryMileage) || null,
      motivo: texto(o.visitReason),
      trabajos: texto(o.mechanicalWork?.description),
      repuestos: repuestosDeOrden(o),
      recomendaciones: texto(o.mechanicalWork?.futureRecommendations),
      estado: o.status,
    }));

  const pendientes = recordatorios
    .filter((r) => r.vehicleId === vehiculo.id && !r.completed)
    .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());
  const prox = pendientes[0];

  return {
    patente: patenteParaMostrar(vehiculo.licensePlateNormalized || vehiculo.licensePlate),
    marca: texto(vehiculo.brand),
    modelo: texto(vehiculo.model),
    version: texto(vehiculo.version),
    anio: Number(vehiculo.year) || null,
    kmActual: Number(vehiculo.currentMileage) || null,
    visitas,
    proximoService: prox
      ? { titulo: texto(prox.title) || 'Próximo service', fecha: prox.dueDate || null, km: Number(prox.dueMileage) || null }
      : null,
    actualizado: new Date().toISOString(),
  };
}
