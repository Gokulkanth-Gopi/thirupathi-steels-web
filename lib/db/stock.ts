import { getSupabaseAdmin, assertNoSupabaseError, fetchAll } from './index';
import {
  StockStatus,
  StockMovementType,
  StockLot,
  StockMovement,
  PublicStockLot,
  LiveStockWithDetails,
} from '@/db/schema';
import crypto from 'crypto';
import { getYardSettings } from './settings';

/**
 * Authoritative Stock Status Thresholds in Kilograms
 *   - out_of_stock: quantity <= 0 kg
 *   - low_stock:    0 < quantity <= low stock limit (Admin > Settings, 1,500 kg unless changed)
 *   - in_stock:     quantity > low stock limit
 */
export function calculateStockStatus(quantityKg: number, lowStockKg = 1500): StockStatus {
  if (typeof quantityKg !== 'number' || isNaN(quantityKg) || quantityKg <= 0) {
    return 'out_of_stock';
  }
  if (quantityKg <= lowStockKg) {
    return 'low_stock';
  }
  return 'in_stock';
}

function unwrapSingle<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null;
  return Array.isArray(val) ? val[0] ?? null : val;
}

/**
 * Public Customer-Facing Stock Listing
 * Excludes all confidential supplier, purchase price, and internal documents
 */
export async function getPublicStockLots(options?: {
  brand?: string;
  diameter?: number;
  status?: string;
  search?: string;
}): Promise<PublicStockLot[]> {
  const supabase = getSupabaseAdmin();
  let req = supabase
    .from('stock_lots')
    .select(
      `
      id,
      lot_number,
      brand_id,
      diameter_id,
      grade,
      quantity_kg,
      location,
      bay_number,
      stock_status,
      updated_at,
      brands!inner(name, category, display_order),
      diameters!inner(diameter_mm)
    `
    )
    .eq('is_active', true);

  if (options?.status && options.status !== 'all') {
    req = req.eq('stock_status', options.status);
  }

  if (options?.diameter) {
    req = req.eq('diameters.diameter_mm', options.diameter);
  }

  const ordered = req.order('quantity_kg', { ascending: false }).order('id');
  const data = await fetchAll((from, to) => ordered.range(from, to), 'getPublicStockLots');

  let mapped = data.map((r: any) => {
    const brandObj = unwrapSingle<any>(r.brands);
    const diaObj = unwrapSingle<any>(r.diameters);
    const qtyKg = Number(r.quantity_kg || 0);
    return {
      id: r.id,
      lot_number: r.lot_number,
      brand_id: r.brand_id,
      brand_name: brandObj?.name || '',
      brand_category: brandObj?.category || '',
      brand_display_order: Number(brandObj?.display_order || 0),
      diameter_id: r.diameter_id,
      diameter_mm: Number(diaObj?.diameter_mm || 0),
      grade: r.grade,
      quantity_kg: qtyKg,
      quantity_mt: Number((qtyKg / 1000.0).toFixed(3)),
      location: r.location,
      bay_number: r.bay_number || null,
      stock_status: r.stock_status as StockStatus,
      last_updated: r.updated_at,
    };
  });

  if (options?.brand && options.brand !== 'All') {
    const targetLower = options.brand.toLowerCase();
    mapped = mapped.filter(
      (r) => r.brand_id.toLowerCase() === targetLower || r.brand_name === options.brand
    );
  }

  if (options?.search) {
    const term = options.search.toLowerCase();
    mapped = mapped.filter(
      (r) =>
        r.brand_name.toLowerCase().includes(term) ||
        r.lot_number.toLowerCase().includes(term) ||
        r.grade.toLowerCase().includes(term) ||
        r.location.toLowerCase().includes(term)
    );
  }

  mapped.sort((a, b) => {
    if (b.quantity_kg !== a.quantity_kg) return b.quantity_kg - a.quantity_kg;
    if (a.brand_display_order !== b.brand_display_order) {
      return a.brand_display_order - b.brand_display_order;
    }
    return a.diameter_mm - b.diameter_mm;
  });

  return mapped.map(({ brand_display_order: _, ...rest }) => rest);
}

/**
 * Public Live Stock Summary Metrics
 */
export async function getPublicStockSummaryMetrics(): Promise<{
  totalQuantityKg: number;
  totalQuantityMt: number;
  totalLotsCount: number;
  inStockLotsCount: number;
  lowStockLotsCount: number;
  outOfStockLotsCount: number;
  lastUpdated: string;
}> {
  const supabase = getSupabaseAdmin();
  const data = await fetchAll(
    (from, to) =>
      supabase
        .from('stock_lots')
        .select('quantity_kg, stock_status, updated_at')
        .eq('is_active', true)
        .order('id')
        .range(from, to),
    'getPublicStockSummaryMetrics'
  );

  let totalKg = 0;
  let inStockCount = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;
  let latestUpdate = '';

  for (const r of data) {
    totalKg += Number(r.quantity_kg || 0);
    if (r.stock_status === 'in_stock') inStockCount++;
    else if (r.stock_status === 'low_stock') lowStockCount++;
    else if (r.stock_status === 'out_of_stock') outOfStockCount++;

    if (r.updated_at && (!latestUpdate || r.updated_at > latestUpdate)) {
      latestUpdate = r.updated_at;
    }
  }

  return {
    totalQuantityKg: totalKg,
    totalQuantityMt: Number((totalKg / 1000.0).toFixed(3)),
    totalLotsCount: data.length,
    inStockLotsCount: inStockCount,
    lowStockLotsCount: lowStockCount,
    outOfStockLotsCount: outOfStockCount,
    lastUpdated: latestUpdate || new Date().toISOString(),
  };
}

/**
 * Admin: Retrieve all lots including batch metadata
 */
export async function getAdminStockLots(): Promise<any[]> {
  const supabase = getSupabaseAdmin();
  const data = await fetchAll(
    (from, to) =>
      supabase
        .from('stock_lots')
        .select('*, brands(name), diameters(diameter_mm)')
        .order('updated_at', { ascending: false })
        .order('id')
        .range(from, to),
    'getAdminStockLots'
  );

  return data.map((r: any) => {
    const brandObj = unwrapSingle<any>(r.brands);
    const diaObj = unwrapSingle<any>(r.diameters);
    const { brands: _b, diameters: _d, ...rest } = r;
    return {
      ...rest,
      brand_name: brandObj?.name || '',
      diameter_mm: diaObj?.diameter_mm !== undefined ? Number(diaObj.diameter_mm) : 0,
      quantity_mt: Number((Number(r.quantity_kg || 0) / 1000.0).toFixed(3)),
    };
  });
}

/**
 * Admin: Retrieve single stock lot by ID with brand and diameter details
 */
export async function getStockLotById(lotId: string): Promise<any | null> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('stock_lots')
    .select('*, brands(name), diameters(diameter_mm)')
    .eq('id', lotId)
    .maybeSingle();

  assertNoSupabaseError(error, 'getStockLotById');
  if (!data) return null;

  const brandObj = unwrapSingle<any>((data as any).brands);
  const diaObj = unwrapSingle<any>((data as any).diameters);
  const { brands: _b, diameters: _d, ...rest } = data as any;

  return {
    ...rest,
    brand_name: brandObj?.name || '',
    diameter_mm: diaObj?.diameter_mm !== undefined ? Number(diaObj.diameter_mm) : 0,
    quantity_mt: Number((Number(rest.quantity_kg || 0) / 1000.0).toFixed(3)),
  };
}

/**
 * Admin: Create a new stock lot with initial movement audit via atomic Supabase RPC
 */
export async function createStockLotWithMovement(
  input: {
    brandId: string;
    diameterMm: number;
    grade?: string;
    quantityKg: number;
    location?: string;
    bayNumber?: string | null;
    mfgBatchNo?: string | null;
    reason: string;
    referenceNo?: string | null;
    idempotencyKey?: string | null;
  },
  actor: { name: string; id?: string }
): Promise<StockLot> {
  const supabase = getSupabaseAdmin();
  const lotId = `lot_${crypto.randomUUID()}`;
  const movementId = `mov_${crypto.randomUUID()}`;
  const timestampStr = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  const randomHex = crypto.randomBytes(2).toString('hex').toUpperCase();
  const lotNumber = `TS-${timestampStr}-${input.diameterMm}MM-${randomHex}`;

  const { data, error } = await supabase.rpc('rpc_create_stock_lot_with_movement', {
    p_lot_id: lotId,
    p_lot_number: lotNumber,
    p_brand_input: input.brandId,
    p_diameter_mm: input.diameterMm,
    p_grade: input.grade || 'Fe 550D',
    p_quantity_kg: input.quantityKg,
    p_location: input.location || 'Salem Main Yard',
    p_bay_number: input.bayNumber || null,
    p_mfg_batch_no: input.mfgBatchNo || null,
    p_reason: input.reason,
    p_reference_no: input.referenceNo || null,
    p_idempotency_key: input.idempotencyKey || null,
    p_actor_name: actor.name,
    p_actor_id: actor.id || null,
    p_movement_id: movementId,
  });

  assertNoSupabaseError(error, 'createStockLotWithMovement');
  return data as StockLot;
}

/**
 * Admin: Adjust stock quantity with PostgreSQL row-level locking via atomic Supabase RPC
 */
export async function adjustStockLotWithLock(
  lotId: string,
  input: {
    adjustmentType: 'set' | 'add' | 'subtract';
    quantityKg: number;
    reason: string;
    movementType?: StockMovementType;
    referenceNo?: string | null;
    idempotencyKey?: string | null;
  },
  actor: { name: string; id?: string }
): Promise<StockLot> {
  const supabase = getSupabaseAdmin();
  const movementId = `mov_${crypto.randomUUID()}`;

  const { data, error } = await supabase.rpc('rpc_adjust_stock_lot_with_lock', {
    p_lot_id: lotId,
    p_adjustment_type: input.adjustmentType,
    p_quantity_kg: input.quantityKg,
    p_reason: input.reason,
    p_movement_type: input.movementType || 'yard_adjustment',
    p_reference_no: input.referenceNo || null,
    p_idempotency_key: input.idempotencyKey || null,
    p_actor_name: actor.name,
    p_actor_id: actor.id || null,
    p_movement_id: movementId,
  });

  assertNoSupabaseError(error, 'adjustStockLotWithLock');
  return data as StockLot;
}

/**
 * Retrieve movement history for a lot
 */
export async function getStockLotMovements(lotId: string): Promise<StockMovement[]> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('stock_movements')
    .select('*')
    .eq('lot_id', lotId)
    .order('created_at', { ascending: false });

  assertNoSupabaseError(error, 'getStockLotMovements');
  return (data || []) as StockMovement[];
}

/**
 * Backward compatibility helper for existing legacy LiveStockBoard
 */
export async function getLiveStockOverview(options?: {
  status?: string;
  category?: string;
  brand?: string;
  search?: string;
}): Promise<LiveStockWithDetails[]> {
  const lots = await getPublicStockLots({
    brand: options?.brand,
    status: options?.status,
    search: options?.search,
  });

  return lots.map((lot) => ({
    id: lot.id,
    product_id: lot.diameter_id,
    quantity: lot.quantity_mt,
    quantity_kg: lot.quantity_kg,
    unit: 'Tons',
    location: lot.location,
    bay_number: lot.bay_number,
    stock_status: lot.stock_status,
    last_bill_id: null,
    last_updated: lot.last_updated,
    created_at: lot.last_updated,
    updated_at: lot.last_updated,
    product_name: `${lot.brand_name} ${lot.grade} - ${lot.diameter_mm}mm`,
    category: lot.brand_category,
    grade: lot.grade,
    brand: lot.brand_name,
    product_image: '/images/products/rebar-bundle.jpg',
    bill_number: lot.lot_number,
    bill_supplier: null,
    bill_image_url: null,
    bill_date: lot.last_updated.slice(0, 10),
    diameter_mm: lot.diameter_mm,
  }));
}

/**
 * Backward compatibility helper for legacy summary metrics
 */
export async function getLiveStockSummaryMetrics() {
  const metrics = await getPublicStockSummaryMetrics();
  return {
    totalTonnage: metrics.totalQuantityMt,
    totalQuantityKg: metrics.totalQuantityKg,
    totalProducts: metrics.totalLotsCount,
    inStockCount: metrics.inStockLotsCount,
    lowStockCount: metrics.lowStockLotsCount,
    outOfStockCount: metrics.outOfStockLotsCount,
    lastUpdated: metrics.lastUpdated,
  };
}

export interface DetailedStockMovement {
  id: string;
  lot_id: string;
  lot_number: string;
  brand_id: string;
  brand_name: string;
  diameter_mm: number;
  grade: string;
  bay_number: string | null;
  movement_type: StockMovementType;
  quantity_delta_kg: number;
  quantity_delta_mt: number;
  previous_quantity_kg: number;
  new_quantity_kg: number;
  reason: string;
  reference_no: string | null;
  performed_by: string;
  created_at: string;
}

/**
 * Retrieve all stock movements with joined brand, diameter, and lot details
 */
export async function getAllStockMovements(options?: {
  lotId?: string;
  type?: string;
  search?: string;
  limit?: number;
  offset?: number;
}): Promise<{ movements: DetailedStockMovement[]; totalCount: number }> {
  const supabase = getSupabaseAdmin();
  const limit = options?.limit || 50;
  const offset = options?.offset || 0;

  let req = supabase
    .from('stock_movements')
    .select(
      `
      *,
      stock_lots(
        lot_number,
        brand_id,
        grade,
        bay_number,
        brands(name),
        diameters(diameter_mm)
      )
    `,
      { count: 'exact' }
    );

  if (options?.lotId) {
    req = req.eq('lot_id', options.lotId);
  }
  if (options?.type && options.type !== 'all') {
    req = req.eq('movement_type', options.type);
  }

  req = req.order('created_at', { ascending: false }).order('id');

  // When search spans joined columns, fetch matching base rows then filter + paginate in JS.
  let data: any[];
  let count: number | null = null;
  if (options?.search) {
    data = await fetchAll((from, to) => req.range(from, to), 'getAllStockMovements');
  } else {
    const page = await req.range(offset, offset + limit - 1);
    assertNoSupabaseError(page.error, 'getAllStockMovements');
    data = page.data || [];
    count = page.count;
  }

  let movements: DetailedStockMovement[] = data.map((r: any) => {
    const lotObj = unwrapSingle<any>(r.stock_lots);
    const brandObj = unwrapSingle<any>(lotObj?.brands);
    const diaObj = unwrapSingle<any>(lotObj?.diameters);
    const deltaKg = Number(r.quantity_delta_kg || 0);

    return {
      id: r.id,
      lot_id: r.lot_id,
      lot_number: lotObj?.lot_number || 'UNKNOWN',
      brand_id: lotObj?.brand_id || '',
      brand_name: brandObj?.name || 'Yard Rebar',
      diameter_mm: Number(diaObj?.diameter_mm || 0),
      grade: lotObj?.grade || 'Fe 550D',
      bay_number: lotObj?.bay_number || null,
      movement_type: r.movement_type as StockMovementType,
      quantity_delta_kg: deltaKg,
      quantity_delta_mt: Number((deltaKg / 1000.0).toFixed(3)),
      previous_quantity_kg: Number(r.previous_quantity_kg || 0),
      new_quantity_kg: Number(r.new_quantity_kg || 0),
      reason: r.reason,
      reference_no: r.reference_no || null,
      performed_by: r.performed_by,
      created_at: r.created_at,
    };
  });

  if (options?.search) {
    const term = options.search.toLowerCase();
    movements = movements.filter(
      (m) =>
        m.lot_number.toLowerCase().includes(term) ||
        m.brand_name.toLowerCase().includes(term) ||
        m.reason.toLowerCase().includes(term) ||
        (m.reference_no || '').toLowerCase().includes(term) ||
        m.performed_by.toLowerCase().includes(term)
    );
    const totalCount = movements.length;
    return {
      movements: movements.slice(offset, offset + limit),
      totalCount,
    };
  }

  return {
    movements,
    totalCount: Number(count || movements.length),
  };
}

export interface YardBayRow {
  id: string;
  bay_code: string;
  name: string;
  section: string;
  primary_diameters: string;
  max_capacity_mt: number;
  display_order: number;
  is_active: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface YardBayInput {
  bayCode: string;
  name: string;
  section: string;
  primaryDiameters?: number[] | string;
  maxCapacityMt: number;
  displayOrder?: number;
  isActive?: boolean;
  notes?: string;
}

export interface YardBayStatus {
  bay_id: string;
  bay_code: string;
  name: string;
  section: string;
  primary_diameters: number[];
  max_capacity_mt: number;
  current_quantity_kg: number;
  current_quantity_mt: number;
  occupancy_percent: number;
  status: 'optimal' | 'near_full' | 'low' | 'empty';
  display_order: number;
  is_active: boolean;
  notes?: string | null;
  lots: any[];
}

export async function getAllYardBaysRaw(): Promise<YardBayRow[]> {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('yard_bays')
      .select(
        'id, bay_code, name, section, primary_diameters, max_capacity_mt, display_order, is_active, notes, created_at, updated_at'
      )
      .order('display_order', { ascending: true })
      .order('bay_code', { ascending: true });

    assertNoSupabaseError(error, 'getAllYardBaysRaw');
    return (data || []).map((b: any) => ({
      ...b,
      max_capacity_mt: Number(Number(b.max_capacity_mt || 0).toFixed(2)),
    })) as YardBayRow[];
  } catch (err) {
    console.warn('yard_bays table query failed, falling back:', err);
    return [];
  }
}

export async function getYardBayById(id: string): Promise<YardBayRow | null> {
  const cleanLower = String(id).trim().toLowerCase();
  const allBays = await getAllYardBaysRaw();
  return (
    allBays.find(
      (b) => b.id.toLowerCase() === cleanLower || b.bay_code.toLowerCase() === cleanLower
    ) || null
  );
}

export async function createYardBay(input: YardBayInput): Promise<YardBayRow> {
  const supabase = getSupabaseAdmin();
  const id = `bay-${input.bayCode.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${Date.now().toString(36)}`;
  const now = new Date().toISOString();
  const primaryDiametersStr = Array.isArray(input.primaryDiameters)
    ? input.primaryDiameters.join(',')
    : String(input.primaryDiameters || '');

  const { error } = await supabase.from('yard_bays').insert({
    id,
    bay_code: input.bayCode.trim(),
    name: input.name.trim(),
    section: input.section.trim(),
    primary_diameters: primaryDiametersStr,
    max_capacity_mt: Number(input.maxCapacityMt) || 45,
    display_order: Number(input.displayOrder) || 0,
    is_active: input.isActive !== undefined ? Boolean(input.isActive) : true,
    notes: input.notes ? input.notes.trim() : null,
    created_at: now,
    updated_at: now,
  });

  assertNoSupabaseError(error, 'createYardBay');
  const created = await getYardBayById(id);
  if (!created) throw new Error('Failed to retrieve newly created yard bay');
  return created;
}

export async function updateYardBay(id: string, input: Partial<YardBayInput>): Promise<YardBayRow> {
  const existing = await getYardBayById(id);
  if (!existing) {
    throw new Error(`Yard bay with ID "${id}" not found`);
  }

  const supabase = getSupabaseAdmin();
  const bayCode = input.bayCode !== undefined ? input.bayCode.trim() : existing.bay_code;
  const name = input.name !== undefined ? input.name.trim() : existing.name;
  const section = input.section !== undefined ? input.section.trim() : existing.section;
  const primaryDiameters =
    input.primaryDiameters !== undefined
      ? Array.isArray(input.primaryDiameters)
        ? input.primaryDiameters.join(',')
        : String(input.primaryDiameters)
      : existing.primary_diameters;
  const maxCapacityMt =
    input.maxCapacityMt !== undefined ? Number(input.maxCapacityMt) : Number(existing.max_capacity_mt);
  const displayOrder =
    input.displayOrder !== undefined ? Number(input.displayOrder) : existing.display_order;
  const isActive = input.isActive !== undefined ? Boolean(input.isActive) : existing.is_active;
  const notes =
    input.notes !== undefined ? (input.notes ? input.notes.trim() : null) : existing.notes;
  const now = new Date().toISOString();

  const { error } = await supabase
    .from('yard_bays')
    .update({
      bay_code: bayCode,
      name,
      section,
      primary_diameters: primaryDiameters,
      max_capacity_mt: maxCapacityMt,
      display_order: displayOrder,
      is_active: isActive,
      notes,
      updated_at: now,
    })
    .eq('id', existing.id);

  assertNoSupabaseError(error, 'updateYardBay');
  const updated = await getYardBayById(existing.id);
  if (!updated) throw new Error('Failed to retrieve updated yard bay');
  return updated;
}

export async function deleteYardBay(id: string): Promise<{ success: boolean; message?: string }> {
  const existing = await getYardBayById(id);
  if (!existing) {
    throw new Error(`Yard bay with ID "${id}" not found`);
  }

  const supabase = getSupabaseAdmin();
  const activeLots = await fetchAll(
    (from, to) =>
      supabase.from('stock_lots').select('id, bay_number').eq('is_active', true).order('id').range(from, to),
    'deleteYardBay.checkLots'
  );

  const codeNorm = existing.bay_code.trim().toLowerCase();
  const idNorm = existing.id.trim().toLowerCase();
  const count = activeLots.filter((l: any) => {
    const b = String(l.bay_number || '').trim().toLowerCase();
    return b === codeNorm || b === idNorm;
  }).length;

  if (count > 0) {
    throw new Error(
      `Cannot delete bay "${existing.bay_code}": ${count} active stock lot(s) are stored here. Reassign or clear the lots before deleting.`
    );
  }

  const { error } = await supabase.from('yard_bays').delete().eq('id', existing.id);
  assertNoSupabaseError(error, 'deleteYardBay');
  return { success: true, message: `Bay "${existing.bay_code}" deleted successfully.` };
}

/**
 * Retrieve comprehensive Yard Bays & Slots mapping for Salem Yard
 */
export async function getYardBaysData(): Promise<{
  bays: YardBayStatus[];
  totalCapacityMt: number;
  totalOccupiedMt: number;
  overallOccupancyPercent: number;
}> {
  const lots = await getAdminStockLots();
  const rawBays = (await getAllYardBaysRaw()) || [];

  let totalCapacityMt = 0;
  let totalOccupiedMt = 0;

  const bays: YardBayStatus[] = rawBays.map((def) => {
    const capMt = Number(def.max_capacity_mt) || 0;
    if (def.is_active) {
      totalCapacityMt += capMt;
    }

    let primaryDiameters: number[] = [];
    if (typeof def.primary_diameters === 'string') {
      primaryDiameters = def.primary_diameters
        .split(',')
        .map((s) => parseInt(s.trim(), 10))
        .filter((n) => !isNaN(n));
    } else if (Array.isArray(def.primary_diameters)) {
      primaryDiameters = (def.primary_diameters as any[]).map(Number).filter((n) => !isNaN(n));
    }

    const matchedLots = lots.filter(
      (l) =>
        l.bay_number &&
        (l.bay_number.toLowerCase().trim() === def.bay_code.toLowerCase().trim() ||
          l.bay_number.toLowerCase().trim() === def.id.toLowerCase().trim())
    );

    const currentKg = matchedLots.reduce((acc, curr) => acc + Number(curr.quantity_kg || 0), 0);
    const currentMt = Number((currentKg / 1000.0).toFixed(3));
    totalOccupiedMt += currentMt;

    const occupancyPercent =
      capMt > 0 ? Number(Math.min(100, Math.round((currentMt / capMt) * 100))) : 0;

    let status: 'optimal' | 'near_full' | 'low' | 'empty' = 'optimal';
    if (occupancyPercent === 0) {
      status = 'empty';
    } else if (occupancyPercent < 20) {
      status = 'low';
    } else if (occupancyPercent >= 85) {
      status = 'near_full';
    } else {
      status = 'optimal';
    }

    return {
      bay_id: def.id,
      bay_code: def.bay_code,
      name: def.name,
      section: def.section,
      primary_diameters: primaryDiameters,
      max_capacity_mt: capMt,
      current_quantity_kg: currentKg,
      current_quantity_mt: currentMt,
      occupancy_percent: occupancyPercent,
      status,
      display_order: Number(def.display_order) || 0,
      is_active: def.is_active !== false,
      notes: def.notes || null,
      lots: matchedLots,
    };
  });

  const overallOccupancyPercent =
    totalCapacityMt > 0 ? Number(Math.round((totalOccupiedMt / totalCapacityMt) * 100)) : 0;

  return {
    bays,
    totalCapacityMt,
    totalOccupiedMt: Number(totalOccupiedMt.toFixed(2)),
    overallOccupancyPercent,
  };
}

/**
 * Admin: Update/relocate a stock lot's physical yard bay in Supabase
 */
export async function updateStockLotBay(lotId: string, bayNumber: string | null): Promise<any> {
  const supabase = getSupabaseAdmin();
  const now = new Date().toISOString();

  const { error } = await supabase
    .from('stock_lots')
    .update({
      bay_number: bayNumber ? bayNumber.trim() : null,
      updated_at: now,
    })
    .eq('id', lotId);

  assertNoSupabaseError(error, 'updateStockLotBay');
  return getStockLotById(lotId);
}

/**
 * Retrieve Supabase database system statistics for settings & diagnostics
 */
export async function getAdminDatabaseStats(): Promise<{
  engine: string;
  database: string;
  port: number;
  tables: Record<string, number>;
  totalTonnageMt: number;
  totalKg: number;
  serverTime: string;
}> {
  const supabase = getSupabaseAdmin();
  const tableNames = [
    'stock_lots',
    'stock_movements',
    'bills',
    'bill_documents',
    'brands',
    'diameters',
    'admin_users',
    'yard_bays',
  ] as const;

  const [countResults, activeLots] = await Promise.all([
    Promise.all(
      tableNames.map((t) => supabase.from(t).select('id', { count: 'exact', head: true }))
    ),
    fetchAll(
      (from, to) =>
        supabase.from('stock_lots').select('quantity_kg').eq('is_active', true).order('id').range(from, to),
      'getAdminDatabaseStats.tonnage'
    ),
  ]);

  const tables: Record<string, number> = {};
  tableNames.forEach((t, idx) => {
    assertNoSupabaseError(countResults[idx].error, `getAdminDatabaseStats.${t}`);
    tables[t] = Number(countResults[idx].count || 0);
  });

  const totalKg = activeLots.reduce(
    (sum: number, row: any) => sum + Number(row.quantity_kg || 0),
    0
  );

  return {
    engine: 'Supabase (Managed PostgreSQL)',
    database: 'supabase',
    port: 443,
    tables,
    totalTonnageMt: Number((totalKg / 1000.0).toFixed(3)),
    totalKg,
    serverTime: new Date().toISOString(),
  };
}
