// Account emails. Each is logged without its text, which can hold a temporary password.
import nodemailer from 'nodemailer'
import { Notification } from '../models/index.js'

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

// Returns a send function that never throws: the change it reports is already saved.
export function createMailer(settings) {
  const deliver = settings.deliverMail ?? createDelivery(settings)

  return async ({ type, to, subject, text, targetType, targetId }) => {
    const entry = await Notification.create({ type, recipientEmail: to, subject, targetType, targetId })
    try {
      await deliver({ to, subject, text })
      entry.set({ status: 'sent', sentAt: new Date() })
    } catch (error) {
      entry.set({ status: 'failed', lastError: error.message.slice(0, 300) })
    }
    entry.attempts = 1
    await entry.save()
    return entry.status
  }
}
