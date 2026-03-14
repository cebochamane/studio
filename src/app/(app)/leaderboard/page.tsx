'use client';

import { useMemo, useState } from 'react';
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
import { Trophy, Globe, MapPin } from 'lucide-react';
import { leaderboardData, user as currentUser } from '@/lib/data';

export default function LeaderboardPage() {
  const [selectedCountry, setSelectedCountry] = useState<string>('South Africa');
  const [selectedProvince, setSelectedProvince] = useState<string>('all');

  const countries = useMemo(
    () => Array.from(new Set(leaderboardData.map((u) => u.country))),
    []
  );

  const provinces = useMemo(() => {
    const provinceSet = new Set(
      leaderboardData
        .filter((u) => u.country === selectedCountry)
        .map((u) => u.province)
    );
    return Array.from(provinceSet);
  }, [selectedCountry]);

  const filteredData = useMemo(() => {
    return leaderboardData
      .filter((u) => u.country === selectedCountry)
      .filter((u) => selectedProvince === 'all' || u.province === selectedProvince)
      .map((user, index) => ({ ...user, rank: index + 1 }));
  }, [selectedCountry, selectedProvince]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-headline text-3xl font-bold tracking-tight">Leaderboard</h1>
        <p className="mt-2 text-muted-foreground">
          See who’s leading the pack in your region. (Demo data)
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-3">
            <Trophy className="h-6 w-6 text-primary" />
            Top Learners
          </CardTitle>
          <CardDescription>
            Filter by country and province to see your ranking.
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
                  {countries.map((country) => (
                    <SelectItem key={country} value={country}>
                      {country}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex-1">
              <label className="mb-2 flex items-center gap-2 text-sm font-medium text-muted-foreground">
                <MapPin className="h-4 w-4" /> Province
              </label>
              <Select
                value={selectedProvince}
                onValueChange={setSelectedProvince}
                disabled={!selectedCountry}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select Province" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Provinces</SelectItem>
                  {provinces.map((province) => (
                    <SelectItem key={province} value={province}>
                      {province}
                    </SelectItem>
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
                <TableRow
                  key={user.name}
                  className={user.name === currentUser.name ? 'bg-primary/10' : ''}
                >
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
    </div>
  );
}
