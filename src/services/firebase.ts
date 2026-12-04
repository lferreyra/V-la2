/**
 * Firebase del taller V-LA (proyecto vla-taller).
 *
 * La config web es pública por diseño: la seguridad la ponen las reglas de
 * Firestore (firestore.vla.rules), no este archivo.
 */
import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  getRedirectResult,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import { initializeFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyDKPPTqe39oGkPckUTPUd6uQbLXPnPGXo0',
  authDomain: 'vla-taller.firebaseapp.com',
  projectId: 'vla-taller',
  storageBucket: 'vla-taller.firebasestorage.app',
  messagingSenderId: '352380165596',
  appId: '1:352380165596:web:36aab185b4df94f3088319',
};

export const firebaseApp = initializeApp(firebaseConfig);

// ignoreUndefinedProperties: los tipos del taller usan campos opcionales
// (email?, vin?, closedAt?...) y Firestore rechaza `undefined` por defecto.
export const db = initializeFirestore(firebaseApp, { ignoreUndefinedProperties: true });

export const auth = getAuth(firebaseApp);
auth.languageCode = 'es';

const proveedorGoogle = new GoogleAuthProvider();
proveedorGoogle.setCustomParameters({ prompt: 'select_account' });

/** Taller único de esta instalación: todo vive bajo talleres/{TALLER_ID}. */
export const TALLER_ID = 'workshop-vla-01';

/**
 * Cuentas (email + contraseña o Google) con acceso de administrador.
 * DEBE coincidir con la lista de esAdmin() en firestore.vla.rules: las reglas
 * son las que protegen los datos; esta copia solo sirve para avisar en la UI.
 */
export const ADMIN_EMAILS = ['vla.tallermecanico@gmail.com', 'lucas.ferreyra@gmail.com'];

/**
 * Mismo criterio que esAdmin() en las reglas: email en la lista y, o bien email
 * verificado (Google), o bien sesión iniciada con email y contraseña (las cuentas
 * creadas a mano en la consola tienen email_verified = false).
 */
export async function esUsuarioAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.email) return false;
  if (!ADMIN_EMAILS.includes(user.email.toLowerCase())) return false;
  if (user.emailVerified) return true;
  try {
    const token = await user.getIdTokenResult();
    return token.signInProvider === 'password';
  } catch {
    return false;
  }
}

/** Ingreso con las cuentas email + contraseña creadas por el dueño en Firebase Auth. */
export async function ingresarConEmail(email: string, contrasena: string): Promise<void> {
  await signInWithEmailAndPassword(auth, email.trim(), contrasena);
}

/** Manda el mail de Firebase para elegir una contraseña nueva. */
export async function recuperarContrasena(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

const CODIGOS_POPUP_FALLIDO = new Set([
  'auth/popup-blocked',
  'auth/operation-not-supported-in-environment',
  'auth/web-storage-unsupported',
]);

/**
 * Abre el selector de cuentas de Google. Si el navegador bloquea la ventana
 * emergente, cae a redirección (la página se recarga y vuelve logueada).
 */
export async function ingresarConGoogle(): Promise<void> {
  try {
    await signInWithPopup(auth, proveedorGoogle);
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || '';
    if (CODIGOS_POPUP_FALLIDO.has(code)) {
      await signInWithRedirect(auth, proveedorGoogle);
      return;
    }
    throw err;
  }
}

/** Resuelve el retorno de signInWithRedirect (errores incluidos). */
export function completarIngresoPorRedireccion(): Promise<unknown> {
  return getRedirectResult(auth);
}

export function cerrarSesionFirebase(): Promise<void> {
  return signOut(auth);
}

/** Traduce los códigos de error de Auth más comunes a un mensaje para el usuario. */
export function mensajeErrorAuth(err: unknown): string | null {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
    case 'auth/user-cancelled':
      return null; // el usuario cerró la ventana: no es un error
    case 'auth/unauthorized-domain':
      return 'Este dominio todavía no está autorizado para ingresar con Google. Hay que agregarlo en Firebase Authentication > Configuración > Dominios autorizados.';
    case 'auth/invalid-credential':
    case 'auth/invalid-login-credentials':
    case 'auth/wrong-password':
      return 'Email o contraseña incorrectos.';
    case 'auth/user-not-found':
      return 'No hay ninguna cuenta con ese email.';
    case 'auth/invalid-email':
      return 'El email no tiene un formato válido.';
    case 'auth/missing-password':
      return 'Escribí tu contraseña.';
    case 'auth/user-disabled':
      return 'Esta cuenta está deshabilitada.';
    case 'auth/too-many-requests':
      return 'Demasiados intentos fallidos. Esperá unos minutos o restablecé la contraseña.';
    case 'auth/network-request-failed':
      return 'No hay conexión. Revisá internet y probá de nuevo.';
    default:
      return 'No se pudo ingresar. Probá de nuevo.';
  }
}
