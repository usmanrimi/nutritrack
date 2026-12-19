import React, { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useAuth } from '../../context/AuthContext'
import * as api from '../../services/api'
import { t } from '../../i18n'
import { childSchema, formatAge, measurementSchema, todayIso } from '../../lib/validation'
import type {
  ChildRecord,
  ChildSex,
  MealSuggestion,
  MeasurementRecord,
  NotificationRecord,
  NutritionArticle,
  ProductRecord,
  ReferralRecord,
  ReminderCategory,
  ReminderRecord,
  ScreeningOutcome,
  ScreeningQuestion,
  ScreeningSession,
} from '../../types/db'
import {
  AudioGuideBar,
  btnAccent,
  btnPrimary,
  btnSubtle,
  CategoryTag,
  ClinicalDisclaimer,
  ErrorBanner,
  Eyebrow,
  inputClass,
  labelClass,
  LoadingState,
  SuccessBanner,
} from '../../components/UI'

// ============================================================================
// 1. HOME (DASHBOARD) — Exceptionally simple, progressive disclosure
// ============================================================================
export function CaregiverHome() {
  const { profile, language } = useAuth()
  const tr = (k: string) => t(language, k)
  const [children, setChildren] = useState<ChildRecord[]>([])
  const [measurements, setMeasurements] = useState<MeasurementRecord[]>([])
  const [reminders, setReminders] = useState<ReminderRecord[]>([])
  const [articles, setArticles] = useState<NutritionArticle[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([api.fetchChildren(), api.fetchMeasurements(), api.fetchReminders(), api.fetchArticles()])
      .then(([c, m, r, a]) => {
        setChildren(c)
        setMeasurements(m)
        setReminders(r)
        setArticles(a)
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load dashboard.'))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <LoadingState />

  const latestM = [...measurements].sort((a, b) => b.measurement_date.localeCompare(a.measurement_date))[0]
  const nextReminder = reminders.find((r) => r.status === 'upcoming')
  const tip = articles[0]

  return (
    <div className="space-y-10">
      {/* Soft-green welcoming header */}
      <section className="rounded-3xl bg-white nt-shadow-md px-6 py-7 sm:px-8 sm:py-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <Eyebrow>{tr('welcomeBack')}</Eyebrow>
          <h1 className="font-display text-3xl sm:text-[38px] font-bold text-[#111111]">
            {profile?.full_name.split(' ')[0]}
          </h1>
          <p className="text-base text-[#555E55]">{tr('cgHomeSub')}</p>
        </div>
        <Link to="/app/children?add=1" className={btnSubtle}>
          + {tr('addChild')}
        </Link>
      </section>

      <ErrorBanner message={error} />

      {/* Prominent primary action */}
      <section className="rounded-3xl bg-botanical-subtle text-white p-7 sm:p-9 nt-shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="space-y-2 max-w-xl">
          <Eyebrow onDark>{tr('growthCheckEyebrow')}</Eyebrow>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
            {tr('screenMyChild')}
          </h2>
          <p className="text-base text-white/85">{tr('screenMyChildSub')}</p>
        </div>
        <Link to="/app/screening" className={`${btnAccent} shrink-0 px-7 py-4 text-base`}>
          {tr('screenMyChild')} <span className="nt-arrow">→</span>
        </Link>
      </section>

      {/* Registered children */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold text-[#111111]">
            {tr('navMyChildren')}
          </h2>
          <Link to="/app/children" className="text-sm font-bold text-[#1B5E20] hover:underline underline-offset-4">
            {tr('manage')} ({children.length}) →
          </Link>
        </div>
        {children.length === 0 ? (
          <div className="nt-card p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-base text-[#555E55]">{tr('noChildrenYet')}</p>
            <Link to="/app/children?add=1" className={btnPrimary}>{tr('addChild')} <span className="nt-arrow">→</span></Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {children.map((c) => {
              const last = [...measurements].filter((m) => m.child_id === c.id).at(-1)
              return (
                <Link
                  key={c.id}
                  to={`/app/children/${c.id}`}
                  className="group nt-card nt-card-interactive p-5 sm:p-6 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-4">
                    <div className="h-12 w-12 rounded-2xl bg-[#E8F5E9] text-[#1B5E20] font-display font-bold text-xl flex items-center justify-center shadow-xs shrink-0">
                      {c.first_name[0]}
                    </div>
                    <div>
                      <p className="font-display text-xl font-bold text-[#111111]">{c.first_name}</p>
                      <p className="text-sm text-[#555E55] tabular-nums mt-0.5">
                        {formatAge(c.date_of_birth)}
                        {last ? ` · ${last.weight_kg} kg, ${last.height_cm} cm` : ` · ${tr('noMeasurementsYet')}`}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-xl bg-[#F6FAF6] group-hover:bg-[#1B5E20] group-hover:text-white text-[#1B5E20] text-sm font-bold px-3.5 py-2 transition-colors">
                    {tr('open')} →
                  </span>
                </Link>
              )
            })}
          </div>
        )}
      </section>

      {/* Mini growth trend for first child if measurements exist */}
      {children[0] && measurements.filter((m) => m.child_id === children[0].id).length >= 2 && (
        <section className="nt-card p-6 sm:p-7 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <Eyebrow>{tr('recentGrowthTrend')}</Eyebrow>
              <h2 className="font-display text-2xl font-bold text-[#111111] mt-1">
                {children[0].first_name} — {tr('weightHistoryKg')}
              </h2>
            </div>
            <Link to="/app/growth" className={btnSubtle}>
              {tr('fullCharts')} →
            </Link>
          </div>
          <div className="h-56 bg-[#F6FAF6] rounded-2xl p-3">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={measurements.filter((m) => m.child_id === children[0].id)}>
                <CartesianGrid stroke="#E2EAE2" strokeDasharray="3 3" />
                <XAxis dataKey="measurement_date" tick={{ fontSize: 12, fill: '#555E55' }} />
                <YAxis tick={{ fontSize: 12, fill: '#555E55' }} domain={['auto', 'auto']} />
                <Tooltip />
                <Line type="monotone" dataKey="weight_kg" name="Weight (kg)" stroke="#1B5E20" strokeWidth={3} dot={{ r: 5, fill: '#1B5E20', strokeWidth: 2, stroke: '#FFFFFF' }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {/* Latest update & Next follow-up */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="nt-card nt-card-interactive p-6 space-y-2.5 bg-white">
          <Eyebrow>{tr('latestMeasurement')}</Eyebrow>
          {latestM ? (
            <p className="text-base text-[#111111] tabular-nums leading-relaxed pt-1">
              <strong className="text-3xl font-bold text-[#1B5E20]">{latestM.weight_kg} kg</strong>{' '}
              {tr('weight')} &amp;{' '}
              <strong className="text-3xl font-bold text-[#1B5E20]">{latestM.height_cm} cm</strong>{' '}
              {tr('height')} <span className="block text-sm text-[#555E55] mt-1">{tr('recordedOn')} {latestM.measurement_date}</span>
            </p>
          ) : (
            <p className="text-base text-[#555E55] pt-1">{tr('noMeasurementsYet')}</p>
          )}
        </section>

        <section className="rounded-2xl bg-[#FFF8E1] nt-shadow hover:-translate-y-1 hover:shadow-xl transition-all p-6 space-y-2.5">
          <div className="flex justify-between items-center">
            <Eyebrow>{tr('upcomingReminder')}</Eyebrow>
            <Link to="/app/more/reminders" className="text-sm font-bold text-[#1B5E20] hover:underline">{tr('all')} →</Link>
          </div>
          {nextReminder ? (
            <p className="text-base text-[#111111] leading-relaxed pt-1">
              <strong className="text-lg">{language === 'ha' && nextReminder.title_ha ? nextReminder.title_ha : nextReminder.title}</strong>
              <span className="block text-sm text-[#555E55] mt-1 tabular-nums">
                {tr('due')} {nextReminder.due_date}{nextReminder.child?.first_name ? ` · ${nextReminder.child.first_name}` : ''}
              </span>
            </p>
          ) : (
            <p className="text-base text-[#555E55] pt-1">{tr('noUpcomingReminders')}</p>
          )}
        </section>
      </div>

      {/* One curated nutrition recommendation */}
      {tip && (
        <section className="nt-card nt-card-interactive p-7 space-y-3">
          <Eyebrow>{tr('nutritionEducation')} · {tip.age_range}</Eyebrow>
          <h3 className="font-display text-2xl font-bold text-[#111111]">
            {language === 'ha' && tip.title_ha ? tip.title_ha : tip.title_en}
          </h3>
          <p className="text-base text-[#555E55] max-w-2xl leading-relaxed">
            {language === 'ha' && tip.summary_ha ? tip.summary_ha : tip.summary_en}
          </p>
          <div className="pt-1">
            <Link to="/app/nutrition" className={btnSubtle}>
              {tr('openNutritionLib')} →
            </Link>
          </div>
        </section>
      )}

      <ClinicalDisclaimer language={language} compact />
    </div>
  )
}

// ============================================================================
// 2. MY CHILDREN
// ============================================================================
export function CaregiverChildren() {
  const { profile, language } = useAuth()
  const tr = (k: string) => t(language, k)
  const [params] = useSearchParams()
  const [children, setChildren] = useState<ChildRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(params.get('add') === '1')
  const [firstName, setFirstName] = useState('')
  const [dob, setDob] = useState('')
  const [sex, setSex] = useState<ChildSex>('female')
  const [location, setLocation] = useState(profile?.location ?? '')
  const [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const load = () => {
    api.fetchChildren().then(setChildren).catch((e) => setError(e.message)).finally(() => setLoading(false))
  }
  useEffect(load, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    const parsed = childSchema.safeParse({ firstName, dateOfBirth: dob, sex, location, consent })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please check the form.')
      return
    }
    setBusy(true)
    try {
      await api.registerCaregiverChild({
        firstName: parsed.data.firstName,
        dateOfBirth: parsed.data.dateOfBirth,
        sex: parsed.data.sex,
        location: parsed.data.location,
        consentGranted: true,
      })
      setFirstName('')
      setDob('')
      setConsent(false)
      setShowForm(false)
      setSuccess('Child registered and saved to the database.')
      load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to register child.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 rounded-2xl bg-white nt-shadow px-6 py-5">
        <div>
          <Eyebrow>{tr("profiles")}</Eyebrow><h1 className="text-3xl font-bold text-[#111111] mt-1">{tr("navMyChildren")}</h1>
        </div>
        <button type="button" onClick={() => setShowForm((s) => !s)} className={btnPrimary}>
          {showForm ? tr("close") : tr("addChild")}
        </button>
      </div>

      <ErrorBanner message={error} />
      <SuccessBanner message={success} />

      {showForm && (
        <form onSubmit={handleSubmit} className="nt-card p-6 space-y-4 max-w-xl">
          <h2 className="text-lg font-bold text-[#111111]">{tr("registerChildTitle")}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClass} htmlFor="c-fn">{tr("childNameLabel")}</label>
              <input id="c-fn" className={inputClass} value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
            </div>
            <div>
              <label className={labelClass} htmlFor="c-dob">{tr("dobLabel")}</label>
              <input id="c-dob" type="date" max={todayIso()} className={inputClass} value={dob} onChange={(e) => setDob(e.target.value)} required />
            </div>
            <div>
              <label className={labelClass} htmlFor="c-sex">{tr("sexLabel")}</label>
              <select id="c-sex" className={inputClass} value={sex} onChange={(e) => setSex(e.target.value as ChildSex)}>
                <option value="female">Female</option>
                <option value="male">Male</option>
                <option value="unspecified">Prefer not to say</option>
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="c-loc">{tr("locationOpt")}</label>
              <input id="c-loc" className={inputClass} value={location} onChange={(e) => setLocation(e.target.value)} />
            </div>
          </div>
          <label className="flex items-start gap-2.5 text-xs text-[#111111] cursor-pointer">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 accent-[#1B5E20]" />
            <span>I give guardian consent to store this child&apos;s growth and screening records in Nutri-Track.</span>
          </label>
          <button type="submit" disabled={busy} className={btnPrimary}>
            {busy ? 'Saving...' : '{tr("saveChild")}'}
          </button>
        </form>
      )}

      {loading ? (
        <LoadingState />
      ) : children.length === 0 ? (
        <p className="text-sm text-[#687168]">No children registered yet.</p>
      ) : (
        <div className="divide-y divide-[#E6ECE6] border-t border-b border-[#E6ECE6]">
          {children.map((c) => (
            <div key={c.id} className="py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-[#111111]">{c.first_name}</h2>
                <p className="text-xs text-[#687168] tabular-nums mt-0.5">
                  {formatAge(c.date_of_birth)} · DOB {c.date_of_birth} · {c.sex} · Code {c.public_code}
                </p>
              </div>
              <div className="flex gap-3">
                <Link to={`/app/children/${c.id}`} className={btnSubtle}>{tr("openProfile")}</Link>
                <Link to={`/app/screening?child=${c.id}`} className={btnPrimary}>Screen</Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ============================================================================
// 3. CHILD PROFILE (with photo upload, measurements, screenings, referrals)
// ============================================================================
export function ChildProfileView() {
  const { id } = useParams()
  const { user, profile, language } = useAuth()
  const tr = (k: string) => t(language, k)
  const [child, setChild] = useState<ChildRecord | null>(null)
  const [photoUrl, setPhotoUrl] = useState<string | null>(null)
  const [measurements, setMeasurements] = useState<MeasurementRecord[]>([])
  const [sessions, setSessions] = useState<ScreeningSession[]>([])
  const [referrals, setReferrals] = useState<ReferralRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [editName, setEditName] = useState('')
  const [editLocation, setEditLocation] = useState('')

  const load = async () => {
    if (!id) return
    try {
      const [allC, m, s, r] = await Promise.all([
        api.fetchChildren(),
        api.fetchMeasurements(id),
        api.fetchScreeningSessions(id),
        api.fetchReferrals(id),
      ])
      const found = allC.find((c) => c.id === id) ?? null
      setChild(found)
      if (found) {
        setEditName(found.first_name)
        setEditLocation(found.location ?? '')
        if (found.photo_path) {
          setPhotoUrl(await api.getChildPhotoSignedUrl(found.photo_path))
        }
      }
      setMeasurements(m)
      setSessions(s)
      setReferrals(r)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load child profile.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [id])

  const handlePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !child) return
    setError(null)
    try {
      const path = await api.uploadChildPhoto(child.id, file)
      setPhotoUrl(await api.getChildPhotoSignedUrl(path))
      setMsg('Photo uploaded securely to private storage.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.')
    }
  }

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!child || !user || !profile) return
    try {
      await api.updateChild(child.id, { first_name: editName.trim(), location: editLocation.trim() || null })
      await api.writeAuditLog(user.id, profile.role, 'update_child', 'child', child.id)
      setEditing(false)
      setMsg('Child profile updated.')
      load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed.')
    }
  }

  if (loading) return <LoadingState />
  if (!child) return <p className="text-sm text-[#687168]">Child record not found or access denied.</p>

  const latest = measurements.at(-1)

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 rounded-2xl bg-white nt-shadow px-6 py-6">
        <div className="flex items-center gap-4">
          {photoUrl ? (
            <img src={photoUrl} alt={child.first_name} className="h-16 w-16 object-cover border border-[#E6ECE6]" />
          ) : (
            <div className="h-16 w-16 bg-[#E8F5E9] text-[#1B5E20] font-bold text-xl flex items-center justify-center">
              {child.first_name[0]}
            </div>
          )}
          <div>
            <Eyebrow>Code {child.public_code}</Eyebrow>
            <h1 className="text-3xl font-bold text-[#111111]">{child.first_name}</h1>
            <p className="text-xs text-[#687168] tabular-nums">
              {formatAge(child.date_of_birth)} · DOB {child.date_of_birth} · {child.sex}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setEditing((v) => !v)} className={btnSubtle}>
            {editing ? tr("cancelEdit") : tr("editDetails")}
          </button>
          <Link to={profile?.role === 'health_worker' ? `/health-worker/screening?child=${child.id}` : `/app/screening?child=${child.id}`} className={btnPrimary}>
            New Screening
          </Link>
        </div>
      </div>

      <ErrorBanner message={error} />
      <SuccessBanner message={msg} />

      {editing && (
        <form onSubmit={handleSaveEdit} className="nt-card p-5 space-y-4 max-w-lg">
          <div>
            <label className={labelClass}>Name</label>
            <input className={inputClass} value={editName} onChange={(e) => setEditName(e.target.value)} required />
          </div>
          <div>
            <label className={labelClass}>Location</label>
            <input className={inputClass} value={editLocation} onChange={(e) => setEditLocation(e.target.value)} />
          </div>
          <div>
            <label className={labelClass}>Optional Photograph (private storage, max 3MB)</label>
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhoto} className="text-xs" />
          </div>
          <button type="submit" className={btnPrimary}>Save Changes</button>
        </form>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 border-t border-b border-[#E6ECE6] divide-x divide-[#E6ECE6]">
        <div className="py-4 pr-4">
          <p className="text-xs text-[#687168]">{tr("latestWeight")}</p>
          <p className="text-2xl font-bold text-[#1B5E20] tabular-nums">{latest ? `${latest.weight_kg} kg` : '—'}</p>
        </div>
        <div className="py-4 px-4">
          <p className="text-xs text-[#687168]">{tr("latestHeight")}</p>
          <p className="text-2xl font-bold text-[#1B5E20] tabular-nums">{latest ? `${latest.height_cm} cm` : '—'}</p>
        </div>
        <div className="py-4 pl-4 col-span-2 sm:col-span-1 border-t sm:border-t-0 border-[#E6ECE6]">
          <p className="text-xs text-[#687168]">{tr("totalScreenings")}</p>
          <p className="text-2xl font-bold text-[#111111] tabular-nums">{sessions.length}</p>
        </div>
      </div>

      {/* Measurements */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-[#111111]">{tr("measurementHistory")}</h2>
        {measurements.length === 0 ? (
          <p className="text-sm text-[#687168]">No measurements recorded yet.</p>
        ) : (
          <div className="overflow-x-auto nt-card p-4 sm:p-5">
            <table className="w-full min-w-[520px] text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#111111] text-[11px] uppercase tracking-[0.1em] text-[#687168]">
                  <th className="py-2.5 pr-4">Date</th>
                  <th className="py-2.5 pr-4">Weight (kg)</th>
                  <th className="py-2.5 pr-4">Height (cm)</th>
                  <th className="py-2.5">Context</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6ECE6]">
                {[...measurements].reverse().map((m) => (
                  <tr key={m.id}>
                    <td className="py-3 pr-4 tabular-nums font-medium">{m.measurement_date}</td>
                    <td className="py-3 pr-4 tabular-nums font-semibold">{m.weight_kg}</td>
                    <td className="py-3 pr-4 tabular-nums font-semibold">{m.height_cm}</td>
                    <td className="py-3 text-xs text-[#687168] capitalize">{m.measurement_context ?? 'routine'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Screenings */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-[#111111]">{tr("screeningHistory")}</h2>
        {sessions.length === 0 ? (
          <p className="text-sm text-[#687168]">No screening assessments recorded yet.</p>
        ) : (
          <div className="divide-y divide-[#E6ECE6] border-t border-b border-[#E6ECE6]">
            {sessions.map((s) => (
              <div key={s.id} className="py-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-[#687168] tabular-nums">
                    {s.conducted_at.slice(0, 10)} · Age {s.age_months_at_screening} mo
                  </span>
                  <CategoryTag category={s.outcome?.category} language={language} />
                </div>
                <p className="text-sm text-[#111111]">{s.outcome?.explanation}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Referrals */}
      {referrals.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-[#111111]">Referrals</h2>
          <div className="divide-y divide-[#E6ECE6] border-t border-b border-[#E6ECE6]">
            {referrals.map((r) => (
              <div key={r.id} className="py-4 space-y-1">
                <div className="flex justify-between gap-2">
                  <span className="font-semibold text-sm">{r.facility_name_text}</span>
                  <span className="text-xs uppercase font-semibold text-[#1B5E20]">{r.status}</span>
                </div>
                <p className="text-xs text-[#687168]">{r.reason}</p>
                <p className="text-xs text-[#687168] tabular-nums">Date: {r.referral_date}{r.follow_up_date ? ` · Follow-up: ${r.follow_up_date}` : ''}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

// ============================================================================
// 4. GROWTH TRACKING
// ============================================================================
export function GrowthTrackingView() {
  const { user, language } = useAuth()
  const tr = (k: string) => t(language, k)
  const [children, setChildren] = useState<ChildRecord[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [measurements, setMeasurements] = useState<MeasurementRecord[]>([])
  const [weight, setWeight] = useState('')
  const [height, setHeight] = useState('')
  const [date, setDate] = useState(todayIso())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  useEffect(() => {
    api.fetchChildren().then((list) => {
      setChildren(list)
      if (list[0]) setSelectedId(list[0].id)
    })
  }, [])

  useEffect(() => {
    if (selectedId) api.fetchMeasurements(selectedId).then(setMeasurements).catch((e) => setError(e.message))
  }, [selectedId])

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !selectedId) return
    setError(null)
    setSuccess(null)
    const parsed = measurementSchema.safeParse({ measurementDate: date, weightKg: weight, heightCm: height })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid measurement.')
      return
    }
    setBusy(true)
    try {
      await api.addMeasurement({
        childId: selectedId,
        measurementDate: parsed.data.measurementDate,
        weightKg: parsed.data.weightKg,
        heightCm: parsed.data.heightCm,
        recordedBy: user.id,
      })
      setWeight('')
      setHeight('')
      setSuccess('Measurement saved.')
      setMeasurements(await api.fetchMeasurements(selectedId))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save measurement.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 rounded-2xl bg-white nt-shadow px-6 py-5">
        <div>
          <Eyebrow>{tr("growthHistory")}</Eyebrow><h1 className="text-3xl font-bold text-[#111111] mt-1">{tr("weightAndHeight")}</h1>
          <p className="text-xs text-[#687168] mt-1">
            Chronological recorded values only. Clinical reference curves are shown only when
            approved WHO reference data is configured.
          </p>
        </div>
        {children.length > 0 && (
          <select className={`${inputClass} sm:w-56`} value={selectedId} onChange={(e) => setSelectedId(e.target.value)}>
            {children.map((c) => <option key={c.id} value={c.id}>{c.first_name}</option>)}
          </select>
        )}
      </div>

      <ErrorBanner message={error} />
      <SuccessBanner message={success} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-[#E8F5E9]/40 p-5 space-y-2">
          <h2 className="text-sm font-bold text-[#111111]">Weight (kg)</h2>
          <div className="h-60 bg-white border border-[#E6ECE6] p-3">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={measurements}>
                <CartesianGrid stroke="#E6ECE6" strokeDasharray="3 3" />
                <XAxis dataKey="measurement_date" tick={{ fontSize: 11, fill: '#687168' }} />
                <YAxis tick={{ fontSize: 11, fill: '#687168' }} domain={['auto', 'auto']} />
                <Tooltip />
                <Line type="monotone" dataKey="weight_kg" name="Weight (kg)" stroke="#1B5E20" strokeWidth={2.5} dot={{ r: 4, fill: '#1B5E20' }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="bg-[#E8F5E9]/40 p-5 space-y-2">
          <h2 className="text-sm font-bold text-[#111111]">Height / Length (cm)</h2>
          <div className="h-60 bg-white border border-[#E6ECE6] p-3">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={measurements}>
                <CartesianGrid stroke="#E6ECE6" strokeDasharray="3 3" />
                <XAxis dataKey="measurement_date" tick={{ fontSize: 11, fill: '#687168' }} />
                <YAxis tick={{ fontSize: 11, fill: '#687168' }} domain={['auto', 'auto']} />
                <Tooltip />
                <Line type="monotone" dataKey="height_cm" name="Height (cm)" stroke="#4CAF50" strokeWidth={2.5} dot={{ r: 4, fill: '#4CAF50' }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {selectedId && (
        <form onSubmit={handleAdd} className="nt-card p-6 space-y-4">
          <h2 className="text-base font-bold text-[#111111]">{tr("addMeasurement")}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
            <div>
              <label className={labelClass}>Date</label>
              <input type="date" max={todayIso()} className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} required />
            </div>
            <div>
              <label className={labelClass}>Weight (kg)</label>
              <input type="number" step="0.1" className={inputClass} value={weight} onChange={(e) => setWeight(e.target.value)} required />
            </div>
            <div>
              <label className={labelClass}>Height (cm)</label>
              <input type="number" step="0.1" className={inputClass} value={height} onChange={(e) => setHeight(e.target.value)} required />
            </div>
            <button type="submit" disabled={busy} className={btnPrimary}>
              {busy ? 'Saving...' : 'Save'}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}

// ============================================================================
// 5. SCREENING WORKFLOW (Used by both Caregiver & Health Worker)
// ============================================================================
export function ScreeningWorkflow() {
  const { user, profile, language } = useAuth()
  const [params] = useSearchParams()
  const [children, setChildren] = useState<ChildRecord[]>([])
  const [questions, setQuestions] = useState<ScreeningQuestion[]>([])
  const [childId, setChildId] = useState('')
  const [date, setDate] = useState(todayIso())
  const [weight, setWeight] = useState('')
  const [height, setHeight] = useState('')
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [outcome, setOutcome] = useState<ScreeningOutcome | null>(null)

  useEffect(() => {
    Promise.all([api.fetchChildren(), api.fetchScreeningQuestions()])
      .then(([c, q]) => {
        setChildren(c)
        setQuestions(q)
        const preset = params.get('child')
        setChildId(c.find((x) => x.id === preset)?.id ?? c[0]?.id ?? '')
        const defaults: Record<string, string> = {}
        for (const item of q) {
          defaults[item.code] = item.response_type === 'boolean' ? 'false' : item.options?.[0]?.value ?? ''
        }
        setAnswers(defaults)
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !profile) return
    setError(null)
    const child = children.find((c) => c.id === childId)
    if (!child) {
      setError('Please select a registered child.')
      return
    }
    const parsed = measurementSchema.safeParse({ measurementDate: date, weightKg: weight, heightCm: height })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid measurements.')
      return
    }
    setBusy(true)
    try {
      const res = await api.submitScreeningSession({
        child,
        measurementDate: parsed.data.measurementDate,
        weightKg: parsed.data.weightKg,
        heightCm: parsed.data.heightCm,
        answers: questions.map((q) => ({ questionId: q.id, code: q.code, value: answers[q.code] ?? '' })),
        caregiverNotes: profile.role === 'caregiver' ? notes : undefined,
        professionalNotes: profile.role !== 'caregiver' ? notes : undefined,
        conductedBy: user.id,
        actorRole: profile.role,
      })
      setOutcome(res.outcome)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save screening.')
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <LoadingState />

  if (outcome) {
    return (
      <div className="max-w-2xl space-y-6">
        <div className="nt-card nt-shadow-md p-6 sm:p-8 space-y-4">
          <CategoryTag category={outcome.category} language={language} />
          <h1 className="text-2xl font-bold text-[#111111]">{outcome.headline}</h1>
          <p className="text-base text-[#111111] leading-relaxed">{outcome.explanation}</p>
        </div>

        <div className="space-y-2">
          <h2 className="text-sm font-bold uppercase tracking-[0.08em] text-[#111111]">Recorded basis</h2>
          <ul className="space-y-1.5 text-sm text-[#687168]">
            {outcome.basis.map((b) => <li key={b}>· {b}</li>)}
          </ul>
        </div>

        <div className="space-y-2">
          <h2 className="text-sm font-bold uppercase tracking-[0.08em] text-[#111111]">Recommended next steps</h2>
          <ul className="space-y-1.5 text-sm text-[#111111]">
            {outcome.recommended_next_steps.map((s) => <li key={s}>· {s}</li>)}
          </ul>
        </div>

        <ClinicalDisclaimer language={language} />

        <div className="flex gap-3">
          <button type="button" onClick={() => { setOutcome(null); setWeight(''); setHeight('') }} className={btnSubtle}>
            Record Another
          </button>
          <Link to={profile?.role === 'health_worker' ? '/health-worker' : '/app'} className={btnPrimary}>
            Return Home
          </Link>
        </div>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-2xl space-y-8">
      <div className="rounded-2xl bg-white nt-shadow px-6 py-5 space-y-1">
        <Eyebrow>{t(language, "assessment")}</Eyebrow><h1 className="text-3xl font-bold text-[#111111]">{t(language, "screenAChild")}</h1>
        <p className="text-sm text-[#687168]">{t(language, 'screenSub')}</p>
      </div>

      <ErrorBanner message={error} />

      {children.length === 0 ? (
        <p className="text-sm text-[#687168]">{t(language, 'noChildrenYet')}</p>
      ) : (
        <>
          <section className="space-y-4">
            <h2 className="text-base font-bold text-[#111111]">{t(language, "step1Child")}</h2>
            <div>
              <label className={labelClass}>{t(language, 'child')}</label>
              <select className={inputClass} value={childId} onChange={(e) => setChildId(e.target.value)}>
                {children.map((c) => <option key={c.id} value={c.id}>{c.first_name} ({formatAge(c.date_of_birth)})</option>)}
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className={labelClass}>Date *</label>
                <input type="date" max={todayIso()} className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} required />
              </div>
              <div>
                <label className={labelClass}>Weight (kg) *</label>
                <input type="number" step="0.1" className={inputClass} value={weight} onChange={(e) => setWeight(e.target.value)} required />
              </div>
              <div>
                <label className={labelClass}>Height / Length (cm) *</label>
                <input type="number" step="0.1" className={inputClass} value={height} onChange={(e) => setHeight(e.target.value)} required />
              </div>
            </div>
          </section>

          <section className="space-y-4 pt-4 border-t border-[#E6ECE6]">
            <h2 className="text-base font-bold text-[#111111]">{t(language, "step2Questions")}</h2>
            {questions.map((q) => (
              <div key={q.id}>
                <label className={labelClass}>
                  {language === 'ha' ? q.question_ha : q.question_en}
                </label>
                {q.response_type === 'boolean' ? (
                  <select
                    className={inputClass}
                    value={answers[q.code] ?? 'false'}
                    onChange={(e) => setAnswers({ ...answers, [q.code]: e.target.value })}
                  >
                    <option value="false">{t(language, "no")}</option>
                    <option value="true">{t(language, "yes")}</option>
                  </select>
                ) : (
                  <select
                    className={inputClass}
                    value={answers[q.code] ?? ''}
                    onChange={(e) => setAnswers({ ...answers, [q.code]: e.target.value })}
                  >
                    {(q.options ?? []).map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                )}
              </div>
            ))}
            <div>
              <label className={labelClass}>Additional Notes (optional)</label>
              <textarea rows={3} className={inputClass} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
          </section>

          <ClinicalDisclaimer language={language} compact />

          <button type="submit" disabled={busy} className={btnPrimary}>
            {busy ? t(language, "savingAssessment") : t(language, "saveScreening")}
          </button>
        </>
      )}
    </form>
  )
}

// ============================================================================
// 6. NUTRITION (Articles + Local Nigerian Meals)
// ============================================================================
export function CaregiverNutrition() {
  const { language } = useAuth()
  const [tab, setTab] = useState<'articles' | 'meals'>('articles')
  const [articles, setArticles] = useState<NutritionArticle[]>([])
  const [meals, setMeals] = useState<MealSuggestion[]>([])
  const [selected, setSelected] = useState<NutritionArticle | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([api.fetchArticles(), api.fetchMeals()])
      .then(([a, m]) => { setArticles(a); setMeals(m) })
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <LoadingState />

  if (selected) {
    return (
      <article className="max-w-2xl space-y-6">
        <button type="button" onClick={() => setSelected(null)} className="text-sm font-semibold text-[#1B5E20] underline underline-offset-4 cursor-pointer">
          Back to Nutrition
        </button>
        <Eyebrow>{selected.topic} · {selected.age_range} · {selected.read_minutes} min read</Eyebrow>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#111111]">
          {language === 'ha' && selected.title_ha ? selected.title_ha : selected.title_en}
        </h1>
        {!selected.hausa_reviewed && language === 'ha' && (
          <p className="text-sm bg-[#FFF8E1] text-[#6B4F00] px-4 py-2 inline-block">
            Hausa translation awaiting professional clinical review.
          </p>
        )}
        {selected.audio_duration && (
          <AudioGuideBar
            title={language === 'ha' && selected.title_ha ? selected.title_ha : selected.title_en}
            duration={selected.audio_duration}
            language={language}
          />
        )}
        <div className="space-y-4 text-[17px] text-[#111111]/90 leading-[1.75]">
          {(language === 'ha' && selected.body_ha?.length ? selected.body_ha : selected.body_en).map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
        <ClinicalDisclaimer language={language} compact />
      </article>
    )
  }

  return (
    <div className="space-y-9">
      {/* Editorial image-led nutrition banner */}
      <section className="grid grid-cols-1 lg:grid-cols-12 rounded-3xl bg-white nt-shadow-md items-center overflow-hidden">
        <div className="lg:col-span-6 p-7 sm:p-9 space-y-3">
          <Eyebrow>{t(language, "eduLocalFoods")}</Eyebrow><h1 className="font-display text-3xl sm:text-4xl font-bold text-[#111111]">{t(language, "nutritionLibrary")}</h1><p className="text-base text-[#111111]/80 leading-relaxed">{t(language, "nutritionLibSub")}</p>
        </div>
        <div className="lg:col-span-6">
          <img
            src="/images/local-foods.jpg"
            alt="Locally familiar Nigerian foods including millet, sorghum, leafy greens, groundnuts, beans, sweet potato and egg"
            width={1152}
            height={864}
            loading="lazy"
            className="w-full h-56 sm:h-68 lg:h-full object-cover"
          />
        </div>
      </section>

      <div className="flex gap-6 border-b border-[#E6ECE6]">
        <button type="button" onClick={() => setTab('articles')} className={`pb-3 text-sm font-semibold -mb-px cursor-pointer ${tab === 'articles' ? 'border-b-2 border-[#1B5E20] text-[#1B5E20]' : 'text-[#687168]'}`}>
          {t(language, "guides")} ({articles.length})
        </button>
        <button type="button" onClick={() => setTab('meals')} className={`pb-3 text-sm font-semibold -mb-px cursor-pointer ${tab === 'meals' ? 'border-b-2 border-[#1B5E20] text-[#1B5E20]' : 'text-[#687168]'}`}>
          {t(language, "localMeals")} ({meals.length})
        </button>
      </div>

      {tab === 'articles' ? (
        <div className="divide-y divide-[#E6ECE6] border-t border-b border-[#E6ECE6]">
          {articles.map((a) => (
            <button key={a.id} type="button" onClick={() => setSelected(a)} className="w-full text-left py-5 flex justify-between gap-4 hover:bg-[#F9FBF9] px-2 -mx-2 cursor-pointer">
              <div className="space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#1B5E20]">{a.topic} · {a.age_range}</p>
                <h2 className="text-lg font-bold text-[#111111]">{language === 'ha' && a.title_ha ? a.title_ha : a.title_en}</h2>
                <p className="text-sm text-[#687168]">{language === 'ha' && a.summary_ha ? a.summary_ha : a.summary_en}</p>
              </div>
              <span className="text-xs font-semibold text-[#1B5E20] shrink-0 self-center">{t(language, "read")}</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="divide-y divide-[#E6ECE6] border-t border-b border-[#E6ECE6]">
          {meals.map((m) => (
            <div key={m.id} className="py-6 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#1B5E20]">
                {m.age_range} · {m.meal_type} · {m.budget_tier}{m.prep_time ? ` · ${m.prep_time}` : ''}
              </p>
              <h2 className="font-display text-2xl font-bold text-[#111111]">
                {language === 'ha' && m.name_ha ? m.name_ha : m.name_en}
              </h2>
              <p className="text-base text-[#687168] max-w-2xl">{m.description}</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2 text-[15px]">
                <div className="bg-[#F7FAF7] p-4 space-y-1.5">
                  <p className="text-xs font-bold uppercase tracking-[0.1em] text-[#1B5E20]">{t(language, "ingredients")}</p>
                  <ul className="space-y-1 text-[#111111]">
                    {m.ingredients.map((ing) => <li key={ing}>· {ing}</li>)}
                  </ul>
                </div>
                <div className="bg-[#F7FAF7] p-4 space-y-1.5">
                  <p className="text-xs font-bold uppercase tracking-[0.1em] text-[#1B5E20]">{t(language, "preparation")}</p>
                  <ol className="space-y-1 text-[#111111]">
                    {(m.preparation_steps ?? []).map((st, idx) => (
                      <li key={idx}><span className="font-bold text-[#1B5E20] mr-1.5">{idx + 1}.</span>{st}</li>
                    ))}
                  </ol>
                </div>
              </div>
              {m.allergy_note && (
                <p className="text-sm text-[#6B4F00] bg-[#FFF8E1] px-4 py-2.5">
                  <strong>Allergy note:</strong> {m.allergy_note}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ============================================================================
// 7. MORE (Reminders, Referrals, Notifications, Cereal Mix)
// ============================================================================
export function CaregiverMore() {
  const { profile, language, signOut } = useAuth()
  const tr = (k: string) => t(language, k)
  return (
    <div className="max-w-xl space-y-6">
      <div className="rounded-2xl bg-white nt-shadow px-6 py-5">
        <Eyebrow>{tr("accountAndTools")}</Eyebrow><h1 className="text-3xl font-bold text-[#111111] mt-1">{tr("navMore")}</h1>
        <p className="text-sm text-[#687168] mt-1">{profile?.full_name} · {profile?.email}</p>
      </div>
      <div className="divide-y divide-[#E6ECE6] border-t border-b border-[#E6ECE6]">
        {[
          { to: '/app/more/reminders', title: tr('remindersTitle'), desc: tr('remindersDesc') },
          { to: '/app/more/referrals', title: tr('referralsTitle'), desc: tr('referralsDesc') },
          { to: '/app/more/notifications', title: tr('notificationsTitle'), desc: tr('notificationsDesc') },
          { to: '/app/more/product', title: tr('productTitle'), desc: tr('productDesc') },
        ].map((item) => (
          <Link key={item.to} to={item.to} className="py-4 flex justify-between items-center hover:bg-[#F9FBF9] px-2 -mx-2">
            <div>
              <p className="text-base font-bold text-[#111111]">{item.title}</p>
              <p className="text-xs text-[#687168]">{item.desc}</p>
            </div>
            <span className="text-xs font-semibold text-[#1B5E20]">Open</span>
          </Link>
        ))}
      </div>
      <button type="button" onClick={() => signOut()} className={btnSubtle}>{tr("signOut")}</button>
    </div>
  )
}

export function CaregiverReminders() {
  const { user } = useAuth()
  const [children, setChildren] = useState<ChildRecord[]>([])
  const [reminders, setReminders] = useState<ReminderRecord[]>([])
  const [childId, setChildId] = useState('')
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState<ReminderCategory>('measurement')
  const [dueDate, setDueDate] = useState(todayIso())
  const [error, setError] = useState<string | null>(null)

  const load = () => {
    Promise.all([api.fetchChildren(), api.fetchReminders()]).then(([c, r]) => {
      setChildren(c)
      if (!childId && c[0]) setChildId(c[0].id)
      setReminders(r)
    }).catch((e) => setError(e.message))
  }
  useEffect(load, [])

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !childId || !title.trim()) return
    try {
      await api.createReminder({ childId, userId: user.id, title: title.trim(), category, dueDate })
      setTitle('')
      load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save reminder.')
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      <Link to="/app/more" className="text-xs font-semibold text-[#1B5E20] underline underline-offset-4">Back to More</Link>
      <h1 className="text-3xl font-bold text-[#111111]">Reminders</h1>
      <ErrorBanner message={error} />
      <div className="divide-y divide-[#E6ECE6] border-t border-b border-[#E6ECE6]">
        {reminders.map((r) => (
          <div key={r.id} className="py-4 flex flex-wrap justify-between items-center gap-3">
            <div>
              <p className="text-xs uppercase font-semibold text-[#1B5E20]">{r.category} · {r.due_date} · {r.status}</p>
              <p className="text-sm font-bold text-[#111111]">{r.title}</p>
            </div>
            <button
              type="button"
              onClick={async () => { await api.updateReminderStatus(r.id, r.status === 'completed' ? 'upcoming' : 'completed'); load() }}
              className={btnSubtle}
            >
              {r.status === 'completed' ? 'Reopen' : 'Mark Done'}
            </button>
          </div>
        ))}
      </div>
      {children.length > 0 && (
        <form onSubmit={handleAdd} className="nt-card p-5 space-y-3">
          <h2 className="text-sm font-bold">Add Reminder</h2>
          <input className={inputClass} placeholder="Reminder title" value={title} onChange={(e) => setTitle(e.target.value)} required />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select className={inputClass} value={childId} onChange={(e) => setChildId(e.target.value)}>
              {children.map((c) => <option key={c.id} value={c.id}>{c.first_name}</option>)}
            </select>
            <select className={inputClass} value={category} onChange={(e) => setCategory(e.target.value as ReminderCategory)}>
              <option value="measurement">Measurement</option>
              <option value="clinic">Clinic</option>
              <option value="followup">Follow-up</option>
              <option value="learning">Learning</option>
            </select>
            <input type="date" className={inputClass} value={dueDate} onChange={(e) => setDueDate(e.target.value)} required />
          </div>
          <button type="submit" className={btnPrimary}>Save Reminder</button>
        </form>
      )}
    </div>
  )
}

export function CaregiverReferrals() {
  const [refs, setRefs] = useState<ReferralRecord[]>([])
  useEffect(() => { api.fetchReferrals().then(setRefs) }, [])
  return (
    <div className="max-w-2xl space-y-6">
      <Link to="/app/more" className="text-xs font-semibold text-[#1B5E20] underline underline-offset-4">Back to More</Link>
      <h1 className="text-3xl font-bold text-[#111111]">Referrals</h1>
      {refs.length === 0 ? (
        <p className="text-sm text-[#687168]">No clinic referrals recorded.</p>
      ) : (
        <div className="divide-y divide-[#E6ECE6] border-t border-b border-[#E6ECE6]">
          {refs.map((r) => (
            <div key={r.id} className="py-4 space-y-1">
              <div className="flex justify-between">
                <p className="font-bold text-sm">{r.facility_name_text}</p>
                <span className="text-xs uppercase font-semibold text-[#1B5E20]">{r.status}</span>
              </div>
              <p className="text-sm text-[#111111]/85">{r.reason}</p>
              <p className="text-xs text-[#687168] tabular-nums">Child: {r.child?.first_name} · Date: {r.referral_date}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function CaregiverNotifications() {
  const [items, setItems] = useState<NotificationRecord[]>([])
  const load = () => { api.fetchNotifications().then(setItems) }
  useEffect(load, [])
  return (
    <div className="max-w-2xl space-y-6">
      <Link to="/app/more" className="text-xs font-semibold text-[#1B5E20] underline underline-offset-4">Back to More</Link>
      <h1 className="text-3xl font-bold text-[#111111]">Notifications</h1>
      <div className="divide-y divide-[#E6ECE6] border-t border-b border-[#E6ECE6]">
        {items.map((n) => (
          <div key={n.id} className="py-4 flex justify-between gap-4">
            <div>
              <p className="text-xs text-[#687168]">{n.created_at.slice(0, 10)} · {n.delivery_status.replace('_', ' ')}</p>
              <p className={`text-sm ${n.is_read ? 'text-[#687168]' : 'font-bold text-[#111111]'}`}>{n.title}</p>
              <p className="text-xs text-[#687168] mt-0.5">{n.body}</p>
            </div>
            {!n.is_read && (
              <button type="button" onClick={async () => { await api.markNotificationRead(n.id); load() }} className={btnSubtle}>
                Mark Read
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

export function CaregiverProduct() {
  const { user, profile } = useAuth()
  const [product, setProduct] = useState<ProductRecord | null>(null)
  const [phone, setPhone] = useState(profile?.phone ?? '')
  const [qty, setQty] = useState(1)
  const [note, setNote] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => { api.fetchProduct().then(setProduct) }, [])
  if (!product) return <LoadingState />

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!phone.trim() || !profile) return
    try {
      await api.submitProductEnquiry({
        productId: product.id,
        userId: user?.id,
        fullName: profile.full_name,
        phone: phone.trim(),
        email: profile.email,
        quantity: qty,
        location: profile.location ?? undefined,
        note: note || undefined,
      })
      setMsg('Enquiry saved to the database. Online payments are not yet enabled; the Goldfield team will contact you.')
      setNote('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save enquiry.')
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      <Link to="/app/more" className="text-xs font-semibold text-[#1B5E20] underline underline-offset-4">Back to More</Link>
      <div>
        <Eyebrow>{product.manufacturer}</Eyebrow>
        <h1 className="text-3xl font-bold text-[#111111] mt-1">{product.name}</h1>
        <p className="text-2xl font-bold text-[#1B5E20] tabular-nums mt-2">
          {product.price_ngn ? `₦${product.price_ngn.toLocaleString()}` : 'Price on enquiry'} · <span className="text-xs font-semibold">{product.availability}</span>
        </p>
      </div>
      <p className="text-sm text-[#111111]/85 leading-relaxed">{product.description}</p>
      <div className="bg-[#FFF8E1] rounded-xl nt-shadow p-4 text-xs text-[#111111]">{product.disclaimer}</div>
      <ErrorBanner message={error} />
      <SuccessBanner message={msg} />
      <form onSubmit={handleSubmit} className="nt-card p-5 space-y-3">
        <h2 className="text-sm font-bold">Submit Product Enquiry (No online payment)</h2>
        <div className="grid grid-cols-1 sm:grid-cols-1 sm:grid-cols-2 gap-3">
          <input className={inputClass} placeholder="Phone number *" value={phone} onChange={(e) => setPhone(e.target.value)} required />
          <input type="number" min={1} className={inputClass} value={qty} onChange={(e) => setQty(Number(e.target.value))} />
        </div>
        <input className={inputClass} placeholder="Location / note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
        <button type="submit" className={btnPrimary}>Save Enquiry</button>
      </form>
    </div>
  )
}
