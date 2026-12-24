// Sends emails and keeps the delivery log. A text is stored so a failed email can be sent again,
// except one holding a temporary password, which is kept nowhere.
import nodemailer from 'nodemailer'
import { AppError } from '../middleware/error.middleware.js'
import { Notification } from '../models/index.js'
import { findOr404 } from './content.js'

// Without a mail server, development shows the message on the console and production fails.
export function createDelivery({ nodeEnv, smtp }) {
  if (smtp.host) {
    const transport = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.port === 465,
      auth: smtp.user ? { user: smtp.user, pass: smtp.pass } : undefined,
      connectionTimeout: 10_000,
      socketTimeout: 20_000,
    })
    return ({ to, subject, text }) => transport.sendMail({ from: smtp.from, to, subject, text })
  }
  if (nodeEnv === 'production') {
    return async () => { throw new Error('Email is not set up.') }
  }
  return async ({ to, subject, text }) => {
    if (nodeEnv === 'development') console.log(`\n[email] To: ${to}\nSubject: ${subject}\n\n${text}\n`)
  }
}

// entry: read with its text, which is never sent back.
const view = entry => ({
  id: String(entry._id),
  type: entry.type,
  recipientEmail: entry.recipientEmail,
  subject: entry.subject,
  status: entry.status,
  attempts: entry.attempts,
  lastError: entry.lastError,
  targetType: entry.targetType,
  targetId: entry.targetId ? String(entry.targetId) : undefined,
  createdAt: entry.createdAt,
  sentAt: entry.sentAt,
  canRetry: entry.status === 'failed' && Boolean(entry.text),
})

export async function listNotifications({ status, type, targetId, page, limit }) {
  const filter = { ...(status && { status }), ...(type && { type }), ...(targetId && { targetId }) }
  const [entries, total] = await Promise.all([
    Notification.find(filter).select('+text').sort({ _id: -1 }).skip((page - 1) * limit).limit(limit),
    Notification.countDocuments(filter),
  ])
  return { data: entries.map(view), meta: { page, limit, total } }
}

export function createMailer(settings) {
  const deliver = settings.deliverMail ?? createDelivery(settings)

  // Records how it went and never throws: the change the email reports is already saved.
  async function attempt(entry, text) {
    try {
      await deliver({ to: entry.recipientEmail, subject: entry.subject, text })
      entry.set({ status: 'sent', sentAt: new Date(), lastError: undefined })
    } catch (error) {
      entry.set({ status: 'failed', lastError: error.message.slice(0, 300) })
    }
    await entry.save()
    return entry
  }

  // Sends what was queued and is now due.
  async function sendDue(now = new Date()) {
    for (;;) {
      // Taking it first means two sweeps at once cannot send it twice.
      const entry = await Notification.findOneAndUpdate(
        { status: 'queued', attempts: 0, sendAfter: { $lte: now } },
        { $inc: { attempts: 1 } },
        { returnDocument: 'after' },
      ).select('+text')
      if (!entry) return
      await attempt(entry, entry.text)
    }
  }

  return {
    // secret: the text holds a temporary password.
    async send({ type, to, subject, text, secret, targetType, targetId }) {
      const entry = await Notification.create(
        { type, recipientEmail: to, subject, targetType, targetId, attempts: 1, text: secret ? undefined : text })
      return (await attempt(entry, text)).status
    },

    // For later, sent by startSending. reviewId lets an undone decision take its email with it.
    async queue({ type, to, subject, text, targetType, targetId, reviewId, sendAfter }) {
      await Notification.create(
        { type, recipientEmail: to, subject, text, targetType, targetId, reviewId, sendAfter })
    },

    sendDue,

    // Run by the server process. What was waiting when it stopped goes out when it starts.
    startSending(everyMs = 10_000) {
      const sweep = () => sendDue().catch(error => console.error(`Queued emails not sent: ${error.message}`))
      sweep()
      return setInterval(sweep, everyMs).unref()
    },

    async retry(id) {
      await findOr404(Notification, id)
      const found = await Notification.findById(id).select('+text')
      if (found.status !== 'failed') throw new AppError(409, 'CONFLICT', 'Only a failed email can be sent again.')
      if (!found.text) {
        throw new AppError(409, 'NOT_RETRYABLE', 'Reset the password to send a new temporary one.')
      }
      const entry = await Notification.findOneAndUpdate(
        { _id: id, status: 'failed' },
        { status: 'queued', $inc: { attempts: 1 } },
        { returnDocument: 'after' },
      ).select('+text')
      if (!entry) throw new AppError(409, 'CONFLICT', 'This email is already being sent.')
      return view(await attempt(entry, entry.text))
    },
  }
}
