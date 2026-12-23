// The password rule and hashing, shared by sign-in and the seed scripts.
import bcrypt from 'bcryptjs'

const COST = 12

// bcrypt reads the first 72 bytes only, so longer passwords are refused.
export const isStrongPassword = value =>
  /^(?=.*[A-Za-z])(?=.*\d).{10,}$/.test(value) && Buffer.byteLength(value) <= 72

export const PASSWORD_RULE = 'Use 10 to 72 characters, with a letter and a number.'

export const hashPassword = password => bcrypt.hash(password, COST)

// Compared against when there is no account, so both answers take as long.
// Made on first use: hashing while loading would slow every script down.
let noAccount

export const passwordMatches = async (password, hash) =>
  bcrypt.compare(password, hash ?? await (noAccount ??= hashPassword('no-account-has-this-password')))
