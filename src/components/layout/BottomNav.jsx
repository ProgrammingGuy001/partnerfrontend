import React from 'react';
import { NavLink } from 'react-router-dom';
import { Camera, ClipboardCheck, Ellipsis, House, Package } from 'lucide-react';
import { useAuthStore } from '@store/authStore';
import { useUIStore } from '@store/uiStore';
import { isAccountReady } from '@utils/account';

// Phone-only shortcuts to the four most-used screens; "More" opens the full menu.
const TABS = [
  { label: 'Home', path: '/dashboard', icon: House },
  { label: 'Check in', path: '/attendance', icon: Camera },
  { label: 'Materials', path: '/site-requisite', icon: ClipboardCheck },
  { label: 'Deliveries', path: '/site-grn', icon: Package },
];

const tabClass = 'flex min-h-14 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium text-muted-foreground';
const pillClass = 'flex h-8 w-14 items-center justify-center rounded-full';

const BottomNav = () => {
  const user = useAuthStore((state) => state.user);
  const setSidebarOpen = useUIStore((state) => state.setSidebarOpen);
  if (!isAccountReady(user)) return null;

  return (
    <nav
      aria-label="Shortcuts"
      className="fixed inset-x-0 bottom-0 z-30 flex border-t bg-card px-1 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:hidden"
    >
      {TABS.map((tab) => (
        <NavLink
          key={tab.path}
          to={tab.path}
          className={({ isActive }) => `${tabClass} ${isActive ? 'font-semibold text-foreground' : ''}`}
        >
          {({ isActive }) => (
            <>
              <span className={`${pillClass} ${isActive ? 'bg-accent text-accent-foreground' : ''}`}>
                <tab.icon className="size-5" aria-hidden="true" />
              </span>
              {tab.label}
            </>
          )}
        </NavLink>
      ))}
      <button type="button" className={tabClass} onClick={() => setSidebarOpen(true)}>
        <span className={pillClass}><Ellipsis className="size-5" aria-hidden="true" /></span>
        More
      </button>
    </nav>
  );
};

export default BottomNav;
