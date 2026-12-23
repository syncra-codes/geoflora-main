import { config } from '../../config/index.js'
import { isLocalMongoUri } from '../../config/db.js'

// Tests drop data, so they only ever run against a local database named *_test.
export const testUri = config.mongodbUri

if (!isLocalMongoUri(testUri) || !/_test(\?|$)/.test(testUri)) {
  throw new Error('Tests need MONGODB_URI_TEST to be a local database whose name ends with _test.')
}
