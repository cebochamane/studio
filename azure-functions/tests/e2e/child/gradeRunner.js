#!/usr/bin/env node
const Module = require('module')
const path = require('path')
const https = require('https')

// Enforce module isolation: only allow loading modules from this folder or node_modules or builtin
const originalLoad = Module._load
const allowedRoots = [path.resolve(__dirname), path.resolve(process.cwd(), 'node_modules')]

Module._load = function (request, parent, isMain) {
  try {
    // Resolve filename for non-core modules
    const resolved = Module._resolveFilename(request, parent, isMain)
    // Core modules resolve to their name (e.g., 'fs') - allow
    if (resolved === request) {
      return originalLoad.apply(this, arguments)
    }
    const r = path.resolve(resolved)
    const allowed = allowedRoots.some((root) => r.startsWith(root))
    if (!allowed) {
      throw new Error('E2E VIOLATION: internal module imported into E2E runtime: ' + r)
    }
    return originalLoad.apply(this, arguments)
  } catch (err) {
    // If resolution fails, allow core modules to load via original loader
    if (err && err.code === 'MODULE_NOT_FOUND') {
      return originalLoad.apply(this, arguments)
    }
    throw err
  }
}

// Simple fetch wrapper using global fetch (Node 18+). Ensure only network calls increment counter.
let realHttpCallCount = 0
const calls = []

const AZURE_BASE = process.env.AZURE_FUNCTION_BASE_URL
const TEST_USER_JWT = process.env.TEST_USER_JWT

if (!AZURE_BASE) {
  console.error('E2E environment not configured')
  // Signal skip to parent via JSON
  console.log(JSON.stringify({ skipped: true, reason: 'E2E environment not configured' }))
  process.exit(0)
}

async function recordedFetch(url, opts) {
  // Only allow http/https URLs
  if (!/^https?:\/\//.test(url)) {
    throw new Error('E2E VIOLATION: non-HTTP url used: ' + url)
  }
  // Use global fetch if available
  if (typeof global.fetch !== 'function') {
    // minimal fallback using https for GET only
    return { status: 500, text: async () => 'no-fetch' }
  }
  const res = await global.fetch(url, opts)
  realHttpCallCount++
  try { calls.push({ url, method: opts && opts.method ? opts.method : 'GET', status: res.status }) } catch (e) {}
  return res
}

;(async () => {
  try {
    const result = { ok: false }
    const calcUrl = AZURE_BASE.replace(/\/$/, '') + '/grade/calculate'
    const headers = { 'Content-Type': 'application/json' }
    if (TEST_USER_JWT) headers['Authorization'] = `Bearer ${TEST_USER_JWT}`

    const res = await recordedFetch(calcUrl, { method: 'POST', headers, body: JSON.stringify({}) })
    const contentType = res.headers && res.headers.get ? res.headers.get('content-type') : ''
    let body = null
    if (contentType && contentType.includes('application/json')) {
      body = await res.json()
    } else {
      body = await res.text()
    }

    result.ok = res.status === 200
    result.status = res.status
    result.body = body

    // optional uploadOutline
    const upUrl = AZURE_BASE.replace(/\/$/, '') + '/grade/uploadOutline'
    try {
      const res2 = await recordedFetch(upUrl, { method: 'POST', headers, body: JSON.stringify({ outline: 'E2E runner' }) })
      result.uploadStatus = res2.status
    } catch (e) {
      result.uploadError = String(e)
    }

    result.realHttpCallCount = realHttpCallCount
    result.calls = calls

    console.log(JSON.stringify({ success: true, result }))
    process.exit(0)
  } catch (err) {
    console.error('E2E runner error', String(err))
    console.log(JSON.stringify({ success: false, error: String(err) }))
    process.exit(2)
  }
})()
