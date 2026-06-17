import fs from 'fs'
import path from 'path'

const requiredEnv = ['AZURE_FUNCTION_BASE_URL', 'AI_ENGINE_BASE_URL', 'DATABASE_URL']

export function ensureE2EConfigured(): { ok: boolean; missing?: string[] } {
  const missing = requiredEnv.filter((k) => !process.env[k])
  return { ok: missing.length === 0, missing: missing.length ? missing : undefined }
}

export function detectInternalImports(): void {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const req = require as any
    const cache = req && req.cache ? Object.keys(req.cache) : []
    const bad = cache.find((p: string) => /[\\/]src[\\/]functions[\\/]|[\\/]shared[\\/]|handler/.test(p))
    if (bad) {
      throw new Error('E2E test is incorrectly using internal imports: ' + bad)
    }
  } catch (err) {
    // If require/cache isn't available, best-effort only
  }
}

let callRecord: { url: string; method: string; status?: number }[] = []
let originalFetch: typeof fetch | undefined

export function wrapFetchWithRecorder(): void {
  if (typeof (globalThis as any).fetch !== 'function') {
    throw new Error('E2E test requires global fetch to be available for real HTTP calls')
  }

  if (originalFetch) return
  originalFetch = (globalThis as any).fetch

  // @ts-ignore
  globalThis.fetch = async function (input: RequestInfo, init?: RequestInit) {
    const method = (init && init.method) || 'GET'
    const url = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input)
    const res = await originalFetch!(input, init)
    try {
      callRecord.push({ url, method, status: (res && (res as any).status) || 0 })
    } catch (e) {
      callRecord.push({ url, method })
    }
    return res
  }
}

export function getE2EReport() {
  return { calls: callRecord.slice(), count: callRecord.length }
}

export function writeE2EReport(dest?: string) {
  const out = dest || path.join(process.cwd(), 'tests', 'e2e', 'e2e_call_report.json')
  try {
    fs.mkdirSync(path.dirname(out), { recursive: true })
    fs.writeFileSync(out, JSON.stringify(getE2EReport(), null, 2), 'utf-8')
  } catch (e) {
    // ignore write errors
  }
}
