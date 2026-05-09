import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { apiPost } from '@/lib/api';
import { Logo } from '@/components/ui/Logo';

const ResetPassword = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const token = searchParams.get('token');
  const userId = searchParams.get('userId');

  const validatePassword = (p: string) => /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[a-zA-Z\d@$!%*?&]{8,}$/.test(p);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');

    if (!token || !userId) {
      setStatus('error');
      setMessage('Missing reset token or user identifier.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setStatus('error');
      setMessage('Passwords do not match');
      return;
    }

    if (!validatePassword(newPassword)) {
      setStatus('error');
      setMessage('Password must be at least 8 chars with upper, lower and number');
      return;
    }

    setStatus('submitting');
    try {
      const res = await apiPost('reset-password', {
        token,
        newPassword,
        userId
      });

      if (res.success) {
        setStatus('success');
        setMessage('Password reset successfully. Redirecting to login...');
        setTimeout(() => navigate('/login'), 2000);
      } else {
        setStatus('error');
        setMessage(res.error || 'Failed to reset password');
      }
    } catch (err) {
      setStatus('error');
      setMessage('Something went wrong. Please try again.');
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-6">
      <div className="w-full max-w-sm text-center space-y-6">
        <div className="flex justify-center mb-8">
          <Logo size="md" className="h-8" />
        </div>

        <h1 className="text-foreground text-center" style={{ fontFamily: "'Lora', serif", fontSize: '28px', fontWeight: 500 }}>
          Reset Password
        </h1>

        <div className="space-y-4">
          {status === 'success' ? (
            <div className="space-y-3">
              <div className="text-5xl">✅</div>
              <p className="text-foreground font-medium">{message}</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <input
                type="password"
                placeholder="New password"
                value={newPassword}
                onChange={e => setNewPassword(e.target.value)}
                className="w-full border border-border rounded-xl px-4 py-3 bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-foreground"
                required
              />

              <input
                type="password"
                placeholder="Confirm password"
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                className="w-full border border-border rounded-xl px-4 py-3 bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-foreground"
                required
              />

              {message && <p className={status === 'error' ? 'text-destructive' : 'text-muted-foreground'}>{message}</p>}

              <button type="submit" disabled={status === 'submitting'} className="w-full bg-primary text-primary-foreground py-3 rounded-full hover:opacity-80 transition-opacity" style={{ fontWeight: 500 }}>
                {status === 'submitting' ? 'Submitting...' : 'Set new password'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default ResetPassword;
