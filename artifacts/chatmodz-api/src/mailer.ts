import nodemailer, { type Transporter } from "nodemailer"

const DEFAULT_FROM = "Chatmodz <no-reply@chatmodz.com>"
const DEFAULT_APP_URL = "https://chatmodz.com"

export type MailSettings = {
  host: string
  port: number
  secure: boolean
  user: string
  pass: string
  from: string
  replyTo: string
  appUrl: string
}

export type MailResult = { sent: boolean; error?: string; skipped?: boolean }

export type MailMessage = {
  to: string
  subject: string
  html: string
  text: string
  replyTo?: string
}

const REQUIRED_KEYS = ["CHATMODZ_SMTP_HOST", "CHATMODZ_SMTP_USER", "CHATMODZ_SMTP_PASSWORD"]

const ENVIRONMENT_KEYS: Array<{ key: string; purpose: string }> = [
  { key: "CHATMODZ_SMTP_HOST", purpose: "Mail server host name, for example mail.chatmodz.com" },
  { key: "CHATMODZ_SMTP_PORT", purpose: "Server port. Use 465 for SSL or 587 for STARTTLS. Default 587" },
  { key: "CHATMODZ_SMTP_SECURE", purpose: "Set to true to connect with SSL. Default is true when the port is 465" },
  { key: "CHATMODZ_SMTP_USER", purpose: "Mailbox login, usually the full email address" },
  { key: "CHATMODZ_SMTP_PASSWORD", purpose: "Mailbox password from the mail admin panel" },
  { key: "CHATMODZ_MAIL_FROM", purpose: `Sender shown in the email. Default ${DEFAULT_FROM}` },
  { key: "CHATMODZ_MAIL_REPLY_TO", purpose: "Optional reply address for operator questions" },
  { key: "CHATMODZ_APP_URL", purpose: `Public site address used in email links. Default ${DEFAULT_APP_URL}` },
]

function envValue(key: string) {
  return String(process.env[key] || "").trim()
}

function firstLine(value: string) {
  return value.split("\n")[0].trim()
}

function cleanAppUrl(value: string) {
  const trimmed = value.trim() || DEFAULT_APP_URL
  return trimmed.replace(/\/+$/, "")
}

function maskAddress(value: string) {
  const [name, domain] = value.split("@")
  if (!domain) return value ? "••••" : ""
  const visible = name.slice(0, 2)
  return `${visible}${"•".repeat(Math.max(2, name.length - 2))}@${domain}`
}

export function mailSettings(): MailSettings | null {
  const host = envValue("CHATMODZ_SMTP_HOST")
  const user = envValue("CHATMODZ_SMTP_USER")
  const pass = String(process.env.CHATMODZ_SMTP_PASSWORD || "")
  if (!host || !user || !pass) return null
  const rawPort = Number(envValue("CHATMODZ_SMTP_PORT") || 587)
  const port = Number.isFinite(rawPort) && rawPort > 0 ? rawPort : 587
  const secureFlag = envValue("CHATMODZ_SMTP_SECURE").toLowerCase()
  const secure = secureFlag ? secureFlag === "true" || secureFlag === "1" : port === 465
  return {
    host,
    port,
    secure,
    user,
    pass,
    from: envValue("CHATMODZ_MAIL_FROM") || DEFAULT_FROM,
    replyTo: envValue("CHATMODZ_MAIL_REPLY_TO"),
    appUrl: cleanAppUrl(envValue("CHATMODZ_APP_URL")),
  }
}

export function mailerStatus() {
  const settings = mailSettings()
  return {
    configured: Boolean(settings),
    host: settings?.host || "",
    port: settings?.port ?? null,
    secure: settings?.secure ?? false,
    from: settings?.from || DEFAULT_FROM,
    replyTo: settings?.replyTo || "",
    mailbox: settings ? maskAddress(settings.user) : "",
    appUrl: settings?.appUrl || DEFAULT_APP_URL,
    missing: REQUIRED_KEYS.filter((key) => !String(process.env[key] || "").trim()),
    environmentKeys: ENVIRONMENT_KEYS,
  }
}

let cachedTransport: { key: string; transport: Transporter } | null = null

function transportFor(settings: MailSettings) {
  const key = [settings.host, settings.port, settings.secure, settings.user, settings.pass.length].join("|")
  if (cachedTransport?.key === key) return cachedTransport.transport
  const transport = nodemailer.createTransport({
    host: settings.host,
    port: settings.port,
    secure: settings.secure,
    auth: { user: settings.user, pass: settings.pass },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  })
  cachedTransport = { key, transport }
  return transport
}

export async function sendMail(message: MailMessage): Promise<MailResult> {
  const settings = mailSettings()
  if (!settings) return { sent: false, skipped: true, error: "Email is not configured. Add the SMTP environment variables first." }
  if (!message.to || !message.to.includes("@")) return { sent: false, error: "A valid recipient address is required." }
  try {
    await transportFor(settings).sendMail({
      from: settings.from,
      to: message.to,
      replyTo: message.replyTo || settings.replyTo || undefined,
      subject: message.subject,
      text: message.text,
      html: message.html,
    })
    return { sent: true }
  } catch (error) {
    const message_ = error instanceof Error ? firstLine(error.message) : "Unknown mail error"
    console.error("[Chatmodz] Email delivery failed:", message_)
    return { sent: false, error: message_ }
  }
}

export async function verifyMailer(): Promise<MailResult> {
  const settings = mailSettings()
  if (!settings) return { sent: false, error: "Email is not configured. Add the SMTP environment variables first." }
  try {
    await transportFor(settings).verify()
    return { sent: true }
  } catch (error) {
    const message = error instanceof Error ? firstLine(error.message) : "Unknown mail error"
    return { sent: false, error: message }
  }
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

function layout(appUrl: string, heading: string, paragraphs: string[], callToAction?: { label: string; url: string }, code?: string) {
  const body = paragraphs.map((text) => `<p style="margin:0 0 16px;font-size:15px;line-height:24px;color:#33415c">${escapeHtml(text)}</p>`).join("")
  const codeBlock = code
    ? `<div style="margin:0 0 20px;padding:16px 18px;background:#f4f6fa;border:1px dashed #c8d1de;border-radius:10px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:16px;letter-spacing:0.5px;color:#18263c;word-break:break-all">${escapeHtml(code)}</div>`
    : ""
  const button = callToAction
    ? `<a href="${escapeHtml(callToAction.url)}" style="display:inline-block;margin:0 0 20px;padding:12px 20px;background:#e8a33d;color:#18263c;font-weight:600;font-size:15px;text-decoration:none;border-radius:8px">${escapeHtml(callToAction.label)}</a>`
    : ""
  return `<!DOCTYPE html><html lang="en"><body style="margin:0;padding:24px;background:#eef1f6;font-family:Inter,Helvetica,Arial,sans-serif">
<div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #dfe4ec">
  <div style="padding:20px 24px;background:#18263c;color:#ffffff;font-size:17px;font-weight:600;letter-spacing:0.3px">chatmodz</div>
  <div style="padding:26px 24px">
    <h1 style="margin:0 0 16px;font-size:20px;line-height:28px;color:#18263c">${escapeHtml(heading)}</h1>
    ${body}${codeBlock}${button}
  </div>
  <div style="padding:16px 24px;background:#f7f9fc;border-top:1px solid #e5eaf2;font-size:12px;line-height:18px;color:#6b7891">
    This message came from Chatmodz. If you did not expect it, you can ignore it.
    <a href="${escapeHtml(appUrl)}" style="color:#6b7891">${escapeHtml(appUrl.replace(/^https?:\/\//, ""))}</a>
  </div>
</div></body></html>`
}

function plain(paragraphs: string[], code?: string, link?: string) {
  const lines = paragraphs.join("\n\n")
  if (code) return `${lines}\n\n${code}\n`
  if (link) return `${lines}\n\n${link}\n`
  return `${lines}\n`
}

export function applicationReceivedEmail(fullName: string, appUrl: string) {
  const paragraphs = [
    `Hello ${fullName},`,
    "We received your application to work as a Chatmodz operator. Our operations team will read your details.",
    "What happens next: a recruiter reads your application and replies within 2 working days. If your experience fits the next training group, we email you a one-time activation code.",
    "You will use the code to create your password. Then you open the training page.",
    "Training has four steps: read the safety rules, take a 60-second typing test at 40 words per minute or faster, answer 5 safety questions, and write 3 practice replies. A recruiter or administrator checks your practice replies within 1 working day.",
    "You need a laptop or desktop computer. Phones and tablets cannot be used, and a phone session is blocked.",
    "You do not need to do anything right now.",
  ]
  return {
    subject: "We received your Chatmodz application",
    html: layout(appUrl, "Your application is in", paragraphs),
    text: plain(paragraphs),
  }
}

export function applicationApprovedEmail(fullName: string, code: string, hours: number, appUrl: string) {
  const link = `${appUrl}/activate`
  const paragraphs = [
    `Hello ${fullName},`,
    "Your application is approved. You can now set your operator password.",
    `Use this one-time activation code within ${hours} hours. The code stops working after that.`,
    "Open the activation page, paste the code, and choose a password of at least 10 characters. After that you sign in with your email and the password you chose.",
    "Training comes next. You will read the operator rules, take a typing test (40 words per minute or faster), answer 5 safety questions, and write 3 practice replies. A recruiter or administrator reviews your practice replies within 1 working day and emails you the result.",
    "Use a laptop or desktop computer. Phones and tablets cannot be used, and a phone session is blocked.",
    "The code is private. Do not share it.",
  ]
  return {
    subject: "Your Chatmodz application is approved",
    html: layout(appUrl, "You are approved", paragraphs, { label: "Set your password", url: link }, code),
    text: plain(paragraphs, code, link),
  }
}

export function activationCodeIssuedEmail(fullName: string, code: string, hours: number, appUrl: string) {
  const link = `${appUrl}/activate`
  const paragraphs = [
    `Hello ${fullName},`,
    "Here is a new activation code for your Chatmodz operator account. Any earlier code no longer works.",
    `Use this code within ${hours} hours and choose a password of at least 10 characters.`,
    "You must use a laptop or desktop computer. Phones and tablets cannot be used, and a phone session is blocked.",
    "The code is private. Do not share it.",
  ]
  return {
    subject: "Your new Chatmodz activation code",
    html: layout(appUrl, "Your activation code", paragraphs, { label: "Set your password", url: link }, code),
    text: plain(paragraphs, code, link),
  }
}

export function applicationRejectedEmail(fullName: string, appUrl: string) {
  const paragraphs = [
    `Hello ${fullName},`,
    "Thank you for applying to Chatmodz. We are not moving your application forward at this time.",
    "This is not a judgment of your skills. We have a small number of training places and many applications.",
    "What you can do: apply again in 3 months, or apply now if you gain 6 months of customer support, community moderation, or live chat experience.",
    "Write to us on the reply address if you want one short reason for this decision. We reply within 5 working days.",
  ]
  return {
    subject: "About your Chatmodz application",
    html: layout(appUrl, "About your application", paragraphs),
    text: plain(paragraphs),
  }
}

export function trainingApprovedEmail(fullName: string, appUrl: string) {
  const link = `${appUrl}/login`
  const paragraphs = [
    `Hello ${fullName},`,
    "Your training is approved. Live conversations are now open on your account.",
    "Sign in on a laptop or desktop computer. Phones and tablets cannot be used, and a phone session is blocked.",
    "Work the queue: open a chat, lock it to you, write a fresh reply of at least 75 characters, and reply within 25 minutes. Keep every reply inside the rules you accepted.",
    "Earnings show in your account. Payments are processed monthly on the 10th.",
    "Stars (***) in a message replace a phone number, email address, link, or handle. Photos that may show contact details stay blocked. You can click Reveal photo, but only photos that are safe for you will open.",
  ]
  return {
    subject: "Your Chatmodz operator access is live",
    html: layout(appUrl, "Training approved", paragraphs, { label: "Open the operator desk", url: link }),
    text: plain(paragraphs, undefined, link),
  }
}

export function passwordResetEmail(fullName: string, token: string, minutes: number, appUrl: string) {
  const link = `${appUrl}/reset-password?token=${encodeURIComponent(token)}`
  const paragraphs = [
    `Hello ${fullName},`,
    "Use the button below to choose a new Chatmodz password.",
    `The link works once and stops working after ${minutes} minutes.`,
    "If you did not ask for this, ignore this email. Your password stays the same.",
  ]
  return {
    subject: "Reset your Chatmodz password",
    html: layout(appUrl, "Choose a new password", paragraphs, { label: "Set a new password", url: link }),
    text: plain(paragraphs, undefined, link),
  }
}

export function testEmail(appUrl: string) {
  const paragraphs = [
    "This is a test message from your Chatmodz control room.",
    "If you can read this, the mail settings work and operator emails will arrive.",
    `The site address used in email links is ${appUrl}.`,
  ]
  return {
    subject: "Chatmodz email test",
    html: layout(appUrl, "Email settings work", paragraphs),
    text: plain(paragraphs),
  }
}
