/* Registro de pasajero o automovilista (registro.html): crea la cuenta real en Firebase. */
import { auth, db, escapar, mensajeError } from './firebase.js';
import {
    createUserWithEmailAndPassword, signOut, deleteUser
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import {
    doc, setDoc, serverTimestamp
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

const form = document.querySelector('#formRegistroUsuario');
const pass = document.querySelector('#regPassword');
const confirmar = document.querySelector('#regConfirmar');
const boton = form.querySelector('button[type="submit"]');

const validarIguales = () =>
    confirmar.setCustomValidity(confirmar.value && confirmar.value !== pass.value ? 'No coinciden' : '');
pass.addEventListener('input', validarIguales);
confirmar.addEventListener('input', validarIguales);

form.addEventListener('submit', async (e) => {
    e.preventDefault();
    validarIguales();
    if (!form.checkValidity()) {
        form.classList.add('was-validated');
        return;
    }
    const rol = form.querySelector('input[name="rolUsuario"]:checked').value; // PASAJERO o AUTOMOVILISTA
    const nombre = document.querySelector('#regNombre').value.trim();
    const correo = document.querySelector('#regCorreo').value.trim().toLowerCase();

    boton.disabled = true;
    boton.textContent = 'Creando cuenta…';
    let cuenta = null;
    try {
        cuenta = (await createUserWithEmailAndPassword(auth, correo, pass.value)).user;
        // Perfil con el rol elegido (mismo formato que usa la app)
        await setDoc(doc(db, 'usuarios', cuenta.uid), {
            nombre, correo, rol, idEmpresa: null, activo: true, creadoEn: serverTimestamp()
        });
        await signOut(auth); // la sesión se inicia en la app, no en la página
        form.reset();
        form.classList.remove('was-validated');
        const etiqueta = rol === 'PASAJERO' ? 'pasajero' : 'automovilista';
        Swal.fire({
            title: `¡Listo, ${escapar(nombre.split(' ')[0])}!`,
            html: `Tu cuenta de <strong>${etiqueta}</strong> ya está creada.<br>` +
                  'Abre la app SMU GO y entra con tu correo y contraseña.',
            icon: 'success',
            confirmButtonText: 'Ver la app',
            confirmButtonColor: '#1F5A9E'
        }).then((r) => { if (r.isConfirmed) window.location.href = 'index.html#app'; });
    } catch (error) {
        // Si se creó la cuenta pero falló el perfil, se borra para poder intentarlo otra vez
        if (cuenta) await deleteUser(cuenta).catch(() => {});
        Swal.fire({ title: 'No se pudo crear la cuenta', text: mensajeError(error), icon: 'error', confirmButtonColor: '#1F5A9E' });
    } finally {
        boton.disabled = false;
        boton.textContent = 'Crear cuenta';
    }
});
