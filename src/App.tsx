import React, { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { PayrollProvider, usePayroll } from './context/PayrollContext';
import { Navbar } from './components/common/Navbar';
import { StepperWizard } from './components/common/StepperWizard';
import { FastEditableGrid } from './components/novedades/FastEditableGrid';
import { EmployeeTable } from './components/employees/EmployeeTable';
import { PlanillaReviewView } from './components/planilla/PlanillaReviewView';
import { BoletasView } from './components/boletas/BoletasView';
import { DashboardView } from './components/dashboard/DashboardView';
import { ConfigModal } from './components/common/ConfigModal';
import { LoginView } from './components/auth/LoginView';

const MainLayout: React.FC<{ onOpenConfig: () => void }> = ({ onOpenConfig }) => {
  const [activeTab, setActiveTab] = useState<string>('wizard');

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col font-sans">
      <Navbar
        onOpenConfig={onOpenConfig}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex-1 w-full space-y-6">
        {activeTab === 'wizard' && (
          <div className="space-y-6">
            <StepperWizard onNavigateToBoletas={() => setActiveTab('boletas')} />
            <div className="grid grid-cols-1 gap-6">
              <FastEditableGrid />
              <PlanillaReviewView />
            </div>
          </div>
        )}

        {activeTab === 'empleados' && <EmployeeTable />}

        {activeTab === 'boletas' && <BoletasView />}

        {activeTab === 'dashboard' && <DashboardView />}
      </main>

      <footer className="bg-white border-t border-slate-200 py-3 text-center text-xs text-slate-500">
        Grupo Decorm © 2026 · Sistema Planillero Quincenal · Conectado con Google Sheets & Apps Script V8
      </footer>
    </div>
  );
};

const AppContent: React.FC = () => {
  const { user, isLoading } = useAuth();
  const { refreshAll } = usePayroll();
  const [configOpen, setConfigOpen] = useState<boolean>(false);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center text-white text-xs space-x-2">
        <div className="w-5 h-5 border-2 border-white/20 border-t-white rounded-full animate-spin" />
        <span>Iniciando Sistema Planillero Grupo Decorm...</span>
      </div>
    );
  }

  return (
    <>
      {!user ? (
        <LoginView onOpenConfig={() => setConfigOpen(true)} />
      ) : (
        <MainLayout onOpenConfig={() => setConfigOpen(true)} />
      )}

      <ConfigModal
        isOpen={configOpen}
        onClose={() => setConfigOpen(false)}
        onSaved={() => refreshAll()}
      />
    </>
  );
};

export function App() {
  return (
    <AuthProvider>
      <PayrollProvider>
        <AppContent />
      </PayrollProvider>
    </AuthProvider>
  );
}

export default App;
