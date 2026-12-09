import React from 'react';
import { NavLink } from 'react-router-dom';
import { Camera, CircleCheck, House } from 'lucide-react';
import { useAuthStore } from '@store/authStore';
import { isAccountReady } from '@utils/account';

// Phone-only: the whole app fits in three tabs, so there is no "More" menu.
const TABS = [
  { label: 'My jobs', path: '/dashboard', icon: House },
  { label: 'Check in/out', path: '/attendance', icon: Camera },
  { label: 'Account', path: '/verification', icon: CircleCheck },
];

const tabClass = 'flex min-h-16 flex-1 flex-col items-center justify-center gap-1 text-center text-sm font-medium leading-tight text-muted-foreground';
const pillClass = 'flex h-8 w-14 items-center justify-center rounded-full';

const BottomNav = () => {
  const user = useAuthStore((state) => state.user);
  // Before setup is done, only check in/out and account setup open.
  const tabs = isAccountReady(user) ? TABS : TABS.filter((tab) => tab.path !== '/dashboard');

  return (
    <nav
      aria-label="Shortcuts"
      className="fixed inset-x-0 bottom-0 z-30 flex border-t bg-card px-1 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:hidden"
    >
      {tabs.map((tab) => (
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
    </nav>
  );
};

export default BottomNav;
