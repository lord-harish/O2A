import { useAuth } from '@/contexts/AuthContext';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { MenuIcon } from '@/components/ui/Icons';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

interface HeaderProps {
  onMenuToggle: () => void;
}

export function Header({ onMenuToggle }: HeaderProps) {
  const { user, logout } = useAuth();

  return (
    <header className="sticky top-0 z-30 h-14 bg-white border-b border-slate-300/80 px-4 sm:px-6 flex items-center justify-between">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onMenuToggle}
          className="lg:hidden p-1.5 rounded border border-slate-300 text-slate-700 hover:bg-slate-100"
          aria-label="Open navigation menu"
        >
          <MenuIcon className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
            O2A Manufacturing & Accounting
          </span>
          <span className="hidden md:inline text-slate-300">/</span>
          <span className="hidden md:inline text-xs text-slate-500">
            Order to Audit Control System
          </span>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <ThemeToggle />
        {user && (
          <div className="flex items-center gap-2.5 text-right">
            <div className="hidden sm:block">
              <div className="text-xs font-semibold text-slate-900 leading-tight">
                {user.name}
              </div>
              <div className="text-[11px] text-slate-500 leading-tight">{user.email}</div>
            </div>
            <div className="flex items-center gap-1">
              {user.roles.map((role) => (
                <Badge key={role} variant="default">
                  {role}
                </Badge>
              ))}
            </div>
          </div>
        )}
        <Button variant="secondary" size="sm" onClick={() => void logout()}>
          Sign Out
        </Button>
      </div>
    </header>
  );
}
