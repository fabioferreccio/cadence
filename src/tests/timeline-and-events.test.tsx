import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../App';
import { createInMemoryCadenceClient } from '../api/cadenceClient';

describe('DailyTimeline & Local Events', () => {
  it('updates live countdown via cadence://timer-tick and handles snooze/pause actions', async () => {
    // Arrange
    const user = userEvent.setup();
    const client = createInMemoryCadenceClient({ onboarding_completed: true });
    render(<App client={client} />);
    await screen.findByTestId('active-timer-countdown');

    // Act
    act(() => {
      client.emit('cadence://timer-tick', {
        state: 'running',
        active_block_id: 'pomo-1',
        active_block_title: 'Pomodoro #1',
        active_block_type: 'pomodoro',
        remaining_sec: 1205,
        total_sec: 1500,
        next_hint: 'Break · Water',
      });
    });
    await waitFor(() => {
      if (screen.getByTestId('active-timer-countdown').textContent !== '20:05') {
        throw new Error('Waiting for tick');
      }
    });
    const afterTick = screen.getByTestId('active-timer-countdown').textContent;
    await user.click(screen.getByRole('button', { name: '+5m' }));
    await waitFor(() => {
      if (screen.getByTestId('active-timer-countdown').textContent !== '30:00') {
        throw new Error('Waiting for snooze');
      }
    });
    const afterSnooze = screen.getByTestId('active-timer-countdown').textContent;
    await user.click(screen.getByRole('button', { name: 'Pause' }));
    const resumeBtn = await screen.findByRole('button', { name: 'Resume' });

    // Assert
    expect(afterTick).toBe('20:05');
    expect(afterSnooze).toBe('30:00');
    expect(resumeBtn).toBeInTheDocument();
  });

  it('creates a local-only event with the v0.3.0 external-write notice and filters timeline', async () => {
    // Arrange
    const user = userEvent.setup();
    const client = createInMemoryCadenceClient({ onboarding_completed: true });
    render(<App client={client} />);
    const newEventBtn = await screen.findByRole('button', { name: 'New Event' });

    // Act
    await user.click(newEventBtn);
    const dialog = await screen.findByRole('dialog', { name: 'New Local Event' });
    const hadLocalOnlyNotice =
      within(dialog).getByText(
        'Stored locally in Cadence SQLite. External calendar writes arrive in v0.3.0.',
      ).isConnected;
    await user.type(within(dialog).getByLabelText('Title'), 'Design Critique');
    await user.click(within(dialog).getByRole('button', { name: 'Add Event' }));
    const createdItem = await screen.findByText('Design Critique');
    await user.click(screen.getByRole('button', { name: 'Meetings' }));
    const listAfterFilter = screen.getByTestId('timeline-list');

    // Assert
    expect(hadLocalOnlyNotice).toBe(true);
    expect(createdItem).toBeInTheDocument();
    expect(within(listAfterFilter).getByText('Design Critique')).toBeInTheDocument();
    expect(within(listAfterFilter).queryByText('Pomodoro #1')).not.toBeInTheDocument();
  });

  it('hides and unhides a calendar meeting locally and shows sync skeleton while syncing', async () => {
    // Arrange
    const user = userEvent.setup();
    const client = createInMemoryCadenceClient({ onboarding_completed: true });
    render(<App client={client} />);
    const hideBtn = await screen.findByRole('button', { name: 'Hide Daily Standup' });

    // Act
    await user.click(hideBtn);
    const unhideBtn = await screen.findByRole('button', { name: 'Unhide Daily Standup' });
    const hadHiddenSection = screen.getByRole('region', {
      name: 'Locally hidden meetings',
    }).isConnected;
    act(() => {
      client.emit('cadence://sync-status', {
        account_id: 'acc-ics-demo',
        status: 'syncing',
        message: null,
      });
    });
    const hadSkeletonDuringSync = (await screen.findByTestId('sync-skeleton')).isConnected;
    act(() => {
      client.emit('cadence://sync-status', {
        account_id: 'acc-ics-demo',
        status: 'ok',
        message: null,
      });
    });
    await waitFor(() => {
      if (screen.queryByTestId('sync-skeleton') !== null) {
        throw new Error('Skeleton still visible');
      }
    });
    await user.click(unhideBtn);
    const restoredHideBtn = await screen.findByRole('button', { name: 'Hide Daily Standup' });

    // Assert
    expect(hadHiddenSection).toBe(true);
    expect(hadSkeletonDuringSync).toBe(true);
    expect(screen.queryByTestId('sync-skeleton')).not.toBeInTheDocument();
    expect(restoredHideBtn).toBeInTheDocument();
  });

  it('renders calendar titles safely as text without executing HTML', async () => {
    // Arrange
    const payload = '<img src=x onerror="window.__xss=1">';
    const client = createInMemoryCadenceClient({
      onboarding_completed: true,
      calendar_slots: [
        {
          id: 'slot-xss',
          account_id: 'acc-ics-demo',
          external_id: 'uid-xss',
          title: payload,
          start_at: `${new Date().toISOString().slice(0, 10)}T10:00:00Z`,
          end_at: `${new Date().toISOString().slice(0, 10)}T10:30:00Z`,
          status: 'busy',
          rsvp_status: 'accepted',
          hidden_locally: false,
        },
      ],
    });

    // Act
    render(<App client={client} />);
    const timeline = await screen.findByTestId('timeline-list');
    const escapedText = within(timeline).getByText(payload);

    // Assert
    expect(escapedText).toBeInTheDocument();
    expect(timeline.querySelector('img')).toBeNull();
  });

  it('moves a suggested block to a new HH:MM and removes a suggested block inline', async () => {
    // Arrange
    const user = userEvent.setup();
    const client = createInMemoryCadenceClient({ onboarding_completed: true });
    render(<App client={client} />);
    const moveBtn = await screen.findByTestId('move-block-btn-pomo-1');

    // Act
    await user.click(moveBtn);
    const moveInput = await screen.findByTestId('move-block-input-pomo-1');
    await user.clear(moveInput);
    await user.type(moveInput, '10:30');
    await user.click(screen.getByTestId('move-block-save-pomo-1'));
    await waitFor(() => {
      const row = screen.getByTestId('timeline-list').querySelector('[data-block-id="pomo-1"]');
      if (!row || !row.textContent?.includes('10:30')) {
        throw new Error('Waiting for block move to 10:30');
      }
    });
    const movedRowText =
      screen.getByTestId('timeline-list').querySelector('[data-block-id="pomo-1"]')?.textContent ??
      '';
    await user.click(screen.getByTestId('remove-block-btn-pomo-1'));
    await waitFor(() => {
      const row = screen.getByTestId('timeline-list').querySelector('[data-block-id="pomo-1"]');
      if (row !== null) {
        throw new Error('Waiting for block removal');
      }
    });
    const removedRow = screen
      .getByTestId('timeline-list')
      .querySelector('[data-block-id="pomo-1"]');

    // Assert
    expect(movedRowText).toContain('10:30');
    expect(removedRow).toBeNull();
  });
});
