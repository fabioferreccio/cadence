import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../App';
import { createInMemoryCadenceClient } from '../api/cadenceClient';

describe('FloatingMiniWidget', () => {
  afterEach(() => {
    window.history.replaceState({}, '', '/');
  });

  it('renders standalone mini-widget when ?surface=mini-widget and updates via timer-tick', async () => {
    // Arrange
    const user = userEvent.setup();
    window.history.replaceState({}, '', '/?surface=mini-widget');
    const client = createInMemoryCadenceClient({ onboarding_completed: true });
    render(<App client={client} />);
    const widget = await screen.findByTestId('floating-mini-widget');

    // Act
    act(() => {
      client.emit('cadence://timer-tick', {
        state: 'running',
        active_block_id: 'pomo-1',
        active_block_title: 'Pomodoro #1',
        active_block_type: 'pomodoro',
        remaining_sec: 540,
        total_sec: 1500,
        next_hint: 'Break · Water',
      });
    });
    await waitFor(() => {
      if (screen.getByTestId('mini-widget-countdown').textContent !== '09:00') {
        throw new Error('Waiting for timer-tick update');
      }
    });
    const countdownText = screen.getByTestId('mini-widget-countdown').textContent;
    await user.click(screen.getByRole('button', { name: 'Up Next' }));
    const popoverText = await screen.findByText('Morning Coffee');

    // Assert
    expect(widget).toHaveAttribute('data-fade-idle', 'true');
    expect(countdownText).toBe('09:00');
    expect(popoverText).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Daily Timeline/i })).not.toBeInTheDocument();
  });

  it('hides mini-widget when Auto-DND hides it during a busy meeting', async () => {
    // Arrange
    window.history.replaceState({}, '', '/?surface=mini-widget');
    const client = createInMemoryCadenceClient({ onboarding_completed: true });
    render(<App client={client} />);
    const widget = await screen.findByTestId('floating-mini-widget');

    // Act
    act(() => {
      client.setInBusyMeeting(true);
    });
    await waitFor(() => {
      if (widget.getAttribute('data-hidden-by-dnd') !== 'true') {
        throw new Error('Waiting for DND update');
      }
    });

    // Assert
    expect(widget).toHaveAttribute('data-hidden-by-dnd', 'true');
    expect(widget).toHaveAttribute('aria-hidden', 'true');
    expect(widget).toHaveClass('hidden');
  });
});
