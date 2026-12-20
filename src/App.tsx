import React from 'react';
import { IosInstallBanner } from './components/IosInstallBanner';
import { Layout } from './components/Layout';
import { PinScreen } from './components/PinScreen';
import { ToastContainer } from './components/ToastContainer';
import { UpdateModal } from './components/UpdateModal';
import { AppProvider, useApp } from './context/AppContext';
import { ClosingReportsPage } from './pages/ClosingReportsPage';
import { DashboardPage } from './pages/DashboardPage';
import { InventoryPage } from './pages/InventoryPage';
import { LossesPage } from './pages/LossesPage';
import { PurchasesPage } from './pages/PurchasesPage';
import { RentsPage } from './pages/RentsPage';
import { SalariesPage } from './pages/SalariesPage';
import { SalesPage } from './pages/SalesPage';
import { SettingsPage } from './pages/SettingsPage';

const AppShell: React.FC = () => {
  const { ready, activeTab, isLocked, needsInitialPinSetup } = useApp();

  if (!ready) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-surface-950 flex flex-col items-center justify-center gap-3 p-6">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-brand-400 to-brand-600 animate-pulse flex items-center justify-center text-slate-950 font-black text-2xl shadow-lg">
          ك
        </div>
        <p className="text-sm font-bold text-slate-500 dark:text-slate-400">جاري تحميل منظومة الحسابات...</p>
      </div>
    );
  }

  if (needsInitialPinSetup) {
    return (
      <>
        <ToastContainer />
        <PinScreen mode="setup" />
      </>
    );
  }

  if (isLocked) {
    return (
      <>
        <ToastContainer />
        <PinScreen mode="unlock" />
      </>
    );
  }

  const renderPage = () => {
    switch (activeTab) {
      case 'dashboard':
        return <DashboardPage />;
      case 'sales':
        return <SalesPage />;
      case 'purchases':
        return <PurchasesPage />;
      case 'salaries':
        return <SalariesPage />;
      case 'rents':
        return <RentsPage />;
      case 'inventory':
        return <InventoryPage />;
      case 'losses':
        return <LossesPage />;
      case 'closing':
        return <ClosingReportsPage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <DashboardPage />;
    }
  };

  return (
    <>
      <ToastContainer />
      <UpdateModal />
      <Layout>{renderPage()}</Layout>
      <IosInstallBanner />
    </>
  );
};

export function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}

export default App;
