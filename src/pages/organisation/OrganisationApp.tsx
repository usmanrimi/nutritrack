import React, { useEffect, useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import * as api from '../../services/api'
import { t } from '../../i18n'
import { todayIso } from '../../lib/validation'
import type { AnonymisedReportRow, Facility, ProgrammeRecord, UserInvitation, UserProfile } from '../../types/db'
import { btnPrimary, btnSubtle, CategoryTag, ErrorBanner, Eyebrow, inputClass, labelClass, LoadingState, SuccessBanner } from '../../components/UI'

export function OrgOverview() {
  const { language } = useAuth()
  const tr = (k: string) => t(language, k)
  const [programmes, setProgrammes] = useState<ProgrammeRecord[]>([])
  const [team, setTeam] = useState<UserProfile[]>([])
  const [rows, setRows] = useState<AnonymisedReportRow[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([api.fetchProgrammes(), api.fetchOrgTeam(), api.fetchOrgAnonymisedReport()])
      .then(([p, t, r]) => { setProgrammes(p); setTeam(t); setRows(r) })
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <LoadingState />

  return (
    <div className="space-y-8">
      <section className="rounded-3xl bg-botanical-subtle text-white px-6 py-8 sm:px-9 nt-shadow-lg space-y-6">
        <div className="space-y-1.5">
          <Eyebrow onDark>{tr('orgWorkspace')}</Eyebrow>
          <h1 className="font-display text-3xl sm:text-[36px] font-bold text-white">{tr('progOverview')}</h1>
          <p className="text-[15px] text-white/85">{tr('orgSub')}</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-5 border-t border-white/20">
          <div>
            <p className="text-4xl font-bold text-[#F4C542] tabular-nums">{rows.length}</p>
            <p className="text-sm text-white/85 mt-1">{tr('enrolledChildren')}</p>
          </div>
          <div>
            <p className="text-4xl font-bold text-[#F4C542] tabular-nums">{programmes.length}</p>
            <p className="text-sm text-white/85 mt-1">{tr('navProgrammes')}</p>
          </div>
          <div>
            <p className="text-4xl font-bold text-[#F4C542] tabular-nums">{team.filter((u) => u.role === 'health_worker').length}</p>
            <p className="text-sm text-white/85 mt-1">{tr('activeHealthWorkers')}</p>
          </div>
        </div>
      </section>
      <section className="space-y-3">
        <h2 className="text-base font-bold">Programmes</h2>
        <div className="divide-y divide-[#E6ECE6] border-t border-b border-[#E6ECE6]">
          {programmes.map((p) => (
            <div key={p.id} className="py-4 flex flex-wrap justify-between items-center gap-2 text-sm">
              <div><p className="font-bold">{p.name}</p><p className="text-xs text-[#687168]">{p.lga ?? p.state} · Started {p.start_date}</p></div>
              <span className="text-xs font-semibold uppercase text-[#1B5E20]">{p.status}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

export function OrgProgrammes() {
  const { user, profile, language } = useAuth()
  const [programmes, setProgrammes] = useState<ProgrammeRecord[]>([])
  const [facilities, setFacilities] = useState<Facility[]>([])
  const [name, setName] = useState('')
  const [lga, setLga] = useState('')
  const [facName, setFacName] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = () => {
    Promise.all([api.fetchProgrammes(), api.fetchFacilities()]).then(([p, f]) => { setProgrammes(p); setFacilities(f) })
  }
  useEffect(load, [])

  const addProg = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !profile?.organisation_id || !name.trim()) return
    try {
      await api.createProgramme({ organisation_id: profile.organisation_id, name, lga, start_date: todayIso(), created_by: user.id })
      setName(''); setLga(''); setMsg('Programme created.'); load()
    } catch (err) { setError(err instanceof Error ? err.message : 'Failed.') }
  }

  const addFac = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!profile?.organisation_id || !facName.trim()) return
    try {
      await api.createFacility({ organisation_id: profile.organisation_id, name: facName, facility_type: 'Primary Healthcare Centre', lga })
      setFacName(''); setMsg('Facility added.'); load()
    } catch (err) { setError(err instanceof Error ? err.message : 'Failed.') }
  }

  return (
    <div className="space-y-8">
      <div className="rounded-2xl bg-white nt-shadow px-6 py-5"><Eyebrow>Management</Eyebrow><h1 className="text-3xl font-bold mt-1">{t(language, "programmesAndFac")}</h1></div>
      <ErrorBanner message={error} /><SuccessBanner message={msg} />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <form onSubmit={addProg} className="nt-card p-5 space-y-3">
          <h2 className="text-sm font-bold">Create Programme</h2>
          <input className={inputClass} placeholder="Programme name *" value={name} onChange={(e) => setName(e.target.value)} required />
          <input className={inputClass} placeholder="LGA / catchment" value={lga} onChange={(e) => setLga(e.target.value)} />
          <button type="submit" className={btnPrimary}>Create Programme</button>
        </form>
        <form onSubmit={addFac} className="nt-card p-5 space-y-3">
          <h2 className="text-sm font-bold">Add Facility</h2>
          <input className={inputClass} placeholder="Facility name *" value={facName} onChange={(e) => setFacName(e.target.value)} required />
          <button type="submit" className={btnSubtle}>Add Facility</button>
        </form>
      </div>
      <div className="divide-y divide-[#E6ECE6] border-t border-b border-[#E6ECE6]">
        {programmes.map((p) => (
          <div key={p.id} className="py-3.5 text-sm flex justify-between"><span><strong>{p.name}</strong> · {p.lga ?? p.state}</span><span className="text-xs uppercase text-[#1B5E20]">{p.status}</span></div>
        ))}
      </div>
      <div className="space-y-2">
        <h2 className="text-sm font-bold">Facilities ({facilities.length})</h2>
        <div className="divide-y divide-[#E6ECE6] border-t border-b border-[#E6ECE6] text-sm">
          {facilities.map((f) => <div key={f.id} className="py-2.5">{f.name} — <span className="text-xs text-[#687168]">{f.lga ?? f.state}</span></div>)}
        </div>
      </div>
    </div>
  )
}

export function OrgTeam() {
  const { user, profile, language } = useAuth()
  const [team, setTeam] = useState<UserProfile[]>([])
  const [invites, setInvites] = useState<UserInvitation[]>([])
  const [email, setEmail] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = () => {
    Promise.all([api.fetchOrgTeam(), api.fetchInvitations()]).then(([t, i]) => { setTeam(t); setInvites(i) })
  }
  useEffect(load, [])

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !profile?.organisation_id || !email.trim()) return
    try {
      await api.createInvitation({ email: email.trim().toLowerCase(), role: 'health_worker', organisation_id: profile.organisation_id, invited_by: user.id })
      setEmail('')
      setMsg('Invitation record saved. Note: configure an external email provider to dispatch invitation emails automatically.')
      load()
    } catch (err) { setError(err instanceof Error ? err.message : 'Failed.') }
  }

  return (
    <div className="space-y-8">
      <div className="rounded-2xl bg-white nt-shadow px-6 py-5"><Eyebrow>Staff</Eyebrow><h1 className="text-3xl font-bold mt-1">{t(language, "teamAndInvites")}</h1></div>
      <ErrorBanner message={error} /><SuccessBanner message={msg} />
      <form onSubmit={handleInvite} className="nt-card p-5 space-y-3 max-w-lg">
        <h2 className="text-sm font-bold">Invite Health Worker</h2>
        <input type="email" className={inputClass} placeholder="worker@clinic.org" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <button type="submit" className={btnPrimary}>Create Invitation</button>
      </form>
      <div className="divide-y divide-[#E6ECE6] border-t border-b border-[#E6ECE6] text-sm">
        {team.map((u) => (
          <div key={u.id} className="py-3 flex flex-wrap justify-between items-center gap-2">
            <span><strong>{u.full_name}</strong> · <span className="text-xs text-[#687168]">{u.email}</span></span>
            <span className="text-xs uppercase font-semibold text-[#1B5E20]">{u.role.replace('_', ' ')}</span>
          </div>
        ))}
      </div>
      {invites.length > 0 && (
        <div className="space-y-2 text-xs">
          <h2 className="text-sm font-bold">Pending Invitations</h2>
          {invites.map((i) => <div key={i.id} className="py-2 border-b border-[#E6ECE6]">{i.email} — {i.role} ({i.status})</div>)}
        </div>
      )}
    </div>
  )
}

export function OrgEnrolledChildren() {
  const { language } = useAuth()
  const [rows, setRows] = useState<AnonymisedReportRow[]>([])
  useEffect(() => { api.fetchOrgAnonymisedReport().then(setRows) }, [])
  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-white nt-shadow px-6 py-5">
        <Eyebrow>Privacy-Protected</Eyebrow>
        <h1 className="text-3xl font-bold mt-1">{t(language, "enrolledAnon")}</h1>
        <p className="text-xs text-[#687168] mt-1">Names and phone numbers are masked by database RPC.</p>
      </div>
      <div className="overflow-x-auto nt-card p-4 sm:p-5">
        <table className="w-full min-w-[520px] text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-[#111111] text-[11px] uppercase tracking-[0.1em] text-[#687168]">
              <th className="py-2.5 pr-4">Public Code</th><th className="py-2.5 pr-4">Programme</th><th className="py-2.5 pr-4">Age Band</th><th className="py-2.5 pr-4">Sex</th><th className="py-2.5">Latest Outcome</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E6ECE6]">
            {rows.map((r) => (
              <tr key={r.public_code + r.programme_name}>
                <td className="py-3 pr-4 font-mono text-xs font-semibold">{r.public_code}</td>
                <td className="py-3 pr-4">{r.programme_name}</td>
                <td className="py-3 pr-4">{r.age_band}</td>
                <td className="py-3 pr-4 capitalize">{r.sex}</td>
                <td className="py-3">{r.latest_category ? <CategoryTag category={r.latest_category} language={language} /> : <span className="text-xs text-[#687168]">None</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export function OrgReports() {
  const { language } = useAuth()
  const [programmes, setProgrammes] = useState<ProgrammeRecord[]>([])
  const [progId, setProgId] = useState('')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [rows, setRows] = useState<AnonymisedReportRow[]>([])

  useEffect(() => {
    api.fetchProgrammes().then(setProgrammes)
    api.fetchOrgAnonymisedReport().then(setRows)
  }, [])

  const runFilter = async () => {
    setRows(await api.fetchOrgAnonymisedReport(progId || undefined, start || undefined, end || undefined))
  }

  const exportCsv = () => {
    const header = 'public_code,programme_name,sex,age_band,lga,enrolled_at,latest_category\n'
    const body = rows.map((r) => `"${r.public_code}","${r.programme_name}","${r.sex}","${r.age_band}","${r.lga}","${r.enrolled_at}","${r.latest_category ?? ''}"`).join('\n')
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'nutritrack-anonymised-report.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-white nt-shadow px-6 py-5"><Eyebrow>Exports</Eyebrow><h1 className="text-3xl font-bold mt-1">{t(language, "anonReports")}</h1></div>
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
        <div>
          <label className={labelClass}>Programme</label>
          <select className={inputClass} value={progId} onChange={(e) => setProgId(e.target.value)}>
            <option value="">All programmes</option>
            {programmes.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <div><label className={labelClass}>Start Date</label><input type="date" className={inputClass} value={start} onChange={(e) => setStart(e.target.value)} /></div>
        <div><label className={labelClass}>End Date</label><input type="date" className={inputClass} value={end} onChange={(e) => setEnd(e.target.value)} /></div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={runFilter} className={btnSubtle}>Filter</button>
          <button type="button" onClick={exportCsv} className={btnPrimary}>{t(language, "exportCsv")}</button>
          <button type="button" onClick={() => window.print()} className={`${btnSubtle} no-print`}>{t(language, "printReport")}</button>
        </div>
      </div>
      <p className="text-sm text-[#687168] tabular-nums">{rows.length} anonymised enrolment record(s) matched.</p>
    </div>
  )
}
