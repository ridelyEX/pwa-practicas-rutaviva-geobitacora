# Práctica 1: RutaViva — Blog Informativo de Viajes (PWA Básica)

Aplicación Web Progresiva básica orientada a un **blog informativo de viajes**, diseñada con arquitectura **App Shell**, renderizado del lado del cliente (**CSR**), **Web App Manifest** instalable y **Service Worker** con soporte offline completo.

## Características Implementadas

- **Arquitectura App Shell + CSR**: Carga instantánea de encabezado, navegación, barra de estado de red y skeletons, hidratando dinámicamente el catálogo de artículos desde `data/posts.json`.
- **Manifiesto Web (`manifest.json`)**: Configurado con `display: "standalone"`, `theme_color`, `background_color`, `shortcuts` e iconos PNG reales en tamaños `192x192` y `512x512` (propósitos `any` y `maskable`).
- **Service Worker (`sw.js`)**:
  - Precache del App Shell, datos JSON, iconos e ilustraciones SVG durante `install`.
  - Limpieza automática de versiones anteriores de caché en `activate`.
  - Estrategia **Network-First con fallback a `offline.html`** para navegación HTML.
  - Estrategia **Stale-While-Revalidate** para `data/posts.json`.
  - Estrategia **Cache-First** para recursos estáticos.
- **Funcionamiento Offline Amigable**: Banner dinámico Online/Offline, lectura completa de artículos precacheados, favoritos en `localStorage` y vista dedicada `offline.html`.
- **Panel de Diagnóstico PWA**: Vista integrada dentro de la app (`Diagnóstico PWA`) para facilitar la auditoría en la coevaluación cruzada.

## Estructura del Proyecto

```text
practica-1/
├── index.html          # App Shell principal (CSR)
├── offline.html        # Vista fallback amigable sin conexión
├── manifest.json       # Manifiesto Web (standalone + iconos maskable)
├── sw.js               # Service Worker (caché y estrategias de red)
├── css/
│   └── styles.css      # Estilos responsivos + tema claro/oscuro
├── js/
│   └── app.js          # Lógica CSR, filtros, favoritos, SW y diagnóstico
├── data/
│   └── posts.json      # Catálogo de 8 artículos de viaje
├── assets/
│   ├── icons/          # Iconos PNG (192, 512, maskable, apple-touch-icon)
│   └── images/         # Ilustraciones SVG optimizadas para carga offline
├── COEVALUACION.md     # Lista de cotejo para coevaluación cruzada
└── README.md
```

## Ejecución Local

> **Importante:** Los Service Workers requieren servirse sobre `http://localhost` o `https://` (no abrir con doble clic `file://`).

Con Python:
```bash
cd practica-1
python -m http.server 8080
```
O con Node.js:
```bash
cd practica-1
npx serve -l 8080 .
```
Abre `http://localhost:8080` en Chrome/Edge.

## Cómo probar el Modo Offline y Lighthouse

1. Abre DevTools (`F12`) → pestaña **Application** → **Manifest** y **Service Workers** (verifica estado `activated and is running`).
2. En **Application → Cache Storage**, confirma los cachés `rutaviva-shell-v1` y `rutaviva-runtime-v1`.
3. En **Network**, marca la casilla **Offline** y recarga la página:
   - La app sigue funcionando y puedes abrir todos los artículos.
   - Si intentas navegar a una ruta inexistente (ej. `/ruta-no-cacheada.html`), el Service Worker entrega `offline.html`.
4. En **Lighthouse**, ejecuta auditoría en modo Mobile/Desktop (Performance, Accessibility, Best Practices, SEO y criterios PWA).

## Despliegue en Producción bajo HTTPS

### Opción A: GitHub Pages
1. Sube el repositorio a GitHub.
2. En **Settings → Pages**, selecciona despliegue desde GitHub Actions o la rama `main`.
3. Si publicas solo la carpeta `practica-1`, puedes usar `gh-pages` o configurar la raíz en Netlify.

### Opción B: Netlify (recomendada para subcarpeta `practica-1`)
1. Inicia sesión en Netlify y selecciona **Add new site → Import from Git** (o arrastra directamente la carpeta `practica-1` en Netlify Drop).
2. Configura **Publish directory**: `practica-1`.
3. Netlify habilitará HTTPS automáticamente.
