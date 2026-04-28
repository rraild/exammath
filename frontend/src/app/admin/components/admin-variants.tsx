'use client';

import { useState } from 'react';
import { useVariantManagement } from '@/features/variant-management/model/use-variant-management';
import { VariantEditor } from '@/features/variant-management/ui/variant-create-form';
import { VariantList } from '@/features/variant-management/ui/variant-list';
import type { Variant } from '@/entities/variant/model/types';
import type { VariantCreate } from '@/entities/variant/api/variant-api';
import { Button } from '@/components/ui/button';

export default function AdminVariants() {
  const {
    variants,
    classes,
    createMsg,
    createLoading,
    handleCreate,
    handleUpdate,
    handleDelete,
  } = useVariantManagement(false);

  const [editingVariant, setEditingVariant] = useState<Variant | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-bold">Управление вариантами</h2>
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
