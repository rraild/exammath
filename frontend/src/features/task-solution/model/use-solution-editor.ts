import { apiErrorMessage } from '@/shared/api/error';
import { useState, useRef } from 'react';
import { toast } from 'sonner';
import { solutionApi } from '@/entities/solution/api/solution-api';
import type { Solution } from '@/entities/solution/model/types';

interface UseSolutionEditorReturn {
  solutionText: string;
  setSolutionText: (v: string) => void;
  solutionId: number | null;
  solutionFiles: { id: number; filename: string }[];
  uploading: boolean;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  showWhiteboard: boolean;
  setShowWhiteboard: (v: boolean) => void;
  save: (taskId: number, answer: string | null) => Promise<void>;
  handleFileChange: (e: React.ChangeEvent<HTMLInputElement>) => Promise<void>;
  triggerUpload: (taskId: number, answer: string | null) => Promise<void>;
  loadFromSolution: (solutions: Solution[]) => void;
  handleWhiteboardSave: (
    taskId: number,
    answer: string | null,
    blob: Blob,
  ) => Promise<void>;
  deleteSolution: () => Promise<boolean>;
}

export function useSolutionEditor(): UseSolutionEditorReturn {
  const [solutionText, setSolutionText] = useState('');
  const [solutionId, setSolutionId] = useState<number | null>(null);
  const solutionIdRef = useRef<number | null>(null);
  const [solutionFiles, setSolutionFiles] = useState<
    { id: number; filename: string }[]
  >([]);
  const [uploading, setUploading] = useState(false);
  const [showWhiteboard, setShowWhiteboard] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const updateSolutionId = (id: number | null) => {
    setSolutionId(id);
    solutionIdRef.current = id;
  };

  const loadFromSolution = (solutions: Solution[]) => {
    const draft = solutions.find((solution) => solution.is_correct == null);
    const textBlock = draft?.content?.find((c) => c.type === 'text');
    setSolutionText(textBlock?.value ?? '');
    updateSolutionId(draft?.id ?? null);
    setSolutionFiles(
      draft?.files.map((f) => ({ id: f.id, filename: f.filepath })) ?? [],
    );
  };

  const saveDraft = async (taskId: number, answer: string | null) => {
    const data = await solutionApi.save(taskId, answer, [
      { type: 'text', value: solutionText },
    ]);
    updateSolutionId(data.id);
    return data.id;
  };

  const ensureDraft = async (taskId: number, answer: string | null) => {
    if (solutionIdRef.current) return solutionIdRef.current;
    try {
      return await saveDraft(taskId, answer);
    } catch {
      toast.error('Сначала сохраните решение');
      return null;
    }
  };

  const save = async (taskId: number, answer: string | null) => {
    try {
      await saveDraft(taskId, answer);
      toast.success('Решение сохранено!');
    } catch {
      toast.error('Ошибка сохранения');
    }
  };

  const uploadFileBlob = async (currentId: number, file: File | Blob) => {
    setUploading(true);
    try {
      const data = await solutionApi.uploadFile(currentId, file);
      setSolutionFiles((prev) => [...prev, { id: data.id, filename: data.filename }]);
    } catch (err: unknown) {
      toast.error(apiErrorMessage(err, 'Ошибка загрузки файла'));
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const currentId = solutionIdRef.current;
    const file = e.target.files?.[0];
    if (!file || !currentId) return;

    const validTypes = [
      'image/jpeg',
      'image/png',
      'image/gif',
      'image/webp',
      'image/bmp',
      'text/plain',
    ];
    if (!validTypes.includes(file.type) && !file.name.endsWith('.txt')) {
      toast.error(
        'Формат файла не поддерживается. Загружайте только картинки или .txt',
      );
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    await uploadFileBlob(currentId, file);
  };

  const triggerUpload = async (taskId: number, answer: string | null) => {
    if (await ensureDraft(taskId, answer)) fileInputRef.current?.click();
  };

  const handleWhiteboardSave = async (
    taskId: number,
    answer: string | null,
    blob: Blob,
  ) => {
    const currentId = await ensureDraft(taskId, answer);
    if (!currentId) return;
    setShowWhiteboard(false);
    await uploadFileBlob(currentId, blob);
  };

  const deleteSolution = async () => {
    if (!solutionId) return false;
    try {
      await solutionApi.delete(solutionId);
      setSolutionText('');
      setSolutionFiles([]);
      updateSolutionId(null);
      toast.success('Решение удалено');
      return true;
    } catch {
      toast.error('Ошибка при удалении');
      return false;
    }
  };

  return {
    solutionText,
    setSolutionText,
    solutionId,
    solutionFiles,
    uploading,
    fileInputRef,
    showWhiteboard,
    setShowWhiteboard,
    save,
    handleFileChange,
    triggerUpload,
    loadFromSolution,
    handleWhiteboardSave,
    deleteSolution,
  };
}
