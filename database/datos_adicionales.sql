-- =====================================================================
-- FALAMETRO - Datos adicionales de prueba (catálogo de las 5 tiendas)
-- Ejecutar DESPUÉS de falametro_supabase.sql, en el SQL Editor de Supabase.
-- Se puede ejecutar más de una vez: no duplica registros.
-- image_url queda vacío: la tienda muestra una imagen de relleno.
-- =====================================================================

BEGIN;

-- Administrador de cada tienda (para los campos de auditoría created_id / modified_id)
CREATE TEMP TABLE tmp_admins (slug VARCHAR(60), email VARCHAR(100)) ON COMMIT DROP;
INSERT INTO tmp_admins VALUES
  ('falametro', 'admin@falametro.pe'),
  ('andes-market', 'lquispe@andesmarket.pe'),
  ('casa-sur', 'aflores@casasur.pe'),
  ('electro-misti', NULL),
  ('moda-chachani', NULL);

-- Categorías
INSERT INTO categories (organization_id, name, description, created_id, modified_id)
SELECT o.id, v.name, v.description, u.id, u.id
FROM (VALUES
  ('falametro', 'Tecnología', NULL),
  ('falametro', 'Electrohogar', NULL),
  ('falametro', 'Moda', NULL),
  ('falametro', 'Muebles', NULL),
  ('falametro', 'Videojuegos', 'Consolas, controles y juegos'),
  ('andes-market', 'Deportes', NULL),
  ('andes-market', 'Camping', 'Carpas, bolsas de dormir y equipo de montaña'),
  ('andes-market', 'Fitness', 'Equipo para entrenar en casa'),
  ('casa-sur', 'Cocina', 'Ollas, cuchillos y utensilios'),
  ('casa-sur', 'Decoración', 'Lámparas, espejos y textiles'),
  ('electro-misti', 'Televisores', 'Smart TV de todas las pulgadas'),
  ('electro-misti', 'Audio', 'Parlantes y barras de sonido'),
  ('moda-chachani', 'Mujer', 'Ropa y accesorios para mujer'),
  ('moda-chachani', 'Hombre', 'Ropa y accesorios para hombre')
) AS v(slug, name, description)
JOIN organizations o ON o.slug = v.slug
LEFT JOIN tmp_admins a ON a.slug = v.slug LEFT JOIN users u ON u.email = a.email
ON CONFLICT (organization_id, name) DO NOTHING;

-- Vendedores
INSERT INTO sellers (organization_id, business_name, ruc, email, phone, created_id, modified_id)
SELECT o.id, v.business_name, v.ruc, v.email, v.phone, u.id, u.id
FROM (VALUES
  ('falametro', 'ModaSur S.A.C.', '20611122233', 'ventas@modasur.pe', '054201122'),
  ('falametro', 'GameZone Perú S.A.C.', '20622233344', 'contacto@gamezone.pe', '014455667'),
  ('andes-market', 'Andes Outdoor S.A.C.', '20633344455', 'hola@andesoutdoor.pe', '054334455'),
  ('casa-sur', 'Casa Sur E.I.R.L. (tienda propia)', '20644455566', 'ventas@casasur.pe', '054445566'),
  ('electro-misti', 'Electro Misti S.A.C. (tienda propia)', '20655566677', 'ventas@electromisti.pe', '054556677'),
  ('moda-chachani', 'Moda Chachani S.R.L. (tienda propia)', '20666677788', 'ventas@modachachani.pe', '054667788')
) AS v(slug, business_name, ruc, email, phone)
JOIN organizations o ON o.slug = v.slug
LEFT JOIN tmp_admins a ON a.slug = v.slug LEFT JOIN users u ON u.email = a.email
ON CONFLICT (organization_id, ruc) DO NOTHING;

-- Productos (se omiten los que ya existen con el mismo nombre en esa tienda)
INSERT INTO products (organization_id, category_id, seller_id, name, brand, price, stock, description, created_id, modified_id)
SELECT o.id, c.id, s.id, v.name, v.brand, v.price, v.stock, v.description, u.id, u.id
FROM (VALUES
  ('falametro', 'Tecnología', '20554433221', 'Laptop HP 15 Core i5 16GB 512GB', 'HP', 2899, 12, 'Laptop de 15.6" con procesador Intel Core i5 de 13.ª generación, ideal para trabajo y estudios.'),
  ('falametro', 'Tecnología', '20601234567', 'Smartphone Redmi Note 13 256GB', 'Xiaomi', 899, 35, 'Pantalla AMOLED de 6.67", cámara de 108 MP y carga rápida de 33 W.'),
  ('falametro', 'Tecnología', '20554433221', 'iPhone 15 128GB', 'Apple', 3999, 8, 'Pantalla Super Retina XDR de 6.1", chip A16 Bionic y conector USB-C.'),
  ('falametro', 'Tecnología', '20601234567', 'Audífonos inalámbricos WH-1000XM5', 'Sony', 1299, 15, 'Cancelación de ruido líder y hasta 30 horas de batería.'),
  ('falametro', 'Tecnología', '20554433221', 'Smartwatch Watch Fit 3', 'Huawei', 499, 25, 'Pantalla AMOLED de 1.82", GPS y más de 100 modos de entrenamiento.'),
  ('falametro', 'Tecnología', '20601234567', 'Tablet Galaxy Tab A9+ 64GB', 'Samsung', 899, 20, 'Pantalla de 11" a 90 Hz, cuatro parlantes y batería de 7040 mAh.'),
  ('falametro', 'Electrohogar', '20498765432', 'Lavadora carga frontal 18 kg', 'LG', 2199, 6, 'Motor Inverter Direct Drive con 10 años de garantía y función vapor.'),
  ('falametro', 'Electrohogar', '20601234567', 'Smart TV 55" Crystal UHD 4K', 'Samsung', 1899, 10, 'Televisor 4K con Tizen, HDR y control por voz.'),
  ('falametro', 'Electrohogar', '20498765432', 'Microondas 25 litros', 'Panasonic', 399, 18, 'Microondas con 9 menús automáticos y descongelado rápido.'),
  ('falametro', 'Electrohogar', '20498765432', 'Licuadora 1.5 L vaso de vidrio', 'Oster', 229, 30, 'Motor de 600 W, 3 velocidades y función pulso.'),
  ('falametro', 'Electrohogar', '20601234567', 'Aspiradora sin bolsa 1600 W', 'Electrolux', 349, 12, 'Filtro HEPA lavable y depósito de 2 litros.'),
  ('falametro', 'Moda', '20611122233', 'Casaca acolchada hombre negra', 'Columbia', 349, 25, 'Casaca térmica resistente al agua, ideal para el frío de la sierra.'),
  ('falametro', 'Moda', '20611122233', 'Polo algodón pima mujer blanco', 'Basement', 59.9, 60, 'Polo de algodón pima peruano, corte regular.'),
  ('falametro', 'Moda', '20611122233', 'Jean slim fit hombre azul', 'Levi''s', 199, 40, 'Jean 511 slim fit con elastano para mayor comodidad.'),
  ('falametro', 'Moda', '20611122233', 'Zapatillas urbanas blancas', 'Adidas', 329, 30, 'Zapatillas de cuero sintético con suela de goma.'),
  ('falametro', 'Moda', '20611122233', 'Mochila urbana 25 L', 'Totto', 159, 22, 'Mochila con compartimiento acolchado para laptop de 15".'),
  ('falametro', 'Muebles', '20587654321', 'Juego de comedor 6 sillas', 'Muebles del Sur', 1899, 4, 'Mesa de madera tornillo de 1.60 m con 6 sillas tapizadas.'),
  ('falametro', 'Muebles', '20587654321', 'Escritorio de melamina 120 cm', 'Muebles del Sur', 399, 10, 'Escritorio con cajonera y pasacables, color nogal.'),
  ('falametro', 'Muebles', '20587654321', 'Silla de oficina ergonómica', 'Asenti', 549, 14, 'Respaldo de malla, soporte lumbar y apoyabrazos regulables.'),
  ('falametro', 'Muebles', '20587654321', 'Cama de 2 plazas con cabecera', 'Paraíso', 1299, 5, 'Base tapizada con cabecera, colchón no incluido.'),
  ('falametro', 'Videojuegos', '20622233344', 'Consola PlayStation 5 Slim 1TB', 'Sony', 2399, 6, 'Versión con lectora de discos y control DualSense.'),
  ('falametro', 'Videojuegos', '20622233344', 'Consola Nintendo Switch OLED', 'Nintendo', 1499, 9, 'Pantalla OLED de 7" y 64 GB de almacenamiento.'),
  ('falametro', 'Videojuegos', '20622233344', 'Control inalámbrico Xbox', 'Microsoft', 279, 20, 'Compatible con Xbox Series X|S, PC y celulares.'),
  ('falametro', 'Videojuegos', '20622233344', 'Juego EA Sports FC 25 para PS5', 'EA Sports', 239, 30, 'Edición estándar en formato físico.'),
  ('andes-market', 'Deportes', '20612345678', 'Pelota de fútbol Strike N.º 5', 'Nike', 99.9, 30, 'Pelota para césped natural y sintético.'),
  ('andes-market', 'Deportes', '20612345678', 'Zapatillas running Ultraboost', 'Adidas', 699, 12, 'Amortiguación Boost y upper Primeknit.'),
  ('andes-market', 'Deportes', '20612345678', 'Bicicleta montañera aro 29', 'Monark', 1299, 5, 'Cuadro de aluminio, 21 velocidades y frenos de disco.'),
  ('andes-market', 'Camping', '20633344455', 'Carpa para 4 personas', 'Coleman', 459, 8, 'Carpa impermeable con armado rápido en 10 minutos.'),
  ('andes-market', 'Camping', '20633344455', 'Bolsa de dormir -5 °C', 'Doite', 249, 15, 'Relleno de fibra hueca, ideal para campamentos de altura.'),
  ('andes-market', 'Camping', '20633344455', 'Linterna frontal recargable', 'Petzl', 129, 25, '450 lúmenes, batería USB-C y resistente al agua.'),
  ('andes-market', 'Fitness', '20612345678', 'Mancuernas ajustables 20 kg', 'Everlast', 399, 10, 'Par de mancuernas con discos intercambiables.'),
  ('andes-market', 'Fitness', '20612345678', 'Colchoneta de yoga 6 mm', 'Reebok', 79.9, 40, 'Colchoneta antideslizante con correa para transportar.'),
  ('casa-sur', 'Cocina', '20644455566', 'Juego de ollas 10 piezas', 'Record', 389, 10, 'Ollas de acero inoxidable con fondo difusor.'),
  ('casa-sur', 'Cocina', '20644455566', 'Set de cuchillos 6 piezas', 'Tramontina', 149, 20, 'Cuchillos de acero inoxidable con taco de madera.'),
  ('casa-sur', 'Decoración', '20644455566', 'Lámpara de pie nórdica', 'Casa Sur', 279, 8, 'Lámpara con base de madera y pantalla de tela.'),
  ('casa-sur', 'Decoración', '20644455566', 'Cojines decorativos x2', 'Casa Sur', 69.9, 30, 'Par de cojines de 45 x 45 cm con relleno.'),
  ('casa-sur', 'Decoración', '20644455566', 'Espejo redondo 60 cm', 'Casa Sur', 189, 12, 'Espejo con marco metálico dorado.'),
  ('electro-misti', 'Televisores', '20655566677', 'Smart TV 50" 4K UHD', 'LG', 1599, 9, 'webOS, ThinQ AI y HDR10.'),
  ('electro-misti', 'Televisores', '20655566677', 'Smart TV 65" Crystal UHD', 'Samsung', 2999, 4, 'Pantalla 4K de 65" con procesador Crystal 4K.'),
  ('electro-misti', 'Audio', '20655566677', 'Parlante bluetooth Flip 6', 'JBL', 499, 18, 'Resistente al agua IP67 y 12 horas de batería.'),
  ('electro-misti', 'Audio', '20655566677', 'Barra de sonido 2.1 canales', 'Samsung', 699, 7, 'Subwoofer inalámbrico y conexión Bluetooth.'),
  ('moda-chachani', 'Mujer', '20666677788', 'Vestido casual floral', 'Moda Chachani', 149, 20, 'Vestido midi de viscosa con estampado floral.'),
  ('moda-chachani', 'Mujer', '20666677788', 'Blusa manga larga', 'Moda Chachani', 89.9, 25, 'Blusa de gasa con botones.'),
  ('moda-chachani', 'Hombre', '20666677788', 'Camisa oxford hombre', 'Moda Chachani', 129, 20, 'Camisa de algodón con cuello abotonado.'),
  ('moda-chachani', 'Hombre', '20666677788', 'Pantalón chino hombre', 'Moda Chachani', 139, 18, 'Pantalón de gabardina con elastano.')
) AS v(slug, category, seller_ruc, name, brand, price, stock, description)
JOIN organizations o ON o.slug = v.slug
JOIN categories c ON c.organization_id = o.id AND c.name = v.category
JOIN sellers s ON s.organization_id = o.id AND s.ruc = v.seller_ruc
LEFT JOIN tmp_admins a ON a.slug = v.slug LEFT JOIN users u ON u.email = a.email
WHERE NOT EXISTS (SELECT 1 FROM products p WHERE p.organization_id = o.id AND p.name = v.name);

COMMIT;
