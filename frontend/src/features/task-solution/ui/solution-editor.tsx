'use client';

import Image from 'next/image';
import dynamic from 'next/dynamic';
import { Button } from '@/components/ui/button';
import { solutionFileUrl } from '@/entities/solution/api/solution-api';
import { PenTool, Trash2 } from 'lucide-react';
import type { useSolutionEditor } from '../model/use-solution-editor';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';

const WhiteboardModal = dynamic(
  () => import('./whiteboard-modal').then((mod) => mod.WhiteboardModal),
  { ssr: false },
);

type SolutionEditorProps = {
  taskId: number;
  answer: string;
  onClose: () => void;
  onDelete?: () => void;
} & Pick<
  ReturnType<typeof useSolutionEditor>,
  | 'solutionText'
  | 'setSolutionText'
  | 'solutionId'
  | 'solutionFiles'
  | 'uploading'
  | 'fileInputRef'
  | 'showWhiteboard'
  | 'setShowWhiteboard'
  | 'save'
  | 'handleFileChange'
  | 'triggerUpload'
  | 'handleWhiteboardSave'
  | 'deleteSolution'
>;

export function SolutionEditor({
  taskId,
  answer,
  onClose,
  onDelete,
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
  handleWhiteboardSave,
  deleteSolution,
}: SolutionEditorProps) {
  const handleDelete = async () => {
    const success = await deleteSolution();
    if (success) {
      if (onDelete) onDelete();
      onClose();
    }
  };

  return (
    <div className="mt-4 p-4 bg-gray-50 rounded-lg border">
      <div className="flex justify-between items-center mb-2">
        <p className="text-sm font-semibold">Ваше решение:</p>
        {solutionId && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="ghost"
                aria-label="Удалить решение"
                size="sm"
                className="h-8 w-8 p-0 text-red-500 hover:text-red-700 hover:bg-red-50"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Удалить решение?</AlertDialogTitle>
                <AlertDialogDescription>
                  Это действие нельзя отменить. Ваше решение и все прикрепленные файлы
                  будут удалены.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Отмена</AlertDialogCancel>
                <AlertDialogAction
                  onClick={handleDelete}
                  className="bg-red-500 hover:bg-red-600"
                >
                  Удалить
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </div>
      <textarea
        className="w-full min-h-[100px] p-3 border rounded-lg text-sm resize-y"
        placeholder="Опишите ваше решение..."
        value={solutionText}
        onChange={(e) => setSolutionText(e.target.value)}
      />
      {solutionFiles.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-3">
          {solutionFiles.map((f) => {
            const isTxt = f.filename.endsWith('.txt');
            return (
              <a
                key={f.id}
                href={solutionFileUrl(f.id)}
                target="_blank"
                rel="noreferrer"
                className="relative w-40 h-40 block cursor-pointer hover:opacity-80 transition-opacity border rounded flex items-center justify-center bg-white"
              >
                {isTxt ? (
                  <div className="text-center text-gray-600">
                    <p className="text-4xl mb-2">📄</p>
                    <p className="text-xs break-all px-2 font-medium">Текстовый файл</p>
                  </div>
                ) : (
                  <Image
                    src={solutionFileUrl(f.id)}
                    alt="Файл решения"
                    fill
                    className="rounded object-contain"
                  />
                )}
              </a>
            );
          })}
        </div>
      )}
      <input
        ref={fileInputRef}
        type="file"
        aria-label="Вложение к решению"
        accept="image/*,.txt"
        className="hidden"
        onChange={handleFileChange}
      />
      <div className="flex flex-wrap gap-2 mt-3">
        <Button size="sm" onClick={() => save(taskId, answer || null)}>
          💾 Сохранить
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => setShowWhiteboard(true)}
          disabled={uploading}
        >
          <PenTool className="mr-2 h-4 w-4" /> Нарисовать
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => triggerUpload(taskId, answer || null)}
          disabled={uploading}
        >
          {uploading ? 'Загрузка...' : '📷 Добавить картинку'}
        </Button>
        <Button size="sm" variant="ghost" onClick={onClose}>
          Закрыть
        </Button>
      </div>
      {showWhiteboard && (
        <WhiteboardModal
          onClose={() => setShowWhiteboard(false)}
          onSave={(blob) => handleWhiteboardSave(taskId, answer || null, blob)}
        />
      )}
    </div>
  );
}
