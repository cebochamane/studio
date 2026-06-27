import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { setAuthToken, setRefreshToken } from '@/lib/api';

const OAuthCallback = () => {
  const navigate = useNavigate();

  useEffect(() => {
    // Tokens arrive in the URL hash fragment (#token=...&refreshToken=...)
    // so they never appear in server logs or the Referer header.
    const hash = window.location.hash.slice(1);
    const params = new URLSearchParams(hash);
    const token = params.get('token');
    const refreshToken = params.get('refreshToken');

    if (token) {
      setAuthToken(token);
      if (refreshToken) setRefreshToken(refreshToken);
      // Clear the hash so tokens don't linger in browser history
      window.history.replaceState({}, document.title, window.location.pathname);
      navigate('/dashboard');
      return;
    }

    navigate('/login');
  }, [navigate]);

  return <div className="min-h-screen flex items-center justify-center">Processing sign-in...</div>;
};

export default OAuthCallback;
