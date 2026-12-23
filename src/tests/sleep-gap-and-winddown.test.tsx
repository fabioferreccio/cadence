import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../App';
import { createInMemoryCadenceClient } from '../api/cadenceClient';

describe('SleepGapModal & WindDownModal', () => {
  it('opens SleepGapModal on cadence://sleep-gap-detected and resolves as Lunch / Break', async () => {
    // Arrange
    const user = userEvent.setup();
    const client = createInMemoryCadenceClient({ onboarding_completed: true });
    render(<App client={client} />);
    await screen.findByTestId('timecard-status-badge');

    // Act
    act(() => {
      client.emit('cadence://sleep-gap-detected', {
        gap_min: 75,
        slept_at_utc: '2026-12-21T12:00:00Z',
        woke_at_utc: '2026-12-21T13:15:00Z',
      });
    });
    const dialog = await screen.findByRole('dialog', { name: 'Away Time Detected' });
    await user.click(within(dialog).getByRole('button', { name: 'Lunch / Break' }));
    const overrunBadge = await screen.findByTestId('lunch-overrun-badge');

    // Assert
    expect(screen.queryByRole('dialog', { name: 'Away Time Detected' })).not.toBeInTheDocument();
    expect(overrunBadge).toHaveTextContent('+15m over');
  });

  it('opens WindDownModal and authorizes capped overtime logged in session', async () => {
    // Arrange
    const user = userEvent.setup();
    const client = createInMemoryCadenceClient({ onboarding_completed: true });
    render(<App client={client} />);
    const workdayMenuBtn = await screen.findByTestId('menu-workday-btn');

    // Act
    await user.click(workdayMenuBtn);
    await user.click(await screen.findByRole('button', { name: 'Wind-Down' }));
    const dialog = await screen.findByRole('dialog', { name: 'End-of-Day Wind-Down' });
    await user.type(within(dialog).getByLabelText('Reason (optional)'), 'Release checklist');
    await user.click(within(dialog).getByRole('button', { name: 'Authorize Overtime' }));
    const loggedItem = await within(dialog).findByText('Release checklist');
    const minutesBadge = within(dialog).getByText('+30m');

    // Assert
    expect(loggedItem).toBeInTheDocument();
    expect(minutesBadge).toBeInTheDocument();
    expect(client.getState().session.overtime_authorized_min).toBe(30);
  });

  it('shows overtime explainer and revokes a logged overtime entry in WindDownModal', async () => {
    // Arrange
    const user = userEvent.setup();
    const client = createInMemoryCadenceClient({ onboarding_completed: true });
    render(<App client={client} />);
    const workdayMenuBtn = await screen.findByTestId('menu-workday-btn');

    // Act
    await user.click(workdayMenuBtn);
    await user.click(await screen.findByRole('button', { name: 'Wind-Down' }));
    const dialog = await screen.findByRole('dialog', { name: 'End-of-Day Wind-Down' });
    const explainer = within(dialog).getByText(/Authorizing overtime logs intentional extra hours/i);
    await user.type(within(dialog).getByLabelText('Reason (optional)'), 'Hotfix deploy');
    await user.click(within(dialog).getByRole('button', { name: 'Authorize Overtime' }));
    await within(dialog).findByText('Hotfix deploy');

    const removeBtn = within(dialog).getByRole('button', { name: 'Remove Hotfix deploy' });
    await user.click(removeBtn);

    await waitFor(() => {
      if (within(dialog).queryByText('Hotfix deploy')) {
        throw new Error('Overtime entry still present');
      }
    });
    const removedItem = within(dialog).queryByText('Hotfix deploy');

    // Assert
    expect(explainer).toBeInTheDocument();
    expect(removedItem).not.toBeInTheDocument();
    expect(client.getState().session.overtime_authorized_min).toBe(0);
  });
});
