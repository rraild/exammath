import { useState } from 'react';
import useSWR from 'swr';
import { variantApi } from '@/entities/variant/api/variant-api';
import { classApi } from '@/entities/class/api/class-api';
import type { VariantCreate, VariantUpdate } from '@/entities/variant/api/variant-api';

export function useVariantManagement(isTeacherEndpoint = false) {
  const [createMsg, setCreateMsg] = useState('');
  const [createLoading, setCreateLoading] = useState(false);

  const variantsKey = isTeacherEndpoint ? 'teacher-variants' : 'admin-variants';

  const { data: variants, mutate: mutateVariants } = useSWR(
    variantsKey,
    isTeacherEndpoint ? variantApi.getTeacherVariants : variantApi.getList,
  );

  const { data: classes } = useSWR('classes', classApi.getList);

  const handleCreate = async (data: VariantCreate) => {
    setCreateLoading(true);
    setCreateMsg('');
    try {
      if (isTeacherEndpoint) {
        await variantApi.createTeacherVariant(data);
      } else {
        await variantApi.create(data);
      }
      setCreateMsg('Вариант успешно создан');
      mutateVariants();
      return true;
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } } };
      setCreateMsg(err.response?.data?.detail || 'Ошибка создания');
      return false;
    } finally {
      setCreateLoading(false);
    }
  };

  const handleUpdate = async (id: number, data: VariantUpdate) => {
    setCreateLoading(true);
    setCreateMsg('');
    try {
      await variantApi.update(id, data);
      setCreateMsg('Вариант успешно обновлен');
      mutateVariants();
      return true;
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } } };
      setCreateMsg(err.response?.data?.detail || 'Ошибка обновления');
      return false;
    } finally {
      setCreateLoading(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await variantApi.delete(id);
      mutateVariants();
      return true;
    } catch {
      return false;
    }
  };

  return {
    variants: variants || [],
    classes: classes || [],
    createMsg,
    createLoading,
    handleCreate,
    handleUpdate,
    handleDelete,
  };
}
