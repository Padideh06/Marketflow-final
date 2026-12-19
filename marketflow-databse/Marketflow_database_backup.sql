
-- ==========================================
-- MARKETFLOW DATABASE BACKUP
-- PostgreSQL / Neon
-- ==========================================

BEGIN;

-- 1. PRODUCTS TABLE
CREATE TABLE public.products (
    product_id integer GENERATED ALWAYS AS IDENTITY,
    product_name varchar(100) NOT NULL,
    price numeric(10,2) NOT NULL,
    stock integer DEFAULT 0 NOT NULL,
    CONSTRAINT products_pkey PRIMARY KEY (product_id),
    CONSTRAINT products_price_check CHECK (price > 0),
    CONSTRAINT products_stock_check CHECK (stock >= 0)
);

-- 2. ORDERS TABLE
CREATE TABLE public.orders (
    order_id varchar(50) NOT NULL,
    customer_name varchar(100) NOT NULL,
    total numeric(10,2) NOT NULL,
    payment_status varchar(20) NOT NULL,
    status varchar(30) NOT NULL,
    transaction_id varchar(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT orders_pkey PRIMARY KEY (order_id),
    CONSTRAINT orders_total_check CHECK (total >= 0)
);

-- 3. ORDER ITEMS TABLE
CREATE TABLE public.order_items (
    item_id integer GENERATED ALWAYS AS IDENTITY,
    order_id varchar(50) NOT NULL,
    product_id integer NOT NULL,
    quantity integer NOT NULL,
    unit_price numeric(10,2) NOT NULL,
    subtotal numeric(10,2) NOT NULL,
    CONSTRAINT order_items_pkey PRIMARY KEY (item_id),
    CONSTRAINT order_items_order_id_fkey
        FOREIGN KEY (order_id) REFERENCES public.orders(order_id),
    CONSTRAINT order_items_product_id_fkey
        FOREIGN KEY (product_id) REFERENCES public.products(product_id),
    CONSTRAINT order_items_unit_price_check CHECK (unit_price > 0),
    CONSTRAINT order_items_quantity_check CHECK (quantity > 0),
    CONSTRAINT order_items_subtotal_check CHECK (subtotal >= 0)
);

-- 4. INITIAL PRODUCTS
INSERT INTO public.products (product_id, product_name, price, stock)
OVERRIDING SYSTEM VALUE
VALUES
    (1, 'Wireless Headphone', 10.00, 10),
    (2, 'Gaming Mouse', 20.00, 10);

ALTER TABLE public.products
ALTER COLUMN product_id RESTART WITH 3;

COMMIT;



-- ==========================================
-- 5. MARKETFLOW ORDER PROCESSING FUNCTION
-- ==========================================

CREATE OR REPLACE FUNCTION public.process_marketflow_order(p_order jsonb)
RETURNS jsonb
LANGUAGE plpgsql
AS $function$
DECLARE
    v_order_id TEXT;
    v_customer_name TEXT;
    v_total NUMERIC(10,2);
    v_inserted_order_id TEXT;
    v_unavailable_products JSONB;
BEGIN
    -- 1. Validate incoming order
    IF p_order IS NULL OR jsonb_typeof(p_order) <> 'object' THEN
        RAISE EXCEPTION 'Invalid order data';
    END IF;

    v_order_id := p_order->>'orderId';
    v_customer_name := p_order->>'customerName';

    IF v_order_id IS NULL OR btrim(v_order_id) = '' THEN
        RAISE EXCEPTION 'Invalid order ID';
    END IF;

    IF v_customer_name IS NULL OR btrim(v_customer_name) = '' THEN
        RAISE EXCEPTION 'Invalid customer name';
    END IF;

    IF p_order->>'paymentStatus' IS DISTINCT FROM 'SUCCESS' THEN
        RAISE EXCEPTION 'Payment was not successful';
    END IF;

    IF jsonb_typeof(p_order->'products') IS DISTINCT FROM 'array'
       OR jsonb_array_length(p_order->'products') = 0 THEN
        RAISE EXCEPTION 'Order contains no products';
    END IF;

    -- 2. Validate product IDs and quantities
    IF EXISTS (
        SELECT 1
        FROM jsonb_array_elements(p_order->'products') AS item
        WHERE jsonb_typeof(item->'productId') IS DISTINCT FROM 'number'
           OR jsonb_typeof(item->'quantity') IS DISTINCT FROM 'number'
           OR (item->>'productId')::numeric <= 0
           OR (item->>'quantity')::numeric <= 0
           OR (item->>'productId')::numeric <> TRUNC((item->>'productId')::numeric)
           OR (item->>'quantity')::numeric <> TRUNC((item->>'quantity')::numeric)
           OR (item->>'productId')::numeric > 2147483647
           OR (item->>'quantity')::numeric > 2147483647
    ) THEN
        RAISE EXCEPTION 'Invalid product ID or quantity';
    END IF;

    -- 3. Check duplicate orders
    IF EXISTS (
        SELECT 1 FROM public.orders WHERE order_id = v_order_id
    ) THEN
        RETURN jsonb_build_object(
            'success', false,
            'duplicate', true,
            'insufficientStock', false,
            'orderId', v_order_id,
            'message', 'Order ID already exists'
        );
    END IF;

    -- 4. Lock requested products in consistent order
    PERFORM p.product_id
    FROM public.products p
    JOIN (
        SELECT (item->>'productId')::integer AS product_id
        FROM jsonb_array_elements(p_order->'products') AS item
        GROUP BY (item->>'productId')::integer
    ) requested ON p.product_id = requested.product_id
    ORDER BY p.product_id
    FOR UPDATE OF p;

    -- 5. Check whether requested products exist
    IF EXISTS (
        SELECT 1
        FROM (
            SELECT DISTINCT (item->>'productId')::integer AS product_id
            FROM jsonb_array_elements(p_order->'products') AS item
        ) requested
        LEFT JOIN public.products p ON p.product_id = requested.product_id
        WHERE p.product_id IS NULL
    ) THEN
        RAISE EXCEPTION 'One or more products do not exist';
    END IF;

    -- 6. Check available inventory
    SELECT COALESCE(
        jsonb_agg(
            jsonb_build_object(
                'productId', requested.product_id,
                'requested', requested.quantity,
                'available', p.stock
            )
        ),
        '[]'::jsonb
    )
    INTO v_unavailable_products
    FROM (
        SELECT
            (item->>'productId')::integer AS product_id,
            SUM((item->>'quantity')::integer) AS quantity
        FROM jsonb_array_elements(p_order->'products') AS item
        GROUP BY (item->>'productId')::integer
    ) requested
    JOIN public.products p ON p.product_id = requested.product_id
    WHERE p.stock < requested.quantity;

    IF jsonb_array_length(v_unavailable_products) > 0 THEN
        RETURN jsonb_build_object(
            'success', false,
            'duplicate', false,
            'insufficientStock', true,
            'orderId', v_order_id,
            'unavailableProducts', v_unavailable_products,
            'message', 'Insufficient inventory'
        );
    END IF;

    -- 7. Calculate total using database prices
    SELECT SUM(p.price * requested.quantity)
    INTO v_total
    FROM (
        SELECT
            (item->>'productId')::integer AS product_id,
            SUM((item->>'quantity')::integer) AS quantity
        FROM jsonb_array_elements(p_order->'products') AS item
        GROUP BY (item->>'productId')::integer
    ) requested
    JOIN public.products p ON p.product_id = requested.product_id;

    -- 8. Insert order and prevent concurrent duplicates
    INSERT INTO public.orders (
        order_id,
        customer_name,
        total,
        payment_status,
        status,
        transaction_id
    )
    VALUES (
        v_order_id,
        v_customer_name,
        v_total,
        'SUCCESS',
        'PAID',
        p_order->>'transactionId'
    )
    ON CONFLICT (order_id) DO NOTHING
    RETURNING order_id INTO v_inserted_order_id;

    IF v_inserted_order_id IS NULL THEN
        RETURN jsonb_build_object(
            'success', false,
            'duplicate', true,
            'insufficientStock', false,
            'orderId', v_order_id,
            'message', 'Order ID already exists'
        );
    END IF;

    -- 9. Insert order items
    INSERT INTO public.order_items (
        order_id,
        product_id,
        quantity,
        unit_price,
        subtotal
    )
    SELECT
        v_order_id,
        p.product_id,
        requested.quantity,
        p.price,
        p.price * requested.quantity
    FROM (
        SELECT
            (item->>'productId')::integer AS product_id,
            SUM((item->>'quantity')::integer) AS quantity
        FROM jsonb_array_elements(p_order->'products') AS item
        GROUP BY (item->>'productId')::integer
    ) requested
    JOIN public.products p ON p.product_id = requested.product_id;

    -- 10. Deduct inventory
    UPDATE public.products p
    SET stock = p.stock - requested.quantity
    FROM (
        SELECT
            (item->>'productId')::integer AS product_id,
            SUM((item->>'quantity')::integer) AS quantity
        FROM jsonb_array_elements(p_order->'products') AS item
        GROUP BY (item->>'productId')::integer
    ) requested
    WHERE p.product_id = requested.product_id;

    -- 11. Return successful confirmation
    RETURN jsonb_build_object(
        'success', true,
        'duplicate', false,
        'insufficientStock', false,
        'orderId', v_order_id,
        'customerName', v_customer_name,
        'total', v_total,
        'paymentStatus', 'SUCCESS',
        'status', 'PAID',
        'transactionId', p_order->>'transactionId',
        'message', 'Order placed successfully'
    );
END;
$function$;


