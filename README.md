<div align="center">

<!-- Logo de la universidad: guardar la imagen en docs/logo-lasalle.png -->
<img src="img/logo.png" alt="Universidad La Salle" width="180">

# UNIVERSIDAD LA SALLE

### Facultad de Ingenierías y Arquitectura
### Carrera Profesional de Ingeniería de Software

<br>

## INGENIERÍA WEB

**Semestre VII**

<br>

# FALAMETRO
### E-commerce multi-organización


<br>

**Docente:**
Richart Escobedo Quispe

<br>

**Integrantes:**

| Integrante | Usuario GitHub |
|:---:|:---:|
| Alex Rhoddo | Alex Rhoddo |
| Brunella Alor| Nella999 |
| Ashly Castillo | AshlyCastillo |
| Anthony Cervantes | Thxnysc |

<br>

**Arequipa — Perú**
**Octubre 2026**

</div>

---

## Índice

1. [Información del proyecto](#1-información-del-proyecto)
2. [Modelo de datos (DER)](#2-modelo-de-datos)
3. [Diccionario de datos (DD)](#3-diccionario-de-datos-dd)
4. [Backend](#4-backend)
5. [Commits por rama](#5-commits-por-rama)
6. [Capturas de la ejecución](#6-capturas-de-la-ejecución)
7. [Práctica: protocolo HTTP](#7-práctica-protocolo-http)
8. [Video](#8-video)

---

## 1. Información del proyecto

| | |
|---|---|
| **Título** | Falametro — E-commerce multi-organización |
| **Siglas** | FLM |
| **Tecnologías** | Node.js · Express · Supabase (PostgreSQL) · JWT · bcrypt |

### Participantes

| Integrante | Rama | Responsabilidad |
|---|---|---|
| Alex Rhoddo | `Alex` | Modelo de datos, DER, diccionario de datos y backup |
| Brunella Alor | `Brunella` | Estructura del backend, modelos con validaciones, autenticación y roles |
| Ashly Castillo  | `Ashly` | CRUD del catálogo, clientes y direcciones |
| Anthony Cervantes | `Anthony` | Pedidos, pagos, historial de estados y pruebas HTTP |

### Descripción

Falametro es una plataforma de comercio electrónico inspirada en Falabella. Es **multi-organización**: una misma aplicación sirve a varias tiendas (organizaciones), y cada una administra su propio catálogo, vendedores, clientes y pedidos sin ver los datos de las demás.

- **Clientes:** se registran en una tienda, navegan el catálogo, compran, pagan (Yape, Plin, tarjeta o transferencia, de forma simulada) y siguen el estado de su pedido.
- **Usuarios del panel:** según su rol (Administrador, Gestor de catálogo, Gestor de pedidos, Atención al cliente, Auditor) administran productos, categorías, vendedores y pedidos.
- **Marketplace:** cada producto pertenece a un vendedor (la tienda propia o un tercero).

---

## 2. Modelo de datos 

<img src="database/falametro_DER.png" alt="Modelo de datos de FalaMetro" width="800">

- 13 tablas en inglés con PK, FK y los campos de auditoría `status`, `created`, `modified`, `created_id` y `modified_id`.
- Al menos 5 registros por tabla.
- FK compuestas para que los datos de una organización no se mezclen con los de otra.
- Script: [`database/falametro_supabase.sql`](database/falametro_supabase.sql). Backup: [`database/backup/falametro_backup.sql`](database/backup/falametro_backup.sql)
---

## 3. Diccionario de datos (DD)

**Convenciones:** PK = llave primaria · FK = llave foránea · FK\* = parte de una FK compuesta · UQ = único en toda la BD · UQo = único dentro de la organización.

Todas las tablas tienen los campos de auditoría `status`, `created`, `modified`, `created_id` y `modified_id` (estos dos últimos → `users.id`). Haz clic en cada tabla para ver sus campos.

<details>
<summary><b>1. organizations</b></summary>

Empresas/tiendas que usan el sistema Es la raíz de todo: cada dato de negocio pertenece a una organización, directamente o a través de su tabla padre.

| Campo | Tipo | Llave | Nulo | Por defecto | Descripción |
|---|---|---|---|---|---|
| `id` | INT IDENTITY | PK | No |  | Identificador único (autoincremental) |
| `name` | VARCHAR(150) |  | No |  | Nombre |
| `ruc` | CHAR(11) | UQ | No |  | RUC (11 dígitos) |
| `slug` | VARCHAR(60) | UQ | No |  | Identificador en la URL (ej. falametro) |
| `email` | VARCHAR(100) |  | No |  | Correo electrónico |
| `phone` | VARCHAR(15) |  | Sí |  | Teléfono (admite +51) |
| `logo_url` | VARCHAR(255) |  | Sí |  | Ruta del logo |
| `status` | SMALLINT |  | No | 1 | 1 = activo, 0 = inactivo (borrado lógico) |
| `created` | TIMESTAMPTZ |  | No | NOW() | Fecha de creación |
| `modified` | TIMESTAMPTZ |  | No | NOW() | Fecha de última modificación |
| `created_id` | INT |  | Sí |  | Usuario que creó el registro |
| `modified_id` | INT |  | Sí |  | Usuario que modificó el registro |

</details>

<details>
<summary><b>2. roles</b></summary>

Perfiles de acceso de los usuarios del panel (componente de autenticación). Catálogo GLOBAL: los mismos roles en todas las organizaciones.

| Campo | Tipo | Llave | Nulo | Por defecto | Descripción |
|---|---|---|---|---|---|
| `id` | INT IDENTITY | PK | No |  | Identificador único (autoincremental) |
| `code` | VARCHAR(30) | UQ | No |  | Código del rol (ADMIN, CATALOG_MANAGER...) |
| `name` | VARCHAR(60) |  | No |  | Nombre |
| `description` | VARCHAR(255) |  | Sí |  | Descripción |
| `status` | SMALLINT |  | No | 1 | 1 = activo, 0 = inactivo (borrado lógico) |
| `created` | TIMESTAMPTZ |  | No | NOW() | Fecha de creación |
| `modified` | TIMESTAMPTZ |  | No | NOW() | Fecha de última modificación |
| `created_id` | INT |  | Sí |  | Usuario que creó el registro |
| `modified_id` | INT |  | Sí |  | Usuario que modificó el registro |

</details>

<details>
<summary><b>3. users</b></summary>

Usuarios del panel de cada organización (dueños de created_id/modified_id)

| Campo | Tipo | Llave | Nulo | Por defecto | Descripción |
|---|---|---|---|---|---|
| `id` | INT IDENTITY | PK | No |  | Identificador único (autoincremental) |
| `organization_id` | INT | FK | No |  | Organización a la que pertenece → `organizations.id` |
| `role_id` | INT | FK | No |  | Rol del usuario en el panel → `roles.id` |
| `username` | VARCHAR(50) | UQ | No |  | Nombre de usuario |
| `email` | VARCHAR(100) | UQ | No |  | Correo electrónico |
| `password_hash` | VARCHAR(255) |  | No |  | Contraseña cifrada con bcrypt |
| `full_name` | VARCHAR(100) |  | No |  | Nombre completo |
| `status` | SMALLINT |  | No | 1 | 1 = activo, 0 = inactivo (borrado lógico) |
| `created` | TIMESTAMPTZ |  | No | NOW() | Fecha de creación |
| `modified` | TIMESTAMPTZ |  | No | NOW() | Fecha de última modificación |
| `created_id` | INT | FK | Sí |  | Usuario que creó el registro |
| `modified_id` | INT | FK | Sí |  | Usuario que modificó el registro |

</details>

<details>
<summary><b>4. categories</b></summary>

Categorías de productos (cada organización define las suyas)

| Campo | Tipo | Llave | Nulo | Por defecto | Descripción |
|---|---|---|---|---|---|
| `id` | INT IDENTITY | PK | No |  | Identificador único (autoincremental) |
| `organization_id` | INT | FK | No |  | Organización a la que pertenece → `organizations.id` |
| `name` | VARCHAR(80) | UQo | No |  | Nombre |
| `description` | VARCHAR(255) |  | Sí |  | Descripción |
| `status` | SMALLINT |  | No | 1 | 1 = activo, 0 = inactivo (borrado lógico) |
| `created` | TIMESTAMPTZ |  | No | NOW() | Fecha de creación |
| `modified` | TIMESTAMPTZ |  | No | NOW() | Fecha de última modificación |
| `created_id` | INT | FK | Sí |  | Usuario que creó el registro |
| `modified_id` | INT | FK | Sí |  | Usuario que modificó el registro |

</details>

<details>
<summary><b>5. sellers</b></summary>

Vendedores del marketplace de cada organización

| Campo | Tipo | Llave | Nulo | Por defecto | Descripción |
|---|---|---|---|---|---|
| `id` | INT IDENTITY | PK | No |  | Identificador único (autoincremental) |
| `organization_id` | INT | FK | No |  | Organización a la que pertenece → `organizations.id` |
| `business_name` | VARCHAR(150) |  | No |  | Razón social |
| `ruc` | CHAR(11) | UQo | No |  | RUC (11 dígitos) |
| `email` | VARCHAR(100) | UQo | No |  | Correo electrónico |
| `phone` | VARCHAR(15) |  | Sí |  | Teléfono (admite +51) |
| `status` | SMALLINT |  | No | 1 | 1 = activo, 0 = inactivo (borrado lógico) |
| `created` | TIMESTAMPTZ |  | No | NOW() | Fecha de creación |
| `modified` | TIMESTAMPTZ |  | No | NOW() | Fecha de última modificación |
| `created_id` | INT | FK | Sí |  | Usuario que creó el registro |
| `modified_id` | INT | FK | Sí |  | Usuario que modificó el registro |

</details>

<details>
<summary><b>6. products</b></summary>

Catálogo

| Campo | Tipo | Llave | Nulo | Por defecto | Descripción |
|---|---|---|---|---|---|
| `id` | INT IDENTITY | PK | No |  | Identificador único (autoincremental) |
| `organization_id` | INT | FK\* | No |  | Organización a la que pertenece → `categories.organization_id` |
| `category_id` | INT | FK\* | No |  | Categoría del producto → `categories.id` |
| `seller_id` | INT | FK\* | No |  | Vendedor del producto → `sellers.id` |
| `name` | VARCHAR(150) |  | No |  | Nombre |
| `brand` | VARCHAR(80) |  | No |  | Marca |
| `price` | DECIMAL(10,2) |  | No |  | Precio de venta (S/) |
| `stock` | INT |  | No | 0 | Unidades disponibles |
| `description` | TEXT |  | Sí |  | Descripción |
| `image_url` | VARCHAR(255) |  | Sí |  | Ruta de la imagen |
| `status` | SMALLINT |  | No | 1 | 1 = activo, 0 = inactivo (borrado lógico) |
| `created` | TIMESTAMPTZ |  | No | NOW() | Fecha de creación |
| `modified` | TIMESTAMPTZ |  | No | NOW() | Fecha de última modificación |
| `created_id` | INT | FK | Sí |  | Usuario que creó el registro |
| `modified_id` | INT | FK | Sí |  | Usuario que modificó el registro |

</details>

<details>
<summary><b>7. customers</b></summary>

Clientes que compran en cada organización

| Campo | Tipo | Llave | Nulo | Por defecto | Descripción |
|---|---|---|---|---|---|
| `id` | INT IDENTITY | PK | No |  | Identificador único (autoincremental) |
| `organization_id` | INT | FK | No |  | Organización a la que pertenece → `organizations.id` |
| `first_name` | VARCHAR(80) |  | No |  | Nombres |
| `last_name` | VARCHAR(80) |  | No |  | Apellidos |
| `document_number` | CHAR(8) | UQo | No |  | DNI (8 dígitos) |
| `phone` | VARCHAR(15) |  | Sí |  | Teléfono (admite +51) |
| `email` | VARCHAR(100) | UQo | No |  | Correo electrónico |
| `password_hash` | VARCHAR(255) |  | No |  | Contraseña cifrada con bcrypt |
| `status` | SMALLINT |  | No | 1 | 1 = activo, 0 = inactivo (borrado lógico) |
| `created` | TIMESTAMPTZ |  | No | NOW() | Fecha de creación |
| `modified` | TIMESTAMPTZ |  | No | NOW() | Fecha de última modificación |
| `created_id` | INT | FK | Sí |  | Usuario que creó el registro |
| `modified_id` | INT | FK | Sí |  | Usuario que modificó el registro |

</details>

<details>
<summary><b>8. addresses</b></summary>

Direcciones de envío (un cliente puede tener varias) Hereda la organización de su cliente

| Campo | Tipo | Llave | Nulo | Por defecto | Descripción |
|---|---|---|---|---|---|
| `id` | INT IDENTITY | PK | No |  | Identificador único (autoincremental) |
| `customer_id` | INT | FK | No |  | Cliente → `customers.id` |
| `label` | VARCHAR(50) |  | No |  | Etiqueta (Casa, Trabajo...) |
| `street` | VARCHAR(200) |  | No |  | Calle y número |
| `district` | VARCHAR(80) |  | No |  | Distrito |
| `city` | VARCHAR(80) |  | No |  | Ciudad |
| `reference` | VARCHAR(255) |  | Sí |  | Referencia para el courier |
| `is_default` | BOOLEAN |  | No | FALSE | Dirección principal del cliente |
| `status` | SMALLINT |  | No | 1 | 1 = activo, 0 = inactivo (borrado lógico) |
| `created` | TIMESTAMPTZ |  | No | NOW() | Fecha de creación |
| `modified` | TIMESTAMPTZ |  | No | NOW() | Fecha de última modificación |
| `created_id` | INT | FK | Sí |  | Usuario que creó el registro |
| `modified_id` | INT | FK | Sí |  | Usuario que modificó el registro |

</details>

<details>
<summary><b>9. orders</b></summary>

Cabecera del pedido (antes PEDIDO) Hereda la organización de su cliente (customers -> addresses -> orders)

| Campo | Tipo | Llave | Nulo | Por defecto | Descripción |
|---|---|---|---|---|---|
| `id` | INT IDENTITY | PK | No |  | Identificador único (autoincremental) |
| `customer_id` | INT | FK\* | No |  | Cliente → `addresses.customer_id` |
| `address_id` | INT | FK\* | No |  | Dirección de envío → `addresses.id` |
| `order_date` | TIMESTAMPTZ |  | No | NOW() | Fecha y hora del pedido |
| `total` | DECIMAL(10,2) |  | No | 0 | Total del pedido (S/) |
| `status` | SMALLINT |  | No | 1 | 1 = activo, 0 = inactivo (borrado lógico) |
| `created` | TIMESTAMPTZ |  | No | NOW() | Fecha de creación |
| `modified` | TIMESTAMPTZ |  | No | NOW() | Fecha de última modificación |
| `created_id` | INT | FK | Sí |  | Usuario que creó el registro |
| `modified_id` | INT | FK | Sí |  | Usuario que modificó el registro |

</details>

<details>
<summary><b>10. order_items</b></summary>

Productos dentro de cada pedido (antes PRODUCTO_PEDIDO)

| Campo | Tipo | Llave | Nulo | Por defecto | Descripción |
|---|---|---|---|---|---|
| `id` | INT IDENTITY | PK | No |  | Identificador único (autoincremental) |
| `order_id` | INT | FK | No |  | Pedido → `orders.id` |
| `product_id` | INT | FK | No |  | Producto → `products.id` |
| `quantity` | INT |  | No |  | Cantidad comprada |
| `unit_price` | DECIMAL(10,2) |  | No |  | Precio unitario al momento de la compra |
| `status` | SMALLINT |  | No | 1 | 1 = activo, 0 = inactivo (borrado lógico) |
| `created` | TIMESTAMPTZ |  | No | NOW() | Fecha de creación |
| `modified` | TIMESTAMPTZ |  | No | NOW() | Fecha de última modificación |
| `created_id` | INT | FK | Sí |  | Usuario que creó el registro |
| `modified_id` | INT | FK | Sí |  | Usuario que modificó el registro |

</details>

<details>
<summary><b>11. payments</b></summary>

Pagos de cada pedido (un pedido puede tener intentos fallidos)

| Campo | Tipo | Llave | Nulo | Por defecto | Descripción |
|---|---|---|---|---|---|
| `id` | INT IDENTITY | PK | No |  | Identificador único (autoincremental) |
| `order_id` | INT | FK | No |  | Pedido → `orders.id` |
| `method` | VARCHAR(20) |  | No |  | Método de pago (CARD, YAPE, PLIN, TRANSFER) |
| `amount` | DECIMAL(10,2) |  | No |  | Monto pagado (S/) |
| `transaction_code` | VARCHAR(50) |  | Sí |  | Código de operación |
| `result` | VARCHAR(20) |  | No |  | Resultado (APPROVED, REJECTED) |
| `paid_at` | TIMESTAMPTZ |  | No | NOW() | Fecha y hora del pago |
| `status` | SMALLINT |  | No | 1 | 1 = activo, 0 = inactivo (borrado lógico) |
| `created` | TIMESTAMPTZ |  | No | NOW() | Fecha de creación |
| `modified` | TIMESTAMPTZ |  | No | NOW() | Fecha de última modificación |
| `created_id` | INT | FK | Sí |  | Usuario que creó el registro |
| `modified_id` | INT | FK | Sí |  | Usuario que modificó el registro |

</details>

<details>
<summary><b>12. order_statuses</b></summary>

Catálogo GLOBAL de estados del pedido (antes FLUJO) Compartido por todas las organizaciones: el flujo de un pedido es el mismo

| Campo | Tipo | Llave | Nulo | Por defecto | Descripción |
|---|---|---|---|---|---|
| `id` | INT IDENTITY | PK | No |  | Identificador único (autoincremental) |
| `code` | VARCHAR(20) | UQ | No |  | Código del estado (PENDING, PAID...) |
| `name` | VARCHAR(50) |  | No |  | Nombre |
| `description` | VARCHAR(255) |  | Sí |  | Descripción |
| `status` | SMALLINT |  | No | 1 | 1 = activo, 0 = inactivo (borrado lógico) |
| `created` | TIMESTAMPTZ |  | No | NOW() | Fecha de creación |
| `modified` | TIMESTAMPTZ |  | No | NOW() | Fecha de última modificación |
| `created_id` | INT | FK | Sí |  | Usuario que creó el registro |
| `modified_id` | INT | FK | Sí |  | Usuario que modificó el registro |

</details>

<details>
<summary><b>13. order_tracking</b></summary>

Historial de estados de cada pedido (antes DETALLE_PEDIDO)

| Campo | Tipo | Llave | Nulo | Por defecto | Descripción |
|---|---|---|---|---|---|
| `id` | INT IDENTITY | PK | No |  | Identificador único (autoincremental) |
| `order_id` | INT | FK | No |  | Pedido → `orders.id` |
| `order_status_id` | INT | FK | No |  | Estado alcanzado → `order_statuses.id` |
| `changed_at` | TIMESTAMPTZ |  | No | NOW() | Fecha y hora del cambio de estado |
| `notes` | VARCHAR(255) |  | Sí |  | Observaciones |
| `status` | SMALLINT |  | No | 1 | 1 = activo, 0 = inactivo (borrado lógico) |
| `created` | TIMESTAMPTZ |  | No | NOW() | Fecha de creación |
| `modified` | TIMESTAMPTZ |  | No | NOW() | Fecha de última modificación |
| `created_id` | INT | FK | Sí |  | Usuario que creó el registro |
| `modified_id` | INT | FK | Sí |  | Usuario que modificó el registro |

</details>

---

## 4. Backend

API REST hecha con **Node.js + Express**, conectada a **Supabase (PostgreSQL)**. Usa una **arquitectura en capas**: cada capa tiene una sola responsabilidad.

```
Petición HTTP
   │
   ▼
routes/        → define las URL y qué middlewares/controlador atienden cada una
middlewares/   → organización por slug, autenticación JWT, permisos por rol, errores
controllers/   → lee la petición y arma la respuesta HTTP
models/        → campos de cada entidad y sus validaciones
services/      → lógica de negocio y acceso a la base de datos
config/        → variables de entorno y cliente de Supabase
```

**Componentes principales**

- **Multi-organización:** cada tienda tiene sus rutas (`/api/orgs/falametro/...`) y solo ve sus datos.
- **Autenticación JWT y roles:** el login devuelve un token; cada ruta del panel indica qué roles pueden usarla (ADMIN, CATALOG_MANAGER, ORDER_MANAGER, CUSTOMER_SUPPORT, AUDITOR).
- **Validaciones a nivel de modelo:** cada entidad tiene un modelo en `src/models` que valida tipos, obligatorios, largos y formatos (DNI, RUC, correo) y responde 400 con el error de cada campo.
- **CRUD con borrado lógico:** categorías, vendedores y productos; `DELETE` pone `status = 0`.
- **Pedidos y pagos:** el servidor calcula precios y totales, descuenta stock y controla el flujo PENDING → PAID → SHIPPED → DELIVERED.

**Ejecución**

```bash
cd backend
npm install
cp .env.example .env      # completar SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY y JWT_SECRET
npm run demo-passwords    # solo la primera vez
npm run dev               # http://localhost:3000/api
```

**Frontend** (HTML, CSS y JavaScript sin frameworks, en `backend/public/`; lo sirve el mismo Express):

- Tienda: http://localhost:3000 — catálogo por organización, búsqueda y categorías, registro/login de clientes, carrito, direcciones, pedido, pago simulado y seguimiento.
- Panel: http://localhost:3000/admin.html — login de usuarios del panel; CRUD de productos, categorías y vendedores (con reactivación), pedidos con cambio de estado y clientes. Cada sección respeta el rol del usuario.

Endpoints, cuentas de prueba y detalle de la arquitectura en [`backend/README.md`](backend/README.md).

---

## 5. Commits por rama

Cada integrante trabajó en su propia rama. Estos son los commits importantes del proyecto:

| # | Commit | Autor | Rama | Descripción |
|---|---|---|---|---|
| 1 | `f699fa9` | Alex Rhoddo | Alex | Script del modelo de datos para Supabase |
| 2 | `d83432e` | Alex Rhoddo | Alex | Diagrama entidad-relación y diccionario de datos |
| 3 | `fd78d5b` | Alex Rhoddo | Alex | Backup de la base de datos |
| 4 | `99fd6e1` | Nella999 | Brunella | Estructura del backend (Express + Supabase) |
| 5 | `d2d5921` | Nella999 | Brunella | Modelos con validaciones a nivel de entidad |
| 6 | `98fd49c` | Nella999 | Brunella | Middlewares (autenticación JWT, roles, organización) y rutas |
| 7 | `1c8e690` | AshlyCastillo | Ashly | CRUD de categorías, productos y vendedores |
| 8 | `d75fc5c` | AshlyCastillo | Ashly | Gestión de clientes, perfiles y direcciones |
| 9 | `23c4884` | Thxnysc | Anthony | Pedidos, pagos e historial de estados |
| 10 | `5f42c5e` | Thxnysc | Anthony | Colección de peticiones HTTP y guía del backend |



---



## 6. Capturas de la ejecución

A continuación, se presentan las evidencias del funcionamiento del sistema FalaMetro, incluyendo la conexión con la base de datos, la ejecución del servidor, la autenticación de usuarios, el registro de pedidos y las validaciones de seguridad.

### 6.1. Tablas en Supabase

Se muestra la estructura de las tablas implementadas en Supabase, utilizadas para almacenar y gestionar la información del sistema.

![Tablas en Supabase](img/tablassupabase.jpeg)

### 6.2. Servidor en ejecución (`npm run dev`)

Evidencia del servidor backend ejecutándose mediante Node.js y Express, preparado para recibir solicitudes HTTP.

![Servidor en ejecución](img/servidorcorriendo.jpeg)

### 6.3. Inicio de sesión (200 OK + token)

Se muestra una prueba de autenticación exitosa, donde el sistema responde con el código HTTP `200 OK` y genera un token para el usuario autenticado.

![Inicio de sesión](img/logindeusuario.jpeg)

### 6.4. Creación de un pedido (201 Created)

Evidencia del registro exitoso de un pedido, donde la API responde con el código HTTP `201 Created`, confirmando la creación del recurso.

![Creación de pedido](img/creacionpedido.jpeg)

### 6.5. Validación del modelo (400 Bad Request)

Se presenta una prueba de validación de datos, en la que el sistema rechaza una solicitud incorrecta y devuelve el código HTTP `400 Bad Request`.

![Validación del modelo](img/validacionmodelo.jpeg)

### 6.6. Acceso no autorizado entre comercios (403 Forbidden)

Se realiza una prueba de seguridad en la que el administrador de FalaMetro intenta acceder al panel de Andrés Market.

El sistema rechaza la solicitud y responde con el código HTTP `403 Forbidden`, evidenciando el control de acceso y la protección de los recursos entre diferentes comercios.

![Acceso denegado al panel de Andrés Market](img/accesoinvalido.jpeg)

---


## 7. Práctica: protocolo HTTP

Demostración de la comunicación **cliente ↔ servidor** mediante HTTP (puerto 80 en producción; 3000 en desarrollo):

```
CLIENTE (REST Client / navegador)  ──── petición HTTP ────►  SERVIDOR (API Express)
                                   ◄─── respuesta JSON ────
```

- **Métodos:** GET (leer), POST (crear), PUT (actualizar), DELETE (borrar).
- **Cabeceras:** `Content-Type: application/json` y `Authorization: Bearer <token>`.
- **Códigos de estado:** 200 OK, 201 Created, 204 No Content, 400 Bad Request, 401 Unauthorized, 403 Forbidden, 404 Not Found, 409 Conflict.
- **Sin estado (stateless):** el servidor no guarda sesiones; cada petición lleva su token.

Colección de 33 peticiones para probarlo con la extensión REST Client de VS Code: [`backend/requests.http`](backend/requests.http)

---

## 8. Video

▶️ **[Ver el video en YouTube](https://youtu.be/q_mi24OGxJU)**
