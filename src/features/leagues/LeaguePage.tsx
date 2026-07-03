import Navbar from '@/components/Navbar';
import { useAuth } from '@/contexts/AuthContext';
import { useGame } from '@/contexts/GameContext';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import LeagueDashboard from './LeagueDashboard';
import { createStudyGroup, getLeagueProfile, joinStudyGroup } from '@/features/persistence/persistenceApi';
import { useEffect, useState } from 'react';

const LeaguePage = () => {
  const { user } = useAuth();
  const { xp } = useGame();
  const [refreshKey, setRefreshKey] = useState(0);
  const [tab, setTab] = useState<'overview' | 'create' | 'join'>('overview');
  const [name, setName] = useState('');
  const [createdCode, setCreatedCode] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setRefreshKey(k => k + 1);
  }, [user]);

  if (!user) return null;

  const onCreate = async () => {
    if (!name.trim()) return;
    const profile = await getLeagueProfile();
    const group = await createStudyGroup(name, profile?.province ?? null);
    setCreatedCode(group.inviteCode);
    setMessage(null);
    setRefreshKey(k => k + 1);
  };

  const onJoin = async () => {
    try {
      const group = await joinStudyGroup(code);
      setMessage(`Joined "${group.name}".`);
      setRefreshKey(k => k + 1);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Failed to join group');
    }
  };

  return (
    <div className="h-[100dvh] flex flex-col overflow-hidden bg-background">
      <Navbar />
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 md:px-10 lg:px-14 py-6 sm:py-8">
        <h1 className="text-foreground mb-1 text-2xl sm:text-3xl" style={{ fontFamily: "'Lora', serif", fontWeight: 500 }}>
          Uhambo Leagues
        </h1>
        <p className="text-muted-foreground mb-5 sm:mb-8 text-sm sm:text-base">Global, provincial, and group leaderboards — powered by XP and streaks.</p>

        <Tabs value={tab} onValueChange={(v) => setTab(v as 'overview' | 'create' | 'join')}>
          <TabsList>
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="create">Create Group</TabsTrigger>
            <TabsTrigger value="join">Join Group</TabsTrigger>
          </TabsList>

          <TabsContent value="overview">
            <div key={refreshKey} className="mt-4">
              <LeagueDashboard
                currentUserId={user.id}
                currentUserName={user.name}
                currentUserXp={xp}
                onCreateGroupClick={() => setTab('create')}
                onJoinGroupClick={() => setTab('join')}
              />
            </div>
          </TabsContent>

          <TabsContent value="create">
            <Card className="p-5 mt-4 max-w-2xl">
              <h2 className="text-foreground mb-1" style={{ fontFamily: "'Lora', serif", fontSize: '24px', fontWeight: 500 }}>
                Create Study Group
              </h2>
              <p className="text-muted-foreground mb-4">Create a group and share the invite code with friends.</p>

              <label className="text-sm text-muted-foreground">Group name</label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Term 2 Grind Squad" className="mt-1" />

              <div className="mt-4 flex gap-3">
                <Button onClick={() => void onCreate()} disabled={!name.trim()}>Create</Button>
                <Button variant="secondary" onClick={() => setTab('overview')}>Back to Overview</Button>
              </div>

              {createdCode ? (
                <div className="mt-5 rounded-md border border-border bg-muted p-4">
                  <p className="text-sm text-muted-foreground">Invite code</p>
                  <p className="text-foreground" style={{ fontSize: '22px', fontWeight: 700, letterSpacing: '0.08em' }}>{createdCode}</p>
                  <p className="text-xs text-muted-foreground mt-1">Share this code so others can join your group.</p>
                </div>
              ) : null}
            </Card>
          </TabsContent>

          <TabsContent value="join">
            <Card className="p-5 mt-4 max-w-2xl">
              <h2 className="text-foreground mb-1" style={{ fontFamily: "'Lora', serif", fontSize: '24px', fontWeight: 500 }}>
                Join Study Group
              </h2>
              <p className="text-muted-foreground mb-4">Enter an invite code to join a group.</p>

              <label className="text-sm text-muted-foreground">Invite code</label>
              <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="e.g. A1B2C3" className="mt-1" />

              <div className="mt-4 flex gap-3">
                <Button onClick={() => void onJoin()} disabled={code.trim().length < 4}>Join</Button>
                <Button variant="secondary" onClick={() => setTab('overview')}>Back to Overview</Button>
              </div>

              {message ? <p className="text-sm text-muted-foreground mt-4">{message}</p> : null}
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default LeaguePage;
