// Words the Verifier's screens share.
export const DECIDED = {
  approved: 'Approved', changes_requested: 'Changes requested', rejected: 'Rejected', flagged: 'Flagged',
  kept_unverified: 'Kept unverified', name_decided: 'Name decided', deferred: 'Deferred',
}

// The state of an entry or map record as the Verifier meets it.
export const verifierStage = status => ({
  in_verifier_review: ['info', 'Awaiting verifier'],
  changes_requested: ['warning', 'With Admin'],
  approved: ['success', 'Approved'],
  published: ['success', 'Published'],
})[status] ?? ['neutral', status]
