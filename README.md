# Wallpaper Animated

Aplicación web que reproduce **videos animados como fondo de pantalla** en bucle, con un panel de administración para subir y gestionar contenido. Incluye un reloj de cristal (GlassClock) superpuesto y soporte para categorías y posiciones personalizadas.

## Estado

[![React](https://img.shields.io/badge/React-19-61dafa)]()
[![Vite](https://img.shields.io/badge/Vite-6-646cff)]()
[![Firebase](https://img.shields.io/badge/Firebase-11-ffca28)]()
[![TailwindCSS](https://img.shields.io/badge/Tailwind-3-06b6d4)]()

---

## Stack Tecnológico

| Capa              | Tecnología                                              |
| ----------------- | ------------------------------------------------------- |
| **Framework**     | React 19 + Vite                                         |
| **Estilos**       | Tailwind CSS + Bootstrap 5                              |
| **Auth / DB**     | Firebase Firestore (metadatos de videos)                |
| **Almacenamiento**| Cloudflare R2 (S3 compatible) para videos               |
| **UI**            | SweetAlert2, Bootstrap Icons, React Dropzone            |
| **Routing**       | React Router DOM v7                                     |
| **Deploy**        | Firebase Hosting                                        |

### Categorías de video

`anime`, `christmas`, `nature`, `gaming`, `cars`, `galaxy`

### Posiciones del reloj

`top-right`, `top-center`, `top-left`, `bottom-right`, `bottom-center`, `bottom-left`

---

## Estructura del Proyecto

```
wallpaper-animated/
├── src/
│   ├── App.jsx                    # Rutas: Home (/) y Admin (/admin)
│   ├── main.jsx                   # Entry point
│   ├── components/
│   │   ├── GlassClock.jsx         # Reloj de cristal superpuesto
│   │   └── VideoPlayer.jsx        # Reproductor con autoplay, fade, fullscreen
│   ├── pages/
│   │   ├── Home.jsx               # Renderiza VideoPlayer
│   │   └── Admin.jsx              # Panel de gestión de videos
│   ├── config/
│   │   ├── config.js              # Configuración de GitHub (token CDN)
│   │   └── r2Config.js            # Variables Cloudflare R2
│   ├── firebase/
│   │   ├── config.js              # Inicialización Firebase (Firestore + Storage)
│   │   └── videoService.js        # CRUD de videos + settings (Firestore)
│   ├── services/
│   │   └── r2Service.js           # Upload/delete a Cloudflare R2
│   ├── css/                       # Estilos Admin + VideoPlayer
│   ├── assets/
│   └── styles/
├── firebase.json                  # Hosting (public: dist, SPA rewrites)
├── index.html
├── package.json
└── vite.config.js
```

---

## Características

### Página principal (Home)
- Reproductor de video en bucle con transición de fundido (fade).
- **GlassClock**: reloj de cristal (fondo translúcido) en la posición configurada por video.
- Selector de categorías (solo aparecen las con videos).
- Controles: anterior, play/pausa, siguiente, fullscreen, refrescar.
- **Auto-change**: cambio automático de video según intervalo configurable (default: 5 min).
- **Long press** (5s) para cambiar de video.
- Cache local en `localStorage` como fallback offline.
- Oculta controles al no mover el ratón (timeout de 3s).

### Panel de administración (Admin)
- **Subida de videos**: drag & drop (react-dropzone) con preview de miniaturas.
- **Categorías y posición del reloj** configurables por video.
- **Intervalo de cambio automático** editable (minutos).
- **Listado con paginación** de videos subidos.
- **Eliminación individual y masiva** con confirmación SweetAlert2.
- Estado de subida en tiempo real (progress bar por archivo).
- Notificaciones en cola (messages queue) con auto-cierre.

---

## Instalación

```bash
npm install
npm run dev
```

Abre **http://localhost:5173**.

### Variables de entorno

| Variable                          | Descripción                          |
| --------------------------------- | ------------------------------------ |
| `VITE_R2_ACCOUNT_ID`              | Account ID de Cloudflare R2          |
| `VITE_R2_ACCESS_KEY_ID`           | Access Key ID                        |
| `VITE_R2_SECRET_ACCESS_KEY`       | Secret Access Key                    |
| `VITE_R2_BUCKET_NAME`             | Nombre del bucket (`manhwasimg`)     |
| `VITE_R2_PUBLIC_URL`              | URL pública del bucket               |
| `VITE_GITHUB_TOKEN`               | Token de GitHub (CDN de wallpapers)  |

> El proyecto usa Firebase Firestore para metadatos de videos y Cloudflare R2 para el almacenamiento real de los archivos.

---

## Scripts

```bash
npm run dev       # Servidor de desarrollo (Vite)
npm run build     # Build de producción
npm run preview   # Previsualizar el build
npm run lint      # ESLint
```

---

## Despliegue

```bash
npm run build
firebase deploy --only hosting
```

El `firebase.json` configura el hosting con `public: dist` y rewrites SPA (`/** → /index.html`).

---

## Notas

- Los videos se sirven desde Cloudflare R2 vía URL pública.
- El cache en `localStorage` permite que el reproductor funcione temporalmente sin conexión a Firestore.
- Máximo 300 MB por archivo de video.
