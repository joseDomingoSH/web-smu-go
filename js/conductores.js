/* Choferes de la empresa (conductores.html): lista en tiempo real, alta con invitación y activar/desactivar. */
import { app, auth, db, exigirEmpresa, escapar, mensajeError } from './firebase.js';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import {
    getAuth, createUserWithEmailAndPassword, sendPasswordResetEmail, signOut
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import {
    collection, query, where, onSnapshot, doc, setDoc, updateDoc, serverTimestamp
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

const { empresa, perfil } = await exigirEmpresa();
const idEmpresa = perfil.idEmpresa;
const tabla = document.querySelector('#tablaConductores');

// ---------- Lista ----------
onSnapshot(
    query(collection(db, 'usuarios'), where('idEmpresa', '==', idEmpresa), where('rol', '==', 'CHOFER')),
    (snap) => {
        if (snap.empty) {
            tabla.innerHTML = '<tr class="fila-info"><td colspan="5">Aún no registras choferes.</td></tr>';
            return;
        }
        const filas = snap.docs
            .map((d) => ({ uid: d.id, ...d.data() }))
            .sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));
        tabla.innerHTML = filas.map((c) => `
            <tr>
                <td class="fw-semibold">${escapar(c.nombre)}</td>
                <td>${escapar(c.correo)}</td>
                <td>${escapar(c.licencia || '—')}</td>
                <td>${c.activo ? '<span class="badge bg-success">Activo</span>' : '<span class="badge bg-secondary">Inactivo</span>'}</td>
                <td class="text-end">
                    <button class="btn btn-light btn-sm btn-estado" data-uid="${c.uid}" data-activo="${c.activo ? '1' : '0'}">
                        ${c.activo ? 'Desactivar' : 'Activar'}
                    </button>
                </td>
            </tr>`).join('');
    },
    (error) => {
        tabla.innerHTML = `<tr class="fila-info"><td colspan="5">${escapar(mensajeError(error))}</td></tr>`;
    }
);

// ---------- Activar / desactivar (un chofer inactivo no puede entrar a la app) ----------
tabla.addEventListener('click', async (e) => {
    const boton = e.target.closest('.btn-estado');
    if (!boton) return;
    const activar = boton.dataset.activo !== '1';
    boton.disabled = true;
    try {
        await updateDoc(doc(db, 'usuarios', boton.dataset.uid), { activo: activar });
    } catch (error) {
        Swal.fire({ text: mensajeError(error), icon: 'error', confirmButtonColor: '#1F5A9E' });
        boton.disabled = false;
    }
});

// ---------- Registrar chofer ----------
/**
 * La cuenta del chofer se crea con una segunda instancia de Firebase para no cerrar
 * la sesión de la empresa. Se le pone una contraseña aleatoria y se le envía el correo
 * de Firebase para que cree la suya (esa es la "invitación").
 */
const appInvitaciones = initializeApp(app.options, 'invitaciones');
const authInvitaciones = getAuth(appInvitaciones);
authInvitaciones.languageCode = 'es';

function passwordAleatoria() {
    const bytes = new Uint8Array(18);
    crypto.getRandomValues(bytes);
    return btoa(String.fromCharCode(...bytes));
}

const form = document.querySelector('#formRegistroConductor');
const botonRegistrar = form.querySelector('button[type="submit"]');

form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.checkValidity()) {
        form.classList.add('was-validated');
        return;
    }
    const nombre = document.querySelector('#nombreConductor').value.trim();
    const correo = document.querySelector('#correoConductor').value.trim().toLowerCase();
    const licencia = document.querySelector('#licenciaConductor').value.trim();

    botonRegistrar.disabled = true;
    botonRegistrar.textContent = 'Registrando…';
    try {
        const { user } = await createUserWithEmailAndPassword(authInvitaciones, correo, passwordAleatoria());
        await signOut(authInvitaciones);
        // El perfil lo escribe la empresa (sus reglas se lo permiten solo para choferes propios)
        await setDoc(doc(db, 'usuarios', user.uid), {
            nombre, correo, licencia, rol: 'CHOFER', idEmpresa, activo: true, creadoEn: serverTimestamp()
        });
        await sendPasswordResetEmail(auth, correo);

        bootstrap.Modal.getInstance(document.querySelector('#modalConductor')).hide();
        form.reset();
        form.classList.remove('was-validated');
        Swal.fire({
            title: 'Chofer registrado',
            html: `Enviamos a <strong>${escapar(correo)}</strong> un correo para crear su contraseña.<br>` +
                  `Después entra a la app SMU GO y verá la ruta de ${escapar(empresa.razonSocial)}.`,
            icon: 'success', confirmButtonColor: '#1F5A9E'
        });
    } catch (error) {
        Swal.fire({ title: 'No se pudo registrar', text: mensajeError(error), icon: 'error', confirmButtonColor: '#1F5A9E' });
    } finally {
        botonRegistrar.disabled = false;
        botonRegistrar.textContent = 'Registrar y enviar invitación';
    }
});
