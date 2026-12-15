// Usage (PowerShell): $env:ADMIN_PASSWORD='...'; npm run db:admin-password -- admin
import { hashPassword } from '../lib/auth';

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
  // Fail if the database is down instead of writing to the dev in-memory engine.
  (process.env as Record<string, string>).NODE_ENV = 'production';
  const { execute } = await import('../lib/db');
  const [id, fullName, role] = USERS[username];
  await execute(
    `INSERT INTO admin_users (id, username, password_hash, full_name, role, is_active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, TRUE, NOW(), NOW())
     ON CONFLICT (username) DO UPDATE SET password_hash = EXCLUDED.password_hash, updated_at = NOW()`,
    [id, username, hashPassword(password), fullName, role]
  );
  console.log(`Password updated for ${username}.`);
  process.exit(0);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
