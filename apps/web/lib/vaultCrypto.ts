/**
 * Client-Side Zero-Knowledge Cryptographic Utilities for Finease Credential Vault
 * Powered by native Web Crypto API (AES-256-GCM & PBKDF2 with SHA-256).
 */

export const VAULT_SENTINEL = "FINEASE_VAULT_OK";

/**
 * Converts ArrayBuffer / Uint8Array to Base64 string
 */
export function bufferToBase64(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    const byte = bytes[i];
    if (byte !== undefined) {
      binary += String.fromCharCode(byte);
    }
  }
  return btoa(binary);
}

/**
 * Converts Base64 string to Uint8Array
 */
export function base64ToBuffer(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Generates cryptographically secure random Base64 salt (default 16 bytes)
 */
export function generateSalt(byteLength: number = 16): string {
  const array = new Uint8Array(byteLength);
  window.crypto.getRandomValues(array);
  return bufferToBase64(array);
}

/**
 * Generates cryptographically secure random Base64 IV (default 12 bytes for AES-GCM)
 */
export function generateIv(byteLength: number = 12): string {
  const array = new Uint8Array(byteLength);
  window.crypto.getRandomValues(array);
  return bufferToBase64(array);
}

/**
 * Derives an AES-GCM 256-bit CryptoKey from a Master Password and Salt using PBKDF2
 */
export async function deriveVaultKey(
  masterPassword: string,
  saltBase64: string,
): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const salt = base64ToBuffer(saltBase64);

  // Import raw password into key material
  const passwordKey = await window.crypto.subtle.importKey(
    "raw",
    enc.encode(masterPassword),
    "PBKDF2",
    false,
    ["deriveKey"],
  );

  // Derive AES-GCM 256-bit key
  return window.crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: salt as BufferSource,
      iterations: 100000,
      hash: "SHA-256",
    },
    passwordKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

/**
 * Encrypts UTF-8 plain text using AES-256-GCM with a specified IV
 * Returns Base64 ciphertext
 */
export async function encryptText(
  plainText: string,
  key: CryptoKey,
  ivBase64: string,
): Promise<string> {
  if (!plainText) return "";
  const enc = new TextEncoder();
  const iv = base64ToBuffer(ivBase64);

  const encryptedBuffer = await window.crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv: iv as BufferSource,
    },
    key,
    enc.encode(plainText),
  );

  return bufferToBase64(encryptedBuffer);
}

/**
 * Decrypts Base64 ciphertext using AES-256-GCM with the specified IV
 * Returns decrypted UTF-8 plain text string
 */
export async function decryptText(
  cipherTextBase64: string,
  key: CryptoKey,
  ivBase64: string,
): Promise<string> {
  if (!cipherTextBase64) return "";
  try {
    const dec = new TextDecoder();
    const iv = base64ToBuffer(ivBase64);
    const cipherBuffer = base64ToBuffer(cipherTextBase64);

    const decryptedBuffer = await window.crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        iv: iv as BufferSource,
      },
      key,
      cipherBuffer as BufferSource,
    );

    return dec.decode(decryptedBuffer);
  } catch (error) {
    console.error("Decryption failed:", error);
    throw new Error("Failed to decrypt: invalid key or corrupted data");
  }
}

export interface VaultSecrets {
  username: string;
  password: string;
  notes: string;
}

interface EncryptedSecrets {
  encryptedUsername: string;
  encryptedPassword: string;
  notes: string;
  iv: string;
}

const SEPARATE_IV_PREFIX = "v2:";

/**
 * Encrypts an item's fields, each with its own IV. AES-GCM loses its protection
 * when two values share a key and an IV. All three IVs travel in the one `iv`
 * field: "v2:<username>.<password>.<notes>".
 */
export async function encryptSecrets(
  secrets: VaultSecrets,
  key: CryptoKey,
): Promise<EncryptedSecrets> {
  const ivs = [generateIv(), generateIv(), generateIv()] as const;
  const [encryptedUsername, encryptedPassword, notes] = await Promise.all([
    encryptText(secrets.username, key, ivs[0]),
    encryptText(secrets.password, key, ivs[1]),
    encryptText(secrets.notes, key, ivs[2]),
  ]);
  return {
    encryptedUsername,
    encryptedPassword,
    notes,
    iv: SEPARATE_IV_PREFIX + ivs.join("."),
  };
}

/** Reads items in the current format and older ones that share a single IV. */
export async function decryptSecrets(
  item: Omit<EncryptedSecrets, "notes"> & { notes?: string },
  key: CryptoKey,
): Promise<VaultSecrets> {
  const ivs = item.iv.startsWith(SEPARATE_IV_PREFIX)
    ? item.iv.slice(SEPARATE_IV_PREFIX.length).split(".")
    : [item.iv, item.iv, item.iv];
  const [username, password, notes] = await Promise.all([
    decryptText(item.encryptedUsername, key, ivs[0] ?? ""),
    decryptText(item.encryptedPassword, key, ivs[1] ?? ""),
    decryptText(item.notes ?? "", key, ivs[2] ?? ""),
  ]);
  return { username, password, notes };
}

/**
 * Initializes setup for a new vault:
 * Generates salt, derives key, and encrypts sentinel token for validation.
 */
export async function setupNewVault(masterPassword: string): Promise<{
  vaultSalt: string;
  passwordVerifier: string;
  verifierIv: string;
  key: CryptoKey;
}> {
  const vaultSalt = generateSalt(16);
  const verifierIv = generateIv(12);
  const key = await deriveVaultKey(masterPassword, vaultSalt);
  const passwordVerifier = await encryptText(VAULT_SENTINEL, key, verifierIv);

  return {
    vaultSalt,
    passwordVerifier,
    verifierIv,
    key,
  };
}

/**
 * Verifies if the provided Master Password can decrypt the stored verifier.
 * Returns the derived CryptoKey on success, or null on incorrect password.
 */
export async function verifyMasterPassword(
  masterPassword: string,
  vaultSalt: string,
  passwordVerifier: string,
  verifierIv: string,
): Promise<CryptoKey | null> {
  try {
    const key = await deriveVaultKey(masterPassword, vaultSalt);
    const decrypted = await decryptText(passwordVerifier, key, verifierIv);
    if (decrypted === VAULT_SENTINEL) {
      return key;
    }
    return null;
  } catch {
    return null;
  }
}

/** Unbiased secure random whole number from 0 up to (not including) `max`. */
function randomInt(max: number): number {
  const limit = Math.floor(0x100000000 / max) * max;
  const buffer = new Uint32Array(1);
  let value: number;
  do {
    window.crypto.getRandomValues(buffer);
    value = buffer[0] ?? 0;
  } while (value >= limit);
  return value % max;
}

const pickChar = (chars: string): string =>
  chars.charAt(randomInt(chars.length));

/**
 * Generates a strong, random password with custom criteria
 */
export function generateSecurePassword(
  options: {
    length?: number;
    uppercase?: boolean;
    lowercase?: boolean;
    numbers?: boolean;
    symbols?: boolean;
  } = {},
): string {
  const {
    length = 16,
    uppercase = true,
    lowercase = true,
    numbers = true,
    symbols = true,
  } = options;

  const upperChars = "ABCDEFGHJKLMNPQRSTUVWXYZ"; // exclude I, O for readability
  const lowerChars = "abcdefghijkmnopqrstuvwxyz"; // exclude l for readability
  const numberChars = "23456789"; // exclude 0, 1 for readability
  const symbolChars = "!@#$%^&*()-_=+[]{}";

  const pools = [
    uppercase && upperChars,
    lowercase && lowerChars,
    numbers && numberChars,
    symbols && symbolChars,
  ].filter((pool): pool is string => !!pool);
  if (pools.length === 0) pools.push(lowerChars + numberChars);

  // One character of every chosen kind, then fill from all of them.
  const allChars = pools.join("");
  const result = pools.map(pickChar);
  while (result.length < length) result.push(pickChar(allChars));

  // Fisher-Yates shuffle, so the guaranteed characters are not always first.
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result.join("");
}
