-- ==============================================================================
-- LES COMMISSIONAIRES — PRODUCTION DATABASE SCHEMA
-- Operating Company: Cross Pixel Agency
-- Markets: Goma, Bukavu, Kinshasa, Lubumbashi (DRC)
-- Slogan: « Votre confiance, notre commission. »
-- ==============================================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ==============================================================================
-- ENUM TYPES
-- ==============================================================================

DO $$ BEGIN
    CREATE TYPE user_role_enum AS ENUM (
        'guest',
        'customer',
        'property_buyer',
        'tenant',
        'property_owner',
        'vehicle_buyer',
        'vehicle_seller',
        'real_estate_agent',
        'automotive_agent',
        'commissionaire',
        'admin',
        'super_admin'
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE property_category_enum AS ENUM (
        'house',
        'villa',
        'apartment',
        'studio',
        'furnished_apartment',
        'student_housing',
        'office',
        'shop',
        'commercial_building',
        'warehouse',
        'business_premises',
        'land_residential',
        'land_commercial',
        'land_agricultural'
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE property_transaction_enum AS ENUM (
        'sale',
        'long_term_rental',
        'short_term_rental'
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE vehicle_category_enum AS ENUM (
        'sedan',
        'suv',
        '4x4',
        'pickup',
        'truck',
        'bus',
        'van',
        'minibus',
        'motorcycle',
        'commercial'
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE vehicle_transaction_enum AS ENUM (
        'sale',
        'rental',
        'brokerage',
        'sourcing'
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE vehicle_condition_enum AS ENUM (
        'new',
        'used',
        'excellent',
        'good',
        'needs_repair'
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE transmission_enum AS ENUM (
        'manual',
        'automatic'
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE fuel_enum AS ENUM (
        'petrol',
        'diesel',
        'hybrid',
        'electric'
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE currency_enum AS ENUM (
        'USD',
        'CDF'
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE listing_status_enum AS ENUM (
        'draft',
        'pending_review',
        'published',
        'reserved',
        'sold',
        'rented',
        'rejected',
        'expired',
        'suspended'
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE booking_type_enum AS ENUM (
        'property_visit',
        'vehicle_inspection',
        'test_drive'
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE booking_status_enum AS ENUM (
        'pending',
        'confirmed',
        'completed',
        'cancelled',
        'rescheduled'
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE payment_status_enum AS ENUM (
        'pending',
        'processing',
        'confirmed',
        'failed',
        'cancelled',
        'refunded'
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE payment_method_enum AS ENUM (
        'mpesa',
        'airtel_money',
        'orange_money',
        'bank_transfer',
        'cash_agency'
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE verification_status_enum AS ENUM (
        'not_submitted',
        'pending',
        'under_review',
        'verified',
        'rejected',
        'expired'
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE offer_status_enum AS ENUM (
        'pending',
        'accepted',
        'rejected',
        'countered',
        'withdrawn'
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ==============================================================================
-- CORE TABLES
-- ==============================================================================

-- 1. Profiles & Users
CREATE TABLE IF NOT EXISTS profiles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    phone VARCHAR(50) UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    avatar_url TEXT,
    bio TEXT,
    city VARCHAR(100) DEFAULT 'Goma',
    address TEXT,
    preferred_language VARCHAR(10) DEFAULT 'fr',
    preferred_currency currency_enum DEFAULT 'USD',
    kyc_status verification_status_enum DEFAULT 'not_submitted',
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. User Roles (Support multiple roles per user)
CREATE TABLE IF NOT EXISTS user_roles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    role user_role_enum NOT NULL,
    granted_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    granted_by UUID REFERENCES profiles(id),
    CONSTRAINT unique_user_role UNIQUE (user_id, role)
);

-- 3. Geography: Cities (DRC)
CREATE TABLE IF NOT EXISTS cities (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL UNIQUE,
    province VARCHAR(100) NOT NULL,
    country VARCHAR(100) DEFAULT 'DR Congo',
    latitude DECIMAL(10, 7),
    longitude DECIMAL(10, 7),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 4. Geography: Neighborhoods & Communes
CREATE TABLE IF NOT EXISTS neighborhoods (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    city_id UUID NOT NULL REFERENCES cities(id) ON DELETE CASCADE,
    name VARCHAR(120) NOT NULL,
    commune VARCHAR(120) NOT NULL,
    is_popular BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_neighborhood_city UNIQUE (city_id, name, commune)
);

-- 5. Properties (Immobilier)
CREATE TABLE IF NOT EXISTS properties (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    owner_id UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
    assigned_agent_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
    title VARCHAR(255) NOT NULL,
    slug VARCHAR(300) UNIQUE,
    description TEXT NOT NULL,
    category property_category_enum NOT NULL,
    transaction_type property_transaction_enum NOT NULL,
    price DECIMAL(14, 2) NOT NULL,
    currency currency_enum DEFAULT 'USD',
    city_id UUID NOT NULL REFERENCES cities(id) ON DELETE RESTRICT,
    neighborhood_id UUID NOT NULL REFERENCES neighborhoods(id) ON DELETE RESTRICT,
    approximate_address VARCHAR(255) NOT NULL,
    -- PROTECTED LOCATION FIELDS (Never publicly exposed without authorized visit booking)
    exact_gps_lat DECIMAL(10, 7),
    exact_gps_lng DECIMAL(10, 7),
    exact_address_details TEXT,
    -- SPECIFICATIONS
    bedrooms INT DEFAULT 0,
    bathrooms INT DEFAULT 0,
    living_rooms INT DEFAULT 1,
    kitchens INT DEFAULT 1,
    property_surface_m2 DECIMAL(10, 2),
    land_surface_m2 DECIMAL(10, 2),
    is_furnished BOOLEAN DEFAULT FALSE,
    has_water BOOLEAN DEFAULT TRUE,
    has_electricity BOOLEAN DEFAULT TRUE,
    has_parking BOOLEAN DEFAULT FALSE,
    road_accessibility VARCHAR(100) DEFAULT 'Accessible en voiture',
    security_details TEXT,
    -- BUSINESS & STATUS
    status listing_status_enum DEFAULT 'pending_review',
    is_featured BOOLEAN DEFAULT FALSE,
    is_verified BOOLEAN DEFAULT FALSE,
    visit_fee DECIMAL(10, 2) DEFAULT 10.00,
    views_count INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 6. Vehicles (Automobile)
CREATE TABLE IF NOT EXISTS vehicles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    seller_id UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
    assigned_agent_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
    brand VARCHAR(100) NOT NULL,
    model VARCHAR(100) NOT NULL,
    year INT NOT NULL,
    title VARCHAR(255) NOT NULL,
    slug VARCHAR(300) UNIQUE,
    description TEXT NOT NULL,
    price DECIMAL(14, 2) NOT NULL,
    currency currency_enum DEFAULT 'USD',
    category vehicle_category_enum NOT NULL,
    transaction_type vehicle_transaction_enum NOT NULL DEFAULT 'sale',
    condition vehicle_condition_enum NOT NULL DEFAULT 'used',
    mileage_km INT DEFAULT 0,
    transmission transmission_enum NOT NULL DEFAULT 'automatic',
    fuel_type fuel_enum NOT NULL DEFAULT 'petrol',
    engine_capacity_cc INT,
    color VARCHAR(60),
    seating_capacity INT DEFAULT 5,
    registration_number VARCHAR(80),
    city_id UUID NOT NULL REFERENCES cities(id) ON DELETE RESTRICT,
    neighborhood_id UUID NOT NULL REFERENCES neighborhoods(id) ON DELETE RESTRICT,
    -- BUSINESS & STATUS
    status listing_status_enum DEFAULT 'pending_review',
    is_featured BOOLEAN DEFAULT FALSE,
    is_verified BOOLEAN DEFAULT FALSE,
    inspection_fee DECIMAL(10, 2) DEFAULT 15.00,
    test_drive_fee DECIMAL(10, 2) DEFAULT 10.00,
    views_count INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 7. Media Gallery for Properties & Vehicles
CREATE TABLE IF NOT EXISTS listing_images (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    listing_type VARCHAR(20) NOT NULL CHECK (listing_type IN ('property', 'vehicle')),
    listing_id UUID NOT NULL,
    image_url TEXT NOT NULL,
    thumbnail_url TEXT,
    is_primary BOOLEAN DEFAULT FALSE,
    display_order INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 8. User Favorites
CREATE TABLE IF NOT EXISTS favorites (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    listing_type VARCHAR(20) NOT NULL CHECK (listing_type IN ('property', 'vehicle')),
    listing_id UUID NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_user_favorite UNIQUE (user_id, listing_type, listing_id)
);

-- 9. Inquiries & Messaging
CREATE TABLE IF NOT EXISTS conversations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    listing_type VARCHAR(20) CHECK (listing_type IN ('property', 'vehicle')),
    listing_id UUID,
    participant1_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    participant2_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    last_message_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    sender_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    message_text TEXT NOT NULL,
    attachment_url TEXT,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 10. Offers & Negotiations
CREATE TABLE IF NOT EXISTS offers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    listing_type VARCHAR(20) NOT NULL CHECK (listing_type IN ('property', 'vehicle')),
    listing_id UUID NOT NULL,
    buyer_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    seller_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    offer_amount DECIMAL(14, 2) NOT NULL,
    currency currency_enum DEFAULT 'USD',
    notes TEXT,
    status offer_status_enum DEFAULT 'pending',
    counter_amount DECIMAL(14, 2),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 11. Bookings (Visits, Inspections, Test-drives)
CREATE TABLE IF NOT EXISTS bookings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    booking_type booking_type_enum NOT NULL,
    listing_type VARCHAR(20) NOT NULL CHECK (listing_type IN ('property', 'vehicle')),
    listing_id UUID NOT NULL,
    customer_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    agent_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
    scheduled_date DATE NOT NULL,
    scheduled_time_slot VARCHAR(50) NOT NULL,
    fee_amount DECIMAL(10, 2) DEFAULT 0.00,
    currency currency_enum DEFAULT 'USD',
    payment_status payment_status_enum DEFAULT 'pending',
    booking_status booking_status_enum DEFAULT 'pending',
    customer_notes TEXT,
    agent_notes TEXT,
    location_disclosed BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 12. Commercial Transactions
CREATE TABLE IF NOT EXISTS transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    reference_number VARCHAR(100) UNIQUE NOT NULL,
    listing_type VARCHAR(20) NOT NULL CHECK (listing_type IN ('property', 'vehicle')),
    listing_id UUID NOT NULL,
    buyer_id UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
    seller_id UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
    agent_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
    total_amount DECIMAL(14, 2) NOT NULL,
    currency currency_enum DEFAULT 'USD',
    transaction_type VARCHAR(50) NOT NULL,
    status payment_status_enum DEFAULT 'pending',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP WITH TIME ZONE
);

-- 13. Payments (M-Pesa, Airtel, Orange, Bank Wire)
CREATE TABLE IF NOT EXISTS payments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    transaction_id UUID REFERENCES transactions(id) ON DELETE SET NULL,
    booking_id UUID REFERENCES bookings(id) ON DELETE SET NULL,
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
    amount DECIMAL(14, 2) NOT NULL,
    currency currency_enum DEFAULT 'USD',
    payment_method payment_method_enum NOT NULL,
    provider_reference VARCHAR(150),
    external_tx_id VARCHAR(150),
    customer_phone VARCHAR(50),
    status payment_status_enum DEFAULT 'pending',
    metadata JSONB,
    idempotency_key VARCHAR(100) UNIQUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    confirmed_at TIMESTAMP WITH TIME ZONE
);

-- 14. Commission Rules & Calculations
CREATE TABLE IF NOT EXISTS commission_rules (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    rule_name VARCHAR(150) NOT NULL,
    listing_type VARCHAR(20) NOT NULL CHECK (listing_type IN ('property', 'vehicle', 'booking')),
    transaction_type VARCHAR(50) NOT NULL,
    calculation_type VARCHAR(20) NOT NULL CHECK (calculation_type IN ('fixed', 'percentage')),
    rate_or_amount DECIMAL(10, 2) NOT NULL,
    platform_share_percentage DECIMAL(5, 2) DEFAULT 50.00,
    agent_share_percentage DECIMAL(5, 2) DEFAULT 50.00,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS commissions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    transaction_id UUID REFERENCES transactions(id) ON DELETE CASCADE,
    booking_id UUID REFERENCES bookings(id) ON DELETE CASCADE,
    agent_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
    total_commission_amount DECIMAL(14, 2) NOT NULL,
    platform_amount DECIMAL(14, 2) NOT NULL,
    agent_amount DECIMAL(14, 2) NOT NULL,
    seller_proceeds DECIMAL(14, 2) DEFAULT 0.00,
    currency currency_enum DEFAULT 'USD',
    status VARCHAR(30) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'paid')),
    paid_at TIMESTAMP WITH TIME ZONE,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 15. Verification Documents (KYC)
CREATE TABLE IF NOT EXISTS verification_documents (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    target_type VARCHAR(50) NOT NULL,
    target_id UUID,
    document_type VARCHAR(80) NOT NULL,
    document_url TEXT NOT NULL,
    status verification_status_enum DEFAULT 'pending',
    admin_notes TEXT,
    reviewed_by UUID REFERENCES profiles(id),
    reviewed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 16. Reviews & Ratings
CREATE TABLE IF NOT EXISTS reviews (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    reviewer_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    target_user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    listing_type VARCHAR(20) CHECK (listing_type IN ('property', 'vehicle')),
    listing_id UUID,
    rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
    comment TEXT,
    is_verified_transaction BOOLEAN DEFAULT FALSE,
    is_moderated BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 17. In-App Notifications
CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    link TEXT,
    type VARCHAR(50) DEFAULT 'info',
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 18. Audit Logs
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
    action VARCHAR(100) NOT NULL,
    target_entity VARCHAR(100) NOT NULL,
    target_id UUID,
    details JSONB,
    ip_address VARCHAR(45),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 19. Platform Settings
CREATE TABLE IF NOT EXISTS platform_settings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    setting_key VARCHAR(100) UNIQUE NOT NULL,
    setting_value JSONB NOT NULL,
    description TEXT,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ==============================================================================
-- INDEXES FOR MAXIMUM QUERY PERFORMANCE
-- ==============================================================================

CREATE INDEX IF NOT EXISTS idx_properties_city ON properties(city_id);
CREATE INDEX IF NOT EXISTS idx_properties_neighborhood ON properties(neighborhood_id);
CREATE INDEX IF NOT EXISTS idx_properties_category ON properties(category);
CREATE INDEX IF NOT EXISTS idx_properties_transaction ON properties(transaction_type);
CREATE INDEX IF NOT EXISTS idx_properties_status ON properties(status);
CREATE INDEX IF NOT EXISTS idx_properties_price ON properties(price);
CREATE INDEX IF NOT EXISTS idx_properties_owner ON properties(owner_id);
CREATE INDEX IF NOT EXISTS idx_properties_agent ON properties(assigned_agent_id);

CREATE INDEX IF NOT EXISTS idx_vehicles_city ON vehicles(city_id);
CREATE INDEX IF NOT EXISTS idx_vehicles_brand ON vehicles(brand);
CREATE INDEX IF NOT EXISTS idx_vehicles_category ON vehicles(category);
CREATE INDEX IF NOT EXISTS idx_vehicles_status ON vehicles(status);
CREATE INDEX IF NOT EXISTS idx_vehicles_price ON vehicles(price);
CREATE INDEX IF NOT EXISTS idx_vehicles_seller ON vehicles(seller_id);
CREATE INDEX IF NOT EXISTS idx_vehicles_agent ON vehicles(assigned_agent_id);

CREATE INDEX IF NOT EXISTS idx_listing_images_ref ON listing_images(listing_type, listing_id);
CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings(customer_id);
CREATE INDEX IF NOT EXISTS idx_bookings_agent ON bookings(agent_id);
CREATE INDEX IF NOT EXISTS idx_bookings_date ON bookings(scheduled_date);
CREATE INDEX IF NOT EXISTS idx_payments_user ON payments(user_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);
CREATE INDEX IF NOT EXISTS idx_commissions_agent ON commissions(agent_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);
