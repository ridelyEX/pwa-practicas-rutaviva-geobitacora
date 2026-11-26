# Práctica 2: GeoBitácora — Bitácora de Campo Offline (PWA Avanzada)

Aplicación Web Progresiva avanzada enfocada en un caso de estudio real: **una bitácora de campo offline-first con captura fotográfica, geolocalización GPS, almacenamiento local en IndexedDB, sincronización automática en segundo plano y notificaciones Push (VAPID)**, construida con **Java 21 + Spring Boot 3 + Thymeleaf (SSR) + H2/PostgreSQL**.

## Cumplimiento de la Lista de Cotejo (Heteroevaluación)

| Criterio | Implementación en GeoBitácora |
| :--- | :--- |
| **1. Conexión y Renderizado (SSR/CSR)** | Vistas renderizadas en el servidor con **Thymeleaf SSR** (`/`, `/entry/{id}`, `/offline`) conectadas vía Spring Data JPA a **H2** (local persistente) y **PostgreSQL** (producción), complementadas con API REST + CSR dinámico. |
| **2. Persistencia y Sincronización** | **Cache Storage** (App Shell y vistas) + **IndexedDB** (`geobitacora-db` con almacenes `entries` y `outbox`) + **Background Sync** (`sync-field-entries`) e idempotencia mediante `clientUuid` en `POST /api/entries/sync`. |
| **3. Notificaciones Push** | Implementación real **Web Push (RFC 8030 / RFC 8292 VAPID)** en `WebPushService.java` con `nl.martijndwars:web-push`, suscripción persistida en BD (`push_subscriptions`), manejo de eventos `push` y `notificationclick` en `/sw.js`, y alertas al crear o sincronizar registros. |
| **4. Características Físicas** | Integración de 3 APIs físicas del dispositivo: **Geolocalización GPS** (`navigator.geolocation`), **Cámara** (`navigator.mediaDevices.getUserMedia` + compresión en `<canvas>` + captura nativa móvil) y **Vibración háptica** (`navigator.vibrate`). |
| **5. Pruebas y Reporte** | Suite de pruebas automatizadas con **JUnit 5 + Spring Boot Test + MockMvc** (`GeoBitacoraApplicationTests.java`) y documento técnico completo en [`docs/DOCUMENTO_TECNICO.md`](./docs/DOCUMENTO_TECNICO.md). |
| **6. Despliegue en Producción** | `Dockerfile` multi-etapa (JDK 21 → JRE 21 Alpine), perfil `prod` para **PostgreSQL** con `server.forward-headers-strategy=framework` y manifiesto `render.yaml` listo para despliegue HTTPS en Render / Railway. |

## Ejecución Local (H2 Persistente)

Requisitos: **JDK 21+** (no requiere instalar PostgreSQL localmente; usa H2 persistente en `./data/geobitacora`).

```bash
cd practica-2
./mvnw spring-boot:run
```
En Windows PowerShell (si usas Maven Wrapper o Maven instalado):
```powershell
cd practica-2
.\mvnw.cmd spring-boot:run
```

Luego abre `http://localhost:8080`.
- Consola H2 (solo dev): `http://localhost:8080/h2-console` (JDBC URL: `jdbc:h2:file:./data/geobitacora`, User: `sa`, Password vacío).
- Health Check Actuator: `http://localhost:8080/actuator/health`.

## Ejecución en Producción con PostgreSQL y HTTPS

Configura las variables de entorno:
```bash
SPRING_PROFILES_ACTIVE=prod
DB_URL=jdbc:postgresql://<host>:5432/<database>
DB_USER=<usuario>
DB_PASS=<password>
VAPID_PUBLIC_KEY=<clave_publica_base64url>
VAPID_PRIVATE_KEY=<clave_privada_base64url>
VAPID_SUBJECT=mailto:equipo@dominio.com
```

### Despliegue rápido con Docker / Render
1. Sube este repositorio a GitHub.
2. En **Render** (o **Railway**), crea una base de datos **PostgreSQL** gratuita.
3. Crea un **Web Service** apuntando al repositorio (detecta automáticamente `practica-2/Dockerfile` o `render.yaml`).
4. Configura `SPRING_PROFILES_ACTIVE=prod`, `DB_URL`, `DB_USER`, `DB_PASS` (y opcionalmente claves VAPID fijas).
5. Render aprovisiona certificado **HTTPS** automático.

## Documentación Técnica
Consulta el documento completo para entrega al docente en [`docs/DOCUMENTO_TECNICO.md`](./docs/DOCUMENTO_TECNICO.md).
