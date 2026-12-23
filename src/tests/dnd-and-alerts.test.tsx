import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../App';
import { createInMemoryCadenceClient } from '../api/cadenceClient';

describe('Auto-DND & Alert Suppression', () => {
  it('shows Tier 2 toast and Tier 3 calm break card when DND is off, and suppresses both when DND turns on', async () => {
    // Arrange
    const user = userEvent.setup();
    const client = createInMemoryCadenceClient({ onboarding_completed: true });
    render(<App client={client} />);
    const systemMenuBtn = await screen.findByTestId('menu-system-btn');

    // Act
    await user.click(systemMenuBtn);
    await user.click(await screen.findByRole('button', { name: 'Settings' }));
    await user.click(await screen.findByRole('tab', { name: 'Desktop & Shortcuts' }));
    await user.click(await screen.findByRole('button', { name: 'Test Tier 2 Toast' }));
    const toastBeforeDnd = await screen.findByTestId('tier2-toast');
    const wasToastShownBeforeDnd = toastBeforeDnd.isConnected;

    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'DND: OFF' }));
    await screen.findByRole('button', { name: 'DND: ON' });
    const toastAfterDnd = screen.queryByTestId('tier2-toast');

    await user.click(systemMenuBtn);
    await user.click(await screen.findByRole('button', { name: 'Settings' }));
    await user.click(await screen.findByRole('tab', { name: 'Desktop & Shortcuts' }));
    await user.click(await screen.findByRole('button', { name: 'Test Tier 3 Calm Break' }));
    const calmBreakWhileDnd = screen.queryByTestId('tier3-calm-break');
    await user.keyboard('{Escape}');

    // Assert
    expect(wasToastShownBeforeDnd).toBe(true);
    expect(toastAfterDnd).not.toBeInTheDocument();
    expect(calmBreakWhileDnd).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'DND: ON' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('activates Auto-DND and hides alerts during a busy meeting', async () => {
    // Arrange
    const user = userEvent.setup();
    const client = createInMemoryCadenceClient({ onboarding_completed: true });
    render(<App client={client} />);
    await screen.findByRole('button', { name: 'DND: OFF' });

    // Act
    act(() => {
      client.setInBusyMeeting(true);
    });
    const dndBtn = await screen.findByRole('button', { name: 'DND: ON' });
    await user.click(screen.getByTestId('menu-system-btn'));
    await user.click(await screen.findByRole('button', { name: 'Settings' }));
    await user.click(await screen.findByRole('tab', { name: 'Desktop & Shortcuts' }));
    const suppressedNote = await screen.findByText('Suppressed while DND is active');
    await user.click(screen.getByRole('button', { name: 'Test Tier 2 Toast' }));

    // Assert
    expect(dndBtn).toHaveAttribute('aria-pressed', 'true');
    expect(suppressedNote).toBeInTheDocument();
    expect(screen.queryByTestId('tier2-toast')).not.toBeInTheDocument();
  });

  it('opens and closes Tier 3 Calm Break Card with Escape when DND is inactive', async () => {
    // Arrange
    const user = userEvent.setup();
    const client = createInMemoryCadenceClient({ onboarding_completed: true });
    render(<App client={client} />);
    const systemMenuBtn = await screen.findByTestId('menu-system-btn');

    // Act
    await user.click(systemMenuBtn);
    await user.click(await screen.findByRole('button', { name: 'Settings' }));
    await user.click(await screen.findByRole('tab', { name: 'Desktop & Shortcuts' }));
    await user.click(await screen.findByRole('button', { name: 'Test Tier 3 Calm Break' }));
    const calmCard = await screen.findByTestId('tier3-calm-break');
    const wasCalmCardShown = calmCard.isConnected;
    await user.keyboard('{Escape}');
    await waitFor(() => {
      if (screen.queryByTestId('tier3-calm-break') !== null) {
        throw new Error('Calm break still open');
      }
    });

    // Assert
    expect(wasCalmCardShown).toBe(true);
    expect(screen.queryByTestId('tier3-calm-break')).not.toBeInTheDocument();
  });
});
