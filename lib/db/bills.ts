import { getSupabaseAdmin, assertNoSupabaseError, fetchAll } from './index';
import { Bill, BillWithDetails, BillDocument, DocumentType } from '@/db/schema';
import crypto from 'crypto';

/**
 * Exact Financial Calculations (Rounds to nearest cent/paise)
 */
export function calculateFinancials(
  quantityKg: number,
  ratePerKg: number,
  taxRatePercent: number = 18.0
): {
  subtotalAmount: number;
  taxAmount: number;
  totalAmount: number;
} {
  const subtotal = Math.round(quantityKg * ratePerKg * 100) / 100;
  const tax = Math.round(subtotal * (taxRatePercent / 100.0) * 100) / 100;
  const total = Math.round((subtotal + tax) * 100) / 100;

  return {
    subtotalAmount: subtotal,
    taxAmount: tax,
    totalAmount: total,
  };
}

export interface InwardBillCreationInput {
  billNumber: string;
  billDate: string;
  supplier: string;
  vehicleNo?: string | null;
  brandId: string;
  diameterMm: number;
  grade?: string;
  quantityKg: number;
  ratePerKg: number;
  taxRatePercent?: number;
  paymentStatus?: 'unpaid' | 'partially_paid' | 'paid';
  location?: string;
  bayNumber?: string | null;
  notes?: string | null;
  idempotencyKey?: string | null;
  initialDocuments?: Array<{
    documentType: DocumentType;
    originalFilename: string;
    storageFilename: string;
    storagePath: string;
    mimeType: string;
    fileSizeBytes: number;
    fileHashSha256: string;
  }>;
}

function unwrapSingle<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null;
  return Array.isArray(val) ? val[0] ?? null : val;
}

/**
 * Transactionally creates an Inward Bill, associated Stock Lot, Stock Movement,
 * and optional initial Document records via atomic Supabase RPC.
 */
export async function createInwardBillWithStockMovement(
  input: InwardBillCreationInput,
  actor: { name: string; id?: string }
): Promise<BillWithDetails> {
  const supabase = getSupabaseAdmin();
  const taxRate = input.taxRatePercent !== undefined ? input.taxRatePercent : 18.0;
  const { subtotalAmount, taxAmount, totalAmount } = calculateFinancials(
    input.quantityKg,
    input.ratePerKg,
    taxRate
  );

  const lotId = `lot_${crypto.randomUUID()}`;
  const movementId = `mov_${crypto.randomUUID()}`;
  const billId = `bill_${crypto.randomUUID()}`;
  const timestampStr = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  const randomHex = crypto.randomBytes(2).toString('hex').toUpperCase();
  const lotNumber = `TS-${timestampStr}-${input.diameterMm}MM-${randomHex}`;

  const docsPayload = (input.initialDocuments || []).map((doc) => ({
    id: `doc_${crypto.randomUUID()}`,
    documentType: doc.documentType,
    originalFilename: doc.originalFilename,
    storageFilename: doc.storageFilename,
    storagePath: doc.storagePath,
    mimeType: doc.mimeType,
    fileSizeBytes: doc.fileSizeBytes,
    fileHashSha256: doc.fileHashSha256,
  }));

  const { data, error } = await supabase.rpc('rpc_create_inward_bill_with_stock_movement', {
    p_bill_id: billId,
    p_bill_number: input.billNumber,
    p_bill_date: input.billDate,
    p_supplier: input.supplier,
    p_vehicle_no: input.vehicleNo || null,
    p_brand_input: input.brandId,
    p_diameter_mm: input.diameterMm,
    p_grade: input.grade || 'Fe 550D',
    p_quantity_kg: input.quantityKg,
    p_rate_per_kg: input.ratePerKg,
    p_subtotal_amount: subtotalAmount,
    p_tax_rate_percent: taxRate,
    p_tax_amount: taxAmount,
    p_total_amount: totalAmount,
    p_payment_status: input.paymentStatus || 'paid',
    p_location: input.location || 'Salem Main Yard',
    p_bay_number: input.bayNumber || null,
    p_notes: input.notes || null,
    p_idempotency_key: input.idempotencyKey || null,
    p_actor_name: actor.name,
    p_actor_id: actor.id || null,
    p_lot_id: lotId,
    p_lot_number: lotNumber,
    p_movement_id: movementId,
    p_initial_documents: docsPayload,
  });

  assertNoSupabaseError(error, 'createInwardBillWithStockMovement');
  return data as BillWithDetails;
}

/**
 * Retrieve Bills for Admin Register with Search, Filters, and Metrics
 */
export async function getAdminBills(options?: {
  search?: string;
  supplier?: string;
  paymentStatus?: string;
  startDate?: string;
  endDate?: string;
  includeArchived?: boolean;
}): Promise<{
  bills: Array<
    Bill & {
      brand_name?: string;
      diameter_mm?: number;
      lot_number?: string;
      document_count: number;
    }
  >;
  metrics: {
    totalBillsCount: number;
    totalQuantityKg: number;
    totalAmountSpend: number;
    unpaidCount: number;
  };
}> {
  const supabase = getSupabaseAdmin();
  let req = supabase
    .from('bills')
    .select(
      `
      id, bill_number, bill_date, supplier, vehicle_no, stock_lot_id, stock_movement_id,
      quantity_kg, rate_per_kg, subtotal_amount, tax_rate_percent, tax_amount, total_amount,
      payment_status, notes, image_url, is_archived, created_by_id, created_by_name, created_at, updated_at,
      stock_lots(lot_number, brands(name), diameters(diameter_mm))
    `
    );

  if (!options?.includeArchived) {
    req = req.eq('is_archived', false);
  }
  if (options?.supplier) {
    req = req.ilike('supplier', `%${options.supplier}%`);
  }
  if (options?.paymentStatus && options.paymentStatus !== 'all') {
    req = req.eq('payment_status', options.paymentStatus);
  }
  if (options?.startDate) {
    req = req.gte('bill_date', options.startDate);
  }
  if (options?.endDate) {
    req = req.lte('bill_date', options.endDate);
  }

  const ordered = req.order('bill_date', { ascending: false }).order('created_at', { ascending: false }).order('id');
  const [rows, docRows] = await Promise.all([
    fetchAll((from, to) => ordered.range(from, to), 'getAdminBills'),
    fetchAll(
      (from, to) => supabase.from('bill_documents').select('bill_id').eq('is_active', true).order('id').range(from, to),
      'getAdminBills.documents'
    ),
  ]);

  const docCountMap = new Map<string, number>();
  for (const d of docRows) {
    docCountMap.set(d.bill_id, (docCountMap.get(d.bill_id) || 0) + 1);
  }

  let bills = rows.map((r: any) => {
    const lotObj = unwrapSingle<any>(r.stock_lots);
    const brandObj = unwrapSingle<any>(lotObj?.brands);
    const diaObj = unwrapSingle<any>(lotObj?.diameters);

    return {
      id: r.id,
      bill_number: r.bill_number,
      bill_date:
        typeof r.bill_date === 'string'
          ? r.bill_date.slice(0, 10)
          : new Date(r.bill_date).toISOString().slice(0, 10),
      supplier: r.supplier,
      vehicle_no: r.vehicle_no || null,
      quantity_kg: Number(r.quantity_kg),
      rate_per_kg: r.rate_per_kg ? Number(r.rate_per_kg) : null,
      subtotal_amount: r.subtotal_amount ? Number(r.subtotal_amount) : null,
      tax_rate_percent: r.tax_rate_percent ? Number(r.tax_rate_percent) : 18.0,
      tax_amount: r.tax_amount ? Number(r.tax_amount) : null,
      total_amount: r.total_amount ? Number(r.total_amount) : null,
      payment_status: r.payment_status,
      stock_lot_id: r.stock_lot_id || null,
      stock_movement_id: r.stock_movement_id || null,
      image_url: r.image_url || null,
      notes: r.notes || null,
      is_archived: Boolean(r.is_archived),
      created_by_id: r.created_by_id || null,
      created_by_name: r.created_by_name || 'Admin',
      created_at: r.created_at,
      updated_at: r.updated_at,
      brand_name: brandObj?.name || undefined,
      diameter_mm: diaObj?.diameter_mm ? Number(diaObj.diameter_mm) : undefined,
      lot_number: lotObj?.lot_number || undefined,
      document_count: docCountMap.get(r.id) || 0,
    };
  });

  if (options?.search) {
    const term = options.search.toLowerCase();
    bills = bills.filter(
      (b) =>
        b.bill_number.toLowerCase().includes(term) ||
        b.supplier.toLowerCase().includes(term) ||
        (b.vehicle_no || '').toLowerCase().includes(term) ||
        (b.lot_number || '').toLowerCase().includes(term)
    );
  }

  const totalBills = bills.length;
  const totalKg = bills.reduce((acc, b) => acc + (b.quantity_kg || 0), 0);
  const totalSpend = bills.reduce((acc, b) => acc + (b.total_amount || 0), 0);
  const unpaid = bills.filter((b) => b.payment_status === 'unpaid').length;

  return {
    bills,
    metrics: {
      totalBillsCount: totalBills,
      totalQuantityKg: totalKg,
      totalAmountSpend: totalSpend,
      unpaidCount: unpaid,
    },
  };
}

/**
 * Retrieve Single Bill by ID with Linked Lot Details and Documents
 */
export async function getAdminBillById(billId: string): Promise<BillWithDetails | null> {
  const supabase = getSupabaseAdmin();
  const { data: r, error } = await supabase
    .from('bills')
    .select(
      `
      *,
      stock_lots(lot_number, grade, brands(name), diameters(diameter_mm))
    `
    )
    .eq('id', billId)
    .maybeSingle();

  assertNoSupabaseError(error, 'getAdminBillById');
  if (!r) return null;

  const lotObj = unwrapSingle<any>((r as any).stock_lots);
  const brandObj = unwrapSingle<any>(lotObj?.brands);
  const diaObj = unwrapSingle<any>(lotObj?.diameters);

  const { data: docs, error: docsErr } = await supabase
    .from('bill_documents')
    .select('*')
    .eq('bill_id', billId)
    .eq('is_active', true)
    .order('created_at', { ascending: false });

  assertNoSupabaseError(docsErr, 'getAdminBillById.documents');

  return {
    id: r.id,
    bill_number: r.bill_number,
    bill_date:
      typeof r.bill_date === 'string'
        ? r.bill_date.slice(0, 10)
        : new Date(r.bill_date).toISOString().slice(0, 10),
    supplier: r.supplier,
    vehicle_no: r.vehicle_no || null,
    quantity_kg: Number(r.quantity_kg),
    rate_per_kg: r.rate_per_kg ? Number(r.rate_per_kg) : null,
    subtotal_amount: r.subtotal_amount ? Number(r.subtotal_amount) : null,
    tax_rate_percent: r.tax_rate_percent ? Number(r.tax_rate_percent) : 18.0,
    tax_amount: r.tax_amount ? Number(r.tax_amount) : null,
    total_amount: r.total_amount ? Number(r.total_amount) : null,
    payment_status: r.payment_status,
    stock_lot_id: r.stock_lot_id || null,
    stock_movement_id: r.stock_movement_id || null,
    image_url: r.image_url || null,
    notes: r.notes || null,
    is_archived: Boolean(r.is_archived),
    created_by_id: r.created_by_id || null,
    created_by_name: r.created_by_name || 'Admin',
    created_at: r.created_at,
    updated_at: r.updated_at,
    brand_name: brandObj?.name || undefined,
    diameter_mm: diaObj?.diameter_mm ? Number(diaObj.diameter_mm) : undefined,
    grade: lotObj?.grade || undefined,
    lot_number: lotObj?.lot_number || undefined,
    documents: (docs || []) as BillDocument[],
  };
}

/**
 * Permitted Metadata Updates for Existing Bill (Preserves Financial/Stock Integrity)
 */
export async function updateBillMetadata(
  billId: string,
  updates: {
    vehicleNo?: string | null;
    paymentStatus?: 'unpaid' | 'partially_paid' | 'paid';
    notes?: string | null;
    isArchived?: boolean;
  },
  _actor: { name: string; id?: string }
): Promise<Bill | null> {
  const supabase = getSupabaseAdmin();
  const { data: existing, error: fetchErr } = await supabase
    .from('bills')
    .select('*')
    .eq('id', billId)
    .maybeSingle();

  assertNoSupabaseError(fetchErr, 'updateBillMetadata.fetch');
  if (!existing) return null;

  const patch: Record<string, any> = { updated_at: new Date().toISOString() };
  if (updates.vehicleNo !== undefined) patch.vehicle_no = updates.vehicleNo;
  if (updates.paymentStatus !== undefined) patch.payment_status = updates.paymentStatus;
  if (updates.notes !== undefined) patch.notes = updates.notes;
  if (updates.isArchived !== undefined) patch.is_archived = updates.isArchived;

  const { data: updated, error: updErr } = await supabase
    .from('bills')
    .update(patch)
    .eq('id', billId)
    .select('*')
    .maybeSingle();

  assertNoSupabaseError(updErr, 'updateBillMetadata.update');
  return (updated as Bill) || null;
}

/**
 * Attach a new document to an existing bill
 */
export async function attachDocumentToBill(
  billId: string,
  doc: {
    documentType: DocumentType;
    originalFilename: string;
    storageFilename: string;
    storagePath: string;
    mimeType: string;
    fileSizeBytes: number;
    fileHashSha256: string;
  },
  actor: { name: string; id?: string }
): Promise<BillDocument> {
  const supabase = getSupabaseAdmin();
  const docId = `doc_${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  const { data, error } = await supabase
    .from('bill_documents')
    .insert({
      id: docId,
      bill_id: billId,
      document_type: doc.documentType,
      original_filename: doc.originalFilename,
      storage_filename: doc.storageFilename,
      storage_path: doc.storagePath,
      mime_type: doc.mimeType,
      file_size_bytes: doc.fileSizeBytes,
      file_hash_sha256: doc.fileHashSha256,
      uploaded_by_id: actor.id || null,
      uploaded_by_name: actor.name,
      is_active: true,
      created_at: now,
      updated_at: now,
    })
    .select('*')
    .single();

  assertNoSupabaseError(error, 'attachDocumentToBill');
  return data as BillDocument;
}

/**
 * Remove / Soft-Delete a document from a bill (returns document record for disk cleanup)
 */
export async function deleteDocumentFromBill(
  billId: string,
  documentId: string
): Promise<BillDocument | null> {
  const supabase = getSupabaseAdmin();
  const { data: existing, error: fetchErr } = await supabase
    .from('bill_documents')
    .select('*')
    .eq('id', documentId)
    .eq('bill_id', billId)
    .maybeSingle();

  assertNoSupabaseError(fetchErr, 'deleteDocumentFromBill.fetch');
  if (!existing) return null;

  const { error: updErr } = await supabase
    .from('bill_documents')
    .update({ is_active: false, updated_at: new Date().toISOString() })
    .eq('id', documentId);

  assertNoSupabaseError(updErr, 'deleteDocumentFromBill.update');
  return existing as BillDocument;
}

/**
 * Backward compatibility helpers for legacy /api/bills
 */
export async function getAllBills(limit = 50): Promise<Bill[]> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('bills')
    .select('*')
    .eq('is_archived', false)
    .order('bill_date', { ascending: false })
    .limit(limit);

  assertNoSupabaseError(error, 'getAllBills');
  return (data || []) as Bill[];
}

export async function createBill(input: {
  bill_number: string;
  bill_date: string;
  supplier: string;
  image_url?: string;
  notes?: string | null;
  total_amount?: number | null;
}): Promise<Bill> {
  const supabase = getSupabaseAdmin();
  const id = `bill_${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  const { data, error } = await supabase
    .from('bills')
    .insert({
      id,
      bill_number: input.bill_number,
      bill_date: input.bill_date,
      supplier: input.supplier,
      image_url: input.image_url || null,
      notes: input.notes || null,
      total_amount: input.total_amount || null,
      quantity_kg: 0,
      payment_status: 'paid',
      is_archived: false,
      created_at: now,
      updated_at: now,
    })
    .select('*')
    .single();

  assertNoSupabaseError(error, 'createBill');
  return data as Bill;
}
