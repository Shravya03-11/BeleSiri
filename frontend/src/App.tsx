import { useEffect, useState } from 'react'
import { api, type NotificationRecord, type SpoilageAlertRecord } from './api/client'
import { BrandHeader, type ActiveView, type UserRole } from './components/BrandHeader'
import { BuyerPortal } from './components/BuyerPortal'
import { FarmerPortal } from './components/FarmerPortal'
import { FreshnessIntelligenceDashboard } from './components/FreshnessIntelligenceDashboard'
import { HeroLanding } from './components/HeroLanding'
import { HubOperatorPortal } from './components/HubOperatorPortal'
import { MarketIntelligence } from './components/MarketIntelligence'
import { MarketWatch } from './components/MarketWatch'
import { LanguageProvider } from './i18n/LanguageContext'

export function App() {
  const [role, setRole] = useState<UserRole>('landing')
  const [activeView, setActiveView] = useState<ActiveView>('portal')
  const [introDone, setIntroDone] = useState(false)
  const [unreadAlerts, setUnreadAlerts] = useState(0)
  const [notifications, setNotifications] = useState<NotificationRecord[]>([])
  const [freshnessAlerts, setFreshnessAlerts] = useState<SpoilageAlertRecord[]>([])
  const [intelCommodity, setIntelCommodity] = useState('Tomato')
  const [farmerShortcut, setFarmerShortcut] = useState<{
    commodity: string
    hub?: string
    nonce: number
  } | null>(null)

  const refreshAlertBadge = (targetRole: UserRole = role) => {
    api
      .getMarketWatchStatus()
      .then((s) => setUnreadAlerts(s.unread_count))
      .catch(() => {})
    const notifRole = targetRole === 'buyer' ? 'buyer' : targetRole === 'farmer' ? 'farmer' : undefined
    api
      .getNotifications(notifRole)
      .then(setNotifications)
      .catch(() => {})
    api
      .getFreshnessAlerts(false)
      .then(setFreshnessAlerts)
      .catch(() => {})
  }

  useEffect(() => {
    refreshAlertBadge(role)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role])

  useEffect(() => {
    if (introDone) return
    const timer = window.setTimeout(() => {
      setIntroDone(true)
    }, 1500)
    return () => window.clearTimeout(timer)
  }, [introDone])

  const openBuyersForCrop = (commodity: string, hub?: string) => {
    setRole('farmer')
    setActiveView('portal')
    setFarmerShortcut({ commodity, hub, nonce: Date.now() })
  }

  const openMarketIntel = (commodity?: string) => {
    if (commodity) setIntelCommodity(commodity)
    setActiveView('intelligence')
  }

  return (
    <LanguageProvider>
    <div className="min-h-screen bg-[#FAF8F2] text-[#1B3B24]">
      {role !== 'landing' && (
        <BrandHeader
          role={role}
          activeView={activeView}
          onSelectView={setActiveView}
          unreadAlertCount={unreadAlerts}
          notifications={notifications}
          freshnessAlerts={freshnessAlerts}
          onMarkNotificationRead={(id) => {
            void api.markNotificationRead(id).then(() => {
              setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)))
            })
          }}
          onMarkFreshnessAlertRead={(id) => {
            void api.markFreshnessAlertRead(id).then(() => {
              setFreshnessAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, is_read: true } : a)))
            })
          }}
          onBackToRoleSelect={() => {
            setRole('landing')
            setActiveView('portal')
            setIntroDone(true)
          }}
        />
      )}

      {role === 'landing' && (
        <HeroLanding
          introDone={introDone}
          onSkipIntro={() => setIntroDone(true)}
          onSelectRole={(selectedRole) => {
            setIntroDone(true)
            setRole(selectedRole)
            setActiveView('portal')
            refreshAlertBadge()
          }}
        />
      )}

      {role !== 'landing' && activeView === 'intelligence' && (
        <MarketIntelligence
          initialCommodity={intelCommodity}
          onFindBuyersForCrop={(comm) => openBuyersForCrop(comm)}
        />
      )}

      {role !== 'landing' && activeView === 'freshness' && (
        <FreshnessIntelligenceDashboard role={role} />
      )}

      {role !== 'landing' && activeView === 'market-watch' && (
        <MarketWatch
          onRescueCrop={(comm, hub) => openBuyersForCrop(comm, hub)}
          onAlertsUpdated={refreshAlertBadge}
        />
      )}

      {role === 'farmer' && activeView === 'portal' && (
        <FarmerPortal
          shortcut={farmerShortcut}
          onOpenMarketIntelligence={openMarketIntel}
          onOpenMarketWatch={() => setActiveView('market-watch')}
        />
      )}

      {role === 'buyer' && activeView === 'portal' && <BuyerPortal />}

      {role === 'hub_operator' && activeView === 'portal' && <HubOperatorPortal />}
    </div>
    </LanguageProvider>
  )
}

export default App
