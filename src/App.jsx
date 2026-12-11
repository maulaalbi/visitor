import { Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { StoreProvider, useStore } from './lib/store'
import { ToastProvider } from './components/ui'
import AppShell from './layouts/AppShell'
import Login from './pages/Login'
import ReceptionHome from './pages/reception/Home'
import Register from './pages/reception/Register'
import Kiosk from './pages/gate/Kiosk'
import RoomKiosk from './pages/gate/RoomKiosk'
import RoomsPage from './pages/rooms/Rooms'
import RoomDayPage from './pages/rooms/RoomDay'
import RoomPage from './pages/rooms/RoomPage'
import Dashboard from './pages/admin/Dashboard'
import Visitors from './pages/admin/Visitors'
import StaffLog from './pages/admin/StaffLog'
import Invitations from './pages/admin/Invitations'
import HistoryPage from './pages/admin/History'
import Analytics from './pages/admin/Analytics'
import Reports from './pages/admin/Reports'
import Emails from './pages/admin/Emails'
import RoomMaster from './pages/admin/RoomMaster'
import UsersPage from './pages/admin/Users'
import Audit from './pages/admin/Audit'

const HOME = { admin: '/admin', division_admin: '/divisi', receptionist: '/reception', gate: '/gate', room_gate: '/room-gate' }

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
              <Route path="invitations" element={<Invitations />} />
              <Route path="visitors" element={<Visitors />} />
              <Route path="staff-log" element={<StaffLog />} />
              <Route path="rooms" element={<RoomsPage />} />
              <Route path="rooms/day/:date" element={<RoomDayPage />} />
              <Route path="rooms/room/:roomId" element={<RoomPage />} />
            </Route>
          </Route>

          <Route element={<Guard role="gate" />}>
            <Route path="/gate" element={<Kiosk />} />
          </Route>

          <Route element={<Guard role="room_gate" />}>
            <Route path="/room-gate" element={<RoomKiosk />} />
          </Route>

          <Route element={<Guard role="division_admin" />}>
            <Route path="/divisi" element={<AppShell />}>
              <Route index element={<Dashboard />} />
              <Route path="visitors" element={<Visitors />} />
              <Route path="history" element={<HistoryPage />} />
              <Route path="invitations" element={<Invitations />} />
              <Route path="staff-log" element={<StaffLog />} />
              <Route path="rooms" element={<RoomsPage />} />
              <Route path="rooms/day/:date" element={<RoomDayPage />} />
              <Route path="rooms/room/:roomId" element={<RoomPage />} />
              <Route path="analytics" element={<Analytics />} />
              <Route path="reports" element={<Reports />} />
              <Route path="emails" element={<Emails />} />
              <Route path="audit" element={<Audit />} />
              <Route path="users" element={<UsersPage />} />
            </Route>
          </Route>

          <Route element={<Guard role="admin" />}>
            <Route path="/admin" element={<AppShell />}>
              <Route index element={<Dashboard />} />
              <Route path="approvals" element={<Navigate to="/admin" replace />} />
              <Route path="visitors" element={<Visitors />} />
              <Route path="invitations" element={<Invitations />} />
              <Route path="rooms" element={<RoomsPage />} />
              <Route path="rooms/day/:date" element={<RoomDayPage />} />
              <Route path="rooms/room/:roomId" element={<RoomPage />} />
              <Route path="room-master" element={<RoomMaster />} />
              <Route path="history" element={<HistoryPage />} />
              <Route path="staff-log" element={<StaffLog />} />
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
