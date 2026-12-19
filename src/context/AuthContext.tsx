import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type { Language, UserProfile, UserRole } from '../types/db'
import { clearAllDrafts } from '../services/offlineDrafts'

export function roleHomePath(role: UserRole): string {
  switch (role) {
    case 'caregiver':
      return '/app'
    case 'health_worker':
      return '/health-worker'
    case 'organisation_admin':
      return '/organisation'
    case 'super_admin':
      return '/admin'
  }
}

interface AuthContextValue {
  session: Session | null
  user: User | null
  profile: UserProfile | null
  loading: boolean
  language: Language
  setLanguage: (lang: Language) => void
  signIn: (email: string, password: string) => Promise<UserProfile>
  signUp: (input: {
    fullName: string
    email: string
    password: string
    phone?: string
    language: Language
  }) => Promise<{ requiresEmailConfirmation: boolean; profile: UserProfile | null }>
  signOut: () => Promise<void>
  resetPassword: (email: string) => Promise<void>
  refreshProfile: () => Promise<UserProfile | null>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [language, setLangState] = useState<Language>(() => {
    try {
      return sessionStorage.getItem('nt_lang') === 'ha' ? 'ha' : 'en'
    } catch {
      return 'en'
    }
  })

  const loadProfile = useCallback(async (userId: string): Promise<UserProfile | null> => {
    // Brief retry in case the auth signup trigger is still committing the profile row
    for (let attempt = 0; attempt < 4; attempt++) {
      const { data, error } = await supabase
        .from('user_profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle()
      if (!error && data) {
        const prof = data as UserProfile
        setProfile(prof)
        setLangState(prof.language_preference || 'en')
        return prof
      }
      if (attempt < 3) await new Promise((r) => setTimeout(r, 250))
    }
    return null
  }, [])

  useEffect(() => {
    let mounted = true
    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return
      setSession(data.session)
      if (data.session?.user) {
        await loadProfile(data.session.user.id)
      }
      if (mounted) setLoading(false)
    })

    const { data: sub } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      if (!mounted) return
      setSession(nextSession)
      if (nextSession?.user) {
        await loadProfile(nextSession.user.id)
      } else {
        setProfile(null)
      }
      setLoading(false)
    })

    return () => {
      mounted = false
      sub.subscription.unsubscribe()
    }
  }, [loadProfile])

  const setLanguage = (lang: Language) => {
    setLangState(lang)
    try { sessionStorage.setItem('nt_lang', lang) } catch { /* ignore */ }
    if (session?.user) {
      supabase
        .from('user_profiles')
        .update({ language_preference: lang })
        .eq('id', session.user.id)
        .then(() => {})
    }
  }

  const signIn = async (email: string, password: string): Promise<UserProfile> => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    })
    if (error) throw new Error(error.message)
    if (!data.user) throw new Error('Unable to complete sign in.')
    const prof = await loadProfile(data.user.id)
    if (!prof) throw new Error('Account profile not found. Please contact support.')
    if (prof.status !== 'active') {
      await supabase.auth.signOut()
      throw new Error(`This account is currently ${prof.status.replace('_', ' ')}.`)
    }
    return prof
  }

  const signUp: AuthContextValue['signUp'] = async (input) => {
    const email = input.email.trim().toLowerCase()
    const { data: fnData, error: fnError } = await supabase.functions.invoke('register-caregiver', {
      body: {
        fullName: input.fullName.trim(),
        email,
        password: input.password,
        phone: input.phone?.trim() || '',
        language: input.language,
        consent: true,
      },
    })

    if (fnError) {
      let msg = fnError.message || 'Unable to create account.'
      try {
        const ctx = (fnError as { context?: Response }).context
        if (ctx) {
          const parsed = await ctx.json()
          if (parsed?.error) msg = parsed.error
        }
      } catch {
        // keep default message
      }
      throw new Error(msg)
    }

    if (fnData?.error) {
      throw new Error(fnData.error)
    }

    // Immediately sign in so the user lands directly on the dashboard with a real session
    const prof = await signIn(email, input.password)
    return { requiresEmailConfirmation: false, profile: prof }
  }

  const signOut = async () => {
    await clearAllDrafts()
    await supabase.auth.signOut()
    setSession(null)
    setProfile(null)
  }

  const resetPassword = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: `${window.location.origin}/reset-password`,
    })
    if (error) throw new Error(error.message)
  }

  const refreshProfile = async () => {
    if (!session?.user) return null
    return loadProfile(session.user.id)
  }

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        profile,
        loading,
        language,
        setLanguage,
        signIn,
        signUp,
        signOut,
        resetPassword,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
