import { getSupabaseAdmin, assertNoSupabaseError } from '../lib/db';

/**
 * Seed script for Thirupathi Steels Supabase database.
 * Strictly adheres to:
 * 1. Kilograms storage unit (NUMERIC(14, 3))
 * 2. 5 Approved Brands
 * 3. 6 Supported Diameters
 */
async function seed() {
  console.log('🌱 Seeding Thirupathi Steels Supabase database with normalized catalog...');

  const supabase = getSupabaseAdmin();
  const now = new Date().toISOString();

  const brands = [
    {
      id: 'tata-tiscon',
      name: 'TATA TISCON',
      category: 'Primary Steel',
      tagline: 'Super Ductile Fe 550D Rebars',
      logo: '/images/brands/tata-tiscon.webp',
      is_active: true,
      display_order: 1,
      updated_at: now,
    },
    {
      id: 'suryadev',
      name: 'SURYADEV',
      category: 'Secondary Steel',
      tagline: 'High Tensile Fe 550D Rebars',
      logo: '/images/brands/suryadev.png',
      is_active: true,
      display_order: 2,
      updated_at: now,
    },
    {
      id: 'agni',
      name: 'AGNI',
      category: 'Secondary Steel',
      tagline: 'Reliable South Indian Rebars',
      logo: '/images/brands/agni.svg',
      is_active: true,
      display_order: 3,
      updated_at: now,
    },
    {
      id: 'ssi',
      name: 'SSI TMT',
      category: 'Secondary Steel',
      tagline: 'Quality TMT Steel Solutions',
      logo: '/images/brands/ssi.png',
      is_active: true,
      display_order: 4,
      updated_at: now,
    },
    {
      id: 'chakraa',
      name: 'JPR',
      category: 'Secondary Steel',
      tagline: 'High Ductility Fe 550D Rebars',
      logo: '/images/brands/jpr.png',
      is_active: true,
      display_order: 5,
      updated_at: now,
    },
  ];

  const { error: brandsErr } = await supabase.from('brands').upsert(brands, { onConflict: 'id' });
  assertNoSupabaseError(brandsErr, 'seed.brands');

  const diameters = [
    {
      id: 'd-8mm',
      diameter_mm: 8,
      weight_kg_per_meter: 0.395,
      primary_use: 'Column lateral ties & beam shear stirrups',
      is_active: true,
      display_order: 1,
    },
    {
      id: 'd-10mm',
      diameter_mm: 10,
      weight_kg_per_meter: 0.617,
      primary_use: 'Two-way slabs, staircases & residential lintels',
      is_active: true,
      display_order: 2,
    },
    {
      id: 'd-12mm',
      diameter_mm: 12,
      weight_kg_per_meter: 0.888,
      primary_use: 'Primary column bars, foundation footings & beams',
      is_active: true,
      display_order: 3,
    },
    {
      id: 'd-16mm',
      diameter_mm: 16,
      weight_kg_per_meter: 1.58,
      primary_use: 'Multi-storey columns & transfer girders',
      is_active: true,
      display_order: 4,
    },
    {
      id: 'd-20mm',
      diameter_mm: 20,
      weight_kg_per_meter: 2.47,
      primary_use: 'Heavy columns, raft foundations & bridge piers',
      is_active: true,
      display_order: 5,
    },
    {
      id: 'd-25mm',
      diameter_mm: 25,
      weight_kg_per_meter: 3.85,
      primary_use: 'Heavy civil infrastructure & high-rise cores',
      is_active: true,
      display_order: 6,
    },
  ];

  const { error: diametersErr } = await supabase
    .from('diameters')
    .upsert(diameters, { onConflict: 'id' });
  assertNoSupabaseError(diametersErr, 'seed.diameters');

  const [bCount, dCount, lCount, aCount] = await Promise.all([
    supabase.from('brands').select('id', { count: 'exact', head: true }),
    supabase.from('diameters').select('id', { count: 'exact', head: true }),
    supabase.from('stock_lots').select('id', { count: 'exact', head: true }),
    supabase.from('admin_users').select('id', { count: 'exact', head: true }),
  ]);

  console.log('✅ Seed completed successfully (Master catalog initialized)!');
  console.log(`🏷️  Approved Brands: ${bCount.count ?? 0}`);
  console.log(`📏 Diameters: ${dCount.count ?? 0}`);
  console.log(`📦 Stock Lots: ${lCount.count ?? 0}`);
  console.log(`👤 Admin Users: ${aCount.count ?? 0}`);
}

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('❌ Seeding failed:', err);
    process.exit(1);
  });
