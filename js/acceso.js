/* Inicio de sesión del portal de empresas (acceso.html). */
import { auth, db, mensajeError, usuarioActual } from './firebase.js';
import {
    signInWithEmailAndPassword, sendPasswordResetEmail, signOut,
    setPersistence, browserLocalPersistence, browserSessionPersistence
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import { doc, getDoc } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

const form = document.querySelector('#formLoginPagina');
const boton = form.querySelector('button[type="submit"]');
const correo = () => document.querySelector('#loginCorreo').value.trim().toLowerCase();

/** Solo las cuentas de empresa (rol ADMIN) entran al portal. */
async function esEmpresa(uid) {
    const perfil = (await getDoc(doc(db, 'usuarios', uid))).data();
    return perfil?.rol === 'ADMIN';
}

// Si ya había sesión de empresa, entra directo
usuarioActual().then(async (u) => {
    if (u && await esEmpresa(u.uid).catch(() => false)) window.location.href = 'dashboard.html';
});

form.addEventListener('submit', async (e) => {
    e.preventDefault();
    boton.disabled = true;
    boton.textContent = 'Entrando…';
    try {
        // "Recordarme": la sesión se queda en el navegador; si no, se borra al cerrarlo
        const recordar = document.querySelector('#recordarSesion').checked;
        await setPersistence(auth, recordar ? browserLocalPersistence : browserSessionPersistence);
        const { user } = await signInWithEmailAndPassword(auth, correo(), document.querySelector('#loginPassword').value);
        if (!await esEmpresa(user.uid)) {
            await signOut(auth);
            Swal.fire({
                title: 'Esta cuenta no es de empresa',
                text: 'Los pasajeros, automovilistas y choferes usan la app SMU GO.',
                icon: 'info', confirmButtonColor: '#1F5A9E'
            });
            return;
        }
        window.location.href = 'dashboard.html';
    } catch (error) {
        Swal.fire({ title: 'No se pudo iniciar sesión', text: mensajeError(error), icon: 'error', confirmButtonColor: '#1F5A9E' });
    } finally {
        boton.disabled = false;
        boton.textContent = 'Ingresar al Portal';
    }
});

document.querySelector('#linkOlvide').addEventListener('click', async (e) => {
    e.preventDefault();
    if (!correo()) {
        Swal.fire({ text: 'Escribe tu correo y vuelve a tocar "¿Olvidaste tu contraseña?".', icon: 'info', confirmButtonColor: '#1F5A9E' });
        return;
    }
    await sendPasswordResetEmail(auth, correo()).catch(() => {});
    // Mismo mensaje exista o no la cuenta, para no revelar qué correos están registrados
    Swal.fire({ text: 'Si el correo está registrado, te enviamos un enlace para crear una contraseña nueva.', icon: 'success', confirmButtonColor: '#1F5A9E' });
});
