import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { setAuthToken } from '@/lib/api';

const OAuthCallback = () => {
  const navigate = useNavigate();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('token');
    if (token) {
      setAuthToken(token);
      // Remove token from URL
      window.history.replaceState({}, document.title, window.location.pathname);
      navigate('/dashboard');
      return;
    }
    // No token - show error and redirect to login
    navigate('/login');
  }, [navigate]);

  return <div className="min-h-screen flex items-center justify-center">Processing sign-in...</div>;
};

export default OAuthCallback;
