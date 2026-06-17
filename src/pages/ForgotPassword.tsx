import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Logo } from '@/components/ui/Logo';
import { apiPost } from '@/lib/api';

const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    setIsSubmitting(true);
    try {
      const res = await apiPost('forgot-password', { email });
      if (res.success) {
        setSent(true);
      } else {
        setMessage(res.error || 'Failed to send reset link');
      }
    } catch (err) {
      setMessage('Something went wrong. Please try again.');
    } finally {
      setIsSubmitting(false);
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
        <h1 className="text-foreground text-center mb-2" style={{ fontFamily: "'Lora', serif", fontSize: '28px', fontWeight: 500 }}>
          Reset password
        </h1>
        <p className="text-muted-foreground text-center mb-8" style={{ fontSize: '14px' }}>
          Enter your email and we'll send you a reset link.
        </p>

        {sent ? (
          <div className="text-center">
            <div className="bg-secondary border border-border rounded-2xl p-8 mb-6">
              <p className="text-foreground mb-2" style={{ fontWeight: 500 }}>Check your email</p>
              <p className="text-muted-foreground" style={{ fontSize: '14px' }}>We sent a reset link to {email}</p>
            </div>
            <Link to="/login" className="text-foreground hover:underline" style={{ fontSize: '14px' }}>Back to login</Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <input
              type="email"
              placeholder="Email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="w-full border border-border rounded-xl px-4 py-3 bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-foreground"
              required
            />
            <button type="submit" className="w-full bg-primary text-primary-foreground py-3 rounded-full hover:opacity-80 transition-opacity" style={{ fontWeight: 500 }}>
              Send reset link
            </button>
            <p className="text-center text-muted-foreground" style={{ fontSize: '14px' }}>
              <Link to="/login" className="text-foreground hover:underline">Back to login</Link>
            </p>
          </form>
        )}
      </motion.div>
    </div>
  );
};

export default ForgotPassword;
