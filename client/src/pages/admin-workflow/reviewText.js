// Words both review screens use.
const notices = {
  draft: ['info', 'Draft', 'It has not been submitted for review.'],
  changes_requested: ['warning', 'Returned with notes', 'It comes back here when it is resubmitted.'],
  in_verifier_review: ['info', 'With the Verifier', 'It cannot be changed until the Verifier decides.'],
  approved: ['success', 'Verifier approved', 'It waits for the next release.'],
  published: ['success', 'Published', 'It is part of the live release.'],
}
export const statusNotice = status => notices[status]

export const when = value => new Date(value).toLocaleString()

export const sightingTone = {
  submitted: 'warning', returned: 'warning', in_verifier_review: 'info', approved: 'success', kept_unverified: 'neutral', rejected: 'danger',
}
