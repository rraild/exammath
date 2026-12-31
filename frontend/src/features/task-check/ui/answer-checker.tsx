'use client';

import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useAnswerCheck } from '../model/use-answer-check';

interface AnswerCheckerProps {
  taskId: number;
  initialAnswer?: string;
  initialCorrect?: boolean | null;
}

export function AnswerChecker({
  taskId,
  initialAnswer,
  initialCorrect,
}: AnswerCheckerProps) {
  const { answer, result, setAnswer, check, checking } = useAnswerCheck(
    taskId,
    initialAnswer,
    initialCorrect,
  );

  return (
    <div className="flex flex-wrap gap-2 items-center">
      {result && (
        <span
          className={`text-sm font-semibold ${result.correct ? 'text-green-600' : 'text-red-600'}`}
        >
          {result.correct ? '✅ Верно!' : `❌ Неверно`}
        </span>
      )}
      <Input
        className="w-32 sm:w-40"
        placeholder="Ответ"
        value={answer}
        disabled={checking}
        onChange={(e) => setAnswer(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && check()}
      />
      <Button disabled={checking} onClick={check}>
        Проверить
      </Button>
    </div>
  );
}
