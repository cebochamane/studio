import Navbar from '@/components/Navbar';
import { useAuth } from '@/contexts/AuthContext';
import { useGame } from '@/contexts/GameContext';
import StreakHeatmap from '@/components/StreakHeatmap';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { User } from 'lucide-react';

const Account = () => {
  const { user, updateProfile, logout } = useAuth();
  const { xp, level, streak, totalSessions, resetState } = useGame();
  const [name, setName] = useState(user?.name || '');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setName(user?.name || '');
  }, [user]);

  const handleSave = async () => {
    const trimmed = name.trim();
    const [firstName, ...rest] = trimmed.split(' ');
    await updateProfile({
      firstName: firstName || 'Student',
      lastName: rest.join(' ') || 'Student'
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  if (!user) return null;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="max-w-4xl mx-auto px-6 py-10">
        <Tabs defaultValue="profile">
          <div className="flex flex-col gap-6">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-center"
            >
              <div className="w-20 h-20 bg-secondary border border-border rounded-full flex items-center justify-center mx-auto mb-4">
                <User className="w-10 h-10 text-muted-foreground" />
              </div>
              <h1 className="text-foreground" style={{ fontFamily: "'Lora', serif", fontSize: '28px', fontWeight: 500 }}>
                {user.name || 'Student'}
              </h1>
              <p className="text-muted-foreground" style={{ fontSize: '14px' }}>{user.email}</p>
            </motion.div>

            <TabsList className="mx-auto">
              <TabsTrigger value="profile">Profile</TabsTrigger>
              <TabsTrigger value="preferences">Preferences</TabsTrigger>
              <TabsTrigger value="security">Security</TabsTrigger>
            </TabsList>

            <TabsContent value="profile">
              <div className="space-y-8">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {[
                    { label: 'Level', value: `${level.level} — ${level.title}` },
                    { label: 'Total XP', value: xp.toLocaleString() },
                    { label: 'Streak', value: `${streak} day${streak !== 1 ? 's' : ''}` },
                  ].map(s => (
                    <div key={s.label} className="bg-card border border-border rounded-2xl p-5 text-center">
                      <div className="text-foreground" style={{ fontFamily: "'Lora', serif", fontSize: '20px', fontWeight: 500 }}>{s.value}</div>
                      <div className="text-muted-foreground mt-1" style={{ fontSize: '13px' }}>{s.label}</div>
                    </div>
                  ))}
                </div>

                <div className="bg-card border border-border rounded-2xl p-5 text-center">
                  <div className="text-foreground" style={{ fontSize: '14px' }}>{totalSessions} focus sessions completed</div>
                </div>

                <StreakHeatmap />
              </div>
            </TabsContent>

            <TabsContent value="preferences">
              <Card className="p-5 space-y-6">
                <div className="rounded-2xl border border-border bg-secondary p-5">
                  <p className="text-foreground" style={{ fontSize: '14px', fontWeight: 500 }}>Data & devices</p>
                  <p className="text-muted-foreground mt-1" style={{ fontSize: '13px', lineHeight: 1.6 }}>
                    Your account and notes are stored in Uhambo’s cloud database. Some study tools (flashcards and mock tests)
                    may still be stored locally until syncing is fully enabled.
                  </p>
                </div>

                <div>
                  <label className="text-muted-foreground block mb-2" style={{ fontSize: '14px' }}>Display name</label>
                  <Input
                    type="text"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    className="w-full"
                  />
                </div>

                <div>
                  <label className="text-muted-foreground block mb-2" style={{ fontSize: '14px' }}>Email</label>
                  <Input
                    type="email"
                    value={user.email || ''}
                    disabled
                    className="w-full bg-secondary text-muted-foreground"
                  />
                </div>

                <div className="flex flex-wrap gap-3">
                  <Button onClick={handleSave} style={{ fontWeight: 500 }}>
                    {saved ? 'Saved!' : 'Save changes'}
                  </Button>
                </div>
              </Card>
            </TabsContent>

            <TabsContent value="security">
              <Card className="p-5 space-y-6">
                <div className="border-t border-border pt-0 mt-0" />
                <div>
                  <p className="text-muted-foreground mb-3" style={{ fontSize: '14px' }}>Danger zone</p>
                  <div className="flex flex-wrap gap-3">
                    <Button
                      variant="secondary"
                      onClick={() => { resetState(); }}
                    >
                      Reset progress
                    </Button>
                    <Button
                      variant="destructive"
                      onClick={logout}
                    >
                      Log out
                    </Button>
                  </div>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">
                    Use this tab for account security and recovery actions. More controls can be added here later.
                  </p>
                </div>
              </Card>
            </TabsContent>
          </div>
        </Tabs>
      </div>
    </div>
  );
};

export default Account;
