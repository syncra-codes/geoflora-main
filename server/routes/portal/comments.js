// POST …/:id/comments, shared by the Admin and Verifier routes.
import { z } from 'zod'
import { handle } from '../../middleware/error.middleware.js'
import { validate } from '../../middleware/validate.middleware.js'
import { addComment } from '../../services/content.js'

const comment = z.strictObject({ body: z.string().trim().min(1).max(500) })

// read: throws when this person may not see the item.
export const postComment = (type, read) => [
  validate(comment),
  handle(async (req, res) => {
    await read(req.params.id)
    res.status(201).json(await addComment(req.auth.user, type, req.params.id, req.body.body))
  }),
]
