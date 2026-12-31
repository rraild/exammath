import { useState, useEffect } from 'react';
import {
  solutionApi,
  type CheckAnswerResponse,
} from '@/entities/solution/api/solution-api';
import { toast } from 'sonner';

interface UseAnswerCheckReturn {
  answer: string;
  result: CheckAnswerResponse | null;
  setAnswer: (v: string) => void;
  check: () => Promise<void>;
  checking: boolean;
}

export function useAnswerCheck(
  taskId: number,
  initialAnswer = '',
  initialCorrect: boolean | null = null,
): UseAnswerCheckReturn {
  const [checking, setChecking] = useState(false);
  const [answer, updateAnswer] = useState(initialAnswer);
  const [result, setResult] = useState<CheckAnswerResponse | null>(
    initialCorrect !== null ? { correct: initialCorrect } : null,
  );

  useEffect(() => {
    if (initialAnswer) updateAnswer(initialAnswer);
    if (initialCorrect !== null) setResult({ correct: initialCorrect });
  }, [initialAnswer, initialCorrect]);

  const setAnswer = (value: string) => {
    updateAnswer(value);
    setResult(null);
  };
  const check = async () => {
    if (!answer.trim() || checking) return;
    setChecking(true);
    try {
      const data = await solutionApi.check(taskId, answer.trim());
      setResult(data);
    } catch {
      toast.error('Ошибка проверки');
    } finally {
      setChecking(false);
    }
  };

  return { answer, result, setAnswer, check, checking };
}
