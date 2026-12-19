import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import * as api from '../../services/api'
import { t } from '../../i18n'
import { deleteDraft, listDrafts, saveDraft, type MeasurementDraft } from '../../services/offlineDrafts'
import { formatAge, todayIso } from '../../lib/validation'
import type { ChildRecord, ChildSex, FollowUpRecord, FollowUpStatus, ReferralRecord, ReferralStatus } from '../../types/db'
import { btnPrimary, btnSubtle, ErrorBanner, Eyebrow, inputClass, labelClass, LoadingState, SuccessBanner } from '../../components/UI'

export function HealthWorkerOverview() {
  const { language } = useAuth()
  const tr = (k: string) => t(language, k)
  const [children, setChildren] = useState<ChildRecord[]>([])
  const [screeningsCount, setScreeningsCount] = useState(0)
  const [followUps, setFollowUps] = useState<FollowUpRecord[]>([])
  const [referrals, setReferrals] = useState<ReferralRecord[]>([])
  const [drafts, setDrafts] = useState<MeasurementDraft[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      api.fetchChildren(),
      api.fetchScreeningSessions(),
      api.fetchFollowUps(),
      api.fetchReferrals(),
      listDrafts(),
    ])
      .then(([c, s, f, r, d]) => {
        setChildren(c)
        setScreeningsCount(s.length)
        setFollowUps(f)
        setReferrals(r)
        setDrafts(d)
      })
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <LoadingState />

  const dueFollowUps = followUps.filter((f) => f.status === 'scheduled').length
  const activeRefs = referrals.filter((r) => !['completed', 'cancelled'].includes(r.status)).length

  return (
    <div className="space-y-8">
      <section className="rounded-3xl bg-white nt-shadow-md px-6 py-7 sm:px-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <Eyebrow>{tr('hwWorkspace')}</Eyebrow>
          <h1 className="font-display text-3xl sm:text-[36px] font-bold text-[#111111]">{tr('navOverview')}</h1>
          <p className="text-[15px] text-[#555E55]">{tr('hwSub')}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link to="/health-worker/children" className={btnSubtle}>+ {tr('registerChildBtn')}</Link>
          <Link to="/health-worker/screening" className={btnPrimary}>{tr('newScreening')} <span className="nt-arrow">→</span></Link>
        </div>
      </section>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
        <div className="nt-card nt-card-interactive p-5"><p className="text-3xl sm:text-4xl font-bold text-[#1B5E20] tabular-nums">{children.length}</p><p className="text-sm text-[#555E55] mt-1 font-medium">{tr('assignedChildren')}</p></div>
        <div className="nt-card nt-card-interactive p-5"><p className="text-3xl sm:text-4xl font-bold text-[#1B5E20] tabular-nums">{screeningsCount}</p><p className="text-sm text-[#555E55] mt-1 font-medium">{tr('screeningsCompleted')}</p></div>
        <div className="nt-card nt-card-interactive p-5"><p className="text-3xl sm:text-4xl font-bold text-[#1B5E20] tabular-nums">{dueFollowUps}</p><p className="text-sm text-[#555E55] mt-1 font-medium">{tr('followUpsDue')}</p></div>
        <div className="nt-card nt-card-interactive p-5"><p className="text-3xl sm:text-4xl font-bold text-[#1B5E20] tabular-nums">{activeRefs}</p><p className="text-sm text-[#555E55] mt-1 font-medium">{tr('activeReferrals')}</p></div>
      </div>

      {drafts.length > 0 && (
        <div className="bg-[#FFF8E1] rounded-xl nt-shadow p-4 flex justify-between items-center text-sm">
          <span><strong>{drafts.length} unsynchronised draft(s)</strong> stored locally (not yet saved to the server).</span>
          <Link to="/health-worker/follow-ups" className="text-xs font-semibold text-[#1B5E20] underline">Sync drafts</Link>
        </div>
      )}

      <section className="space-y-3">
        <h2 className="text-base font-bold">{tr("assignedCaseload")}</h2>
        <div className="overflow-x-auto nt-card p-4 sm:p-5">
          <table className="w-full min-w-[520px] text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#111111] text-[11px] uppercase tracking-[0.1em] text-[#687168]">
                <th className="py-2.5 pr-4">Child</th>
                <th className="py-2.5 pr-4">Code</th>
                <th className="py-2.5 pr-4">Age</th>
                <th className="py-2.5 pr-4">Location</th>
                <th className="py-2.5">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6ECE6]">
              {children.map((c) => (
                <tr key={c.id}>
                  <td className="py-3 pr-4 font-semibold">{c.first_name}</td>
                  <td className="py-3 pr-4 font-mono text-xs text-[#687168]">{c.public_code}</td>
                  <td className="py-3 pr-4 tabular-nums">{formatAge(c.date_of_birth)}</td>
                  <td className="py-3 pr-4 text-xs text-[#687168]">{c.location ?? '—'}</td>
                  <td className="py-3 flex gap-3 text-xs">
                    <Link to={`/health-worker/children/${c.id}`} className="text-[#1B5E20] font-semibold underline">Profile</Link>
                    <Link to={`/health-worker/screening?child=${c.id}`} className="text-[#687168] underline">Screen</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}

export function HealthWorkerChildren() {
  const { language } = useAuth()
  const [children, setChildren] = useState<ChildRecord[]>([])
  const [query, setQuery] = useState('')
  const [caregiverName, setCaregiverName] = useState('')
  const [caregiverPhone, setCaregiverPhone] = useState('')
  const [firstName, setFirstName] = useState('')
  const [dob, setDob] = useState('')
  const [sex, setSex] = useState<ChildSex>('female')
  const [location, setLocation] = useState('')
  const [consent, setConsent] = useState(false)
  const [duplicates, setDuplicates] = useState<ChildRecord[]>([])
  const [error, setError] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)

  const load = () => { api.fetchChildren().then(setChildren).catch((e) => setError(e.message)) }
  useEffect(load, [])

  const handleRegister = async (e: React.FormEvent, ignoreDup = false) => {
    e.preventDefault()
    setError(null)
    setMsg(null)
    if (!caregiverName.trim() || !firstName.trim() || !dob || !consent) {
      setError('Complete all required fields and confirm caregiver consent.')
      return
    }
    try {
      if (!ignoreDup) {
        const matches = await api.checkDuplicateChild(firstName, dob)
        if (matches.length > 0) {
          setDuplicates(matches)
          return
        }
      }
      await api.registerFieldChild({
        caregiverName,
        caregiverPhone,
        firstName,
        dateOfBirth: dob,
        sex,
        location,
        consentGranted: true,
      })
      setDuplicates([])
      setCaregiverName('')
      setCaregiverPhone('')
      setFirstName('')
      setDob('')
      setConsent(false)
      setMsg('Caregiver and child registered and assigned to your caseload.')
      load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.')
    }
  }

  const filtered = children.filter(
    (c) => c.first_name.toLowerCase().includes(query.toLowerCase()) || c.public_code.toLowerCase().includes(query.toLowerCase())
  )

  return (
    <div className="space-y-8">
      <div className="rounded-2xl bg-white nt-shadow px-6 py-5">
        <Eyebrow>{t(language, "caseload")}</Eyebrow><h1 className="text-3xl font-bold text-[#111111] mt-1">{t(language, "navChildren")}</h1>
      </div>
      <ErrorBanner message={error} />
      <SuccessBanner message={msg} />

      <form onSubmit={(e) => handleRegister(e, false)} className="nt-card p-6 space-y-4 max-w-2xl">
        <h2 className="text-base font-bold">{t(language, "regCaregiverChild")}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-1 sm:grid-cols-2 gap-4">
          <div><label className={labelClass}>Caregiver Name *</label><input className={inputClass} value={caregiverName} onChange={(e) => setCaregiverName(e.target.value)} required /></div>
          <div><label className={labelClass}>Caregiver Phone</label><input className={inputClass} value={caregiverPhone} onChange={(e) => setCaregiverPhone(e.target.value)} /></div>
          <div><label className={labelClass}>Child Name *</label><input className={inputClass} value={firstName} onChange={(e) => setFirstName(e.target.value)} required /></div>
          <div><label className={labelClass}>Date of Birth *</label><input type="date" max={todayIso()} className={inputClass} value={dob} onChange={(e) => setDob(e.target.value)} required /></div>
          <div>
            <label className={labelClass}>Sex</label>
            <select className={inputClass} value={sex} onChange={(e) => setSex(e.target.value as ChildSex)}>
              <option value="female">Female</option><option value="male">Male</option><option value="unspecified">Unspecified</option>
            </select>
          </div>
          <div><label className={labelClass}>Location / Ward</label><input className={inputClass} value={location} onChange={(e) => setLocation(e.target.value)} /></div>
        </div>
        <label className="flex items-start gap-2.5 text-xs cursor-pointer">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 accent-[#1B5E20]" />
          <span>Guardian consent obtained for data collection.</span>
        </label>
        {duplicates.length > 0 && (
          <div className="bg-[#FFF8E1] rounded-xl nt-shadow p-4 space-y-2 text-xs">
            <p className="font-bold">Possible duplicate child found ({duplicates.map((d) => `${d.first_name} / ${d.public_code}`).join(', ')}).</p>
            <button type="button" onClick={(e) => handleRegister(e, true)} className={btnSubtle}>Register Anyway</button>
          </div>
        )}
        <button type="submit" className={btnPrimary}>Register &amp; Assign</button>
      </form>

      <input className={`${inputClass} max-w-sm`} placeholder="Search assigned children..." value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="divide-y divide-[#E6ECE6] border-t border-b border-[#E6ECE6]">
        {filtered.map((c) => (
          <div key={c.id} className="py-4 flex flex-wrap justify-between items-center gap-3">
            <div>
              <p className="font-bold text-sm">{c.first_name} <span className="font-mono text-xs text-[#687168]">({c.public_code})</span></p>
              <p className="text-xs text-[#687168]">{formatAge(c.date_of_birth)} · {c.location ?? '—'}</p>
            </div>
            <Link to={`/health-worker/children/${c.id}`} className={btnSubtle}>Open Profile</Link>
          </div>
        ))}
      </div>
    </div>
  )
}

export function HealthWorkerFollowUps() {
  const { user, language } = useAuth()
  const [children, setChildren] = useState<ChildRecord[]>([])
  const [items, setItems] = useState<FollowUpRecord[]>([])
  const [drafts, setDrafts] = useState<MeasurementDraft[]>([])
  const [childId, setChildId] = useState('')
  const [date, setDate] = useState(todayIso())
  const [obs, setObs] = useState('')
  const [dw, setDw] = useState('')
  const [dh, setDh] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = () => {
    Promise.all([api.fetchChildren(), api.fetchFollowUps(), listDrafts()]).then(([c, f, d]) => {
      setChildren(c)
      if (!childId && c[0]) setChildId(c[0].id)
      setItems(f)
      setDrafts(d)
    })
  }
  useEffect(load, [])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !childId) return
    try {
      await api.createFollowUp({ childId, assignedTo: user.id, scheduledDate: date, observations: obs })
      setObs('')
      setMsg('Follow-up scheduled.')
      load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create follow-up.')
    }
  }

  const handleSaveOfflineDraft = async () => {
    const child = children.find((c) => c.id === childId)
    if (!child || !Number(dw) || !Number(dh)) return
    await saveDraft({
      clientDraftId: crypto.randomUUID(),
      childId: child.id,
      childLabel: `${child.first_name} (${child.public_code})`,
      measurementDate: date,
      weightKg: Number(dw),
      heightCm: Number(dh),
      notes: obs,
      createdAt: new Date().toISOString(),
      syncStatus: 'unsynced',
    })
    setDw('')
    setDh('')
    setMsg('Draft saved temporarily in IndexedDB. It is NOT yet saved to the server.')
    load()
  }

  const handleSyncDrafts = async () => {
    if (!user) return
    let synced = 0
    for (const d of drafts) {
      try {
        await api.addMeasurement({
          childId: d.childId,
          measurementDate: d.measurementDate,
          weightKg: d.weightKg,
          heightCm: d.heightCm,
          notes: d.notes || undefined,
          recordedBy: user.id,
          clientDraftId: d.clientDraftId,
        })
        await deleteDraft(d.clientDraftId)
        synced++
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Sync error'
        await saveDraft({ ...d, syncStatus: message.includes('duplicate') ? 'conflict' : 'error', lastError: message })
      }
    }
    setMsg(`Sync complete: ${synced} draft(s) saved to the server.`)
    load()
  }

  return (
    <div className="space-y-8">
      <div className="rounded-2xl bg-white nt-shadow px-6 py-5">
        <Eyebrow>{t(language, "fieldOps")}</Eyebrow><h1 className="text-3xl font-bold text-[#111111] mt-1">{t(language, "followUpsAndDrafts")}</h1>
      </div>
      <ErrorBanner message={error} />
      <SuccessBanner message={msg} />

      <div className="divide-y divide-[#E6ECE6] border-t border-b border-[#E6ECE6]">
        {items.map((f) => (
          <div key={f.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="font-bold text-sm">{f.child?.first_name} · <span className="tabular-nums">{f.scheduled_date}</span></p>
              <p className="text-xs text-[#687168]">{f.observations ?? 'No observations recorded.'}</p>
            </div>
            <select
              className="border border-[#E6ECE6] px-2.5 py-1.5 text-xs font-semibold bg-white"
              value={f.status}
              onChange={async (e) => { await api.updateFollowUp(f.id, { status: e.target.value as FollowUpStatus }); load() }}
            >
              <option value="scheduled">Scheduled</option>
              <option value="completed">Completed</option>
              <option value="missed">Missed</option>
              <option value="rescheduled">Rescheduled</option>
            </select>
          </div>
        ))}
      </div>

      <form onSubmit={handleCreate} className="nt-card p-5 space-y-3 max-w-xl">
        <h2 className="text-sm font-bold">Schedule Follow-Up</h2>
        <div className="grid grid-cols-1 sm:grid-cols-1 sm:grid-cols-2 gap-3">
          <select className={inputClass} value={childId} onChange={(e) => setChildId(e.target.value)}>
            {children.map((c) => <option key={c.id} value={c.id}>{c.first_name}</option>)}
          </select>
          <input type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} required />
        </div>
        <input className={inputClass} placeholder="Observations / purpose" value={obs} onChange={(e) => setObs(e.target.value)} />
        <button type="submit" className={btnPrimary}>Save Follow-Up</button>
      </form>

      {/* Safe IndexedDB temporary field draft queue */}
      <section className="bg-[#FFF8E1] rounded-2xl nt-shadow p-6 space-y-4 max-w-2xl">
        <div>
          <Eyebrow>IndexedDB Temporary Queue (Cleared on Logout)</Eyebrow>
          <h2 className="text-base font-bold text-[#111111] mt-1">Offline Measurement Drafts ({drafts.length})</h2>
          <p className="text-xs text-[#687168]">
            Use when offline. Drafts are never stored in localStorage and are never marked saved
            until sync succeeds.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input type="number" step="0.1" className={inputClass} placeholder="Weight (kg)" value={dw} onChange={(e) => setDw(e.target.value)} />
          <input type="number" step="0.1" className={inputClass} placeholder="Height (cm)" value={dh} onChange={(e) => setDh(e.target.value)} />
          <button type="button" onClick={handleSaveOfflineDraft} className={btnSubtle}>Save Local Draft</button>
        </div>
        {drafts.length > 0 && (
          <div className="space-y-2">
            {drafts.map((d) => (
              <div key={d.clientDraftId} className="bg-white border border-[#E6ECE6] px-3 py-2 text-xs flex justify-between">
                <span>{d.childLabel}: {d.weightKg} kg / {d.heightCm} cm ({d.measurementDate})</span>
                <span className="font-semibold text-[#B42318]">{d.syncStatus}{d.lastError ? ` — ${d.lastError}` : ' — Not saved'}</span>
              </div>
            ))}
            <button type="button" onClick={handleSyncDrafts} className={btnPrimary}>Sync Drafts to Server</button>
          </div>
        )}
      </section>
    </div>
  )
}

export function HealthWorkerReferrals() {
  const { user, language } = useAuth()
  const [children, setChildren] = useState<ChildRecord[]>([])
  const [refs, setRefs] = useState<ReferralRecord[]>([])
  const [childId, setChildId] = useState('')
  const [facility, setFacility] = useState('Gwale Primary Healthcare Centre')
  const [reason, setReason] = useState('')
  const [priority, setPriority] = useState<'routine' | 'priority' | 'urgent'>('routine')
  const [followDate, setFollowDate] = useState('')
  const [error, setError] = useState<string | null>(null)

  const load = () => {
    Promise.all([api.fetchChildren(), api.fetchReferrals()]).then(([c, r]) => {
      setChildren(c)
      if (!childId && c[0]) setChildId(c[0].id)
      setRefs(r)
    })
  }
  useEffect(load, [])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !childId || !reason.trim()) return
    try {
      await api.createReferral({ childId, facilityName: facility, reason, priority, followUpDate: followDate || undefined, createdBy: user.id })
      setReason('')
      load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create referral.')
    }
  }

  return (
    <div className="space-y-8">
      <div className="rounded-2xl bg-white nt-shadow px-6 py-5">
        <Eyebrow>{t(language, "clinicalHandoff")}</Eyebrow><h1 className="text-3xl font-bold text-[#111111] mt-1">{t(language, "navReferrals")}</h1>
      </div>
      <ErrorBanner message={error} />
      <div className="divide-y divide-[#E6ECE6] border-t border-b border-[#E6ECE6]">
        {refs.map((r) => (
          <div key={r.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="font-bold text-sm">{r.child?.first_name} → {r.facility_name_text} <span className="text-xs uppercase text-[#1B5E20]">({r.priority})</span></p>
              <p className="text-xs text-[#687168]">{r.reason}</p>
            </div>
            <select
              className="border border-[#E6ECE6] px-2.5 py-1.5 text-xs font-semibold bg-white"
              value={r.status}
              onChange={async (e) => {
                if (!user) return
                await api.updateReferralStatus(r.id, r.status, e.target.value as ReferralStatus, user.id)
                load()
              }}
            >
              <option value="open">Open</option>
              <option value="scheduled">Scheduled</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
        ))}
      </div>
      <form onSubmit={handleCreate} className="nt-card p-5 space-y-3 max-w-xl">
        <h2 className="text-sm font-bold">Create Referral</h2>
        <div className="grid grid-cols-1 sm:grid-cols-1 sm:grid-cols-2 gap-3">
          <select className={inputClass} value={childId} onChange={(e) => setChildId(e.target.value)}>
            {children.map((c) => <option key={c.id} value={c.id}>{c.first_name}</option>)}
          </select>
          <select className={inputClass} value={priority} onChange={(e) => setPriority(e.target.value as 'routine' | 'priority' | 'urgent')}>
            <option value="routine">Routine</option><option value="priority">Priority</option><option value="urgent">Urgent</option>
          </select>
        </div>
        <input className={inputClass} placeholder="Facility name" value={facility} onChange={(e) => setFacility(e.target.value)} required />
        <input className={inputClass} placeholder="Reason for referral *" value={reason} onChange={(e) => setReason(e.target.value)} required />
        <input type="date" className={inputClass} value={followDate} onChange={(e) => setFollowDate(e.target.value)} />
        <button type="submit" className={btnPrimary}>Create Referral</button>
      </form>
    </div>
  )
}
