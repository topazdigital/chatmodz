// Reads the text inside a member image before an operator can see it.
// An ordinary photo passes. An image with a phone number, an email address, a
// link, or a document is hidden, because it can carry contact details.

import os from "node:os"
import path from "node:path"
import { containsPrivateDetails } from "./privacy.js"

type OcrWorker = {
  recognize: (image: Buffer) => Promise<{ data: { text?: string } }>
}

const OCR_TIMEOUT_MS = 25000

// Printed forms, cards, and payment slips almost always mean a contact detail.
const DOCUMENT_WORDS =
  /\b(?:passport|national\s*id|id\s*card|identity\s*card|licen[cs]e|driving\s*licen[cs]e|driver'?s?\s*licen[cs]e|birth\s*certificate|visa|registration\s*(?:no|number)|account\s*(?:no|number)|paybill|till\s*(?:no|number)|mpesa|swift|iban|invoice|receipt|insurance|policy\s*(?:no|number))\b/i

// Seven or more digits in a row, with optional spaces, dots, or dashes.
const DIGIT_RUN = /\d(?:[\s.\-]?\d){6,}/

// The reader often turns digits into look-alike letters: "0712 345 678" can come
// back as "Brld S45 675". Map those letters back before counting.
const LOOK_ALIKE_DIGITS: Record<string, string> = {
  O: "0", o: "0", Q: "0",
  l: "1", I: "1", i: "1", "|": "1",
  S: "5", s: "5",
  B: "8",
  Z: "2", z: "2",
  G: "6",
  T: "7",
}

function digitEvidence(value: string) {
  // Only apply the look-alike map when the reader already found real digits,
  // so a word such as "Hello" or "Solo" is not read as a number.
  if ((value.match(/\d/g) || []).length < 2) return false
  const text = value.replace(/[OoQlIi|SsBZzGT]/g, (character) => LOOK_ALIKE_DIGITS[character] || character)
  const digits = (text.match(/\d/g) || []).length
  const letters = (text.match(/[A-Za-z]/g) || []).length
  // A mostly numeric line is never a normal photo caption.
  return digits >= 6 && digits >= letters
}

let workerPromise: Promise<OcrWorker> | null = null

function ocrWorker() {
  if (!workerPromise) {
    workerPromise = (async () => {
      const { createWorker } = await import("tesseract.js")
      const cachePath = process.env.CHATMODZ_OCR_CACHE_DIR || path.join(os.tmpdir(), "chatmodz-ocr")
      return (await createWorker("eng", undefined, { cachePath })) as unknown as OcrWorker
    })().catch((error) => {
      workerPromise = null
      throw error
    })
  }
  return workerPromise
}

export function textShowsContactDetails(value: string) {
  const text = String(value || "").replace(/\s+/g, " ").trim()
  if (!text) return false
  if (containsPrivateDetails(text)) return true
  if (DOCUMENT_WORDS.test(text)) return true
  if (DIGIT_RUN.test(text)) return true
  return digitEvidence(text)
}

// True means hide the image. Any failure also hides it.
export async function imageShowsContactDetails(image: Buffer): Promise<boolean> {
  try {
    const worker = await ocrWorker()
    const timeout = new Promise<never>((_resolve, reject) => {
      setTimeout(() => reject(new Error("Text reading took too long")), OCR_TIMEOUT_MS)
    })
    const { data } = await Promise.race([worker.recognize(image), timeout])
    return textShowsContactDetails(String(data?.text || ""))
  } catch (error) {
    console.error("[Chatmodz] Image text check failed, image stays hidden:", error instanceof Error ? error.message : error)
    return true
  }
}
