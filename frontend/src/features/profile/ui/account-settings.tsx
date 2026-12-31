'use client';

import { apiErrorMessage } from '@/shared/api/error';
import { useState } from 'react';
import { useAuth } from '@/features/auth/model/auth-context';
import { profileApi } from '@/entities/user/api/profile-api';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader } from '@/components/ui/card';

interface AccountSettingsProps {
  onDeleteAccount: () => void;
}

export function AccountSettings({ onDeleteAccount }: AccountSettingsProps) {
  const { user, logout } = useAuth();
  const [fullName, setFullName] = useState(user?.full_name || '');

  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const handleSaveProfile = async () => {
    try {
      await profileApi.updateProfile({ full_name: fullName });
      toast.success('ФИО успешно обновлено');
      window.location.reload();
    } catch {
      toast.error('Ошибка при сохранении профиля');
    }
  };

  const handleChangePassword = async () => {
    if (!oldPassword || newPassword.length < 8) {
      toast.error('Новый пароль должен быть не менее 8 символов');
      return;
    }
    try {
      await profileApi.changePassword({
        old_password: oldPassword,
        new_password: newPassword,
      });
      toast.success('Пароль изменён. Войдите снова.');
      await logout();
      setOldPassword('');
      setNewPassword('');
    } catch (e: unknown) {
      toast.error(apiErrorMessage(e, 'Ошибка при смене пароля'));
    }
  };

  return (
    <Card className="mb-8">
      <CardHeader>
        <h2 className="font-bold">Настройки профиля</h2>
      </CardHeader>
      <CardContent className="flex flex-col gap-8">
        <div className="flex flex-col gap-2 max-w-md">
          <label className="text-sm font-medium">ФИО (для отображения в классе)</label>
          <div className="flex gap-2">
            <Input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Иванов Иван Иванович"
            />
            <Button onClick={handleSaveProfile}>Сохранить</Button>
          </div>
        </div>

        <div className="flex flex-col gap-2 max-w-md">
          <label className="text-sm font-medium">Смена пароля</label>
          <div className="flex flex-col gap-2">
            <Input
              type="password"
              placeholder="Текущий пароль"
              value={oldPassword}
              onChange={(e) => setOldPassword(e.target.value)}
            />
            <Input
              type="password"
              placeholder="Новый пароль"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            <Button
              onClick={handleChangePassword}
              className="w-fit"
              variant="secondary"
            >
              Изменить пароль
            </Button>
          </div>
        </div>

        <div className="pt-4 border-t">
          <Button variant="destructive" onClick={onDeleteAccount}>
            Удалить аккаунт
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
