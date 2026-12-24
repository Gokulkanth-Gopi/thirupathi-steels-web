import assert from 'node:assert/strict';
import { DEFAULT_YARD_SETTINGS } from '../../lib/db/settings';
import { calculateStockStatus } from '../../lib/db/stock';
import { DEFAULT_CONTACT, toShopContact } from '../../lib/business';
import { errorStatus } from '../../lib/api-error';

// untouched settings leave the public site exactly as written
assert.deepEqual(toShopContact(DEFAULT_YARD_SETTINGS), {
  ...DEFAULT_CONTACT,
  whatsapp: { number: DEFAULT_CONTACT.whatsapp.number, link: DEFAULT_CONTACT.whatsapp.link },
});

// edited ones reach it, however the number is typed
const edited = toShopContact({
  ...DEFAULT_YARD_SETTINGS,
  phone_primary: '098765 43210',
  phone_secondary: '',
  whatsapp_number: '98765 43210',
  operating_hours: '9 to 5',
});
assert.deepEqual(edited.phones, [{ display: '098765 43210', tel: '+919876543210' }]);
assert.ok(edited.whatsapp.link.startsWith('https://wa.me/919876543210?text='));
assert.deepEqual(edited.hours, ['9 to 5']);

// the low stock limit is the one from the settings
assert.equal(calculateStockStatus(1200, 500), 'in_stock');
assert.equal(calculateStockStatus(500, 500), 'low_stock');
assert.equal(calculateStockStatus(1200), 'low_stock');

assert.equal(errorStatus(new SyntaxError('bad json')), 400);
assert.equal(errorStatus(new Error("Brand 'x' not found")), 404);
assert.equal(errorStatus({ code: '23505', message: 'duplicate key' }), 409);
assert.equal(errorStatus({ code: '42P01', message: 'relation "bills" does not exist' }), 500, 'a missing table is our fault');
assert.equal(errorStatus(new Error('Brand is in use'), 400), 400);

console.log('✅ shop-settings: contact details, low stock limit and status codes passed');
