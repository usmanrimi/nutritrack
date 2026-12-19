import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { t } from '../i18n'
import { BrandLogo, btnPrimary, ErrorBanner, Eyebrow, inputClass, labelClass, SuccessBanner } from '../components/UI'

export function ResetPasswordPage() {
  const { language } = useAuth()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }
    setBusy(true)
    const { error: err } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (err) {
      setError(err.message)
      return
    }
    setSuccess('Password updated. Redirecting to sign in...')
    window.setTimeout(() => navigate('/', { replace: true }), 1500)
  }

  return (
    <div className="min-h-screen bg-soft-green-rich flex flex-col items-center justify-center px-5 py-12">
      <div className="w-full max-w-md bg-white rounded-3xl nt-shadow-lg p-8 sm:p-10 space-y-6">
        <Link to="/" aria-label="Nutri-Track Home">
          <BrandLogo size="md" />
        </Link>
        <div className="space-y-1.5">
          <Eyebrow>{t(language, 'recoveryEyebrow')}</Eyebrow>
          <h1 className="font-display text-3xl font-bold text-[#111111]">{t(language, 'recoveryTitle')}</h1>
        </div>
        <ErrorBanner message={error} />
        <SuccessBanner message={success} />
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className={labelClass} htmlFor="np">{t(language, 'recoveryLabel')}</label>
            <input
              id="np"
              type="password"
              className={inputClass}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={8}
              required
            />
          </div>
          <button type="submit" disabled={busy} className={`${btnPrimary} w-full py-4`}>
            {busy ? t(language, 'recoveryUpdating') : t(language, 'recoveryBtn')} <span className="nt-arrow">→</span>
          </button>
        </form>
        <div className="pt-2">
          <Link to="/" className="text-sm font-semibold text-[#1B5E20] hover:underline underline-offset-4">
            ← {t(language, 'recoveryBack')}
          </Link>
        </div>
      </div>
    </div>
  )
}
