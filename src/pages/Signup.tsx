import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { motion } from 'framer-motion';
import { Logo } from '@/components/ui/Logo';

const Signup = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [verificationSent, setVerificationSent] = useState(false);
  const { signup, loginWithProvider } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await signup(email, password, name);
      setVerificationSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-sm"
      >
        <div className="flex justify-center mb-8">
          <Link to="/"><Logo size="md" className="h-8" /></Link>
        </div>
        <h1 className="text-foreground text-center mb-8" style={{ fontFamily: "'Lora', serif", fontSize: '28px', fontWeight: 500 }}>
          Start your journey
        </h1>

        {verificationSent ? (
          <div className="space-y-4 text-center">
            <div className="text-5xl">📧</div>
            <h2 className="text-foreground font-medium">Check your email</h2>
            <p className="text-muted-foreground" style={{ fontSize: '14px' }}>
              We've sent a verification link to <strong>{email}</strong>. Click it to verify your email and get started.
            </p>
            <p className="text-muted-foreground" style={{ fontSize: '13px' }}>Didn't get it? Check your spam folder or <button onClick={() => setVerificationSent(false)} className="text-foreground hover:underline">try again</button></p>
          </div>
        ) : (
          <>
        <div className="space-y-2">
          <Link
            to="/university-email-login"
            className="w-full border-2 border-primary rounded-full py-3 text-primary hover:bg-primary hover:text-primary-foreground transition-colors flex items-center justify-center gap-2" style={{ fontWeight: 500 }}
          >
            <span>🎓</span>
            Continue with University Email
          </Link>

          <button onClick={() => loginWithProvider('google')} className="w-full border border-border rounded-full py-3 mb-2 text-foreground hover:bg-secondary transition-colors flex items-center justify-center gap-2">
            <svg className="w-5 h-5" viewBox="0 0 24 24"><path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"/><path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
            Continue with Google
          </button>

          <div className="flex gap-2">
            <button onClick={() => loginWithProvider('linkedin')} className="flex-1 border border-border rounded-full py-3 text-foreground hover:bg-secondary transition-colors">Continue with LinkedIn</button>
            <button onClick={() => loginWithProvider('apple')} className="flex-1 border border-border rounded-full py-3 text-foreground hover:bg-secondary transition-colors">Continue with Apple</button>
          </div>
        </div>

        <div className="flex items-center gap-3 my-6">
          <div className="flex-1 h-px bg-border" />
          <span className="text-muted-foreground" style={{ fontSize: '13px' }}>or</span>
          <div className="flex-1 h-px bg-border" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="text"
            placeholder="Full name"
            value={name}
            onChange={e => setName(e.target.value)}
            className="w-full border border-border rounded-xl px-4 py-3 bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-foreground"
            required
          />
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            className="w-full border border-border rounded-xl px-4 py-3 bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-foreground"
            required
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            className="w-full border border-border rounded-xl px-4 py-3 bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-foreground"
            required
          />
          {error && <p className="text-destructive" style={{ fontSize: '14px' }}>{error}</p>}
          <button type="submit" className="w-full bg-primary text-primary-foreground py-3 rounded-full hover:opacity-80 transition-opacity" style={{ fontWeight: 500 }}>
            Create account
          </button>
        </form>

        <p className="text-center mt-6 text-muted-foreground" style={{ fontSize: '14px' }}>
          Already have an account? <Link to="/login" className="text-foreground hover:underline">Log in</Link>
        </p>
          </>
        )}
      </motion.div>
    </div>
  );
};

export default Signup;
