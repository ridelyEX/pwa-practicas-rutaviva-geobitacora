# Lista de Cotejo para Coevaluación Cruzada — Práctica 1

**Proyecto Evaluado:** RutaViva — Blog Informativo de Viajes (PWA Básica)  
**Equipo Evaluado:** ___________________________  
**Equipo Evaluador:** _________________________  
**Fecha:** ____________________________________  
**URL Desplegada (HTTPS):** ____________________  
**Repositorio Git:** ___________________________  

---

## Criterios de Evaluación

| # | Criterio a Evaluar | Indicador / Descripción | Evidencia en el Proyecto | Cumple (Sí / No) | Puntuación / Observaciones |
| :-: | :--- | :--- | :--- | :-: | :--- |
| **1** | **Repositorio y Estructura** | El código fuente está organizado lógicamente en un repositorio de control de versiones. | Carpetas separadas (`css/`, `js/`, `data/`, `assets/`), `.gitignore` y `README.md`. | [ ] Sí / [ ] No | |
| **2** | **Manifiesto Web** | Cuenta con `manifest.json` configurado con nombre, iconos adaptativos y modo de visualización `standalone`. | `practica-1/manifest.json` con `display: "standalone"`, iconos `192x192` y `512x512` (`any` y `maskable`), y `shortcuts`. | [ ] Sí / [ ] No | |
| **3** | **Arquitectura App Shell** | Implementa una estructura visual inicial fluida mediante técnicas de renderizado del lado del cliente (CSR). | `index.html` carga App Shell inmediato + skeletons; `js/app.js` renderiza tarjetas, filtros, búsqueda y lector modal por CSR. | [ ] Sí / [ ] No | |
| **4** | **Service Worker y Caché** | El Service Worker se registra correctamente e intercepta peticiones para almacenar los recursos esenciales del App Shell. | `sw.js` precachea App Shell en `install`, limpia cachés antiguos en `activate` e intercepta `fetch` con estrategias diferenciadas. | [ ] Sí / [ ] No | |
| **5** | **Funcionamiento Offline** | La aplicación muestra una interfaz o vista amigable cuando el usuario simula la pérdida de conexión a internet. | Banner dinámico Online/Offline, artículos navegables desde caché y fallback dedicado en `offline.html`. | [ ] Sí / [ ] No | |
| **6** | **Auditoría Básica (Lighthouse)** | Supera las métricas mínimas de PWA indicadas por la herramienta Lighthouse en el navegador. | Verificación en DevTools → Lighthouse + panel interno **Diagnóstico PWA**. | [ ] Sí / [ ] No | |

---

## Retroalimentación Constructiva del Equipo Evaluador

- **Fortalezas identificadas:**
  - _Escribe aquí los aspectos destacados del código, diseño o rendimiento._
- **Áreas de oportunidad / mejoras sugeridas:**
  - _Escribe aquí recomendaciones técnicas o de experiencia de usuario._
