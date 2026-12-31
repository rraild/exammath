'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { apiErrorMessage } from '@/shared/api/error';
import { useAuth } from '@/features/auth/model/auth-context';
import { profileApi } from '@/entities/user/api/profile-api';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import StatsChart from '@/components/stats-charts';
import { StatsCards } from '@/features/profile/ui/stats-cards';
import { HistoryList } from '@/features/profile/ui/history-list';
import { AccountSettings } from '@/features/profile/ui/account-settings';
import { ProfileClasses } from '@/features/profile/ui/profile-classes';
import type { UserStats, TypeStatItem } from '@/entities/user/model/types';
import type { HistoryItem } from '@/entities/user/api/profile-api';

export default function ProfilePage() {
  const { user, logout } = useAuth();
  const [stats, setStats] = useState<UserStats | null>(null);
  const [typeStats, setTypeStats] = useState<TypeStatItem[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);

  useEffect(() => {
    if (!user) return;
    profileApi
      .getMyStats()
      .then(setStats)
      .catch(() => {});
    profileApi
      .getMyTypeStats()
      .then(setTypeStats)
      .catch(() => {});
    profileApi
      .getMyHistory()
      .then(setHistory)
      .catch(() => {});
  }, [user]);

  if (!user) return <div className="text-center py-20">Войдите в аккаунт</div>;

  const handleDeleteAccount = async () => {
    if (
      !confirm('Удалить аккаунт, все решения и файлы без возможности восстановления?')
    )
      return;
    try {
      await profileApi.deleteAccount();
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Не удалось удалить аккаунт'));
      return;
    }
    await logout();
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-6">Личный кабинет</h1>

      <AccountSettings onDeleteAccount={handleDeleteAccount} />

      <StatsCards user={user} stats={stats} />

      <Card className="mb-8">
        <CardHeader>
          <h2 className="font-bold">Статистика по типам задач</h2>
        </CardHeader>
        <CardContent>
          <StatsChart items={typeStats} />
        </CardContent>
      </Card>

      <ProfileClasses />

      <HistoryList history={history} />
    </div>
  );
}
