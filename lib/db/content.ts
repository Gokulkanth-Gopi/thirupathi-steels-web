import { getSupabaseAdmin, assertNoSupabaseError } from './index';
import { Brand, NewBrand, Diameter, NewDiameter, GalleryImage, NewGalleryImage } from '@/db/schema';
import crypto from 'crypto';

// ============================================================================
// 1. DIAMETERS (SIZES) DATABASE HELPERS
// ============================================================================

export async function getAllDiameters(): Promise<Diameter[]> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('diameters')
    .select('*')
    .order('display_order', { ascending: true })
    .order('diameter_mm', { ascending: true });

  assertNoSupabaseError(error, 'getAllDiameters');
  return (data || []).map(mapDiameterRow);
}

export async function getActiveDiameters(): Promise<Diameter[]> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('diameters')
    .select('*')
    .eq('is_active', true)
    .order('display_order', { ascending: true })
    .order('diameter_mm', { ascending: true });

  assertNoSupabaseError(error, 'getActiveDiameters');
  return (data || []).map(mapDiameterRow);
}

export async function getDiameterById(id: string): Promise<Diameter | null> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.from('diameters').select('*').eq('id', id).maybeSingle();
  assertNoSupabaseError(error, 'getDiameterById');
  return data ? mapDiameterRow(data) : null;
}

export async function createDiameter(input: NewDiameter): Promise<Diameter> {
  const supabase = getSupabaseAdmin();
  const id = input.id || `d-${input.diameter_mm}mm`;
  const displayOrder = input.display_order ?? 10;
  const isActive = input.is_active !== false;
  const keyApps = Array.isArray(input.key_applications)
    ? input.key_applications.join(', ')
    : input.key_applications || null;
  const now = new Date().toISOString();

  const { data, error } = await supabase
    .from('diameters')
    .insert({
      id,
      diameter_mm: input.diameter_mm,
      weight_kg_per_meter: input.weight_kg_per_meter,
      primary_use: input.primary_use || null,
      description: input.description || null,
      image: input.image || null,
      standard_grades: input.standard_grades || 'Fe 550D, Fe 500D',
      key_applications: keyApps,
      is_active: isActive,
      display_order: displayOrder,
      created_at: now,
      updated_at: now,
    })
    .select('*')
    .single();

  assertNoSupabaseError(error, 'createDiameter');
  if (!data) throw new Error('Failed to retrieve newly created diameter size');
  return mapDiameterRow(data);
}

export async function updateDiameter(id: string, updates: Partial<NewDiameter>): Promise<Diameter> {
  const existing = await getDiameterById(id);
  if (!existing) throw new Error(`Diameter size '${id}' not found`);

  let keyApps = existing.key_applications;
  if (updates.key_applications !== undefined) {
    keyApps = Array.isArray(updates.key_applications)
      ? updates.key_applications.join(', ')
      : updates.key_applications;
  }

  const keyAppsStr = Array.isArray(keyApps)
    ? keyApps.join(', ')
    : typeof keyApps === 'string'
    ? keyApps
    : null;

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('diameters')
    .update({
      diameter_mm: updates.diameter_mm ?? existing.diameter_mm,
      weight_kg_per_meter: updates.weight_kg_per_meter ?? existing.weight_kg_per_meter,
      primary_use: (updates.primary_use !== undefined ? updates.primary_use : existing.primary_use) || null,
      description: (updates.description !== undefined ? updates.description : existing.description) || null,
      image: (updates.image !== undefined ? updates.image : existing.image) || null,
      standard_grades:
        (updates.standard_grades !== undefined ? updates.standard_grades : existing.standard_grades) || null,
      key_applications: keyAppsStr,
      is_active: updates.is_active !== undefined ? updates.is_active : existing.is_active,
      display_order: updates.display_order !== undefined ? updates.display_order : existing.display_order,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select('*')
    .single();

  assertNoSupabaseError(error, 'updateDiameter');
  if (!data) throw new Error(`Failed to retrieve updated diameter size '${id}'`);
  return mapDiameterRow(data);
}

export async function deleteDiameter(id: string): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { count, error: countErr } = await supabase
    .from('stock_lots')
    .select('id', { count: 'exact', head: true })
    .eq('diameter_id', id);

  assertNoSupabaseError(countErr, 'deleteDiameter.checkLots');
  if ((count || 0) > 0) {
    throw new Error(
      `Cannot delete diameter '${id}': ${count} active stock lot(s) are referencing it. Deactivate it instead.`
    );
  }

  const { error } = await supabase.from('diameters').delete().eq('id', id);
  assertNoSupabaseError(error, 'deleteDiameter');
}

function mapDiameterRow(row: any): Diameter {
  return {
    id: row.id,
    diameter_mm: Number(row.diameter_mm),
    weight_kg_per_meter: Number(row.weight_kg_per_meter),
    primary_use: row.primary_use || null,
    description: row.description || null,
    image: row.image || null,
    standard_grades: row.standard_grades || 'Fe 550D, Fe 500D',
    key_applications: row.key_applications || null,
    is_active: Boolean(row.is_active),
    display_order: Number(row.display_order || 0),
    created_at: String(row.created_at || ''),
    updated_at: row.updated_at ? String(row.updated_at) : undefined,
  };
}

// ============================================================================
// 2. BRANDS DATABASE HELPERS
// ============================================================================

export async function getAllBrands(): Promise<Brand[]> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('brands')
    .select('*')
    .order('display_order', { ascending: true })
    .order('name', { ascending: true });

  assertNoSupabaseError(error, 'getAllBrands');
  return (data || []).map(mapBrandRow);
}

export async function getActiveBrands(): Promise<Brand[]> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('brands')
    .select('*')
    .eq('is_active', true)
    .order('display_order', { ascending: true })
    .order('name', { ascending: true });

  assertNoSupabaseError(error, 'getActiveBrands');
  return (data || []).map(mapBrandRow);
}

export async function getBrandById(id: string): Promise<Brand | null> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.from('brands').select('*').eq('id', id).maybeSingle();
  assertNoSupabaseError(error, 'getBrandById');
  return data ? mapBrandRow(data) : null;
}

export async function createBrand(input: NewBrand): Promise<Brand> {
  const supabase = getSupabaseAdmin();
  const id = input.id || input.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  const displayOrder = input.display_order ?? 10;
  const isActive = input.is_active !== false;
  const features = Array.isArray(input.features) ? input.features.join(', ') : input.features || null;
  const now = new Date().toISOString();

  const { data, error } = await supabase
    .from('brands')
    .insert({
      id,
      name: input.name,
      category: input.category,
      tagline: input.tagline || null,
      description: input.description || null,
      features,
      logo: input.logo || null,
      is_active: isActive,
      display_order: displayOrder,
      created_at: now,
      updated_at: now,
    })
    .select('*')
    .single();

  assertNoSupabaseError(error, 'createBrand');
  if (!data) throw new Error('Failed to retrieve newly created brand');
  return mapBrandRow(data);
}

export async function updateBrand(id: string, updates: Partial<NewBrand>): Promise<Brand> {
  const existing = await getBrandById(id);
  if (!existing) throw new Error(`Brand '${id}' not found`);

  let features = existing.features;
  if (updates.features !== undefined) {
    features = Array.isArray(updates.features) ? updates.features.join(', ') : updates.features;
  }

  const featuresStr = Array.isArray(features)
    ? features.join(', ')
    : typeof features === 'string'
    ? features
    : null;

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('brands')
    .update({
      name: updates.name ?? existing.name,
      category: updates.category ?? existing.category,
      tagline: (updates.tagline !== undefined ? updates.tagline : existing.tagline) || null,
      description: (updates.description !== undefined ? updates.description : existing.description) || null,
      features: featuresStr,
      logo: (updates.logo !== undefined ? updates.logo : existing.logo) || null,
      is_active: updates.is_active !== undefined ? updates.is_active : existing.is_active,
      display_order: updates.display_order !== undefined ? updates.display_order : existing.display_order,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select('*')
    .single();

  assertNoSupabaseError(error, 'updateBrand');
  if (!data) throw new Error(`Failed to retrieve updated brand '${id}'`);
  return mapBrandRow(data);
}

export async function deleteBrand(id: string): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { count, error: countErr } = await supabase
    .from('stock_lots')
    .select('id', { count: 'exact', head: true })
    .eq('brand_id', id);

  assertNoSupabaseError(countErr, 'deleteBrand.checkLots');
  if ((count || 0) > 0) {
    throw new Error(
      `Cannot delete brand '${id}': ${count} active stock lot(s) are referencing it. Deactivate it instead.`
    );
  }

  const { error } = await supabase.from('brands').delete().eq('id', id);
  assertNoSupabaseError(error, 'deleteBrand');
}

function mapBrandRow(row: any): Brand {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    tagline: row.tagline || null,
    description: row.description || null,
    features: row.features || null,
    logo: row.logo || null,
    is_active: Boolean(row.is_active),
    display_order: Number(row.display_order || 0),
    created_at: String(row.created_at || ''),
    updated_at: String(row.updated_at || ''),
  };
}

// ============================================================================
// 3. GALLERY IMAGES DATABASE HELPERS
// ============================================================================

export async function getAllGalleryImages(): Promise<GalleryImage[]> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('gallery_images')
    .select('*')
    .order('display_order', { ascending: true })
    .order('created_at', { ascending: false });

  assertNoSupabaseError(error, 'getAllGalleryImages');
  return (data || []).map(mapGalleryRow);
}

export async function getActiveGalleryImages(): Promise<GalleryImage[]> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('gallery_images')
    .select('*')
    .eq('is_active', true)
    .order('display_order', { ascending: true })
    .order('created_at', { ascending: false });

  assertNoSupabaseError(error, 'getActiveGalleryImages');
  return (data || []).map(mapGalleryRow);
}

export async function getGalleryImageById(id: string): Promise<GalleryImage | null> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('gallery_images')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  assertNoSupabaseError(error, 'getGalleryImageById');
  return data ? mapGalleryRow(data) : null;
}

export async function createGalleryImage(input: NewGalleryImage): Promise<GalleryImage> {
  const supabase = getSupabaseAdmin();
  const id = input.id || `gal_${crypto.randomUUID()}`;
  const displayOrder = input.display_order ?? 10;
  const isActive = input.is_active !== false;
  const now = new Date().toISOString();

  const { data, error } = await supabase
    .from('gallery_images')
    .insert({
      id,
      title: input.title,
      category: input.category || 'Yard Infrastructure',
      image_url: input.image_url,
      description: input.description || null,
      display_order: displayOrder,
      is_active: isActive,
      created_at: now,
      updated_at: now,
    })
    .select('*')
    .single();

  assertNoSupabaseError(error, 'createGalleryImage');
  if (!data) throw new Error('Failed to retrieve newly created gallery image');
  return mapGalleryRow(data);
}

export async function updateGalleryImage(
  id: string,
  updates: Partial<NewGalleryImage>
): Promise<GalleryImage> {
  const existing = await getGalleryImageById(id);
  if (!existing) throw new Error(`Gallery image '${id}' not found`);

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('gallery_images')
    .update({
      title: updates.title ?? existing.title,
      category: updates.category ?? existing.category,
      image_url: updates.image_url ?? existing.image_url,
      description: (updates.description !== undefined ? updates.description : existing.description) || null,
      display_order: updates.display_order !== undefined ? updates.display_order : existing.display_order,
      is_active: updates.is_active !== undefined ? updates.is_active : existing.is_active,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select('*')
    .single();

  assertNoSupabaseError(error, 'updateGalleryImage');
  if (!data) throw new Error(`Failed to retrieve updated gallery image '${id}'`);
  return mapGalleryRow(data);
}

export async function deleteGalleryImage(id: string): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from('gallery_images').delete().eq('id', id);
  assertNoSupabaseError(error, 'deleteGalleryImage');
}

function mapGalleryRow(row: any): GalleryImage {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    image_url: row.image_url,
    description: row.description || null,
    display_order: Number(row.display_order || 0),
    is_active: Boolean(row.is_active),
    created_at: String(row.created_at || ''),
    updated_at: String(row.updated_at || ''),
  };
}
