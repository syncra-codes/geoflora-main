// Builds the smallest .xlsx a reader accepts, so the import tests need no spreadsheet writer.
import { crc32, deflateRawSync } from 'node:zlib'

const u16 = value => { const out = Buffer.alloc(2); out.writeUInt16LE(value); return out }
const u32 = value => { const out = Buffer.alloc(4); out.writeUInt32LE(value >>> 0); return out }

export function zip(files) {
  const locals = []
  const central = []
  let offset = 0
  for (const [path, content] of Object.entries(files)) {
    const name = Buffer.from(path)
    const data = Buffer.from(content)
    const packed = deflateRawSync(data)
    const sizes = [u32(crc32(data)), u32(packed.length), u32(data.length), u16(name.length), u16(0)]
    const local = Buffer.concat([u32(0x04034b50), u16(20), u16(0), u16(8), u32(0x210000), ...sizes, name, packed])
    central.push(Buffer.concat([u32(0x02014b50), u16(20), u16(20), u16(0), u16(8), u32(0x210000), ...sizes,
      u16(0), u16(0), u16(0), u32(0), u32(offset), name]))
    locals.push(local)
    offset += local.length
  }
  const directory = Buffer.concat(central)
  const count = central.length
  return Buffer.concat([...locals, directory,
    u32(0x06054b50), u16(0), u16(0), u16(count), u16(count), u32(directory.length), u32(offset), u16(0)])
}

const escape = text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const column = index => String.fromCharCode(65 + index)

function cell(value, ref) {
  if (value === undefined || value === null || value === '') return ''
  if (typeof value === 'number') return `<c r="${ref}"><v>${value}</v></c>`
  return `<c r="${ref}" t="inlineStr"><is><t>${escape(value)}</t></is></c>`
}

// rows: arrays of strings and numbers, the header first.
export function xlsx(rows, extraFiles = {}) {
  const data = rows.map((row, y) =>
    `<row r="${y + 1}">${row.map((value, x) => cell(value, `${column(x)}${y + 1}`)).join('')}</row>`).join('')
  const main = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
  const rels = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
  return zip({
    'xl/workbook.xml': `<workbook xmlns="${main}" xmlns:r="${rels}">`
      + '<sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels': '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
      + `<Relationship Id="rId1" Type="${rels}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
    'xl/worksheets/sheet1.xml': `<worksheet xmlns="${main}"><sheetData>${data}</sheetData></worksheet>`,
    ...extraFiles,
  })
}
