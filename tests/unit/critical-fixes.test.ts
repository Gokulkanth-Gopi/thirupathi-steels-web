import assert from 'assert';
import fs from 'fs';
import { signSessionToken } from '../../lib/auth';
import { GET } from '../../app/uploads/[...path]/route';

const env = process.env as Record<string, string | undefined>;

async function main() {
  delete env.ADMIN_SESSION_SECRET;
  env.NODE_ENV = 'production';
  assert.throws(
    () => signSessionToken({ id: 'x', username: 'x', fullName: 'x', role: 'admin', exp: 0 }),
    /ADMIN_SESSION_SECRET/
  );

  const get = (...path: string[]) => GET(new Request('http://x'), { params: Promise.resolve({ path }) });
  assert.strictEqual((await get('..', '..', 'package.json')).status, 404);
  assert.strictEqual((await get('..', 'images', 'brands', 'agni.svg')).status, 404);

  fs.mkdirSync('public/uploads/_test', { recursive: true });
  fs.writeFileSync('public/uploads/_test/a.png', 'x');
  fs.writeFileSync('public/uploads/_test/a.html', 'x');
  try {
    assert.strictEqual((await get('_test', 'a.png')).status, 200);
    assert.strictEqual((await get('_test', 'a.html')).status, 404);
  } finally {
    fs.rmSync('public/uploads/_test', { recursive: true, force: true });
  }
  console.log('✅ critical-fixes: session secret and upload serving checks passed');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
