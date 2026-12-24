// Request fields that several portal routes accept.
import { z } from 'zod'

export const objectId = z.string().regex(/^[a-f\d]{24}$/i)
export const short = z.string().trim().max(200)
export const long = z.string().trim().max(5000)
export const flag = z.enum(['true', 'false']).transform(value => value === 'true')

export const paging = {
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
}

// The workflow checks the number of ticks and the length of the text, with messages the screens can show.
export const decisionFields = {
  checks: z.array(z.boolean()).max(4).optional(),
  reason: z.string().max(2000).optional(),
  comment: z.string().max(2000).optional(),
}
