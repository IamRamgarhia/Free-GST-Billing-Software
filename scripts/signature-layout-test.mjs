import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';

let server, SignatureImages, SIGN_LAYOUTS;

before(async () => {
  server = await createServer({ configFile: false, plugins: [react()], optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true } });
  ({ default: SignatureImages, SIGN_LAYOUTS } = await server.ssrLoadModule('/src/components/SignatureImages.jsx'));
});

after(async () => {
  await server?.close();
});

test('signature-over-stamp layout overlays both images in the correct order', () => {
  assert.ok(SIGN_LAYOUTS.some(({ value }) => value === 'sign-over'));
  const outer = SignatureImages({ sigImg: 'signature.png', stampImg: 'stamp.png', layout: 'sign-over', align: 'right', sigHeight: 40, stampHeight: 80 });
  assert.equal(outer.props.style.justifyContent, 'flex-end');
  const overlay = outer.props.children;
  assert.equal(overlay.props.style.display, 'grid');
  const [stamp, signature] = overlay.props.children;
  assert.equal(stamp.props.src, 'stamp.png');
  assert.equal(signature.props.src, 'signature.png');
  assert.equal(stamp.props.style.gridArea, signature.props.style.gridArea);
  assert.equal(stamp.props.style.maxHeight, '80px');
  assert.equal(signature.props.style.maxHeight, '40px');
});

test('the overlap layout still shows a single available image', () => {
  for (const [sigImg, stampImg, expected] of [['signature.png', null, 'Signature'], [null, 'stamp.png', 'Stamp']]) {
    const result = SignatureImages({ sigImg, stampImg, layout: 'sign-over' });
    const images = result.props.children.filter(Boolean);
    assert.equal(images.length, 1);
    assert.equal(images[0].props.alt, expected);
  }
  assert.equal(SignatureImages({ layout: 'sign-over' }), null);
});

test('existing layouts retain their behavior', () => {
  const props = { sigImg: 'signature.png', stampImg: 'stamp.png' };
  assert.equal(SignatureImages(props).props.style.display, 'flex');
  assert.equal(SignatureImages({ ...props, layout: 'stack' }).props.style.flexDirection, 'column');
  const over = SignatureImages({ ...props, layout: 'over' }).props.children.props.children;
  assert.equal(over[0].props.alt, 'Signature');
  assert.equal(over[1].props.alt, 'Stamp');
  assert.equal(over[1].props.style.position, 'absolute');
});
