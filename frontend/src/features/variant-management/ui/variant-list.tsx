'use client';

import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import type { Variant } from '@/entities/variant/model/types';
import type { SchoolClass } from '@/entities/user/model/types';
import { useState } from 'react';

interface VariantListProps {
  variants: Variant[];
  classes: SchoolClass[];
  onDelete?: (id: number) => void;
  onEdit?: (variant: Variant) => void;
}

export function VariantList({ variants, classes, onDelete, onEdit }: VariantListProps) {
  const router = useRouter();
  const [expandedVariant, setExpandedVariant] = useState<number | null>(null);

  if (variants.length === 0) {
    return <p className="text-gray-500 text-center py-10">Вариантов пока нет</p>;
  }

  return (
    <div className="space-y-4">
      {variants.map((v) => {
        const variantClass = classes.find((c) => c.id === v.class_id);
        const students =
          variantClass?.members.filter((member) => member.role === 'student') ?? [];
        const isExpanded = expandedVariant === v.id;

        return (
          <Card key={v.id}>
            <CardContent className="pt-4 flex items-start justify-between flex-wrap gap-4">
              <div>
                <p className="font-semibold text-lg">{v.title}</p>
                {v.description && (
                  <p className="text-sm text-gray-500 mt-1">{v.description}</p>
                )}
                <div className="flex gap-2 mt-3 flex-wrap">
                  {v.is_public && <Badge variant="secondary">Публичный</Badge>}
                  {v.class_id && (
                    <Badge variant="outline">
                      Класс: {variantClass?.name ?? v.class_id}
                    </Badge>
                  )}
                  <Badge variant="outline">{v.tasks.length} заданий</Badge>
                </div>
              </div>
              <div className="flex gap-2 flex-wrap">
                <Button
                  size="sm"
                  variant="default"
                  onClick={() => {
                    if (v.id) router.push(`/variants/${v.id}`);
                  }}
                >
                  Открыть
                </Button>
                {students.length > 0 && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setExpandedVariant(isExpanded ? null : v.id)}
                  >
                    Ответы
                  </Button>
                )}
                {onEdit && (
                  <Button size="sm" variant="outline" onClick={() => onEdit(v)}>
                    Изменить
                  </Button>
                )}
                {onDelete && v.id && (
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => {
                      if (confirm('Точно удалить этот вариант?')) {
                        onDelete(v.id!);
                      }
                    }}
                  >
                    Удалить
                  </Button>
                )}
              </div>
            </CardContent>
            {isExpanded && students.length > 0 && (
              <CardContent className="pt-0 pb-4 border-t mt-4">
                <p className="text-xs text-gray-500 mb-3 pt-3">
                  Просмотр решений учеников:
                </p>
                <div className="flex flex-wrap gap-2">
                  {students.map((s) => (
                    <Button
                      key={s.user_id}
                      size="sm"
                      variant="outline"
                      className="bg-gray-50"
                      onClick={() => {
                        const sId = Number(s.user_id);
                        if (v.id && !isNaN(sId)) {
                          router.push(`/variants/${v.id}/student/${sId}`);
                        }
                      }}
                    >
                      {s.full_name || s.username}
                    </Button>
                  ))}
                </div>
              </CardContent>
            )}
          </Card>
        );
      })}
    </div>
  );
}
