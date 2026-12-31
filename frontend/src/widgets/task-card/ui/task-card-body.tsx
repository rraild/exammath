import { useMemo } from 'react';
import Image from 'next/image';
import { CardContent } from '@/components/ui/card';
import { SolutionEditor } from '@/features/task-solution/ui/solution-editor';
import { StudentSolutionsList } from '@/features/student-solutions/ui/student-solutions-list';
import type { Task } from '@/entities/task/model/types';
import { taskHtml, tableHtml, proxyUrl } from '@/entities/task/model/task-html';
import type { useSolutionEditor } from '@/features/task-solution/model/use-solution-editor';

interface TaskCardBodyProps {
  task: Task;
  showSolution: boolean;
  setShowSolution: (v: boolean) => void;
  initialAnswer: string;
  isTeacherOrAdmin: boolean;
  editor: ReturnType<typeof useSolutionEditor>;
}

export function TaskCardBody({
  task,
  showSolution,
  setShowSolution,
  initialAnswer,
  isTeacherOrAdmin,
  editor,
}: TaskCardBodyProps) {
  const sanitizedText = useMemo(() => taskHtml(task.text), [task.text]);
  const sanitizedTables = useMemo(() => task.tables?.map(tableHtml), [task.tables]);

  return (
    <CardContent className="p-5">
      <div
        className="text-sm leading-8 text-gray-800"
        dangerouslySetInnerHTML={{ __html: sanitizedText }}
      />

      {sanitizedTables?.map((html, i) => (
        <div
          key={i}
          className="my-4 overflow-x-auto"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      ))}

      {task.images?.map((url, i) => (
        <div key={i} className="mt-4 relative w-full h-96">
          <Image
            src={proxyUrl(url)}
            alt="Задание"
            fill
            className="rounded-lg border object-contain"
          />
        </div>
      ))}

      {showSolution && (
        <SolutionEditor
          taskId={task.id}
          answer={initialAnswer}
          onClose={() => setShowSolution(false)}
          solutionText={editor.solutionText}
          setSolutionText={editor.setSolutionText}
          solutionId={editor.solutionId}
          solutionFiles={editor.solutionFiles}
          uploading={editor.uploading}
          fileInputRef={editor.fileInputRef}
          showWhiteboard={editor.showWhiteboard}
          setShowWhiteboard={editor.setShowWhiteboard}
          save={editor.save}
          handleFileChange={editor.handleFileChange}
          triggerUpload={editor.triggerUpload}
          handleWhiteboardSave={editor.handleWhiteboardSave}
          deleteSolution={editor.deleteSolution}
        />
      )}

      {isTeacherOrAdmin && <StudentSolutionsList taskId={task.id} />}
    </CardContent>
  );
}
