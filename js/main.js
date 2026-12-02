/* SMU GO — comportamiento general de las páginas.
   Lo que usa Firebase está en módulos aparte: registro.js, empresa.js, acceso.js, panel.js,
   conductores.js, rutas.js, unidades.js y resumen.js. */
document.addEventListener('DOMContentLoaded', () => {

    /** Muestra un aviso pequeño en la esquina. */
    const aviso = (titulo, texto, icono = 'info') => Swal.fire({
        title: titulo, text: texto, icon: icono,
        toast: true, position: 'top-end', showConfirmButton: false, timer: 3500
    });

    // ---------- Panel (dashboard.html) ----------
    const menu = document.querySelector('#sidebarMenu');
    if (menu) {
        menu.querySelectorAll('.nav-link').forEach((link) => {
            link.addEventListener('click', () => {
                // Marca la sección activa
                menu.querySelectorAll('.nav-link').forEach((l) => l.classList.remove('active'));
                link.classList.add('active');
                // En celular cierra el menú lateral
                const panel = bootstrap.Offcanvas.getInstance(document.querySelector('#menuPanel'));
                if (panel) panel.hide();
            });
        });
    }

    // ---------- Botones de acciones aún no disponibles ----------
    document.querySelectorAll('.btn-demo').forEach((boton) => {
        boton.addEventListener('click', () => aviso('Demo', `"${boton.dataset.accion}" estará disponible con el backend.`));
    });

    // ---------- Botón de la tienda ----------
    document.querySelectorAll('.btn-tienda').forEach((boton) => {
        boton.addEventListener('click', () => aviso('Beta cerrada', `${boton.dataset.app} para ${boton.dataset.so} está en prueba cerrada en Google Play.`));
    });
});
