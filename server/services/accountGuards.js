// Who may create and change staff accounts. The account routes (BE-06) call these first.
import { AppError } from '../middleware/error.middleware.js'
import { User } from '../models/index.js'

const forbidden = message => new AppError(403, 'FORBIDDEN', message)

// An Admin who can still make changes.
const isWorkingAdmin = ({ role, status, accessLevel }) =>
  role === 'super_admin' && status === 'active' && accessLevel !== 'read_only'

export function assertCanCreateAccount(actor, role) {
  if (actor.role !== 'super_admin') throw forbidden('Only an Admin can manage accounts.')
  if (role === 'super_admin' && !actor.isOwner) throw forbidden('Only the Super Admin can manage Admin accounts.')
}

export async function assertCanChangeAccount(actor, target, changes) {
  assertCanCreateAccount(actor, target.role)
  if (changes.role) assertCanCreateAccount(actor, changes.role)

  const after = {
    role: changes.role ?? target.role,
    status: changes.status ?? target.status,
    accessLevel: changes.accessLevel ?? target.accessLevel,
  }
  if (target.isOwner && !isWorkingAdmin(after) && isWorkingAdmin(target)) {
    throw forbidden('The Super Admin account cannot be disabled, demoted or made read-only.')
  }
  const self = String(actor._id) === String(target._id)
  if (self && changes.displayName !== undefined && changes.displayName !== target.displayName) {
    // Their name is how the audit log records them.
    throw forbidden('Admins cannot change their own name.')
  }
  if (isWorkingAdmin(target) && !isWorkingAdmin(after)) {
    const others = await User.countDocuments({
      _id: { $ne: target._id }, role: 'super_admin', status: 'active', accessLevel: { $ne: 'read_only' },
    })
    if (!others) throw new AppError(409, 'LAST_SUPER_ADMIN', 'This is the last Admin who can make changes.')
  }
}
