# Prácticas 1 y 2 — Aplicaciones Web Progresivas (PWA)

Repositorio de desarrollo para las prácticas de Aplicaciones Web Progresivas:

| Práctica | Proyecto | Arquitectura | Carpeta |
| :--- | :--- | :--- | :--- |
| **Práctica 1 (20%)** | **RutaViva** — Blog Informativo de Viajes | PWA Básica (CSR, App Shell, `manifest.json`, Service Worker, modo offline) | [`practica-1/`](./practica-1/) |
| **Práctica 2 (20%)** | **GeoBitácora** — Bitácora de Campo Offline | PWA Avanzada (Java 21 + Spring Boot 3, Thymeleaf SSR + CSR, H2/PostgreSQL, IndexedDB + Sync, Web Push VAPID, GPS + Cámara + Vibración) | [`practica-2/`](./practica-2/) |

## Inicio Rápido

### Práctica 1 (Blog de Viajes — RutaViva)
```bash
cd practica-1
python -m http.server 8080
```
Abrir en el navegador: `http://localhost:8080`

> Consulta [`practica-1/README.md`](./practica-1/README.md) y [`practica-1/COEVALUACION.md`](./practica-1/COEVALUACION.md) para instrucciones de despliegue en GitHub Pages / Netlify y lista de cotejo de coevaluación.

### Práctica 2 (Bitácora de Campo — GeoBitácora)
```bash
cd practica-2
./mvnw spring-boot:run   # En Windows PowerShell: .\mvnw.cmd spring-boot:run
```
Abrir en el navegador: `http://localhost:8080`

> Consulta [`practica-2/README.md`](./practica-2/README.md) y [`practica-2/docs/DOCUMENTO_TECNICO.md`](./practica-2/docs/DOCUMENTO_TECNICO.md) para el documento técnico, reporte de pruebas y despliegue HTTPS con PostgreSQL.
