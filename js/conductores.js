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

// ---------- Lista (choferes, rutas, unidades y recorridos en curso, en tiempo real) ----------
let choferes = [];
let rutas = [];
let unidades = [];
let enRecorrido = new Set();

const deEmpresa = (coleccion, ...filtros) =>
    query(collection(db, coleccion), where('idEmpresa', '==', idEmpresa), ...filtros);
const mostrarError = (error) => {
    tabla.innerHTML = `<tr class="fila-info"><td colspan="6">${escapar(mensajeError(error))}</td></tr>`;
};

onSnapshot(deEmpresa('usuarios', where('rol', '==', 'CHOFER')), (snap) => {
    choferes = snap.docs.map((d) => ({ uid: d.id, ...d.data() }))
        .sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));
    pintar();
}, mostrarError);
onSnapshot(deEmpresa('rutas'), (snap) => { rutas = snap.docs.map((d) => d.data()); pintar(); llenarModal(); });
onSnapshot(deEmpresa('unidades'), (snap) => { unidades = snap.docs.map((d) => d.data()); pintar(); llenarModal(); });

/** Opciones de ruta y unidad en el formulario de alta. */
function llenarModal() {
    const opciones = (lista, texto) => '<option value="">Sin asignar</option>' + lista
        .map((o) => `<option value="${o.id}">${escapar(texto(o))}</option>`).join('');
    document.querySelector('#rutaConductor').innerHTML = opciones(rutas, (r) => r.nombre);
    document.querySelector('#unidadConductor').innerHTML =
        opciones(unidades.filter((u) => u.estado === 'ACTIVA'), (u) => String(u.codigo));
}
onSnapshot(deEmpresa('viajes', where('estado', '==', 'EN_CURSO')), (snap) => {
    enRecorrido = new Set(snap.docs.map((d) => d.data().idChofer));
    pintar();
});

/** Lista desplegable para asignar ruta o unidad ("Sin asignar" la quita). */
function selector(tipo, uid, opciones, actual, texto) {
    const items = opciones
        .slice().sort((a, b) => texto(a).localeCompare(texto(b)))
        .map((o) => `<option value="${o.id}" ${o.id === actual ? 'selected' : ''}>${escapar(texto(o))}</option>`)
        .join('');
    return `<select class="form-select form-select-sm sel-asignar" data-tipo="${tipo}" data-uid="${uid}"
                aria-label="${tipo === 'idRuta' ? 'Ruta' : 'Unidad'} del chofer">
                <option value="">Sin asignar</option>${items}
            </select>`;
}

function pintar() {
    if (!choferes.length) {
        tabla.innerHTML = '<tr class="fila-info"><td colspan="6">Aún no registras choferes.</td></tr>';
        return;
    }
    tabla.innerHTML = choferes.map((c) => {
        const estado = !c.activo
            ? '<span class="badge bg-secondary">Inactivo</span>'
            : enRecorrido.has(c.uid)
                ? '<span class="badge bg-primary">En recorrido</span>'
                : '<span class="badge bg-success">Activo</span>';
        const unidadesLibres = unidades.filter((u) => u.estado === 'ACTIVA' || u.id === c.idUnidad);
        return `
            <tr>
                <td class="fw-semibold">${escapar(c.nombre)}${c.licencia ? `<br><small class="text-muted fw-normal">Lic. ${escapar(c.licencia)}</small>` : ''}</td>
                <td>${escapar(c.correo)}</td>
                <td style="min-width: 170px;">${selector('idRuta', c.uid, rutas, c.idRuta, (r) => r.nombre)}</td>
                <td style="min-width: 120px;">${selector('idUnidad', c.uid, unidadesLibres, c.idUnidad, (u) => String(u.codigo))}</td>
                <td>${estado}</td>
                <td class="text-end">
                    <button class="btn btn-light btn-sm btn-estado" data-uid="${c.uid}" data-activo="${c.activo ? '1' : '0'}">
                        ${c.activo ? 'Desactivar' : 'Activar'}
                    </button>
                </td>
            </tr>`;
    }).join('');
}

// ---------- Asignar o quitar ruta / unidad ----------
// El cambio llega a la app del chofer al momento. Si ya está en recorrido, aplica al siguiente.
tabla.addEventListener('change', async (e) => {
    const sel = e.target.closest('.sel-asignar');
    if (!sel) return;
    sel.disabled = true;
    try {
        await updateDoc(doc(db, 'usuarios', sel.dataset.uid), {
            [sel.dataset.tipo]: sel.value ? Number(sel.value) : null
        });
    } catch (error) {
        Swal.fire({ text: mensajeError(error), icon: 'error', confirmButtonColor: '#1F5A9E' });
        pintar();
    } finally {
        sel.disabled = false;
    }
});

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
            nombre, correo, licencia, rol: 'CHOFER', idEmpresa, activo: true, creadoEn: serverTimestamp(),
            idRuta: Number(document.querySelector('#rutaConductor').value) || null,
            idUnidad: Number(document.querySelector('#unidadConductor').value) || null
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
