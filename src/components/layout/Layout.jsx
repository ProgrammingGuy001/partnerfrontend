
import React from 'react';
import Header from './Header';
import Sidebar from './Sidebar';
import Footer from './Footer';
import BottomNav from './BottomNav';

const Layout = ({ children }) => {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] rounded-md bg-card px-3 py-2 text-sm font-semibold text-foreground shadow-card"
      >
        Skip to main content
      </a>
      <Header />

      <div className="flex flex-1">
        <Sidebar />

        <main
          id="main-content"
          tabIndex={-1}
          className="min-w-0 flex-1 w-full"
        >
          {/* Bottom padding keeps content clear of the phone tab bar. */}
          <div className="mx-auto max-w-6xl px-4 pt-5 pb-28 sm:px-6 lg:py-8">
            {children}
          </div>
        </main>
      </div>

      <Footer />
      <BottomNav />
    </div>
  );
};

export default Layout;
