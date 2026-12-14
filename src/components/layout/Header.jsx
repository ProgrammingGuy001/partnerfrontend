import React, { useEffect, useState } from 'react';
import { Menu, LogOut, Languages } from 'lucide-react';
import { useUIStore } from '@store/uiStore';
import { useAuthStore } from '@store/authStore';
import { useAuth } from '@hooks/useAuth';
import { formatters } from '@utils/formatters';
import Button from '@components/common/Button';
import { Avatar, AvatarFallback } from '@components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@components/ui/dropdown-menu';
import Modal from '@components/common/Modal';
import { list as listOutbox } from '@utils/outbox';
import { chosenLang, switchLanguage } from '@/lib/i18n';

const Header = () => {
  const { toggleSidebar } = useUIStore();
  const user = useAuthStore((state) => state.user);
  const { logout } = useAuth();
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [unsent, setUnsent] = useState(0);

  // Logging out wipes what is saved on this phone, so say so if something is still waiting to be sent.
  useEffect(() => {
    if (showLogoutModal) listOutbox().then((all) => setUnsent(all.length), () => setUnsent(0));
  }, [showLogoutModal]);

  const fullName = [user?.first_name, user?.last_name].filter(Boolean).join(' ').trim();
  const fallbackName = user?.name || user?.email || formatters.phone(user?.phone_number) || 'User';

  const getInitials = () => {
    if (user?.first_name && user?.last_name) return `${user.first_name[0]}${user.last_name[0]}`.toUpperCase();
    if (fullName) {
      const parts = fullName.split(' ').filter(Boolean);
      if (parts.length > 1) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
      return fullName.slice(0, 2).toUpperCase();
    }
    return String(fallbackName).slice(0, 2).toUpperCase();
  };
  const initials = getInitials();

  const handleLogout = () => {
    setShowLogoutModal(false);
    logout();
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b bg-card">
        <div className="flex h-14 items-center justify-between gap-2 px-1 lg:px-6">
          <div className="flex items-center gap-1 lg:gap-3">
            <Button
              variant="ghost"
              size="icon-lg"
              onClick={toggleSidebar}
              className="size-11 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="size-5" />
            </Button>
            <img
              src="/splash-icon.png"
              alt="Modula, a JSW Enterprise"
              className="h-6 w-auto lg:h-7"
            />
          </div>

          <div className="flex items-center">
            {user && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="relative size-11 rounded-full p-0" aria-label="Account menu">
                    <Avatar className="size-9">
                      <AvatarFallback className="bg-secondary text-sm font-semibold text-secondary-foreground">
                        {initials}
                      </AvatarFallback>
                    </Avatar>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-56" align="end" forceMount>
                  <DropdownMenuLabel className="font-normal">
                    <div className="flex flex-col space-y-1">
                      <p className="text-sm font-medium leading-none">{fullName ? formatters.capitalize(fullName) : fallbackName}</p>
                      <p className="text-xs leading-none text-muted-foreground">
                        {formatters.phone(user?.phone_number)}
                      </p>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => switchLanguage(chosenLang() === 'hi' ? 'en' : 'hi')} className="cursor-pointer">
                    <Languages className="mr-2 h-4 w-4" />
                    <span translate="no">{chosenLang() === 'hi' ? 'Switch to English' : 'हिंदी में बदलें'}</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => setShowLogoutModal(true)} className="text-destructive focus:text-destructive cursor-pointer">
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>Log out</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>
      </header>

      <Modal
        isOpen={showLogoutModal}
        onClose={() => setShowLogoutModal(false)}
        title="Log out"
        size="sm"
      >
        <div className="text-center">
          <p className="text-muted-foreground mb-6">
            Do you want to log out?
          </p>
          {unsent > 0 && (
            <p role="alert" className="mb-6 rounded-lg border border-warning/30 bg-warning/10 p-3 text-base font-semibold text-foreground">
              {unsent === 1 ? '1 item is saved on this phone and not sent yet. If you log out now, it is lost.' : `${unsent} items are saved on this phone and not sent yet. If you log out now, they are lost.`}
            </p>
          )}
          <div className="flex gap-3 justify-center">
            <Button
              variant="outline"
              onClick={() => setShowLogoutModal(false)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={handleLogout}
            >
              Log out
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
};

export default Header;
