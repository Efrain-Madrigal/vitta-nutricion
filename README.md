# Vitta

Aplicación web para gestionar la atención nutricional entre nutriólogos y pacientes. El sistema reúne agenda, seguimiento clínico, planes alimenticios y reportes.

> **Estado:** el código fuente está disponible en este repositorio. Para que otras personas usen la aplicación por Internet, también es necesario desplegar el frontend y la API, y configurar una base de datos MongoDB. Clonar el repositorio por sí solo no publica una instancia activa.

## Funcionalidades

- **Nutriólogos:** gestión de pacientes, calendario de citas, valoraciones, Historial Clínico, planes alimenticios, panel y reportes.
- **Pacientes:** consulta de citas, seguimiento e historial, consulta de su plan y registro diario de apego.
- **Superusuario:** administración y configuración disponibles según los permisos del sistema.
- Interfaz adaptable con opciones de tema claro y oscuro.

### Qué incluye cada módulo

- **Dashboard:** resumen de actividad y análisis de indicadores nutricionales. Los datos visibles dependen del perfil y de los registros disponibles.
- **Pacientes y usuarios:** alta y administración de cuentas. El nutriólogo consulta y administra a sus pacientes asignados; el superusuario puede gestionar las cuentas de la aplicación.
- **Citas:** agenda, calendario y seguimiento de solicitudes. Los pacientes consultan sus citas y pueden responder a las que requieren confirmación.
- **Seguimiento:** valoraciones con medidas y observaciones, objetivos y datos de historial clínico. Cada registro se asocia a un paciente.
- **Planes alimenticios:** creación y actualización del plan por paciente. El paciente consulta su plan y registra el apego diario.
- **Reportes:** resumen de citas y seguimientos, descarga en CSV e impresión o guardado como PDF. El superusuario también puede descargar y recuperar respaldos de datos.
- **Configuración:** consulta de los datos del negocio; los cambios están reservados al superusuario.

### Perfiles y acceso

| Perfil | Acceso principal |
| --- | --- |
| Paciente (`usuario`) | Sus citas, valoraciones, historial clínico permitido, plan alimenticio y registros de apego. |
| Nutriólogo (`administrador`) | Sus pacientes asignados, agenda, seguimiento, planes, reportes y datos operativos de su consulta. |
| Superusuario (`superusuario`) | Administración global de usuarios, configuración, respaldos y funciones de supervisión. |

La API valida los permisos en el servidor. Ocultar una opción en la interfaz no es el único control de acceso.

## Estructura del repositorio

```text
Vitta/
├── Backend/
│   ├── server.js       # API HTTP, autenticación, permisos y respaldos
│   ├── mongo.js        # Conexión con MongoDB
│   ├── statistics.js   # Cálculos estadísticos
│   ├── demoData.js     # Datos auxiliares de demostración
│   └── .env.example    # Variables de entorno de referencia
├── Frontend/
│   ├── public/         # HTML base, iconos y manifiesto
│   ├── src/
│   │   ├── components/ # Páginas, navegación y componentes de interfaz
│   │   ├── authApi.js  # Comunicación del frontend con la API
│   │   └── App.js      # Enrutamiento y composición de la aplicación
│   └── package.json
└── docs/manuales/      # Manuales para nutriólogo y paciente
```

El frontend y el backend tienen dependencias y comandos independientes. MongoDB es el almacenamiento persistente de usuarios, citas, valoraciones, planes y configuraciones.

## Tecnologías

- Frontend: React y Create React App.
- Backend: Node.js y Express.
- Base de datos: MongoDB (compatible con MongoDB Atlas).

## Requisitos para desarrollo

- Node.js y npm instalados.
- Una instancia de MongoDB accesible desde el backend.
- Git para clonar este repositorio.

## Configuración local

### 1. Clonar el proyecto

```bash
git clone <URL_DEL_REPOSITORIO>
cd Vitta
```

### 2. Configurar el backend

Crea `Backend/.env` a partir de `Backend/.env.example` y reemplaza los valores de ejemplo:

```env
PORT=4000
MONGODB_URI=mongodb+srv://<USUARIO>:<CONTRASENA_ENCODED>@<CLUSTER>.mongodb.net/?retryWrites=true&w=majority&appName=vitta
MONGODB_DB=la_nutria
AUTH_SECRET=<SECRETO_ALEATORIO_LARGO_Y_UNICO>
FRONTEND_ORIGIN=http://localhost:3000
SUPERUSER_EMAIL=<CORREO_DEL_SUPERUSUARIO>
SUPERUSER_PASSWORD=<CONTRASENA_SEGURA>
ADMIN_EMAIL=<CORREO_DEL_NUTRIOLOGO>
ADMIN_PASSWORD=<CONTRASENA_SEGURA>
USER_EMAIL=<CORREO_DEL_PACIENTE>
USER_PASSWORD=<CONTRASENA_SEGURA>
```

Conserva también los demás valores opcionales que aparecen en `Backend/.env.example`, como los nombres de las cuentas y la configuración de respaldos. Usa contraseñas únicas de al menos 10 caracteres y un `AUTH_SECRET` aleatorio de al menos 32 caracteres. Si la contraseña de MongoDB contiene caracteres especiales, codifícala para incluirla en la URI.

En MongoDB Atlas, permite el acceso de red desde el servidor donde ejecutarás la API y crea un usuario de base de datos con permisos adecuados. El backend inicializa las cuentas indicadas en las variables de entorno cuando arranca; usa credenciales propias y cambia las contraseñas de ejemplo antes de utilizar la aplicación.

Instala dependencias e inicia la API en una terminal:

```bash
cd Backend
npm install
npm run dev
```

La API local queda disponible en `http://localhost:4000`.

### 3. Configurar e iniciar el frontend

Abre otra terminal desde la carpeta raíz del proyecto. En desarrollo local, no es necesario definir `REACT_APP_API_URL`: Create React App usa el proxy de `Frontend/package.json` para comunicarse con la API local.

```bash
cd Frontend
npm install
npm start
```

La interfaz se abrirá en `http://localhost:3000`.

### Cuentas iniciales

Al iniciar, el backend crea las cuentas definidas por `SUPERUSER_*`, `ADMIN_*` y `USER_*` si todavía no existen. Estas variables permiten preparar accesos iniciales; después puedes administrar usuarios desde la aplicación. Define correos y contraseñas propios antes de arrancar el servidor y no reutilices credenciales de ejemplo.

### Comprobar que la API responde

Con el backend activo, abre `http://localhost:4000/api/health`. Una respuesta `{"status":"ok"}` confirma que el proceso HTTP está levantado. Las rutas que consultan o modifican datos también necesitan una conexión válida con MongoDB.

## API y persistencia

La API usa el prefijo `/api`. Entre los grupos principales se encuentran:

| Grupo | Rutas de referencia | Uso |
| --- | --- | --- |
| Autenticación | `/api/auth/login`, `/api/auth/me` | Inicio de sesión y consulta de la sesión. |
| Pacientes y usuarios | `/api/patients`, `/api/users` | Cuentas y asignaciones según el rol. |
| Agenda | `/api/appointments` | Consulta y administración de citas. |
| Seguimiento | `/api/followups`, `/api/clinical-history/:patientId` | Valoraciones e historial clínico. |
| Plan alimenticio | `/api/meal-plans/:patientId` | Plan y registro de apego. |
| Administración | `/api/admin/backups`, `/api/admin/activity` | Respaldos y bitácora para el superusuario. |

Las rutas requieren sesión salvo la comprobación de salud y el inicio de sesión. Las operaciones de escritura aplican validaciones de rol y asociación del paciente en el servidor.

### Respaldos

El backend intenta generar un respaldo al iniciar y después con el intervalo de `VITTA_BACKUP_INTERVAL_HOURS` (24 horas por defecto); conserva hasta siete archivos. Los archivos se comprimen y cifran con una clave derivada de `AUTH_SECRET`. Por defecto se guardan en `Backend/backups`; puedes indicar otro directorio con `VITTA_BACKUP_DIR`, idealmente fuera del repositorio y con acceso restringido.

Los respaldos programados cifrados necesitan el mismo `AUTH_SECRET` para poder restaurarse. Protege esa clave y guarda copias independientes de los respaldos: perder ambas impediría descifrar esos archivos. La restauración disponible por API combina registros que aún no existen y no sobrescribe los existentes.

## Compilar para producción

Define `REACT_APP_API_URL` en `Frontend/.env` con la URL pública de la API y el prefijo `/api`. Por ejemplo:

```env
REACT_APP_API_URL=https://api.ejemplo.com/api
```

En el entorno del backend, configura al menos `MONGODB_URI`, `MONGODB_DB`, `AUTH_SECRET`, `FRONTEND_ORIGIN` y las credenciales de las cuentas iniciales. `FRONTEND_ORIGIN` debe coincidir con el origen del frontend publicado. Si hay más de un origen permitido, el backend acepta una lista separada por comas mediante `FRONTEND_ORIGINS`.

Después compila la interfaz:

```bash
cd Frontend
npm install
npm run build
```

Publica el contenido generado en `Frontend/build` en un servicio de hosting estático y ejecuta `Backend` en un servicio que admita Node.js. Configura ambos servicios para que puedan comunicarse y verifica que el proveedor de base de datos acepte conexiones desde el backend. Este repositorio no incluye una URL de producción ni configura automáticamente el despliegue.

## Seguridad y datos

- No subas archivos `.env`, contraseñas, secretos, respaldos ni datos personales o clínicos al repositorio.
- Los archivos `.env.example` contienen únicamente marcadores de posición; no son credenciales válidas.
- Limita el acceso a MongoDB al servidor de la API y usa credenciales distintas para desarrollo y producción.
- Antes de usar información real de pacientes, configura el alojamiento, los accesos y los respaldos de acuerdo con los requisitos de privacidad de tu organización.

## Manuales de usuario

Los manuales para cada perfil están en [`docs/manuales`](docs/manuales):

- `Manual_de_usuario_Nutriologo.docx`
- `Manual_de_usuario_Paciente.docx`

## Licencia

No se ha especificado una licencia en este repositorio. Consulta con el propietario antes de reutilizar o redistribuir el código.
