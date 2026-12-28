import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import { Loading } from './components/StateViews'
import CatalogPage from './pages/CatalogPage'

// CatalogPage is the landing route, so it stays in the initial bundle.
// The other routes are code-split: each loads on demand, which keeps heavy
// dependencies (notably Recharts in StatsPage) out of the initial download.
const MonsterDetailPage = lazy(() => import('./pages/MonsterDetailPage'))
const RankingPage = lazy(() => import('./pages/RankingPage'))
const DiaryPage = lazy(() => import('./pages/DiaryPage'))
const StatsPage = lazy(() => import('./pages/StatsPage'))

export default function App() {
  return (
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
  )
}
