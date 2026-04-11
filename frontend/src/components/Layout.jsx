import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import Navbar from './Navbar';
import VerificationBanner from './VerificationBanner';

export default function Layout() {
  return (
    <div style={s.shell}>
      <Sidebar />
      <div style={s.main}>
        <Navbar />
        <VerificationBanner />
        <main style={s.content}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}

const s = {
  shell: {
    display: 'flex',
    height: '100vh',
    overflow: 'hidden',
    fontFamily: "'Segoe UI', system-ui, sans-serif",
  },
  main: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    background: '#f9fafb',
  },
  content: {
    flex: 1,
    overflowY: 'auto',
    padding: '28px 32px',
  },
};
