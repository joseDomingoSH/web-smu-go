/* SMU GO — conexión con Firebase (Auth + Firestore) compartida por todas las páginas. */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import {
    getAuth, onAuthStateChanged, signOut
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import {
    getFirestore, doc, getDoc
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import { firebaseConfig } from './firebase-config.js';

export const VERSION_SDK = '13.4.0';
export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
auth.languageCode = 'es';

/** Id numérico para empresas, rutas, unidades y paradas (la app los guarda como Int). */
export const nuevoIdNumerico = () => Math.floor(Math.random() * 2147483646) + 1;

/** Escapa texto antes de ponerlo en HTML. */
export const escapar = (texto) => String(texto ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

/** Traduce los códigos de error de Firebase a mensajes para la persona. */
export function mensajeError(e) {
    const codigo = e?.code || '';
    const mensajes = {
        'auth/email-already-in-use': 'Ya existe una cuenta con ese correo.',
        'auth/invalid-email': 'El correo no es válido.',
        'auth/weak-password': 'La contraseña debe tener al menos 6 caracteres.',
        'auth/invalid-credential': 'Correo o contraseña incorrectos.',
        'auth/wrong-password': 'Correo o contraseña incorrectos.',
        'auth/user-not-found': 'Correo o contraseña incorrectos.',
        'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos.',
        'auth/network-request-failed': 'Sin conexión a internet.',
        'permission-denied': 'No tienes permiso para esta acción.',
        'unavailable': 'Sin conexión con el servidor. Inténtalo de nuevo.'
    };
    console.error(e);
    return mensajes[codigo] || 'Ocurrió un error. Inténtalo de nuevo.';
}

/** Espera a saber si hay sesión (Firebase la recuerda en el navegador). */
export function usuarioActual() {
    return new Promise((resolve) => {
        const parar = onAuthStateChanged(auth, (u) => { parar(); resolve(u); });
    });
}

/**
 * Para las páginas del panel: exige una sesión de empresa (rol ADMIN).
 * Devuelve { usuario, perfil, empresa } o manda a la página de acceso.
 */
export async function exigirEmpresa() {
    const usuario = await usuarioActual();
    if (!usuario) return irAlAcceso();
    const perfilDoc = await getDoc(doc(db, 'usuarios', usuario.uid));
    const perfil = perfilDoc.data();
    if (!perfil || perfil.rol !== 'ADMIN' || perfil.idEmpresa == null) {
        await signOut(auth);
        return irAlAcceso();
    }
    const empresaDoc = await getDoc(doc(db, 'empresas', String(perfil.idEmpresa)));
    return { usuario, perfil, empresa: empresaDoc.data() || { id: perfil.idEmpresa, razonSocial: '' } };
}

function irAlAcceso() {
    // Dentro del iframe del panel se redirige la ventana principal
    (window.top || window).location.href = 'acceso.html';
    return new Promise(() => {}); // la página se va; no sigue el código
}

export async function cerrarSesion() {
    await signOut(auth);
}
