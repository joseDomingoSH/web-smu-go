/* SMU GO Empresas — comportamiento de la página (modo demostración, sin backend) */
document.addEventListener('DOMContentLoaded', () => {

    /** Muestra un aviso pequeño en la esquina. */
    const aviso = (titulo, texto, icono = 'info') => Swal.fire({
        title: titulo, text: texto, icon: icono,
        toast: true, position: 'top-end', showConfirmButton: false, timer: 3500
    });

    // ---------- Registro de empresa (index.html) ----------
    const formEmpresa = document.querySelector('#formRegistroEmpresa');
    if (formEmpresa) {
        formEmpresa.addEventListener('submit', (e) => {
            e.preventDefault();
            const razonSocial = document.querySelector('#razonSocial').value;
            bootstrap.Modal.getInstance(document.querySelector('#modalRegistro')).hide();
            formEmpresa.reset();
            Swal.fire({
                title: 'Registro de demostración',
                text: `Así quedaría configurada ${razonSocial}. En la beta no se guarda la información.`,
                icon: 'success',
                confirmButtonText: 'Ver el panel de ejemplo',
                confirmButtonColor: '#1F5A9E'
            }).then((r) => { if (r.isConfirmed) window.location.href = 'acceso.html'; });
        });
    }

    // ---------- Inicio de sesión (acceso.html): abre el panel de ejemplo ----------
    const formLogin = document.querySelector('#formLoginPagina');
    if (formLogin) {
        formLogin.addEventListener('submit', (e) => {
            e.preventDefault();
            try { sessionStorage.setItem('smugoCorreo', document.querySelector('#loginCorreo').value); } catch (_) {}
            window.location.href = 'dashboard.html';
        });
    }
    const linkOlvide = document.querySelector('#linkOlvide');
    if (linkOlvide) {
        linkOlvide.addEventListener('click', (e) => {
            e.preventDefault();
            aviso('Próximamente', 'La recuperación de contraseña estará disponible al terminar la beta.');
        });
    }

    // ---------- Panel (dashboard.html) ----------
    const correoPanel = document.querySelector('#userEmailDisplay');
    if (correoPanel) {
        try {
            const correo = sessionStorage.getItem('smugoCorreo');
            if (correo) correoPanel.textContent = correo;
        } catch (_) {}
    }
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

    // ---------- Registrar chofer (conductores.html) ----------
    const formConductor = document.querySelector('#formRegistroConductor');
    if (formConductor) {
        formConductor.addEventListener('submit', (e) => {
            e.preventDefault();
            const nombre = document.querySelector('#nombreConductor').value;
            const correo = document.querySelector('#correoConductor').value;
            const licencia = document.querySelector('#licenciaConductor').value;
            const unidad = document.querySelector('#unidadConductor').value || 'Sin asignar';

            // Agrega la fila a la tabla (solo en esta pantalla)
            const fila = document.createElement('tr');
            [nombre, correo, licencia, unidad].forEach((valor, i) => {
                const celda = document.createElement('td');
                celda.textContent = valor;
                if (i === 0) celda.classList.add('fw-semibold');
                fila.appendChild(celda);
            });
            const estado = document.createElement('td');
            estado.innerHTML = '<span class="badge bg-warning text-dark">Invitación enviada</span>';
            fila.appendChild(estado);
            document.querySelector('#tablaConductores').appendChild(fila);

            bootstrap.Modal.getInstance(document.querySelector('#modalConductor')).hide();
            formConductor.reset();
            Swal.fire({
                title: 'Chofer registrado (demo)',
                text: `Cuando el backend esté activo, ${correo} recibirá una invitación para crear su contraseña y entrar a la app con el rol de chofer.`,
                icon: 'success',
                confirmButtonColor: '#1F5A9E'
            });
        });
    }

    // ---------- Registro de pasajero o automovilista (registro.html) ----------
    const formUsuario = document.querySelector('#formRegistroUsuario');
    if (formUsuario) {
        const pass = document.querySelector('#regPassword');
        const confirmar = document.querySelector('#regConfirmar');
        const validarIguales = () =>
            confirmar.setCustomValidity(confirmar.value && confirmar.value !== pass.value ? 'No coinciden' : '');
        pass.addEventListener('input', validarIguales);
        confirmar.addEventListener('input', validarIguales);

        formUsuario.addEventListener('submit', (e) => {
            e.preventDefault();
            validarIguales();
            if (!formUsuario.checkValidity()) {
                formUsuario.classList.add('was-validated');
                return;
            }
            const rol = formUsuario.querySelector('input[name="rolUsuario"]:checked').value;
            // Se escapa el nombre porque SweetAlert lo muestra como HTML
            const nombre = document.querySelector('#regNombre').value.trim().split(' ')[0]
                .replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
            // Demo: no se envía ni se guarda nada (tampoco la contraseña)
            formUsuario.reset();
            formUsuario.classList.remove('was-validated');
            Swal.fire({
                title: `¡Listo, ${nombre}!`,
                html: `Así se crearía tu cuenta de <strong>${rol.toLowerCase()}</strong>.<br>` +
                      'Durante la beta las cuentas se crean desde la app: descárgala y elige ' +
                      `<strong>Crear cuenta → ${rol}</strong>.`,
                icon: 'success',
                confirmButtonText: 'Ver la app',
                confirmButtonColor: '#1F5A9E'
            }).then((r) => { if (r.isConfirmed) window.location.href = 'index.html#app'; });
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
