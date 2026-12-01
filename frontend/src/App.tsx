import { useEffect, useState } from 'react'
import { BrandHeader, type UserRole } from './components/BrandHeader'
import { BuyerPortal } from './components/BuyerPortal'
import { FarmerPortal } from './components/FarmerPortal'
import { HeroLanding } from './components/HeroLanding'

export function App() {
  const [role, setRole] = useState<UserRole>('landing')
  const [introDone, setIntroDone] = useState(false)

  useEffect(() => {
    if (introDone) return
    const timer = window.setTimeout(() => {
      setIntroDone(true)
    }, 1500)
    return () => window.clearTimeout(timer)
  }, [introDone])

  return (
    <div className="min-h-screen bg-[#FAF8F2] text-[#1B3B24]">
      {role !== 'landing' && (
        <BrandHeader
          role={role}
          onBackToRoleSelect={() => {
            setRole('landing')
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
          }}
        />
      )}

      {role === 'farmer' && <FarmerPortal />}

      {role === 'buyer' && <BuyerPortal />}
    </div>
  )
}

export default App
