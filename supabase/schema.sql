-- ============================================================================
-- Thirupathi Steels — Authoritative Supabase (PostgreSQL) Schema, Seed & RPCs
-- Run this script once in your Supabase Dashboard -> SQL Editor.
-- Units: Kilograms (kg) with precision NUMERIC(14, 3)
-- Status thresholds:
--   out_of_stock: quantity_kg <= 0
--   low_stock:    0 < quantity_kg <= low_stock_threshold_kg (yard_settings, 1500 unless changed)
--   in_stock:     quantity_kg > low_stock_threshold_kg
-- ============================================================================

-- 0. Schema Migration History
CREATE TABLE IF NOT EXISTS schema_migrations (
  version VARCHAR(100) PRIMARY KEY,
  applied_at TIMESTAMPTZ DEFAULT NOW()
);

-- 1. Approved Brands Table (5 approved brands)
CREATE TABLE IF NOT EXISTS brands (
  id VARCHAR(50) PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  category VARCHAR(50) NOT NULL,
  tagline VARCHAR(255),
  description TEXT,
  features TEXT,
  logo VARCHAR(255),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_brands_is_active ON brands(is_active);

-- 2. Supported Diameters Table (6 standard diameters)
CREATE TABLE IF NOT EXISTS diameters (
  id VARCHAR(20) PRIMARY KEY,
  diameter_mm INTEGER NOT NULL UNIQUE,
  weight_kg_per_meter NUMERIC(6, 3) NOT NULL,
  primary_use VARCHAR(255),
  description TEXT,
  image VARCHAR(500),
  standard_grades VARCHAR(100) DEFAULT 'Fe 550D, Fe 500D',
  key_applications TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_diameters_mm ON diameters(diameter_mm);

-- 3. Stock Lots (Physical yard inventory stored strictly in Kilograms)
CREATE TABLE IF NOT EXISTS stock_lots (
  id TEXT PRIMARY KEY,
  lot_number VARCHAR(100) UNIQUE NOT NULL,
  brand_id VARCHAR(50) NOT NULL REFERENCES brands(id) ON DELETE RESTRICT,
  diameter_id VARCHAR(20) NOT NULL REFERENCES diameters(id) ON DELETE RESTRICT,
  grade VARCHAR(50) NOT NULL DEFAULT 'Fe 550D',
  quantity_kg NUMERIC(14, 3) NOT NULL CHECK (quantity_kg >= 0),
  location VARCHAR(150) NOT NULL DEFAULT 'Salem Main Yard',
  bay_number VARCHAR(50),
  mfg_batch_no VARCHAR(100),
  stock_status VARCHAR(20) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_stock_lots_brand ON stock_lots(brand_id);
CREATE INDEX IF NOT EXISTS idx_stock_lots_diameter ON stock_lots(diameter_id);
CREATE INDEX IF NOT EXISTS idx_stock_lots_status ON stock_lots(stock_status);
CREATE INDEX IF NOT EXISTS idx_stock_lots_active ON stock_lots(is_active);
CREATE INDEX IF NOT EXISTS idx_stock_lots_updated ON stock_lots(updated_at);

-- 4. Stock Movements (Immutable audit log)
CREATE TABLE IF NOT EXISTS stock_movements (
  id TEXT PRIMARY KEY,
  lot_id TEXT NOT NULL REFERENCES stock_lots(id) ON DELETE RESTRICT,
  movement_type VARCHAR(50) NOT NULL,
  quantity_delta_kg NUMERIC(14, 3) NOT NULL,
  previous_quantity_kg NUMERIC(14, 3) NOT NULL,
  new_quantity_kg NUMERIC(14, 3) NOT NULL CHECK (new_quantity_kg >= 0),
  reason TEXT NOT NULL,
  reference_no VARCHAR(100),
  idempotency_key VARCHAR(120) UNIQUE,
  performed_by VARCHAR(100) NOT NULL,
  performed_by_id TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_movements_lot_id ON stock_movements(lot_id);
CREATE INDEX IF NOT EXISTS idx_movements_type ON stock_movements(movement_type);
CREATE INDEX IF NOT EXISTS idx_movements_created ON stock_movements(created_at);

-- 5. Admin Users
CREATE TABLE IF NOT EXISTS admin_users (
  id TEXT PRIMARY KEY,
  username VARCHAR(100) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(150) NOT NULL,
  role VARCHAR(50) NOT NULL DEFAULT 'yard_manager',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_admin_users_username ON admin_users(username);

-- 6. Legacy Products Table
CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  category VARCHAR(100) NOT NULL,
  grade VARCHAR(50) NOT NULL,
  brand VARCHAR(100) NOT NULL,
  unit VARCHAR(20) NOT NULL DEFAULT 'Kg',
  description TEXT,
  image VARCHAR(500),
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Bills (Inward invoices linked to stock lots and movements)
CREATE TABLE IF NOT EXISTS bills (
  id TEXT PRIMARY KEY,
  bill_number VARCHAR(100) NOT NULL UNIQUE,
  bill_date DATE NOT NULL,
  supplier VARCHAR(255) NOT NULL,
  image_url VARCHAR(500),
  notes TEXT,
  total_amount NUMERIC(14, 2),
  stock_lot_id TEXT REFERENCES stock_lots(id) ON DELETE SET NULL,
  stock_movement_id TEXT REFERENCES stock_movements(id) ON DELETE SET NULL,
  vehicle_no VARCHAR(100),
  quantity_kg NUMERIC(14, 3) NOT NULL DEFAULT 0,
  rate_per_kg NUMERIC(12, 2),
  subtotal_amount NUMERIC(14, 2),
  tax_rate_percent NUMERIC(5, 2) DEFAULT 18.00,
  tax_amount NUMERIC(14, 2),
  payment_status VARCHAR(50) DEFAULT 'paid',
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  created_by_id TEXT,
  created_by_name VARCHAR(100) DEFAULT 'Salem Yard Admin',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_bills_stock_lot ON bills(stock_lot_id);
CREATE INDEX IF NOT EXISTS idx_bills_date ON bills(bill_date);
CREATE INDEX IF NOT EXISTS idx_bills_supplier ON bills(supplier);
CREATE INDEX IF NOT EXISTS idx_bills_archived ON bills(is_archived);

-- 8. Bill Documents (Private document metadata)
CREATE TABLE IF NOT EXISTS bill_documents (
  id TEXT PRIMARY KEY,
  bill_id TEXT NOT NULL REFERENCES bills(id) ON DELETE CASCADE,
  document_type VARCHAR(50) NOT NULL,
  original_filename VARCHAR(255) NOT NULL,
  storage_filename VARCHAR(255) NOT NULL UNIQUE,
  storage_path VARCHAR(500) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  file_size_bytes BIGINT NOT NULL,
  file_hash_sha256 VARCHAR(64) NOT NULL,
  uploaded_by_id TEXT,
  uploaded_by_name VARCHAR(100) NOT NULL DEFAULT 'Salem Yard Admin',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_bill_docs_bill_id ON bill_documents(bill_id);
CREATE INDEX IF NOT EXISTS idx_bill_docs_type ON bill_documents(document_type);
CREATE INDEX IF NOT EXISTS idx_bill_docs_active ON bill_documents(is_active);
CREATE INDEX IF NOT EXISTS idx_bill_docs_created ON bill_documents(created_at);

-- 9. Gallery Images
CREATE TABLE IF NOT EXISTS gallery_images (
  id TEXT PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  category VARCHAR(100) NOT NULL DEFAULT 'Yard Infrastructure',
  image_url VARCHAR(500) NOT NULL,
  description TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_gallery_images_active ON gallery_images(is_active);
CREATE INDEX IF NOT EXISTS idx_gallery_images_order ON gallery_images(display_order);

-- 10. Yard Bays
CREATE TABLE IF NOT EXISTS yard_bays (
  id VARCHAR(50) PRIMARY KEY,
  bay_code VARCHAR(50) UNIQUE NOT NULL,
  name VARCHAR(150) NOT NULL,
  section VARCHAR(100) NOT NULL,
  primary_diameters VARCHAR(100) NOT NULL DEFAULT '',
  max_capacity_mt NUMERIC(10, 2) NOT NULL DEFAULT 45.00,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_yard_bays_code ON yard_bays(bay_code);
CREATE INDEX IF NOT EXISTS idx_yard_bays_is_active ON yard_bays(is_active);

-- 11. Yard Settings
CREATE TABLE IF NOT EXISTS yard_settings (
  key VARCHAR(100) PRIMARY KEY,
  value TEXT NOT NULL,
  label VARCHAR(200),
  category VARCHAR(50) DEFAULT 'operational',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- Seed Reference Data (Idempotent)
-- ============================================================================

INSERT INTO brands (id, name, category, tagline, description, features, logo, is_active, display_order)
VALUES
  ('tata-tiscon', 'TATA TISCON', 'Primary Steel', 'Super Ductile Fe 550D Rebars', 'India’s benchmark primary steel rebar engineered from virgin iron ore. Delivers supreme ductility, superior seismic resistance, and consistent rib geometry for high-rise infrastructure.', 'Fe 550D Super Ductile, Virgin Iron Ore Base, BIS 1786 Certified', '/images/brands/tata-tiscon.webp', TRUE, 1),
  ('suryadev', 'SURYADEV', 'Secondary Steel', 'High Tensile Fe 550D Rebars', 'Engineered with advanced quenching and self-tempering technology, Suryadev TMT bars deliver excellent yield strength, high bendability, and superior corrosion resistance for construction.', 'Fe 550D Grade, Thermex Quenching Tech, Optimal Rib Design', '/images/brands/suryadev.png', TRUE, 2),
  ('agni', 'AGNI', 'Secondary Steel', 'Reliable South Indian Rebars', 'A widely preferred South Indian brand renowned for its consistent thermal resistance, robust weldability, and balanced mechanical strength for all types of residential and commercial structures.', 'Fe 550D High Tensile, Excellent Weldability, High Fire Resistance', '/images/brands/agni.svg', TRUE, 3),
  ('ssi', 'SSI TMT', 'Secondary Steel', 'Quality TMT Steel Solutions', 'Manufactured under strict process controls to ensure uniform tensile properties, superior concrete adhesion, and long-lasting structural integrity across various construction projects.', 'Fe 500D / 550D, Uniform Weight & Ribs, Cost-Effective Reliability', '/images/brands/ssi.png', TRUE, 4),
  ('chakraa', 'JPR', 'Secondary Steel', 'High Ductility Fe 550D Rebars', 'High-grade reinforcement steel bars manufactured to meet Indian standard tolerances, offering optimal elongation, bendability, and dependable performance in civil foundations.', 'Fe 550D Standard, Enhanced Elongation, Strong Concrete Bonding', '/images/brands/jpr.png', TRUE, 5)
ON CONFLICT (id) DO NOTHING;

INSERT INTO diameters (id, diameter_mm, weight_kg_per_meter, primary_use, description, image, standard_grades, key_applications, is_active, display_order)
VALUES
  ('d-8mm', 8, 0.395, 'Column lateral ties & beam shear stirrups', 'High-bendability 8 mm TMT steel bar designed specifically for column ties, beam stirrups, and residential slab reinforcement with superior anti-cracking flexibility.', '/images/products/rebar-bundle.jpg', 'Fe 550D, Fe 500D', 'Column lateral ties, Beam shear stirrups, Roof & floor slabs, Parapet walls', TRUE, 1),
  ('d-10mm', 10, 0.617, 'Two-way slabs, staircases & residential lintels', 'Versatile 10 mm TMT rebar offering the ideal balance between tensile strength and ductility. Primarily utilized for two-way slab meshes, staircases, and residential lintel beams.', '/images/products/rebar-bundle.jpg', 'Fe 550D, Fe 500D', 'Two-way RCC slabs, Cantilever chajjas, Staircase reinforcement, Lintel beams', TRUE, 2),
  ('d-12mm', 12, 0.888, 'Primary column bars, foundation footings & beams', 'The most widely specified structural rebar in construction. Engineered for primary longitudinal reinforcement in building columns, load-bearing frames, and plinth beams.', '/images/products/rebar-bundle.jpg', 'Fe 550D, Fe 500D', 'Primary column bars, Plinth & tie beams, Foundation footings, Retaining walls', TRUE, 3),
  ('d-16mm', 16, 1.580, 'Multi-storey columns & transfer girders', 'Heavy-duty 16 mm TMT rebar designed for multi-storey residential and commercial load transfer. Features deep ribs for exceptional concrete anchorage and shear resistance.', '/images/products/rebar-bundle.jpg', 'Fe 550D, Fe 500D', 'Multi-storey columns, Heavy transfer girders, Combined footings, Water tank walls', TRUE, 4),
  ('d-20mm', 20, 2.470, 'Heavy columns, raft foundations & bridge piers', 'High-mass 20 mm industrial rebar manufactured to withstand immense compressive and tensile stresses in basements, bridge culverts, and heavy commercial foundation rafts.', '/images/products/rebar-bundle.jpg', 'Fe 550D, Fe 500D', 'Raft foundation mats, Bridge piers & culverts, High-load commercial columns, Industrial slabs', TRUE, 5),
  ('d-25mm', 25, 3.850, 'Heavy civil infrastructure & high-rise cores', 'Specialist 25 mm high-tensile rebar for mega-projects, civil infrastructure, pile caps, and heavy industrial plant foundations requiring certified seismic energy absorption.', '/images/products/rebar-bundle.jpg', 'Fe 550D, Fe 500D', 'Heavy pile caps, High-rise core shear walls, Highway infrastructure, Heavy machine foundations', TRUE, 6)
ON CONFLICT (id) DO NOTHING;

INSERT INTO gallery_images (id, title, category, image_url, description, display_order, is_active)
VALUES
  ('gal-yard-overview', 'Salem Main Stockyard & Rebar Storage Bays', 'Yard Infrastructure', '/images/home/steel-yard-hero.jpg', 'Expansive covered storage facility housing primary and secondary TMT rebars under weather protection to preserve surface finish and rib sharpness.', 1, TRUE),
  ('gal-rebar-bundles', 'Factory-Tagged TMT Rebar Bundles', 'Certified Products', '/images/products/rebar-bundle.jpg', 'Standard 12-meter bundles strapped with manufacturer inspection tags, heat identification numbers, and grade markings.', 2, TRUE),
  ('gal-fleet-logistics', 'Transit Fleet & Immediate Dispatch Logistics', 'Logistics Fleet', '/images/home/cta-banner.jpg', 'Heavy transport trailers and commercial flatbeds loaded directly via overhead gantry systems for prompt delivery across Tamil Nadu.', 3, TRUE),
  ('gal-rebar-inspection', 'Thermo-Mechanically Treated Rebar Rib Profile', 'Quality Inspection', '/images/home/hero-bg.jpg', 'Close-up examination of high-strength deformed rebar rib angles, guaranteeing superior adhesion with structural concrete.', 4, TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO yard_bays (id, bay_code, name, section, primary_diameters, max_capacity_mt, display_order, is_active, notes)
VALUES
  ('bay-a1', 'Bay A-1', 'Primary Column & Footing Stacking', 'Section A (Heavy Rebars)', '12,16', 60.00, 1, TRUE, 'Gantry 1 Heavy Overhead Crane Access'),
  ('bay-a2', 'Bay A-2', 'High-Rise Beam & Transfer Girder Stacking', 'Section A (Heavy Rebars)', '16,20', 50.00, 2, TRUE, 'Direct Trailer Loading Bay'),
  ('bay-b1', 'Bay B-1', 'Residential Slab & Staircase Stacking', 'Section B (Medium Rebars)', '10', 40.00, 3, TRUE, 'High Turnover Residential Fast Track'),
  ('bay-b2', 'Bay B-2', 'Raft Foundation & Pier Stacking', 'Section B (Medium Rebars)', '20', 40.00, 4, TRUE, 'Heavy Infrastructure Ground Berth'),
  ('bay-c1', 'Bay C-1', 'Lateral Ties & Beam Stirrup Bundles', 'Section C (Stirrup & Coils)', '8', 30.00, 5, TRUE, 'Adjacent to Cut & Bend Workshop'),
  ('bay-c2', 'Bay C-2', 'Specialized 20mm & Secondary Coils', 'Section C (Stirrup & Coils)', '8,20', 30.00, 6, TRUE, 'Dual Diameter Secondary Staging'),
  ('bay-d1', 'Bay D-1', 'Civil Infrastructure & Bridge Cores', 'Section D (Infrastructure)', '25', 35.00, 7, TRUE, 'Certified Infrastructure Lot Berth'),
  ('bay-e1', 'Bay E-1', 'Secondary & Commercial Fe 550D Rebars', 'Section E (Commercial Lots)', '10,12,16', 45.00, 8, TRUE, 'Secondary Commercial Inward Depot')
ON CONFLICT (id) DO NOTHING;

INSERT INTO yard_settings (key, value, label, category)
VALUES
  ('yard_name', 'Thirupathi Steels', 'Yard Facility Name', 'general'),
  ('yard_location', 'T.S. No: 153/3-A, Chennai Bye Pass Road, Seelanaickenpatti, Salem – 636 201, Tamil Nadu', 'Physical Address & Route', 'general'),
  ('phone_primary', '+91 90034 61089', 'Primary Dispatch Desk Phone', 'contact'),
  ('phone_secondary', '+91 95973 90271', 'Weighbridge & Sales Inquiries', 'contact'),
  ('whatsapp_number', '919003461089', 'WhatsApp Instant Quote Desk', 'contact'),
  ('gstin', '33AAHFT1872C1ZF', 'Authoritative GSTIN Registration', 'compliance'),
  ('operating_hours', 'Monday – Saturday: 8:30 AM – 7:30 PM (Sunday: On-Call)', 'Standard Yard Operating Hours', 'operational'),
  ('low_stock_threshold_kg', '1500', 'Low Stock Alert Threshold (kg)', 'operational'),
  ('unit_of_storage', 'Kilograms (kg)', 'Primary Authoritative Storage Unit', 'operational'),
  ('weighbridge_gate', 'Gate 1 (Electronic Computerized Weighbridge)', 'Primary Weighbridge Name', 'weighbridge'),
  ('weighbridge_status', 'Calibrated & Operational', 'Weighbridge Operational Status', 'weighbridge'),
  ('dispatch_notes', 'Direct arterial highway access along Chennai Bye Pass for trailer flatbeds with instant computerized tare/gross printouts.', 'Dispatch & Freight Instructions', 'operational')
ON CONFLICT (key) DO NOTHING;

-- ============================================================================
-- Atomic Transactional RPC Functions for Supabase PostgREST
-- ============================================================================

CREATE OR REPLACE FUNCTION calc_stock_status(p_quantity_kg NUMERIC)
RETURNS VARCHAR(20)
LANGUAGE plpgsql
STABLE
SET search_path = public
AS $$
DECLARE
  v_low_stock_kg NUMERIC;
BEGIN
  SELECT CASE WHEN value ~ '^\d+(\.\d+)?$' THEN NULLIF(value::NUMERIC, 0) END INTO v_low_stock_kg
  FROM yard_settings
  WHERE key = 'low_stock_threshold_kg';

  IF p_quantity_kg IS NULL OR p_quantity_kg <= 0 THEN
    RETURN 'out_of_stock';
  ELSIF p_quantity_kg <= COALESCE(v_low_stock_kg, 1500) THEN
    RETURN 'low_stock';
  ELSE
    RETURN 'in_stock';
  END IF;
END;
$$;

-- Lots carry their status, so a new limit is applied to the stock already in the yard, in the same transaction.
CREATE OR REPLACE FUNCTION apply_low_stock_threshold()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  UPDATE stock_lots
  SET stock_status = calc_stock_status(quantity_kg)
  WHERE stock_status <> calc_stock_status(quantity_kg);
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_low_stock_threshold ON yard_settings;
CREATE TRIGGER trg_low_stock_threshold
AFTER INSERT OR UPDATE OF value ON yard_settings
FOR EACH ROW WHEN (NEW.key = 'low_stock_threshold_kg')
EXECUTE FUNCTION apply_low_stock_threshold();

CREATE OR REPLACE FUNCTION rpc_create_stock_lot_with_movement(
  p_lot_id TEXT,
  p_lot_number VARCHAR,
  p_brand_input TEXT,
  p_diameter_mm INTEGER,
  p_grade VARCHAR,
  p_quantity_kg NUMERIC,
  p_location VARCHAR,
  p_bay_number VARCHAR,
  p_mfg_batch_no VARCHAR,
  p_reason TEXT,
  p_reference_no VARCHAR,
  p_idempotency_key VARCHAR,
  p_actor_name VARCHAR,
  p_actor_id TEXT,
  p_movement_id TEXT
)
RETURNS stock_lots
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_existing_lot_id TEXT;
  v_brand_id VARCHAR(50);
  v_diameter_id VARCHAR(20);
  v_status VARCHAR(20);
  v_now TIMESTAMPTZ := NOW();
  v_lot stock_lots;
BEGIN
  IF p_idempotency_key IS NOT NULL AND p_idempotency_key <> '' THEN
    SELECT lot_id INTO v_existing_lot_id
    FROM stock_movements
    WHERE idempotency_key = p_idempotency_key
    LIMIT 1;

    IF v_existing_lot_id IS NOT NULL THEN
      SELECT * INTO v_lot FROM stock_lots WHERE id = v_existing_lot_id;
      RETURN v_lot;
    END IF;
  END IF;

  SELECT id INTO v_brand_id
  FROM brands
  WHERE id = LOWER(p_brand_input) OR name ILIKE p_brand_input
  LIMIT 1;

  IF v_brand_id IS NULL THEN
    RAISE EXCEPTION 'Approved brand ''%'' not found.', p_brand_input;
  END IF;

  SELECT id INTO v_diameter_id
  FROM diameters
  WHERE diameter_mm = p_diameter_mm
  LIMIT 1;

  IF v_diameter_id IS NULL THEN
    RAISE EXCEPTION 'Supported diameter ''% mm'' not found.', p_diameter_mm;
  END IF;

  IF p_quantity_kg < 0 THEN
    RAISE EXCEPTION 'Quantity cannot be negative.';
  END IF;

  v_status := calc_stock_status(p_quantity_kg);

  INSERT INTO stock_lots (
    id, lot_number, brand_id, diameter_id, grade, quantity_kg,
    location, bay_number, mfg_batch_no, stock_status, is_active, created_at, updated_at
  ) VALUES (
    p_lot_id, p_lot_number, v_brand_id, v_diameter_id, COALESCE(p_grade, 'Fe 550D'), p_quantity_kg,
    COALESCE(p_location, 'Salem Main Yard'), p_bay_number, p_mfg_batch_no, v_status, TRUE, v_now, v_now
  )
  RETURNING * INTO v_lot;

  INSERT INTO stock_movements (
    id, lot_id, movement_type, quantity_delta_kg, previous_quantity_kg,
    new_quantity_kg, reason, reference_no, idempotency_key, performed_by, performed_by_id, created_at
  ) VALUES (
    p_movement_id, p_lot_id, 'initial_entry', p_quantity_kg, 0,
    p_quantity_kg, p_reason, p_reference_no, NULLIF(p_idempotency_key, ''), p_actor_name, p_actor_id, v_now
  );

  RETURN v_lot;
END;
$$;

CREATE OR REPLACE FUNCTION rpc_adjust_stock_lot_with_lock(
  p_lot_id TEXT,
  p_adjustment_type VARCHAR,
  p_quantity_kg NUMERIC,
  p_reason TEXT,
  p_movement_type VARCHAR,
  p_reference_no VARCHAR,
  p_idempotency_key VARCHAR,
  p_actor_name VARCHAR,
  p_actor_id TEXT,
  p_movement_id TEXT
)
RETURNS stock_lots
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_existing_lot_id TEXT;
  v_lot stock_lots;
  v_prev_qty NUMERIC;
  v_new_qty NUMERIC;
  v_delta NUMERIC;
  v_new_status VARCHAR(20);
  v_now TIMESTAMPTZ := NOW();
BEGIN
  IF p_idempotency_key IS NOT NULL AND p_idempotency_key <> '' THEN
    SELECT lot_id INTO v_existing_lot_id
    FROM stock_movements
    WHERE idempotency_key = p_idempotency_key
    LIMIT 1;

    IF v_existing_lot_id IS NOT NULL THEN
      SELECT * INTO v_lot FROM stock_lots WHERE id = v_existing_lot_id;
      RETURN v_lot;
    END IF;
  END IF;

  SELECT * INTO v_lot
  FROM stock_lots
  WHERE id = p_lot_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Stock lot with ID ''%'' does not exist.', p_lot_id;
  END IF;

  v_prev_qty := v_lot.quantity_kg;

  IF p_adjustment_type = 'set' THEN
    v_new_qty := p_quantity_kg;
    v_delta := v_new_qty - v_prev_qty;
  ELSIF p_adjustment_type = 'add' THEN
    v_delta := p_quantity_kg;
    v_new_qty := v_prev_qty + v_delta;
  ELSIF p_adjustment_type = 'subtract' THEN
    v_delta := -p_quantity_kg;
    v_new_qty := v_prev_qty - p_quantity_kg;
  ELSE
    RAISE EXCEPTION 'Invalid adjustment type.';
  END IF;

  IF v_new_qty < 0 THEN
    RAISE EXCEPTION 'Overselling / negative stock rejected: Current stock is % kg; deduction of % kg would result in % kg.',
      v_prev_qty, ABS(v_delta), v_new_qty;
  END IF;

  v_new_status := calc_stock_status(v_new_qty);

  UPDATE stock_lots
  SET quantity_kg = v_new_qty,
      stock_status = v_new_status,
      updated_at = v_now
  WHERE id = p_lot_id
  RETURNING * INTO v_lot;

  INSERT INTO stock_movements (
    id, lot_id, movement_type, quantity_delta_kg, previous_quantity_kg,
    new_quantity_kg, reason, reference_no, idempotency_key, performed_by, performed_by_id, created_at
  ) VALUES (
    p_movement_id, p_lot_id, COALESCE(p_movement_type, 'yard_adjustment'), v_delta, v_prev_qty,
    v_new_qty, p_reason, p_reference_no, NULLIF(p_idempotency_key, ''), p_actor_name, p_actor_id, v_now
  );

  RETURN v_lot;
END;
$$;

CREATE OR REPLACE FUNCTION rpc_create_inward_bill_with_stock_movement(
  p_bill_id TEXT,
  p_bill_number VARCHAR,
  p_bill_date DATE,
  p_supplier VARCHAR,
  p_vehicle_no VARCHAR,
  p_brand_input TEXT,
  p_diameter_mm INTEGER,
  p_grade VARCHAR,
  p_quantity_kg NUMERIC,
  p_rate_per_kg NUMERIC,
  p_subtotal_amount NUMERIC,
  p_tax_rate_percent NUMERIC,
  p_tax_amount NUMERIC,
  p_total_amount NUMERIC,
  p_payment_status VARCHAR,
  p_location VARCHAR,
  p_bay_number VARCHAR,
  p_notes TEXT,
  p_idempotency_key VARCHAR,
  p_actor_name VARCHAR,
  p_actor_id TEXT,
  p_lot_id TEXT,
  p_lot_number VARCHAR,
  p_movement_id TEXT,
  p_initial_documents JSONB DEFAULT '[]'::JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_brand_id VARCHAR(50);
  v_brand_name VARCHAR(100);
  v_diameter_id VARCHAR(20);
  v_diameter_mm INTEGER;
  v_stock_status VARCHAR(20);
  v_now TIMESTAMPTZ := NOW();
  v_doc JSONB;
  v_doc_id TEXT;
  v_docs JSONB := '[]'::JSONB;
BEGIN
  IF EXISTS (SELECT 1 FROM bills WHERE bill_number = p_bill_number) THEN
    RAISE EXCEPTION 'Bill/Invoice number ''%'' already exists.', p_bill_number;
  END IF;

  IF p_idempotency_key IS NOT NULL AND p_idempotency_key <> '' THEN
    IF EXISTS (SELECT 1 FROM stock_movements WHERE idempotency_key = p_idempotency_key) THEN
      RAISE EXCEPTION 'Duplicate submission with idempotency key ''%'' rejected.', p_idempotency_key;
    END IF;
  END IF;

  SELECT id, name INTO v_brand_id, v_brand_name
  FROM brands
  WHERE id = LOWER(p_brand_input) OR name ILIKE p_brand_input
  LIMIT 1;

  IF v_brand_id IS NULL THEN
    RAISE EXCEPTION 'Approved brand ''%'' not found.', p_brand_input;
  END IF;

  SELECT id, diameter_mm INTO v_diameter_id, v_diameter_mm
  FROM diameters
  WHERE diameter_mm = p_diameter_mm
  LIMIT 1;

  IF v_diameter_id IS NULL THEN
    RAISE EXCEPTION 'Supported diameter ''% mm'' not found.', p_diameter_mm;
  END IF;

  v_stock_status := calc_stock_status(p_quantity_kg);

  INSERT INTO stock_lots (
    id, lot_number, brand_id, diameter_id, grade, quantity_kg,
    location, bay_number, stock_status, is_active, created_at, updated_at
  ) VALUES (
    p_lot_id, p_lot_number, v_brand_id, v_diameter_id, COALESCE(p_grade, 'Fe 550D'), p_quantity_kg,
    COALESCE(p_location, 'Salem Main Yard'), p_bay_number, v_stock_status, TRUE, v_now, v_now
  );

  INSERT INTO stock_movements (
    id, lot_id, movement_type, quantity_delta_kg, previous_quantity_kg,
    new_quantity_kg, reason, reference_no, idempotency_key, performed_by, performed_by_id, created_at
  ) VALUES (
    p_movement_id, p_lot_id, 'inward_receipt', p_quantity_kg, 0,
    p_quantity_kg, 'Inward consignment receipt per Bill #' || p_bill_number, p_bill_number,
    NULLIF(p_idempotency_key, ''), p_actor_name, p_actor_id, v_now
  );

  INSERT INTO bills (
    id, bill_number, bill_date, supplier, vehicle_no, quantity_kg,
    rate_per_kg, subtotal_amount, tax_rate_percent, tax_amount, total_amount,
    payment_status, stock_lot_id, stock_movement_id, notes, is_archived,
    created_by_id, created_by_name, created_at, updated_at
  ) VALUES (
    p_bill_id, p_bill_number, p_bill_date, p_supplier, p_vehicle_no, p_quantity_kg,
    p_rate_per_kg, p_subtotal_amount, p_tax_rate_percent, p_tax_amount, p_total_amount,
    COALESCE(p_payment_status, 'paid'), p_lot_id, p_movement_id, p_notes, FALSE,
    p_actor_id, p_actor_name, v_now, v_now
  );

  IF p_initial_documents IS NOT NULL AND jsonb_array_length(p_initial_documents) > 0 THEN
    FOR v_doc IN SELECT * FROM jsonb_array_elements(p_initial_documents)
    LOOP
      v_doc_id := COALESCE(v_doc->>'id', 'doc_' || gen_random_uuid()::TEXT);
      INSERT INTO bill_documents (
        id, bill_id, document_type, original_filename, storage_filename,
        storage_path, mime_type, file_size_bytes, file_hash_sha256,
        uploaded_by_id, uploaded_by_name, is_active, created_at, updated_at
      ) VALUES (
        v_doc_id, p_bill_id, v_doc->>'documentType', v_doc->>'originalFilename', v_doc->>'storageFilename',
        v_doc->>'storagePath', v_doc->>'mimeType', (v_doc->>'fileSizeBytes')::BIGINT, v_doc->>'fileHashSha256',
        p_actor_id, p_actor_name, TRUE, v_now, v_now
      );

      v_docs := v_docs || jsonb_build_object(
        'id', v_doc_id,
        'bill_id', p_bill_id,
        'document_type', v_doc->>'documentType',
        'original_filename', v_doc->>'originalFilename',
        'storage_filename', v_doc->>'storageFilename',
        'storage_path', v_doc->>'storagePath',
        'mime_type', v_doc->>'mimeType',
        'file_size_bytes', (v_doc->>'fileSizeBytes')::BIGINT,
        'file_hash_sha256', v_doc->>'fileHashSha256',
        'uploaded_by_id', p_actor_id,
        'uploaded_by_name', p_actor_name,
        'is_active', TRUE,
        'created_at', v_now,
        'updated_at', v_now
      );
    END LOOP;
  END IF;

  RETURN jsonb_build_object(
    'id', p_bill_id,
    'bill_number', p_bill_number,
    'bill_date', p_bill_date::TEXT,
    'supplier', p_supplier,
    'vehicle_no', p_vehicle_no,
    'quantity_kg', p_quantity_kg,
    'rate_per_kg', p_rate_per_kg,
    'subtotal_amount', p_subtotal_amount,
    'tax_rate_percent', p_tax_rate_percent,
    'tax_amount', p_tax_amount,
    'total_amount', p_total_amount,
    'payment_status', COALESCE(p_payment_status, 'paid'),
    'stock_lot_id', p_lot_id,
    'stock_movement_id', p_movement_id,
    'notes', p_notes,
    'is_archived', FALSE,
    'created_by_id', p_actor_id,
    'created_by_name', p_actor_name,
    'created_at', v_now,
    'updated_at', v_now,
    'brand_name', v_brand_name,
    'diameter_mm', v_diameter_mm,
    'grade', COALESCE(p_grade, 'Fe 550D'),
    'lot_number', p_lot_number,
    'documents', v_docs
  );
END;
$$;

-- Restrict transactional RPCs strictly to service_role
REVOKE ALL ON FUNCTION rpc_create_stock_lot_with_movement(TEXT, VARCHAR, TEXT, INTEGER, VARCHAR, NUMERIC, VARCHAR, VARCHAR, VARCHAR, TEXT, VARCHAR, VARCHAR, VARCHAR, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION rpc_create_stock_lot_with_movement(TEXT, VARCHAR, TEXT, INTEGER, VARCHAR, NUMERIC, VARCHAR, VARCHAR, VARCHAR, TEXT, VARCHAR, VARCHAR, VARCHAR, TEXT, TEXT) TO service_role;

REVOKE ALL ON FUNCTION rpc_adjust_stock_lot_with_lock(TEXT, VARCHAR, NUMERIC, TEXT, VARCHAR, VARCHAR, VARCHAR, VARCHAR, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION rpc_adjust_stock_lot_with_lock(TEXT, VARCHAR, NUMERIC, TEXT, VARCHAR, VARCHAR, VARCHAR, VARCHAR, TEXT, TEXT) TO service_role;

REVOKE ALL ON FUNCTION rpc_create_inward_bill_with_stock_movement(TEXT, VARCHAR, DATE, VARCHAR, VARCHAR, TEXT, INTEGER, VARCHAR, NUMERIC, NUMERIC, NUMERIC, NUMERIC, NUMERIC, NUMERIC, VARCHAR, VARCHAR, VARCHAR, TEXT, VARCHAR, VARCHAR, TEXT, TEXT, VARCHAR, TEXT, JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION rpc_create_inward_bill_with_stock_movement(TEXT, VARCHAR, DATE, VARCHAR, VARCHAR, TEXT, INTEGER, VARCHAR, NUMERIC, NUMERIC, NUMERIC, NUMERIC, NUMERIC, NUMERIC, VARCHAR, VARCHAR, VARCHAR, TEXT, VARCHAR, VARCHAR, TEXT, TEXT, VARCHAR, TEXT, JSONB) TO service_role;

-- ============================================================================
-- Row-Level Security Policies
-- ============================================================================

ALTER TABLE schema_migrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE diameters ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_lots ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE bills ENABLE ROW LEVEL SECURITY;
ALTER TABLE bill_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE gallery_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE yard_bays ENABLE ROW LEVEL SECURITY;
ALTER TABLE yard_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read brands" ON brands;
CREATE POLICY "Public read brands" ON brands FOR SELECT USING (is_active = TRUE);

DROP POLICY IF EXISTS "Public read diameters" ON diameters;
CREATE POLICY "Public read diameters" ON diameters FOR SELECT USING (is_active = TRUE);

DROP POLICY IF EXISTS "Public read active stock lots" ON stock_lots;
CREATE POLICY "Public read active stock lots" ON stock_lots FOR SELECT USING (is_active = TRUE);

DROP POLICY IF EXISTS "Public read gallery images" ON gallery_images;
CREATE POLICY "Public read gallery images" ON gallery_images FOR SELECT USING (is_active = TRUE);

DROP POLICY IF EXISTS "Public read yard bays" ON yard_bays;
CREATE POLICY "Public read yard bays" ON yard_bays FOR SELECT USING (is_active = TRUE);

DROP POLICY IF EXISTS "Public read yard settings" ON yard_settings;
CREATE POLICY "Public read yard settings" ON yard_settings FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Public read products" ON products;
CREATE POLICY "Public read products" ON products FOR SELECT USING (is_active = 1);

-- Explicit schema & table grants for PostgREST roles
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT SELECT ON brands, diameters, stock_lots, gallery_images, yard_bays, yard_settings, products TO anon, authenticated;
