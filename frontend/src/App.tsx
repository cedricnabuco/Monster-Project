import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import CatalogPage from './pages/CatalogPage'
import MonsterDetailPage from './pages/MonsterDetailPage'
import RankingPage from './pages/RankingPage'
import DiaryPage from './pages/DiaryPage'
import StatsPage from './pages/StatsPage'

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<CatalogPage />} />
        <Route path="/monsters/:id" element={<MonsterDetailPage />} />
        <Route path="/ranking" element={<RankingPage />} />
        <Route path="/diary" element={<DiaryPage />} />
        <Route path="/stats" element={<StatsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  )
}
