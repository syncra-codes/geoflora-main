// Reads an uploaded .xlsx or .csv into rows of text, held in memory and never written to disk.
import { parse } from 'csv-parse/sync'
import { readSheet } from 'read-excel-file/node'
import { AppError } from '../middleware/error.middleware.js'

const refused = message => new AppError(400, 'UNREADABLE_FILE', message)
const unreadable = () => refused('The file could not be read. Save it again as .xlsx or .csv.')
const tooLarge = (code, message) => new AppError(413, code, message)

// An .xlsx is a zip. Its directory says what is inside and how big that gets, before anything is unpacked.
function zipEntries(buffer) {
  const end = buffer.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]))
  if (end < 0) throw unreadable()
  const entries = []
  let at = buffer.readUInt32LE(end + 16)
  for (let left = buffer.readUInt16LE(end + 10); left > 0; left -= 1) {
    if (buffer.readUInt32LE(at) !== 0x02014b50) throw unreadable()
    const nameLength = buffer.readUInt16LE(at + 28)
    entries.push({ name: buffer.toString('utf8', at + 46, at + 46 + nameLength), size: buffer.readUInt32LE(at + 24) })
    at += 46 + nameLength + buffer.readUInt16LE(at + 30) + buffer.readUInt16LE(at + 32)
  }
  return entries
}

async function xlsxRows(buffer, { importMaxExpandedBytes }) {
  try {
    const entries = zipEntries(buffer)
    if (entries.some(({ name }) => /vbaProject\.bin$/i.test(name))) throw refused('Files with macros are not accepted.')
    if (entries.reduce((total, { size }) => total + size, 0) > importMaxExpandedBytes) {
      throw tooLarge('PAYLOAD_TOO_LARGE', 'The file is too large once unpacked.')
    }
    return await readSheet(buffer)
  } catch (error) {
    throw error instanceof AppError ? error : unreadable()
  }
}

function csvRows(buffer) {
  const text = buffer.toString('utf8')
  // GBIF's "CSV" download is separated by tabs, and does not use quotes.
  const tabs = text.split('\n', 1)[0].includes('\t')
  try {
    return parse(text, { bom: true, delimiter: tabs ? '\t' : ',', quote: tabs ? false : '"', relax_column_count: true })
  } catch {
    throw unreadable()
  }
}

const cellText = value => (value instanceof Date ? value.toISOString().slice(0, 10) : String(value ?? '').trim())

// Returns the headings and the rows under them, each with its line number in the file.
export async function readTable({ buffer, originalname }, settings) {
  const kind = /\.(xlsx|csv)$/i.exec(originalname)?.[1].toLowerCase()
  if (!kind) throw refused('Upload a .xlsx or .csv file.')
  const [header = [], ...body] = kind === 'csv' ? csvRows(buffer) : await xlsxRows(buffer, settings)

  const rows = body
    .map((cells, index) => ({ rowNumber: index + 2, cells: cells.map(cellText) }))
    .filter(({ cells }) => cells.some(Boolean))
  if (rows.length > settings.importMaxRows) {
    throw tooLarge('TOO_MANY_ROWS', `The file has more than ${settings.importMaxRows} rows. Split it up.`)
  }
  return { header: header.map(cellText), rows }
}
