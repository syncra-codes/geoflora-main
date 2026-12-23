// Loads server/.env. Import this before anything that reads process.env.
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'

const serverEnv = fileURLToPath(new URL('../.env', import.meta.url))

// Variables already set in the shell win over the file.
dotenv.config({ path: process.env.DOTENV_CONFIG_PATH ?? serverEnv })
