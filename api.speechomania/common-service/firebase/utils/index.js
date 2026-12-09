import { ARGUMENT_ERROR, TOKEN_ERRORS, TOKEN_NAME } from '../constants/index.js'

export const isTokenProblem = (error) =>
  TOKEN_ERRORS.includes(error?.code) ||
  (error?.code === ARGUMENT_ERROR && String(error.message).includes(TOKEN_NAME))
