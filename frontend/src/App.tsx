import { Navigate, Route, Routes } from 'react-router'
import { AppLayout } from './components/AppLayout'
import { EventsPage } from './pages/EventsPage'
import { LoginPage } from './pages/LoginPage'
import { RegisterPage } from './pages/RegisterPage'
import { GuestOnly, RequireAuth } from './routes/guards'

// Routes only; the router and AuthProvider are supplied by main.tsx (and by
// the test helper), so tests can start at any URL.
export default function App() {
  return (
    <Routes>
      <Route element={<GuestOnly />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      <Route element={<RequireAuth />}>
        <Route element={<AppLayout />}>
          <Route path="/" element={<EventsPage />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
