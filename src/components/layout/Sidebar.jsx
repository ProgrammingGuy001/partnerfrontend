import React from 'react';
import { NavLink } from 'react-router-dom';
import { House, CircleCheck, X, FileText, Camera, ClipboardList, Package, CalendarDays } from 'lucide-react';
import { useAuthStore } from '@store/authStore';
import { useUIStore } from '@store/uiStore';
import { isAccountReady } from '@utils/account';
import Button from '@components/common/Button';

const menuItems = [
  { name: 'Today & my jobs', path: '/dashboard', icon: House },
  { name: 'Account setup', path: '/verification', icon: CircleCheck },
  { name: 'Request materials', path: '/site-requisite', icon: FileText },
  { name: 'Check in / Check out', path: '/attendance', icon: Camera },
  { name: 'My schedule', path: '/roster', icon: CalendarDays },
  { name: 'Download report copy', path: '/daily-report', icon: ClipboardList },
  { name: 'Receive deliveries', path: '/site-grn', icon: Package },
];

const Sidebar = () => {
  const { sidebarOpen, setSidebarOpen } = useUIStore();
  const user = useAuthStore((state) => state.user);
  const ready = isAccountReady(user);

  return (
    <>
      {/* Overlay for mobile */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-foreground/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Primary navigation"
        className={`
          fixed top-0 left-0 z-50 flex h-full w-72 flex-col border-r bg-sidebar transition-transform duration-300
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
          lg:sticky lg:top-14 lg:h-[calc(100svh-3.5rem)] lg:w-64 lg:translate-x-0
        `}
      >
        <div className="flex h-14 items-center justify-between border-b px-4 lg:hidden">
          <p className="font-semibold">Menu</p>
          <Button
            variant="ghost"
            size="icon-lg"
            className="size-11"
            aria-label="Close menu"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="size-5" />
          </Button>
        </div>

        <p className="px-5 pt-5 pb-2 text-xs font-medium text-muted-foreground">
          {ready ? 'My work' : 'Getting started'}
        </p>
        {!ready && <p className="px-5 pb-4 text-sm text-muted-foreground">Finish account setup to open your jobs and schedule.</p>}

        <nav className="flex-1 overflow-y-auto px-3">
          <ul className="space-y-0.5">
            {menuItems.filter((item) => ready || item.path === '/verification').map((item) => (
              <li key={item.path}>
                <NavLink
                  to={item.path}
                  className={({ isActive }) =>
                    `flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm transition-colors ${isActive
                      ? 'bg-accent font-medium text-accent-foreground'
                      : 'text-foreground hover:bg-accent/50'
                    }`
                  }
                  onClick={() => {
                    if (window.innerWidth < 1024) {
                      setSidebarOpen(false);
                    }
                  }}
                >
                  {({ isActive }) => (
                    <>
                      <item.icon className={`size-5 ${isActive ? '' : 'text-muted-foreground'}`} aria-hidden="true" />
                      <span>{item.name}</span>
                    </>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </aside>
    </>
  );
};

export default Sidebar;
