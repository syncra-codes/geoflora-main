// Takes one file from a form into memory, so an unchecked upload never touches the disk.
import multer from 'multer'
import { AppError } from './error.middleware.js'

export function receiveFile(field, settings, maxBytes = settings.mediaMaxBytes) {
  const single = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxBytes, files: 1, fields: 30, fieldSize: 100_000, parts: 40 },
  }).single(field)

  return (req, res, next) => single(req, res, error => {
    if (!error) return next()
    if (error.code === 'LIMIT_FILE_SIZE') return next(new AppError(413, 'PAYLOAD_TOO_LARGE', 'The file is too large.'))
    next(new AppError(400, 'BAD_UPLOAD', 'The upload could not be read.'))
  })
}
