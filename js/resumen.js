/* Resumen de operación (resumen.html): cifras y reportes de la empresa en tiempo real. */
import { db, exigirEmpresa, escapar } from './firebase.js';
import {
    collection, query, where, onSnapshot
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

const { perfil } = await exigirEmpresa();
const idEmpresa = perfil.idEmpresa;
const de = (coleccion, ...filtros) =>
    query(collection(db, coleccion), where('idEmpresa', '==', idEmpresa), ...filtros);
const poner = (id, valor) => { document.querySelector(id).textContent = valor; };

let rutas = [];
let viajes = [];

// Unidades en ruta: viajes en curso / unidades registradas
let totalUnidades = 0;
onSnapshot(de('unidades'), (s) => { totalUnidades = s.size; pintarUnidades(); });
onSnapshot(de('viajes', where('estado', '==', 'EN_CURSO')), (s) => {
    viajes = s.docs.map((d) => d.data());
    pintarUnidades();
    pintarRutas();
});
function pintarUnidades() { poner('#metUnidades', `${viajes.length} / ${totalUnidades}`); }

onSnapshot(de('usuarios', where('rol', '==', 'CHOFER')), (s) => {
    poner('#metChoferes', s.docs.filter((d) => d.data().activo).length);
});

onSnapshot(de('solicitudes', where('estado', '==', 'PENDIENTE')), (s) => poner('#metRecalculos', s.size));

onSnapshot(de('rutas'), (s) => {
    rutas = s.docs.map((d) => d.data());
    pintarRutas();
});

function pintarRutas() {
    const tabla = document.querySelector('#tablaRutas');
    if (!rutas.length) {
        tabla.innerHTML = '<tr class="fila-info"><td colspan="4">Aún no registras rutas.</td></tr>';
        return;
    }
    tabla.innerHTML = rutas.map((r) => {
        const enCurso = viajes.filter((v) => v.idRuta === r.id).length;
        return `<tr>
            <td class="fw-semibold">${escapar(r.nombre)}</td>
            <td>${enCurso}</td>
            <td>${(r.paradas || []).length}</td>
            <td>${enCurso
                ? '<span class="badge bg-success-subtle text-success-emphasis border border-success-subtle">En servicio</span>'
                : '<span class="badge bg-light text-muted border">Sin recorridos</span>'}</td>
        </tr>`;
    }).join('');
}

// Reportes de pasajeros y choferes en las rutas de la empresa (los 5 más recientes)
onSnapshot(de('reportes'), (s) => {
    const reportes = s.docs.map((d) => d.data())
        .sort((a, b) => (b.creadoEn?.seconds || 0) - (a.creadoEn?.seconds || 0));
    poner('#metReportes', reportes.filter((r) => r.estado === 'ENVIADO').length);
    const lista = document.querySelector('#listaReportes');
    if (!reportes.length) {
        lista.innerHTML = '<li class="text-muted">Sin reportes por ahora.</li>';
        return;
    }
    lista.innerHTML = reportes.slice(0, 5).map((r) => {
        const fecha = r.creadoEn ? r.creadoEn.toDate().toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' }) : '';
        const fotos = r.fotos ? ` · ${r.fotos} foto(s) en el teléfono de quien reportó` : '';
        return `<li class="mb-3 pb-2 border-bottom">
            <span class="fw-semibold text-dark d-block"><i class="fa-solid fa-triangle-exclamation text-danger me-1"></i> ${escapar(r.categoria)}</span>
            <small>${escapar(r.descripcion)}</small><br>
            <small class="text-muted">${escapar(fecha)}${escapar(fotos)}</small>
        </li>`;
    }).join('');
});
