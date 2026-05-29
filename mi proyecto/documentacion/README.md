# Documentación del Servidor

## 📋 Índice
1. [Visión General](#visión-general)
2. [Tecnologías Utilizadas](#tecnologías-utilizadas)
3. [Requisitos Previos](#requisitos-previos)
4. [Configuración del Entorno](#configuración-del-entorno)
5. [Estructura del Proyecto](#estructura-del-proyecto)
6. [Modelos de Base de Datos](#modelos-de-base-de-datos)
7. [Rutas y API](#rutas-y-api)
8. [Autenticación y Sesiones](#autenticación-y-sesiones)
9. [Subida y Gestión de Imágenes](#subida-y-gestión-de-imágenes)
10. [Seguridad](#seguridad)
11. [Ejecutar el Servidor en Desarrollo](#ejecutar-el-servidor-en-desarrollo)
12. [Pruebas y Depuración](#pruebas-y-depuración)
13. [Contribuir al Proyecto](#contribuir-al-proyecto)
14. [Despliegue](#despliegue)
15. [FAQ y Solución de Problemas](#faq-y-solución-de-problemas)

---

### Visión General
Este proyecto es una aplicación **Node.js + Express** que permite a los usuarios registrarse, iniciar sesión y gestionar "mods" (modificaciones) para videojuegos. Cada mod incluye datos como nombre, autor, categoría, URL, descripción y hasta tres imágenes. La aplicación usa **MongoDB Atlas** como base de datos y **Mongoose** para el modelo de datos.

---

### Tecnologías Utilizadas
- **Node.js** (v20+ recomendado)
- **Express** – servidor HTTP.
- **EJS** – motor de plantillas para vistas.
- **MongoDB Atlas** – base de datos NoSQL en la nube.
- **Mongoose** – ODM (Object‑Document Mapper).
- **bcryptjs** – hashing de contraseñas.
- **express‑session** – gestión de sesiones.
- **dotenv** – carga de variables de entorno.
- **multer** – manejo de subida de archivos.
- **Bootstrap 5** – estilos UI (en `public` y vistas).

---

### Requisitos Previos
- Tener **Node.js** y **npm** instalados.
- Tener una cuenta de **MongoDB Atlas** y una base de datos accesible.
- Crear un archivo `.env` en la raíz del proyecto (ver sección Configuración).

---

### Configuración del Entorno
1. Copia el ejemplo a `.env`:
```
# Puerto donde escuchará la aplicación (por defecto 3000)
PORT=3000

# Cadena de conexión a MongoDB Atlas. Cambia los valores según tu clúster.
MONGODB_URI=mongodb+srv://<usuario>:<contraseña>@<cluster>.mongodb.net/<dbname>?retryWrites=true&w=majority

# Clave secreta para firmar la cookie de sesión.
SESSION_SECRET=una_clave_secreta_larga_y_segura

# Entorno (development | production)
NODE_ENV=development
```
2. Instala dependencias:
```bash
npm install
```
3. Ejecuta el proyecto:
```bash
npm start
```
Visita `http://localhost:3000`.

---

### Estructura del Proyecto
```
mi proyecto/
│
├─ public/               # Archivos estáticos (CSS, JS, imágenes)
│   └─ uploads/mods/      # Imágenes subidas de los mods
├─ views/                # Plantillas EJS
│   ├─ admin.ejs
│   ├─ edit.ejs
│   ├─ index.ejs
│   ├─ mod_detail.ejs
│   └─ partials/header.ejs
├─ models/               # Schemas de Mongoose
│   ├─ Mod.js
│   └─ User.js
├─ documentacion/        # <-- Esta carpeta contiene la documentación del servidor
│   └─ README.md
├─ .env.example          # Ejemplo de archivo de variables de entorno
├─ package.json
├─ server.js              # Punto de entrada de la aplicación
└─ ...
```
---

### Modelos de Base de Datos
#### Mod (`models/Mod.js`)
```js
const modSchema = new mongoose.Schema({
  nombre:      { type: String, required: true, trim: true, maxlength: 100 },
  autor:       { type: String, required: true, trim: true, maxlength: 100 },
  categoria:   { type: String, required: true, enum: ['Skin','Vehículos','Armas','Mapas'] },
  url:         { type: String, trim: true, default: '' },
  descripcion: { type: String, trim: true, maxlength: 500, default: '' },
  imagenes:    { type: [String], default: [] },
  creador:     { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  fechaRegistro:{ type: Date, default: Date.now }
});
modSchema.index({ nombre: 'text', autor: 'text' });
module.exports = mongoose.model('Mod', modSchema);
```
- **Relación**: `creador` referencia a `User._id`.
- **Índice de texto** para búsquedas rápidas por nombre/autor.

#### User (`models/User.js`)
```js
const userSchema = new mongoose.Schema({
  usuario: { type: String, required: true, unique: true, trim: true,
            maxlength: 12, match: /^[a-zA-Z0-9]+$/ },
  correo:  { type: String, required: true, unique: true, trim: true,
            match: /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/ },
  password:{ type: String, required: true },
  fechaRegistro:{ type: Date, default: Date.now }
});
module.exports = mongoose.model('User', userSchema);
```
- La contraseña se guarda **hasheada** con `bcryptjs`.

---

### Rutas y API
| Método | Ruta | Descripción | Protección |
|--------|------|-------------|------------|
| `GET /` | Lista pública de mods | Público |
| `GET /mod/:id` | Detalle público de un mod | Público |
| `POST /registro` | Crea nuevo mod (requiere sesión) | Auth |
| `GET /admin` | Panel de administración del creador | Auth |
| `POST /admin/perfil` | Actualiza nombre, correo y/o password | Auth |
| `GET /admin/edit/:id` | Formulario de edición de mod | Auth |
| `POST /admin/edit/:id` | Actualiza mod (incluye imágenes) | Auth |
| `GET /api/mods` | API JSON de mods del usuario | Auth |
| `PUT /api/mods/:id` | Actualiza mod vía API | Auth |
| `DELETE /api/mods/:id` | Elimina mod vía API | Auth |
| `POST /admin/logout` | Cierra sesión | Auth |
| `POST /auth/registro` | Registro de nuevo usuario | Público |
| `POST /admin/login` | Login de administrador | Público |

---

### Autenticación y Sesiones
1. **Registro** (`/auth/registro`):
   - Valida que `usuario` y `correo` sean únicos.
   - La contraseña se genera con `bcrypt.genSalt(10)` y `bcrypt.hash`.
2. **Login** (`/admin/login`):
   - Busca el usuario por `usuario`.
   - Compara la contraseña usando `bcrypt.compare`.
   - En caso de éxito, se almacena `req.session.userId` y `req.session.userName`.
3. **Middleware `requireAuth`** protege rutas que requieren sesión.
4. **express‑session** usa cookies `httpOnly` y, en producción, `secure: true`.
5. **Logout** destruye la sesión y redirige al home.

---

### Subida y Gestión de Imágenes
- **Multer** está configurado con `diskStorage` que guarda archivos en `public/uploads/mods`.
- El nombre del archivo incluye un timestamp + un número aleatorio para evitar colisiones.
- Límite de tamaño: **5 MB** por imagen.
- En la edición (`POST /admin/edit/:id`) se borran imágenes antiguas del disco antes de reemplazarlas.
- El campo `imagenes` del modelo `Mod` almacena rutas relativas (`/uploads/mods/<filename>`).

---

### Seguridad
- **Contraseñas** nunca se almacenan en texto plano; se usan hashes con `bcryptjs`.
- **Sesiones**:
  - `cookie.maxAge` = 24 h.
  - `httpOnly` evita acceso JS.
  - En producción, `secure` garantiza transmisión solo por HTTPS.
- **Validaciones** de entrada en los modelos y en los controladores (ej. regex de usuario, longitud de campos).
- **Manejo de errores**: Cada bloque `try/catch` captura errores y devuelve mensajes claros al cliente.
- **Cierre graceful**: Captura `SIGINT` para cerrar la conexión a MongoDB antes de salir.

---

### Ejecutar el Servidor en Desarrollo
```bash
# 1. Instalar dependencias
npm install

# 2. Copiar .env.example a .env y rellenar valores
cp .env.example .env
# editar .env con tu editor favorito

# 3. Iniciar servidor
npm start
```
El servidor imprimirá en la consola:
```
✅ Conectado exitosamente a MongoDB Atlas
✅ Prueba de lectura exitosa
🌐 Servidor corriendo en http://localhost:3000
🔧 Modo: development
```
---

### Pruebas y Depuración
- **Logs**: `console.log` en `server.js` muestra estado de la conexión y errores.
- **Postman / Insomnia**: probar endpoints de la API (`/api/mods`, `/api/mods/:id`).
- **Herramientas del navegador**: revisar respuestas JSON y errores de CORS (no aplican porque todo está bajo mismo host).
- **MongoDB Atlas**: usar el panel de Atlas para inspeccionar colecciones `mods` y `users`.

---

### Contribuir al Proyecto
1. **Fork** y clona el repositorio.
2. Crea una rama descriptiva: `git checkout -b feature/nombre`.
3. Sigue el **estilo de código** existente (ESLint no configurado, pero mantén indentación de 2 espacios).
4. Añade pruebas unitarias si implementas lógica nueva (puedes usar Jest).
5. Realiza **pull request** describiendo cambios.
6. Asegúrate de que `npm start` sigue funcionando antes de subir.

---

### Despliegue
- Puedes desplegar en **Heroku**, **Render**, **Vercel (Node)** o cualquier host que soporte Node.js.
- Variables de entorno deben estar definidas en el servicio de hosting.
- En producción, asegúrate de que `NODE_ENV=production` y `SESSION_SECRET` sea una cadena aleatoria larga.
- Configura un **proxy inverso** (NGINX) para servir los archivos estáticos y redirigir al puerto interno.

---

### FAQ y Solución de Problemas
| Pregunta | Respuesta |
|----------|----------|
| "¿El servidor no se conecta a MongoDB?" | Verifica que `MONGODB_URI` esté bien escrita, que tu IP esté en la whitelist de Atlas y que la red no bloquee el puerto 27017.
| "¿Las imágenes no se guardan?" | Asegúrate que `public/uploads/mods` exista y tenga permisos de escritura. Multer crea la carpeta automáticamente, pero en Windows puede requerir ejecutar la terminal como Administrador.
| "¿Obtener `ERR_CONNECTION_REFUSED` al iniciar?" | Revisa que no haya otro proceso usando el mismo `PORT`. Cambia `PORT` en `.env`.
| "¿Las contraseñas nunca coinciden al login?" | Comprueba que la versión de `bcryptjs` sea la misma que se usó para crear el hash y que el campo `password` del modelo no tenga filtros adicionales.

---

**¡Listo!** Con esta documentación cualquier desarrollador puede clonar el proyecto, entender su arquitectura y comenzar a contribuir sin dificultades. Si necesitas más detalle en alguna sección, solo avísame.
