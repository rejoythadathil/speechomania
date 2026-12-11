const RETRY_MS = [1000, 3000, 8000]
const retryable = (error) => !error.status || error.status === 409 || error.status >= 500

export async function withRetry(run, delays = RETRY_MS) {
  for (let tries = 0; ; tries += 1) {
    try {
      return await run()
    } catch (error) {
      if (tries >= delays.length || !retryable(error)) throw error
      await new Promise((resolve) => setTimeout(resolve, delays[tries]))
    }
  }
}
