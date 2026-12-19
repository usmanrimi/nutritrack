import React, { useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { roleHomePath, useAuth } from '../context/AuthContext'
import { appEnv, isSupabaseConfigured } from '../lib/supabase'
import { signInSchema, signUpSchema } from '../lib/validation'
import { t } from '../i18n'
import {
  BrandLogo,
  btnAccent,
  btnPrimary,
  btnSecondary,
  ClinicalDisclaimer,
  ErrorBanner,
  Eyebrow,
  inputClass,
  labelClass,
  LoadingState,
  Reveal,
  SuccessBanner,
} from '../components/UI'

export function AuthEntryPage() {
  const { session, profile, loading, language, setLanguage, signIn, signUp, resetPassword } = useAuth()
  const navigate = useNavigate()
  const prefersReduced = useReducedMotion()
  const authRef = useRef<HTMLElement | null>(null)
  const tr = (key: string) => t(language, key)

  const [mode, setMode] = useState<'signin' | 'signup' | 'reset'>('signup')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  if (loading) return <LoadingState label={tr('openingApp')} fullScreen />
  if (session && profile) return <Navigate to={roleHomePath(profile.role)} replace />

  const PILLARS = [
    { num: '01', code: tr('p1Code'), title: tr('p1Title'), body: tr('p1Body'), accent: 'bg-[#1B5E20] text-white', cta: tr('p1Cta') },
    { num: '02', code: tr('p2Code'), title: tr('p2Title'), body: tr('p2Body'), accent: 'bg-[#4CAF50] text-white', cta: tr('p2Cta') },
    { num: '03', code: tr('p3Code'), title: tr('p3Title'), body: tr('p3Body'), accent: 'bg-[#F4C542] text-[#111111]', cta: tr('p3Cta') },
    { num: '04', code: tr('p4Code'), title: tr('p4Title'), body: tr('p4Body'), accent: 'bg-[#111111] text-white', cta: tr('p4Cta') },
  ]

  const JOURNEY = [
    { num: '01', title: tr('s1Title'), desc: tr('s1Desc') },
    { num: '02', title: tr('s2Title'), desc: tr('s2Desc') },
    { num: '03', title: tr('s3Title'), desc: tr('s3Desc') },
    { num: '04', title: tr('s4Title'), desc: tr('s4Desc') },
  ]

  const jumpToAuth = (nextMode: 'signin' | 'signup') => {
    setMode(nextMode)
    setError(null)
    setSuccess(null)
    authRef.current?.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'start' })
  }

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    const parsed = signInSchema.safeParse({ email, password })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid credentials.')
      return
    }
    setBusy(true)
    try {
      const prof = await signIn(parsed.data.email, parsed.data.password)
      navigate(roleHomePath(prof.role), { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.')
    } finally {
      setBusy(false)
    }
  }

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    const parsed = signUpSchema.safeParse({ fullName, email, phone, password, language, consent })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please review the form.')
      return
    }
    setBusy(true)
    try {
      const res = await signUp(parsed.data)
      if (!res.requiresEmailConfirmation) {
        navigate(res.profile ? roleHomePath(res.profile.role) : '/app', { replace: true })
      } else {
        setSuccess(tr('btnSignInDash'))
        setMode('signin')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account.')
    } finally {
      setBusy(false)
    }
  }

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    if (!email.trim()) {
      setError('Enter your registered email address.')
      return
    }
    setBusy(true)
    try {
      await resetPassword(email)
      setSuccess(
        language === 'ha'
          ? 'Idan akwai asusu da wannan imel, an turo hanyar sake saita kalmar sirri.'
          : 'If an account exists for that email, a password reset link has been sent.'
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not request password reset.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen bg-white text-[#111111] flex flex-col overflow-x-clip">
      {appEnv === 'staging' && (
        <div className="bg-[#1B5E20] text-white text-[11px] sm:text-[13px] leading-snug px-4 sm:px-8 py-1.5 sm:py-2 text-center font-medium">
          {tr('stagingBanner')}
        </div>
      )}

      {/* Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md nt-shadow">
        <div className="max-w-7xl mx-auto px-3 sm:px-8 h-18 sm:h-24 flex items-center justify-between gap-2 sm:gap-4">
          <a href="#top" aria-label="Nutri-Track Home" className="min-w-0 shrink">
            <BrandLogo size="md" />
          </a>

          <nav className="hidden lg:flex items-center gap-7 text-[15px] font-semibold text-[#111111]">
            <a href="#pillars" className="hover:text-[#1B5E20] transition-colors">{tr('topApproach')}</a>
            <a href="#how-it-works" className="hover:text-[#1B5E20] transition-colors">{tr('topHowItWorks')}</a>
            <a href="#institutions" className="hover:text-[#1B5E20] transition-colors">{tr('topInstitutions')}</a>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-3.5 shrink-0">
            <div className="inline-flex items-center rounded-xl bg-[#F6FAF6] p-0.5 sm:p-1 shadow-inner text-xs sm:text-sm" role="group" aria-label={tr('language')}>
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`cursor-pointer px-2 sm:px-2.5 py-1 rounded-lg transition-all ${
                  language === 'en' ? 'bg-white font-bold text-[#1B5E20] shadow-sm' : 'text-[#555E55]'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLanguage('ha')}
                className={`cursor-pointer px-2 sm:px-2.5 py-1 rounded-lg transition-all ${
                  language === 'ha' ? 'bg-white font-bold text-[#1B5E20] shadow-sm' : 'text-[#555E55]'
                }`}
              >
                HA
              </button>
            </div>
            <button
              type="button"
              onClick={() => jumpToAuth('signin')}
              className="hidden sm:inline-flex items-center rounded-xl px-4 py-2.5 text-[15px] font-semibold text-[#1B5E20] hover:bg-[#E8F5E9] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
            >
              {tr('signIn')}
            </button>
            <button
              type="button"
              onClick={() => jumpToAuth('signup')}
              className="group inline-flex items-center rounded-xl bg-[#1B5E20] text-white text-xs sm:text-[15px] font-semibold px-3 sm:px-5 py-2 sm:py-3 nt-shadow-green nt-shadow-green-hover hover:bg-[#144A18] hover:-translate-y-0.5 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
            >
              {tr('getStartedShort')}
              <span className="nt-arrow hidden sm:inline">→</span>
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* 1. HERO */}
        <section className="bg-hero-glow py-10 sm:py-16 lg:py-22 overflow-x-clip">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <motion.div
              initial={prefersReduced ? false : { opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="lg:col-span-6 space-y-5 sm:space-y-6"
            >
              <Eyebrow>{tr('heroEyebrow')}</Eyebrow>
              <h1 className="font-display text-[32px] min-[400px]:text-4xl sm:text-5xl lg:text-[62px] font-bold text-[#111111] leading-[1.09] tracking-[-0.025em] break-words">
                {tr('heroTitle')}
              </h1>
              <p className="text-base sm:text-lg lg:text-[19px] text-[#555E55] max-w-xl leading-relaxed">
                {tr('heroSub')}
              </p>

              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 sm:gap-4 pt-2">
                <button type="button" onClick={() => jumpToAuth('signup')} className={`${btnPrimary} w-full sm:w-auto px-7 py-3.5 sm:py-4 text-base`}>
                  {tr('createFreeAccount')} <span className="nt-arrow">→</span>
                </button>
                <button type="button" onClick={() => jumpToAuth('signin')} className={`${btnSecondary} w-full sm:w-auto px-7 py-3 sm:py-3.5 text-base`}>
                  {tr('signIn')}
                </button>
              </div>

              <div className="flex flex-wrap gap-2.5 sm:gap-3 pt-2">
                {[tr('pillBilingual'), tr('pillFree'), tr('pillAndroid')].map((badge) => (
                  <span key={badge} className="bg-white px-4 py-2 rounded-full text-xs sm:text-sm font-semibold text-[#1B5E20] nt-shadow">
                    {badge}
                  </span>
                ))}
              </div>
            </motion.div>

            <motion.div
              initial={prefersReduced ? false : { opacity: 0, y: 24, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.6, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
              className="lg:col-span-6"
            >
              <div className="group relative rounded-3xl overflow-hidden nt-shadow-lg bg-white">
                <img
                  src="/images/hero-mother-child.jpg"
                  alt="African mother warmly holding her young child in natural daylight at home"
                  width={1152}
                  height={864}
                  className="w-full aspect-[4/3] object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                />
                <div className="bg-[#1B5E20] text-white px-5 sm:px-6 py-4 flex flex-wrap justify-between items-center gap-3">
                  <div>
                    <p className="font-display text-lg font-bold text-white">{tr('heroCaptionTitle')}</p>
                    <p className="text-xs text-white/80">{tr('heroCaptionSub')}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => jumpToAuth('signup')}
                    className="rounded-xl bg-[#F4C542] text-[#111111] text-sm font-bold px-4 py-2 nt-shadow-yellow hover:bg-white transition-all cursor-pointer active:scale-[0.97]"
                  >
                    {tr('startNow')} →
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* 2. ACCOUNT ACCESS */}
        <section id="auth" ref={authRef} className="bg-soft-green-rich py-14 sm:py-20 lg:py-26 scroll-mt-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center">
            <Reveal className="lg:col-span-5 space-y-6">
              <Eyebrow>{tr('authEyebrow')}</Eyebrow>
              <h2 className="font-display text-3xl sm:text-[42px] font-bold text-[#111111] leading-[1.14]">
                {tr('authHeading')}
              </h2>
              <p className="text-base sm:text-lg text-[#111111]/80 leading-relaxed">
                {tr('authSub')}
              </p>

              <div className="space-y-3">
                {[tr('authPoint1'), tr('authPoint2'), tr('authPoint3')].map((pt) => (
                  <div key={pt} className="bg-white/90 rounded-xl px-4 py-3 text-sm sm:text-[15px] font-medium text-[#111111] nt-shadow flex items-center gap-3">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#4CAF50] shrink-0" aria-hidden="true" />
                    <span>{pt}</span>
                  </div>
                ))}
              </div>

              <ClinicalDisclaimer language={language} compact />
            </Reveal>

            <Reveal delay={0.08} className="lg:col-span-7 bg-white rounded-2xl sm:rounded-3xl p-5 sm:p-10 nt-shadow-lg max-w-xl w-full lg:ml-auto space-y-6">
              {!isSupabaseConfigured && (
                <ErrorBanner message="Supabase environment variables (VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY) are not configured." />
              )}

              <div className="grid grid-cols-2 bg-[#F6FAF6] p-1.5 rounded-2xl shadow-inner relative">
                {[
                  { id: 'signup', label: tr('tabCreateAccount') },
                  { id: 'signin', label: tr('tabSignIn') },
                ].map((tab) => {
                  const active = mode === tab.id || (mode === 'reset' && tab.id === 'signin')
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => { setMode(tab.id as 'signin' | 'signup'); setError(null); setSuccess(null) }}
                      className={`relative z-10 py-3 text-sm sm:text-[15px] font-bold rounded-xl transition-colors cursor-pointer ${
                        active ? 'text-[#1B5E20]' : 'text-[#555E55] hover:text-[#111111]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="auth-tab-pill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 bg-white rounded-xl nt-shadow -z-10"
                        />
                      )}
                      {tab.label}
                    </button>
                  )
                })}
              </div>

              <ErrorBanner message={error} />
              <SuccessBanner message={success} />

              <AnimatePresence mode="wait">
                {mode === 'signin' && (
                  <motion.form
                    key="signin"
                    initial={prefersReduced ? false : { opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={prefersReduced ? undefined : { opacity: 0, x: 10 }}
                    transition={{ duration: 0.2 }}
                    onSubmit={handleSignIn}
                    className="space-y-5"
                  >
                    <div>
                      <label className={labelClass} htmlFor="si-email">{tr('labelEmail')}</label>
                      <input id="si-email" type="email" autoComplete="email" className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} required />
                    </div>
                    <div>
                      <label className={labelClass} htmlFor="si-pass">{tr('labelPassword')}</label>
                      <input id="si-pass" type="password" autoComplete="current-password" className={inputClass} value={password} onChange={(e) => setPassword(e.target.value)} required />
                    </div>
                    <button type="submit" disabled={busy || !isSupabaseConfigured} className={`${btnPrimary} w-full py-4 text-base`}>
                      {busy ? tr('btnSigningIn') : tr('btnSignInDash')} <span className="nt-arrow">→</span>
                    </button>
                    <div className="text-right">
                      <button
                        type="button"
                        onClick={() => { setMode('reset'); setError(null); setSuccess(null) }}
                        className="text-sm font-semibold text-[#1B5E20] hover:underline underline-offset-4 cursor-pointer"
                      >
                        {tr('forgotPassword')}
                      </button>
                    </div>
                  </motion.form>
                )}

                {mode === 'signup' && (
                  <motion.form
                    key="signup"
                    initial={prefersReduced ? false : { opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={prefersReduced ? undefined : { opacity: 0, x: -10 }}
                    transition={{ duration: 0.2 }}
                    onSubmit={handleSignUp}
                    className="space-y-4"
                  >
                    <div>
                      <label className={labelClass} htmlFor="su-name">{tr('labelFullName')}</label>
                      <input id="su-name" className={inputClass} value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="e.g. Amina Bello" required />
                    </div>
                    <div>
                      <label className={labelClass} htmlFor="su-email">{tr('labelEmail')} *</label>
                      <input id="su-email" type="email" className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className={labelClass} htmlFor="su-phone">{tr('labelPhoneOpt')}</label>
                        <input id="su-phone" className={inputClass} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0803 000 0000" />
                      </div>
                      <div>
                        <label className={labelClass} htmlFor="su-pass">{tr('labelPassword8')}</label>
                        <input id="su-pass" type="password" className={inputClass} value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
                      </div>
                    </div>
                    <label className="flex items-start gap-3 text-sm text-[#111111] leading-relaxed cursor-pointer bg-[#F6FAF6] rounded-xl p-3.5">
                      <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 h-4 w-4 accent-[#1B5E20]" />
                      <span>{tr('consentText')}</span>
                    </label>
                    <button type="submit" disabled={busy || !isSupabaseConfigured} className={`${btnPrimary} w-full py-4 text-base`}>
                      {busy ? tr('btnCreating') : tr('btnCreateAndOpen')} <span className="nt-arrow">→</span>
                    </button>
                  </motion.form>
                )}

                {mode === 'reset' && (
                  <motion.form
                    key="reset"
                    initial={prefersReduced ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReduced ? undefined : { opacity: 0, y: -8 }}
                    transition={{ duration: 0.2 }}
                    onSubmit={handleReset}
                    className="space-y-5"
                  >
                    <p className="text-[15px] text-[#555E55]">{tr('resetPrompt')}</p>
                    <div>
                      <label className={labelClass} htmlFor="rs-email">{tr('labelEmail')}</label>
                      <input id="rs-email" type="email" className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} required />
                    </div>
                    <button type="submit" disabled={busy} className={`${btnPrimary} w-full py-4`}>
                      {busy ? tr('btnSending') : tr('btnSendReset')}
                    </button>
                    <button type="button" onClick={() => { setMode('signin'); setError(null); setSuccess(null) }} className="text-sm font-semibold text-[#1B5E20] hover:underline cursor-pointer">
                      ← {tr('backToSignIn')}
                    </button>
                  </motion.form>
                )}
              </AnimatePresence>
            </Reveal>
          </div>
        </section>

        {/* 3. FOUR PILLARS */}
        <section id="pillars" className="bg-white py-16 sm:py-22 lg:py-28 scroll-mt-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-8">
            <Reveal className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12 sm:mb-14">
              <div className="max-w-2xl space-y-3">
                <Eyebrow>{tr('topApproach')}</Eyebrow>
                <h2 className="font-display text-3xl sm:text-[42px] font-bold text-[#111111]">
                  {tr('pillarsHeading')}
                </h2>
              </div>
              <button type="button" onClick={() => jumpToAuth('signup')} className={`${btnSecondary} self-start`}>
                {tr('tryFree')} <span className="nt-arrow">→</span>
              </button>
            </Reveal>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-7">
              {PILLARS.map((p, i) => (
                <Reveal key={p.num} delay={i * 0.07}>
                  <div
                    onClick={() => jumpToAuth('signup')}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => e.key === 'Enter' && jumpToAuth('signup')}
                    className="group nt-card nt-card-interactive p-6 sm:p-7 h-full flex flex-col justify-between space-y-6 cursor-pointer"
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <span className={`h-11 w-11 rounded-xl inline-flex items-center justify-center text-sm font-bold tabular-nums nt-shadow ${p.accent}`}>
                          {p.num}
                        </span>
                        <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#1B5E20]">
                          {p.code}
                        </span>
                      </div>
                      <h3 className="font-display text-2xl font-bold text-[#111111]">{p.title}</h3>
                      <p className="text-[15px] text-[#555E55] leading-relaxed">{p.body}</p>
                    </div>
                    <span className="inline-flex items-center text-sm font-bold text-[#1B5E20]">
                      {p.cta} <span className="nt-arrow">→</span>
                    </span>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* 4. HOW IT WORKS */}
        <section id="how-it-works" className="bg-soft-yellow-rich py-16 sm:py-22 lg:py-28 scroll-mt-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 space-y-12 sm:space-y-14">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <Reveal className="lg:col-span-6 space-y-5">
                <Eyebrow>{tr('howEyebrow')}</Eyebrow>
                <h2 className="font-display text-3xl sm:text-[42px] font-bold text-[#111111]">
                  {tr('howHeading')}
                </h2>
                <p className="text-base sm:text-lg text-[#111111]/80 leading-relaxed max-w-xl">
                  {tr('howSub')}
                </p>
                <div className="pt-2">
                  <button type="button" onClick={() => jumpToAuth('signup')} className={btnPrimary}>
                    {tr('registerFirstChild')} <span className="nt-arrow">→</span>
                  </button>
                </div>
              </Reveal>
              <Reveal delay={0.08} className="lg:col-span-6">
                <div className="group rounded-3xl overflow-hidden nt-shadow-lg bg-white">
                  <img
                    src="/images/health-worker.jpg"
                    alt="Female community health worker speaking warmly with a mother and her baby"
                    width={1152}
                    height={864}
                    loading="lazy"
                    className="w-full aspect-[4/3] object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                  />
                </div>
              </Reveal>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {JOURNEY.map((step, i) => (
                <Reveal key={step.num} delay={i * 0.06}>
                  <div className="nt-card nt-card-interactive p-6 sm:p-7 h-full space-y-3">
                    <span className="inline-flex h-10 px-3.5 items-center justify-center rounded-full bg-[#F4C542] text-[#111111] text-sm font-extrabold tabular-nums nt-shadow">
                      {step.num}
                    </span>
                    <h3 className="font-display text-2xl font-bold text-[#111111] pt-1">{step.title}</h3>
                    <p className="text-[15px] text-[#555E55] leading-relaxed">{step.desc}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* 5. INSTITUTIONS */}
        <section id="institutions" className="bg-botanical-subtle text-white py-16 sm:py-22 lg:py-28 scroll-mt-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <Reveal className="lg:col-span-7 space-y-5">
              <Eyebrow onDark>{tr('instEyebrow')}</Eyebrow>
              <h2 className="font-display text-3xl sm:text-[44px] font-bold text-white leading-[1.13]">
                {tr('instHeading')}
              </h2>
              <p className="text-base sm:text-lg text-white/85 leading-relaxed max-w-2xl">
                {tr('instSub')}
              </p>
              <div className="pt-3 flex flex-wrap gap-4">
                <button type="button" onClick={() => jumpToAuth('signin')} className={`${btnAccent} px-7 py-4 text-base`}>
                  {tr('instCta')} <span className="nt-arrow">→</span>
                </button>
              </div>
            </Reveal>

            <div className="lg:col-span-5 space-y-4">
              {[
                { label: tr('inst1Title'), text: tr('inst1Body') },
                { label: tr('inst2Title'), text: tr('inst2Body') },
                { label: tr('inst3Title'), text: tr('inst3Body') },
              ].map((item, i) => (
                <Reveal key={item.label} delay={i * 0.08}>
                  <div className="rounded-2xl bg-white/10 backdrop-blur-sm border border-white/20 p-6 nt-shadow-md hover:bg-white/15 hover:-translate-y-1 transition-all duration-200 space-y-1.5">
                    <p className="text-sm font-bold text-[#F4C542]">{item.label}</p>
                    <p className="text-[15px] text-white/90">{item.text}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* 6. FINAL CTA */}
        <section className="bg-white py-14 sm:py-20 lg:py-24 px-4 sm:px-8">
          <Reveal className="max-w-5xl mx-auto rounded-2xl sm:rounded-3xl bg-soft-green-rich nt-shadow-lg px-5 py-12 sm:px-14 sm:py-16 text-center space-y-5 sm:space-y-6">
            <Eyebrow>Nutri-Track</Eyebrow>
            <h2 className="font-display text-3xl sm:text-5xl font-bold text-[#111111] leading-[1.12] max-w-3xl mx-auto">
              {tr('finalHeading')}
            </h2>
            <p className="text-base sm:text-lg text-[#555E55] max-w-xl mx-auto">
              {tr('finalSub')}
            </p>
            <div className="pt-2 flex flex-col sm:flex-row sm:flex-wrap justify-center gap-3 sm:gap-4">
              <button type="button" onClick={() => jumpToAuth('signup')} className={`${btnPrimary} w-full sm:w-auto px-8 py-4 text-base`}>
                {tr('createFreeAccount')} <span className="nt-arrow">→</span>
              </button>
              <button type="button" onClick={() => jumpToAuth('signin')} className={`${btnSecondary} w-full sm:w-auto px-8 py-3.5 text-base`}>
                {tr('signIn')}
              </button>
            </div>
          </Reveal>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-[#111111] text-white py-14 sm:py-16">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 flex flex-col md:flex-row md:items-center justify-between gap-8 pb-10">
          <div className="space-y-4">
            <BrandLogo size="md" onDark />
            <p className="text-sm text-white/75 max-w-sm">
              {tr('orgName')}, {tr('orgLocation')}.
            </p>
          </div>
          <div className="text-sm text-white/85 space-y-1.5 md:text-right">
            <p className="font-bold text-[#F4C542]">{tr('contact')}</p>
            <p>goldfieldf@gmail.com</p>
            <p className="tabular-nums">08164734497</p>
          </div>
        </div>
        <div className="max-w-7xl mx-auto px-5 sm:px-8 pt-6 text-xs text-white/60 flex flex-wrap justify-between gap-3">
          <span>{tr('rights')}</span>
          <span>{tr('clinicalShort')}</span>
        </div>
      </footer>
    </div>
  )
}
