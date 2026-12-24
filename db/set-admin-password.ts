// Usage (PowerShell): $env:ADMIN_PASSWORD='...'; npm run db:admin-password -- admin
import { hashPassword } from '../lib/auth';
import { getSupabaseAdmin, assertNoSupabaseError } from '../lib/db';

const USERS: Record<string, [id: string, fullName: string, role: string]> = {
  admin: ['usr_admin_01', 'Salem Yard Administrator', 'admin'],
  yardmanager: ['usr_manager_01', 'Salem Yard Dispatch Manager', 'yard_manager'],
};

async function main() {
  const username = process.argv[2];
  const password = process.env.ADMIN_PASSWORD ?? '';
  if (!(username in USERS) || password.length < 12) {
    throw new Error('Pass admin or yardmanager, and set ADMIN_PASSWORD (12+ characters).');
  }

  const supabase = getSupabaseAdmin();
  const [id, fullName, role] = USERS[username];
  const now = new Date().toISOString();

  const { error } = await supabase.from('admin_users').upsert(
    {
      id,
      username,
      password_hash: hashPassword(password),
      full_name: fullName,
      role,
      is_active: true,
      created_at: now,
      updated_at: now,
    },
    { onConflict: 'username' }
  );

  assertNoSupabaseError(error, 'setAdminPassword');
  console.log(`Password updated for ${username}.`);
  process.exit(0);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
