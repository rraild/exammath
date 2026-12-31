'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/features/auth/model/auth-context';
import { Button } from '@/components/ui/button';
import { useVariantManagement } from '@/features/variant-management/model/use-variant-management';
import { VariantList } from '@/features/variant-management/ui/variant-list';
import { VariantEditor } from '@/features/variant-management/ui/variant-create-form';
import type { Variant } from '@/entities/variant/model/types';
import type { VariantCreate } from '@/entities/variant/api/variant-api';

export default function TeacherPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  const allowed = user?.role === 'teacher' || user?.role === 'admin';
  useEffect(() => {
    if (!loading && !allowed) router.replace(user ? '/' : '/login');
  }, [allowed, loading, router, user]);

  return allowed ? <TeacherPanel /> : null;
}

function TeacherPanel() {
  const [showCreate, setShowCreate] = useState(false);
  const [editingVariant, setEditingVariant] = useState<Variant | null>(null);

  const {
    variants,
    classes,
    createMsg,
    createLoading,
    handleCreate,
    handleUpdate,
    handleDelete,
  } = useVariantManagement(true);

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-6">Панель учителя</h1>

      <div className="flex gap-3 mb-6">
        {!showCreate && !editingVariant && (
          <Button onClick={() => setShowCreate(true)}>Создать вариант</Button>
        )}
      </div>

      {(showCreate || editingVariant) && (
        <VariantEditor
          classes={classes}
          initialData={editingVariant || undefined}
          createMsg={createMsg}
          createLoading={createLoading}
          onSubmit={(data) => {
            if (editingVariant && editingVariant.id) {
              return handleUpdate(editingVariant.id, data);
            }
            return handleCreate(data as VariantCreate);
          }}
          onCancel={() => {
            setShowCreate(false);
            setEditingVariant(null);
          }}
          onSuccess={() => {
            setShowCreate(false);
            setEditingVariant(null);
          }}
        />
      )}

      {!showCreate && !editingVariant && (
        <VariantList
          variants={variants}
          classes={classes}
          onDelete={handleDelete}
          onEdit={setEditingVariant}
        />
      )}
    </div>
  );
}
