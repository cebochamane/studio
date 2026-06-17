import { describe, it, expect, afterAll } from 'vitest'
import { assertGradeResponse } from './utils/assertGradeResponse'
import { ensureE2EConfigured, detectInternalImports, wrapFetchWithRecorder, writeE2EReport } from './utils/e2eGuard'

const cfg = ensureE2EConfigured()
if (!cfg.ok) {
  // Explicit skip with message so CI/runner sees reason
  // eslint-disable-next-line no-console
  console.error('E2E environment not configured:', cfg.missing)
  describe.skip('E2E Grade Tests', () => {
    it('skipped due to missing E2E config', () => {})
  })
} else {
  describe('E2E Grade Tests (isolated child)', () => {
    it('executes isolated child runner and validates external calls', async () => {
      const { spawnSync } = await import('child_process')
      const node = process.execPath
      const runner = `${process.cwd().replace(/\\/g, '/')}/tests/e2e/child/gradeRunner.js`
      const env = { ...process.env }

      const res = spawnSync(node, [runner], { env, encoding: 'utf-8', stdio: ['ignore', 'pipe', 'pipe'] })

      if (res.status === 0 && res.stdout) {
        let parsed = null
        try {
          parsed = JSON.parse(res.stdout.trim())
        } catch (e) {
          throw new Error('E2E child produced non-JSON output: ' + res.stdout + '\n' + res.stderr)
        }

        if (parsed.skipped) {
          // Explicit skip
          console.warn('E2E skipped by child:', parsed.reason)
          return
        }

        if (!parsed.success) {
          throw new Error('E2E child failed: ' + (parsed.error || JSON.stringify(parsed)))
        }

        const result = parsed.result
        // Ensure at least one real HTTP call occurred
        expect(result.realHttpCallCount > 0).toBe(true)

        // Validate contract if status 200
        if (result.status === 200 && typeof result.body === 'object') {
          assertGradeResponse(result.body)
        }

      } else {
        throw new Error('E2E child process failed: ' + res.stderr)
      }
    })
  })
}
