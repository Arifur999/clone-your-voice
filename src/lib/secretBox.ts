import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

// Encrypts API keys before they are written to disk, so a copied data folder does not leak them.
// Format: base64(iv) . base64(auth tag) . base64(ciphertext)

const keyFrom = (secret: string) => createHash("sha256").update(secret).digest();

export const encryptSecret = (text: string, secret: string): string => {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyFrom(secret), iv);
  const encrypted = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), encrypted].map((part) => part.toString("base64")).join(".");
};

// Null when the text was changed or was encrypted with another secret.
export const decryptSecret = (box: string, secret: string): string | null => {
  try {
    const [iv = "", tag = "", encrypted = ""] = box.split(".");
    const decipher = createDecipheriv("aes-256-gcm", keyFrom(secret), Buffer.from(iv, "base64"), { authTagLength: 16 });
    decipher.setAuthTag(Buffer.from(tag, "base64"));
    return Buffer.concat([decipher.update(Buffer.from(encrypted, "base64")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
};
