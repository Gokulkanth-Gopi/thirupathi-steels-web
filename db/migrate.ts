import { getSupabaseAdmin } from '../lib/db';

const REQUIRED_TABLES = [
  'brands',
  'diameters',
  'stock_lots',
  'stock_movements',
  'admin_users',
  'products',
  'bills',
  'bill_documents',
  'gallery_images',
  'yard_bays',
  'yard_settings',
];

async function verifySupabaseSchema() {
  console.log('🔄 Verifying Thirupathi Steels Supabase schema...');
  const supabase = getSupabaseAdmin();
  const missing: string[] = [];

  for (const table of REQUIRED_TABLES) {
    const { error } = await supabase.from(table).select('*', { count: 'exact', head: true });
    if (error) {
      missing.push(`${table} (${error.message})`);
    }
  }

  if (missing.length > 0) {
    console.error('\n❌ Missing or inaccessible Supabase tables:');
    for (const item of missing) {
      console.error(`  - ${item}`);
    }
    console.error(
      '\n👉 Run the contents of supabase/schema.sql inside your Supabase Dashboard -> SQL Editor, then re-run `npm run db:migrate`.'
    );
    process.exit(1);
  }

  console.log(`✅ All ${REQUIRED_TABLES.length} Supabase tables are present and reachable.`);
}

verifySupabaseSchema()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('❌ Schema verification failed:', err.message || err);
    process.exit(1);
  });
