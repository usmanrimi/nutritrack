import React, { useEffect, useState } from 'react'
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { roleHomePath, useAuth } from '../context/AuthContext'
import { appEnv } from '../lib/supabase'
import { t } from '../i18n'
import type { UserRole } from '../types/db'
import { BrandLogo, LoadingState } from '../components/UI'

export interface NavItem {
  to: string
  labelKey: string
  mobileLabelKey?: string
  end?: boolean
}

export function RequireRole({ allowed, children }: { allowed: UserRole[]; children: React.ReactNode }) {
  const { loading, session, profile, language } = useAuth()
  if (loading) return <LoadingState label={t(language, 'checkingSession')} fullScreen />
  if (!session || !profile) return <Navigate to="/" replace />
  if (!allowed.includes(profile.role)) return <Navigate to={roleHomePath(profile.role)} replace />
  return <>{children}</>
}

export function AppShell({
  workspaceLabelKey,
  navItems,
  mobileBottom,
}: {
  workspaceLabelKey: string
  navItems: NavItem[]
  mobileBottom?: boolean
}) {
  const { profile, language, setLanguage, signOut } = useAuth()
  const workspaceLabel = t(language, workspaceLabelKey)
  const [menuOpen, setMenuOpen] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  const prefersReduced = useReducedMotion()

  useEffect(() => {
    setMenuOpen(false)
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }, [location.pathname])

  const handleSignOut = async () => {
    await signOut()
    navigate('/', { replace: true })
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F6FAF6] text-[#111111] overflow-x-clip">
      {/* Branded print-only header */}
      <div className="hidden print-only px-8 py-6 mb-6 bg-white">
        <BrandLogo size="md" />
        <p className="text-sm text-[#555E55] mt-2">
          Goldfield Integrated Farms · Kano, Nigeria · {workspaceLabel}
        </p>
      </div>

      {appEnv === 'staging' && (
        <div className="no-print bg-[#1B5E20] text-white text-[11px] sm:text-[13px] leading-snug px-3.5 sm:px-6 py-1.5 sm:py-2 flex items-center justify-between gap-2 font-medium">
          <span>{t(language, 'stagingBanner')}</span>
          {profile?.is_demo && (
            <span className="font-bold text-[#F4C542] hidden sm:inline shrink-0">{t(language, 'stagingAccount')}</span>
          )}
        </div>
      )}

      {/* Elevated Top Header — zero overflow on 360px phones */}
      <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur-md nt-shadow h-16 sm:h-22 flex items-center justify-between px-3 sm:px-8 gap-2 sm:gap-4">
        <div className="flex items-center gap-2 sm:gap-4 min-w-0">
          {!mobileBottom && (
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              className="lg:hidden shrink-0 rounded-xl text-xs sm:text-sm font-semibold bg-[#F6FAF6] px-2.5 sm:px-3.5 py-2 text-[#111111] shadow-sm hover:bg-[#E8F5E9] active:scale-[0.97] transition-all"
              aria-expanded={menuOpen}
            >
              {menuOpen ? t(language, 'close') : t(language, 'menu')}
            </button>
          )}
          <Link to={profile ? roleHomePath(profile.role) : '/'} aria-label="Nutri-Track Home" className="min-w-0 shrink">
            <BrandLogo size="sm" />
          </Link>
          <span className="hidden md:inline-block rounded-full bg-[#E8F5E9] text-[#1B5E20] px-3.5 py-1 text-xs font-bold uppercase tracking-[0.1em] shadow-xs shrink-0">
            {workspaceLabel}
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-4 text-xs sm:text-sm shrink-0">
          <div
            className={`${!mobileBottom ? 'hidden sm:inline-flex' : 'inline-flex'} items-center rounded-xl bg-[#F6FAF6] p-0.5 sm:p-1 shadow-inner`}
            role="group"
            aria-label="Language"
          >
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`cursor-pointer px-2 sm:px-2.5 py-1 rounded-lg text-xs sm:text-sm transition-all ${
                language === 'en' ? 'bg-white font-bold text-[#1B5E20] shadow-sm' : 'text-[#555E55]'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLanguage('ha')}
              className={`cursor-pointer px-2 sm:px-2.5 py-1 rounded-lg text-xs sm:text-sm transition-all ${
                language === 'ha' ? 'bg-white font-bold text-[#1B5E20] shadow-sm' : 'text-[#555E55]'
              }`}
            >
              HA
            </button>
          </div>
          <span className="hidden lg:inline text-[15px] text-[#111111] font-semibold truncate max-w-[160px]">
            {profile?.full_name}
          </span>
          <button
            type="button"
            onClick={handleSignOut}
            className="rounded-xl text-xs sm:text-sm font-semibold text-[#111111] bg-white border border-[#D4DDD4] px-2.5 sm:px-4 py-2 sm:py-2.5 shadow-sm hover:border-[#1B5E20] hover:text-[#1B5E20] hover:shadow-md hover:-translate-y-0.5 active:scale-[0.97] transition-all cursor-pointer whitespace-nowrap"
          >
            {t(language, 'signOut')}
          </button>
        </div>
      </header>

      <div className="flex-1 flex relative">
        {/* Desktop Sidebar with Animated Active Pill */}
        <aside className="no-print hidden lg:flex lg:flex-col w-64 shrink-0 bg-white nt-shadow py-7 px-4 justify-between">
          <div>
            <div className="rounded-2xl bg-[#E8F5E9]/70 px-4 py-4 mb-6 shadow-xs">
              <p className="text-base font-bold text-[#111111] truncate">{profile?.full_name}</p>
              <p className="text-xs font-semibold text-[#1B5E20] uppercase tracking-[0.08em] mt-0.5">
                {profile?.role.replace('_', ' ')}
              </p>
            </div>
            <nav className="space-y-1.5" aria-label={workspaceLabel}>
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `relative block px-4 py-3 rounded-xl text-[15px] font-semibold transition-all duration-200 ${
                      isActive
                        ? 'text-white'
                        : 'text-[#111111] hover:bg-[#E8F5E9] hover:text-[#1B5E20] hover:translate-x-1'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <motion.span
                          layoutId="sidebar-active-pill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-xl bg-[#1B5E20] nt-shadow-green -z-0"
                        />
                      )}
                      <span className="relative z-10">{t(language, item.labelKey)}</span>
                    </>
                  )}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="px-3 pt-5 text-xs text-[#555E55] space-y-1">
            <p className="font-bold uppercase tracking-[0.1em] text-[#1B5E20]">{t(language, 'orgName')}</p>
            <p>{t(language, 'orgLocation')}</p>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {!mobileBottom && menuOpen && (
          <div className="no-print lg:hidden fixed inset-0 z-40 bg-black/40 backdrop-blur-xs" onClick={() => setMenuOpen(false)}>
            <aside className="w-76 max-w-[85vw] h-full bg-white p-5 sm:p-6 space-y-5 overflow-y-auto nt-shadow-lg flex flex-col justify-between" onClick={(e) => e.stopPropagation()}>
              <div className="space-y-5">
                <div className="flex justify-between items-center pb-2 gap-2">
                  <BrandLogo size="sm" />
                  <button type="button" onClick={() => setMenuOpen(false)} className="rounded-lg bg-[#F6FAF6] px-3 py-1.5 text-xs font-semibold shrink-0">
                    {t(language, 'close')}
                  </button>
                </div>
                <div className="rounded-xl bg-[#E8F5E9]/70 px-3.5 py-3">
                  <p className="text-sm font-bold text-[#111111] truncate">{profile?.full_name}</p>
                  <p className="text-[11px] font-semibold text-[#1B5E20] uppercase">{workspaceLabel}</p>
                </div>
                <nav className="space-y-1.5">
                  {navItems.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      className={({ isActive }) =>
                        `block px-4 py-3 rounded-xl text-[15px] font-semibold transition-all ${
                          isActive ? 'bg-[#1B5E20] text-white nt-shadow-green' : 'text-[#111111] hover:bg-[#E8F5E9]'
                        }`
                      }
                    >
                      {t(language, item.labelKey)}
                    </NavLink>
                  ))}
                </nav>
              </div>
              <div className="pt-4 border-t border-[#E2EAE2] flex items-center justify-between text-xs">
                <span className="font-semibold text-[#555E55]">{t(language, 'language')}</span>
                <div className="inline-flex rounded-lg bg-[#F6FAF6] p-1">
                  <button type="button" onClick={() => setLanguage('en')} className={`px-2.5 py-1 rounded ${language === 'en' ? 'bg-white font-bold text-[#1B5E20] shadow-xs' : 'text-[#555E55]'}`}>English</button>
                  <button type="button" onClick={() => setLanguage('ha')} className={`px-2.5 py-1 rounded ${language === 'ha' ? 'bg-white font-bold text-[#1B5E20] shadow-xs' : 'text-[#555E55]'}`}>Hausa</button>
                </div>
              </div>
            </aside>
          </div>
        )}

        {/* Main Content */}
        <main className={`flex-1 min-w-0 ${mobileBottom ? 'pb-24 lg:pb-14' : 'pb-14'}`}>
          <motion.div
            key={location.pathname}
            initial={prefersReduced ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-5xl mx-auto px-4 sm:px-8 lg:px-10 py-7 sm:py-10"
          >
            <Outlet />
          </motion.div>
        </main>
      </div>

      {/* Caregiver Mobile Bottom Bar with safe-area padding */}
      {mobileBottom && (
        <nav
          className="no-print lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white nt-shadow-lg px-1.5 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] grid gap-1"
          style={{ gridTemplateColumns: `repeat(${navItems.length}, minmax(0, 1fr))` }}
          aria-label="Primary mobile navigation"
        >
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `py-2.5 px-1 rounded-xl text-center text-[10.5px] min-[390px]:text-xs leading-tight font-bold tracking-tight flex items-center justify-center transition-all active:scale-95 ${
                  isActive
                    ? 'text-white bg-[#1B5E20] nt-shadow-green'
                    : 'text-[#555E55] hover:bg-[#E8F5E9] hover:text-[#1B5E20]'
                }`
              }
            >
              <span className="truncate">{t(language, item.mobileLabelKey ?? item.labelKey)}</span>
            </NavLink>
          ))}
        </nav>
      )}
    </div>
  )
}
