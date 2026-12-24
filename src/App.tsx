import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { ToastContainer } from '@/components/ui/ToastContainer';
import { DashboardPage } from '@/pages/DashboardPage';
import { TendersPage } from '@/pages/TendersPage';
import { TenderDetailPage } from '@/pages/TenderDetailPage';
import { RequirementsPage } from '@/pages/RequirementsPage';
import { EligibilityPage } from '@/pages/EligibilityPage';
import { DocumentsPage } from '@/pages/DocumentsPage';
import { BidsPage } from '@/pages/BidsPage';
import { ReviewsPage } from '@/pages/ReviewsPage';
import { ReportsPage } from '@/pages/ReportsPage';
import { SettingsPage } from '@/pages/SettingsPage';

export function App() {
  return (
    <BrowserRouter>
      <AppShell>
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/tenders" element={<TendersPage />} />
          <Route path="/tenders/:id" element={<TenderDetailPage />} />
          <Route path="/requirements" element={<RequirementsPage />} />
          <Route path="/eligibility" element={<EligibilityPage />} />
          <Route path="/documents" element={<DocumentsPage />} />
          <Route path="/bids" element={<BidsPage />} />
          <Route path="/reviews" element={<ReviewsPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
      <ToastContainer />
    </BrowserRouter>
  );
}

export default App;
