// Use separate derived keys for the server bearer token and the encrypted snapshot.
const encoder = new TextEncoder();
const bytes = (n) => crypto.getRandomValues(new Uint8Array(n));
function encode(data) {
  let binary = "";
  for (let i = 0; i < data.length; i += 8192)
    binary += String.fromCharCode(...data.subarray(i, i + 8192));
  return btoa(binary)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}
function decode(text) {
  return Uint8Array.from(
    atob(text.replaceAll("-", "+").replaceAll("_", "/")),
    (v) => v.charCodeAt(0),
  );
}
export function createKey() {
  return "sm1_" + encode(bytes(32));
}
export async function unlock(value) {
  if (
    !/^sm1_[A-Za-z0-9_-]{43}$/.test(value) ||
    encode(decode(value.slice(4))) !== value.slice(4)
  )
    throw Error("Check your complete sign-in key.");
  const seed = await crypto.subtle.importKey(
    "raw",
    decode(value.slice(4)),
    "HKDF",
    false,
    ["deriveKey", "deriveBits"],
  );
  const context = (purpose) => ({
    name: "HKDF",
    hash: "SHA-256",
    salt: encoder.encode("SuiteMind v1"),
    info: encoder.encode(purpose),
  });
  const token = encode(
    new Uint8Array(
      await crypto.subtle.deriveBits(context("account"), seed, 256),
    ),
  );
  const key = await crypto.subtle.deriveKey(
    context("backup"),
    seed,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
  return { token, key };
}
export async function seal(key, value) {
  const iv = bytes(12);
  const data = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      key,
      encoder.encode(JSON.stringify(value)),
    ),
  );
  return encode(iv) + "." + encode(data);
}
export async function unseal(key, payload) {
  const [iv, data] = payload.split(".");
  const raw = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: decode(iv) },
    key,
    decode(data),
  );
  return JSON.parse(new TextDecoder().decode(raw));
}
