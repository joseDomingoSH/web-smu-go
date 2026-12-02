/* Panel de empresa (dashboard.html): exige sesión de empresa, muestra quién entró y cierra sesión. */
import { exigirEmpresa, cerrarSesion } from './firebase.js';

const { usuario, empresa } = await exigirEmpresa();
document.querySelector('#userEmailDisplay').textContent = usuario.email;
document.querySelector('#nombreEmpresa').textContent = empresa.razonSocial || 'Panel de control';
document.body.classList.remove('cargando-sesion');

document.querySelector('#btnCerrarSesion').addEventListener('click', async (e) => {
    e.preventDefault();
    await cerrarSesion();
    window.location.href = 'index.html';
});
