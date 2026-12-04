/* Rutas de la empresa (rutas.html): lista en tiempo real, nueva ruta y ruta de ejemplo. */
import { db, exigirEmpresa, escapar, mensajeError, nuevoIdNumerico } from './firebase.js';
import {
    collection, query, where, onSnapshot, doc, setDoc, getDocs, updateDoc, deleteDoc, serverTimestamp
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

const { perfil } = await exigirEmpresa();
const idEmpresa = perfil.idEmpresa;
const contenedor = document.querySelector('#listaRutas');
const rutas = new Map(); // id -> datos, para editar

// ---------- Lista ----------
onSnapshot(query(collection(db, 'rutas'), where('idEmpresa', '==', idEmpresa)), (snap) => {
    if (snap.empty) {
        contenedor.innerHTML = `
            <div class="col-12"><div class="surface-card p-4 text-center">
                <p class="text-muted mb-3">Aún no registras rutas. Crea una o carga la ruta de ejemplo para probar la app.</p>
                <button class="btn btn-outline-primary btn-sm" id="btnEjemploVacio"><i class="fa-solid fa-wand-magic-sparkles me-1"></i> Cargar ruta de ejemplo</button>
            </div></div>`;
        document.querySelector('#btnEjemploVacio').addEventListener('click', cargarEjemplo);
        return;
    }
    rutas.clear();
    snap.docs.forEach((d) => rutas.set(String(d.data().id ?? d.id), { ...d.data(), id: d.data().id ?? Number(d.id) }));
    contenedor.innerHTML = [...rutas.values()].sort((a, b) => a.nombre.localeCompare(b.nombre)).map((r) => {
        const paradas = (r.paradas || []).slice().sort((a, b) => a.orden - b.orden);
        const horario = paradas.map((p) => `${escapar(p.nombre)}${p.hora ? ' ' + escapar(p.hora) : ''}`).join(' · ');
        return `
            <div class="col-md-6"><div class="surface-card p-4 h-100">
                <h2 class="h5 fw-bold">${escapar(r.nombre)}</h2>
                <p class="text-muted small mb-3">
                    <i class="fa-solid fa-location-dot me-1 text-danger"></i> <strong>Origen:</strong> ${escapar(r.origen)}<br>
                    <i class="fa-solid fa-flag-checkered me-1 text-primary"></i> <strong>Destino:</strong> ${escapar(r.destino)} · ${Number(r.distanciaKm) || 0} km
                </p>
                <div class="bg-light rounded p-2 mb-3 text-center small"><span class="text-muted">Paradas</span> <strong>${paradas.length}</strong></div>
                <p class="small text-muted mb-2">${horario || 'Sin paradas'}</p>
                <p class="small mb-3"><i class="fa-regular fa-clock me-1 text-primary"></i>
                    ${(r.salidas || []).length
                        ? `<strong>${r.salidas.length} salidas:</strong> ${escapar(r.salidas.join(', '))}`
                        : '<span class="text-danger">Sin salidas registradas: los pasajeros no verán horarios.</span>'}</p>
                <div class="d-flex justify-content-end gap-2">
                    <button class="btn btn-light btn-sm btn-editar" data-id="${r.id}"><i class="fa-solid fa-pen me-1"></i> Editar ruta y horario</button>
                    <button class="btn btn-outline-danger btn-sm btn-eliminar" data-id="${r.id}" aria-label="Eliminar ruta ${escapar(r.nombre)}"><i class="fa-solid fa-trash"></i></button>
                </div>
            </div></div>`;
    }).join('');
}, (error) => {
    contenedor.innerHTML = `<div class="col-12"><div class="surface-card p-4 text-muted">${escapar(mensajeError(error))}</div></div>`;
});

// ---------- Salidas ----------
/** "6:30, 07:00 7:30" -> ["06:30", "07:00", "07:30"] (sin repetidas y en orden). */
function leerSalidas(texto) {
    const horas = (texto.match(/\d{1,2}:\d{2}/g) || [])
        .map((h) => h.padStart(5, '0'))
        .filter((h) => Number(h.slice(0, 2)) < 24 && Number(h.slice(3)) < 60);
    return [...new Set(horas)].sort();
}
/** Salidas cada [cada] minutos entre dos horas ("06:30", "11:00", 30). */
function salidasCada(desde, hasta, cada) {
    const aMin = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3));
    const lista = [];
    for (let m = aMin(desde); m <= aMin(hasta); m += cada) {
        lista.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
    }
    return lista;
}

// ---------- Nueva ruta ----------
/** Cada línea: Nombre | HH:mm | latitud | longitud (hora y coordenadas son opcionales). */
function leerParadas(texto, anteriores = []) {
    const idPorNombre = new Map(anteriores.map((p) => [p.nombre.toLowerCase(), p.id]));
    return texto.split('\n').map((l) => l.trim()).filter(Boolean).map((linea, i, todas) => {
        const [nombre, hora, lat, lng] = linea.split('|').map((x) => (x || '').trim());
        return {
            // Si la parada ya existía se conserva su id (los recorridos pasados la siguen encontrando)
            id: idPorNombre.get(nombre.toLowerCase()) ?? nuevoIdNumerico(),
            nombre,
            hora: /^\d{2}:\d{2}$/.test(hora) ? hora : null,
            lat: Number(lat) || 0,
            lng: Number(lng) || 0,
            tipo: i === 0 || i === todas.length - 1 ? 'TERMINAL' : 'PARADA',
            orden: i + 1
        };
    });
}

async function guardarRuta(datos) {
    const id = nuevoIdNumerico();
    await setDoc(doc(db, 'rutas', String(id)), { id, idEmpresa, creadaEn: serverTimestamp(), ...datos });
}

const form = document.querySelector('#formRuta');
const modal = () => bootstrap.Modal.getOrCreateInstance(document.querySelector('#modalRuta'));
let editando = null; // ruta que se está editando, o null si es nueva

/** Texto del cuadro de paradas a partir de una ruta guardada. */
const paradasATexto = (paradas) => (paradas || []).slice().sort((a, b) => a.orden - b.orden)
    .map((p) => [p.nombre, p.hora || '', p.lat || '', p.lng || ''].join(' | ').replace(/( \| )+$/, ''))
    .join('\n');

function abrirFormulario(ruta = null) {
    editando = ruta;
    form.reset();
    form.classList.remove('was-validated');
    document.querySelector('#tituloRuta').textContent = ruta ? 'Editar ruta y horario' : 'Nueva ruta';
    if (ruta) {
        document.querySelector('#rutaNombre').value = ruta.nombre;
        document.querySelector('#rutaKm').value = ruta.distanciaKm || '';
        document.querySelector('#rutaParadas').value = paradasATexto(ruta.paradas);
        document.querySelector('#rutaSalidas').value = (ruta.salidas || []).join(', ');
    }
    modal().show();
}
document.querySelector('#btnNuevaRuta').addEventListener('click', () => abrirFormulario());

form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const paradas = leerParadas(document.querySelector('#rutaParadas').value, editando?.paradas);
    if (!form.checkValidity() || paradas.length < 2) {
        form.classList.add('was-validated');
        if (paradas.length < 2) Swal.fire({ text: 'Escribe al menos dos paradas, una por línea.', icon: 'info', confirmButtonColor: '#1F5A9E' });
        return;
    }
    const datos = {
        nombre: document.querySelector('#rutaNombre').value.trim(),
        origen: paradas[0].nombre,
        destino: paradas[paradas.length - 1].nombre,
        distanciaKm: Number(document.querySelector('#rutaKm').value) || 0,
        paradas,
        salidas: leerSalidas(document.querySelector('#rutaSalidas').value)
    };
    try {
        if (editando) {
            await updateDoc(doc(db, 'rutas', String(editando.id)), { ...datos, idEmpresa });
        } else {
            await guardarRuta(datos);
        }
        modal().hide();
    } catch (error) {
        Swal.fire({ title: 'No se pudo guardar', text: mensajeError(error), icon: 'error', confirmButtonColor: '#1F5A9E' });
    }
});

// ---------- Editar y eliminar desde cada tarjeta ----------
contenedor.addEventListener('click', async (e) => {
    const editar = e.target.closest('.btn-editar');
    if (editar) return abrirFormulario(rutas.get(editar.dataset.id));
    const eliminar = e.target.closest('.btn-eliminar');
    if (eliminar) await eliminarRuta(rutas.get(eliminar.dataset.id));
});

async function eliminarRuta(ruta) {
    if (!ruta) return;
    try {
        // No se borra una ruta con recorridos en curso
        const enCurso = await getDocs(query(collection(db, 'viajes'),
            where('idEmpresa', '==', idEmpresa), where('estado', '==', 'EN_CURSO'), where('idRuta', '==', ruta.id)));
        if (!enCurso.empty) {
            Swal.fire({ text: 'Hay choferes haciendo un recorrido en esta ruta. Espera a que lo terminen para eliminarla.', icon: 'info', confirmButtonColor: '#1F5A9E' });
            return;
        }
        const asignados = await getDocs(query(collection(db, 'usuarios'),
            where('idEmpresa', '==', idEmpresa), where('rol', '==', 'CHOFER'), where('idRuta', '==', ruta.id)));
        const aviso = asignados.empty ? '' : `<br><br>${asignados.size} chofer(es) la tienen asignada; se quedarán sin ruta.`;
        const r = await Swal.fire({
            title: `¿Eliminar "${escapar(ruta.nombre)}"?`,
            html: `Se borrarán la ruta, sus paradas y su horario.${aviso}`,
            icon: 'warning', showCancelButton: true,
            confirmButtonText: 'Eliminar', cancelButtonText: 'Cancelar', confirmButtonColor: '#dc3545'
        });
        if (!r.isConfirmed) return;
        await Promise.all(asignados.docs.map((d) => updateDoc(d.ref, { idRuta: null })));
        await deleteDoc(doc(db, 'rutas', String(ruta.id)));
    } catch (error) {
        Swal.fire({ title: 'No se pudo eliminar', text: mensajeError(error), icon: 'error', confirmButtonColor: '#1F5A9E' });
    }
}

// ---------- Ruta de ejemplo (para probar la app) ----------
async function cargarEjemplo() {
    // Evita cargarla dos veces
    if ([...rutas.values()].some((r) => r.nombre === 'Tula – Tepeji')) {
        Swal.fire({ text: 'La ruta de ejemplo Tula – Tepeji ya está registrada.', icon: 'info', confirmButtonColor: '#1F5A9E' });
        return;
    }
    try {
        await guardarRuta({
            nombre: 'Tula – Tepeji',
            origen: 'Terminal Tula',
            destino: 'Terminal Tepeji',
            distanciaKm: 19,
            salidas: salidasCada('06:30', '11:00', 30),
            paradas: leerParadas([
                'Terminal Tula | 07:00 | 20.0548 | -99.3414',
                'Jalpa | 07:15 | 20.0230 | -99.3330',
                'El Carmen | 07:30 | 19.9850 | -99.3270',
                'UTTT | 07:45 | 19.9600 | -99.3260',
                'Terminal Tepeji | 08:00 | 19.9045 | -99.3440'
            ].join('\n'))
        });
        // Si la empresa no tiene unidades, se agrega una para poder iniciar recorridos
        const unidades = await getDocs(query(collection(db, 'unidades'), where('idEmpresa', '==', idEmpresa)));
        if (unidades.empty) {
            const idUnidad = nuevoIdNumerico();
            await setDoc(doc(db, 'unidades', String(idUnidad)), {
                id: idUnidad, codigo: '23935', tipo: 'AUTOBUS', estado: 'ACTIVA', idEmpresa
            });
        }
        Swal.fire({ text: 'Se cargó la ruta Tula – Tepeji con 5 paradas.', icon: 'success', confirmButtonColor: '#1F5A9E' });
    } catch (error) {
        Swal.fire({ title: 'No se pudo cargar', text: mensajeError(error), icon: 'error', confirmButtonColor: '#1F5A9E' });
    }
}
document.querySelector('#btnEjemplo').addEventListener('click', cargarEjemplo);
