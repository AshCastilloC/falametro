-- =====================================================================
--  FALAMETRO - E-commerce (marketplace) MULTI-ORGANIZACIÓN
--  Motor: PostgreSQL 15+ (Supabase)
--  Una misma base de datos sirve a varias organizaciones (tiendas):
--  cada una tiene sus propios usuarios, categorías, vendedores,
--  productos, clientes y pedidos, sin mezclarse con las demás.
--  Curso: Ingeniería Web - VII semestre
--  Cómo usarlo: Supabase > SQL Editor > New query > pegar todo > Run
-- =====================================================================
--  Campos de auditoría en TODAS las tablas:
--    status      : 1 = activo, 0 = inactivo (borrado lógico)
--    created     : fecha/hora de creación del registro
--    modified    : fecha/hora de la última modificación (se actualiza sola por trigger)
--    created_id  : usuario (users.id) que creó el registro
--    modified_id : usuario (users.id) que modificó el registro
-- =====================================================================

-- Limpieza: permite volver a ejecutar el script desde cero
DROP TABLE IF EXISTS order_tracking, order_statuses, payments, order_items, orders,
                     addresses, customers, products, sellers, categories, users,
                     roles, organizations CASCADE;
DROP FUNCTION IF EXISTS set_modified() CASCADE;
DROP FUNCTION IF EXISTS check_item_organization() CASCADE;

-- Función que actualiza "modified" en cada UPDATE
-- (reemplaza al ON UPDATE CURRENT_TIMESTAMP de MySQL)
CREATE FUNCTION set_modified() RETURNS TRIGGER AS $$
BEGIN
    NEW.modified = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------------
-- 1. organizations : empresas/tiendas que usan el sistema
--    Es la raíz de todo: cada dato de negocio pertenece a una organización,
--    directamente o a través de su tabla padre.
-- ---------------------------------------------------------------------
CREATE TABLE organizations (
    id              INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name            VARCHAR(150) NOT NULL,
    ruc             CHAR(11)     NOT NULL UNIQUE,
    slug            VARCHAR(60)  NOT NULL UNIQUE,   -- identificador en la URL: /falametro, /andes-market
    email           VARCHAR(100) NOT NULL,
    phone           VARCHAR(15)  NULL,
    logo_url        VARCHAR(255) NULL,
    status          SMALLINT     NOT NULL DEFAULT 1,
    created         TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    modified        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    created_id      INT          NULL,             -- FK a users: se agrega luego de crear users
    modified_id     INT          NULL
);

-- ---------------------------------------------------------------------
-- 2. roles : perfiles de acceso de los usuarios del panel (componente de
--    autenticación). Catálogo GLOBAL: los mismos roles en todas las organizaciones.
-- ---------------------------------------------------------------------
CREATE TABLE roles (
    id              INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code            VARCHAR(30)  NOT NULL UNIQUE,   -- ADMIN, CATALOG_MANAGER, ...
    name            VARCHAR(60)  NOT NULL,
    description     VARCHAR(255) NULL,
    status          SMALLINT     NOT NULL DEFAULT 1,
    created         TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    modified        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    created_id      INT          NULL,             -- FK a users: se agrega luego de crear users
    modified_id     INT          NULL
);

-- ---------------------------------------------------------------------
-- 3. users : usuarios del panel de cada organización (dueños de created_id/modified_id)
-- ---------------------------------------------------------------------
CREATE TABLE users (
    id              INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    organization_id INT          NOT NULL,
    role_id         INT          NOT NULL,          -- qué puede hacer en el panel
    username        VARCHAR(50)  NOT NULL UNIQUE,
    email           VARCHAR(100) NOT NULL UNIQUE,
    password_hash   VARCHAR(255) NOT NULL,
    full_name       VARCHAR(100) NOT NULL,
    status          SMALLINT     NOT NULL DEFAULT 1,
    created         TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    modified        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    created_id      INT          NULL,
    modified_id     INT          NULL,
    CONSTRAINT fk_users_organization FOREIGN KEY (organization_id) REFERENCES organizations(id),
    CONSTRAINT fk_users_role         FOREIGN KEY (role_id)         REFERENCES roles(id),
    CONSTRAINT fk_users_created  FOREIGN KEY (created_id)  REFERENCES users(id),
    CONSTRAINT fk_users_modified FOREIGN KEY (modified_id) REFERENCES users(id)
);

-- organizations/roles y users se referencian mutuamente (auditoría), por eso
-- sus FK de auditoría se agregan después de crear users
ALTER TABLE organizations
    ADD CONSTRAINT fk_organizations_created  FOREIGN KEY (created_id)  REFERENCES users(id),
    ADD CONSTRAINT fk_organizations_modified FOREIGN KEY (modified_id) REFERENCES users(id);
ALTER TABLE roles
    ADD CONSTRAINT fk_roles_created  FOREIGN KEY (created_id)  REFERENCES users(id),
    ADD CONSTRAINT fk_roles_modified FOREIGN KEY (modified_id) REFERENCES users(id);

-- ---------------------------------------------------------------------
-- 4. categories : categorías de productos (cada organización define las suyas)
-- ---------------------------------------------------------------------
CREATE TABLE categories (
    id              INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    organization_id INT          NOT NULL,
    name            VARCHAR(80)  NOT NULL,
    description     VARCHAR(255) NULL,
    status          SMALLINT     NOT NULL DEFAULT 1,
    created         TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    modified        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    created_id      INT          NULL,
    modified_id     INT          NULL,
    CONSTRAINT fk_categories_created  FOREIGN KEY (created_id)  REFERENCES users(id),
    CONSTRAINT fk_categories_modified FOREIGN KEY (modified_id) REFERENCES users(id),
    CONSTRAINT fk_categories_organization FOREIGN KEY (organization_id) REFERENCES organizations(id),
    CONSTRAINT uq_categories_org_name UNIQUE (organization_id, name),  -- único dentro de cada tienda
    CONSTRAINT uq_categories_id_org   UNIQUE (id, organization_id)     -- para la FK compuesta de products
);

-- ---------------------------------------------------------------------
-- 5. sellers : vendedores del marketplace de cada organización
-- ---------------------------------------------------------------------
CREATE TABLE sellers (
    id              INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    organization_id INT          NOT NULL,
    business_name   VARCHAR(150) NOT NULL,
    ruc             CHAR(11)     NOT NULL,
    email           VARCHAR(100) NOT NULL,
    phone           VARCHAR(15)  NULL,
    status          SMALLINT     NOT NULL DEFAULT 1,
    created         TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    modified        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    created_id      INT          NULL,
    modified_id     INT          NULL,
    CONSTRAINT fk_sellers_created  FOREIGN KEY (created_id)  REFERENCES users(id),
    CONSTRAINT fk_sellers_modified FOREIGN KEY (modified_id) REFERENCES users(id),
    CONSTRAINT fk_sellers_organization FOREIGN KEY (organization_id) REFERENCES organizations(id),
    -- un mismo vendedor (RUC) puede vender en varias organizaciones
    CONSTRAINT uq_sellers_org_ruc   UNIQUE (organization_id, ruc),
    CONSTRAINT uq_sellers_org_email UNIQUE (organization_id, email),
    CONSTRAINT uq_sellers_id_org    UNIQUE (id, organization_id)       -- para la FK compuesta de products
);

-- ---------------------------------------------------------------------
-- 6. products : catálogo
-- ---------------------------------------------------------------------
CREATE TABLE products (
    id              INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    organization_id INT           NOT NULL,         -- validado vía FK compuestas
    category_id     INT           NOT NULL,
    seller_id       INT           NOT NULL,
    name            VARCHAR(150)  NOT NULL,
    brand           VARCHAR(80)   NOT NULL,
    price           DECIMAL(10,2) NOT NULL,
    stock           INT           NOT NULL DEFAULT 0,
    description     TEXT          NULL,
    image_url       VARCHAR(255)  NULL,
    status          SMALLINT      NOT NULL DEFAULT 1,
    created         TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    modified        TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    created_id      INT           NULL,
    modified_id     INT           NULL,
    -- FK compuestas: la categoría y el vendedor deben ser de la MISMA organización
    -- que el producto. Igual que en orders, no hace falta una FK directa a
    -- organizations: organization_id ya queda validado a través de categories.
    CONSTRAINT fk_products_category FOREIGN KEY (category_id, organization_id)
                                    REFERENCES categories(id, organization_id),
    CONSTRAINT fk_products_seller   FOREIGN KEY (seller_id, organization_id)
                                    REFERENCES sellers(id, organization_id),
    CONSTRAINT fk_products_created  FOREIGN KEY (created_id)  REFERENCES users(id),
    CONSTRAINT fk_products_modified FOREIGN KEY (modified_id) REFERENCES users(id),
    CONSTRAINT chk_products_price CHECK (price >= 0),
    CONSTRAINT chk_products_stock CHECK (stock >= 0)
);

-- ---------------------------------------------------------------------
-- 7. customers : clientes que compran en cada organización
-- ---------------------------------------------------------------------
CREATE TABLE customers (
    id              INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    organization_id INT          NOT NULL,
    first_name      VARCHAR(80)  NOT NULL,
    last_name       VARCHAR(80)  NOT NULL,
    document_number CHAR(8)      NOT NULL,          -- DNI (texto: puede empezar en 0)
    phone           VARCHAR(15)  NULL,              -- texto: admite +51
    email           VARCHAR(100) NOT NULL,
    password_hash   VARCHAR(255) NOT NULL,          -- login del cliente en la tienda
    status          SMALLINT     NOT NULL DEFAULT 1,
    created         TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    modified        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    created_id      INT          NULL,
    modified_id     INT          NULL,
    CONSTRAINT fk_customers_created  FOREIGN KEY (created_id)  REFERENCES users(id),
    CONSTRAINT fk_customers_modified FOREIGN KEY (modified_id) REFERENCES users(id),
    CONSTRAINT fk_customers_organization FOREIGN KEY (organization_id) REFERENCES organizations(id),
    -- una misma persona puede registrarse en dos tiendas distintas
    CONSTRAINT uq_customers_org_document UNIQUE (organization_id, document_number),
    CONSTRAINT uq_customers_org_email    UNIQUE (organization_id, email)
);

-- ---------------------------------------------------------------------
-- 8. addresses : direcciones de envío (un cliente puede tener varias)
--    Hereda la organización de su cliente
-- ---------------------------------------------------------------------
CREATE TABLE addresses (
    id              INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    customer_id     INT          NOT NULL,
    label           VARCHAR(50)  NOT NULL,          -- Casa, Trabajo, etc.
    street          VARCHAR(200) NOT NULL,
    district        VARCHAR(80)  NOT NULL,
    city            VARCHAR(80)  NOT NULL,
    reference       VARCHAR(255) NULL,
    is_default      BOOLEAN      NOT NULL DEFAULT FALSE,
    status          SMALLINT     NOT NULL DEFAULT 1,
    created         TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    modified        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    created_id      INT          NULL,
    modified_id     INT          NULL,
    CONSTRAINT fk_addresses_customer FOREIGN KEY (customer_id) REFERENCES customers(id),
    CONSTRAINT fk_addresses_created  FOREIGN KEY (created_id)  REFERENCES users(id),
    CONSTRAINT fk_addresses_modified FOREIGN KEY (modified_id) REFERENCES users(id),
    -- necesario para la FK compuesta de orders (dirección + dueño de la dirección)
    CONSTRAINT uq_addresses_id_customer UNIQUE (id, customer_id)
);

-- ---------------------------------------------------------------------
-- 9. orders : cabecera del pedido (antes PEDIDO)
--    Hereda la organización de su cliente (customers -> addresses -> orders)
-- ---------------------------------------------------------------------
CREATE TABLE orders (
    id              INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    customer_id     INT           NOT NULL,         -- validado vía FK compuesta
    address_id      INT           NOT NULL,         -- dirección a la que se envía
    order_date      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    total           DECIMAL(10,2) NOT NULL DEFAULT 0,
    status          SMALLINT      NOT NULL DEFAULT 1,
    created         TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    modified        TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    created_id      INT           NULL,
    modified_id     INT           NULL,
    -- FK compuesta: el pedido se relaciona con customers A TRAVÉS de addresses.
    -- (address_id, customer_id) debe existir en addresses, así que la dirección siempre
    -- es del mismo cliente del pedido. No hace falta una FK directa a customers: el
    -- customer_id ya queda validado porque addresses.customer_id apunta a customers.
    -- customer_id se guarda en orders solo para consultar rápido los pedidos de un cliente.
    CONSTRAINT fk_orders_address  FOREIGN KEY (address_id, customer_id)
                                  REFERENCES addresses(id, customer_id),
    CONSTRAINT fk_orders_created  FOREIGN KEY (created_id)  REFERENCES users(id),
    CONSTRAINT fk_orders_modified FOREIGN KEY (modified_id) REFERENCES users(id)
);

-- ---------------------------------------------------------------------
-- 10. order_items : productos dentro de cada pedido (antes PRODUCTO_PEDIDO)
-- ---------------------------------------------------------------------
CREATE TABLE order_items (
    id              INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id        INT           NOT NULL,
    product_id      INT           NOT NULL,
    quantity        INT           NOT NULL,
    unit_price      DECIMAL(10,2) NOT NULL,          -- precio al momento de la compra
    status          SMALLINT      NOT NULL DEFAULT 1,
    created         TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    modified        TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    created_id      INT           NULL,
    modified_id     INT           NULL,
    CONSTRAINT fk_items_order    FOREIGN KEY (order_id)    REFERENCES orders(id),
    CONSTRAINT fk_items_product  FOREIGN KEY (product_id)  REFERENCES products(id),
    CONSTRAINT fk_items_created  FOREIGN KEY (created_id)  REFERENCES users(id),
    CONSTRAINT fk_items_modified FOREIGN KEY (modified_id) REFERENCES users(id),
    CONSTRAINT uq_items_order_product UNIQUE (order_id, product_id),
    CONSTRAINT chk_items_quantity CHECK (quantity > 0)
);

-- Regla multi-organización: un pedido solo puede llevar productos de la
-- misma organización que su cliente. Cruza dos caminos distintos
-- (orders -> customers y products), así que no alcanza con una FK y se
-- valida con un trigger.
CREATE FUNCTION check_item_organization() RETURNS TRIGGER AS $$
BEGIN
    IF (SELECT p.organization_id FROM products p WHERE p.id = NEW.product_id)
       IS DISTINCT FROM
       (SELECT c.organization_id FROM orders o
          JOIN customers c ON c.id = o.customer_id
         WHERE o.id = NEW.order_id) THEN
        RAISE EXCEPTION 'El producto % no pertenece a la organización del pedido %',
                        NEW.product_id, NEW.order_id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_items_same_organization
    BEFORE INSERT OR UPDATE ON order_items
    FOR EACH ROW EXECUTE FUNCTION check_item_organization();

-- ---------------------------------------------------------------------
-- 11. payments : pagos de cada pedido (un pedido puede tener intentos fallidos)
-- ---------------------------------------------------------------------
CREATE TABLE payments (
    id               INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id         INT           NOT NULL,
    method           VARCHAR(20)   NOT NULL,        -- CARD, YAPE, PLIN, TRANSFER
    amount           DECIMAL(10,2) NOT NULL,
    transaction_code VARCHAR(50)   NULL,            -- código que devuelve la pasarela
    result           VARCHAR(20)   NOT NULL,        -- APPROVED, REJECTED
    paid_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    status           SMALLINT      NOT NULL DEFAULT 1,
    created          TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    modified         TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    created_id       INT           NULL,
    modified_id      INT           NULL,
    CONSTRAINT fk_payments_order    FOREIGN KEY (order_id)    REFERENCES orders(id),
    CONSTRAINT fk_payments_created  FOREIGN KEY (created_id)  REFERENCES users(id),
    CONSTRAINT fk_payments_modified FOREIGN KEY (modified_id) REFERENCES users(id),
    CONSTRAINT chk_payments_method CHECK (method IN ('CARD','YAPE','PLIN','TRANSFER')),
    CONSTRAINT chk_payments_result CHECK (result IN ('APPROVED','REJECTED')),
    CONSTRAINT chk_payments_amount CHECK (amount > 0)
);

-- ---------------------------------------------------------------------
-- 12. order_statuses : catálogo GLOBAL de estados del pedido (antes FLUJO)
--     Compartido por todas las organizaciones: el flujo de un pedido es el mismo
-- ---------------------------------------------------------------------
CREATE TABLE order_statuses (
    id              INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code            VARCHAR(20)  NOT NULL UNIQUE,
    name            VARCHAR(50)  NOT NULL,
    description     VARCHAR(255) NULL,
    status          SMALLINT     NOT NULL DEFAULT 1,
    created         TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    modified        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    created_id      INT          NULL,
    modified_id     INT          NULL,
    CONSTRAINT fk_ostatuses_created  FOREIGN KEY (created_id)  REFERENCES users(id),
    CONSTRAINT fk_ostatuses_modified FOREIGN KEY (modified_id) REFERENCES users(id)
);

-- ---------------------------------------------------------------------
-- 13. order_tracking : historial de estados de cada pedido (antes DETALLE_PEDIDO)
-- ---------------------------------------------------------------------
CREATE TABLE order_tracking (
    id              INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id        INT          NOT NULL,
    order_status_id INT          NOT NULL,
    changed_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    notes           VARCHAR(255) NULL,
    status          SMALLINT     NOT NULL DEFAULT 1,
    created         TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    modified        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    created_id      INT          NULL,
    modified_id     INT          NULL,
    CONSTRAINT fk_tracking_order    FOREIGN KEY (order_id)        REFERENCES orders(id),
    CONSTRAINT fk_tracking_status   FOREIGN KEY (order_status_id) REFERENCES order_statuses(id),
    CONSTRAINT fk_tracking_created  FOREIGN KEY (created_id)      REFERENCES users(id),
    CONSTRAINT fk_tracking_modified FOREIGN KEY (modified_id)     REFERENCES users(id)
);

-- ---------------------------------------------------------------------
-- Triggers: "modified" se actualiza solo en cada UPDATE
-- ---------------------------------------------------------------------
CREATE TRIGGER trg_organizations_modified BEFORE UPDATE ON organizations FOR EACH ROW EXECUTE FUNCTION set_modified();
CREATE TRIGGER trg_roles_modified BEFORE UPDATE ON roles FOR EACH ROW EXECUTE FUNCTION set_modified();
CREATE TRIGGER trg_users_modified BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION set_modified();
CREATE TRIGGER trg_categories_modified BEFORE UPDATE ON categories FOR EACH ROW EXECUTE FUNCTION set_modified();
CREATE TRIGGER trg_sellers_modified BEFORE UPDATE ON sellers FOR EACH ROW EXECUTE FUNCTION set_modified();
CREATE TRIGGER trg_products_modified BEFORE UPDATE ON products FOR EACH ROW EXECUTE FUNCTION set_modified();
CREATE TRIGGER trg_customers_modified BEFORE UPDATE ON customers FOR EACH ROW EXECUTE FUNCTION set_modified();
CREATE TRIGGER trg_addresses_modified BEFORE UPDATE ON addresses FOR EACH ROW EXECUTE FUNCTION set_modified();
CREATE TRIGGER trg_orders_modified BEFORE UPDATE ON orders FOR EACH ROW EXECUTE FUNCTION set_modified();
CREATE TRIGGER trg_order_items_modified BEFORE UPDATE ON order_items FOR EACH ROW EXECUTE FUNCTION set_modified();
CREATE TRIGGER trg_payments_modified BEFORE UPDATE ON payments FOR EACH ROW EXECUTE FUNCTION set_modified();
CREATE TRIGGER trg_order_statuses_modified BEFORE UPDATE ON order_statuses FOR EACH ROW EXECUTE FUNCTION set_modified();
CREATE TRIGGER trg_order_tracking_modified BEFORE UPDATE ON order_tracking FOR EACH ROW EXECUTE FUNCTION set_modified();

-- ---------------------------------------------------------------------
-- Seguridad (Supabase): RLS activado en todas las tablas.
-- Sin políticas, la API pública (anon key) NO puede leer ni escribir;
-- el backend se conecta con la service_role key o la cadena de conexión.
-- ---------------------------------------------------------------------
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE sellers ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_statuses ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_tracking ENABLE ROW LEVEL SECURITY;

-- Permisos: el proyecto tiene desactivado "Automatically expose new tables",
-- así que solo el backend (service_role) recibe acceso. anon y authenticated
-- (la API pública) no tienen ningún permiso sobre estas tablas.
GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL ON ALL TABLES    IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;

-- =====================================================================
--  DATOS DE PRUEBA (al menos 5 registros por tabla)
--  password_hash es un valor de ejemplo: cuando tengan el backend,
--  reemplácenlo por el hash bcrypt real que genere su login.
-- =====================================================================

INSERT INTO organizations (name, ruc, slug, email, phone, logo_url) VALUES
('Falametro S.A.C.',        '20601234567', 'falametro',     'contacto@falametro.pe',     '+5114567890',  'img/orgs/falametro.png'),
('Andes Market S.A.C.',     '20611122233', 'andes-market',  'contacto@andesmarket.pe',   '+5154201010',  'img/orgs/andes-market.png'),
('Casa Sur E.I.R.L.',       '20622233344', 'casa-sur',      'hola@casasur.pe',           '+5154202020',  'img/orgs/casa-sur.png'),
('Electro Misti S.A.C.',    '20633344455', 'electro-misti', 'ventas@electromisti.pe',    '+5154203030',  'img/orgs/electro-misti.png'),
('Moda Chachani S.R.L.',    '20644455566', 'moda-chachani', 'info@modachachani.pe',      '+5154204040',  'img/orgs/moda-chachani.png');

INSERT INTO roles (code, name, description) VALUES
('ADMIN',            'Administrador',         'Acceso total al panel de su organización'),
('CATALOG_MANAGER',  'Gestor de catálogo',    'Administra categorías, vendedores y productos'),
('ORDER_MANAGER',    'Gestor de pedidos',     'Gestiona pedidos y sus estados'),
('CUSTOMER_SUPPORT', 'Atención al cliente',   'Consulta clientes y pedidos (solo lectura)'),
('AUDITOR',          'Auditor',               'Consulta toda la información (solo lectura)');

INSERT INTO users (organization_id, role_id, username, email, password_hash, full_name, created_id, modified_id) VALUES
(1, 1, 'admin',    'admin@falametro.pe',     '$2b$10$q6cH0bS7Ue5mQ5yS3n0JZu0tGJb7aQe1m8Z4kT2y9Wv5xR3pL1dEa', 'Administrador General', NULL, NULL),
(1, 2, 'jramirez', 'jramirez@falametro.pe',  '$2b$10$q6cH0bS7Ue5mQ5yS3n0JZu0tGJb7aQe1m8Z4kT2y9Wv5xR3pL1dEa', 'Jorge Ramírez',         1, 1),
(1, 3, 'mtorres',  'mtorres@falametro.pe',   '$2b$10$q6cH0bS7Ue5mQ5yS3n0JZu0tGJb7aQe1m8Z4kT2y9Wv5xR3pL1dEa', 'María Torres',          1, 1),
(2, 1, 'lquispe',  'lquispe@andesmarket.pe', '$2b$10$q6cH0bS7Ue5mQ5yS3n0JZu0tGJb7aQe1m8Z4kT2y9Wv5xR3pL1dEa', 'Luis Quispe',           1, 1),
(3, 1, 'aflores',  'aflores@casasur.pe',     '$2b$10$q6cH0bS7Ue5mQ5yS3n0JZu0tGJb7aQe1m8Z4kT2y9Wv5xR3pL1dEa', 'Ana Flores',            1, 1);

-- el admin se registra a sí mismo y registra las organizaciones y roles
UPDATE users SET created_id = 1, modified_id = 1 WHERE id = 1;
UPDATE organizations SET created_id = 1, modified_id = 1;
UPDATE roles         SET created_id = 1, modified_id = 1;

-- Organización 1 (Falametro) tiene casi todos los datos; la 2 (Andes Market)
-- tiene su propia categoría, vendedor, producto, cliente y pedido, para
-- mostrar que los datos de cada organización están separados.
INSERT INTO categories (organization_id, name, description, created_id, modified_id) VALUES
(1, 'Tecnología',       'Laptops, celulares, televisores y accesorios', 1, 1),
(1, 'Electrohogar',     'Línea blanca y pequeños electrodomésticos',    1, 1),
(1, 'Moda',             'Ropa y calzado para hombre y mujer',           2, 2),
(1, 'Muebles',          'Muebles para sala, dormitorio y oficina',      2, 2),
(2, 'Deportes',         'Equipamiento y ropa deportiva',                4, 4);

INSERT INTO sellers (organization_id, business_name, ruc, email, phone, created_id, modified_id) VALUES
(1, 'Falametro S.A.C. (tienda propia)', '20601234567', 'ventas@falametro.pe',      '+5114567890', 1, 1),
(1, 'TecnoAndes S.A.C.',                '20554433221', 'contacto@tecnoandes.pe',   '+5154223344', 1, 1),
(1, 'Hogar Total E.I.R.L.',             '20498765432', 'ventas@hogartotal.pe',     '+5154334455', 2, 2),
(2, 'Sport Misti S.A.C.',               '20612345678', 'hola@sportmisti.pe',       '+51959111222', 4, 4),
(1, 'Muebles del Sur S.R.L.',           '20587654321', 'info@mueblesdelsur.pe',    '+51958333444', 3, 3);

INSERT INTO products (organization_id, category_id, seller_id, name, brand, price, stock, description, image_url, created_id, modified_id) VALUES
(1, 1, 2, 'Laptop IdeaPad 3 15" Ryzen 5 8GB 512GB', 'Lenovo',  2299.00, 15, 'Laptop de uso diario con pantalla Full HD de 15.6 pulgadas.', 'img/products/laptop-ideapad3.jpg', 1, 1),
(1, 1, 1, 'Smartphone Galaxy A55 256GB',            'Samsung', 1599.00, 30, 'Celular con cámara de 50 MP y pantalla AMOLED 6.6".',         'img/products/galaxy-a55.jpg',     1, 1),
(1, 2, 3, 'Refrigeradora No Frost 410L',            'LG',      2899.00,  8, 'Refrigeradora de dos puertas con tecnología Inverter.',       'img/products/refri-lg-410.jpg',   2, 2),
(2, 5, 4, 'Zapatillas Running Air Zoom',            'Nike',     459.90, 40, 'Zapatillas ligeras para correr, amortiguación reactiva.',     'img/products/air-zoom.jpg',       4, 4),
(1, 4, 5, 'Sofá 3 cuerpos tela gris',               'Mica',    1499.00,  5, 'Sofá de tela antimanchas, estructura de madera.',             'img/products/sofa-gris.jpg',      2, 2);

INSERT INTO customers (organization_id, first_name, last_name, document_number, phone, email, password_hash, created_id, modified_id) VALUES
(1, 'Carlos',  'Mendoza Ruiz',   '45879632', '+51987654321', 'carlos.mendoza@gmail.com',  '$2b$10$q6cH0bS7Ue5mQ5yS3n0JZu0tGJb7aQe1m8Z4kT2y9Wv5xR3pL1dEa', 1, 1),
(2, 'Lucía',   'Paredes Soto',   '07234589', '+51912345678', 'lucia.paredes@gmail.com',   '$2b$10$q6cH0bS7Ue5mQ5yS3n0JZu0tGJb7aQe1m8Z4kT2y9Wv5xR3pL1dEa', 4, 4),
(1, 'Miguel',  'Huamán Castro',  '72145896', '+51956789123', 'miguel.huaman@hotmail.com', '$2b$10$q6cH0bS7Ue5mQ5yS3n0JZu0tGJb7aQe1m8Z4kT2y9Wv5xR3pL1dEa', 2, 2),
(1, 'Valeria', 'Gutiérrez León', '70985214', '+51934567812', 'valeria.gl@outlook.com',    '$2b$10$q6cH0bS7Ue5mQ5yS3n0JZu0tGJb7aQe1m8Z4kT2y9Wv5xR3pL1dEa', 2, 2),
(1, 'Diego',   'Salas Romero',   '46321587', '+51923456781', 'diego.salas@gmail.com',     '$2b$10$q6cH0bS7Ue5mQ5yS3n0JZu0tGJb7aQe1m8Z4kT2y9Wv5xR3pL1dEa', 3, 3);

INSERT INTO addresses (customer_id, label, street, district, city, reference, is_default, created_id, modified_id) VALUES
(1, 'Casa',    'Av. Arequipa 1520',      'Lince',              'Lima',     'Frente al parque',            TRUE, 1, 1),
(2, 'Casa',    'Jr. Puno 345',           'Cercado de Arequipa','Arequipa', 'Portón verde',                TRUE, 4, 4),
(3, 'Casa',    'Calle Los Pinos 220',    'Cayma',              'Arequipa', 'Al costado de la farmacia',   TRUE, 2, 2),
(4, 'Trabajo', 'Av. Ejército 801',       'Yanahuara',          'Arequipa', 'Oficina 302, 3er piso',       TRUE, 2, 2),
(5, 'Casa',    'Av. Brasil 2450',        'Pueblo Libre',       'Lima',     'Dpto. 501',                   TRUE, 3, 3);

INSERT INTO orders (customer_id, address_id, order_date, total, created_id, modified_id) VALUES
(1, 1, '2026-10-01 10:15:00-05', 3898.00, 1, 1),
(2, 2, '2026-10-03 16:40:00-05',  919.80, 4, 4),
(3, 3, '2026-10-05 09:05:00-05', 2899.00, 2, 2),
(4, 4, '2026-10-08 20:30:00-05', 1599.00, 2, 2),
(5, 5, '2026-10-10 12:00:00-05', 1499.00, 3, 3);

INSERT INTO order_items (order_id, product_id, quantity, unit_price, created_id, modified_id) VALUES
(1, 1, 1, 2299.00, 1, 1),   -- pedido 1: laptop + celular  = 3898.00
(1, 2, 1, 1599.00, 1, 1),
(2, 4, 2,  459.90, 4, 4),   -- pedido 2: 2 zapatillas      =  919.80  (organización 2)
(3, 3, 1, 2899.00, 2, 2),   -- pedido 3: refrigeradora     = 2899.00
(4, 2, 1, 1599.00, 2, 2),   -- pedido 4: celular           = 1599.00
(5, 5, 1, 1499.00, 3, 3);   -- pedido 5: sofá              = 1499.00

INSERT INTO payments (order_id, method, amount, transaction_code, result, paid_at, created_id, modified_id) VALUES
(1, 'CARD',     3898.00, 'TXN-20261001-0001', 'APPROVED', '2026-10-01 10:20:00-05', 1, 1),
(2, 'CARD',      919.80, 'TXN-20261003-0002', 'REJECTED', '2026-10-03 16:45:00-05', 4, 4),
(3, 'YAPE',     2899.00, 'YP-884512',         'APPROVED', '2026-10-05 09:10:00-05', 2, 2),
(4, 'PLIN',     1599.00, 'PL-773201',         'APPROVED', '2026-10-08 20:35:00-05', 2, 2),
(5, 'TRANSFER', 1499.00, 'BCP-000458921',     'APPROVED', '2026-10-10 12:30:00-05', 3, 3);

INSERT INTO order_statuses (code, name, description, created_id, modified_id) VALUES
('PENDING',   'Pendiente',  'Pedido registrado, esperando pago',   1, 1),
('PAID',      'Pagado',     'Pago confirmado',                     1, 1),
('SHIPPED',   'Enviado',    'Pedido entregado al courier',         1, 1),
('DELIVERED', 'Entregado',  'Pedido recibido por el cliente',      1, 1),
('CANCELLED', 'Cancelado',  'Pedido anulado por cliente o tienda', 1, 1);

INSERT INTO order_tracking (order_id, order_status_id, changed_at, notes, created_id, modified_id) VALUES
-- pedido 1: recorrido completo
(1, 1, '2026-10-01 10:15:00-05', 'Pedido creado desde la web',             NULL, NULL),
(1, 2, '2026-10-01 10:20:00-05', 'Pago con tarjeta aprobado',              NULL, NULL),
(1, 3, '2026-10-02 09:00:00-05', 'Despachado con Olva Courier',            2, 2),
(1, 4, '2026-10-04 15:30:00-05', 'Recibido por el titular',                2, 2),
-- pedido 2 (Andes Market): pago rechazado y cancelado
(2, 1, '2026-10-03 16:40:00-05', 'Pedido creado desde la web',             NULL, NULL),
(2, 5, '2026-10-03 18:00:00-05', 'Cancelado: pago rechazado por el banco', 4, 4),
-- pedido 3: pagado con Yape, esperando despacho
(3, 1, '2026-10-05 09:05:00-05', 'Pedido creado desde la web',             NULL, NULL),
(3, 2, '2026-10-05 09:10:00-05', 'Pago con Yape aprobado',                 NULL, NULL),
-- pedido 4: pagado con Plin y enviado
(4, 1, '2026-10-08 20:30:00-05', 'Pedido creado desde la web',             NULL, NULL),
(4, 2, '2026-10-08 20:35:00-05', 'Pago con Plin aprobado',                 NULL, NULL),
(4, 3, '2026-10-09 10:00:00-05', 'Despachado con Shalom',                  1, 1),
-- pedido 5: pagado por transferencia, esperando despacho
(5, 1, '2026-10-10 12:00:00-05', 'Pedido creado desde la web',             NULL, NULL),
(5, 2, '2026-10-10 12:30:00-05', 'Transferencia BCP confirmada',           NULL, NULL);

-- =====================================================================
--  CONSULTA DE VERIFICACIÓN: total del pedido vs suma de sus ítems
-- =====================================================================
-- Productos de una sola organización (lo que vería cada tienda):
-- SELECT * FROM products WHERE organization_id = 1;
-- Pedidos de una organización (la hereda el cliente):
-- SELECT o.* FROM orders o JOIN customers c ON c.id = o.customer_id WHERE c.organization_id = 1;
-- SELECT o.id, o.total, SUM(i.quantity * i.unit_price) AS calculado
-- FROM orders o JOIN order_items i ON i.order_id = o.id
-- GROUP BY o.id, o.total;
