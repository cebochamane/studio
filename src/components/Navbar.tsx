import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Logo } from '@/components/ui/Logo';
import { useState, useEffect } from 'react';
import { Menu, X } from 'lucide-react';

const NAV_LINKS_AUTHED = [
  { label: 'Dashboard', href: '/dashboard' },
  { label: 'Study',     href: '/study'     },
  { label: 'Leagues',   href: '/leagues'   },
  { label: 'Account',   href: '/account'   },
];

const Navbar = () => {
  const { user, logout } = useAuth();
  const navigate    = useNavigate();
  const location    = useLocation();
  const [scrolled,  setScrolled]  = useState(false);
  const [menuOpen,  setMenuOpen]  = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close mobile menu on route change
  useEffect(() => { setMenuOpen(false); }, [location.pathname]);

  const isActive = (href: string) => location.pathname === href;

  return (
    <nav
      className={[
        'sticky top-0 z-50 bg-background/95 backdrop-blur-md transition-all duration-200',
        scrolled ? 'shadow-[0_1px_0_0_hsl(var(--border))]' : 'border-b border-border',
      ].join(' ')}
    >
      <div className="flex items-center justify-between px-4 sm:px-6 md:px-10 lg:px-14 h-[72px] landscape:h-12">
        {/* Wordmark */}
        <Link to={user ? '/dashboard' : '/'} className="flex items-center shrink-0">
          <Logo size="lg" />
        </Link>

        {/* Desktop nav */}
        <div className="hidden md:flex items-center gap-7">
          {user ? (
            <>
              {NAV_LINKS_AUTHED.map(({ label, href }) => (
                <Link
                  key={href}
                  to={href}
                  className={[
                    'text-body-sm transition-colors duration-150',
                    isActive(href)
                      ? 'text-foreground font-medium'
                      : 'text-muted-foreground hover:text-foreground',
                  ].join(' ')}
                >
                  {label}
                </Link>
              ))}
              <button
                onClick={() => { logout(); navigate('/'); }}
                className="text-body-sm text-muted-foreground hover:text-foreground transition-colors duration-150"
              >
                Log out
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="text-body-sm text-muted-foreground hover:text-foreground transition-colors duration-150"
              >
                Log in
              </Link>
              <Link
                to="/signup"
                className="text-body-sm bg-primary text-primary-foreground px-5 py-2 rounded-full hover:opacity-80 transition-opacity font-medium"
              >
                Sign up
              </Link>
            </>
          )}
        </div>

        {/* Mobile hamburger */}
        <button
          className="md:hidden p-1 text-muted-foreground hover:text-foreground transition-colors"
          onClick={() => setMenuOpen(v => !v)}
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
        >
          {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile menu panel */}
      {menuOpen && (
        <div className="md:hidden border-t border-border px-6 py-5 flex flex-col gap-4 bg-background">
          {user ? (
            <>
              {NAV_LINKS_AUTHED.map(({ label, href }) => (
                <Link
                  key={href}
                  to={href}
                  className={[
                    'text-body transition-colors py-0.5',
                    isActive(href) ? 'text-foreground font-medium' : 'text-muted-foreground',
                  ].join(' ')}
                >
                  {label}
                </Link>
              ))}
              <button
                onClick={() => { logout(); navigate('/'); }}
                className="text-body text-muted-foreground text-left py-0.5"
              >
                Log out
              </button>
            </>
          ) : (
            <>
              <Link to="/login"  className="text-body text-muted-foreground py-0.5">Log in</Link>
              <Link to="/signup" className="text-body text-foreground font-medium py-0.5">Sign up →</Link>
            </>
          )}
        </div>
      )}
    </nav>
  );
};

export default Navbar;
