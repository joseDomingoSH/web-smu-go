/* Unidades de la empresa (unidades.html): lista en tiempo real, alta y cambio de estado. */
import { db, exigirEmpresa, escapar, mensajeError, nuevoIdNumerico } from './firebase.js';
import {
    collection, query, where, onSnapshot, doc, setDoc, updateDoc
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

const { perfil } = await exigirEmpresa();
const idEmpresa = perfil.idEmpresa;
const tabla = document.querySelector('#tablaUnidades');

const ESTADOS = {
    ACTIVA: '<span class="badge bg-success">En servicio</span>',
    MANTENIMIENTO: '<span class="badge bg-warning text-dark">En mantenimiento</span>',
    BAJA: '<span class="badge bg-secondary">Fuera de servicio</span>'
};
const TIPOS = { AUTOBUS: 'Autobús', MICROBUS: 'Microbús', VAN: 'Van' };

onSnapshot(query(collection(db, 'unidades'), where('idEmpresa', '==', idEmpresa)), (snap) => {
    if (snap.empty) {
        tabla.innerHTML = '<tr class="fila-info"><td colspan="4">Aún no registras unidades.</td></tr>';
        return;
    }
    tabla.innerHTML = snap.docs
        .map((d) => d.data())
        .sort((a, b) => String(a.codigo).localeCompare(String(b.codigo)))
        .map((u) => `
            <tr>
                <td class="fw-bold text-primary">${escapar(u.codigo)}</td>
                <td>${escapar(TIPOS[u.tipo] || u.tipo)}</td>
                <td>${ESTADOS[u.estado] || escapar(u.estado)}</td>
                <td class="text-end">
                    <select class="form-select form-select-sm d-inline-block w-auto sel-estado" data-id="${u.id}" aria-label="Cambiar estado de la unidad ${escapar(u.codigo)}">
                        ${Object.keys(ESTADOS).map((e) => `<option value="${e}" ${e === u.estado ? 'selected' : ''}>${e === 'ACTIVA' ? 'En servicio' : e === 'MANTENIMIENTO' ? 'Mantenimiento' : 'Fuera de servicio'}</option>`).join('')}
                    </select>
                </td>
            </tr>`).join('');
}, (error) => {
    tabla.innerHTML = `<tr class="fila-info"><td colspan="4">${escapar(mensajeError(error))}</td></tr>`;
});

// Cambiar estado (solo las unidades "En servicio" se usan para iniciar recorridos)
tabla.addEventListener('change', async (e) => {
    const sel = e.target.closest('.sel-estado');
    if (!sel) return;
    try {
        await updateDoc(doc(db, 'unidades', sel.dataset.id), { estado: sel.value, idEmpresa });
    } catch (error) {
        Swal.fire({ text: mensajeError(error), icon: 'error', confirmButtonColor: '#1F5A9E' });
    }
});

const form = document.querySelector('#formUnidad');
form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.checkValidity()) {
        form.classList.add('was-validated');
        return;
    }
    const id = nuevoIdNumerico();
    try {
        await setDoc(doc(db, 'unidades', String(id)), {
            id,
            codigo: document.querySelector('#unidadCodigo').value.trim(),
            tipo: document.querySelector('#unidadTipo').value,
            estado: 'ACTIVA',
            idEmpresa
        });
        bootstrap.Modal.getInstance(document.querySelector('#modalUnidad')).hide();
        form.reset();
        form.classList.remove('was-validated');
    } catch (error) {
        Swal.fire({ title: 'No se pudo guardar', text: mensajeError(error), icon: 'error', confirmButtonColor: '#1F5A9E' });
    }
});
