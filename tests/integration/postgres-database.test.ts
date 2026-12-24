import fs from 'fs';
import path from 'path';
import { isSupabaseConfigured, getSupabaseAdmin } from '@/lib/db';
import {
  calculateStockStatus,
  createStockLotWithMovement,
  adjustStockLotWithLock,
  getStockLotById,
} from '@/lib/db/stock';

async function runSupabaseStockIntegrationTests() {
  console.log('====================================================');
  console.log('🟢 SUPABASE STOCK INTEGRATION & CONCURRENCY SUITE');
  console.log('====================================================\n');

  let passed = 0;
  let total = 0;

  function assert(name: string, condition: boolean, detail?: string) {
    total++;
    if (condition) {
      passed++;
      console.log(`  ✅ [PASS] ${name}`);
    } else {
      console.error(`  ❌ [FAIL] ${name} ${detail ? `(${detail})` : ''}`);
    }
  }

  // 1. Validate Supabase Schema & Atomic RPC Definitions
  console.log('--- 1. SUPABASE SCHEMA & RPC DEFINITIONS ---');
  const schemaPath = path.resolve(process.cwd(), 'supabase/schema.sql');
  assert('supabase/schema.sql exists', fs.existsSync(schemaPath));
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');

  for (const table of ['brands', 'diameters', 'stock_lots', 'stock_movements', 'admin_users', 'yard_bays', 'yard_settings']) {
    assert(`Schema defines table ${table}`, schemaSql.includes(`CREATE TABLE IF NOT EXISTS ${table}`));
  }
  assert('Schema defines rpc_create_stock_lot_with_movement', schemaSql.includes('CREATE OR REPLACE FUNCTION rpc_create_stock_lot_with_movement'));
  assert('Schema defines rpc_adjust_stock_lot_with_lock with FOR UPDATE', schemaSql.includes('rpc_adjust_stock_lot_with_lock') && schemaSql.includes('FOR UPDATE'));
  assert('Schema restricts RPC execution to service_role', schemaSql.includes('TO service_role') && schemaSql.includes('FROM PUBLIC, anon, authenticated'));

  // 2. Stock Status Threshold Logic
  console.log('\n--- 2. STOCK STATUS THRESHOLD LOGIC ---');
  assert('0 kg -> out_of_stock', calculateStockStatus(0) === 'out_of_stock');
  assert('1000 kg -> low_stock', calculateStockStatus(1000) === 'low_stock');
  assert('1500 kg -> low_stock', calculateStockStatus(1500) === 'low_stock');
  assert('1500.001 kg -> in_stock', calculateStockStatus(1500.001) === 'in_stock');

  // 3. Live Supabase Round-Trip (when credentials are configured)
  if (!isSupabaseConfigured()) {
    console.log('\n⚠️  NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not configured; skipping live Supabase RPC checks.');
  } else {
    console.log('\n--- 3. LIVE SUPABASE ATOMIC RPC TESTS ---');
    const idempCreate = `test_create_${Date.now()}`;
    const createdLot = await createStockLotWithMovement(
      {
        brandId: 'tata-tiscon',
        diameterMm: 12,
        grade: 'Fe 550D',
        quantityKg: 30000,
        location: 'Salem Main Yard',
        bayNumber: 'Bay A-1',
        reason: 'Supabase integration test inward',
        idempotencyKey: idempCreate,
      },
      { name: 'Integration Test' }
    );
    assert('Created stock lot via rpc_create_stock_lot_with_movement', Boolean(createdLot?.id));
    assert('Initial status is in_stock (30,000 kg)', createdLot.stock_status === 'in_stock');

    const adjusted = await adjustStockLotWithLock(
      createdLot.id,
      {
        adjustmentType: 'subtract',
        quantityKg: 29000,
        movementType: 'dispatch_sale',
        reason: 'Supabase integration dispatch test',
      },
      { name: 'Integration Test' }
    );
    assert('Deducted 29,000 kg -> 1,000 kg (low_stock)', Number(adjusted.quantity_kg) === 1000 && adjusted.stock_status === 'low_stock');

    let oversellBlocked = false;
    try {
      await adjustStockLotWithLock(
        createdLot.id,
        {
          adjustmentType: 'subtract',
          quantityKg: 2000,
          movementType: 'dispatch_sale',
          reason: 'Oversell guard test',
        },
        { name: 'Integration Test' }
      );
    } catch {
      oversellBlocked = true;
    }
    assert('Overselling attempt blocked by Supabase RPC', oversellBlocked);

    const verified = await getStockLotById(createdLot.id);
    assert('Lot balance intact after rejected oversell', Number(verified?.quantity_kg) === 1000);

    // Cleanup test lot + movements
    const supabase = getSupabaseAdmin();
    await supabase.from('stock_movements').delete().eq('lot_id', createdLot.id);
    await supabase.from('stock_lots').delete().eq('id', createdLot.id);
  }

  console.log('\n====================================================');
  console.log(`📊 SUPABASE STOCK INTEGRATION: ${passed} / ${total} PASSED`);
  console.log('====================================================\n');

  if (passed !== total) process.exit(1);
}

runSupabaseStockIntegrationTests().catch((err) => {
  console.error('Integration test failed:', err);
  process.exit(1);
});
