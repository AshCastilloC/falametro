--
-- PostgreSQL database dump
--

\restrict bTc0S7guyr2Wh1crfkW3oQt0xIfArgy5cb8oE3u0xgzQc2hWfb7qawAKdVUKyMg

-- Dumped from database version 17.11
-- Dumped by pg_dump version 18.6

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA public;


--
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON SCHEMA public IS 'standard public schema';


--
-- Name: check_item_organization(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.check_item_organization() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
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
$$;


--
-- Name: rls_auto_enable(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.rls_auto_enable() RETURNS event_trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
DECLARE
  cmd record;
  tbl name;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table','partitioned table')
  LOOP
     IF cmd.schema_name IS NOT NULL AND cmd.schema_name IN ('public') AND cmd.schema_name NOT IN ('pg_catalog','information_schema') AND cmd.schema_name NOT LIKE 'pg_toast%' AND cmd.schema_name NOT LIKE 'pg_temp%' THEN
      BEGIN
        SELECT c.relname INTO tbl FROM pg_catalog.pg_class c WHERE c.oid = cmd.objid;
        EXECUTE format('alter table if exists %I.%I enable row level security', cmd.schema_name, tbl);
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
     ELSE
        RAISE LOG 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
     END IF;
  END LOOP;
END;
$$;


--
-- Name: set_modified(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.set_modified() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    NEW.modified = NOW();
    RETURN NEW;
END;
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: addresses; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.addresses (
    id integer NOT NULL,
    customer_id integer NOT NULL,
    label character varying(50) NOT NULL,
    street character varying(200) NOT NULL,
    district character varying(80) NOT NULL,
    city character varying(80) NOT NULL,
    reference character varying(255),
    is_default boolean DEFAULT false NOT NULL,
    status smallint DEFAULT 1 NOT NULL,
    created timestamp with time zone DEFAULT now() NOT NULL,
    modified timestamp with time zone DEFAULT now() NOT NULL,
    created_id integer,
    modified_id integer
);


--
-- Name: addresses_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.addresses ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.addresses_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: categories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.categories (
    id integer NOT NULL,
    organization_id integer NOT NULL,
    name character varying(80) NOT NULL,
    description character varying(255),
    status smallint DEFAULT 1 NOT NULL,
    created timestamp with time zone DEFAULT now() NOT NULL,
    modified timestamp with time zone DEFAULT now() NOT NULL,
    created_id integer,
    modified_id integer
);


--
-- Name: categories_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.categories ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.categories_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: customers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.customers (
    id integer NOT NULL,
    organization_id integer NOT NULL,
    first_name character varying(80) NOT NULL,
    last_name character varying(80) NOT NULL,
    document_number character(8) NOT NULL,
    phone character varying(15),
    email character varying(100) NOT NULL,
    password_hash character varying(255) NOT NULL,
    status smallint DEFAULT 1 NOT NULL,
    created timestamp with time zone DEFAULT now() NOT NULL,
    modified timestamp with time zone DEFAULT now() NOT NULL,
    created_id integer,
    modified_id integer
);


--
-- Name: customers_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.customers ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.customers_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: order_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.order_items (
    id integer NOT NULL,
    order_id integer NOT NULL,
    product_id integer NOT NULL,
    quantity integer NOT NULL,
    unit_price numeric(10,2) NOT NULL,
    status smallint DEFAULT 1 NOT NULL,
    created timestamp with time zone DEFAULT now() NOT NULL,
    modified timestamp with time zone DEFAULT now() NOT NULL,
    created_id integer,
    modified_id integer,
    CONSTRAINT chk_items_quantity CHECK ((quantity > 0))
);


--
-- Name: order_items_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.order_items ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.order_items_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: order_statuses; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.order_statuses (
    id integer NOT NULL,
    code character varying(20) NOT NULL,
    name character varying(50) NOT NULL,
    description character varying(255),
    status smallint DEFAULT 1 NOT NULL,
    created timestamp with time zone DEFAULT now() NOT NULL,
    modified timestamp with time zone DEFAULT now() NOT NULL,
    created_id integer,
    modified_id integer
);


--
-- Name: order_statuses_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.order_statuses ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.order_statuses_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: order_tracking; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.order_tracking (
    id integer NOT NULL,
    order_id integer NOT NULL,
    order_status_id integer NOT NULL,
    changed_at timestamp with time zone DEFAULT now() NOT NULL,
    notes character varying(255),
    status smallint DEFAULT 1 NOT NULL,
    created timestamp with time zone DEFAULT now() NOT NULL,
    modified timestamp with time zone DEFAULT now() NOT NULL,
    created_id integer,
    modified_id integer
);


--
-- Name: order_tracking_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.order_tracking ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.order_tracking_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: orders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.orders (
    id integer NOT NULL,
    customer_id integer NOT NULL,
    address_id integer NOT NULL,
    order_date timestamp with time zone DEFAULT now() NOT NULL,
    total numeric(10,2) DEFAULT 0 NOT NULL,
    status smallint DEFAULT 1 NOT NULL,
    created timestamp with time zone DEFAULT now() NOT NULL,
    modified timestamp with time zone DEFAULT now() NOT NULL,
    created_id integer,
    modified_id integer
);


--
-- Name: orders_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.orders ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.orders_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: organizations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.organizations (
    id integer NOT NULL,
    name character varying(150) NOT NULL,
    ruc character(11) NOT NULL,
    slug character varying(60) NOT NULL,
    email character varying(100) NOT NULL,
    phone character varying(15),
    logo_url character varying(255),
    status smallint DEFAULT 1 NOT NULL,
    created timestamp with time zone DEFAULT now() NOT NULL,
    modified timestamp with time zone DEFAULT now() NOT NULL,
    created_id integer,
    modified_id integer
);


--
-- Name: organizations_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.organizations ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.organizations_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: payments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payments (
    id integer NOT NULL,
    order_id integer NOT NULL,
    method character varying(20) NOT NULL,
    amount numeric(10,2) NOT NULL,
    transaction_code character varying(50),
    result character varying(20) NOT NULL,
    paid_at timestamp with time zone DEFAULT now() NOT NULL,
    status smallint DEFAULT 1 NOT NULL,
    created timestamp with time zone DEFAULT now() NOT NULL,
    modified timestamp with time zone DEFAULT now() NOT NULL,
    created_id integer,
    modified_id integer,
    CONSTRAINT chk_payments_amount CHECK ((amount > (0)::numeric)),
    CONSTRAINT chk_payments_method CHECK (((method)::text = ANY ((ARRAY['CARD'::character varying, 'YAPE'::character varying, 'PLIN'::character varying, 'TRANSFER'::character varying])::text[]))),
    CONSTRAINT chk_payments_result CHECK (((result)::text = ANY ((ARRAY['APPROVED'::character varying, 'REJECTED'::character varying])::text[])))
);


--
-- Name: payments_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.payments ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.payments_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: products; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.products (
    id integer NOT NULL,
    organization_id integer NOT NULL,
    category_id integer NOT NULL,
    seller_id integer NOT NULL,
    name character varying(150) NOT NULL,
    brand character varying(80) NOT NULL,
    price numeric(10,2) NOT NULL,
    stock integer DEFAULT 0 NOT NULL,
    description text,
    image_url character varying(255),
    status smallint DEFAULT 1 NOT NULL,
    created timestamp with time zone DEFAULT now() NOT NULL,
    modified timestamp with time zone DEFAULT now() NOT NULL,
    created_id integer,
    modified_id integer,
    CONSTRAINT chk_products_price CHECK ((price >= (0)::numeric)),
    CONSTRAINT chk_products_stock CHECK ((stock >= 0))
);


--
-- Name: products_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.products ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.products_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: roles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.roles (
    id integer NOT NULL,
    code character varying(30) NOT NULL,
    name character varying(60) NOT NULL,
    description character varying(255),
    status smallint DEFAULT 1 NOT NULL,
    created timestamp with time zone DEFAULT now() NOT NULL,
    modified timestamp with time zone DEFAULT now() NOT NULL,
    created_id integer,
    modified_id integer
);


--
-- Name: roles_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.roles ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.roles_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: sellers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sellers (
    id integer NOT NULL,
    organization_id integer NOT NULL,
    business_name character varying(150) NOT NULL,
    ruc character(11) NOT NULL,
    email character varying(100) NOT NULL,
    phone character varying(15),
    status smallint DEFAULT 1 NOT NULL,
    created timestamp with time zone DEFAULT now() NOT NULL,
    modified timestamp with time zone DEFAULT now() NOT NULL,
    created_id integer,
    modified_id integer
);


--
-- Name: sellers_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.sellers ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.sellers_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    id integer NOT NULL,
    organization_id integer NOT NULL,
    role_id integer NOT NULL,
    username character varying(50) NOT NULL,
    email character varying(100) NOT NULL,
    password_hash character varying(255) NOT NULL,
    full_name character varying(100) NOT NULL,
    status smallint DEFAULT 1 NOT NULL,
    created timestamp with time zone DEFAULT now() NOT NULL,
    modified timestamp with time zone DEFAULT now() NOT NULL,
    created_id integer,
    modified_id integer
);


--
-- Name: users_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.users ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.users_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Data for Name: addresses; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.addresses (id, customer_id, label, street, district, city, reference, is_default, status, created, modified, created_id, modified_id) FROM stdin;
1	1	Casa	Av. Arequipa 1520	Lince	Lima	Frente al parque	t	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	1	1
2	2	Casa	Jr. Puno 345	Cercado de Arequipa	Arequipa	Portón verde	t	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	4	4
3	3	Casa	Calle Los Pinos 220	Cayma	Arequipa	Al costado de la farmacia	t	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	2	2
4	4	Trabajo	Av. Ejército 801	Yanahuara	Arequipa	Oficina 302, 3er piso	t	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	2	2
5	5	Casa	Av. Brasil 2450	Pueblo Libre	Lima	Dpto. 501	t	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	3	3
\.


--
-- Data for Name: categories; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.categories (id, organization_id, name, description, status, created, modified, created_id, modified_id) FROM stdin;
1	1	Tecnología	Laptops, celulares, televisores y accesorios	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	1	1
2	1	Electrohogar	Línea blanca y pequeños electrodomésticos	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	1	1
3	1	Moda	Ropa y calzado para hombre y mujer	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	2	2
4	1	Muebles	Muebles para sala, dormitorio y oficina	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	2	2
5	2	Deportes	Equipamiento y ropa deportiva	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	4	4
\.


--
-- Data for Name: customers; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.customers (id, organization_id, first_name, last_name, document_number, phone, email, password_hash, status, created, modified, created_id, modified_id) FROM stdin;
1	1	Carlos	Mendoza Ruiz	45879632	+51987654321	carlos.mendoza@gmail.com	$2b$10$q6cH0bS7Ue5mQ5yS3n0JZu0tGJb7aQe1m8Z4kT2y9Wv5xR3pL1dEa	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	1	1
2	2	Lucía	Paredes Soto	07234589	+51912345678	lucia.paredes@gmail.com	$2b$10$q6cH0bS7Ue5mQ5yS3n0JZu0tGJb7aQe1m8Z4kT2y9Wv5xR3pL1dEa	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	4	4
3	1	Miguel	Huamán Castro	72145896	+51956789123	miguel.huaman@hotmail.com	$2b$10$q6cH0bS7Ue5mQ5yS3n0JZu0tGJb7aQe1m8Z4kT2y9Wv5xR3pL1dEa	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	2	2
4	1	Valeria	Gutiérrez León	70985214	+51934567812	valeria.gl@outlook.com	$2b$10$q6cH0bS7Ue5mQ5yS3n0JZu0tGJb7aQe1m8Z4kT2y9Wv5xR3pL1dEa	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	2	2
5	1	Diego	Salas Romero	46321587	+51923456781	diego.salas@gmail.com	$2b$10$q6cH0bS7Ue5mQ5yS3n0JZu0tGJb7aQe1m8Z4kT2y9Wv5xR3pL1dEa	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	3	3
\.


--
-- Data for Name: order_items; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.order_items (id, order_id, product_id, quantity, unit_price, status, created, modified, created_id, modified_id) FROM stdin;
1	1	1	1	2299.00	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	1	1
2	1	2	1	1599.00	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	1	1
3	2	4	2	459.90	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	4	4
4	3	3	1	2899.00	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	2	2
5	4	2	1	1599.00	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	2	2
6	5	5	1	1499.00	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	3	3
\.


--
-- Data for Name: order_statuses; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.order_statuses (id, code, name, description, status, created, modified, created_id, modified_id) FROM stdin;
1	PENDING	Pendiente	Pedido registrado, esperando pago	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	1	1
2	PAID	Pagado	Pago confirmado	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	1	1
3	SHIPPED	Enviado	Pedido entregado al courier	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	1	1
4	DELIVERED	Entregado	Pedido recibido por el cliente	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	1	1
5	CANCELLED	Cancelado	Pedido anulado por cliente o tienda	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	1	1
\.


--
-- Data for Name: order_tracking; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.order_tracking (id, order_id, order_status_id, changed_at, notes, status, created, modified, created_id, modified_id) FROM stdin;
1	1	1	2026-10-01 15:15:00+00	Pedido creado desde la web	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	\N	\N
2	1	2	2026-10-01 15:20:00+00	Pago con tarjeta aprobado	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	\N	\N
3	1	3	2026-10-02 14:00:00+00	Despachado con Olva Courier	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	2	2
4	1	4	2026-10-04 20:30:00+00	Recibido por el titular	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	2	2
5	2	1	2026-10-03 21:40:00+00	Pedido creado desde la web	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	\N	\N
6	2	5	2026-10-03 23:00:00+00	Cancelado: pago rechazado por el banco	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	4	4
7	3	1	2026-10-05 14:05:00+00	Pedido creado desde la web	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	\N	\N
8	3	2	2026-10-05 14:10:00+00	Pago con Yape aprobado	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	\N	\N
9	4	1	2026-10-09 01:30:00+00	Pedido creado desde la web	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	\N	\N
10	4	2	2026-10-09 01:35:00+00	Pago con Plin aprobado	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	\N	\N
11	4	3	2026-10-09 15:00:00+00	Despachado con Shalom	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	1	1
12	5	1	2026-10-10 17:00:00+00	Pedido creado desde la web	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	\N	\N
13	5	2	2026-10-10 17:30:00+00	Transferencia BCP confirmada	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	\N	\N
\.


--
-- Data for Name: orders; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.orders (id, customer_id, address_id, order_date, total, status, created, modified, created_id, modified_id) FROM stdin;
1	1	1	2026-10-01 15:15:00+00	3898.00	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	1	1
2	2	2	2026-10-03 21:40:00+00	919.80	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	4	4
3	3	3	2026-10-05 14:05:00+00	2899.00	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	2	2
4	4	4	2026-10-09 01:30:00+00	1599.00	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	2	2
5	5	5	2026-10-10 17:00:00+00	1499.00	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	3	3
\.


--
-- Data for Name: organizations; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.organizations (id, name, ruc, slug, email, phone, logo_url, status, created, modified, created_id, modified_id) FROM stdin;
1	Falametro S.A.C.	20601234567	falametro	contacto@falametro.pe	+5114567890	img/orgs/falametro.png	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	1	1
2	Andes Market S.A.C.	20611122233	andes-market	contacto@andesmarket.pe	+5154201010	img/orgs/andes-market.png	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	1	1
3	Casa Sur E.I.R.L.	20622233344	casa-sur	hola@casasur.pe	+5154202020	img/orgs/casa-sur.png	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	1	1
4	Electro Misti S.A.C.	20633344455	electro-misti	ventas@electromisti.pe	+5154203030	img/orgs/electro-misti.png	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	1	1
5	Moda Chachani S.R.L.	20644455566	moda-chachani	info@modachachani.pe	+5154204040	img/orgs/moda-chachani.png	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	1	1
\.


--
-- Data for Name: payments; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.payments (id, order_id, method, amount, transaction_code, result, paid_at, status, created, modified, created_id, modified_id) FROM stdin;
1	1	CARD	3898.00	TXN-20261001-0001	APPROVED	2026-10-01 15:20:00+00	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	1	1
2	2	CARD	919.80	TXN-20261003-0002	REJECTED	2026-10-03 21:45:00+00	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	4	4
3	3	YAPE	2899.00	YP-884512	APPROVED	2026-10-05 14:10:00+00	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	2	2
4	4	PLIN	1599.00	PL-773201	APPROVED	2026-10-09 01:35:00+00	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	2	2
5	5	TRANSFER	1499.00	BCP-000458921	APPROVED	2026-10-10 17:30:00+00	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	3	3
\.


--
-- Data for Name: products; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.products (id, organization_id, category_id, seller_id, name, brand, price, stock, description, image_url, status, created, modified, created_id, modified_id) FROM stdin;
1	1	1	2	Laptop IdeaPad 3 15" Ryzen 5 8GB 512GB	Lenovo	2299.00	15	Laptop de uso diario con pantalla Full HD de 15.6 pulgadas.	img/products/laptop-ideapad3.jpg	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	1	1
2	1	1	1	Smartphone Galaxy A55 256GB	Samsung	1599.00	30	Celular con cámara de 50 MP y pantalla AMOLED 6.6".	img/products/galaxy-a55.jpg	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	1	1
3	1	2	3	Refrigeradora No Frost 410L	LG	2899.00	8	Refrigeradora de dos puertas con tecnología Inverter.	img/products/refri-lg-410.jpg	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	2	2
4	2	5	4	Zapatillas Running Air Zoom	Nike	459.90	40	Zapatillas ligeras para correr, amortiguación reactiva.	img/products/air-zoom.jpg	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	4	4
5	1	4	5	Sofá 3 cuerpos tela gris	Mica	1499.00	5	Sofá de tela antimanchas, estructura de madera.	img/products/sofa-gris.jpg	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	2	2
\.


--
-- Data for Name: roles; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.roles (id, code, name, description, status, created, modified, created_id, modified_id) FROM stdin;
1	ADMIN	Administrador	Acceso total al panel de su organización	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	1	1
2	CATALOG_MANAGER	Gestor de catálogo	Administra categorías, vendedores y productos	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	1	1
3	ORDER_MANAGER	Gestor de pedidos	Gestiona pedidos y sus estados	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	1	1
4	CUSTOMER_SUPPORT	Atención al cliente	Consulta clientes y pedidos (solo lectura)	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	1	1
5	AUDITOR	Auditor	Consulta toda la información (solo lectura)	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	1	1
\.


--
-- Data for Name: sellers; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.sellers (id, organization_id, business_name, ruc, email, phone, status, created, modified, created_id, modified_id) FROM stdin;
1	1	Falametro S.A.C. (tienda propia)	20601234567	ventas@falametro.pe	+5114567890	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	1	1
2	1	TecnoAndes S.A.C.	20554433221	contacto@tecnoandes.pe	+5154223344	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	1	1
3	1	Hogar Total E.I.R.L.	20498765432	ventas@hogartotal.pe	+5154334455	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	2	2
4	2	Sport Misti S.A.C.	20612345678	hola@sportmisti.pe	+51959111222	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	4	4
5	1	Muebles del Sur S.R.L.	20587654321	info@mueblesdelsur.pe	+51958333444	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	3	3
\.


--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.users (id, organization_id, role_id, username, email, password_hash, full_name, status, created, modified, created_id, modified_id) FROM stdin;
2	1	2	jramirez	jramirez@falametro.pe	$2b$10$q6cH0bS7Ue5mQ5yS3n0JZu0tGJb7aQe1m8Z4kT2y9Wv5xR3pL1dEa	Jorge Ramírez	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	1	1
3	1	3	mtorres	mtorres@falametro.pe	$2b$10$q6cH0bS7Ue5mQ5yS3n0JZu0tGJb7aQe1m8Z4kT2y9Wv5xR3pL1dEa	María Torres	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	1	1
4	2	1	lquispe	lquispe@andesmarket.pe	$2b$10$q6cH0bS7Ue5mQ5yS3n0JZu0tGJb7aQe1m8Z4kT2y9Wv5xR3pL1dEa	Luis Quispe	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	1	1
5	3	1	aflores	aflores@casasur.pe	$2b$10$q6cH0bS7Ue5mQ5yS3n0JZu0tGJb7aQe1m8Z4kT2y9Wv5xR3pL1dEa	Ana Flores	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	1	1
1	1	1	admin	admin@falametro.pe	$2b$10$q6cH0bS7Ue5mQ5yS3n0JZu0tGJb7aQe1m8Z4kT2y9Wv5xR3pL1dEa	Administrador General	1	2026-10-18 02:14:24.849295+00	2026-10-18 02:14:24.849295+00	1	1
\.


--
-- Name: addresses_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.addresses_id_seq', 5, true);


--
-- Name: categories_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.categories_id_seq', 5, true);


--
-- Name: customers_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.customers_id_seq', 5, true);


--
-- Name: order_items_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.order_items_id_seq', 6, true);


--
-- Name: order_statuses_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.order_statuses_id_seq', 5, true);


--
-- Name: order_tracking_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.order_tracking_id_seq', 13, true);


--
-- Name: orders_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.orders_id_seq', 5, true);


--
-- Name: organizations_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.organizations_id_seq', 5, true);


--
-- Name: payments_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.payments_id_seq', 5, true);


--
-- Name: products_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.products_id_seq', 5, true);


--
-- Name: roles_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.roles_id_seq', 5, true);


--
-- Name: sellers_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.sellers_id_seq', 5, true);


--
-- Name: users_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.users_id_seq', 5, true);


--
-- Name: addresses addresses_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.addresses
    ADD CONSTRAINT addresses_pkey PRIMARY KEY (id);


--
-- Name: categories categories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_pkey PRIMARY KEY (id);


--
-- Name: customers customers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.customers
    ADD CONSTRAINT customers_pkey PRIMARY KEY (id);


--
-- Name: order_items order_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_pkey PRIMARY KEY (id);


--
-- Name: order_statuses order_statuses_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_statuses
    ADD CONSTRAINT order_statuses_code_key UNIQUE (code);


--
-- Name: order_statuses order_statuses_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_statuses
    ADD CONSTRAINT order_statuses_pkey PRIMARY KEY (id);


--
-- Name: order_tracking order_tracking_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_tracking
    ADD CONSTRAINT order_tracking_pkey PRIMARY KEY (id);


--
-- Name: orders orders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_pkey PRIMARY KEY (id);


--
-- Name: organizations organizations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.organizations
    ADD CONSTRAINT organizations_pkey PRIMARY KEY (id);


--
-- Name: organizations organizations_ruc_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.organizations
    ADD CONSTRAINT organizations_ruc_key UNIQUE (ruc);


--
-- Name: organizations organizations_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.organizations
    ADD CONSTRAINT organizations_slug_key UNIQUE (slug);


--
-- Name: payments payments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_pkey PRIMARY KEY (id);


--
-- Name: products products_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_pkey PRIMARY KEY (id);


--
-- Name: roles roles_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_code_key UNIQUE (code);


--
-- Name: roles roles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_pkey PRIMARY KEY (id);


--
-- Name: sellers sellers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sellers
    ADD CONSTRAINT sellers_pkey PRIMARY KEY (id);


--
-- Name: addresses uq_addresses_id_customer; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.addresses
    ADD CONSTRAINT uq_addresses_id_customer UNIQUE (id, customer_id);


--
-- Name: categories uq_categories_id_org; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT uq_categories_id_org UNIQUE (id, organization_id);


--
-- Name: categories uq_categories_org_name; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT uq_categories_org_name UNIQUE (organization_id, name);


--
-- Name: customers uq_customers_org_document; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.customers
    ADD CONSTRAINT uq_customers_org_document UNIQUE (organization_id, document_number);


--
-- Name: customers uq_customers_org_email; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.customers
    ADD CONSTRAINT uq_customers_org_email UNIQUE (organization_id, email);


--
-- Name: order_items uq_items_order_product; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT uq_items_order_product UNIQUE (order_id, product_id);


--
-- Name: sellers uq_sellers_id_org; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sellers
    ADD CONSTRAINT uq_sellers_id_org UNIQUE (id, organization_id);


--
-- Name: sellers uq_sellers_org_email; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sellers
    ADD CONSTRAINT uq_sellers_org_email UNIQUE (organization_id, email);


--
-- Name: sellers uq_sellers_org_ruc; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sellers
    ADD CONSTRAINT uq_sellers_org_ruc UNIQUE (organization_id, ruc);


--
-- Name: users users_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_key UNIQUE (email);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: users users_username_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_username_key UNIQUE (username);


--
-- Name: addresses trg_addresses_modified; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_addresses_modified BEFORE UPDATE ON public.addresses FOR EACH ROW EXECUTE FUNCTION public.set_modified();


--
-- Name: categories trg_categories_modified; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_categories_modified BEFORE UPDATE ON public.categories FOR EACH ROW EXECUTE FUNCTION public.set_modified();


--
-- Name: customers trg_customers_modified; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_customers_modified BEFORE UPDATE ON public.customers FOR EACH ROW EXECUTE FUNCTION public.set_modified();


--
-- Name: order_items trg_items_same_organization; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_items_same_organization BEFORE INSERT OR UPDATE ON public.order_items FOR EACH ROW EXECUTE FUNCTION public.check_item_organization();


--
-- Name: order_items trg_order_items_modified; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_order_items_modified BEFORE UPDATE ON public.order_items FOR EACH ROW EXECUTE FUNCTION public.set_modified();


--
-- Name: order_statuses trg_order_statuses_modified; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_order_statuses_modified BEFORE UPDATE ON public.order_statuses FOR EACH ROW EXECUTE FUNCTION public.set_modified();


--
-- Name: order_tracking trg_order_tracking_modified; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_order_tracking_modified BEFORE UPDATE ON public.order_tracking FOR EACH ROW EXECUTE FUNCTION public.set_modified();


--
-- Name: orders trg_orders_modified; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_orders_modified BEFORE UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.set_modified();


--
-- Name: organizations trg_organizations_modified; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_organizations_modified BEFORE UPDATE ON public.organizations FOR EACH ROW EXECUTE FUNCTION public.set_modified();


--
-- Name: payments trg_payments_modified; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_payments_modified BEFORE UPDATE ON public.payments FOR EACH ROW EXECUTE FUNCTION public.set_modified();


--
-- Name: products trg_products_modified; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_products_modified BEFORE UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.set_modified();


--
-- Name: roles trg_roles_modified; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_roles_modified BEFORE UPDATE ON public.roles FOR EACH ROW EXECUTE FUNCTION public.set_modified();


--
-- Name: sellers trg_sellers_modified; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_sellers_modified BEFORE UPDATE ON public.sellers FOR EACH ROW EXECUTE FUNCTION public.set_modified();


--
-- Name: users trg_users_modified; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_users_modified BEFORE UPDATE ON public.users FOR EACH ROW EXECUTE FUNCTION public.set_modified();


--
-- Name: addresses fk_addresses_created; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.addresses
    ADD CONSTRAINT fk_addresses_created FOREIGN KEY (created_id) REFERENCES public.users(id);


--
-- Name: addresses fk_addresses_customer; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.addresses
    ADD CONSTRAINT fk_addresses_customer FOREIGN KEY (customer_id) REFERENCES public.customers(id);


--
-- Name: addresses fk_addresses_modified; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.addresses
    ADD CONSTRAINT fk_addresses_modified FOREIGN KEY (modified_id) REFERENCES public.users(id);


--
-- Name: categories fk_categories_created; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT fk_categories_created FOREIGN KEY (created_id) REFERENCES public.users(id);


--
-- Name: categories fk_categories_modified; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT fk_categories_modified FOREIGN KEY (modified_id) REFERENCES public.users(id);


--
-- Name: categories fk_categories_organization; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT fk_categories_organization FOREIGN KEY (organization_id) REFERENCES public.organizations(id);


--
-- Name: customers fk_customers_created; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.customers
    ADD CONSTRAINT fk_customers_created FOREIGN KEY (created_id) REFERENCES public.users(id);


--
-- Name: customers fk_customers_modified; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.customers
    ADD CONSTRAINT fk_customers_modified FOREIGN KEY (modified_id) REFERENCES public.users(id);


--
-- Name: customers fk_customers_organization; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.customers
    ADD CONSTRAINT fk_customers_organization FOREIGN KEY (organization_id) REFERENCES public.organizations(id);


--
-- Name: order_items fk_items_created; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT fk_items_created FOREIGN KEY (created_id) REFERENCES public.users(id);


--
-- Name: order_items fk_items_modified; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT fk_items_modified FOREIGN KEY (modified_id) REFERENCES public.users(id);


--
-- Name: order_items fk_items_order; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT fk_items_order FOREIGN KEY (order_id) REFERENCES public.orders(id);


--
-- Name: order_items fk_items_product; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT fk_items_product FOREIGN KEY (product_id) REFERENCES public.products(id);


--
-- Name: orders fk_orders_address; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT fk_orders_address FOREIGN KEY (address_id, customer_id) REFERENCES public.addresses(id, customer_id);


--
-- Name: orders fk_orders_created; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT fk_orders_created FOREIGN KEY (created_id) REFERENCES public.users(id);


--
-- Name: orders fk_orders_modified; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT fk_orders_modified FOREIGN KEY (modified_id) REFERENCES public.users(id);


--
-- Name: organizations fk_organizations_created; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.organizations
    ADD CONSTRAINT fk_organizations_created FOREIGN KEY (created_id) REFERENCES public.users(id);


--
-- Name: organizations fk_organizations_modified; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.organizations
    ADD CONSTRAINT fk_organizations_modified FOREIGN KEY (modified_id) REFERENCES public.users(id);


--
-- Name: order_statuses fk_ostatuses_created; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_statuses
    ADD CONSTRAINT fk_ostatuses_created FOREIGN KEY (created_id) REFERENCES public.users(id);


--
-- Name: order_statuses fk_ostatuses_modified; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_statuses
    ADD CONSTRAINT fk_ostatuses_modified FOREIGN KEY (modified_id) REFERENCES public.users(id);


--
-- Name: payments fk_payments_created; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT fk_payments_created FOREIGN KEY (created_id) REFERENCES public.users(id);


--
-- Name: payments fk_payments_modified; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT fk_payments_modified FOREIGN KEY (modified_id) REFERENCES public.users(id);


--
-- Name: payments fk_payments_order; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT fk_payments_order FOREIGN KEY (order_id) REFERENCES public.orders(id);


--
-- Name: products fk_products_category; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT fk_products_category FOREIGN KEY (category_id, organization_id) REFERENCES public.categories(id, organization_id);


--
-- Name: products fk_products_created; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT fk_products_created FOREIGN KEY (created_id) REFERENCES public.users(id);


--
-- Name: products fk_products_modified; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT fk_products_modified FOREIGN KEY (modified_id) REFERENCES public.users(id);


--
-- Name: products fk_products_seller; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT fk_products_seller FOREIGN KEY (seller_id, organization_id) REFERENCES public.sellers(id, organization_id);


--
-- Name: roles fk_roles_created; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT fk_roles_created FOREIGN KEY (created_id) REFERENCES public.users(id);


--
-- Name: roles fk_roles_modified; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT fk_roles_modified FOREIGN KEY (modified_id) REFERENCES public.users(id);


--
-- Name: sellers fk_sellers_created; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sellers
    ADD CONSTRAINT fk_sellers_created FOREIGN KEY (created_id) REFERENCES public.users(id);


--
-- Name: sellers fk_sellers_modified; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sellers
    ADD CONSTRAINT fk_sellers_modified FOREIGN KEY (modified_id) REFERENCES public.users(id);


--
-- Name: sellers fk_sellers_organization; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sellers
    ADD CONSTRAINT fk_sellers_organization FOREIGN KEY (organization_id) REFERENCES public.organizations(id);


--
-- Name: order_tracking fk_tracking_created; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_tracking
    ADD CONSTRAINT fk_tracking_created FOREIGN KEY (created_id) REFERENCES public.users(id);


--
-- Name: order_tracking fk_tracking_modified; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_tracking
    ADD CONSTRAINT fk_tracking_modified FOREIGN KEY (modified_id) REFERENCES public.users(id);


--
-- Name: order_tracking fk_tracking_order; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_tracking
    ADD CONSTRAINT fk_tracking_order FOREIGN KEY (order_id) REFERENCES public.orders(id);


--
-- Name: order_tracking fk_tracking_status; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_tracking
    ADD CONSTRAINT fk_tracking_status FOREIGN KEY (order_status_id) REFERENCES public.order_statuses(id);


--
-- Name: users fk_users_created; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT fk_users_created FOREIGN KEY (created_id) REFERENCES public.users(id);


--
-- Name: users fk_users_modified; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT fk_users_modified FOREIGN KEY (modified_id) REFERENCES public.users(id);


--
-- Name: users fk_users_organization; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT fk_users_organization FOREIGN KEY (organization_id) REFERENCES public.organizations(id);


--
-- Name: users fk_users_role; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES public.roles(id);


--
-- Name: addresses; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;

--
-- Name: categories; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

--
-- Name: customers; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;

--
-- Name: order_items; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

--
-- Name: order_statuses; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.order_statuses ENABLE ROW LEVEL SECURITY;

--
-- Name: order_tracking; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.order_tracking ENABLE ROW LEVEL SECURITY;

--
-- Name: orders; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

--
-- Name: organizations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;

--
-- Name: payments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

--
-- Name: products; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

--
-- Name: roles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;

--
-- Name: sellers; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.sellers ENABLE ROW LEVEL SECURITY;

--
-- Name: users; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

--
-- PostgreSQL database dump complete
--

\unrestrict bTc0S7guyr2Wh1crfkW3oQt0xIfArgy5cb8oE3u0xgzQc2hWfb7qawAKdVUKyMg

