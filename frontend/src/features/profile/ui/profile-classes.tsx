'use client';

import { useEffect, useState } from 'react';
import { Card } from '@/components/ui/card';
import { classApi, ClassDetailResponse } from '@/entities/class/api/class-api';

export function ProfileClasses() {
  const [classes, setClasses] = useState<ClassDetailResponse[]>([]);

  useEffect(() => {
    classApi.getList().then(async (basicClasses) => {
      const details = await Promise.all(
        basicClasses.map((c) => classApi.getDetails(c.id)),
      );
      setClasses(details);
    });
  }, []);

  if (classes.length === 0) return null;

  return (
    <div className="flex flex-col gap-6 mb-8">
      <h2 className="text-xl font-bold">Мои классы</h2>
      {classes.map((cls) => (
        <Card key={cls.id} className="p-6">
          <h3 className="text-lg font-bold mb-4">{cls.name}</h3>

          <div className="mb-6">
            <h4 className="font-semibold mb-2 text-gray-700">Участники</h4>
            <div className="flex flex-col gap-2">
              {cls.members.map((member) => (
                <div
                  key={member.id}
                  className="flex items-center justify-between bg-gray-50 px-4 py-2 rounded-md border border-gray-100"
                >
                  <span className="font-medium text-gray-900">
                    {member.full_name || member.username}
                  </span>
                  <span className="text-sm text-gray-500">
                    {member.role === 'teacher' ? 'Учитель' : 'Ученик'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h4 className="font-semibold mb-2 text-gray-700">Выданные варианты</h4>
            {cls.assignments.length === 0 ? (
              <p className="text-sm text-gray-500 bg-gray-50 px-4 py-2 rounded-md border border-gray-100">
                Нет выданных вариантов
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {cls.assignments.map((assignment) => (
                  <div
                    key={assignment.variant_id}
                    className="flex items-center justify-between bg-blue-50 px-4 py-2 rounded-md border border-blue-100"
                  >
                    <span className="font-medium text-blue-900">
                      {assignment.title}
                    </span>
                    <span className="text-sm text-blue-600">
                      {new Date(assignment.assigned_at).toLocaleDateString('ru-RU')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>
      ))}
    </div>
  );
}
