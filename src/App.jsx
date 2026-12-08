import { Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { StoreProvider, useStore } from './lib/store'
import { ToastProvider } from './components/ui'
import AppShell from './layouts/AppShell'
import Login from './pages/Login'
import ReceptionHome from './pages/reception/Home'
import Register from './pages/reception/Register'
import SearchPage from './pages/reception/Search'
import Kiosk from './pages/gate/Kiosk'
import Dashboard from './pages/admin/Dashboard'
import Approvals from './pages/admin/Approvals'
import Visitors from './pages/admin/Visitors'
import HistoryPage from './pages/admin/History'
import Analytics from './pages/admin/Analytics'
import Reports from './pages/admin/Reports'
import Emails from './pages/admin/Emails'
import UsersPage from './pages/admin/Users'
import Audit from './pages/admin/Audit'

const HOME = { admin: '/admin', receptionist: '/reception', gate: '/gate' }

// Hanya peran yang sesuai yang boleh membuka sebuah area
function Guard({ role }) {
  const { session } = useStore()
  if (!session) return <Navigate to="/" replace />
  if (session.role !== role) return <Navigate to={HOME[session.role]} replace />
  return <Outlet />
}

function Entry() {
  const { session } = useStore()
  return session ? <Navigate to={HOME[session.role]} replace /> : <Login />
}

export default function App() {
  return (
    <StoreProvider>
      <ToastProvider>
        <Routes>
          <Route path="/" element={<Entry />} />

          <Route element={<Guard role="receptionist" />}>
            <Route path="/reception" element={<AppShell />}>
              <Route index element={<ReceptionHome />} />
              <Route path="register" element={<Register />} />
              <Route path="search" element={<SearchPage />} />
            </Route>
          </Route>

          <Route element={<Guard role="gate" />}>
            <Route path="/gate" element={<Kiosk />} />
          </Route>

          <Route element={<Guard role="admin" />}>
            <Route path="/admin" element={<AppShell />}>
              <Route index element={<Dashboard />} />
              <Route path="approvals" element={<Approvals />} />
              <Route path="visitors" element={<Visitors />} />
              <Route path="history" element={<HistoryPage />} />
              <Route path="analytics" element={<Analytics />} />
              <Route path="reports" element={<Reports />} />
              <Route path="emails" element={<Emails />} />
              <Route path="users" element={<UsersPage />} />
              <Route path="audit" element={<Audit />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ToastProvider>
    </StoreProvider>
  )
}
