import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { LobbyPage } from './components/lobby/LobbyPage';
import { RoomPage } from './components/room/RoomPage';
import { PacksPage } from './components/packs/PacksPage';
import { RankingsPage } from './components/rankings/RankingsPage';

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LobbyPage />} />
          <Route path="/room/:code" element={<RoomPage />} />
          <Route path="/packs" element={<PacksPage />} />
          <Route path="/rankings" element={<RankingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
