import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Logo } from '@/components/ui/Logo';

const Navbar = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <nav className="sticky top-0 z-50 flex items-center justify-between px-6 py-4 border-b border-border bg-background/90 backdrop-blur-md">
      <Link to="/" className="flex items-center gap-2">
        <Logo size="lg" className="h-20" />
      </Link>
      <div className="flex items-center gap-6">
        {user ? (
          <>
            <Link to="/dashboard" className="text-muted-foreground hover:text-foreground transition-colors">Dashboard</Link>
            <Link to="/study" className="text-muted-foreground hover:text-foreground transition-colors">Study</Link>
            <Link to="/leagues" className="text-muted-foreground hover:text-foreground transition-colors">Leagues</Link>
            <Link to="/account" className="text-muted-foreground hover:text-foreground transition-colors">Account</Link>
            <button onClick={() => { logout(); navigate('/'); }} className="bg-primary text-primary-foreground px-4 py-2 rounded-full hover:opacity-80 transition-opacity">
              Log out
            </button>
          </>
        ) : (
          <>
            <Link to="/login" className="text-muted-foreground hover:text-foreground transition-colors">Log in</Link>
            <Link to="/signup" className="bg-primary text-primary-foreground px-5 py-2 rounded-full hover:opacity-80 transition-opacity">
              Sign up
            </Link>
          </>
        )}
      </div>
    </nav>
  );
};

export default Navbar;
