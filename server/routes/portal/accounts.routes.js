// Staff accounts and credential requests, for Admins.
import { Router } from 'express'
import { z } from 'zod'
import { handle } from '../../middleware/error.middleware.js'
import { validate, validateQuery } from '../../middleware/validate.middleware.js'
import { STAFF_ROLES } from '../../models/shared.js'
import {
  changeAccount, createAccount, getAccount, listAccounts, resetPassword,
} from '../../services/account.service.js'
import { decideRequest, listRequests } from '../../services/credential.service.js'
import { objectId, paging, short } from './fields.js'

const accessLevel = z.enum(['read_write', 'read_only'])
const list = z.strictObject({
  q: short.optional(),
  role: z.enum(STAFF_ROLES).default('admin'),
  status: z.enum(['invited', 'active', 'disabled']).optional(),
  accessLevel: accessLevel.optional(),
  ...paging,
})
const create = z.strictObject({
  email: z.string().trim().max(254),
  displayName: z.string().trim().min(1).max(100),
  role: z.enum(STAFF_ROLES),
  accessLevel: accessLevel.optional(),
})
// A name is set once, when the account is made, so it is not here.
const change = z.strictObject({ accessLevel: accessLevel.optional(), status: z.enum(['active', 'disabled']).optional() })

export function accountRoutes(settings, mail) {
  const router = Router()

  router.get('/', validateQuery(list), handle(async (req, res) => {
    res.json(await listAccounts(req.auth.user, req.filters))
  }))
  router.post('/', validate(create), handle(async (req, res) => {
    res.status(201).json(await createAccount(req.auth.user, req.body, mail, settings))
  }))
  router.get('/:id', handle(async (req, res) => {
    res.json(await getAccount(req.auth.user, req.params.id))
  }))
  router.patch('/:id', validate(change), handle(async (req, res) => {
    res.json(await changeAccount(req.auth.user, req.params.id, req.body))
  }))
  router.post('/:id/reset-password', handle(async (req, res) => {
    res.json(await resetPassword(req.auth.user, req.params.id, mail, settings))
  }))

  return router
}

const requests = z.strictObject({
  status: z.enum(['pending', 'approved', 'returned']).default('pending'),
  userId: objectId.optional(),
  ...paging,
})
const decide = z.strictObject({
  decision: z.enum(['approve', 'return']),
  note: z.string().trim().max(500).optional(),
})

export function credentialRequestRoutes(mail) {
  const router = Router()

  router.get('/', validateQuery(requests), handle(async (req, res) => {
    res.json(await listRequests(req.filters))
  }))
  router.post('/:id/decide', validate(decide), handle(async (req, res) => {
    res.json(await decideRequest(req.auth.user, req.params.id, req.body, mail))
  }))

  return router
}
