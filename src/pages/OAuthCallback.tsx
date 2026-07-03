import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { setAuthToken, setRefreshToken } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';

const OAuthCallback = () => {
  const navigate = useNavigate();
  const { refreshProfile } = useAuth();

  useEffect(() => {
    const hash = window.location.hash.slice(1);
    const params = new URLSearchParams(hash);
    const token = params.get('token');
    const refreshToken = params.get('refreshToken');

    if (token) {
      setAuthToken(token);
      if (refreshToken) setRefreshToken(refreshToken);
      window.history.replaceState({}, document.title, window.location.pathname);
      refreshProfile().then(() => navigate('/dashboard'));
      return;
    }

    navigate('/login');
  }, [navigate, refreshProfile]);

  return <div className="min-h-screen flex items-center justify-center">Processing sign-in...</div>;
};

export default OAuthCallback;
