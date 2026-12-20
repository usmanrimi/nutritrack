import React, { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useAuth } from '../context/AuthContext'
import { t } from '../i18n'

const MAX_CHARS = 600

interface ChatMessage {
  id: string
  role: 'user' | 'model'
  text: string
}

export function FaqChatWidget() {
  const { language, profile } = useAuth()
  const prefersReduced = useReducedMotion()
  const tr = (key: string) => t(language, key)

  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const scrollRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLTextAreaElement | null>(null)

  // Clear local error when typing
  useEffect(() => {
    if (error && input.trim()) setError(null)
  }, [input, error])

  // Auto-scroll to newest reply
  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, loading, open])

  // Focus input & support Escape to close
  useEffect(() => {
    if (!open) return
    const timer = window.setTimeout(() => inputRef.current?.focus(), 80)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim()
    if (!trimmed) {
      setError(tr('chatEmptyErr'))
      return
    }
    if (trimmed.length > MAX_CHARS) {
      setError(`Max ${MAX_CHARS} characters.`)
      return
    }
    if (loading) return

    setError(null)
    const userTurn: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    }
    const priorHistory = messages.slice(-8).map((m) => ({ role: m.role, text: m.text }))
    setMessages((prev) => [...prev, userTurn])
    setInput('')
    setLoading(true)

    try {
      const resp = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: priorHistory,
          language,
        }),
      })

      const data = (await resp.json().catch(() => null)) as { reply?: string; error?: string } | null
      if (!resp.ok || !data?.reply) {
        throw new Error(
          data?.error || 'Unable to reach the FAQ assistant right now. Please try again.'
        )
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `m-${Date.now()}`,
          role: 'model',
          text: data.reply!,
        },
      ])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    void sendMessage(input)
  }

  // Lift above the Caregiver mobile bottom bar when signed in as caregiver
  const bottomOffset = profile?.role === 'caregiver' ? 'bottom-20 lg:bottom-6' : 'bottom-5 sm:bottom-6'

  return (
    <div className={`no-print fixed ${bottomOffset} right-3 sm:right-6 z-50 flex flex-col items-end`}>
      <AnimatePresence>
        {open && (
          <motion.section
            role="dialog"
            aria-label={tr('chatTitle')}
            initial={prefersReduced ? false : { opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReduced ? undefined : { opacity: 0, y: 14, scale: 0.97 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="mb-3 w-[calc(100vw-1.5rem)] max-w-[395px] bg-white rounded-3xl border border-[#D4DDD4] nt-shadow-lg overflow-hidden flex flex-col max-h-[76vh] sm:max-h-[540px]"
          >
            {/* Header */}
            <div className="bg-botanical-subtle text-white px-5 py-4 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-display text-lg font-bold text-white leading-snug truncate">
                  {tr('chatTitle')}
                </p>
                <p className="text-xs text-[#F4C542] font-medium mt-0.5 leading-snug">
                  {tr('chatSub')}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setMessages([])
                      setError(null)
                    }}
                    className="rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold px-2.5 py-1.5 transition-colors cursor-pointer"
                  >
                    {tr('chatClear')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-lg bg-white text-[#1B5E20] hover:bg-[#FFF8E1] text-xs font-bold px-2.5 py-1.5 shadow-xs transition-colors cursor-pointer"
                  aria-label={tr('close')}
                >
                  {tr('close')}
                </button>
              </div>
            </div>

            {/* Messages area */}
            <div
              ref={scrollRef}
              className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-[#F6FAF6] min-h-[210px]"
            >
              {/* Initial welcome bubble */}
              <div className="bg-white rounded-2xl rounded-tl-sm px-4 py-3 text-sm text-[#111111] nt-shadow leading-relaxed">
                {tr('chatGreeting')}
              </div>

              {/* Starter FAQ chips when conversation hasn't started */}
              {messages.length === 0 && !loading && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {[tr('chatQ1'), tr('chatQ2'), tr('chatQ3')].map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void sendMessage(q)}
                      className="text-left text-xs font-semibold bg-[#FFF8E1] hover:bg-[#F4C542] text-[#111111] border border-[#F4C542]/60 rounded-xl px-3 py-2 shadow-xs transition-all cursor-pointer active:scale-[0.98]"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              )}

              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[86%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words ${
                      m.role === 'user'
                        ? 'bg-[#1B5E20] text-white rounded-tr-sm nt-shadow-green'
                        : 'bg-white text-[#111111] rounded-tl-sm nt-shadow'
                    }`}
                  >
                    {m.text.split(/(\*\*[^*]+\*\*)/g).map((part, idx) =>
                      part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
                        <strong key={idx} className="font-semibold">
                          {part.slice(2, -2)}
                        </strong>
                      ) : (
                        <span key={idx}>{part}</span>
                      )
                    )}
                  </div>
                </div>
              ))}

              {loading && (
                <div className="flex justify-start" role="status">
                  <div className="bg-white rounded-2xl rounded-tl-sm px-4 py-2.5 text-xs font-semibold text-[#1B5E20] nt-shadow inline-flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-[#4CAF50] animate-pulse" aria-hidden="true" />
                    <span>{tr('chatSending')}</span>
                  </div>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="bg-[#FEF3F2] border border-[#FECDCA] rounded-xl px-3.5 py-2.5 text-xs text-[#B42318] font-medium"
                >
                  {error}
                </div>
              )}
            </div>

            {/* Composer */}
            <form onSubmit={handleSubmit} className="bg-white border-t border-[#E2EAE2] p-3 space-y-1.5">
              <div className="flex items-end gap-2">
                <textarea
                  ref={inputRef}
                  rows={2}
                  maxLength={MAX_CHARS}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      void sendMessage(input)
                    }
                  }}
                  placeholder={tr('chatPlaceholder')}
                  aria-label={tr('chatPlaceholder')}
                  className="flex-1 resize-none rounded-xl border border-[#D4DDD4] bg-white px-3 py-2 text-sm text-[#111111] placeholder:text-[#555E55]/70 focus:border-[#1B5E20] focus:ring-2 focus:ring-[#1B5E20]/15 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={loading || !input.trim()}
                  className="rounded-xl bg-[#1B5E20] text-white text-sm font-semibold px-4 py-2.5 nt-shadow-green hover:bg-[#144A18] active:scale-[0.98] transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shrink-0"
                >
                  {tr('chatSend')}
                </button>
              </div>
              <div className="flex justify-between items-center text-[11px] text-[#555E55] px-1">
                <span>Enter ↵</span>
                <span className="tabular-nums">
                  {input.length}/{MAX_CHARS}
                </span>
              </div>
            </form>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Floating Launcher Pill */}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="group inline-flex items-center gap-2 rounded-full bg-[#1B5E20] text-white text-sm font-bold px-5 py-3.5 nt-shadow-green nt-shadow-green-hover hover:bg-[#144A18] hover:-translate-y-0.5 active:scale-[0.97] transition-all cursor-pointer border-2 border-white"
      >
        <span className="h-2.5 w-2.5 rounded-full bg-[#F4C542]" aria-hidden="true" />
        <span>{open ? tr('close') : tr('chatBtn')}</span>
      </button>
    </div>
  )
}
