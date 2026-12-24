// Shared warning and note texts. A release copies them as they are when it is published.
import { AppSetting } from '../models/index.js'
import { audit, checkDocument, findOr404, saveNew } from './content.js'

const view = ({ _id, key, title, body, type, appliesTo, severity, updatedAt }) =>
  ({ id: String(_id), key, title, body, type, appliesTo: [...appliesTo], severity, updatedAt })

export async function listWarnings() {
  return { data: (await AppSetting.find().sort({ title: 1, _id: 1 })).map(view) }
}

async function saved(actor, warning, action, summary) {
  await audit(actor, action, 'setting', warning._id, `${warning.title}: ${summary}`)
  return view(warning)
}

export async function createWarning(actor, fields) {
  const warning = new AppSetting({ ...fields, updatedBy: actor._id })
  await saveNew(warning, 'key', fields.title, 'text')
  return saved(actor, warning, 'create', 'added')
}

export async function updateWarning(actor, id, fields) {
  const warning = await findOr404(AppSetting, id)
  warning.set({ ...fields, updatedBy: actor._id })
  await checkDocument(warning)
  await warning.save()
  return saved(actor, warning, 'update', 'edited')
}
