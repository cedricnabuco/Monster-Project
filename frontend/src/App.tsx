import { lazy, Suspense, useCallback, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import { LockContext } from './components/LockContext'
import PasswordGate from './components/PasswordGate'
import { Loading } from './components/StateViews'
import CatalogPage from './pages/CatalogPage'
import { isUnlocked, lock } from './utils/authGate'

// CatalogPage is the landing route, so it stays in the initial bundle.
// The other routes are code-split: each loads on demand, which keeps heavy
// dependencies (notably Recharts in StatsPage) out of the initial download.
const MonsterDetailPage = lazy(() => import('./pages/MonsterDetailPage'))
const RankingPage = lazy(() => import('./pages/RankingPage'))
const DiaryPage = lazy(() => import('./pages/DiaryPage'))
const StatsPage = lazy(() => import('./pages/StatsPage'))

export default function App() {
  // Cadeado visual: inicia bloqueado a menos que o dispositivo esteja
  // "lembrado" (dentro dos 30 dias). Ver utils/authGate.
  const [unlocked, setUnlocked] = useState(() => isUnlocked())

  // Ação do botão "Sair" (StatsPage): limpa o marcador e volta ao gate sem
  // reload. Exposta via LockContext.
  const handleLock = useCallback(() => {
    lock()
    setUnlocked(false)
  }, [])

  if (!unlocked) {
    return <PasswordGate onUnlock={() => setUnlocked(true)} />
  }

  return (
    <LockContext.Provider value={handleLock}>
      <Layout>
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route path="/" element={<CatalogPage />} />
            <Route path="/monsters/:id" element={<MonsterDetailPage />} />
            <Route path="/ranking" element={<RankingPage />} />
            <Route path="/diary" element={<DiaryPage />} />
            <Route path="/stats" element={<StatsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </Layout>
    </LockContext.Provider>
  )
}
