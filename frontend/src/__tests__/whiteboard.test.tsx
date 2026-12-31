import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { WhiteboardModal } from '@/features/task-solution/ui/whiteboard-modal';

const board = vi.hoisted(() => ({
  exportImage: vi.fn(),
  scene: {
    getSceneElements: vi.fn(),
    getFiles: () => ({}),
    getAppState: () => ({ exportWithDarkMode: true }),
  },
}));

vi.mock('@excalidraw/excalidraw', () => ({
  exportToBlob: board.exportImage,
  Excalidraw: ({
    excalidrawAPI,
  }: {
    excalidrawAPI: (api: typeof board.scene) => void;
  }) => <button onClick={() => excalidrawAPI(board.scene)}>Ready</button>,
}));

describe('Drawing export', () => {
  beforeEach(() => vi.resetAllMocks());

  function open() {
    const save = vi.fn(),
      close = vi.fn();
    render(<WhiteboardModal onSave={save} onClose={close} />);
    return {
      save,
      close,
      user: userEvent.setup(),
      attach: screen.getByText('Прикрепить как картинку'),
    };
  }

  it('does nothing before the board is initialized and supports cancellation', async () => {
    const { save, close, user, attach } = open();
    await user.click(attach);
    expect(board.exportImage).not.toHaveBeenCalled();
    await user.click(screen.getByText('Отмена'));
    expect(close).toHaveBeenCalledOnce();
    expect(save).not.toHaveBeenCalled();
  });

  it('skips empty drawings', async () => {
    board.scene.getSceneElements.mockReturnValue([]);
    const { save, close, user, attach } = open();
    await user.click(screen.getByText('Ready'));
    await user.click(attach);
    expect(close).toHaveBeenCalledOnce();
    expect(save).not.toHaveBeenCalled();
    expect(board.exportImage).not.toHaveBeenCalled();
  });

  it('exports the scene in light mode and prevents duplicate submission', async () => {
    const elements = [{ type: 'rectangle' }];
    const pending = Promise.withResolvers<Blob>();
    board.scene.getSceneElements.mockReturnValue(elements);
    board.exportImage.mockReturnValue(pending.promise);
    const { save, user, attach } = open();
    await user.click(screen.getByText('Ready'));
    await user.click(attach);
    expect(attach).toBeDisabled();
    expect(screen.getByText('Отмена')).toBeDisabled();
    expect(board.exportImage).toHaveBeenCalledWith({
      elements,
      files: {},
      mimeType: 'image/png',
      appState: { exportWithDarkMode: false },
    });
    const file = new Blob(['pixels'], { type: 'image/png' });
    await act(async () => pending.resolve(file));
    expect(save).toHaveBeenCalledWith(file);
    expect(attach).toBeEnabled();
  });

  it('lets the user retry a failed export without closing the drawing', async () => {
    board.scene.getSceneElements.mockReturnValue([{ type: 'line' }]);
    const failure = new Error('Export failed');
    board.exportImage.mockRejectedValue(failure);
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const { save, close, user, attach } = open();
      await user.click(screen.getByText('Ready'));
      await user.click(attach);
      expect(log).toHaveBeenCalledWith(failure);
      expect(save).not.toHaveBeenCalled();
      expect(close).not.toHaveBeenCalled();
      expect(attach).toBeEnabled();
    } finally {
      log.mockRestore();
    }
  });
});
