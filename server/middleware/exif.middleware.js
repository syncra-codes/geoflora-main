// Reads where a photo was taken, before the media service re-encodes it and drops that.
import exifr from 'exifr'

export async function readGps(req, _res, next) {
  try {
    const gps = req.file && await exifr.gps(req.file.buffer)
    if (Number.isFinite(gps?.latitude) && Number.isFinite(gps?.longitude)) {
      req.gps = { lat: gps.latitude, lng: gps.longitude }
    }
  } catch {
    // A photo without readable details simply has no location.
  }
  next()
}
