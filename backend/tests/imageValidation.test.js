const assert = require('node:assert/strict');
const { test } = require('node:test');
const { detectImage } = require('../dist/utils/imageValidation.js');

test('image upload validation trusts bytes, not file names or MIME headers', () => {
  assert.deepEqual(
    detectImage(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10])),
    { extension: '.jpg', mime: 'image/jpeg' }
  );
  assert.deepEqual(
    detectImage(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
    { extension: '.png', mime: 'image/png' }
  );
  assert.deepEqual(
    detectImage(Buffer.concat([
      Buffer.from('RIFF'),
      Buffer.alloc(4),
      Buffer.from('WEBP')
    ])),
    { extension: '.webp', mime: 'image/webp' }
  );
  assert.equal(detectImage(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>')), null);
  assert.equal(detectImage(Buffer.from('<!doctype html><script>alert(1)</script>')), null);
});
