import mongoose from 'mongoose'
import * as models from '../../models/index.js'
import { disconnectDb, freshDb, newId } from '../setup/db.js'

const { AuditLog, Comment, NameIssue, Notification, Review } = models

beforeAll(freshDb)
afterAll(disconnectDb)

const target = { targetType: 'plant', targetId: newId() }

test('every collection in the plan has a model', () => {
  expect(Object.values(models).map(model => model.modelName).sort()).toEqual([
    'AppSetting', 'AuditLog', 'Comment', 'CredentialRequest', 'ImportBatch', 'NameIssue', 'Notification', 'Plant',
    'Province', 'Record', 'Release', 'ReleaseItem', 'Review', 'SavedPlant', 'Session', 'Sighting', 'Source', 'User',
  ])
  expect(Object.keys(mongoose.models)).toHaveLength(18)
})

test('reviews and comments are limited', async () => {
  const review = { ...target, reviewerId: newId(), reviewerRole: 'admin', decision: 'approved', previousStatus: 'in_verifier_review' }
  await expect(new Review(review).validate()).resolves.toBeUndefined()
  await expect(new Review({ ...review, decision: 'ok' }).validate()).rejects.toThrow('decision')
  await expect(new Review({ ...review, checklist: [true, true, true, true, true] }).validate()).rejects.toThrow('checklist')
  await expect(new Comment({ ...target, authorId: newId(), authorRole: 'admin', body: 'x'.repeat(501) }).validate())
    .rejects.toThrow('body')
})

describe('the audit log', () => {
  const entry = { actorId: newId(), actorName: 'Owner', actorRole: 'super_admin', action: 'plant.submit', ...target, summary: 'Sent for review' }

  test.each([
    ['updateOne', log => AuditLog.updateOne({ _id: log._id }, { summary: 'x' })],
    ['updateMany', () => AuditLog.updateMany({}, { summary: 'x' })],
    ['findByIdAndUpdate', log => AuditLog.findByIdAndUpdate(log._id, { summary: 'x' })],
    ['replaceOne', log => AuditLog.replaceOne({ _id: log._id }, entry)],
    ['deleteOne', log => AuditLog.deleteOne({ _id: log._id })],
    ['deleteMany', () => AuditLog.deleteMany({})],
    ['findByIdAndDelete', log => AuditLog.findByIdAndDelete(log._id)],
    ['document.deleteOne', log => log.deleteOne()],
    ['save', log => { log.summary = 'x'; return log.save() }],
  ])('refuses %s', async (_name, change) => {
    const log = await AuditLog.create(entry)
    await expect(change(log)).rejects.toThrow('append-only')
    expect((await AuditLog.findById(log._id)).summary).toBe('Sent for review')
  })

  test('refuses secrets in its details', async () => {
    await expect(new AuditLog({ ...entry, metadata: { after: { passwordHash: 'x' } } }).validate()).rejects.toThrow('metadata')
    await expect(new AuditLog({ ...entry, metadata: { after: { status: 'draft' } } }).validate()).resolves.toBeUndefined()
  })
})

test('an email starts queued with no attempts', async () => {
  const sent = await Notification.create({ type: 'invite', recipientEmail: 'A@Example.test', subject: 'Welcome' })
  expect(sent).toMatchObject({ status: 'queued', attempts: 0, recipientEmail: 'a@example.test' })
})

test('a name question is only decided by a real decision', async () => {
  const issue = { datasetRow: 8, label: 'Lagundi', question: 'Which species?' }
  const decided = option => ({ ...issue, status: 'decided', decision: { option, reviewerId: newId() } })

  await expect(new NameIssue(issue).validate()).resolves.toBeUndefined()
  await expect(new NameIssue({ ...issue, status: 'decided' }).validate()).rejects.toThrow('status')
  await expect(new NameIssue(decided('cannot_decide')).validate()).rejects.toThrow('status')
  await expect(new NameIssue(decided('keep')).validate()).resolves.toBeUndefined()
})
