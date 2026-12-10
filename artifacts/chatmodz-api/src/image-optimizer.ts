// Shrinks every photo before it reaches the browser, so the queue and the
// message threads open fast. A photo that cannot be shrunk is sent unchanged.

import crypto from "node:crypto"

export type OptimizedImage = {
  body: Buffer
  contentType: string
  etag: string
}

const MAX_WIDTH = 1000
const MAX_HEIGHT = 1000
const WEBP_QUALITY = 72
const CACHE_ENTRIES = 300
const CACHE_BYTES = 96 * 1024 * 1024

const cache = new Map<string, OptimizedImage>()
let cacheBytes = 0

function etagFor(body: Buffer) {
  return `"${crypto.createHash("sha1").update(body).digest("hex").slice(0, 20)}"`
}

function remember(key: string, image: OptimizedImage) {
  const existing = cache.get(key)
  if (existing) {
    cacheBytes -= existing.body.length
    cache.delete(key)
  }
  cache.set(key, image)
  cacheBytes += image.body.length
  while (cache.size > CACHE_ENTRIES || cacheBytes > CACHE_BYTES) {
    const oldest = cache.keys().next().value
    if (!oldest || oldest === key) break
    cacheBytes -= cache.get(oldest)!.body.length
    cache.delete(oldest)
  }
}

export function cachedImage(key: string) {
  const image = cache.get(key)
  if (!image) return null
  // Refresh the order so busy photos stay in memory.
  cache.delete(key)
  cache.set(key, image)
  return image
}

export function etagMatches(header: string | string[] | undefined, etag: string) {
  const value = Array.isArray(header) ? header.join(",") : String(header || "")
  return value.split(",").some((part) => part.trim().replace(/^W\//, "") === etag)
}

export async function optimizeImage(input: Buffer, contentType: string, cacheKey: string): Promise<OptimizedImage> {
  const original: OptimizedImage = { body: input, contentType, etag: etagFor(input) }
  // Animated pictures and vector files would lose frames or sharpness.
  if (/gif|svg/i.test(contentType)) {
    remember(cacheKey, original)
    return original
  }
  try {
    const sharp = (await import("sharp")).default
    const body = await sharp(input, { failOn: "none" })
      .rotate()
      .resize({ width: MAX_WIDTH, height: MAX_HEIGHT, fit: "inside", withoutEnlargement: true })
      .webp({ quality: WEBP_QUALITY, effort: 4 })
      .toBuffer()
    const optimized: OptimizedImage = body.length < input.length
      ? { body, contentType: "image/webp", etag: etagFor(body) }
      : original
    remember(cacheKey, optimized)
    return optimized
  } catch (error) {
    console.error("[Chatmodz] Photo could not be shrunk, sending the original:", error instanceof Error ? error.message : error)
    remember(cacheKey, original)
    return original
  }
}
