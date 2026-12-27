// Offline builds carry Base64 strings. The Pages loader supplies compressed
// byte arrays so the online game can start without parsing a giant script.
export function packedBytes(source) {
  if (source instanceof Uint8Array) return source;
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(source);
  return Uint8Array.from(atob(source), (c) => c.charCodeAt(0));
}
