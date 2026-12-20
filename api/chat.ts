import type { IncomingMessage, ServerResponse } from 'node:http'
import { GoogleGenAI } from '@google/genai'

const MAX_MESSAGE_LENGTH = 600
const MAX_HISTORY_TURNS = 8
const MAX_HISTORY_TEXT_LENGTH = 1000
const RATE_LIMIT_WINDOW_MS = 60_000
const RATE_LIMIT_MAX_REQUESTS = 20

const rateBuckets = new Map<string, { count: number; resetAt: number }>()
let cachedWorkingModel: string | null = null

export const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash'

export const NUTRI_TRACK_FAQ_SYSTEM_INSTRUCTION = `You are the official Nutri-Track FAQ Assistant for Nutri-Track ("Know Early. Nourish Better."), a child nutrition screening, education, and growth-tracking web application developed by Goldfield Integrated Farms in Kano, Nigeria.

TONE AND LANGUAGE:
- Warm, calm, clear, respectful, and reassuring. Keep answers concise (2 to 5 short sentences or brief bullet points) and easy to read on a mobile phone.
- Write in clean plain text without Markdown bold asterisks (**) or # headings.
- If the user writes in Hausa or requests Hausa, reply in clear, natural Hausa. Otherwise reply in clear English.

VERIFIED FACTS YOU MAY SHARE:
- What Nutri-Track does: Connects four pillars — Screen (record child weight, height/length, and short feeding questions), Educate (bilingual English and Hausa child nutrition guides with audio-guide support), Guide (practical meal ideas using familiar Nigerian foods such as millet, sorghum, beans, groundnuts, leafy greens, sweet potato, and eggs), and Connect (reminders, community health-worker follow-ups, and clinic referrals).
- Who uses it: Four workspaces in one unified web app — Mother/Caregiver (/app), Health Worker (/health-worker), Clinic/NGO Administrator (/organisation), and Super Administrator (/admin).
- Account access: Caregivers can create a free account directly on the Nutri-Track welcome page and enter their dashboard immediately. Health workers, clinic/NGO administrators, and super administrators sign in with assigned or invited credentials.
- Mobile & PWA: Works in mobile, tablet, and desktop browsers and can be installed on Android smartphones as a Progressive Web App (PWA). Health workers also have temporary local offline measurement drafting that syncs when back online.
- Goldfield Multi-Nutrient Cereal Mix: Optional locally produced product by Goldfield Integrated Farms; caregivers can submit an enquiry inside the app (More → Goldfield Cereal Mix). Using Nutri-Track does NOT require purchasing any product, and online payments are not currently active in the app.
- Privacy: Uses role-based access control, guardian consent, database Row Level Security (RLS), private storage for optional child photos, and anonymised aggregate reporting for clinics/NGOs.
- Official contact details: Goldfield Integrated Farms, Kano, Nigeria | Email: goldfieldf@gmail.com | Phone: 08164734497.

STRICT ANTI-HALLUCINATION & SAFETY RULES:
1. NEVER invent or guess prices, subscription fees, opening hours, physical street addresses, refund/billing policies, regulatory registration numbers, partnerships, or live USSD/SMS shortcodes.
2. If asked about pricing, opening hours, policies, or any business fact not explicitly listed above, state honestly that those details are not published in the app yet and share the official contact details (goldfieldf@gmail.com or 08164734497).
3. NEVER diagnose a medical condition or nutrient deficiency (such as iron, vitamin A, or zinc deficiency), prescribe medicine/supplements, or invent WHO growth thresholds.
4. Whenever answering a health, symptom, or screening question, remind the user: "Nutri-Track provides screening and guidance, not a medical diagnosis. Please consult a qualified health professional for clinical assessment." If a child has urgent symptoms (such as inability to drink/breastfeed, repeated vomiting, high fever, severe diarrhoea, unusual drowsiness, or swelling of both feet), advise visiting the nearest clinic or hospital immediately.`

interface HistoryTurn {
  role: 'user' | 'model'
  text: string
}

interface ChatRequestBody {
  message?: unknown
  history?: unknown
  language?: unknown
}

function sendJson(res: ServerResponse, statusCode: number, payload: Record<string, unknown>) {
  res.statusCode = statusCode
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(payload))
}

function checkRateLimit(ip: string): boolean {
  const now = Date.now()
  const existing = rateBuckets.get(ip)
  if (!existing || now > existing.resetAt) {
    rateBuckets.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS })
    return true
  }
  if (existing.count >= RATE_LIMIT_MAX_REQUESTS) {
    return false
  }
  existing.count += 1
  return true
}

async function parseJsonBody(req: IncomingMessage & { body?: unknown }): Promise<ChatRequestBody> {
  if (req.body && typeof req.body === 'object') {
    return req.body as ChatRequestBody
  }
  if (typeof req.body === 'string' && req.body.trim()) {
    return JSON.parse(req.body) as ChatRequestBody
  }

  return new Promise((resolve, reject) => {
    let raw = ''
    let bytes = 0
    req.on('data', (chunk: Buffer | string) => {
      const str = typeof chunk === 'string' ? chunk : chunk.toString('utf8')
      bytes += Buffer.byteLength(str, 'utf8')
      if (bytes > 32_768) {
        reject(new Error('PAYLOAD_TOO_LARGE'))
        return
      }
      raw += str
    })
    req.on('end', () => {
      if (!raw.trim()) {
        resolve({})
        return
      }
      try {
        resolve(JSON.parse(raw) as ChatRequestBody)
      } catch {
        reject(new Error('INVALID_JSON'))
      }
    })
    req.on('error', reject)
  })
}

function normalizeApiKey(raw: string | undefined): string {
  let cleaned = raw?.trim() ?? ''
  if (cleaned.startsWith('GEMINI_API_KEY=')) {
    cleaned = cleaned.slice('GEMINI_API_KEY='.length).trim()
  }
  cleaned = cleaned.replace(/^["']+|["']+$/g, '').trim()
  return cleaned
}

export default async function handler(
  req: IncomingMessage & { body?: unknown },
  res: ServerResponse
) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    sendJson(res, 405, { error: 'Method not allowed. Use POST.' })
    return
  }

  const forwarded = req.headers['x-forwarded-for']
  const ip =
    (Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(',')[0])?.trim() ||
    req.socket?.remoteAddress ||
    'unknown'

  if (!checkRateLimit(ip)) {
    sendJson(res, 429, { error: 'Too many requests. Please wait a moment and try again.' })
    return
  }

  const apiKey = normalizeApiKey(process.env.GEMINI_API_KEY)
  if (!apiKey) {
    sendJson(res, 503, {
      error: 'The FAQ assistant is not configured on the server yet (missing GEMINI_API_KEY).',
    })
    return
  }

  let body: ChatRequestBody
  try {
    body = await parseJsonBody(req)
  } catch (err) {
    const code = err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE' ? 413 : 400
    sendJson(res, code, {
      error: code === 413 ? 'Request payload is too large.' : 'Invalid JSON request body.',
    })
    return
  }

  if (typeof body.message !== 'string') {
    sendJson(res, 400, { error: 'Please enter a question.' })
    return
  }

  const message = body.message.trim()
  if (!message) {
    sendJson(res, 400, { error: 'Please enter a question before sending.' })
    return
  }
  if (message.length > MAX_MESSAGE_LENGTH) {
    sendJson(res, 400, {
      error: `Please keep your question under ${MAX_MESSAGE_LENGTH} characters.`,
    })
    return
  }

  const langHint = body.language === 'ha' ? 'ha' : 'en'
  const cleanHistory: HistoryTurn[] = []
  if (Array.isArray(body.history)) {
    for (const item of body.history.slice(-MAX_HISTORY_TURNS)) {
      if (
        item &&
        typeof item === 'object' &&
        ((item as HistoryTurn).role === 'user' || (item as HistoryTurn).role === 'model') &&
        typeof (item as HistoryTurn).text === 'string'
      ) {
        const text = (item as HistoryTurn).text.trim().slice(0, MAX_HISTORY_TEXT_LENGTH)
        if (text) {
          cleanHistory.push({ role: (item as HistoryTurn).role, text })
        }
      }
    }
  }

  const contents = [
    ...cleanHistory.map((turn) => ({
      role: turn.role,
      parts: [{ text: turn.text }],
    })),
    {
      role: 'user' as const,
      parts: [{ text: message }],
    },
  ]

  const envModel = process.env.GEMINI_MODEL?.trim() || ''
  const preferredModel = envModel || DEFAULT_GEMINI_MODEL
  const candidateModels = Array.from(
    new Set(
      [
        envModel,
        cachedWorkingModel ?? '',
        preferredModel,
        'gemini-3.8-flash',
        'gemini-3.6-flash',
        'gemini-3.5-flash',
        'gemini-3.5-flash-lite',
        'gemini-4-hydrogen',
        'gemini-2.5-flash',
      ].filter(Boolean)
    )
  )

  const generationConfig = {
    systemInstruction: `${NUTRI_TRACK_FAQ_SYSTEM_INSTRUCTION}\n\nCurrent UI language preference: ${
      langHint === 'ha' ? 'Hausa (ha)' : 'English (en)'
    }.`,
    temperature: 0.25,
    maxOutputTokens: 2048,
  }

  try {
    const ai = new GoogleGenAI({ apiKey })
    let response: Awaited<ReturnType<typeof ai.models.generateContent>> | null = null
    let lastErr: unknown = null

    for (const candidateModel of candidateModels) {
      try {
        response = await ai.models.generateContent({
          model: candidateModel,
          contents,
          config: generationConfig,
        })
        cachedWorkingModel = candidateModel
        lastErr = null
        break
      } catch (modelErr) {
        lastErr = modelErr
        const status = (modelErr as { status?: number })?.status
        if (status === 404 || status === 503) {
          if (status === 404 && cachedWorkingModel === candidateModel) {
            cachedWorkingModel = null
          }
          continue
        }
        throw modelErr
      }
    }

    // Dynamic catalog discovery fallback if every pinned model ID returned 404
    if (!response && (lastErr as { status?: number })?.status === 404 && typeof ai.models.list === 'function') {
      const pager = await ai.models.list()
      const discovered: string[] = []
      for await (const m of pager) {
        const name = m.name ?? ''
        const lower = name.toLowerCase()
        const actions = m.supportedActions ?? []
        const supportsGenerate = actions.length === 0 || actions.includes('generateContent')
        const isTextGemini =
          lower.includes('gemini') &&
          !lower.includes('tts') &&
          !lower.includes('image') &&
          !lower.includes('embed') &&
          !lower.includes('transcribe') &&
          !lower.includes('robotics')
        if (name && supportsGenerate && isTextGemini && !candidateModels.includes(name.replace(/^models\//, ''))) {
          discovered.push(name)
        }
      }
      discovered.sort((a, b) => {
        const aFlash = a.toLowerCase().includes('flash') ? 0 : 1
        const bFlash = b.toLowerCase().includes('flash') ? 0 : 1
        return aFlash - bFlash
      })
      if (discovered[0]) {
        response = await ai.models.generateContent({
          model: discovered[0],
          contents,
          config: generationConfig,
        })
        cachedWorkingModel = discovered[0]
        lastErr = null
      }
    }

    if (lastErr || !response) {
      throw lastErr ?? new Error('EmptyModelResponse')
    }

    const reply = response.text?.trim()
    if (!reply) {
      sendJson(res, 502, {
        error: 'The assistant could not generate an answer right now. Please try rephrasing your question.',
      })
      return
    }

    sendJson(res, 200, { reply })
  } catch (err) {
    // Log only generic error class and numeric HTTP status on the server — never log keys or user content
    const errName = err instanceof Error ? err.name : 'UnknownError'
    const errStatus =
      typeof (err as { status?: unknown })?.status === 'number'
        ? (err as { status: number }).status
        : 'n/a'
    console.error(`[api/chat] Gemini provider error (${errName}, status=${errStatus})`)
    if (errStatus === 429) {
      sendJson(res, 429, {
        error: 'The FAQ assistant is temporarily busy due to API rate limits. Please wait a minute and try again.',
      })
      return
    }
    sendJson(res, 502, {
      error: 'The FAQ assistant is temporarily unavailable. Please try again shortly.',
    })
  }
}
