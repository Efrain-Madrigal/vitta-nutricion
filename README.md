# Vitta

Aplicación web para la gestión de atención nutricional. Incluye una interfaz React y una API Node.js con MongoDB.

## Requisitos

- Node.js 18 o posterior
- Una base de datos MongoDB

## Configuración

1. Copia `Backend/.env.example` como `Backend/.env` y completa la conexión de MongoDB, `AUTH_SECRET` y las credenciales iniciales. Usa contraseñas únicas de al menos 10 caracteres y un secreto aleatorio de al menos 32 caracteres.
2. Instala y ejecuta la API:

   ```sh
   cd Backend
   npm install
   npm run dev
   ```

3. En otra terminal instala y ejecuta la interfaz:

   ```sh
   cd Frontend
   npm install
   npm start
   ```

La interfaz de desarrollo usa el proxy configurado para comunicarse con la API local en el puerto 4000. En producción, configura `REACT_APP_API_URL` en `Frontend/.env` con la URL pública de la API.

## Producción

Configura las variables de entorno del backend en el proveedor de alojamiento. Configura `FRONTEND_ORIGIN` con el origen de la interfaz publicada y `REACT_APP_API_URL` con la URL pública de la API antes de compilar el frontend:

```sh
cd Frontend
npm run build
```

No publiques archivos `.env`, credenciales, respaldos de base de datos ni datos de pacientes. Las plantillas `.env.example` solo contienen valores de ejemplo.
