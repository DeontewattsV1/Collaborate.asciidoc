import { createHash } from "node:crypto";
import { RoomApiError } from "./errors.js";

// Private object storage for room attachments over the S3 API. Staging uses a
// Cloudflare R2 bucket (private by default, encrypted at rest by R2, HTTPS
// only); any S3-compatible private bucket works. There is no public URL:
// objects are only read back through readAttachment after a membership check.

export const MAX_FILE_BYTES = 25 * 1024 * 1024;
const PREFIX = "rooms";
const SEGMENT = /^[A-Za-z0-9_-]{1,64}$/;

export function sha256Hex(data) {
  return createHash("sha256").update(data).digest("hex");
}

export function objectKey(roomId, fileId) {
  if (!SEGMENT.test(String(roomId)) || !/^[0-9a-f]{32}$/.test(String(fileId))) {
    throw new RoomApiError(400, "invalid object key");
  }
  return `${PREFIX}/${roomId}/${fileId}`;
}

function integrityError() {
  return new RoomApiError(502, "attachment integrity check failed");
}

async function bodyBytes(body, limit) {
  if (!body) return Buffer.alloc(0);
  if (typeof body.transformToByteArray === "function") {
    const arr = await body.transformToByteArray();
    if (arr.length > limit) throw integrityError();
    return Buffer.from(arr);
  }
  const chunks = [];
  let total = 0;
  for await (const chunk of body) {
    total += chunk.length;
    if (total > limit) throw integrityError();
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

// commands lets tests inject fakes for PutObject/GetObject/DeleteObject.
export function createObjectStorage({ client, bucket, commands, serverSideEncryption } = {}) {
  if (!client || !bucket || !commands) throw new Error("object storage needs client, bucket and commands");
  const { PutObjectCommand, GetObjectCommand, DeleteObjectCommand } = commands;
  return {
    kind: "s3",
    bucket,
    async put({ roomId, fileId, data, sha256 }) {
      if (!Buffer.isBuffer(data) || data.length === 0 || data.length > MAX_FILE_BYTES) {
        throw new RoomApiError(400, "invalid file");
      }
      if (sha256Hex(data) !== sha256) throw integrityError();
      const key = objectKey(roomId, fileId);
      const input = {
        Bucket: bucket,
        Key: key,
        Body: data,
        ContentLength: data.length,
        ContentType: "application/octet-stream",
        ChecksumSHA256: Buffer.from(sha256, "hex").toString("base64"),
        Metadata: { sha256 },
      };
      // SSE-S3 is required for the optional AWS S3 path. R2 encrypts at rest
      // without this header, so it is only set when the caller asks for it.
      if (serverSideEncryption) input.ServerSideEncryption = serverSideEncryption;
      await client.send(new PutObjectCommand(input));
      return key;
    },
    async get({ roomId, key, sha256, size }) {
      if (!String(key).startsWith(`${PREFIX}/${roomId}/`)) throw integrityError();
      const res = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      const data = await bodyBytes(res.Body, MAX_FILE_BYTES);
      if (data.length !== size || sha256Hex(data) !== sha256) throw integrityError();
      return data;
    },
    async remove(key) {
      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
    },
  };
}

function r2ConfigFromEnv(env) {
  const endpoint = String(env.R2_ENDPOINT || "").trim();
  const bucket = String(env.R2_BUCKET || "").trim();
  const accessKeyId = String(env.R2_ACCESS_KEY_ID || "").trim();
  const secretAccessKey = String(env.R2_SECRET_ACCESS_KEY || "").trim();
  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) return null;
  if (!endpoint.startsWith("https://")) return null;
  return { provider: "r2", endpoint, bucket, accessKeyId, secretAccessKey };
}

function s3FlagEnabled(env) {
  return /^(1|true|yes)$/i.test(String(env.COLLAB_S3_UPLOADS || "").trim());
}

// Optional AWS S3: off unless COLLAB_S3_UPLOADS is an explicit truthy value
// and a bucket and region are set. A bucket name alone never enables uploads.
// Uses the default AWS credential chain (no access keys in env).
function s3ConfigFromEnv(env) {
  if (!s3FlagEnabled(env)) return null;
  const bucket = String(env.COLLAB_S3_BUCKET || "").trim();
  const region = String(env.AWS_DEFAULT_REGION || env.AWS_REGION || "").trim();
  if (!bucket || !region) return null;
  return { provider: "s3", bucket, region };
}

export function storageConfigFromEnv(env = process.env) {
  // Live path is private R2. AWS S3 is a gated fallback only.
  return r2ConfigFromEnv(env) || s3ConfigFromEnv(env);
}

// storageFromEnv returns null when no private bucket is configured; uploads
// then fail closed with 503 instead of falling back to any local or public store.
export async function storageFromEnv(env = process.env) {
  const cfg = storageConfigFromEnv(env);
  if (!cfg) return null;
  if (globalThis.__guildObjectStorage) return globalThis.__guildObjectStorage;
  const sdk = await import("@aws-sdk/client-s3");
  const client = cfg.provider === "s3"
    ? new sdk.S3Client({
      region: cfg.region,
      // We verify SHA-256 ourselves; avoid SDK default CRC checksums.
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
    })
    : new sdk.S3Client({
      region: "auto",
      endpoint: cfg.endpoint,
      credentials: { accessKeyId: cfg.accessKeyId, secretAccessKey: cfg.secretAccessKey },
      // We verify SHA-256 ourselves; avoid SDK default CRC checksums R2 may not echo.
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
    });
  globalThis.__guildObjectStorage = createObjectStorage({
    client,
    bucket: cfg.bucket,
    commands: sdk,
    serverSideEncryption: cfg.provider === "s3" ? "AES256" : undefined,
  });
  return globalThis.__guildObjectStorage;
}
