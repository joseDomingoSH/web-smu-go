/* Registro de empresa (modal de index.html): crea la cuenta de administrador y la empresa en Firebase. */
import { auth, db, nuevoIdNumerico, mensajeError } from './firebase.js';
import {
    createUserWithEmailAndPassword, deleteUser
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import {
    doc, setDoc, serverTimestamp
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

const form = document.querySelector('#formRegistroEmpresa');
const pass = document.querySelector('#passEmpresa');
const pass2 = document.querySelector('#passEmpresa2');
const boton = form.querySelector('button[type="submit"]');
const valor = (id) => document.querySelector(id).value.trim();

const validarIguales = () => pass2.setCustomValidity(pass2.value && pass2.value !== pass.value ? 'No coinciden' : '');
pass.addEventListener('input', validarIguales);
pass2.addEventListener('input', validarIguales);

form.addEventListener('submit', async (e) => {
    e.preventDefault();
    validarIguales();
    if (!form.checkValidity()) {
        form.classList.add('was-validated');
        return;
    }
    boton.disabled = true;
    boton.textContent = 'Creando cuenta…';
    let cuenta = null;
    try {
        const correo = valor('#correo').toLowerCase();
        cuenta = (await createUserWithEmailAndPassword(auth, correo, pass.value)).user;

        // 1. La empresa (su administrador es esta cuenta)
        const idEmpresa = nuevoIdNumerico();
        await setDoc(doc(db, 'empresas', String(idEmpresa)), {
            id: idEmpresa,
            razonSocial: valor('#razonSocial'),
            responsable: valor('#responsable'),
            correo,
            telefono: valor('#telefono'),
            tamanoFlota: Number(valor('#flota')) || 0,
            activa: true,
            idAdmin: cuenta.uid,
            creadaEn: serverTimestamp()
        });
        // 2. El perfil del administrador
        await setDoc(doc(db, 'usuarios', cuenta.uid), {
            nombre: valor('#responsable'),
            correo,
            rol: 'ADMIN',
            idEmpresa,
            activo: true,
            creadoEn: serverTimestamp()
        });
        window.location.href = 'dashboard.html';
    } catch (error) {
        if (cuenta) await deleteUser(cuenta).catch(() => {});
        Swal.fire({ title: 'No se pudo registrar la empresa', text: mensajeError(error), icon: 'error', confirmButtonColor: '#1F5A9E' });
        boton.disabled = false;
        boton.textContent = 'Crear cuenta de empresa';
    }
});

// Desde "Regístrala aquí" (acceso.html) se abre directamente el formulario
if (window.location.hash === '#registro-empresa') {
    bootstrap.Modal.getOrCreateInstance(document.querySelector('#modalRegistro')).show();
}
