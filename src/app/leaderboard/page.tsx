'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Trophy, Globe, MapPin } from 'lucide-react';
import { leaderboardData, user as currentUser } from '@/lib/data';
import { UhamboLogo } from '@/components/uhambo-logo';

export default function LeaderboardPage() {
  const [selectedCountry, setSelectedCountry] = useState<string>('South Africa');
  const [selectedProvince, setSelectedProvince] = useState<string>('all');

  const countries = useMemo(() => Array.from(new Set(leaderboardData.map(u => u.country))), []);
  const provinces = useMemo(() => {
    const provinceSet = new Set(
      leaderboardData
        .filter(u => u.country === selectedCountry)
        .map(u => u.province)
    );
    return Array.from(provinceSet);
  }, [selectedCountry]);

  const filteredData = useMemo(() => {
    return leaderboardData
      .filter(u => u.country === selectedCountry)
      .filter(u => selectedProvince === 'all' || u.province === selectedProvince)
      .map((user, index) => ({ ...user, rank: index + 1 }));
  }, [selectedCountry, selectedProvince]);

  return (
    <div className="min-h-screen bg-background">
       <header className="container mx-auto flex h-20 items-center justify-between px-4 md:px-6">
        <Link href="/" className="flex items-center gap-2">
          <UhamboLogo className="h-8 w-auto text-primary" />
          <span className="font-headline text-2xl font-bold text-foreground">
            Uhambo
          </span>
        </Link>
        <Button asChild>
          <Link href="/dashboard">Back to App</Link>
        </Button>
      </header>
      
      <main className="container mx-auto px-4 py-8 md:px-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-3">
              <Trophy className="h-8 w-8 text-primary" />
              <span className="font-headline text-3xl">Top Learners</span>
            </CardTitle>
            <CardDescription>
              See who's leading the pack in your region. Leaderboards are updated hourly.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="mb-6 flex flex-col gap-4 sm:flex-row">
              <div className="flex-1">
                <label className="mb-2 flex items-center gap-2 text-sm font-medium text-muted-foreground">
                  <Globe className="h-4 w-4" /> Country
                </label>
                <Select value={selectedCountry} onValueChange={setSelectedCountry}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select Country" />
                  </SelectTrigger>
                  <SelectContent>
                    {countries.map(country => (
                      <SelectItem key={country} value={country}>{country}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex-1">
                <label className="mb-2 flex items-center gap-2 text-sm font-medium text-muted-foreground">
                  <MapPin className="h-4 w-4" /> Province
                </label>
                <Select value={selectedProvince} onValueChange={setSelectedProvince} disabled={!selectedCountry}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select Province" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Provinces</SelectItem>
                    {provinces.map(province => (
                      <SelectItem key={province} value={province}>{province}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">Rank</TableHead>
                  <TableHead>User</TableHead>
                  <TableHead>Province</TableHead>
                  <TableHead className="text-right">Level</TableHead>
                  <TableHead className="text-right">Total XP</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredData.map((user) => (
                  <TableRow key={user.name} className={user.name === currentUser.name ? 'bg-primary/10' : ''}>
                    <TableCell className="font-bold text-lg">{user.rank}</TableCell>
                    <TableCell className="font-medium">{user.name}</TableCell>
                    <TableCell>{user.province}</TableCell>
                    <TableCell className="text-right font-medium">{user.level}</TableCell>
                    <TableCell className="text-right font-medium">
                      {user.xp.toLocaleString()}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
