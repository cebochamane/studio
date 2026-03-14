'use client';

import { useEffect, useMemo, useState } from 'react';

import { user as defaultUser } from '@/lib/data';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { Progress } from '@/components/ui/progress';
import { Award, Medal, Shield, Star } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

const badges = [
  { icon: <Star className="text-yellow-400" />, title: 'Streak Starter', description: 'Maintain a 3-day streak' },
  { icon: <Medal className="text-amber-600" />, title: 'Task Master', description: 'Complete 50 tasks' },
  { icon: <Shield className="text-sky-500" />, title: 'Note Taker', description: 'Write 10 notes' },
  { icon: <Award className="text-slate-400" />, title: 'Quick Learner', description: 'Master a flashcard deck' },
];

type DemoProfile = {
  name: string;
  country: string;
  province: string;
};

const DEMO_PROFILE_STORAGE_KEY = 'uhambo.demo.profile.v1';

function loadDemoProfile(): DemoProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(DEMO_PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DemoProfile>;
    if (!parsed || typeof parsed !== 'object') return null;

    return {
      name: typeof parsed.name === 'string' ? parsed.name : defaultUser.name,
      country: typeof parsed.country === 'string' ? parsed.country : defaultUser.country,
      province: typeof parsed.province === 'string' ? parsed.province : defaultUser.province,
    };
  } catch {
    return null;
  }
}

function saveDemoProfile(profile: DemoProfile) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(DEMO_PROFILE_STORAGE_KEY, JSON.stringify(profile));
}

export default function ProfilePage() {
  const [profile, setProfile] = useState<DemoProfile>(() => ({
    name: defaultUser.name,
    country: defaultUser.country,
    province: defaultUser.province,
  }));

  useEffect(() => {
    const loaded = loadDemoProfile();
    if (loaded) setProfile(loaded);
  }, []);

  const userAvatar = useMemo(
    () => PlaceHolderImages.find((img) => img.id === defaultUser.avatar),
    []
  );

  const xpPercentage = (defaultUser.xp / defaultUser.xpToNextLevel) * 100;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-headline text-3xl font-bold tracking-tight">
          My Profile
        </h1>
        <p className="mt-2 text-muted-foreground">
          View your stats, progress, and achievements.
        </p>
      </div>

      <Card>
        <CardHeader className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
          <Avatar className="h-24 w-24">
            {userAvatar && <AvatarImage src={userAvatar.imageUrl} alt={profile.name} />}
            <AvatarFallback className="text-3xl">
              {profile.name.charAt(0)}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1">
            <h2 className="font-headline text-2xl font-bold">{profile.name}</h2>
            <p className="text-muted-foreground">
              {profile.province}, {profile.country}
            </p>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <p className="text-sm font-medium text-muted-foreground">Name</p>
              <Input
                value={profile.name}
                onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <p className="text-sm font-medium text-muted-foreground">Country</p>
              <Input
                value={profile.country}
                onChange={(e) => setProfile((p) => ({ ...p, country: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <p className="text-sm font-medium text-muted-foreground">Province</p>
              <Input
                value={profile.province}
                onChange={(e) => setProfile((p) => ({ ...p, province: e.target.value }))}
              />
            </div>
          </div>

          <div className="mt-4 flex justify-end">
            <Button
              variant="outline"
              onClick={() => {
                saveDemoProfile(profile);
              }}
            >
              Save
            </Button>
          </div>

          <div className="mt-4 grid gap-6 sm:grid-cols-2">
            <div className="space-y-1">
              <h3 className="font-semibold">Level {defaultUser.level}</h3>
              <Progress value={xpPercentage} />
              <p className="text-sm text-muted-foreground">
                {defaultUser.xpToNextLevel - defaultUser.xp} XP to next level
              </p>
            </div>
            <div className="space-y-1">
              <h3 className="font-semibold">Study Streak</h3>
              <p className="text-2xl font-bold">{defaultUser.streak} Days</p>
              <p className="text-sm text-muted-foreground">
                Keep up the great work!
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>My Badges</CardTitle>
          <CardDescription>
            Collect badges by completing milestones.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {badges.map((badge, index) => (
            <div
              key={index}
              className="flex flex-col items-center gap-2 rounded-lg border p-4 text-center"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                {badge.icon}
              </div>
              <h4 className="font-semibold">{badge.title}</h4>
              <p className="text-xs text-muted-foreground">
                {badge.description}
              </p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
