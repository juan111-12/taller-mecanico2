const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;
const USERS_FILE = path.join(__dirname, 'usuarios.txt');
const ADMIN_FILE = path.join(__dirname, 'admin.txt');
const CLIENTES_FILE = path.join(__dirname, 'clientes.txt');
const VEHICULOS_FILE = path.join(__dirname, 'vehiculos.txt');
const ATENCIONES_FILE = path.join(__dirname, 'atenciones.txt');
const SEGUIMIENTOS_FILE = path.join(__dirname, 'seguimientos.txt');
const CONFIGURACION_FILE = path.join(__dirname, 'configuracion.txt');

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(__dirname));

// Crear archivo de usuarios si no existe
if (!fs.existsSync(USERS_FILE)) {
    fs.writeFileSync(USERS_FILE, '');
}

// Crear archivo de admin si no existe
if (!fs.existsSync(ADMIN_FILE)) {
    // Crear admin por defecto: admin/admin123
    fs.writeFileSync(ADMIN_FILE, 'admin:admin123\n');
}

// Crear archivo de clientes si no existe
if (!fs.existsSync(CLIENTES_FILE)) {
    fs.writeFileSync(CLIENTES_FILE, '');
}

// Crear archivo de vehículos si no existe
if (!fs.existsSync(VEHICULOS_FILE)) {
    fs.writeFileSync(VEHICULOS_FILE, '');
}

// Crear archivo de atenciones si no existe
if (!fs.existsSync(ATENCIONES_FILE)) {
    fs.writeFileSync(ATENCIONES_FILE, '');
}

// Crear archivo de seguimientos si no existe
if (!fs.existsSync(SEGUIMIENTOS_FILE)) {
    fs.writeFileSync(SEGUIMIENTOS_FILE, '');
}

// Crear archivo de configuración si no existe
if (!fs.existsSync(CONFIGURACION_FILE)) {
    const configuracionDefault = {
        datosTaller: {
            nombre: 'Mi Taller',
            direccion: '',
            telefono: '',
            whatsapp: '',
            email: '',
            horarios: '',
            redesSociales: ''
        },
        preferencias: {
            tema: 'oscuro',
            idioma: 'es',
            moneda: 'ARS',
            formatoFecha: 'DD/MM/YYYY',
            numeracionAtenciones: true,
            numeracionPresupuestos: true
        },
        notificaciones: {
            whatsapp: false,
            email: false,
            mensajesAutomaticos: false
        }
    };
    fs.writeFileSync(CONFIGURACION_FILE, JSON.stringify(configuracionDefault));
}

// Endpoint para registrar usuario
app.post('/api/registro', (req, res) => {
    const { usuario, contraseña } = req.body;

    if (!usuario || !contraseña) {
        return res.status(400).json({ success: false, message: 'Usuario y contraseña son requeridos' });
    }

    // Leer usuarios existentes
    const usersData = fs.readFileSync(USERS_FILE, 'utf8');
    const users = usersData.split('\n').filter(line => line.trim() !== '');

    // Verificar si el usuario ya existe
    const userExists = users.some(line => {
        const [existingUser] = line.split(':');
        return existingUser === usuario;
    });

    if (userExists) {
        return res.status(400).json({ success: false, message: 'El usuario ya existe' });
    }

    // Guardar nuevo usuario (formato: usuario:contraseña)
    const newUser = `${usuario}:${contraseña}\n`;
    fs.appendFileSync(USERS_FILE, newUser);

    res.json({ success: true, message: 'Usuario creado exitosamente' });
});

// Endpoint para login
app.post('/api/login', (req, res) => {
    const { usuario, contraseña } = req.body;

    if (!usuario || !contraseña) {
        return res.status(400).json({ success: false, message: 'Usuario y contraseña son requeridos' });
    }

    // Leer usuarios existentes
    const usersData = fs.readFileSync(USERS_FILE, 'utf8');
    const users = usersData.split('\n').filter(line => line.trim() !== '');

    // Verificar credenciales
    const validUser = users.some(line => {
        const [existingUser, existingPassword] = line.split(':');
        return existingUser === usuario && existingPassword === contraseña;
    });

    if (validUser) {
        res.json({ success: true, message: 'Login exitoso' });
    } else {
        res.status(401).json({ success: false, message: 'Usuario o contraseña incorrectos' });
    }
});

// Endpoint para obtener datos del vehículo (para consulta de usuario)
app.get('/api/vehiculo', (req, res) => {
    const { patente } = req.query;

    if (!patente) {
        return res.status(400).json({ success: false, message: 'Patente es requerida' });
    }

    try {
        // Buscar vehículo en la base de datos real
        const vehiculosData = fs.readFileSync(VEHICULOS_FILE, 'utf8');
        const vehiculos = vehiculosData.split('\n').filter(line => line.trim() !== '').map(line => JSON.parse(line));
        
        const vehiculo = vehiculos.find(v => v.patente.toUpperCase() === patente.toUpperCase());

        if (vehiculo) {
            // Buscar cliente del vehículo
            const clientesData = fs.readFileSync(CLIENTES_FILE, 'utf8');
            const clientes = clientesData.split('\n').filter(line => line.trim() !== '').map(line => JSON.parse(line));
            const cliente = clientes.find(c => c.id === vehiculo.clienteId);

            // Buscar atención activa del vehículo
            const atencionesData = fs.readFileSync(ATENCIONES_FILE, 'utf8');
            const atenciones = atencionesData.split('\n').filter(line => line.trim() !== '').map(line => JSON.parse(line));
            const atencionActiva = atenciones.find(a => 
                a.vehiculoId === vehiculo.id && 
                a.estado !== 'Entregado' && 
                a.estado !== 'Listo para retirar'
            );

            // Construir respuesta con todos los datos de la atención
            const respuesta = {
                cliente: cliente ? `${cliente.nombre} ${cliente.apellido}` : 'Cliente',
                marca: vehiculo.marca,
                modelo: vehiculo.modelo,
                ano: vehiculo.ano,
                fechaIngreso: atencionActiva ? new Date(atencionActiva.fecha).toLocaleDateString('es-ES') : '-',
                fechaEntrega: atencionActiva ? new Date(Date.now() + 2*24*60*60*1000).toLocaleDateString('es-ES') : '-',
                estado: vehiculo.estado || 'Sin estado',
                motivo: atencionActiva ? atencionActiva.motivo : 'Sin atención activa',
                diagnostico: atencionActiva && atencionActiva.diagnostico ? atencionActiva.diagnostico.split('\n').filter(d => d.trim()) : ['Sin diagnóstico'],
                presupuesto: atencionActiva ? {
                    manoObra: atencionActiva.presupuesto.manoObra,
                    repuestos: atencionActiva.presupuesto.repuestos,
                    otros: atencionActiva.presupuesto.otros,
                    total: atencionActiva.presupuesto.manoObra + atencionActiva.presupuesto.repuestos + atencionActiva.presupuesto.otros
                } : {
                    manoObra: 0,
                    repuestos: 0,
                    otros: 0,
                    total: 0
                },
                trabajos: atencionActiva && atencionActiva.trabajosRealizados ? atencionActiva.trabajosRealizados.split('\n').filter(t => t.trim()) : [],
                historial: atencionActiva ? atencionActiva.historial : []
            };

            res.json({ success: true, vehiculo: respuesta });
        } else {
            // Si no encuentra la patente, devuelve error
            res.status(404).json({ success: false, message: 'Vehículo no encontrado' });
        }
    } catch (error) {
        // Si hay error, devuelve datos genéricos
        res.json({ 
            success: true, 
            vehiculo: {
                cliente: 'Cliente',
                marca: 'Marca',
                modelo: 'Modelo',
                ano: '2020',
                fechaIngreso: new Date().toLocaleDateString('es-ES'),
                fechaEntrega: new Date(Date.now() + 2*24*60*60*1000).toLocaleDateString('es-ES'),
                estado: 'En revisión',
                motivo: 'Revisión general',
                diagnostico: ['Pendiente'],
                presupuesto: {
                    manoObra: 0,
                    repuestos: 0,
                    total: 0
                },
                trabajos: []
            }
        });
    }
});

// Endpoint para login de admin
app.post('/api/admin/login', (req, res) => {
    const { usuario, contraseña } = req.body;

    if (!usuario || !contraseña) {
        return res.status(400).json({ success: false, message: 'Usuario y contraseña son requeridos' });
    }

    // Leer admin
    const adminData = fs.readFileSync(ADMIN_FILE, 'utf8');
    const admins = adminData.split('\n').filter(line => line.trim() !== '');

    // Verificar credenciales
    const validAdmin = admins.some(line => {
        const [existingUser, existingPassword] = line.split(':');
        return existingUser === usuario && existingPassword === contraseña;
    });

    if (validAdmin) {
        res.json({ success: true, message: 'Login exitoso' });
    } else {
        res.status(401).json({ success: false, message: 'Usuario o contraseña incorrectos' });
    }
});

// Endpoint para obtener todos los clientes
app.get('/api/clientes', (req, res) => {
    try {
        const clientesData = fs.readFileSync(CLIENTES_FILE, 'utf8');
        const clientes = clientesData.split('\n').filter(line => line.trim() !== '').map(line => {
            const cliente = JSON.parse(line);
            return cliente;
        });
        res.json({ success: true, clientes });
    } catch (error) {
        res.json({ success: true, clientes: [] });
    }
});

// Endpoint para crear un nuevo cliente
app.post('/api/clientes', (req, res) => {
    const { nombre, apellido, dni, telefono, whatsapp, email, ciudad, direccion } = req.body;

    if (!nombre || !apellido || !telefono || !whatsapp) {
        return res.status(400).json({ success: false, message: 'Nombre, apellido, teléfono y whatsapp son requeridos' });
    }

    // Generar ID único
    const id = Date.now().toString();
    
    const nuevoCliente = {
        id,
        nombre,
        apellido,
        dni: dni || '',
        telefono,
        whatsapp,
        email: email || '',
        ciudad: ciudad || '',
        direccion: direccion || '',
        fechaRegistro: new Date().toISOString(),
        vehiculos: [],
        atenciones: 0,
        notas: '',
        activo: true
    };

    // Guardar cliente
    fs.appendFileSync(CLIENTES_FILE, JSON.stringify(nuevoCliente) + '\n');

    res.json({ success: true, message: 'Cliente creado exitosamente', cliente: nuevoCliente });
});

// Endpoint para obtener un cliente específico
app.get('/api/clientes/:id', (req, res) => {
    const { id } = req.params;

    try {
        const clientesData = fs.readFileSync(CLIENTES_FILE, 'utf8');
        const clientes = clientesData.split('\n').filter(line => line.trim() !== '').map(line => JSON.parse(line));
        
        const cliente = clientes.find(c => c.id === id);

        if (cliente) {
            res.json({ success: true, cliente });
        } else {
            res.status(404).json({ success: false, message: 'Cliente no encontrado' });
        }
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error al buscar cliente' });
    }
});

// Endpoint para actualizar un cliente
app.put('/api/clientes/:id', (req, res) => {
    const { id } = req.params;
    const { telefono, whatsapp, email, ciudad, direccion, activo, vehiculos } = req.body;

    try {
        const clientesData = fs.readFileSync(CLIENTES_FILE, 'utf8');
        const clientes = clientesData.split('\n').filter(line => line.trim() !== '').map(line => JSON.parse(line));
        
        const index = clientes.findIndex(c => c.id === id);

        if (index !== -1) {
            clientes[index].telefono = telefono;
            clientes[index].whatsapp = whatsapp;
            clientes[index].email = email || '';
            clientes[index].ciudad = ciudad || '';
            clientes[index].direccion = direccion || '';
            clientes[index].activo = activo !== false;
            if (vehiculos) {
                clientes[index].vehiculos = vehiculos;
            }

            // Reescribir archivo
            fs.writeFileSync(CLIENTES_FILE, clientes.map(c => JSON.stringify(c)).join('\n') + '\n');

            res.json({ success: true, message: 'Cliente actualizado exitosamente' });
        } else {
            res.status(404).json({ success: false, message: 'Cliente no encontrado' });
        }
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error al actualizar cliente' });
    }
});

// Endpoint para actualizar notas de un cliente
app.put('/api/clientes/:id/notas', (req, res) => {
    const { id } = req.params;
    const { notas } = req.body;

    try {
        const clientesData = fs.readFileSync(CLIENTES_FILE, 'utf8');
        const clientes = clientesData.split('\n').filter(line => line.trim() !== '').map(line => JSON.parse(line));
        
        const index = clientes.findIndex(c => c.id === id);

        if (index !== -1) {
            clientes[index].notas = notas || '';

            // Reescribir archivo
            fs.writeFileSync(CLIENTES_FILE, clientes.map(c => JSON.stringify(c)).join('\n') + '\n');

            res.json({ success: true, message: 'Notas actualizadas exitosamente' });
        } else {
            res.status(404).json({ success: false, message: 'Cliente no encontrado' });
        }
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error al actualizar notas' });
    }
});

// Endpoint para obtener todos los vehículos
app.get('/api/vehiculos', (req, res) => {
    try {
        const vehiculosData = fs.readFileSync(VEHICULOS_FILE, 'utf8');
        const vehiculos = vehiculosData.split('\n').filter(line => line.trim() !== '').map(line => {
            const vehiculo = JSON.parse(line);
            return vehiculo;
        });
        res.json({ success: true, vehiculos });
    } catch (error) {
        res.json({ success: true, vehiculos: [] });
    }
});

// Endpoint para crear un nuevo vehículo
app.post('/api/vehiculos', (req, res) => {
    const { patente, marca, modelo, ano, color, tipo, combustible, kilometraje, clienteId } = req.body;

    if (!patente || !marca || !modelo || !ano || !clienteId) {
        return res.status(400).json({ success: false, message: 'Patente, marca, modelo, año y cliente son requeridos' });
    }

    // Generar ID único
    const id = Date.now().toString();
    
    const nuevoVehiculo = {
        id,
        patente: patente.toUpperCase(),
        marca,
        modelo,
        ano,
        color: color || '',
        tipo: tipo || 'Auto',
        combustible: combustible || 'Nafta',
        kilometraje: kilometraje || 0,
        clienteId,
        estado: 'En revisión',
        fechaRegistro: new Date().toISOString(),
        historial: [],
        recordatorios: []
    };

    // Guardar vehículo
    fs.appendFileSync(VEHICULOS_FILE, JSON.stringify(nuevoVehiculo) + '\n');

    res.json({ success: true, message: 'Vehículo creado exitosamente', vehiculo: nuevoVehiculo });
});

// Endpoint para obtener un vehículo específico
app.get('/api/vehiculos/:id', (req, res) => {
    const { id } = req.params;

    try {
        const vehiculosData = fs.readFileSync(VEHICULOS_FILE, 'utf8');
        const vehiculos = vehiculosData.split('\n').filter(line => line.trim() !== '').map(line => JSON.parse(line));
        
        const vehiculo = vehiculos.find(v => v.id === id);

        if (vehiculo) {
            res.json({ success: true, vehiculo });
        } else {
            res.status(404).json({ success: false, message: 'Vehículo no encontrado' });
        }
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error al buscar vehículo' });
    }
});

// Endpoint para actualizar un vehículo
app.put('/api/vehiculos/:id', (req, res) => {
    const { id } = req.params;
    const { color, tipo, combustible, kilometraje, estado } = req.body;

    try {
        const vehiculosData = fs.readFileSync(VEHICULOS_FILE, 'utf8');
        const vehiculos = vehiculosData.split('\n').filter(line => line.trim() !== '').map(line => JSON.parse(line));
        
        const index = vehiculos.findIndex(v => v.id === id);

        if (index !== -1) {
            vehiculos[index].color = color || '';
            vehiculos[index].tipo = tipo || 'Auto';
            vehiculos[index].combustible = combustible || 'Nafta';
            vehiculos[index].kilometraje = kilometraje || 0;
            vehiculos[index].estado = estado || '';

            // Reescribir archivo
            fs.writeFileSync(VEHICULOS_FILE, vehiculos.map(v => JSON.stringify(v)).join('\n') + '\n');

            res.json({ success: true, message: 'Vehículo actualizado exitosamente' });
        } else {
            res.status(404).json({ success: false, message: 'Vehículo no encontrado' });
        }
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error al actualizar vehículo' });
    }
});

// Endpoint para obtener todas las atenciones
app.get('/api/atenciones', (req, res) => {
    try {
        const atencionesData = fs.readFileSync(ATENCIONES_FILE, 'utf8');
        const atenciones = atencionesData.split('\n').filter(line => line.trim() !== '').map(line => {
            const atencion = JSON.parse(line);
            return atencion;
        });
        res.json({ success: true, atenciones });
    } catch (error) {
        res.json({ success: true, atenciones: [] });
    }
});

// Endpoint para obtener el próximo número de atención
app.get('/api/atenciones/numero', (req, res) => {
    try {
        const atencionesData = fs.readFileSync(ATENCIONES_FILE, 'utf8');
        const atenciones = atencionesData.split('\n').filter(line => line.trim() !== '').map(line => JSON.parse(line));
        
        let maxNumero = 0;
        atenciones.forEach(atencion => {
            if (atencion.numero > maxNumero) {
                maxNumero = atencion.numero;
            }
        });
        
        res.json({ success: true, numero: maxNumero + 1 });
    } catch (error) {
        res.json({ success: true, numero: 1 });
    }
});

// Endpoint para crear una nueva atención
app.post('/api/atenciones', (req, res) => {
    const { numero, vehiculoId, motivo, kilometraje, fecha, recepcionista } = req.body;

    if (!numero || !vehiculoId || !motivo) {
        return res.status(400).json({ success: false, message: 'Número, vehículo y motivo son requeridos' });
    }

    // Generar ID único
    const id = Date.now().toString();
    
    const nuevaAtencion = {
        id,
        numero,
        vehiculoId,
        motivo,
        kilometraje: kilometraje || 0,
        fecha: fecha || new Date().toISOString().split('T')[0],
        recepcionista: recepcionista || '',
        estado: 'Vehículo recibido',
        fechaCreacion: new Date().toISOString(),
        observaciones: '',
        revision: '',
        diagnostico: '',
        trabajosRecomendados: '',
        trabajosRealizados: '',
        presupuesto: {
            manoObra: 0,
            repuestos: 0,
            otros: 0
        },
        historial: [
            {
                fecha: new Date().toISOString(),
                descripcion: 'Vehículo recibido'
            }
        ]
    };

    // Guardar atención
    fs.appendFileSync(ATENCIONES_FILE, JSON.stringify(nuevaAtencion) + '\n');

    res.json({ success: true, message: 'Atención creada exitosamente', atencion: nuevaAtencion });
});

// Endpoint para obtener una atención específica
app.get('/api/atenciones/:id', (req, res) => {
    const { id } = req.params;

    try {
        const atencionesData = fs.readFileSync(ATENCIONES_FILE, 'utf8');
        const atenciones = atencionesData.split('\n').filter(line => line.trim() !== '').map(line => JSON.parse(line));
        
        const atencion = atenciones.find(a => a.id === id);

        if (atencion) {
            res.json({ success: true, atencion });
        } else {
            res.status(404).json({ success: false, message: 'Atención no encontrada' });
        }
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error al buscar atención' });
    }
});

// Endpoint para actualizar una atención (campo por campo)
app.put('/api/atenciones/:id', (req, res) => {
    const { id } = req.params;
    const { observaciones, revision, diagnostico, trabajosRecomendados, trabajosRealizados } = req.body;

    try {
        const atencionesData = fs.readFileSync(ATENCIONES_FILE, 'utf8');
        const atenciones = atencionesData.split('\n').filter(line => line.trim() !== '').map(line => JSON.parse(line));
        
        const index = atenciones.findIndex(a => a.id === id);

        if (index !== -1) {
            if (observaciones !== undefined) atenciones[index].observaciones = observaciones;
            if (revision !== undefined) atenciones[index].revision = revision;
            if (diagnostico !== undefined) atenciones[index].diagnostico = diagnostico;
            if (trabajosRecomendados !== undefined) atenciones[index].trabajosRecomendados = trabajosRecomendados;
            if (trabajosRealizados !== undefined) atenciones[index].trabajosRealizados = trabajosRealizados;

            // Reescribir archivo
            fs.writeFileSync(ATENCIONES_FILE, atenciones.map(a => JSON.stringify(a)).join('\n') + '\n');

            res.json({ success: true, message: 'Atención actualizada exitosamente' });
        } else {
            res.status(404).json({ success: false, message: 'Atención no encontrada' });
        }
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error al actualizar atención' });
    }
});

// Endpoint para actualizar todos los campos de una atención
app.put('/api/atenciones/:id/completo', (req, res) => {
    const { id } = req.params;
    const { observaciones, revision, diagnostico, trabajosRecomendados, trabajosRealizados, presupuesto } = req.body;

    try {
        const atencionesData = fs.readFileSync(ATENCIONES_FILE, 'utf8');
        const atenciones = atencionesData.split('\n').filter(line => line.trim() !== '').map(line => JSON.parse(line));
        
        const index = atenciones.findIndex(a => a.id === id);

        if (index !== -1) {
            if (observaciones !== undefined) atenciones[index].observaciones = observaciones;
            if (revision !== undefined) atenciones[index].revision = revision;
            if (diagnostico !== undefined) atenciones[index].diagnostico = diagnostico;
            if (trabajosRecomendados !== undefined) atenciones[index].trabajosRecomendados = trabajosRecomendados;
            if (trabajosRealizados !== undefined) atenciones[index].trabajosRealizados = trabajosRealizados;
            if (presupuesto !== undefined) atenciones[index].presupuesto = presupuesto;

            // Agregar al historial
            atenciones[index].historial.push({
                fecha: new Date().toISOString(),
                descripcion: 'Atención actualizada completamente'
            });

            // Reescribir archivo
            fs.writeFileSync(ATENCIONES_FILE, atenciones.map(a => JSON.stringify(a)).join('\n') + '\n');

            res.json({ success: true, message: 'Atención actualizada completamente' });
        } else {
            res.status(404).json({ success: false, message: 'Atención no encontrada' });
        }
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error al actualizar atención' });
    }
});

// Endpoint para actualizar presupuesto de una atención
app.put('/api/atenciones/:id/presupuesto', (req, res) => {
    const { id } = req.params;
    const { presupuesto } = req.body;

    try {
        const atencionesData = fs.readFileSync(ATENCIONES_FILE, 'utf8');
        const atenciones = atencionesData.split('\n').filter(line => line.trim() !== '').map(line => JSON.parse(line));
        
        const index = atenciones.findIndex(a => a.id === id);

        if (index !== -1) {
            atenciones[index].presupuesto = presupuesto;

            // Agregar al historial
            atenciones[index].historial.push({
                fecha: new Date().toISOString(),
                descripcion: 'Presupuesto actualizado'
            });

            // Reescribir archivo
            fs.writeFileSync(ATENCIONES_FILE, atenciones.map(a => JSON.stringify(a)).join('\n') + '\n');

            res.json({ success: true, message: 'Presupuesto actualizado exitosamente' });
        } else {
            res.status(404).json({ success: false, message: 'Atención no encontrada' });
        }
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error al actualizar presupuesto' });
    }
});

// Endpoint para cambiar estado de una atención
app.put('/api/atenciones/:id/estado', (req, res) => {
    const { id } = req.params;
    const { estado } = req.body;

    try {
        const atencionesData = fs.readFileSync(ATENCIONES_FILE, 'utf8');
        const atenciones = atencionesData.split('\n').filter(line => line.trim() !== '').map(line => JSON.parse(line));
        
        const index = atenciones.findIndex(a => a.id === id);

        if (index !== -1) {
            atenciones[index].estado = estado;

            // Agregar al historial
            atenciones[index].historial.push({
                fecha: new Date().toISOString(),
                descripcion: `Estado cambiado a: ${estado}`
            });

            // Reescribir archivo de atenciones
            fs.writeFileSync(ATENCIONES_FILE, atenciones.map(a => JSON.stringify(a)).join('\n') + '\n');

            // Actualizar estado del vehículo asociado
            const vehiculoId = atenciones[index].vehiculoId;
            const vehiculosData = fs.readFileSync(VEHICULOS_FILE, 'utf8');
            const vehiculos = vehiculosData.split('\n').filter(line => line.trim() !== '').map(line => JSON.parse(line));
            
            const vehiculoIndex = vehiculos.findIndex(v => v.id === vehiculoId);
            
            if (vehiculoIndex !== -1) {
                vehiculos[vehiculoIndex].estado = estado;
                fs.writeFileSync(VEHICULOS_FILE, vehiculos.map(v => JSON.stringify(v)).join('\n') + '\n');
            }

            res.json({ success: true, message: 'Estado cambiado exitosamente' });
        } else {
            res.status(404).json({ success: false, message: 'Atención no encontrada' });
        }
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error al cambiar estado' });
    }
});

// Endpoint para obtener todos los seguimientos
app.get('/api/seguimientos', (req, res) => {
    try {
        const seguimientosData = fs.readFileSync(SEGUIMIENTOS_FILE, 'utf8');
        const seguimientos = seguimientosData.split('\n').filter(line => line.trim() !== '').map(line => JSON.parse(line));
        res.json({ success: true, seguimientos });
    } catch (error) {
        res.json({ success: true, seguimientos: [] });
    }
});

// Endpoint para obtener el siguiente número de seguimiento
app.get('/api/seguimientos/numero', (req, res) => {
    try {
        const seguimientosData = fs.readFileSync(SEGUIMIENTOS_FILE, 'utf8');
        const seguimientos = seguimientosData.split('\n').filter(line => line.trim() !== '').map(line => JSON.parse(line));
        const maxNumero = seguimientos.length > 0 ? Math.max(...seguimientos.map(s => s.numero)) : 0;
        res.json({ success: true, numero: maxNumero + 1 });
    } catch (error) {
        res.json({ success: true, numero: 1 });
    }
});

// Endpoint para crear un nuevo seguimiento
app.post('/api/seguimientos', (req, res) => {
    const { vehiculoId, tipo, proximaFecha, kilometraje, descripcion } = req.body;

    if (!vehiculoId || !tipo || !proximaFecha) {
        return res.status(400).json({ success: false, message: 'Vehículo, tipo y fecha son requeridos' });
    }

    try {
        // Obtener siguiente número
        const seguimientosData = fs.readFileSync(SEGUIMIENTOS_FILE, 'utf8');
        const seguimientos = seguimientosData.split('\n').filter(line => line.trim() !== '').map(line => JSON.parse(line));
        const maxNumero = seguimientos.length > 0 ? Math.max(...seguimientos.map(s => s.numero)) : 0;

        // Calcular estado basado en la fecha
        const hoy = new Date();
        const proxima = new Date(proximaFecha);
        const diasDiff = Math.ceil((proxima - hoy) / (1000 * 60 * 60 * 24));
        
        let estado = 'Vigente';
        if (diasDiff < 0) {
            estado = 'Vencido';
        } else if (diasDiff <= 7) {
            estado = 'Próximo';
        }

        const nuevoSeguimiento = {
            id: Date.now().toString(),
            numero: maxNumero + 1,
            vehiculoId,
            tipo,
            proximaFecha,
            kilometraje: kilometraje || null,
            descripcion: descripcion || '',
            estado,
            fechaCreacion: new Date().toISOString(),
            ultimaRealizacion: null
        };

        fs.appendFileSync(SEGUIMIENTOS_FILE, JSON.stringify(nuevoSeguimiento) + '\n');

        res.json({ success: true, message: 'Seguimiento creado exitosamente', seguimiento: nuevoSeguimiento });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error al crear seguimiento' });
    }
});

// Endpoint para obtener un seguimiento específico
app.get('/api/seguimientos/:id', (req, res) => {
    const { id } = req.params;

    try {
        const seguimientosData = fs.readFileSync(SEGUIMIENTOS_FILE, 'utf8');
        const seguimientos = seguimientosData.split('\n').filter(line => line.trim() !== '').map(line => JSON.parse(line));
        
        const seguimiento = seguimientos.find(s => s.id === id);

        if (seguimiento) {
            res.json({ success: true, seguimiento });
        } else {
            res.status(404).json({ success: false, message: 'Seguimiento no encontrado' });
        }
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error al buscar seguimiento' });
    }
});

// Endpoint para actualizar un seguimiento
app.put('/api/seguimientos/:id', (req, res) => {
    const { id } = req.params;
    const { proximaFecha, kilometraje, descripcion, estado } = req.body;

    try {
        const seguimientosData = fs.readFileSync(SEGUIMIENTOS_FILE, 'utf8');
        const seguimientos = seguimientosData.split('\n').filter(line => line.trim() !== '').map(line => JSON.parse(line));
        
        const index = seguimientos.findIndex(s => s.id === id);

        if (index !== -1) {
            if (proximaFecha !== undefined) seguimientos[index].proximaFecha = proximaFecha;
            if (kilometraje !== undefined) seguimientos[index].kilometraje = kilometraje;
            if (descripcion !== undefined) seguimientos[index].descripcion = descripcion;
            if (estado !== undefined) seguimientos[index].estado = estado;

            // Reescribir archivo
            fs.writeFileSync(SEGUIMIENTOS_FILE, seguimientos.map(s => JSON.stringify(s)).join('\n') + '\n');

            res.json({ success: true, message: 'Seguimiento actualizado exitosamente' });
        } else {
            res.status(404).json({ success: false, message: 'Seguimiento no encontrado' });
        }
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error al actualizar seguimiento' });
    }
});

// Endpoint para marcar seguimiento como realizado
app.put('/api/seguimientos/:id/realizado', (req, res) => {
    const { id } = req.params;
    const { nuevaFecha } = req.body;

    try {
        const seguimientosData = fs.readFileSync(SEGUIMIENTOS_FILE, 'utf8');
        const seguimientos = seguimientosData.split('\n').filter(line => line.trim() !== '').map(line => JSON.parse(line));
        
        const index = seguimientos.findIndex(s => s.id === id);

        if (index !== -1) {
            seguimientos[index].ultimaRealizacion = new Date().toISOString();
            seguimientos[index].estado = 'Realizado';
            
            if (nuevaFecha) {
                seguimientos[index].proximaFecha = nuevaFecha;
                seguimientos[index].estado = 'Vigente';
            }

            // Reescribir archivo
            fs.writeFileSync(SEGUIMIENTOS_FILE, seguimientos.map(s => JSON.stringify(s)).join('\n') + '\n');

            res.json({ success: true, message: 'Seguimiento marcado como realizado' });
        } else {
            res.status(404).json({ success: false, message: 'Seguimiento no encontrado' });
        }
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error al marcar seguimiento' });
    }
});

// Endpoint para obtener configuración
app.get('/api/configuracion', (req, res) => {
    try {
        const configuracionData = fs.readFileSync(CONFIGURACION_FILE, 'utf8');
        const configuracion = JSON.parse(configuracionData);
        res.json({ success: true, configuracion });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error al cargar configuración' });
    }
});

// Endpoint para actualizar datos del taller
app.put('/api/configuracion/datos-taller', (req, res) => {
    const { nombre, direccion, telefono, whatsapp, email, horarios, redesSociales } = req.body;

    try {
        const configuracionData = fs.readFileSync(CONFIGURACION_FILE, 'utf8');
        const configuracion = JSON.parse(configuracionData);

        configuracion.datosTaller = {
            nombre: nombre || configuracion.datosTaller.nombre,
            direccion: direccion || configuracion.datosTaller.direccion,
            telefono: telefono || configuracion.datosTaller.telefono,
            whatsapp: whatsapp || configuracion.datosTaller.whatsapp,
            email: email || configuracion.datosTaller.email,
            horarios: horarios || configuracion.datosTaller.horarios,
            redesSociales: redesSociales || configuracion.datosTaller.redesSociales
        };

        fs.writeFileSync(CONFIGURACION_FILE, JSON.stringify(configuracion));

        res.json({ success: true, message: 'Datos del taller actualizados' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error al actualizar datos del taller' });
    }
});

// Endpoint para actualizar preferencias
app.put('/api/configuracion/preferencias', (req, res) => {
    const { tema, idioma, moneda, formatoFecha, numeracionAtenciones, numeracionPresupuestos } = req.body;

    try {
        const configuracionData = fs.readFileSync(CONFIGURACION_FILE, 'utf8');
        const configuracion = JSON.parse(configuracionData);

        if (tema !== undefined) configuracion.preferencias.tema = tema;
        if (idioma !== undefined) configuracion.preferencias.idioma = idioma;
        if (moneda !== undefined) configuracion.preferencias.moneda = moneda;
        if (formatoFecha !== undefined) configuracion.preferencias.formatoFecha = formatoFecha;
        if (numeracionAtenciones !== undefined) configuracion.preferencias.numeracionAtenciones = numeracionAtenciones;
        if (numeracionPresupuestos !== undefined) configuracion.preferencias.numeracionPresupuestos = numeracionPresupuestos;

        fs.writeFileSync(CONFIGURACION_FILE, JSON.stringify(configuracion));

        res.json({ success: true, message: 'Preferencias actualizadas' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error al actualizar preferencias' });
    }
});

// Endpoint para actualizar notificaciones
app.put('/api/configuracion/notificaciones', (req, res) => {
    const { whatsapp, email, mensajesAutomaticos } = req.body;

    try {
        const configuracionData = fs.readFileSync(CONFIGURACION_FILE, 'utf8');
        const configuracion = JSON.parse(configuracionData);

        if (whatsapp !== undefined) configuracion.notificaciones.whatsapp = whatsapp;
        if (email !== undefined) configuracion.notificaciones.email = email;
        if (mensajesAutomaticos !== undefined) configuracion.notificaciones.mensajesAutomaticos = mensajesAutomaticos;

        fs.writeFileSync(CONFIGURACION_FILE, JSON.stringify(configuracion));

        res.json({ success: true, message: 'Notificaciones actualizadas' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error al actualizar notificaciones' });
    }
});

// Endpoint para obtener información del sistema
app.get('/api/configuracion/info-sistema', (req, res) => {
    try {
        const info = {
            version: '1.0.0',
            ultimaActualizacion: new Date().toISOString(),
            estadoBD: 'OK',
            espacioUtilizado: 'Calculando...',
            cantidadClientes: 0,
            cantidadVehiculos: 0,
            cantidadAtenciones: 0,
            cantidadUsuarios: 0
        };

        // Contar registros
        try {
            const clientesData = fs.readFileSync(CLIENTES_FILE, 'utf8');
            info.cantidadClientes = clientesData.split('\n').filter(line => line.trim() !== '').length;
        } catch (e) {}

        try {
            const vehiculosData = fs.readFileSync(VEHICULOS_FILE, 'utf8');
            info.cantidadVehiculos = vehiculosData.split('\n').filter(line => line.trim() !== '').length;
        } catch (e) {}

        try {
            const atencionesData = fs.readFileSync(ATENCIONES_FILE, 'utf8');
            info.cantidadAtenciones = atencionesData.split('\n').filter(line => line.trim() !== '').length;
        } catch (e) {}

        try {
            const usersData = fs.readFileSync(USERS_FILE, 'utf8');
            info.cantidadUsuarios = usersData.split('\n').filter(line => line.trim() !== '').length;
        } catch (e) {}

        res.json({ success: true, info });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error al obtener información del sistema' });
    }
});

// Endpoint para crear copia de seguridad
app.post('/api/configuracion/backup', (req, res) => {
    try {
        const backup = {
            fecha: new Date().toISOString(),
            clientes: fs.readFileSync(CLIENTES_FILE, 'utf8'),
            vehiculos: fs.readFileSync(VEHICULOS_FILE, 'utf8'),
            atenciones: fs.readFileSync(ATENCIONES_FILE, 'utf8'),
            seguimientos: fs.readFileSync(SEGUIMIENTOS_FILE, 'utf8'),
            usuarios: fs.readFileSync(USERS_FILE, 'utf8'),
            configuracion: fs.readFileSync(CONFIGURACION_FILE, 'utf8')
        };

        const backupFileName = `backup_${Date.now()}.json`;
        const backupPath = path.join(__dirname, 'backups', backupFileName);

        // Crear directorio de backups si no existe
        if (!fs.existsSync(path.join(__dirname, 'backups'))) {
            fs.mkdirSync(path.join(__dirname, 'backups'));
        }

        fs.writeFileSync(backupPath, JSON.stringify(backup));

        res.json({ success: true, message: 'Copia de seguridad creada', archivo: backupFileName });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error al crear copia de seguridad' });
    }
});

// Endpoint para eliminar cliente
app.delete('/api/clientes/:id', (req, res) => {
    const { id } = req.params;

    try {
        const clientesData = fs.readFileSync(CLIENTES_FILE, 'utf8');
        const clientes = clientesData.split('\n').filter(line => line.trim() !== '').map(line => JSON.parse(line));
        
        const index = clientes.findIndex(c => c.id === id);

        if (index !== -1) {
            clientes.splice(index, 1);
            fs.writeFileSync(CLIENTES_FILE, clientes.map(c => JSON.stringify(c)).join('\n') + '\n');
            res.json({ success: true, message: 'Cliente eliminado' });
        } else {
            res.status(404).json({ success: false, message: 'Cliente no encontrado' });
        }
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error al eliminar cliente' });
    }
});

// Endpoint para eliminar vehículo
app.delete('/api/vehiculos/:id', (req, res) => {
    const { id } = req.params;

    try {
        const vehiculosData = fs.readFileSync(VEHICULOS_FILE, 'utf8');
        const vehiculos = vehiculosData.split('\n').filter(line => line.trim() !== '').map(line => JSON.parse(line));
        
        const index = vehiculos.findIndex(v => v.id === id);

        if (index !== -1) {
            vehiculos.splice(index, 1);
            fs.writeFileSync(VEHICULOS_FILE, vehiculos.map(v => JSON.stringify(v)).join('\n') + '\n');
            res.json({ success: true, message: 'Vehículo eliminado' });
        } else {
            res.status(404).json({ success: false, message: 'Vehículo no encontrado' });
        }
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error al eliminar vehículo' });
    }
});

// Endpoint para eliminar atención
app.delete('/api/atenciones/:id', (req, res) => {
    const { id } = req.params;

    try {
        const atencionesData = fs.readFileSync(ATENCIONES_FILE, 'utf8');
        const atenciones = atencionesData.split('\n').filter(line => line.trim() !== '').map(line => JSON.parse(line));
        
        const index = atenciones.findIndex(a => a.id === id);

        if (index !== -1) {
            atenciones.splice(index, 1);
            fs.writeFileSync(ATENCIONES_FILE, atenciones.map(a => JSON.stringify(a)).join('\n') + '\n');
            res.json({ success: true, message: 'Atención eliminada' });
        } else {
            res.status(404).json({ success: false, message: 'Atención no encontrada' });
        }
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error al eliminar atención' });
    }
});

// Endpoint para eliminar seguimiento
app.delete('/api/seguimientos/:id', (req, res) => {
    const { id } = req.params;

    try {
        const seguimientosData = fs.readFileSync(SEGUIMIENTOS_FILE, 'utf8');
        const seguimientos = seguimientosData.split('\n').filter(line => line.trim() !== '').map(line => JSON.parse(line));
        
        const index = seguimientos.findIndex(s => s.id === id);

        if (index !== -1) {
            seguimientos.splice(index, 1);
            fs.writeFileSync(SEGUIMIENTOS_FILE, seguimientos.map(s => JSON.stringify(s)).join('\n') + '\n');
            res.json({ success: true, message: 'Seguimiento eliminado' });
        } else {
            res.status(404).json({ success: false, message: 'Seguimiento no encontrado' });
        }
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error al eliminar seguimiento' });
    }
});

// Servir el HTML en la ruta principal
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Servir página de consulta
app.get('/consulta.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'consulta.html'));
});

// Servir página de panel
app.get('/panel.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'panel.html'));
});

// Servir página de login admin
app.get('/admin/index.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'admin/index.html'));
});

// Servir página de panel admin
app.get('/admin/panel.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'admin/panel.html'));
});

// Servir página de clientes
app.get('/admin/clientes.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'admin/clientes.html'));
});

// Servir página de nuevo cliente
app.get('/admin/clientes-nuevo.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'admin/clientes-nuevo.html'));
});

// Servir página de ver cliente
app.get('/admin/clientes-ver.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'admin/clientes-ver.html'));
});

// Servir página de editar cliente
app.get('/admin/clientes-editar.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'admin/clientes-editar.html'));
});

// Servir página de vehículos
app.get('/admin/vehiculos.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'admin/vehiculos.html'));
});

// Servir página de nuevo vehículo
app.get('/admin/vehiculos-nuevo.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'admin/vehiculos-nuevo.html'));
});

// Servir página de ver vehículo
app.get('/admin/vehiculos-ver.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'admin/vehiculos-ver.html'));
});

// Servir página de editar vehículo
app.get('/admin/vehiculos-editar.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'admin/vehiculos-editar.html'));
});

// Servir página de atenciones
app.get('/admin/atenciones.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'admin/atenciones.html'));
});

// Servir página de nueva atención
app.get('/admin/atenciones-nuevo.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'admin/atenciones-nuevo.html'));
});

// Servir página de ver atención
app.get('/admin/atenciones-ver.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'admin/atenciones-ver.html'));
});

// Servir página de seguimientos
app.get('/admin/seguimientos.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'admin/seguimientos.html'));
});

// Servir página de nuevo seguimiento
app.get('/admin/seguimientos-nuevo.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'admin/seguimientos-nuevo.html'));
});

// Servir página de ver seguimiento
app.get('/admin/seguimientos-ver.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'admin/seguimientos-ver.html'));
});

// Servir página de configuración
app.get('/admin/configuracion.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'admin/configuracion.html'));
});

app.listen(PORT, () => {
    console.log(`Servidor corriendo en http://localhost:${PORT}`);
});
