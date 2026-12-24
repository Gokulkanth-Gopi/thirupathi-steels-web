import fs from 'fs';
import path from 'path';
import { isSupabaseConfigured, getSupabaseAdmin } from '@/lib/db';
import {
  calculateFinancials,
  createInwardBillWithStockMovement,
  getAdminBillById,
  attachDocumentToBill,
  deleteDocumentFromBill,
} from '@/lib/db/bills';

async function runBillsDatabaseIntegrationTests() {
  console.log('====================================================');
  console.log('🟢 SUPABASE INTEGRATION: BILLS & DOCUMENT SYSTEM');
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

  // 1. Schema Verification
  console.log('--- 1. SUPABASE BILLS SCHEMA & RPC CHECK ---');
  const schemaPath = path.resolve(process.cwd(), 'supabase/schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  assert('Schema defines bills table', schemaSql.includes('CREATE TABLE IF NOT EXISTS bills'));
  assert('Schema defines bill_documents table', schemaSql.includes('CREATE TABLE IF NOT EXISTS bill_documents'));
  assert('Schema defines rpc_create_inward_bill_with_stock_movement', schemaSql.includes('CREATE OR REPLACE FUNCTION rpc_create_inward_bill_with_stock_movement'));

  // 2. Exact Financial Arithmetic Test
  console.log('\n--- 2. EXACT FINANCIAL ARITHMETIC ---');
  const fin = calculateFinancials(15450, 54.25, 18.0);
  assert('Subtotal is exact to 2 decimal places', fin.subtotalAmount === 838162.5);
  assert('Tax amount (18%) is exact to 2 decimal places', fin.taxAmount === 150869.25);
  assert('Total amount is exact sum of subtotal + tax', fin.totalAmount === 989031.75);

  // 3. Live Supabase Round-Trip (when credentials are configured)
  if (!isSupabaseConfigured()) {
    console.log('\n⚠️  NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not configured; skipping live Supabase bills RPC checks.');
  } else {
    console.log('\n--- 3. LIVE SUPABASE BILL + STOCK + DOCUMENT RPC ---');
    const billNumber = `INV-SB-TEST-${Date.now()}`;
    const created = await createInwardBillWithStockMovement(
      {
        billNumber,
        billDate: '2026-10-23',
        supplier: 'Tata Steel Ltd - Authorized Depo',
        vehicleNo: 'TN-30-AA-1234',
        brandId: 'tata-tiscon',
        diameterMm: 12,
        quantityKg: 25000,
        ratePerKg: 55.5,
        taxRatePercent: 18.0,
      },
      { name: 'Integration Test' }
    );
    assert('Created inward bill + lot + movement atomically', Boolean(created?.id && created.stock_lot_id));

    let dupBlocked = false;
    try {
      await createInwardBillWithStockMovement(
        {
          billNumber,
          billDate: '2026-10-23',
          supplier: 'Duplicate Supplier',
          brandId: 'tata-tiscon',
          diameterMm: 12,
          quantityKg: 5000,
          ratePerKg: 50.0,
        },
        { name: 'Integration Test' }
      );
    } catch {
      dupBlocked = true;
    }
    assert('Duplicate bill number blocked by Supabase RPC', dupBlocked);

    const attached = await attachDocumentToBill(
      created.id,
      {
        documentType: 'supplier_invoice',
        originalFilename: 'TaxInvoice_Test.pdf',
        storageFilename: `doc_test_${Date.now()}.pdf`,
        storagePath: `/private/docs/doc_test_${Date.now()}.pdf`,
        mimeType: 'application/pdf',
        fileSizeBytes: 12345,
        fileHashSha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      },
      { name: 'Integration Test' }
    );
    assert('Document attached to bill', attached.bill_id === created.id);

    const fetched = await getAdminBillById(created.id);
    assert('Fetched bill includes attached document', (fetched?.documents?.length || 0) === 1);

    const softDeleted = await deleteDocumentFromBill(created.id, attached.id);
    assert('Document soft-deleted', softDeleted?.id === attached.id);

    // Cleanup test records
    const supabase = getSupabaseAdmin();
    await supabase.from('bill_documents').delete().eq('bill_id', created.id);
    await supabase.from('bills').delete().eq('id', created.id);
    if (created.stock_lot_id) {
      await supabase.from('stock_movements').delete().eq('lot_id', created.stock_lot_id);
      await supabase.from('stock_lots').delete().eq('id', created.stock_lot_id);
    }
  }

  console.log('\n====================================================');
  console.log(`📊 BILLS INTEGRATION SUMMARY: ${passed} / ${total} PASSED`);
  console.log('====================================================\n');

  if (passed !== total) process.exit(1);
}

runBillsDatabaseIntegrationTests().catch((err) => {
  console.error('Bills database test failed:', err);
  process.exit(1);
});
