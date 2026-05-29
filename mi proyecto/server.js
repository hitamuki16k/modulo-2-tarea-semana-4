require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const session = require('express-session');
const path = require('path');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const fs = require('fs');
const Mod = require('./models/Mod');
const User = require('./models/User');

const app = express();
const PORT = process.env.PORT || 3000;

// 🔗 Conexión a MongoDB Atlas
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://hitamuki16k_db_user:8HFUbFAZkrGWtpA2@ac-5ln6pr4-shard-00-00.pgqfcys.mongodb.net:27017,ac-5ln6pr4-shard-00-01.pgqfcys.mongodb.net:27017,ac-5ln6pr4-shard-00-02.pgqfcys.mongodb.net:27017/?ssl=true&replicaSet=atlas-11dnl8-shard-0&authSource=admin&appName=Cluster0";

// Middleware
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Configuración de Multer para imágenes
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const dir = path.join(__dirname, 'public', 'uploads', 'mods');
    if (!fs.existsSync(dir)){
      fs.mkdirSync(dir, { recursive: true });
    }
    cb(null, dir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    // Limpiar nombre original para evitar problemas con espacios
    const cleanName = file.originalname.replace(/[^a-zA-Z0-9.]/g, '_');
    cb(null, uniqueSuffix + '-' + cleanName);
  }
});
const upload = multer({ 
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB por imagen
});

// Sesión para autenticación de admin
app.use(session({
  secret: process.env.SESSION_SECRET || 'clave-secreta-segura-2024',
  resave: false,
  saveUninitialized: false,
  cookie: { 
    maxAge: 24 * 60 * 60 * 1000, // 24 horas
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production'
  }
}));

// Middleware para verificar si está autenticado
const requireAuth = (req, res, next) => {
  if (req.session.userId) {
    return next();
  }
  res.redirect('/');
};

// 🔗 Conectar a MongoDB
async function connectDB() {
  try {
    await mongoose.connect(MONGODB_URI, {
      serverSelectionTimeoutMS: 30000,
      socketTimeoutMS: 45000,
    });
    console.log('✅ Conectado exitosamente a MongoDB Atlas');
    
    // Test de lectura/escritura
    await Mod.findOne().limit(1);
    console.log('✅ Prueba de lectura exitosa');
    
  } catch (error) {
    console.error('❌ Error de conexión a MongoDB:', error.message);
    console.log('💡 Verifica tu conexión a internet y las credenciales de MongoDB Atlas');
  }
}

// 🌐 RUTAS

// Ruta principal - Mostrar todos los mods
app.get('/', async (req, res) => {
  try {
    const mods = await Mod.find().sort({ fechaRegistro: -1 }).populate('creador', 'usuario');
    res.render('index', { 
      mods,
      mensaje: null, 
      tipoMensaje: null,
      isAuth: !!req.session.userId 
    });
  } catch (error) {
    console.error('Error al cargar inicio:', error);
    res.status(500).render('index', { 
      mods: [],
      mensaje: 'Error al cargar los mods', 
      tipoMensaje: 'danger',
      isAuth: !!req.session.userId 
    });
  }
});

// Ruta detalle de mod público
app.get('/mod/:id', async (req, res) => {
  try {
    const mod = await Mod.findById(req.params.id).populate('creador', 'usuario');
    if (!mod) {
      return res.redirect('/');
    }
    res.render('mod_detail', {
      mod,
      isAuth: !!req.session.userId
    });
  } catch (error) {
    console.error('Error al cargar detalle del mod:', error);
    res.redirect('/');
  }
});

// POST - Registrar nuevo mod
app.post('/registro', requireAuth, upload.fields([{ name: 'imagen1', maxCount: 1 }, { name: 'imagen2', maxCount: 1 }, { name: 'imagen3', maxCount: 1 }]), async (req, res) => {
  try {
    const { nombre, autor, categoria, url, descripcion } = req.body;
    
    let imagenesPaths = [];
    if (req.files) {
      imagenesPaths[0] = req.files['imagen1'] ? '/uploads/mods/' + req.files['imagen1'][0].filename : '';
      imagenesPaths[1] = req.files['imagen2'] ? '/uploads/mods/' + req.files['imagen2'][0].filename : '';
      imagenesPaths[2] = req.files['imagen3'] ? '/uploads/mods/' + req.files['imagen3'][0].filename : '';
    }
    
    // Validaciones básicas
    if (!nombre || !autor || !categoria) {
      const mods = await Mod.find({ creador: req.session.userId }).sort({ fechaRegistro: -1 });
      return res.render('admin', {
        mods,
        userName: req.session.userName,
        mensaje: 'Faltan campos obligatorios',
        tipoMensaje: 'warning'
      });
    }
    
    const nuevoMod = new Mod({
      nombre: nombre.trim(),
      autor: autor.trim(),
      categoria,
      url: url ? url.trim() : '',
      descripcion: descripcion ? descripcion.trim() : '',
      imagenes: imagenesPaths,
      creador: req.session.userId
    });
    
    await nuevoMod.save();
    
    const mods = await Mod.find({ creador: req.session.userId }).sort({ fechaRegistro: -1 });
    res.render('admin', {
      mods,
      userName: req.session.userName,
      mensaje: 'Felicidades, has registrado tu mod',
      tipoMensaje: 'success'
    });
    
  } catch (error) {
    console.error('Error al registrar mod:', error);
    
    let mensajeError = 'Error al registrar el mod';
    if (error.name === 'ValidationError') {
      mensajeError = Object.values(error.errors).map(err => err.message).join(', ');
    }
    
    const mods = await Mod.find({ creador: req.session.userId }).sort({ fechaRegistro: -1 });
    res.render('admin', {
      mods,
      userName: req.session.userName,
      mensaje: `❌ ${mensajeError}`,
      tipoMensaje: 'danger'
    });
  }
});

// Ruta de registro de usuario
app.post('/auth/registro', async (req, res) => {
  const { usuario, correo, password } = req.body;
  try {
    // Verificar si existe el usuario o correo
    const existeUser = await User.findOne({ $or: [{ usuario }, { correo }] });
    if (existeUser) {
      return res.json({ success: false, message: 'El usuario o correo ya está registrado.' });
    }

    // Hashear contraseña
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Crear nuevo usuario
    const nuevoUsuario = new User({
      usuario,
      correo,
      password: hashedPassword
    });

    await nuevoUsuario.save();
    res.json({ success: true, message: 'Usuario registrado exitosamente. Ahora puedes iniciar sesión.' });
  } catch (error) {
    console.error('Error en registro:', error);
    let mensaje = 'Error al registrar el usuario';
    if (error.name === 'ValidationError') {
      mensaje = Object.values(error.errors).map(err => err.message).join(', ');
    }
    res.json({ success: false, message: mensaje });
  }
});

// Ruta de login
app.post('/admin/login', async (req, res) => {
  const { usuario, password } = req.body;
  
  try {
    const user = await User.findOne({ usuario });
    if (!user) {
      return res.json({ success: false, message: 'Usuario o contraseña incorrectos' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.json({ success: false, message: 'Usuario o contraseña incorrectos' });
    }

    req.session.userId = user._id;
    req.session.userName = user.usuario;
    res.json({ success: true, redirect: '/admin' });
  } catch (error) {
    console.error('Error en login:', error);
    res.json({ success: false, message: 'Error en el servidor al intentar iniciar sesión' });
  }
});

// Panel de administrador
app.get('/admin', requireAuth, async (req, res) => {
  try {
    const mods = await Mod.find({ creador: req.session.userId }).sort({ fechaRegistro: -1 });
    const user = await User.findById(req.session.userId);
    res.render('admin', { 
      mods, 
      userName: req.session.userName, 
      userCorreo: user ? user.correo : '',
      mensaje: null 
    });
  } catch (error) {
    console.error('Error al cargar mods:', error);
    res.render('admin', { mods: [], userName: req.session.userName, userCorreo: '', mensaje: 'Error al cargar los datos' });
  }
});

// POST - Actualizar Perfil de Usuario
app.post('/admin/perfil', requireAuth, async (req, res) => {
  try {
    const { usuario, correo, password } = req.body;
    
    // Validación de usuario: máximo 12 caracteres, solo letras y números
    const userRegex = /^[a-zA-Z0-9]{1,12}$/;
    if (!userRegex.test(usuario)) {
      return res.status(400).json({ success: false, message: 'El usuario debe tener máximo 12 caracteres y solo letras/números.' });
    }

    // Verificar si el nuevo usuario o correo ya existen en OTRO usuario
    const existingUser = await User.findOne({
      $or: [{ usuario }, { correo }],
      _id: { $ne: req.session.userId } // Excluir al usuario actual
    });

    if (existingUser) {
      if (existingUser.usuario === usuario) return res.status(400).json({ success: false, message: 'Este nombre de usuario ya está en uso.' });
      if (existingUser.correo === correo) return res.status(400).json({ success: false, message: 'Este correo ya está en uso.' });
    }

    const user = await User.findById(req.session.userId);
    user.usuario = usuario;
    user.correo = correo;

    // Si se proporciona una contraseña, encriptarla y actualizar
    if (password && password.trim() !== '') {
      const salt = await bcrypt.genSalt(10);
      user.password = await bcrypt.hash(password, salt);
    }

    await user.save();

    // Actualizar sesión si el usuario cambió su nombre
    req.session.userName = user.usuario;

    res.json({ success: true, message: 'Perfil actualizado exitosamente.', newUserName: user.usuario });
  } catch (error) {
    console.error('Error al actualizar perfil:', error);
    res.status(500).json({ success: false, message: 'Error en el servidor al actualizar el perfil.' });
  }
});

// Página de edición de mod
app.get('/admin/edit/:id', requireAuth, async (req, res) => {
  try {
    const mod = await Mod.findOne({ _id: req.params.id, creador: req.session.userId });
    if (!mod) {
      return res.redirect('/admin');
    }
    res.render('edit', { mod, userName: req.session.userName, mensaje: null, tipoMensaje: null });
  } catch (error) {
    console.error('Error al cargar mod para edición:', error);
    res.redirect('/admin');
  }
});

// POST - Actualizar mod desde página de edición
app.post('/admin/edit/:id', requireAuth, upload.fields([{ name: 'imagen1', maxCount: 1 }, { name: 'imagen2', maxCount: 1 }, { name: 'imagen3', maxCount: 1 }]), async (req, res) => {
  try {
    const { nombre, autor, categoria, url, descripcion } = req.body;
    const mod = await Mod.findOne({ _id: req.params.id, creador: req.session.userId });
    
    if (!mod) {
      return res.redirect('/admin');
    }

    mod.nombre = nombre ? nombre.trim() : mod.nombre;
    mod.autor = autor ? autor.trim() : mod.autor;
    mod.categoria = categoria || mod.categoria;
    mod.url = url ? url.trim() : '';
    mod.descripcion = descripcion ? descripcion.trim() : '';

    // Si se subieron nuevas imágenes, actualizar individualmente
    if (req.files && Object.keys(req.files).length > 0) {
      const fs = require('fs');
      const path = require('path');
      
      // Asegurar que el array tenga siempre 3 posiciones para mantener el orden
      let currentImagenes = mod.imagenes || [];
      while (currentImagenes.length < 3) currentImagenes.push('');
      
      const updateImage = (fileArray, index) => {
        if (fileArray && fileArray.length > 0) {
          // Si había una imagen anterior en esa posición, la borramos del disco
          if (currentImagenes[index] && currentImagenes[index] !== '') {
            const fullPath = path.join(__dirname, 'public', currentImagenes[index]);
            if (fs.existsSync(fullPath)) {
              fs.unlinkSync(fullPath);
            }
          }
          // Asignar la nueva imagen a su posición específica
          currentImagenes[index] = '/uploads/mods/' + fileArray[0].filename;
        }
      };

      updateImage(req.files['imagen1'], 0); // Portada
      updateImage(req.files['imagen2'], 1); // Secundaria 1
      updateImage(req.files['imagen3'], 2); // Secundaria 2
      
      mod.imagenes = currentImagenes;
      mod.markModified('imagenes');
    }

    await mod.save();
    res.render('edit', { mod, userName: req.session.userName, mensaje: 'Mod actualizado correctamente', tipoMensaje: 'success' });
  } catch (error) {
    console.error('Error al actualizar mod:', error);
    const mod = await Mod.findOne({ _id: req.params.id, creador: req.session.userId });
    let mensajeError = 'Error al actualizar el mod';
    if (error.name === 'ValidationError') {
      mensajeError = Object.values(error.errors).map(err => err.message).join(', ');
    }
    res.render('edit', { mod, userName: req.session.userName, mensaje: `❌ ${mensajeError}`, tipoMensaje: 'danger' });
  }
});


app.get('/api/mods', requireAuth, async (req, res) => {
  try {
    const mods = await Mod.find({ creador: req.session.userId }).sort({ fechaRegistro: -1 });
    res.json({ success: true, data: mods });
  } catch (error) {
    console.error('Error API:', error);
    res.status(500).json({ success: false, message: 'Error al obtener mods' });
  }
});

// API: Actualizar mod
app.put('/api/mods/:id', requireAuth, async (req, res) => {
  try {
    const { nombre, autor, categoria, url } = req.body;
    
    if (!nombre || !autor || !categoria) {
      return res.status(400).json({ success: false, message: 'Faltan campos obligatorios' });
    }
    
    const modActualizado = await Mod.findOneAndUpdate(
      { _id: req.params.id, creador: req.session.userId },
      {
        nombre: nombre.trim(),
        autor: autor.trim(),
        categoria,
        url: url ? url.trim() : ''
      },
      { new: true, runValidators: true }
    );
    
    if (!modActualizado) {
      return res.status(404).json({ success: false, message: 'Mod no encontrado o no tienes permisos' });
    }
    
    res.json({ success: true, data: modActualizado, message: 'Mod actualizado' });
    
  } catch (error) {
    console.error('Error al actualizar:', error);
    
    let mensajeError = 'Error al actualizar el mod';
    if (error.name === 'ValidationError') {
      mensajeError = Object.values(error.errors).map(err => err.message).join(', ');
    }
    
    res.status(400).json({ success: false, message: mensajeError });
  }
});

// API: Eliminar mod
app.delete('/api/mods/:id', requireAuth, async (req, res) => {
  try {
    const modEliminado = await Mod.findOneAndDelete({ _id: req.params.id, creador: req.session.userId });
    
    if (!modEliminado) {
      return res.status(404).json({ success: false, message: 'Mod no encontrado o no tienes permisos' });
    }
    
    res.json({ success: true, message: 'Mod eliminado correctamente' });
    
  } catch (error) {
    console.error('Error al eliminar:', error);
    res.status(500).json({ success: false, message: 'Error al eliminar el mod' });
  }
});

// Logout
app.post('/admin/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) console.error('Error al cerrar sesión:', err);
    res.redirect('/');
  });
});

// 🚀 Iniciar servidor
async function startServer() {
  await connectDB();
  
  app.listen(PORT, () => {
    console.log(`🌐 Servidor corriendo en http://localhost:${PORT}`);
    console.log(`🔧 Modo: ${process.env.NODE_ENV || 'development'}`);
  });
}

startServer();

// Manejo de cierre graceful
process.on('SIGINT', async () => {
  console.log('\n🔄 Cerrando conexión a MongoDB...');
  await mongoose.connection.close();
  console.log('✅ Conexión cerrada. Servidor detenido.');
  process.exit(0);
});