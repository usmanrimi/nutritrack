import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const generateContentMock = vi.fn()

vi.mock('@google/genai', () => ({
  GoogleGenAI: class MockGoogleGenAI {
    apiKey: string
    models = {
      generateContent: generateContentMock,
    }
    constructor(opts: { apiKey: string }) {
      this.apiKey = opts.apiKey
    }
  },
}))

import chatHandler, { DEFAULT_GEMINI_MODEL, NUTRI_TRACK_FAQ_SYSTEM_INSTRUCTION } from '../api/chat'

describe('POST /api/chat (Server-side Gemini FAQ Endpoint)', () => {
  let server: Server
  let baseUrl = ''
  const originalKey = process.env.GEMINI_API_KEY

  beforeAll(async () => {
    server = createServer((req, res) => {
      void chatHandler(req, res)
    })
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    const port = (server.address() as AddressInfo).port
    baseUrl = `http://127.0.0.1:${port}/api/chat`
  })

  afterAll(async () => {
    if (originalKey === undefined) delete process.env.GEMINI_API_KEY
    else process.env.GEMINI_API_KEY = originalKey
    await new Promise<void>((resolve) => server.close(() => resolve()))
  })

  beforeEach(() => {
    generateContentMock.mockReset()
  })

  it('rejects non-POST requests with 405', async () => {
    const res = await fetch(baseUrl, { method: 'GET' })
    expect(res.status).toBe(405)
  })

  it('returns 503 with a safe message when GEMINI_API_KEY is not configured', async () => {
    delete process.env.GEMINI_API_KEY
    const res = await fetch(baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'How does Nutri-Track work?' }),
    })
    expect(res.status).toBe(503)
    const body = await res.json()
    expect(body.error).toContain('not configured')
  })

  it('rejects empty or whitespace-only messages with 400', async () => {
    process.env.GEMINI_API_KEY = 'test-server-only-key'
    const res = await fetch(baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: '   ' }),
    })
    expect(res.status).toBe(400)
    expect(generateContentMock).not.toHaveBeenCalled()
  })

  it('rejects messages longer than 600 characters with 400', async () => {
    process.env.GEMINI_API_KEY = 'test-server-only-key'
    const res = await fetch(baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'a'.repeat(601) }),
    })
    expect(res.status).toBe(400)
    expect(generateContentMock).not.toHaveBeenCalled()
  })

  it('calls Gemini gemini-3.8-flash with grounded FAQ systemInstruction and returns reply', async () => {
    process.env.GEMINI_API_KEY = 'test-server-only-key'
    generateContentMock.mockResolvedValueOnce({
      text: 'Nutri-Track is developed by Goldfield Integrated Farms in Kano, Nigeria.',
    })

    const res = await fetch(baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'Who created Nutri-Track?',
        history: [{ role: 'user', text: 'Hello' }],
        language: 'en',
      }),
    })

    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.reply).toContain('Goldfield Integrated Farms')

    expect(generateContentMock).toHaveBeenCalledTimes(1)
    const callArg = generateContentMock.mock.calls[0][0]
    expect(callArg.model).toBe(DEFAULT_GEMINI_MODEL)
    expect(callArg.config.systemInstruction).toContain('Goldfield Integrated Farms')
    expect(callArg.config.systemInstruction).toContain('NEVER invent or guess prices')
    expect(NUTRI_TRACK_FAQ_SYSTEM_INSTRUCTION).toContain('not a medical diagnosis')
  })

  it('handles upstream Gemini provider errors safely with 502 without leaking details', async () => {
    process.env.GEMINI_API_KEY = 'super-secret-key-do-not-leak'
    generateContentMock.mockRejectedValueOnce(new Error('Upstream quota error super-secret-key-do-not-leak'))

    const res = await fetch(baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Is Nutri-Track free?' }),
    })

    expect(res.status).toBe(502)
    const raw = await res.text()
    expect(raw).not.toContain('super-secret-key-do-not-leak')
  })

  it('automatically falls back to a current Flash model when primary model returns 404', async () => {
    process.env.GEMINI_API_KEY = '"test-quoted-key"'
    const notFoundErr = Object.assign(new Error('Model not found'), { status: 404 })
    generateContentMock
      .mockRejectedValueOnce(notFoundErr)
      .mockResolvedValueOnce({ text: 'Fallback model answer.' })

    const res = await fetch(baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'How does growth tracking work?' }),
    })

    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.reply).toBe('Fallback model answer.')
    expect(generateContentMock).toHaveBeenCalledTimes(2)
    expect(generateContentMock.mock.calls[1][0].model).toBe('gemini-3.6-flash')
  })
})
