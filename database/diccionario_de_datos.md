# Diccionario de datos — Falametro

Base de datos PostgreSQL (Supabase), multi-organización. 13 tablas.

**Convenciones:** PK = llave primaria · FK = llave foránea · FK\* = parte de una FK compuesta · UQ = único en toda la BD · UQo = único dentro de la organización.

Todas las tablas tienen los campos de auditoría `status`, `created`, `modified`, `created_id` y `modified_id` (estos dos últimos → `users.id`).

## 1. organizations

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

## 2. roles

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

## 3. users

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

## 4. categories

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

## 5. sellers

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

## 6. products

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

## 7. customers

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

## 8. addresses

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

## 9. orders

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

## 10. order_items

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

## 11. payments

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

## 12. order_statuses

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

## 13. order_tracking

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
