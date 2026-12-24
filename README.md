# Meridian Bank — Backend (Base MVP)

Estructura base del backend para **Meridian Bank**, un monolito modular en **Java 21 + Spring Boot 3**, **PostgreSQL**, **Flyway** y **Docker**, preparado para despliegue en **Render + Neon** y precalentamiento (wake-up) desde el frontend en **Vercel**.

## Arquitectura y capas (`/backend`)

- `config`: configuración global (CORS, Spring Security stateless, JWT HS256 y manejo global de errores).
- `controller`: controladores REST (`AuthController` en `/api/v1/auth`).
- `dto`: objetos de transferencia de datos (records con Bean Validation).
- `entity`: entidades JPA (`User`, `Account`, `Transaction`, `AuditLog`) con `BigDecimal` para montos y bloqueo optimista (`@Version`) en `Account`.
- `repository`: repositorios Spring Data JPA.
- `service`: lógica de negocio (`AuthService` con registro, cuenta inicial automática, login y `audit_logs`).
- `db/migration/V1__init_schema.sql`: migración inicial de Flyway (`users`, `accounts`, `transactions`, `audit_logs`).

## Endpoints disponibles

| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| `GET` | `/actuator/health` | Público | Healthcheck / wake-up (`{"status":"UP"}`) |
| `POST` | `/api/v1/auth/register` | Público (rate-limited) | Registra usuario, crea cuenta inicial USD y emite cookies `HttpOnly` |
| `POST` | `/api/v1/auth/login` | Público (rate-limited) | Autentica credenciales y emite cookies `HttpOnly` |
| `POST` | `/api/v1/auth/refresh` | Cookie refresh (rate-limited) | Rota el refresh token y emite nuevo access JWT |
| `POST` | `/api/v1/auth/logout` | Público | Revoca el refresh token y limpia las cookies de sesión |
| `GET` | `/api/v1/auth/me` | Cookie `HttpOnly` o Bearer JWT | Devuelve el usuario autenticado y sus cuentas |
| `GET` | `/api/v1/accounts` | Cookie `HttpOnly` o Bearer JWT | Lista las cuentas del usuario autenticado |
| `GET` | `/api/v1/accounts/{accountId}` | Cookie `HttpOnly` o Bearer JWT | Detalle de una cuenta propia |
| `GET` | `/api/v1/accounts/{accountId}/transactions` | Cookie `HttpOnly` o Bearer JWT | Historial paginado (`page`, `size`) con dirección `INCOMING`/`OUTGOING` |
| `POST` | `/api/v1/transfers` | Cookie `HttpOnly` o Bearer JWT + `Idempotency-Key` | Transferencia atómica e idempotente con bloqueo optimista (`@Version`) |

## Arranque en frío (Cold Start en Render Free Tier)

En el plan gratuito de Render, el servicio backend se suspende tras periodos de inactividad y puede tardar aproximadamente entre **30 y 60 segundos** en despertar ante la primera petición.

Para ofrecer una mejor experiencia de usuario y facilitar el monitoreo externo:
- El backend expone **únicamente** `GET /actuator/health` de forma pública y liviana (`{"status":"UP"}`, sin detalles internos).
- El endpoint soporta CORS según `CORS_ALLOWED_ORIGINS` para permitir que el frontend realice un ping de precalentamiento (`wake-up`) al cargar la aplicación.

## Configuración local

1. Crea tu archivo `.env` a partir de la plantilla (no subas `.env` al repositorio):

   ```bash
   cp .env.example .env
   ```

   En PowerShell:

   ```powershell
   Copy-Item .env.example .env
   ```

2. Levanta PostgreSQL y el backend con Docker Compose:

   ```bash
   docker compose up --build
   ```

3. Ejecuta las pruebas automatizadas del backend (no requiere Docker; usa H2 en modo PostgreSQL ejecutando la migración Flyway real):

   ```bash
   cd backend
   mvn test
   ```

4. Levanta el frontend en `/frontend` (puerto `5173`, listo para desplegar en Vercel):

   ```powershell
   Copy-Item frontend\.env.example frontend\.env
   npm.cmd --prefix frontend install
   npm.cmd --prefix frontend run dev
   ```

   Pruebas y build de producción del frontend:

   ```powershell
   npm.cmd --prefix frontend test
   npm.cmd --prefix frontend run build
   ```

   En Vercel configura `Root Directory` = `frontend` y la variable de entorno `VITE_API_BASE_URL` apuntando a tu servicio de Render (ej. `https://tu-backend.onrender.com`).

## Verificación rápida

Comprobar estado del servicio:

```bash
curl -i http://localhost:8080/actuator/health
```

Respuesta esperada: `200 OK` con cuerpo `{"status":"UP"}`.

Comprobar cabecera CORS desde el origen del frontend:

```bash
curl -i -H "Origin: http://localhost:5173" http://localhost:8080/actuator/health
```

Debe incluir la cabecera `Access-Control-Allow-Origin: http://localhost:5173`.

## Variables de entorno

| Variable | Descripción | Valor por defecto |
|---|---|---|
| `DATABASE_URL` | URL JDBC de PostgreSQL (en Neon agregar `?sslmode=require`) | `jdbc:postgresql://localhost:5432/meridian_bank` |
| `DB_USER` | Usuario de base de datos | `meridian_user` |
| `DB_PASS` | Contraseña de base de datos | *(vacío en `application.yml`, definido en `.env`)* |
| `PORT` | Puerto HTTP del backend | `8080` |
| `CORS_ALLOWED_ORIGINS` | Orígenes permitidos separados por coma | `http://localhost:5173` |
| `JWT_SECRET` | Secreto HMAC-SHA256 para firmar JWT (mínimo 32 bytes) | *(obligatoria en `application.yml`, definida en `.env`)* |
| `JWT_EXPIRATION_SECONDS` | Tiempo de expiración del access token en segundos | `900` |
| `REFRESH_TOKEN_EXPIRATION_SECONDS` | Tiempo de expiración del refresh token en segundos | `604800` |
| `COOKIE_SECURE` | Marca `Secure` en cookies (`true` en producción HTTPS) | `false` |
| `COOKIE_SAME_SITE` | Atributo `SameSite` (`Lax` local, `None` en Render + Vercel) | `Lax` |
| `RATE_LIMIT_ENABLED` | Activa el límite de peticiones en `/api/v1/auth/*` | `true` |
| `AUTH_RATE_LIMIT_MAX` | Máximo de intentos por IP y endpoint por ventana | `15` |
| `AUTH_RATE_LIMIT_WINDOW_SECONDS` | Duración de la ventana de rate limit en segundos | `60` |
| `INITIAL_ACCOUNT_BALANCE` | Saldo inicial USD para cuentas demo recién registradas | `1000.0000` |

## Despliegue en la nube (Neon + Render + Vercel)

1. **Neon (PostgreSQL)**:
   - Crea un proyecto en Neon y copia la conexión JDBC agregando `?sslmode=require`:
     `jdbc:postgresql://<host>/<dbname>?sslmode=require`.
2. **Render (Backend Docker)**:
   - Importa este repositorio usando el blueprint [render.yaml](render.yaml) (`rootDir: backend`, `healthCheckPath: /actuator/health`).
   - Completa las variables secretas: `DATABASE_URL`, `DB_USER`, `DB_PASS`, `JWT_SECRET` (mínimo 32 bytes aleatorios) y `CORS_ALLOWED_ORIGINS` (URL de Vercel, sin `/` final).
   - `COOKIE_SECURE=true` y `COOKIE_SAME_SITE=None` ya vienen preconfigurados para HTTPS cross-origin.
3. **Vercel (Frontend React + Vite)**:
   - Importa el repositorio con `Root Directory = frontend`.
   - Configura `VITE_API_BASE_URL` apuntando a tu servicio de Render (ej. `https://meridian-bank-backend.onrender.com`).
   - `frontend/vercel.json` ya incluye rewrite SPA y cabeceras de seguridad (`CSP`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`).

## Capturas

_Espacio reservado para capturas de pantalla del MVP y pruebas de interfaz._

## Credenciales de prueba

_Espacio reservado para credenciales de demostración una vez implementada la autenticación._
