# Documento Técnico — Práctica 2: GeoBitácora (PWA Avanzada)

**Proyecto:** GeoBitácora — Bitácora de Campo Offline con Fotos y Geolocalización  
**Tipo de Evaluación:** Heteroevaluación (Evaluación del docente hacia el alumno/equipo)  
**Ponderación:** 20%  
**Fecha:** 26 de noviembre de 2026  

---

## 1. Objetivo y Alcance del Caso de Estudio

**GeoBitácora** resuelve una necesidad operativa real en brigadas de inspección ambiental, geológica, forestal o de mantenimiento en campo: **documentar hallazgos con evidencia fotográfica y coordenadas GPS en zonas sin cobertura celular**, garantizando persistencia local segura y sincronización automática con una base de datos relacional centralizada al recuperar conectividad.

---

## 2. Justificación de Herramientas y Stack Tecnológico

| Capa | Tecnología Elegida | Justificación Técnica |
| :--- | :--- | :--- |
| **Lenguaje y Framework Backend** | **Java 21 (LTS) + Spring Boot 3.3.5** | Estándar empresarial maduro, tipado fuerte, rendimiento estable, soporte nativo de Actuator, validación declarativa (Bean Validation) y ecosistema sólido para producción. |
| **Renderizado del Lado del Servidor (SSR)** | **Thymeleaf (`spring-boot-starter-thymeleaf`)** | Permite generar HTML semántico inicial directamente desde la base de datos (`/`, `/entry/{id}`, `/offline`), reduciendo el *First Contentful Paint (FCP)* y mejorando accesibilidad y SEO, mientras JavaScript hidrata la interactividad offline-first (arquitectura híbrida SSR + CSR). |
| **Base de Datos Relacional** | **H2 (perfil dev) + PostgreSQL (perfil prod)** | H2 con persistencia en archivo (`./data/geobitacora`) permite ejecutar y evaluar localmente sin configuración externa; PostgreSQL (`application-prod.properties`) ofrece integridad ACID, escalabilidad y compatibilidad directa con Render, Railway, Supabase y Neon. |
| **Almacenamiento Local Avanzado** | **IndexedDB (`geobitacora-db`) + Cache Storage** | `Cache Storage` almacena el App Shell y respuestas HTTP de lectura; `IndexedDB` persiste objetos estructurados con imágenes Base64 comprimidas en dos almacenes (`entries` como espejo local y `outbox` como cola de sincronización offline). |
| **Sincronización Offline** | **Background Sync API + Idempotencia por `clientUuid`** | El Service Worker procesa `sync` (`sync-field-entries`) leyendo directamente desde IndexedDB y enviando lotes a `POST /api/entries/sync`. El índice único `client_uuid` evita duplicados ante reintentos de red. |
| **Notificaciones Push** | **Web Push Protocol (RFC 8030 / VAPID RFC 8292)** con `nl.martijndwars:web-push` + `BouncyCastle` | Permite enviar alertas cifradas desde el servidor Spring Boot hacia los navegadores suscritos (`push_subscriptions`) cuando se crean o sincronizan nuevos registros de campo. |
| **APIs Físicas del Dispositivo** | **Geolocation API, MediaDevices (`getUserMedia`) + Canvas, Vibration API** | Integración directa con GPS de alta precisión, cámara en vivo con compresión cliente a JPEG (máx. 960 px) y retroalimentación háptica sin dependencias externas. |
| **Empaquetado y Despliegue HTTPS** | **Docker multi-etapa (JDK 21 → JRE 21 Alpine) + `render.yaml`** | Imagen ligera y reproducible lista para desplegar detrás de proxy HTTPS (`server.forward-headers-strategy=framework`). |

---

## 3. Arquitectura del Sistema

```mermaid
flowchart LR
    subgraph Cliente["Navegador / Dispositivo Móvil (PWA)"]
        UI["Vistas Thymeleaf SSR + CSR (app.js)"]
        HW["APIs Hardware: GPS · Cámara · Vibración"]
        IDB[("IndexedDB: entries + outbox")]
        SW["Service Worker (sw.js): Cache Storage + Background Sync + Push"]
        UI --> HW
        UI --> IDB
        UI <--> SW
        SW <--> IDB
    end

    subgraph Servidor["Backend Java 21 / Spring Boot 3"]
        SSR["PageController (Thymeleaf SSR)"]
        API["FieldEntryApiController (/api/entries, /sync, /stats)"]
        PUSH["PushApiController + WebPushService (VAPID)"]
        SEC["SecurityHeadersFilter"]
        DB[("H2 Local / PostgreSQL Prod")]
        SSR --> DB
        API --> DB
        API --> PUSH
        PUSH --> DB
    end

    Cliente <-->|"HTTPS / REST + HTML"| SEC
    SEC --> SSR
    SEC --> API
    SEC --> PUSH
    PUSH -.->|"Web Push cifrado"| SW
```

### Modelo Relacional (JPA / Hibernate)

```mermaid
erDiagram
    FIELD_ENTRIES {
        BIGINT id PK
        VARCHAR client_uuid UK
        VARCHAR title
        VARCHAR category
        VARCHAR notes
        VARCHAR author_name
        DOUBLE latitude
        DOUBLE longitude
        DOUBLE accuracy_meters
        VARCHAR location_label
        TEXT photo_data
        VARCHAR device_info
        TIMESTAMP captured_at
        TIMESTAMP synced_at
    }

    PUSH_SUBSCRIPTIONS {
        BIGINT id PK
        VARCHAR endpoint UK
        VARCHAR p256dh
        VARCHAR auth
        VARCHAR user_agent
        TIMESTAMP created_at
    }
```

---

## 4. Maquetado (Wireframe de Interfaz)

### Vista Principal (`/` — Escritorio y Móvil Responsivo)

```text
+-----------------------------------------------------------------------------+
| [📍 GeoBitácora · Spring Boot SSR + PWA]   [🔔 Push] [Probar] [+ Instalar] |
+-----------------------------------------------------------------------------+
| (●) Conectado a Spring Boot (BD activa)      [0 pendientes] [↻ Sincronizar] |
+-----------------------------------------------------------------------------+
| [Registros BD: 3]  [Con Fotos: 1]  [Con GPS: 3]  [Suscriptores Push: 1]     |
+------------------------------------+----------------------------------------+
| NUEVO REGISTRO DE CAMPO    [📳]    | BITÁCORA DE REGISTROS   [Todas v] [↻]  |
| ---------------------------------- | -------------------------------------- |
| Título:      [___________________] | +------------------------------------+ |
| Categoría:   [Flora v] Resp:[____] | | [Flora]          [✓ Sincronizado]  | |
| Notas:       [___________________] | | Avistamiento de pino ponderosa     | |
|                                    | | [Imagen de evidencia fotográfica]  | |
| [🛰️ Geolocalización] [Obtener GPS] | | 👤 Equipo A · 📍 28.6353,-106.0889 | |
| Lat: [28.6353]  Lng: [-106.0889]   | | [Ver detalle SSR →]     [Eliminar] | |
|                                    | +------------------------------------+ |
| [📷 Evidencia] [Cámara] [Archivo]  | +------------------------------------+ |
| [ Vista previa / Video en vivo  ]  | | [Geología] [⏳ Pendiente IndexedDB]| |
|                                    | | Registro capturado sin señal       | |
| [   Guardar registro en bitácora ] | +------------------------------------+ |
+------------------------------------+----------------------------------------+
| AUDITORÍA DE CAPACIDADES: [SW] [IndexedDB] [Sync] [Push] [GPS] [Cámara/Vib] |
+-----------------------------------------------------------------------------+
```

---

## 5. Reporte de Pruebas de Software y Validación

### 5.1 Pruebas Automatizadas de Integración (JUnit 5 + Spring Boot Test + MockMvc)

Comando ejecutado: `mvn clean package` sobre **JDK 21.0.11**, **Spring Boot 3.3.5**, **Hibernate 6.5.3.Final**.

- **Resultado global:** `6 ejecutadas`, `6 exitosas`, `0 fallos`, `0 errores`, `0 omitidas` (tiempo total de suite: **6.235 s**).

| # | Caso de Prueba (`GeoBitacoraApplicationTests`) | Objetivo Verificado | Tiempo | Estado |
| :-: | :--- | :--- | :-: | :-: |
| 1 | `ssrHomePageRendersDatabaseEntriesAndSecurityHeaders` | Renderizado SSR HTML en `/` con datos reales de BD + encabezados `X-Content-Type-Options: nosniff` y `X-Frame-Options: DENY`. | `0.498 s` | **PASS** |
| 2 | `offlineFallbackPageAndServiceWorkerAreServedProperly` | Entrega de vista `/offline` y servicio correcto de `/sw.js` con `Service-Worker-Allowed: /` y `Cache-Control: no-cache`. | `0.027 s` | **PASS** |
| 3 | `createEntryAndIdempotentOfflineSyncWorkCorrectly` | Creación REST de entrada con GPS y foto Base64 (`HTTP 201`) + reenvío del mismo `clientUuid` a `POST /api/entries/sync` confirmando idempotencia (`processed=1`, `created=0`). | `0.048 s` | **PASS** |
| 4 | `pushEndpointsExposeVapidKeyAndPersistSubscription` | Exposición de llave pública VAPID (`GET /api/push/public-key`) y persistencia de suscripción Push (`POST /api/push/subscribe`). | `0.108 s` | **PASS** |
| 5 | `statsAndEntryDetailSsrAndDeleteWork` | Consulta de estadísticas (`/api/stats`), vista SSR individual (`/entry/{id}`), eliminación (`HTTP 204`) y verificación `HTTP 404` posterior. | `0.783 s` | **PASS** |
| 6 | `validationRejectsInvalidEntry` | Rechazo de payloads inválidos con campos vacíos mediante Jakarta Bean Validation (`HTTP 400 Bad Request`). | `0.012 s` | **PASS** |

### 5.2 Validación Estática y de Activos PWA

- Verificación estructural de `static/manifest.json` (`display: "standalone"`, `start_url: "/"`, iconos PNG reales `192x192` y `512x512` con propósitos `any` y `maskable`).
- Verificación sintáctica de todos los módulos JavaScript (`sw.js`, `db.js`, `hardware.js`, `push.js`, `app.js`) con `node --check`: **0 errores**.

### 5.3 Seguridad y Rendimiento Aplicados

- **Encabezados HTTP de Seguridad (`SecurityHeadersFilter`)**: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(self), geolocation=(self)`.
- **Prevención XSS**: Escape de contenido dinámico en CSR (`escapeHtml`) y escape automático en plantillas Thymeleaf (`th:text`).
- **Compresión HTTP**: Habilitada (`server.compression.enabled=true`) para HTML, CSS, JS, JSON y `manifest.json`.
- **Optimización de imágenes**: Redimensionamiento automático a máximo `960 px` y compresión JPEG `0.78` en `<canvas>` antes de persistir en IndexedDB/BD.
- **Empaquetado seguro en contenedor**: Imagen JRE 21 Alpine ejecutando bajo usuario no-root (`appuser`).

### 5.4 Guía de Validación Manual y Auditoría Lighthouse (Post-Despliegue HTTPS)

1. Abrir la URL HTTPS desplegada en Google Chrome.
2. En **DevTools → Application**:
   - Confirmar **Manifest** instalable sin advertencias.
   - Confirmar **Service Worker** `/sw.js` activo.
   - Confirmar **IndexedDB → `geobitacora-db`** con almacenes `entries` y `outbox`.
3. Activar **Network → Offline**, capturar un nuevo registro con foto/GPS y guardar:
   - El registro aparece inmediatamente con estado `⏳ Pendiente offline (IndexedDB)`.
   - Desactivar **Offline**: el registro se sincroniza automáticamente con PostgreSQL y cambia a `✓ Sincronizado`.
4. Pulsar **🔔 Activar Push** y luego **Probar alerta** para validar la recepción de notificaciones del navegador.
5. Ejecutar **DevTools → Lighthouse** (Performance, Accessibility, Best Practices, SEO) y adjuntar captura del puntaje obtenido.

---

## 6. Matriz de Cumplimiento — Lista de Cotejo (Práctica 2)

| # | Criterio | Evidencia Implementada | Estado |
| :-: | :--- | :--- | :-: |
| 1 | Conexión y Renderizado (SSR/CSR) | `PageController.java` + Thymeleaf (`index.html`, `entry-detail.html`) + JPA H2/PostgreSQL + hidratación CSR en `app.js`. | Cumple |
| 2 | Persistencia y Sincronización | `db.js` (IndexedDB `entries`/`outbox`), `sw.js` (Cache Storage + Background Sync) y `POST /api/entries/sync` idempotente. | Cumple |
| 3 | Notificaciones Push | `WebPushService.java` (VAPID), `PushApiController.java`, `push.js` y listeners `push`/`notificationclick` en `sw.js`. | Cumple |
| 4 | Características Físicas | `hardware.js`: Geolocalización GPS, Cámara en vivo/captura y Vibración háptica. | Cumple |
| 5 | Pruebas y Reporte | 6/6 pruebas JUnit 5 + MockMvc aprobadas + presente documento técnico. | Cumple |
| 6 | Despliegue en Producción | `Dockerfile`, `render.yaml`, `application-prod.properties` (PostgreSQL + `forward-headers-strategy=framework`). | Listo para despliegue HTTPS |
