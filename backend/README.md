# Falametro API

API REST del e-commerce **Falametro**, hecha con **Node.js + Express** sobre una base de datos **PostgreSQL en Supabase**.
Es **multi-organización**: varias tiendas usan el mismo sistema y cada una solo ve sus propios datos.

## Puesta en marcha

1. Instalar dependencias (Node.js 18 o superior):
   ```bash
   npm install
   ```
2. Crear el archivo `.env` a partir de `.env.example` y completar:
   - `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` → Supabase › Project Settings › API
   - `JWT_SECRET` → cualquier texto largo y aleatorio
3. Poner contraseñas reales a los usuarios de prueba (solo la primera vez):
   ```bash
   npm run demo-passwords
   ```
4. Levantar el servidor:
   ```bash
   npm run dev
   ```
   La API queda en `http://localhost:3000/api`.

### Cuentas de prueba

| Tipo | Rol (tabla roles) | Organización | Correo | Contraseña |
|---|---|---|---|---|
| Usuario del panel | ADMIN | Falametro | admin@falametro.pe | Admin12345 |
| Usuario del panel | CATALOG_MANAGER | Falametro | jramirez@falametro.pe | Admin12345 |
| Usuario del panel | ORDER_MANAGER | Falametro | mtorres@falametro.pe | Admin12345 |
| Usuario del panel | ADMIN | Andes Market | lquispe@andesmarket.pe | Admin12345 |
| Cliente | — | Falametro | carlos.mendoza@gmail.com | Cliente12345 |
| Cliente | — | Andes Market | lucia.paredes@gmail.com | Cliente12345 |

## Arquitectura

Arquitectura en capas: cada capa tiene una sola responsabilidad.

```
Petición HTTP
   │
   ▼
routes/        → define las URL y qué middlewares/controlador atienden cada una
middlewares/   → organización por slug, autenticación JWT, manejo de errores
controllers/   → lee la petición (body, params, query) y arma la respuesta HTTP
models/        → define los campos de cada entidad y sus validaciones
services/      → lógica de negocio y acceso a la base de datos (Supabase)
config/        → variables de entorno y cliente de Supabase
utils/         → utilidades compartidas (errores HTTP, validación, tokens, auditoría)
```

```
src/
├── app.js                  # configuración de Express
├── server.js               # levanta el servidor
├── config/                 # env.js, supabase.js
├── middlewares/            # auth.js, organization.js, errorHandler.js
├── routes/                 # index.js, organizationRoutes.js, customerRoutes.js, adminRoutes.js
├── models/                 # defineModel + Organization, Category, Seller, Product, Customer, Address, Payment...
├── controllers/            # auth, organization, catalog, customer, order (+ crud genérico)
├── services/               # auth, organization, category, seller, product, customer, order (+ crud genérico)
└── utils/                  # HttpError, asyncHandler, db, validate, tokens, audit
scripts/set-demo-passwords.js
requests.http               # colección de peticiones para probar la API
```

### Decisiones importantes

- **Multi-organización por URL:** toda ruta de una tienda empieza con `/api/orgs/:slug` (ej. `/api/orgs/falametro`). El middleware `loadOrganization` busca la organización y todas las consultas filtran por ella.
- **El token sabe a qué organización perteneces:** un admin de Andes Market no puede entrar al panel de Falametro (403).
- **Roles (tabla `roles`):** cada usuario del panel tiene un rol y cada ruta indica qué roles la pueden usar (middleware `authorize`).

  | Rol | Catálogo | Clientes | Pedidos |
  |---|---|---|---|
  | ADMIN | leer y escribir | leer | leer y cambiar estado |
  | CATALOG_MANAGER | leer y escribir | — | — |
  | ORDER_MANAGER | leer | leer | leer y cambiar estado |
  | CUSTOMER_SUPPORT | leer | leer | leer |
  | AUDITOR | leer | leer | leer |
- **Validaciones a nivel de modelo:** cada entidad tiene un modelo en `src/models` con sus reglas (obligatorio, tipo, largo, formato de DNI/RUC/correo, mínimos). El modelo descarta campos no permitidos (`id`, `status`, `created_id`…) y responde 400 con el error de cada campo:
  ```json
  { "error": "Datos de producto inválidos",
    "details": [{ "field": "price", "message": "debe ser mayor o igual a 0" }] }
  ```
- **Precios desde la base de datos:** al comprar, el cliente solo envía `product_id` y `quantity`; el precio y el total los calcula el servidor.
- **Borrado lógico:** `DELETE` no borra la fila, pone `status = 0`.
- **Auditoría:** `created_id` / `modified_id` guardan el admin que hizo el cambio; si lo hizo un cliente desde la tienda quedan en `NULL`.
- **Contraseñas con bcrypt** y **errores con códigos HTTP correctos** (400, 401, 403, 404, 409, 500) en un formato único: `{ "error": "mensaje" }`.

## Endpoints

### Públicos
| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/health` | Estado del servidor |
| GET | `/api/organizations` | Organizaciones activas |
| POST | `/api/auth/login` | Login de administrador |
| GET | `/api/orgs/:slug` | Datos de la tienda |
| GET | `/api/orgs/:slug/categories` | Categorías activas |
| GET | `/api/orgs/:slug/products?category_id=&search=` | Productos (con filtros) |
| GET | `/api/orgs/:slug/products/:id` | Detalle de un producto |
| POST | `/api/orgs/:slug/customers/register` | Registro de cliente |
| POST | `/api/orgs/:slug/customers/login` | Login de cliente |

### Cliente (token de cliente)
| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/orgs/:slug/me` | Mi perfil |
| GET / POST | `/api/orgs/:slug/me/addresses` | Mis direcciones |
| GET / POST | `/api/orgs/:slug/me/orders` | Mis pedidos / comprar |
| GET | `/api/orgs/:slug/me/orders/:id` | Detalle de mi pedido |
| POST | `/api/orgs/:slug/me/orders/:id/payments` | Pagar (simulado) |

### Panel (token de usuario de esa organización; permisos según su rol)
| Método | Ruta | Descripción |
|---|---|---|
| GET, POST, PUT, DELETE | `/api/orgs/:slug/admin/categories[/:id]` | CRUD de categorías |
| GET, POST, PUT, DELETE | `/api/orgs/:slug/admin/sellers[/:id]` | CRUD de vendedores |
| GET, POST, PUT, DELETE | `/api/orgs/:slug/admin/products[/:id]` | CRUD de productos |
| GET | `/api/orgs/:slug/admin/customers` | Clientes |
| GET | `/api/orgs/:slug/admin/orders[/:id]` | Pedidos y su detalle |
| POST | `/api/orgs/:slug/admin/orders/:id/status` | Cambiar estado (`SHIPPED`, `DELIVERED`, `CANCELLED`) |
| POST | `/api/organizations` | Registrar una organización (rol ADMIN) |

## Protocolo HTTP (demostración)

Abrir `requests.http` en VS Code con la extensión **REST Client** y enviar las peticiones en orden. Cubre:

- **Métodos:** GET (leer), POST (crear), PUT (actualizar), DELETE (borrar).
- **Cabeceras:** `Content-Type: application/json` y `Authorization: Bearer <token>`.
- **Códigos de estado:** 200 OK, 201 Created, 204 No Content, 400 Bad Request, 401 Unauthorized, 403 Forbidden, 404 Not Found, 409 Conflict.
- **Validación:** el cuerpo inválido devuelve 400 con el detalle por campo.
- **Sin estado (stateless):** el servidor no recuerda sesiones; cada petición lleva su token.
