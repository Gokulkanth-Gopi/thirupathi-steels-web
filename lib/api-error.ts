/** HTTP status for an error thrown inside a route: the caller's mistake is a 4xx, ours is the fallback. */
export function errorStatus(error: any, fallback = 500): number {
  if (error instanceof SyntaxError) return 400; // the request body was not JSON
  if (error?.code === '23505' || error?.message?.includes('duplicate key')) return 409;
  // our own "Lot x not found"; a database error such as a missing table carries a code and stays a 500
  if (!error?.code && /(not found|does not exist)\.?$/.test(error?.message ?? '')) return 404;
  return fallback;
}
