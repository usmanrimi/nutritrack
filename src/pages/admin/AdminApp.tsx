import React, { useEffect, useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import * as api from '../../services/api'
import { t } from '../../i18n'
import { INTEGRATION_STATUS_LIST } from '../../services/integrations'
import type {
  AccountStatus,
  AuditLogRecord,
  ContentStatus,
  NutritionArticle,
  Organisation,
  ProductEnquiry,
  ProductRecord,
  RuleStatus,
  ScreeningRuleVersion,
  UserProfile,
  UserRole,
} from '../../types/db'
import { btnPrimary, btnSubtle, ErrorBanner, Eyebrow, inputClass, labelClass, LoadingState, SuccessBanner } from '../../components/UI'

export function AdminOverview() {
  const { language } = useAuth()
  const tr = (k: string) => t(language, k)
  const [counts, setCounts] = useState({ users: 0, orgs: 0, articles: 0, enquiries: 0, logs: 0 })
  useEffect(() => {
    Promise.all([
      api.fetchAllUsers(),
      api.fetchOrganisations(),
      api.fetchArticles(true),
      api.fetchProductEnquiries(),
      api.fetchAuditLogs(),
    ]).then(([u, o, a, e, l]) =>
      setCounts({ users: u.length, orgs: o.length, articles: a.length, enquiries: e.length, logs: l.length })
    )
  }, [])

  return (
    <div className="space-y-8">
      <section className="rounded-3xl bg-white nt-shadow-md px-6 py-7 sm:px-8 space-y-1.5">
        <Eyebrow>{tr('superAdmin')}</Eyebrow>
        <h1 className="font-display text-3xl sm:text-[36px] font-bold text-[#111111]">{tr('platformOverview')}</h1>
        <p className="text-[15px] text-[#555E55]">{tr('adminSub')}</p>
      </section>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <div className="nt-card nt-card-interactive p-5"><p className="text-3xl sm:text-4xl font-bold text-[#1B5E20] tabular-nums">{counts.users}</p><p className="text-sm text-[#555E55] mt-1 font-medium">{tr('accounts')}</p></div>
        <div className="nt-card nt-card-interactive p-5"><p className="text-3xl sm:text-4xl font-bold text-[#1B5E20] tabular-nums">{counts.orgs}</p><p className="text-sm text-[#555E55] mt-1 font-medium">{tr('navOrganisations')}</p></div>
        <div className="nt-card nt-card-interactive p-5"><p className="text-3xl sm:text-4xl font-bold text-[#1B5E20] tabular-nums">{counts.articles}</p><p className="text-sm text-[#555E55] mt-1 font-medium">{tr('articles')}</p></div>
        <div className="nt-card nt-card-interactive p-5"><p className="text-3xl sm:text-4xl font-bold text-[#1B5E20] tabular-nums">{counts.enquiries}</p><p className="text-sm text-[#555E55] mt-1 font-medium">{tr('productEnquiries')}</p></div>
        <div className="nt-card nt-card-interactive p-5"><p className="text-3xl sm:text-4xl font-bold text-[#1B5E20] tabular-nums">{counts.logs}</p><p className="text-sm text-[#555E55] mt-1 font-medium">{tr('auditEntries')}</p></div>
      </div>
      <div className="bg-[#E8F5E9] rounded-xl nt-shadow p-4 text-xs text-[#111111]">
        <strong>Clinical &amp; audit safeguards:</strong> Screening outcomes and audit logs are
        database-immutable. Only accounts with <code>is_clinical_reviewer = true</code> may
        approve or activate clinical screening rule versions.
      </div>
    </div>
  )
}

export function AdminUsers() {
  const { user, profile, language } = useAuth()
  const [users, setUsers] = useState<UserProfile[]>([])
  const [query, setQuery] = useState('')
  const [error, setError] = useState<string | null>(null)
  const load = () => { api.fetchAllUsers().then(setUsers).catch((e) => setError(e.message)) }
  useEffect(load, [])

  const update = async (id: string, patch: Partial<Pick<UserProfile, 'role' | 'status' | 'is_clinical_reviewer'>>) => {
    try {
      await api.updateUserAdmin(id, patch)
      if (user && profile) await api.writeAuditLog(user.id, profile.role, 'update_user', 'user_profile', id, patch)
      load()
    } catch (err) { setError(err instanceof Error ? err.message : 'Update failed.') }
  }

  const filtered = users.filter((u) => u.full_name.toLowerCase().includes(query.toLowerCase()) || (u.email ?? '').toLowerCase().includes(query.toLowerCase()))

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-white nt-shadow px-6 py-5"><Eyebrow>Access Control</Eyebrow><h1 className="text-3xl font-bold mt-1">{t(language, "navUsers")}</h1></div>
      <ErrorBanner message={error} />
      <input className={`${inputClass} max-w-sm`} placeholder="Search name or email..." value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="overflow-x-auto nt-card p-4 sm:p-5">
        <table className="w-full min-w-[520px] text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-[#111111] text-[11px] uppercase tracking-[0.1em] text-[#687168]">
              <th className="py-2.5 pr-3">Name</th><th className="py-2.5 pr-3">Role</th><th className="py-2.5 pr-3">Status</th><th className="py-2.5">Clinical Reviewer</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E6ECE6]">
            {filtered.map((u) => (
              <tr key={u.id}>
                <td className="py-3 pr-3"><p className="font-semibold">{u.full_name}</p><p className="text-xs text-[#687168]">{u.email}</p></td>
                <td className="py-3 pr-3">
                  <select className="border border-[#E6ECE6] px-2 py-1 text-xs bg-white" value={u.role} onChange={(e) => update(u.id, { role: e.target.value as UserRole })}>
                    <option value="caregiver">Caregiver</option><option value="health_worker">Health Worker</option><option value="organisation_admin">Org Admin</option><option value="super_admin">Super Admin</option>
                  </select>
                </td>
                <td className="py-3 pr-3">
                  <select className="border border-[#E6ECE6] px-2 py-1 text-xs bg-white" value={u.status} onChange={(e) => update(u.id, { status: e.target.value as AccountStatus })}>
                    <option value="active">Active</option><option value="pending_review">Pending</option><option value="suspended">Suspended</option><option value="deactivated">Deactivated</option>
                  </select>
                </td>
                <td className="py-3">
                  <input type="checkbox" checked={u.is_clinical_reviewer} onChange={(e) => update(u.id, { is_clinical_reviewer: e.target.checked })} className="accent-[#1B5E20]" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export function AdminOrganisations() {
  const { language } = useAuth()
  const [orgs, setOrgs] = useState<Organisation[]>([])
  const [name, setName] = useState('')
  const [lga, setLga] = useState('')
  const load = () => { api.fetchOrganisations().then(setOrgs) }
  useEffect(load, [])

  const add = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    await api.createOrganisation({ name, org_type: 'ngo', state: 'Kano', lga })
    setName(''); setLga(''); load()
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-white nt-shadow px-6 py-5"><Eyebrow>Institutions</Eyebrow><h1 className="text-3xl font-bold mt-1">{t(language, "navOrganisations")}</h1></div>
      <form onSubmit={add} className="nt-card p-5 flex flex-wrap gap-3 max-w-2xl">
        <input className={`${inputClass} flex-1 min-w-[200px]`} placeholder="Organisation name *" value={name} onChange={(e) => setName(e.target.value)} required />
        <input className={`${inputClass} w-44`} placeholder="LGA" value={lga} onChange={(e) => setLga(e.target.value)} />
        <button type="submit" className={btnPrimary}>Add</button>
      </form>
      <div className="divide-y divide-[#E6ECE6] border-t border-b border-[#E6ECE6]">
        {orgs.map((o) => (
          <div key={o.id} className="py-4 flex justify-between items-center text-sm">
            <div><p className="font-bold">{o.name}</p><p className="text-xs text-[#687168] uppercase">{o.org_type} · {o.state}</p></div>
            <select className="border border-[#E6ECE6] px-2 py-1 text-xs bg-white" value={o.status} onChange={async (e) => { await api.updateOrganisationStatus(o.id, e.target.value as Organisation['status']); load() }}>
              <option value="pending_approval">Pending</option><option value="approved">Approved</option><option value="suspended">Suspended</option>
            </select>
          </div>
        ))}
      </div>
    </div>
  )
}

export function AdminClinicalRules() {
  const { user, profile, language } = useAuth()
  const [rules, setRules] = useState<ScreeningRuleVersion[]>([])
  const [error, setError] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const load = () => { api.fetchRuleVersions().then(setRules) }
  useEffect(load, [])

  const changeStatus = async (id: string, status: RuleStatus) => {
    if (!user) return
    setError(null); setMsg(null)
    try {
      await api.updateRuleStatus(id, status, user.id, `Transitioned to ${status}`)
      setMsg(`Rule version updated to ${status}.`)
      load()
    } catch (err) { setError(err instanceof Error ? err.message : 'Transition blocked.') }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-white nt-shadow px-6 py-5">
        <Eyebrow>Clinical Governance</Eyebrow>
        <h1 className="text-3xl font-bold mt-1">{t(language, "screeningRuleVersions")}</h1>
        <p className="text-xs text-[#687168] mt-1">
          Lifecycle: Draft → Clinical Review → Approved → Active → Retired. Approval/activation is
          enforced by a database trigger requiring <code>is_clinical_reviewer = true</code>.
        </p>
      </div>
      <ErrorBanner message={error} /><SuccessBanner message={msg} />
      <div className="divide-y divide-[#E6ECE6] border-t border-b border-[#E6ECE6]">
        {rules.map((r) => (
          <div key={r.id} className="py-5 space-y-2">
            <div className="flex justify-between items-center gap-3">
              <div>
                <p className="font-mono text-xs font-bold text-[#1B5E20]">{r.version_number} · {r.status.replace('_', ' ').toUpperCase()}</p>
                <p className="font-bold text-base">{r.rule_set?.name}</p>
              </div>
              <div className="flex gap-2">
                {profile?.is_clinical_reviewer && r.status !== 'active' && (
                  <button type="button" onClick={() => changeStatus(r.id, 'approved')} className={btnSubtle}>Approve</button>
                )}
                {!profile?.is_clinical_reviewer && (
                  <span className="text-xs bg-[#FFF8E1] text-[#6B4F00] px-3 py-1.5">Clinical reviewer required to approve</span>
                )}
              </div>
            </div>
            <p className="text-xs text-[#687168]">{r.reference_source}</p>
            <p className="text-sm text-[#111111]/85">{r.change_summary}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

export function AdminContent() {
  const { user, language } = useAuth()
  const [articles, setArticles] = useState<NutritionArticle[]>([])
  const [titleEn, setTitleEn] = useState('')
  const [titleHa, setTitleHa] = useState('')
  const [summaryEn, setSummaryEn] = useState('')
  const [bodyEn, setBodyEn] = useState('')
  const [topic, setTopic] = useState('Complementary Feeding')
  const [ageRange, setAgeRange] = useState('6–24 months')
  const [msg, setMsg] = useState<string | null>(null)
  const load = () => { api.fetchArticles(true).then(setArticles) }
  useEffect(load, [])

  const create = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!titleEn.trim() || !summaryEn.trim()) return
    await api.saveArticle({
      title_en: titleEn.trim(),
      title_ha: titleHa.trim() || null,
      slug: `${titleEn.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString().slice(-4)}`,
      topic,
      age_range: ageRange,
      summary_en: summaryEn.trim(),
      body_en: bodyEn.split('\n').filter(Boolean),
      status: 'pending_review',
      author_id: user?.id ?? null,
    } as Parameters<typeof api.saveArticle>[0])
    setTitleEn(''); setTitleHa(''); setSummaryEn(''); setBodyEn('')
    setMsg('Article saved as pending review.')
    load()
  }

  return (
    <div className="space-y-8">
      <div className="rounded-2xl bg-white nt-shadow px-6 py-5"><Eyebrow>CMS</Eyebrow><h1 className="text-3xl font-bold mt-1">{t(language, "nutritionContent")}</h1></div>
      <SuccessBanner message={msg} />
      <form onSubmit={create} className="nt-card p-5 space-y-3 max-w-2xl">
        <h2 className="text-sm font-bold">New Article</h2>
        <input className={inputClass} placeholder="Title (English) *" value={titleEn} onChange={(e) => setTitleEn(e.target.value)} required />
        <input className={inputClass} placeholder="Title (Hausa — optional)" value={titleHa} onChange={(e) => setTitleHa(e.target.value)} />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input className={inputClass} value={topic} onChange={(e) => setTopic(e.target.value)} />
          <input className={inputClass} value={ageRange} onChange={(e) => setAgeRange(e.target.value)} />
        </div>
        <input className={inputClass} placeholder="Summary *" value={summaryEn} onChange={(e) => setSummaryEn(e.target.value)} required />
        <textarea rows={3} className={inputClass} placeholder="Body paragraphs (one per line)" value={bodyEn} onChange={(e) => setBodyEn(e.target.value)} />
        <button type="submit" className={btnPrimary}>Submit for Review</button>
      </form>
      <div className="divide-y divide-[#E6ECE6] border-t border-b border-[#E6ECE6] text-sm">
        {articles.map((a) => (
          <div key={a.id} className="py-3.5 flex flex-wrap justify-between items-center gap-3">
            <div><p className="font-bold">{a.title_en}</p><p className="text-xs text-[#687168]">{a.topic} · {a.age_range}</p></div>
            <select
              className="border border-[#E6ECE6] px-2 py-1 text-xs bg-white"
              value={a.status}
              onChange={async (e) => {
                await api.saveArticle({ ...a, status: e.target.value as ContentStatus })
                load()
              }}
            >
              <option value="draft">Draft</option><option value="pending_review">Pending Review</option><option value="approved">Approved</option><option value="published">Published</option><option value="archived">Archived</option>
            </select>
          </div>
        ))}
      </div>
    </div>
  )
}

export function AdminProduct() {
  const { language } = useAuth()
  const [product, setProduct] = useState<ProductRecord | null>(null)
  const [enquiries, setEnquiries] = useState<ProductEnquiry[]>([])
  const [msg, setMsg] = useState<string | null>(null)
  useEffect(() => {
    api.fetchProduct().then(setProduct)
    api.fetchProductEnquiries().then(setEnquiries)
  }, [])
  if (!product) return <LoadingState />

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    await api.updateProduct(product.id, {
      name: product.name,
      price_ngn: product.price_ngn,
      availability: product.availability,
      packaging: product.packaging,
      regulatory_note: product.regulatory_note,
      description: product.description,
    })
    setMsg('Product saved to database.')
  }

  return (
    <div className="space-y-8 max-w-2xl">
      <div className="rounded-2xl bg-white nt-shadow px-6 py-5"><Eyebrow>Goldfield Integrated Farms</Eyebrow><h1 className="text-3xl font-bold mt-1">{t(language, "productMgmt")}</h1></div>
      <SuccessBanner message={msg} />
      <form onSubmit={save} className="space-y-4">
        <div><label className={labelClass}>Name</label><input className={inputClass} value={product.name} onChange={(e) => setProduct({ ...product, name: e.target.value })} /></div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div><label className={labelClass}>Price (₦ NGN)</label><input type="number" className={inputClass} value={product.price_ngn ?? 0} onChange={(e) => setProduct({ ...product, price_ngn: Number(e.target.value) })} /></div>
          <div><label className={labelClass}>Availability</label><input className={inputClass} value={product.availability} onChange={(e) => setProduct({ ...product, availability: e.target.value })} /></div>
        </div>
        <div><label className={labelClass}>Packaging</label><input className={inputClass} value={product.packaging ?? ''} onChange={(e) => setProduct({ ...product, packaging: e.target.value })} /></div>
        <div><label className={labelClass}>Regulatory Note</label><textarea rows={2} className={inputClass} value={product.regulatory_note ?? ''} onChange={(e) => setProduct({ ...product, regulatory_note: e.target.value })} /></div>
        <button type="submit" className={btnPrimary}>Save Product</button>
      </form>
      <div className="space-y-2 pt-4 border-t border-[#E6ECE6]">
        <h2 className="text-sm font-bold">Product Enquiries ({enquiries.length})</h2>
        {enquiries.map((q) => (
          <div key={q.id} className="py-2.5 border-b border-[#E6ECE6] text-xs">
            <strong>{q.full_name}</strong> ({q.phone}) — Qty {q.quantity} · {q.note ?? 'No note'}
          </div>
        ))}
      </div>
    </div>
  )
}

export function AdminAuditAndSystem() {
  const { language } = useAuth()
  const [logs, setLogs] = useState<AuditLogRecord[]>([])
  useEffect(() => { api.fetchAuditLogs().then(setLogs) }, [])

  return (
    <div className="space-y-10">
      <div className="rounded-2xl bg-white nt-shadow px-6 py-5"><Eyebrow>System &amp; Accountability</Eyebrow><h1 className="text-3xl font-bold mt-1">{t(language, "integrationsAndAudit")}</h1></div>
      <section className="space-y-3">
        <h2 className="text-base font-bold">External Integration Status</h2>
        <div className="divide-y divide-[#E6ECE6] border-t border-b border-[#E6ECE6]">
          {INTEGRATION_STATUS_LIST.map((item) => (
            <div key={item.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div><p className="text-sm font-bold">{item.name}</p><p className="text-xs text-[#687168]">{item.detail}</p></div>
              <span className={`text-xs font-semibold px-2.5 py-1 shrink-0 ${item.status === 'Connected' ? 'bg-[#E8F5E9] text-[#1B5E20]' : 'bg-[#FFF8E1] text-[#6B4F00]'}`}>
                {item.status}
              </span>
            </div>
          ))}
        </div>
      </section>
      <section className="space-y-3">
        <h2 className="text-base font-bold">Audit Trail (Immutable)</h2>
        <div className="overflow-x-auto nt-card p-4 sm:p-5">
          <table className="w-full min-w-[520px] text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#111111] uppercase tracking-[0.1em] text-[#687168]">
                <th className="py-2 pr-3">Time</th><th className="py-2 pr-3">Role</th><th className="py-2 pr-3">Action</th><th className="py-2 pr-3">Entity</th><th className="py-2">ID</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6ECE6]">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="py-2.5 pr-3 font-mono text-[#687168]">{l.created_at.slice(0, 16).replace('T', ' ')}</td>
                  <td className="py-2.5 pr-3">{l.actor_role ?? 'system'}</td>
                  <td className="py-2.5 pr-3 font-semibold">{l.action}</td>
                  <td className="py-2.5 pr-3">{l.entity_type}</td>
                  <td className="py-2.5 font-mono text-[#687168]">{l.entity_id?.slice(0, 8) ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
