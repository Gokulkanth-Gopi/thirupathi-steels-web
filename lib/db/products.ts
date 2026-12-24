import { getSupabaseAdmin, assertNoSupabaseError } from './index';
import { Product, NewProduct } from '@/db/schema';
import crypto from 'crypto';

/**
 * Get all active products, optionally filtered by category or brand
 */
export async function getActiveProducts(options?: {
  category?: string;
  brand?: string;
}): Promise<Product[]> {
  const supabase = getSupabaseAdmin();
  let req = supabase.from('products').select('*').eq('is_active', 1);

  if (options?.category) {
    req = req.eq('category', options.category);
  }
  if (options?.brand) {
    req = req.eq('brand', options.brand);
  }

  const { data, error } = await req.order('brand', { ascending: true }).order('name', { ascending: true });
  assertNoSupabaseError(error, 'getActiveProducts');
  return (data || []) as Product[];
}

/**
 * Get product by primary key ID
 */
export async function getProductById(id: string): Promise<Product | null> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.from('products').select('*').eq('id', id).maybeSingle();
  assertNoSupabaseError(error, 'getProductById');
  return (data as Product) || null;
}

/**
 * Insert a new product safely
 */
export async function createProduct(input: NewProduct): Promise<Product> {
  const supabase = getSupabaseAdmin();
  const id = input.id || `prod_${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  const { data, error } = await supabase
    .from('products')
    .insert({
      id,
      name: input.name,
      category: input.category,
      grade: input.grade,
      brand: input.brand,
      unit: input.unit || 'Tons',
      description: input.description || null,
      image: input.image || null,
      is_active: input.is_active === false ? 0 : 1,
      created_at: now,
      updated_at: now,
    })
    .select('*')
    .single();

  assertNoSupabaseError(error, 'createProduct');
  if (!data) throw new Error('Failed to retrieve newly created product');
  return data as Product;
}

/**
 * Get distinct categories available in inventory
 */
export async function getDistinctCategories(): Promise<string[]> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('products')
    .select('category')
    .eq('is_active', 1)
    .order('category', { ascending: true });

  assertNoSupabaseError(error, 'getDistinctCategories');
  return Array.from(new Set((data || []).map((r: any) => r.category).filter(Boolean)));
}

/**
 * Get distinct brands available in inventory
 */
export async function getDistinctBrands(): Promise<string[]> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('products')
    .select('brand')
    .eq('is_active', 1)
    .order('brand', { ascending: true });

  assertNoSupabaseError(error, 'getDistinctBrands');
  return Array.from(new Set((data || []).map((r: any) => r.brand).filter(Boolean)));
}
