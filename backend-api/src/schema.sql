-- Schema Top Climat MD. Rulează automat la pornire (CREATE TABLE IF NOT EXISTS).
-- Datele și orele programărilor sunt în ora locală a Chișinăului (Europe/Chisinau).

-- Personalul cu acces la panoul de administrare
CREATE TABLE IF NOT EXISTS users (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(120) NOT NULL,
    role ENUM('admin', 'manager') NOT NULL DEFAULT 'manager',
    session_version INT UNSIGNED NOT NULL DEFAULT 0,
    last_login_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- CRM: un client = un număr de telefon
CREATE TABLE IF NOT EXISTS customers (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    email VARCHAR(255) NULL,
    address VARCHAR(500) NULL,
    lang ENUM('ro', 'ru') NOT NULL DEFAULT 'ro',
    source VARCHAR(40) NOT NULL DEFAULT 'site',
    stage ENUM('lead', 'client', 'vip', 'lost') NOT NULL DEFAULT 'lead',
    notes TEXT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_customers_phone (phone),
    KEY idx_customers_name (full_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS products (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    slug VARCHAR(160) NOT NULL,
    brand VARCHAR(60) NOT NULL,
    model VARCHAR(160) NOT NULL,
    series VARCHAR(80) NULL,
    btu INT UNSIGNED NOT NULL,
    area_m2 SMALLINT UNSIGNED NOT NULL,
    energy_class VARCHAR(8) NOT NULL,
    inverter TINYINT(1) NOT NULL DEFAULT 0,
    wifi TINYINT(1) NOT NULL DEFAULT 0,
    price_mdl INT UNSIGNED NOT NULL,
    old_price_mdl INT UNSIGNED NULL,
    stock ENUM('in_stock', 'on_order', 'out') NOT NULL DEFAULT 'in_stock',
    image_url VARCHAR(500) NULL,
    description_ro TEXT NULL,
    description_ru TEXT NULL,
    specs TEXT NULL,
    featured TINYINT(1) NOT NULL DEFAULT 0,
    active TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_products_slug (slug),
    KEY idx_products_active_price (active, price_mdl)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS technicians (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    phone VARCHAR(20) NULL,
    active TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Comenzi de produse (plata la livrare / montaj)
CREATE TABLE IF NOT EXISTS orders (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(16) NOT NULL,
    customer_id INT UNSIGNED NOT NULL,
    status ENUM('new', 'confirmed', 'delivered', 'completed', 'cancelled') NOT NULL DEFAULT 'new',
    with_installation TINYINT(1) NOT NULL DEFAULT 0,
    address VARCHAR(500) NULL,
    customer_notes TEXT NULL,
    internal_notes TEXT NULL,
    products_mdl INT UNSIGNED NOT NULL DEFAULT 0,
    installation_mdl INT UNSIGNED NOT NULL DEFAULT 0,
    total_mdl INT UNSIGNED NOT NULL DEFAULT 0,
    lang ENUM('ro', 'ru') NOT NULL DEFAULT 'ro',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_orders_code (code),
    KEY idx_orders_customer (customer_id),
    KEY idx_orders_status (status),
    CONSTRAINT fk_orders_customer FOREIGN KEY (customer_id) REFERENCES customers(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS order_items (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    order_id INT UNSIGNED NOT NULL,
    product_id INT UNSIGNED NULL,
    title VARCHAR(255) NOT NULL,
    btu INT UNSIGNED NULL,
    qty SMALLINT UNSIGNED NOT NULL DEFAULT 1,
    unit_price_mdl INT UNSIGNED NOT NULL,
    KEY idx_items_order (order_id),
    CONSTRAINT fk_items_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Lucrări programate: montaj, mentenanță, reparație, diagnostic
CREATE TABLE IF NOT EXISTS bookings (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(16) NOT NULL,
    customer_id INT UNSIGNED NOT NULL,
    order_id INT UNSIGNED NULL,
    service VARCHAR(30) NOT NULL,
    units TINYINT UNSIGNED NOT NULL DEFAULT 1,
    day DATE NOT NULL,
    slot CHAR(5) NOT NULL,
    address VARCHAR(500) NOT NULL,
    status ENUM('new', 'confirmed', 'in_progress', 'done', 'cancelled') NOT NULL DEFAULT 'new',
    technician_id INT UNSIGNED NULL,
    estimate_mdl INT UNSIGNED NULL,
    final_mdl INT UNSIGNED NULL,
    customer_notes TEXT NULL,
    internal_notes TEXT NULL,
    lang ENUM('ro', 'ru') NOT NULL DEFAULT 'ro',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_bookings_code (code),
    KEY idx_bookings_day (day, slot),
    KEY idx_bookings_customer (customer_id),
    CONSTRAINT fk_bookings_customer FOREIGN KEY (customer_id) REFERENCES customers(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Ore / zile blocate de administrator (slot '*' = toată ziua)
CREATE TABLE IF NOT EXISTS blocked_slots (
    day DATE NOT NULL,
    slot CHAR(5) NOT NULL,
    reason VARCHAR(200) NULL,
    PRIMARY KEY (day, slot)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- CRM: istoricul fiecărui client (note, apeluri, mesaje, schimbări de status)
CREATE TABLE IF NOT EXISTS activities (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    customer_id INT UNSIGNED NOT NULL,
    kind ENUM('note', 'call', 'message', 'order', 'booking', 'status') NOT NULL,
    body TEXT NOT NULL,
    ref_code VARCHAR(16) NULL,
    created_by VARCHAR(120) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_activities_customer (customer_id, created_at),
    CONSTRAINT fk_activities_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Setări editabile din panou (datele firmei, program, prețuri, texte), ca JSON
CREATE TABLE IF NOT EXISTS settings (
    name VARCHAR(40) PRIMARY KEY,
    value MEDIUMTEXT NOT NULL,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Serviciile care se pot programa (editabile din panou)
CREATE TABLE IF NOT EXISTS services (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(30) NOT NULL,
    name_ro VARCHAR(120) NOT NULL,
    name_ru VARCHAR(120) NOT NULL,
    desc_ro TEXT NULL,
    desc_ru TEXT NULL,
    from_mdl INT UNSIGNED NOT NULL DEFAULT 0,
    per_unit TINYINT(1) NOT NULL DEFAULT 0,
    active TINYINT(1) NOT NULL DEFAULT 1,
    sort SMALLINT NOT NULL DEFAULT 0,
    UNIQUE KEY uq_services_code (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Pozele încărcate din panou. Stau în baza de date ca să nu se piardă la redeploy pe Hostinger.
CREATE TABLE IF NOT EXISTS images (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    mime VARCHAR(40) NOT NULL,
    bytes MEDIUMBLOB NOT NULL,
    size INT UNSIGNED NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
