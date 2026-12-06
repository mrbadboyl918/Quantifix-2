import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import ErrorBoundary from '@/components/ErrorBoundary';
import AuthModal from '@/components/AuthModal';
import Navbar from '@/components/Navbar';
import Hero from '@/components/Hero';
import Clients from '@/components/Clients';
import About from '@/components/About';
import Services from '@/components/Services';
import Industries from '@/components/Industries';
import Technologies from '@/components/Technologies';
import Automation from '@/components/Automation';
import HRMS from '@/components/HRMS';
import CRM from '@/components/CRM';
import SoftwareSolutions from '@/components/SoftwareSolutions';
import Careers from '@/components/Careers';
import Contact from '@/components/Contact';
import Footer from '@/components/Footer';
import AdminDashboard from '@/components/admin/AdminDashboard';
import AdminLoginPage from '@/pages/AdminLoginPage';
import AnnouncementBanner from '@/components/AnnouncementBanner';
import ServicesPage from '@/pages/ServicesPage';
import ServiceDetailPage from '@/pages/ServiceDetailPage';
import TelecomEngineeringPage from '@/pages/TelecomEngineeringPage';
import ProjectsPage from '@/pages/ProjectsPage';

function ScrollToSection() {
  const location = useLocation();

  useEffect(() => {
    if (location.hash) {
      const id = location.hash.replace('#', '');
      setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    } else {
      window.scrollTo(0, 0);
    }
  }, [location]);

  return null;
}

function AdminRoute() {
  const { user, isAdmin, loading, adminChecked } = useAuth();

  if (loading || (user && !adminChecked)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="w-8 h-8 border-2 border-violet-300 border-t-violet-700 rounded-full animate-spin" />
      </div>
    );
  }

  // Not signed in, or signed in without admin rights -> dedicated admin login page
  if (!user || !isAdmin) return <Navigate to="/admin/login" replace />;

  return <AdminDashboard />;
}

function HomePage() {
  return (
    <main>
      <Hero />
      <About />
      <Services />
      <Industries />
      <Technologies />
      <Automation />
      <HRMS />
      <CRM />
      <SoftwareSolutions />
      <Careers />
      <Clients />
      <Contact />
    </main>
  );
}

function AppContent() {
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith('/admin');

  return (
    <>
      <ScrollToSection />
      {!isAdminRoute && <Navbar />}
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/services" element={<ServicesPage />} />
        <Route path="/services/telecom-engineering" element={<TelecomEngineeringPage />} />
        <Route path="/services/:slug" element={<ServiceDetailPage />} />
        <Route path="/projects" element={<ProjectsPage />} />
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route path="/admin" element={<AdminRoute />} />
      </Routes>
      {!isAdminRoute && <Footer />}
      {!isAdminRoute && <AuthModal />}
      {!isAdminRoute && <AnnouncementBanner />}
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <AppContent />
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
