import { lazy } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';

// Each page is loaded on demand → smaller first download.
const Overview = lazy(() => import('./pages/Overview'));
const Analysis = lazy(() => import('./pages/Analysis'));
const Savings = lazy(() => import('./pages/Savings'));
const Sdg = lazy(() => import('./pages/Sdg'));
const Admin = lazy(() => import('./pages/Admin'));
const Settings = lazy(() => import('./pages/Settings'));

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Overview />} />
          <Route path="analysis" element={<Analysis />} />
          <Route path="savings" element={<Savings />} />
          <Route path="sdg" element={<Sdg />} />
          <Route path="admin" element={<Admin />} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<Overview />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
