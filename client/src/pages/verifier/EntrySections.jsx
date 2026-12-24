// One catalog entry, read only: in review and in Reference.
import { Badge, Evidence, Notice, Panel } from '../admin-workflow/workflowUi'
import { Field } from './verifierParts'

const careLabels = {
  planting: 'Planting', light: 'Light', water: 'Water', soil: 'Soil', maintenance: 'Care', pests: 'Pests',
  harvest: 'Harvest', leaves: 'Leaves', fruit: 'Fruit',
}

const cite = source => [source.title, source.author, source.year].filter(Boolean).join(' · ')

function Section({ id, title, entry, children }) {
  const links = Object.entries(entry.draft.evidence[id] ?? {})
  return (
    <Panel id={id} title={title} extra={entry.changed.includes(id) && <Badge tone="info">Changed</Badge>}>
      {children}
      {links.map(([sourceId, locator]) => {
        const source = entry.sources.find(item => item.id === sourceId)
        return source && <div key={sourceId}><Evidence>{[cite(source), locator].filter(Boolean).join(' · ')}</Evidence></div>
      })}
    </Panel>
  )
}

export default function EntrySections({ entry }) {
  const { draft } = entry
  const care = Object.entries(careLabels).filter(([key]) => draft[key])

  return (
    <>
      <Section id="safety" title="Safety" entry={entry}>
        <Field label="Toxic flag">{draft.toxic === null ? 'Not set' : draft.toxic ? 'On' : 'Off'}</Field>
        {draft.toxic && <><Notice tone="danger" title="Toxic plant · Safety first">{draft.warning}</Notice>
          <Field label="Toxic parts">{draft.toxicParts.join(', ')}</Field></>}
        <Field label="Cautions">{draft.cautions}</Field>
      </Section>
      <Section id="basic" title="Basic Information" entry={entry}>
        {entry.imageUrl && <img className="staff-profile-image" src={entry.imageUrl} alt={entry.name} />}
        {entry.imageUrl && <p className="staff-caption">{[draft.imageCredit, draft.imageLicense].filter(Boolean).join(' · ')}</p>}
        <Field label="English name">{draft.english}</Field>
        <Field label="Tagalog name">{draft.tagalog}</Field>
        <Field label="Scientific name">{draft.scientific}</Field>
        <Field label="Family">{draft.family}</Field>
        <Field label="Other local names">{draft.localNames}</Field>
        <Field label="Plant parts">{draft.plantParts.join(', ')}</Field>
      </Section>
      <Section id="overview" title="Overview" entry={entry}>
        <Field label="Brief summary">{draft.summary}</Field>
        <Field label="Description">{draft.description}</Field>
        <Field label="Habitat">{draft.habitat}</Field>
        <Field label="Season">{draft.season}</Field>
      </Section>
      <Section id="care" title="Growing and Care" entry={entry}>
        {care.length === 0 && <p>No care details submitted. This section is optional.</p>}
        {care.map(([key, name]) => <Field key={key} label={name}>{draft[key]}</Field>)}
      </Section>
      <Section id="uses" title="Reported Uses" entry={entry}>
        <Field label="Reported uses">{draft.reportedUses}</Field>
        <Field label="Preparation notes">{draft.toxic ? 'Not allowed for toxic plants.' : draft.preparationNotes}</Field>
      </Section>
      <Panel id="sources" title="Sources" extra={entry.changed.includes('sources') && <Badge tone="info">Changed</Badge>}>
        {entry.sources.length === 0 && <p>No sources linked.</p>}
        {entry.sources.map(source => <div className="verifier-admin-comment" key={source.id}>
          <strong>{source.title}</strong><p>{[source.author, source.year, source.type].filter(Boolean).join(' · ')}</p>
          {source.blocked && <div><Badge tone="warning">{source.blocked}</Badge></div>}
        </div>)}
      </Panel>
    </>
  )
}
