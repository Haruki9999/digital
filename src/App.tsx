import { lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';

// Each page is loaded on demand → smaller first download.
const Overview = lazy(() => import('./pages/Overview'));
const Analysis = lazy(() => import('./pages/Analysis'));
const DigitalTwin = lazy(() => import('./pages/DigitalTwin'));
const Savings = lazy(() => import('./pages/Savings'));
const Settings = lazy(() => import('./pages/Settings'));

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Overview />} />
          <Route path="twin" element={<DigitalTwin />} />
          {/* Old addresses → tabs of the Digital twin page */}
          <Route path="sensors" element={<Navigate to="/twin?tab=sensors" replace />} />
          <Route path="admin" element={<Navigate to="/twin?tab=control" replace />} />
          <Route path="analysis" element={<Analysis />} />
          <Route path="savings" element={<Savings />} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<Overview />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
