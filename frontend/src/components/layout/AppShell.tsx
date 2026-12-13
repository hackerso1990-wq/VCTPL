import React from 'react';
import { Outlet } from 'react-router-dom';
import { Navbar } from './Navbar';
import { Navigation5 } from '../ui/navigation-5';
import { Sidebar } from './Sidebar';
import { Footer } from './Footer';

interface AppShellProps {
  withSidebar?: boolean;
}

export const AppShell: React.FC<AppShellProps> = ({ withSidebar = false }) => {
  return (
    <div className="min-h-screen flex flex-col bg-navy-950 text-gray-100 cyber-grid">
      <Navbar />

      <div className="flex-1 flex w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 gap-6">
        {withSidebar && <Sidebar />}

        <main className="flex-1 min-w-0">
          <Outlet />
        </main>
      </div>

      <Footer />
    </div>
  );
};

export const PublicLayout: React.FC = () => {
  return (
    <div className="min-h-screen flex flex-col bg-navy-950 text-gray-100">
      <Navigation5 />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
};
