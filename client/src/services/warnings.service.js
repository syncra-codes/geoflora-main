// Shared warning and note texts, over the API.
const PATH = '/portal/admin/settings/warnings'
const TYPES = { toxicity: 'Toxicity', preparation: 'Preparation', general: 'General' }

const capital = text => text && text[0].toUpperCase() + text.slice(1)

const row = ({ id, title, body, type, appliesTo, severity }) => ({
  id,
  name: title,
  text: body,
  type: TYPES[type],
  detail: [appliesTo.join(', '), capital(severity)].filter(Boolean).join(' · ') || 'All plants',
})

export function createWarnings(api) {
  return {
    list: async () => (await api.request(PATH)).data.map(row),
    // The form only writes toxicity warnings.
    add: ({ name, text, parts, severity }) => api.request(PATH, {
      method: 'POST',
      body: {
        title: name.trim(),
        body: text.trim(),
        type: 'toxicity',
        appliesTo: [parts],
        severity: severity ? severity.toLowerCase() : undefined,
      },
    }),
  }
}
