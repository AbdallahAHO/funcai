import { fileURLToPath } from 'node:url';
import { requireOptionalPeer } from '@/trace/optional-peer';

const INSTALL_HINT = 'Install it: pnpm add some-peer';
const brokenPeer = fileURLToPath(new URL('./fixtures/broken-peer.cjs', import.meta.url));

describe('requireOptionalPeer', () => {
  it('returns the module when the peer is installed', () => {
    const peer = requireOptionalPeer<{ sep: string }>('node:path', INSTALL_HINT);

    expect(peer.sep).toBeTypeOf('string');
  });

  it('turns a missing peer into the install hint and keeps the original error as the cause', () => {
    const load = () => requireOptionalPeer('funcai-peer-that-is-not-installed', INSTALL_HINT);

    expect(load).toThrow(INSTALL_HINT);
    expect(captureError(load).cause).toMatchObject({ code: 'MODULE_NOT_FOUND' });
  });

  it('rethrows an error raised while the peer loads, unchanged', () => {
    const load = () => requireOptionalPeer(brokenPeer, INSTALL_HINT);

    expect(load).toThrow(TypeError);
    expect(load).toThrow('peer failed while loading');
  });
});

function captureError(run: () => unknown): Error {
  try {
    run();
  } catch (error) {
    return error as Error;
  }
  throw new Error('Expected the call to throw');
}
