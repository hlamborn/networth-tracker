import { HashRouter, NavLink, Route, Routes, useLocation } from 'react-router';
import { useEffect } from 'react';
import { IconHome, IconPlus, IconSettings, IconWallet } from './components/Icons';
import { AccountDetailPage } from './pages/AccountDetailPage';
import { AccountsPage } from './pages/AccountsPage';
import { SettingsPage } from './pages/SettingsPage';
import { SummaryPage } from './pages/SummaryPage';
import { UpdatePage } from './pages/UpdatePage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function Shell() {
  const location = useLocation();
  return (
    <>
      <ScrollToTop />
      <main className="main" key={location.pathname}>
        <Routes location={location}>
          <Route path="/" element={<SummaryPage />} />
          <Route path="/accounts" element={<AccountsPage />} />
          <Route path="/accounts/:id" element={<AccountDetailPage />} />
          <Route path="/update" element={<UpdatePage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<SummaryPage />} />
        </Routes>
      </main>
      <nav className="tabbar" aria-label="Main">
        <NavLink to="/" end>
          <IconHome />
          <span>Summary</span>
        </NavLink>
        <NavLink to="/accounts">
          <IconWallet />
          <span>Accounts</span>
        </NavLink>
        <NavLink to="/update" className="tab-primary">
          <span className="tab-fab">
            <IconPlus />
          </span>
          <span>Update</span>
        </NavLink>
        <NavLink to="/settings">
          <IconSettings />
          <span>Settings</span>
        </NavLink>
      </nav>
    </>
  );
}

export function App() {
  return (
    <HashRouter>
      <Shell />
    </HashRouter>
  );
}
