import { afterEach, describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

interface WidgetCallbacks {
  siteKey: string;
  onSuccess: (value: string) => void;
  onExpire: () => void;
  onError: () => void;
}

vi.mock('@marsidev/react-turnstile', () => ({
  Turnstile: ({ siteKey, onSuccess, onExpire, onError }: WidgetCallbacks) => (
    <>
      <button onClick={() => onSuccess('test-token')}>{siteKey}</button>
      <button onClick={onExpire}>expire</button>
      <button onClick={onError}>error</button>
    </>
  ),
}));

describe('Turnstile integration', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('renders no external widget without a public key', async () => {
    vi.stubEnv('NEXT_PUBLIC_TURNSTILE_SITE_KEY', '');
    const { TurnstileWidget } = await import('@/components/turnstile');
    const { container } = render(<TurnstileWidget onSuccess={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });

  it.each(['expire', 'error'])('discards the previous token on %s', async (event) => {
    vi.stubEnv('NEXT_PUBLIC_TURNSTILE_SITE_KEY', 'test-key');
    const { TurnstileWidget } = await import('@/components/turnstile');
    const token = vi.fn();
    const user = userEvent.setup();
    render(<TurnstileWidget onSuccess={token} />);
    await user.click(screen.getByText('test-key'));
    expect(token).toHaveBeenLastCalledWith('test-token');
    await user.click(screen.getByText(event));
    expect(token).toHaveBeenLastCalledWith('');
  });
});
