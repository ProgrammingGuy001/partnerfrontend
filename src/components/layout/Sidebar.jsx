import React from 'react';
import { NavLink } from 'react-router-dom';
import { House, CircleCheck, X, FileText, Camera, Package, CalendarDays } from 'lucide-react';
import { useAuthStore } from '@store/authStore';
import { useUIStore } from '@store/uiStore';
import { isAccountReady } from '@utils/account';
import Button from '@components/common/Button';

const groups = [
  { title: null, items: [{ name: 'Home', path: '/dashboard', icon: House }] },
  {
    title: 'At the site',
    items: [
      { name: 'Check in/out', path: '/attendance', icon: Camera },
      { name: 'My schedule', path: '/roster', icon: CalendarDays },
    ],
  },
  {
    title: 'Materials',
    items: [
      { name: 'Order materials', path: '/site-requisite', icon: FileText },
      { name: 'Materials received', path: '/site-grn', icon: Package },
    ],
  },
  { title: 'My account', items: [{ name: 'Account setup', path: '/verification', icon: CircleCheck }] },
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

        {!ready && <p className="px-5 py-4 text-base text-muted-foreground">Finish account setup to open your jobs and schedule.</p>}
        {ready && <div className="pt-3" />}

        <nav className="flex-1 overflow-y-auto px-3">
          {groups.map((group) => {
            const items = group.items.filter((item) => ready || item.path === '/verification');
            if (items.length === 0) return null;
            return (
              <div key={group.title || 'home'} className="mb-3">
                {group.title && <p className="px-3 pb-1 text-sm font-medium text-muted-foreground">{group.title}</p>}
                <ul className="space-y-0.5">
                  {items.map((item) => (
                  <li key={item.path}>
                    <NavLink
                      to={item.path}
                      className={({ isActive }) =>
                        `flex min-h-12 items-center gap-3 rounded-lg px-3 text-base transition-colors ${isActive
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
              </div>
            );
          })}
        </nav>
      </aside>
    </>
  );
};

export default Sidebar;
