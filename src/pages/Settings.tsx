import Navbar from '@/components/Navbar';
import { useAuth } from '@/contexts/AuthContext';
import { useGame } from '@/contexts/GameContext';
import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';

const Settings = () => {
  const { user, updateProfile, logout } = useAuth();
  const { resetState } = useGame();
  const [name, setName] = useState(user?.name || '');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setName(user?.name || '');
  }, [user]);

  const handleSave = async () => {
    const [firstName, ...rest] = name.trim().split(' ');
    await updateProfile({
      firstName: firstName || 'Student',
      lastName: rest.join(' ') || 'Student'
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="max-w-lg mx-auto px-6 py-10">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="text-foreground mb-8" style={{ fontFamily: "'Lora', serif", fontSize: '28px', fontWeight: 500 }}>
            Settings
          </h1>

          <div className="space-y-6">
            <div className="rounded-2xl border border-border bg-secondary p-5">
              <p className="text-foreground" style={{ fontSize: '14px', fontWeight: 500 }}>Data & devices</p>
              <p className="text-muted-foreground mt-1" style={{ fontSize: '13px', lineHeight: 1.6 }}>
                Your account and notes are stored in Uhambo’s cloud database. Some study tools (flashcards and mock tests)
                may still be stored locally until syncing is fully enabled.
              </p>
            </div>

            <div>
              <label className="text-muted-foreground block mb-2" style={{ fontSize: '14px' }}>Display name</label>
              <input
                type="text"
                value={name}
                onChange={e => setName(e.target.value)}
                className="w-full border border-border rounded-xl px-4 py-3 bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-foreground"
              />
            </div>

            <div>
              <label className="text-muted-foreground block mb-2" style={{ fontSize: '14px' }}>Email</label>
              <input
                type="email"
                value={user?.email || ''}
                disabled
                className="w-full border border-border rounded-xl px-4 py-3 bg-secondary text-muted-foreground"
              />
            </div>

            <button
              onClick={handleSave}
              className="bg-primary text-primary-foreground px-6 py-3 rounded-full hover:opacity-80 transition-opacity"
              style={{ fontWeight: 500 }}
            >
              {saved ? 'Saved!' : 'Save changes'}
            </button>

            <div className="border-t border-border pt-6 mt-6">
              <p className="text-muted-foreground mb-3" style={{ fontSize: '14px' }}>Danger zone</p>
              <button
                onClick={() => { resetState(); }}
                className="border border-border text-foreground px-5 py-2.5 rounded-full hover:bg-secondary transition-colors mr-3"
              >
                Reset progress
              </button>
              <button
                onClick={logout}
                className="border border-destructive text-destructive px-5 py-2.5 rounded-full hover:bg-destructive/10 transition-colors"
              >
                Log out
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default Settings;
