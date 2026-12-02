/* Rutas de la empresa (rutas.html): lista en tiempo real, nueva ruta y ruta de ejemplo. */
import { db, exigirEmpresa, escapar, mensajeError, nuevoIdNumerico } from './firebase.js';
import {
    collection, query, where, onSnapshot, doc, setDoc, getDocs, serverTimestamp
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

const { perfil } = await exigirEmpresa();
const idEmpresa = perfil.idEmpresa;
const contenedor = document.querySelector('#listaRutas');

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
    contenedor.innerHTML = snap.docs.map((d) => {
        const r = d.data();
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
                <p class="small text-muted mb-0">${horario || 'Sin paradas'}</p>
            </div></div>`;
    }).join('');
}, (error) => {
    contenedor.innerHTML = `<div class="col-12"><div class="surface-card p-4 text-muted">${escapar(mensajeError(error))}</div></div>`;
});

// ---------- Nueva ruta ----------
/** Cada línea: Nombre | HH:mm | latitud | longitud (hora y coordenadas son opcionales). */
function leerParadas(texto) {
    return texto.split('\n').map((l) => l.trim()).filter(Boolean).map((linea, i, todas) => {
        const [nombre, hora, lat, lng] = linea.split('|').map((x) => (x || '').trim());
        return {
            id: nuevoIdNumerico(),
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
form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const paradas = leerParadas(document.querySelector('#rutaParadas').value);
    if (!form.checkValidity() || paradas.length < 2) {
        form.classList.add('was-validated');
        if (paradas.length < 2) Swal.fire({ text: 'Escribe al menos dos paradas, una por línea.', icon: 'info', confirmButtonColor: '#1F5A9E' });
        return;
    }
    try {
        await guardarRuta({
            nombre: document.querySelector('#rutaNombre').value.trim(),
            origen: paradas[0].nombre,
            destino: paradas[paradas.length - 1].nombre,
            distanciaKm: Number(document.querySelector('#rutaKm').value) || 0,
            paradas
        });
        bootstrap.Modal.getInstance(document.querySelector('#modalRuta')).hide();
        form.reset();
        form.classList.remove('was-validated');
    } catch (error) {
        Swal.fire({ title: 'No se pudo guardar', text: mensajeError(error), icon: 'error', confirmButtonColor: '#1F5A9E' });
    }
});

// ---------- Ruta de ejemplo (para probar la app) ----------
async function cargarEjemplo() {
    try {
        await guardarRuta({
            nombre: 'Tula – Tepeji',
            origen: 'Terminal Tula',
            destino: 'Terminal Tepeji',
            distanciaKm: 19,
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
