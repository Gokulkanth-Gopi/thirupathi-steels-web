import { errorStatus } from '@/lib/api-error';
import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin, assertNoSupabaseError } from '@/lib/db';
import {
  verifyPassword,
  setSessionCookie,
  verifyMutationOrigin,
  isLoginLocked,
  getLoginLockRemainingSeconds,
  recordFailedLogin,
  resetLoginAttempts,
} from '@/lib/auth';
import { AdminUser } from '@/db/schema';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    if (!verifyMutationOrigin(request)) {
      return NextResponse.json(
        { success: false, error: 'Cross-origin login request rejected' },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => null);
    const { username, password } = body ?? {};

    if (!username || !password || typeof username !== 'string' || typeof password !== 'string') {
      return NextResponse.json(
        { success: false, error: 'Username and password are required' },
        { status: 400 }
      );
    }

    // Rate limiting key: IP + username
    const forwardedFor = request.headers.get('x-forwarded-for') || '';
    const ip = forwardedFor.split(',')[0].trim() || 'local';
    const rateLimitKey = `${ip}:${username.toLowerCase()}`;

    // Check if account / IP is temporarily locked
    if (isLoginLocked(rateLimitKey)) {
      const remaining = getLoginLockRemainingSeconds(rateLimitKey);
      return NextResponse.json(
        {
          success: false,
          error: `Too many failed login attempts. Account temporarily locked for ${remaining} seconds.`,
        },
        { status: 429 }
      );
    }

    let user: AdminUser | null = null;

    const supabase = getSupabaseAdmin();
    const { data: rows, error } = await supabase
      .from('admin_users')
      .select('*')
      .eq('username', username)
      .eq('is_active', true)
      .limit(1);

    assertNoSupabaseError(error, 'login');

    if (rows && rows.length > 0 && verifyPassword(password, rows[0].password_hash)) {
      const { password_hash: _, ...found } = rows[0] as AdminUser & { password_hash: string };
      user = found;
    }

    if (!user) {
      const abuseStatus = recordFailedLogin(rateLimitKey);
      if (abuseStatus.locked) {
        return NextResponse.json(
          {
            success: false,
            error: `Too many failed login attempts. Account temporarily locked for ${abuseStatus.remainingSeconds} seconds.`,
          },
          { status: 429 }
        );
      }
      return NextResponse.json(
        {
          success: false,
          error: `Invalid username or password. (${abuseStatus.attempts}/5 attempts before temporary lockout)`,
        },
        { status: 401 }
      );
    }

    // Login successful: reset failed attempt counter
    resetLoginAttempts(rateLimitKey);

    const response = NextResponse.json({
      success: true,
      message: 'Login successful',
      user: {
        id: user.id,
        username: user.username,
        fullName: user.full_name,
        role: user.role,
      },
    });

    setSessionCookie(response, user);
    return response;
  } catch (err: any) {
    console.error('Login error:', err);
    return NextResponse.json(
      { success: false, error: 'An unexpected authentication error occurred' },
      { status: errorStatus(err) }
    );
  }
}
