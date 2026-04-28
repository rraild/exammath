'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { Button } from '@/components/ui/button';
import { useVariantManagement } from '@/features/variant-management/model/use-variant-management';
import { VariantList } from '@/features/variant-management/ui/variant-list';
import { VariantEditor } from '@/features/variant-management/ui/variant-create-form';
import type { Variant } from '@/entities/variant/model/types';
import type { VariantCreate } from '@/entities/variant/api/variant-api';

export default function TeacherPage() {
  const { user } = useAuth();
  const router = useRouter();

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

  if (!user) return null;

  if (user.role !== 'teacher' && user.role !== 'admin') {
    router.push('/');
    return null;
  }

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
