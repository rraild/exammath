import { mount, button, reply, requests } from './support';
import { student, teacher, draft, task } from './fixtures';
import { describe, it, expect, vi } from 'vitest';
import { act, screen, waitFor } from '@testing-library/react';
import { toast } from 'sonner';
import { TaskCard } from '@/widgets/task-card/ui/task-card';
import type { Solution } from '@/entities/solution/model/types';
import type { WhiteboardModalProps } from '@/features/task-solution/ui/whiteboard-modal';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => (
    <span role="img" aria-label={alt} data-src={src} />
  ),
}));

vi.mock('next/dynamic', () => ({
  default: () =>
    function Board({ onSave, onClose }: WhiteboardModalProps) {
      return (
        <>
          <button onClick={() => onSave(new Blob(['drawing'], { type: 'image/png' }))}>
            Экспорт PNG
          </button>
          <button onClick={onClose}>Отмена рисунка</button>
        </>
      );
    },
}));

const checked = {
  ...draft,
  id: 88,
  answer: '12',
  is_correct: true,
  content: [],
  files: [],
};
const draftInput = () => screen.getByPlaceholderText('Опишите ваше решение...');
const fileInput = () => screen.getByLabelText<HTMLInputElement>('Вложение к решению');

function card(solutions: Solution[] = [], viewer = student) {
  reply('GET /tasks/42/vote', { vote: null });
  reply('GET /solutions/task/42', solutions);
  return mount(<TaskCard task={task} index={1} />, viewer);
}
async function edit(solutions: Solution[] = []) {
  const user = card(solutions);
  await user.click(button(/📝 Решение/));
  return user;
}

describe('Draft lifecycle', () => {
  it('restores a checked answer and a separate draft with secure file links', async () => {
    const user = await edit([checked, draft]);
    expect(screen.getByText(/Верно!/)).toBeVisible();
    expect(screen.getByPlaceholderText('Ответ')).toHaveValue('12');
    expect(draftInput()).toHaveValue(draft.content[0].value);
    expect(
      screen.getByText('Текстовый файл').closest('a')?.getAttribute('href'),
    ).toMatch(/\/solutions\/files\/64$/);
    await user.click(button('Закрыть'));
    expect(screen.queryByText('Текстовый файл')).toBeNull();
  });
  it('never edits an already checked attempt as a draft', async () => {
    await edit([checked]);
    expect(draftInput()).toHaveValue('');
    expect(screen.queryByRole('button', { name: 'Удалить решение' })).toBeNull();
  });
  it('stores explanation text independently of checks and reopens it', async () => {
    const user = await edit();
    reply('POST /solutions', draft);
    await user.type(draftInput(), '7 + 5 = 12');
    await user.click(button(/Сохранить/));
    expect(requests).toHaveBeenLastCalledWith(
      'POST /solutions',
      { task_id: 42, answer: null, content: [{ type: 'text', value: '7 + 5 = 12' }] },
      undefined,
    );
    expect(toast.success).toHaveBeenCalledWith('Решение сохранено!');
    await user.click(button('Закрыть'));
    await user.click(button(/📝 Решение/));
    expect(draftInput()).toHaveValue('7 + 5 = 12');
    expect(button('Удалить решение')).toBeEnabled();
  });
  it('keeps unsaved text after an error', async () => {
    const user = await edit();
    reply('POST /solutions', {}, 500);
    await user.type(draftInput(), 'Набросок');
    await user.click(button(/Сохранить/));
    expect(toast.error).toHaveBeenCalledWith('Ошибка сохранения');
    expect(draftInput()).toHaveValue('Набросок');
  });
  it('cancels deletion, then removes only the confirmed draft', async () => {
    const user = await edit([draft, checked]);
    await user.click(button('Удалить решение'));
    await user.click(button('Отмена'));
    expect(draftInput()).toHaveValue(draft.content[0].value);
    reply('DELETE /solutions/51', { ok: true });
    await user.click(button('Удалить решение'));
    await user.click(button('Удалить'));
    expect(toast.success).toHaveBeenCalledWith('Решение удалено');
    expect(screen.queryByText('Ваше решение:')).toBeNull();
    expect(screen.getByText(/Верно!/)).toBeVisible();
    await user.click(button(/📝 Решение/));
    expect(draftInput()).toHaveValue('');
    expect(screen.queryByText('Текстовый файл')).toBeNull();
  });
  it('retains the editor and files on failed deletion', async () => {
    const user = await edit([draft]);
    reply('DELETE /solutions/51', {}, 403);
    await user.click(button('Удалить решение'));
    await user.click(button('Удалить'));
    expect(toast.error).toHaveBeenCalledWith('Ошибка при удалении');
    expect(screen.getByText('Текстовый файл')).toBeVisible();
  });
});

describe('Attachment upload', () => {
  it('creates a draft first and appends the chosen file to multipart data', async () => {
    const user = await edit();
    reply('POST /solutions', draft);
    await user.click(button(/Добавить картинку/));
    expect(button('Удалить решение')).toBeVisible();
    const file = new File(['abc'], 'note.txt', { type: 'text/plain' });
    reply('POST /solutions/upload/51', {
      id: 65,
      filename: 'file.txt',
      original: file.name,
    });
    await user.upload(fileInput(), file);
    expect(await screen.findByText('Текстовый файл')).toBeVisible();
    const form = requests.mock.lastCall?.[1];
    expect(form).toBeInstanceOf(FormData);
    expect((form as FormData).get('file')).toMatchObject({ name: 'note.txt', size: 3 });
    expect(fileInput().value).toBe('');
  });
  it('does not open a file picker when creating the draft fails', async () => {
    const user = await edit();
    const picker = vi.spyOn(fileInput(), 'click');
    reply('POST /solutions', {}, 503);
    await user.click(button(/Добавить картинку/));
    expect(picker).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith('Сначала сохраните решение');
  });
  it('rejects unsupported image types before upload', async () => {
    const user = await edit([draft]);
    await user.upload(
      fileInput(),
      new File(['test'], 'scan.tiff', { type: 'image/tiff' }),
    );
    expect(toast.error).toHaveBeenCalledWith(
      expect.stringContaining('не поддерживается'),
    );
    expect(fileInput().value).toBe('');
  });
  it('disables uploads while pending and unlocks after rejection', async () => {
    const user = await edit([draft]);
    const pending = Promise.withResolvers<unknown>();
    reply('POST /solutions/upload/51', pending.promise, 413);
    await user.upload(
      fileInput(),
      new File(['image'], 'image.png', { type: 'image/png' }),
    );
    expect(button(/Нарисовать/)).toBeDisabled();
    expect(button(/Загрузка/)).toBeDisabled();
    await act(async () => pending.resolve({ detail: 'Слишком большой файл' }));
    expect(toast.error).toHaveBeenCalledWith('Слишком большой файл');
    expect(button(/Нарисовать/)).toBeEnabled();
    expect(fileInput().value).toBe('');
  });
  it('exports a drawing as a named PNG on the existing draft', async () => {
    const user = await edit([draft]);
    await user.click(button(/Нарисовать/));
    await user.click(button('Отмена рисунка'));
    await user.click(button(/Нарисовать/));
    reply('POST /solutions/upload/51', {
      id: 70,
      filename: 'sketch.png',
      original: 'whiteboard.png',
    });
    const append = vi.spyOn(FormData.prototype, 'append');
    await user.click(button('Экспорт PNG'));
    expect(screen.queryByText('Экспорт PNG')).toBeNull();
    const form = requests.mock.lastCall?.[1] as FormData;
    // happy-dom returns a generic name for a Blob read back via FormData.get().
    expect(append).toHaveBeenCalledWith('file', expect.any(Blob), 'whiteboard.png');
    expect(form.get('file')).toMatchObject({ type: 'image/png', size: 7 });
    expect(await screen.findByRole('img', { name: 'Файл решения' })).toHaveAttribute(
      'data-src',
      expect.stringMatching(/solutions\/files\/70$/),
    );
  });
});

describe('Review from a task card', () => {
  it('hides review for students', async () => {
    const user = await edit();
    await user.click(button('Закрыть'));
    expect(screen.queryByText(/Решения учеников/)).toBeNull();
  });
  it('loads student work only when requested and renders a text file as a link', async () => {
    const user = card([], teacher);
    expect(requests).toHaveBeenCalledTimes(2);
    reply('GET /solutions/task/42/all', [
      draft,
      checked,
      { ...checked, id: 89, answer: '1', is_correct: false },
    ]);
    await user.click(button(/Решения учеников/));
    expect(await screen.findByText('Решения учеников (3)')).toBeVisible();
    expect(screen.getByText('12 ✅')).toBeVisible();
    expect(screen.getByText('1 ❌')).toBeVisible();
    const link = screen.getByRole('link', { name: 'notes.txt' });
    expect(link.getAttribute('href')).toMatch(/\/solutions\/files\/64$/);
    expect(screen.queryByAltText('Решение ученика')).toBeNull();
    await user.click(button('Закрыть'));
    expect(screen.queryByText('notes.txt')).toBeNull();
  });
  it('handles a failed review without exposing data', async () => {
    vi.stubGlobal('alert', vi.fn());
    const user = card([], teacher);
    reply('GET /solutions/task/42/all', {}, 403);
    await user.click(button(/Решения учеников/));
    await waitFor(() => expect(alert).toHaveBeenCalledWith('Ошибка загрузки решений'));
    expect(button(/Решения учеников/)).toBeEnabled();
  });
});
