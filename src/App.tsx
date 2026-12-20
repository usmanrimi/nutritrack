import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { MotionConfig } from 'framer-motion'
import { AuthProvider } from './context/AuthContext'
import { AppShell, RequireRole } from './layouts/AppShell'
import { AuthEntryPage } from './pages/AuthEntryPage'
import { ResetPasswordPage } from './pages/ResetPasswordPage'
import { FaqChatWidget } from './components/FaqChatWidget'
import {
  CaregiverChildren,
  CaregiverHome,
  CaregiverMore,
  CaregiverNotifications,
  CaregiverNutrition,
  CaregiverProduct,
  CaregiverReferrals,
  CaregiverReminders,
  ChildProfileView,
  GrowthTrackingView,
  ScreeningWorkflow,
} from './pages/caregiver/CaregiverApp'
import {
  HealthWorkerChildren,
  HealthWorkerFollowUps,
  HealthWorkerOverview,
  HealthWorkerReferrals,
} from './pages/healthWorker/HealthWorkerApp'
import {
  OrgEnrolledChildren,
  OrgOverview,
  OrgProgrammes,
  OrgReports,
  OrgTeam,
} from './pages/organisation/OrganisationApp'
import {
  AdminAuditAndSystem,
  AdminClinicalRules,
  AdminContent,
  AdminOrganisations,
  AdminOverview,
  AdminProduct,
  AdminUsers,
} from './pages/admin/AdminApp'

// Strictly 5 destinations for Caregiver
const CAREGIVER_NAV = [
  { to: '/app', labelKey: 'navHome', end: true },
  { to: '/app/children', labelKey: 'navMyChildren', mobileLabelKey: 'navChildren' },
  { to: '/app/growth', labelKey: 'navGrowth' },
  { to: '/app/nutrition', labelKey: 'navNutrition' },
  { to: '/app/more', labelKey: 'navMore' },
]

// Strictly 5 destinations for Health Worker
const HW_NAV = [
  { to: '/health-worker', labelKey: 'navOverview', end: true },
  { to: '/health-worker/children', labelKey: 'navChildren' },
  { to: '/health-worker/screening', labelKey: 'navScreening' },
  { to: '/health-worker/follow-ups', labelKey: 'navFollowUps' },
  { to: '/health-worker/referrals', labelKey: 'navReferrals' },
]

// Strictly 5 destinations for Clinic / NGO
const ORG_NAV = [
  { to: '/organisation', labelKey: 'navOverview', end: true },
  { to: '/organisation/programmes', labelKey: 'navProgrammes' },
  { to: '/organisation/team', labelKey: 'navTeam' },
  { to: '/organisation/children', labelKey: 'navEnrolled' },
  { to: '/organisation/reports', labelKey: 'navReports' },
]

const ADMIN_NAV = [
  { to: '/admin', labelKey: 'navOverview', end: true },
  { to: '/admin/users', labelKey: 'navUsers' },
  { to: '/admin/organisations', labelKey: 'navOrganisations' },
  { to: '/admin/clinical-rules', labelKey: 'navClinicalRules' },
  { to: '/admin/content', labelKey: 'navContent' },
  { to: '/admin/product', labelKey: 'navProduct' },
  { to: '/admin/system', labelKey: 'navSystem' },
]

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Unified entry & real authentication */}
            <Route path="/" element={<AuthEntryPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />

            {/* Caregiver Workspace */}
            <Route
              element={
                <RequireRole allowed={['caregiver']}>
                  <AppShell workspaceLabelKey="wsCaregiver" navItems={CAREGIVER_NAV} mobileBottom />
                </RequireRole>
              }
            >
              <Route path="/app" element={<CaregiverHome />} />
              <Route path="/app/children" element={<CaregiverChildren />} />
              <Route path="/app/children/:id" element={<ChildProfileView />} />
              <Route path="/app/growth" element={<GrowthTrackingView />} />
              <Route path="/app/screening" element={<ScreeningWorkflow />} />
              <Route path="/app/nutrition" element={<CaregiverNutrition />} />
              <Route path="/app/more" element={<CaregiverMore />} />
              <Route path="/app/more/reminders" element={<CaregiverReminders />} />
              <Route path="/app/more/referrals" element={<CaregiverReferrals />} />
              <Route path="/app/more/notifications" element={<CaregiverNotifications />} />
              <Route path="/app/more/product" element={<CaregiverProduct />} />
            </Route>

            {/* Health Worker Workspace */}
            <Route
              element={
                <RequireRole allowed={['health_worker']}>
                  <AppShell workspaceLabelKey="wsHealthWorker" navItems={HW_NAV} />
                </RequireRole>
              }
            >
              <Route path="/health-worker" element={<HealthWorkerOverview />} />
              <Route path="/health-worker/children" element={<HealthWorkerChildren />} />
              <Route path="/health-worker/children/:id" element={<ChildProfileView />} />
              <Route path="/health-worker/screening" element={<ScreeningWorkflow />} />
              <Route path="/health-worker/follow-ups" element={<HealthWorkerFollowUps />} />
              <Route path="/health-worker/referrals" element={<HealthWorkerReferrals />} />
            </Route>

            {/* Clinic / NGO Workspace */}
            <Route
              element={
                <RequireRole allowed={['organisation_admin']}>
                  <AppShell workspaceLabelKey="wsOrg" navItems={ORG_NAV} />
                </RequireRole>
              }
            >
              <Route path="/organisation" element={<OrgOverview />} />
              <Route path="/organisation/programmes" element={<OrgProgrammes />} />
              <Route path="/organisation/team" element={<OrgTeam />} />
              <Route path="/organisation/children" element={<OrgEnrolledChildren />} />
              <Route path="/organisation/reports" element={<OrgReports />} />
            </Route>

            {/* Super Administrator Workspace */}
            <Route
              element={
                <RequireRole allowed={['super_admin']}>
                  <AppShell workspaceLabelKey="wsAdmin" navItems={ADMIN_NAV} />
                </RequireRole>
              }
            >
              <Route path="/admin" element={<AdminOverview />} />
              <Route path="/admin/users" element={<AdminUsers />} />
              <Route path="/admin/organisations" element={<AdminOrganisations />} />
              <Route path="/admin/clinical-rules" element={<AdminClinicalRules />} />
              <Route path="/admin/content" element={<AdminContent />} />
              <Route path="/admin/product" element={<AdminProduct />} />
              <Route path="/admin/system" element={<AdminAuditAndSystem />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <FaqChatWidget />
        </BrowserRouter>
      </AuthProvider>
    </MotionConfig>
  )
}
