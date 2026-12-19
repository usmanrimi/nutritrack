import React from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import type { Language, ScreeningCategory } from '../types/db'
import { t } from '../i18n'

export const OFFICIAL_LOGO_SRC = '/brand/nutri-track-logo.jpg'

/**
 * Official Nutri-Track brand logo.
 * Generously sized so both the wordmark and "Know Early. Nourish Better." tagline
 * remain crisp and clearly readable at all breakpoints.
 * Preserves the exact original 3:1 aspect ratio with zero cropping or distortion.
 */
export function BrandLogo({
  size = 'md',
  onDark = false,
  className = '',
}: {
  size?: 'sm' | 'md' | 'lg'
  onDark?: boolean
  className?: string
}) {
  const heightClass =
    size === 'sm'
      ? 'h-9 min-[400px]:h-10 sm:h-13 max-w-[140px] min-[400px]:max-w-[175px] sm:max-w-none'
      : size === 'lg'
      ? 'h-16 sm:h-24 max-w-[80vw] sm:max-w-none'
      : 'h-10 min-[400px]:h-12 sm:h-16 md:h-[72px] max-w-[155px] min-[400px]:max-w-[190px] sm:max-w-none'

  const img = (
    <img
      src={OFFICIAL_LOGO_SRC}
      alt="Nutri-Track — Know Early. Nourish Better."
      width={1024}
      height={341}
      className={`${heightClass} w-auto object-contain select-none block transition-transform duration-200 hover:scale-[1.02]`}
      decoding="async"
    />
  )

  if (onDark) {
    return (
      <span className={`inline-block bg-white px-4 py-2 rounded-xl nt-shadow-md ${className}`}>
        {img}
      </span>
    )
  }

  return <span className={`inline-block ${className}`}>{img}</span>
}

export function Reveal({
  children,
  delay = 0,
  className = '',
  y = 22,
}: {
  children: React.ReactNode
  delay?: number
  className?: string
  y?: number
}) {
  const prefersReduced = useReducedMotion()
  if (prefersReduced) return <div className={className}>{children}</div>
  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.48, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

export function Eyebrow({
  children,
  onDark = false,
  className = '',
}: {
  children: React.ReactNode
  onDark?: boolean
  className?: string
}) {
  return (
    <p
      className={`font-ui inline-block text-xs sm:text-[13px] font-bold uppercase tracking-[0.14em] px-3 py-1 rounded-full ${
        onDark
          ? 'bg-white/15 text-[#F4C542] backdrop-blur-sm'
          : 'bg-[#E8F5E9] text-[#1B5E20] shadow-xs'
      } ${className}`}
    >
      {children}
    </p>
  )
}

export function CategoryTag({
  category,
  language = 'en',
}: {
  category: ScreeningCategory | null | undefined
  language?: Language
}) {
  const map: Record<ScreeningCategory, { dot: string; bg: string; text: string; border: string; key: string }> = {
    pending_clinical_rules: { dot: 'bg-[#555E55]', bg: 'bg-[#F2F4F2]', text: 'text-[#111111]', border: 'border-[#D5DBD5]', key: 'catPending' },
    green: { dot: 'bg-[#1B5E20]', bg: 'bg-[#E8F5E9]', text: 'text-[#1B5E20]', border: 'border-[#A5D6A7]', key: 'catGreen' },
    amber: { dot: 'bg-[#B58900]', bg: 'bg-[#FFF8E1]', text: 'text-[#6B4F00]', border: 'border-[#F4C542]', key: 'catAmber' },
    red: { dot: 'bg-[#B42318]', bg: 'bg-[#FEF3F2]', text: 'text-[#B42318]', border: 'border-[#FECDCA]', key: 'catRed' },
  }
  const c = map[category ?? 'pending_clinical_rules']
  return (
    <span className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs sm:text-[13px] font-semibold border shadow-xs ${c.bg} ${c.text} ${c.border}`}>
      <span className={`h-2 w-2 rounded-full ${c.dot}`} aria-hidden="true" />
      <span>{t(language, c.key)}</span>
    </span>
  )
}

/** Clean, elevated clinical notice — no hard side line bar */
export function ClinicalDisclaimer({ language = 'en', compact = false }: { language?: Language; compact?: boolean }) {
  return (
    <div
      role="note"
      className={`bg-white rounded-xl border border-[#1B5E20]/15 nt-shadow ${
        compact ? 'px-4 py-3.5 text-sm' : 'px-5 py-4 text-[15px]'
      } text-[#111111] leading-relaxed`}
    >
      <span className="font-bold text-[#1B5E20] mr-1.5">{t(language, 'clinicalNoticeLabel')}</span>
      {t(language, 'clinicalNoticeFull')}
    </div>
  )
}

export function ErrorBanner({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <div role="alert" className="bg-[#FEF3F2] rounded-xl border border-[#FECDCA] nt-shadow px-4 py-3.5 text-sm text-[#B42318] font-medium">
      {message}
    </div>
  )
}

export function SuccessBanner({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <div role="status" className="bg-[#E8F5E9] rounded-xl border border-[#A5D6A7] nt-shadow px-4 py-3.5 text-sm text-[#1B5E20] font-medium">
      {message}
    </div>
  )
}

export function LoadingState({ label = 'Loading records...', fullScreen = false }: { label?: string; fullScreen?: boolean }) {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-6 px-6 text-center ${
        fullScreen ? 'min-h-screen bg-hero-glow' : 'py-20'
      }`}
      role="status"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.35 }}
      >
        <BrandLogo size="lg" />
      </motion.div>
      <p className="text-base text-[#555E55] font-medium">{label}</p>
    </div>
  )
}

export function AudioGuideBar({ title, duration, language }: { title: string; duration: string; language: Language }) {
  const [playing, setPlaying] = React.useState(false)
  const [progress, setProgress] = React.useState(0)

  React.useEffect(() => {
    if (!playing) return
    const id = window.setInterval(() => {
      setProgress((p) => {
        if (p >= 100) {
          setPlaying(false)
          return 0
        }
        return p + 2
      })
    }, 300)
    return () => window.clearInterval(id)
  }, [playing])

  return (
    <div className="bg-[#FFF8E1] rounded-2xl border border-[#F4C542]/40 nt-shadow px-5 py-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#8A6500]">
            {t(language, 'audioEyebrow')} · {language === 'ha' ? 'Hausa' : 'English'}
          </p>
          <p className="text-base font-bold text-[#111111] mt-0.5">{title}</p>
        </div>
        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-[#1B5E20] text-white nt-shadow-green nt-shadow-green-hover hover:-translate-y-0.5 active:scale-[0.98] transition-all cursor-pointer"
        >
          {playing ? t(language, 'audioPause') : progress > 0 ? t(language, 'audioResume') : t(language, 'audioListen')}
        </button>
      </div>
      <div className="flex items-center gap-3">
        <div className="flex-1 h-2 rounded-full bg-white shadow-inner overflow-hidden">
          <div className="h-full rounded-full bg-[#1B5E20] transition-all duration-300" style={{ width: `${progress}%` }} />
        </div>
        <span className="text-xs font-semibold text-[#555E55] tabular-nums">{duration}</span>
      </div>
      <p className="text-xs text-[#555E55]">
        {t(language, 'audioNote')}
      </p>
    </div>
  )
}

/** Tactile, shadowed, animated button classes */
export const btnPrimary =
  'group inline-flex items-center justify-center rounded-xl bg-[#1B5E20] text-white text-[15px] font-semibold px-6 py-3.5 nt-shadow-green nt-shadow-green-hover hover:bg-[#144A18] hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] transition-all duration-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0'

export const btnAccent =
  'group inline-flex items-center justify-center rounded-xl bg-[#F4C542] text-[#111111] text-[15px] font-bold px-6 py-3.5 nt-shadow-yellow nt-shadow-yellow-hover hover:bg-[#FFE082] hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] transition-all duration-200 cursor-pointer disabled:opacity-50'

export const btnSecondary =
  'group inline-flex items-center justify-center rounded-xl bg-white border-2 border-[#1B5E20] text-[#1B5E20] text-[15px] font-semibold px-6 py-3 nt-shadow hover:bg-[#E8F5E9] hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] transition-all duration-200 cursor-pointer disabled:opacity-50'

export const btnSubtle =
  'group inline-flex items-center justify-center rounded-xl bg-white border border-[#D4DDD4] text-[#111111] text-sm font-semibold px-4 py-2.5 shadow-sm hover:border-[#1B5E20] hover:text-[#1B5E20] hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] transition-all duration-200 cursor-pointer disabled:opacity-50'

export const inputClass =
  'w-full rounded-xl border border-[#D4DDD4] bg-white px-4 py-3 text-[15px] text-[#111111] shadow-xs placeholder:text-[#555E55]/70 focus:border-[#1B5E20] focus:ring-2 focus:ring-[#1B5E20]/15 focus:outline-none transition-all'

export const labelClass =
  'block font-ui text-sm font-semibold text-[#111111] mb-1.5'
