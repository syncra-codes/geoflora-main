// Small pictures made on the spot, so no image files are kept in the repository.
import sharp from 'sharp'

const canvas = (width, height) =>
  sharp({ create: { width, height, channels: 3, background: { r: 40, g: 120, b: 60 } } })

export const png = (width = 60, height = 40) => canvas(width, height).png().toBuffer()
export const gif = () => canvas(20, 20).gif().toBuffer()
export const jpeg = (width = 1600, height = 900) => canvas(width, height).jpeg().toBuffer()

// A phone photo: camera, owner and the spot where it was taken (14.5 N, 120.5 E).
export const geotaggedJpeg = () => canvas(1600, 900)
  .jpeg()
  .withExif({
    IFD0: { Make: 'TestCam', Artist: 'Juan Dela Cruz' },
    IFD3: {
      GPSLatitudeRef: 'N', GPSLatitude: '14/1 30/1 0/1',
      GPSLongitudeRef: 'E', GPSLongitude: '120/1 30/1 0/1',
    },
  })
  .toBuffer()

// Stored sideways, with a note saying how to turn it.
export const sidewaysJpeg = () => canvas(800, 400).jpeg().withMetadata({ orientation: 6 }).toBuffer()

export const pdf = Buffer.from('%PDF-1.4\n1 0 obj << >> endobj\ntrailer << >>\n%%EOF\n')
export const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>')
