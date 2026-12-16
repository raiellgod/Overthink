export function assertPkceCrypto() {
  if (
    typeof globalThis.crypto?.getRandomValues !== 'function' ||
    typeof globalThis.crypto?.subtle?.digest !== 'function'
  ) {
    throw new Error('PKCE cryptography is unavailable.');
  }
}
