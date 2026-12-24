// What an item needs before it can be reviewed. The catalog list matches the plant editor's.

export const isUsableSource = source =>
  Boolean(source) && !source.geographicOnly && source.checkStatus !== 'problem_found'

const check = (field, message, passed) => ({ field, message, passed: Boolean(passed) })

// sources: the Source documents the plant links to.
export function catalogReadiness(plant, sources) {
  const byId = new Map(sources.map(source => [String(source._id), source]))
  const cited = section => plant.sourceLinks.some(
    link => link.section === section && isUsableSource(byId.get(String(link.sourceId))))

  const checks = [
    check('names', 'Add the English, Tagalog and scientific names and at least one plant part used.',
      plant.englishName && plant.tagalogName && plant.scientificName && plant.partsUsed.length),
    check('summary', 'Write a brief summary.', plant.summary),
    check('isToxic', 'Choose whether the plant is toxic.', typeof plant.isToxic === 'boolean'),
    check('overview', 'Complete the description and habitat.', plant.description && plant.habitat),
    check('sourceLinks', 'Link a usable source to both Basic information and Overview.',
      cited('basic') && cited('overview')),
  ]
  if (plant.isToxic) {
    checks.push(
      check('toxicParts', 'Select the toxic parts.', plant.toxicParts.length),
      check('safetySource', 'Link a usable safety source.', cited('safety')),
      check('toxicWarningText', 'Write the toxic warning.', plant.toxicWarningText),
      check('preparationNotes', 'Remove the preparation notes.', !plant.preparationNotes),
    )
  }
  const passed = checks.filter(item => item.passed).length
  return { checks, completeness: Math.round(passed / checks.length * 100) }
}

// plant: the record's catalog entry, or null. The model keeps the point and province in step.
export function recordReadiness(record, plant) {
  return {
    checks: [
      check('plantId', 'Choose a plant from the catalog.', plant),
      check('location', 'Set the exact location.', record.location?.coordinates?.length === 2 && record.provinceId),
      check('sourceLabel', 'Say where the record comes from.', record.sourceLabel),
      check('observationYear', 'Add the year it was observed.', record.observationYear),
      check('confidence', 'Choose how confident you are.', record.confidence),
    ],
  }
}
