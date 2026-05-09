import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { apiPost, setAuthToken } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { Logo } from '@/components/ui/Logo';

const VerifyEmail = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { updateProfile } = useAuth();
  const [status, setStatus] = useState<'loading' | 'input' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('Verifying your email...');
  const [verificationCode, setVerificationCode] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const email = searchParams.get('email');
  const type = searchParams.get('type'); // 'university' or undefined

  useEffect(() => {
    const verify = async () => {
      const token = searchParams.get('token');
      const userId = searchParams.get('userId');

      // If this is university email verification, wait for user to input code
      if (type === 'university') {
        setStatus('input');
        setMessage(`Enter the 6-digit code sent to ${email}`);
        return;
      }

      // Regular token-based verification
      if (!token || !userId) {
        setStatus('error');
        setMessage('Invalid verification link. Missing token or user ID.');
        return;
      }

      try {
        const response = await apiPost('verify-email', { token, userId });
        if (response.success) {
          setStatus('success');
          setMessage('Email verified successfully! Redirecting to login...');
          setTimeout(() => navigate('/login'), 2000);
        } else {
          setStatus('error');
          setMessage(response.error || 'Failed to verify email. Link may be expired.');
        }
      } catch (err) {
        setStatus('error');
        setMessage('Something went wrong. Please try again or contact support.');
      }
    };

    verify();
  }, [searchParams, navigate, type, email]);

  const handleCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (verificationCode.length !== 6 || !/^\d+$/.test(verificationCode)) {
      setMessage('Please enter a valid 6-digit code');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await apiPost<{
        userId: string;
        email: string;
        firstName: string;
        lastName: string;
        token: string;
        expiresIn: number;
      }>('verify-university-email', {
        email,
        code: verificationCode
      });

      if (response.success && response.data) {
        // Set auth token
        setAuthToken(response.data.token);
        
        // Update user profile in context
        await updateProfile({
          firstName: response.data.firstName,
          lastName: response.data.lastName
        });

        setStatus('success');
        setMessage('Email verified successfully! Redirecting to dashboard...');
        setTimeout(() => navigate('/dashboard'), 2000);
      } else {
        setStatus('error');
        setMessage(response.error || 'Invalid verification code. Please try again.');
      }
    } catch (err) {
      setStatus('error');
      setMessage('Something went wrong. Please try again or contact support.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-6">
      <div className="w-full max-w-sm text-center space-y-6">
        <div className="flex justify-center mb-8">
          <Logo size="md" className="h-8" />
        </div>

        <h1 className="text-foreground text-center" style={{ fontFamily: "'Lora', serif", fontSize: '28px', fontWeight: 500 }}>
          {type === 'university' ? 'University Email Verification' : 'Email Verification'}
        </h1>

        <div className="space-y-4">
          {status === 'loading' && (
            <div className="space-y-3">
              <div className="animate-spin inline-block">
                <div className="h-8 w-8 border-4 border-foreground border-t-background rounded-full" />
              </div>
              <p className="text-muted-foreground">{message}</p>
            </div>
          )}

          {status === 'input' && (
            <form onSubmit={handleCodeSubmit} className="space-y-4">
              <p className="text-muted-foreground" style={{ fontSize: '14px' }}>{message}</p>
              <div>
                <input
                  type="text"
                  placeholder="000000"
                  value={verificationCode}
                  onChange={e => setVerificationCode(e.target.value.replace(/[^\d]/g, '').slice(0, 6))}
                  maxLength={6}
                  className="w-full border border-border rounded-xl px-4 py-3 bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-foreground text-center text-2xl tracking-widest"
                  required
                  autoFocus
                />
                <p className="text-muted-foreground mt-2" style={{ fontSize: '12px' }}>
                  Check your email for the code (check spam if not found)
                </p>
              </div>
              <button
                type="submit"
                disabled={isSubmitting || verificationCode.length !== 6}
                className="w-full bg-primary text-primary-foreground py-3 rounded-full hover:opacity-80 transition-opacity disabled:opacity-50"
                style={{ fontWeight: 500 }}
              >
                {isSubmitting ? 'Verifying...' : 'Verify'}
              </button>
            </form>
          )}

          {status === 'success' && (
            <div className="space-y-3">
              <div className="text-5xl">✅</div>
              <p className="text-foreground font-medium">{message}</p>
            </div>
          )}

          {status === 'error' && (
            <div className="space-y-3">
              <div className="text-5xl">❌</div>
              <p className="text-destructive">{message}</p>
              <button
                onClick={() => navigate('/login')}
                className="w-full bg-primary text-primary-foreground py-3 rounded-full hover:opacity-80 transition-opacity"
                style={{ fontWeight: 500 }}
              >
                Back to Login
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default VerifyEmail;
