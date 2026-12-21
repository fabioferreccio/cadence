import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../App';
import { createInMemoryCadenceClient } from '../api/cadenceClient';

describe('OnboardingModal', () => {
  it('opens automatically on first run and completes onboarding with updated anchors', async () => {
    // Arrange
    const user = userEvent.setup();
    const client = createInMemoryCadenceClient({ onboarding_completed: false });
    render(<App client={client} />);
    const startInput = await screen.findByLabelText('Workday Start');
    const endInput = screen.getByLabelText('Workday End');
    const lunchInput = screen.getByLabelText('Lunch Anchor');
    const ctaButton = screen.getByRole('button', { name: 'Start Healthy Workday' });

    // Act
    await user.clear(startInput);
    await user.type(startInput, '08:30');
    await user.clear(endInput);
    await user.type(endInput, '17:30');
    await user.clear(lunchInput);
    await user.type(lunchInput, '12:30');
    await user.click(ctaButton);
    await waitFor(() => {
      if (screen.queryByRole('dialog', { name: 'Welcome to Cadence' }) !== null) {
        throw new Error('Dialog still open');
      }
    });
    const nextState = client.getState();

    // Assert
    expect(screen.queryByRole('dialog', { name: 'Welcome to Cadence' })).not.toBeInTheDocument();
    expect(nextState.onboarding_completed).toBe(true);
    expect(nextState.settings.start_time).toBe('08:30');
    expect(nextState.settings.end_time).toBe('17:30');
    expect(nextState.settings.lunch_time).toBe('12:30');
  });

  it('does not open when onboarding is already completed', async () => {
    // Arrange
    const client = createInMemoryCadenceClient({ onboarding_completed: true });

    // Act
    render(<App client={client} />);
    await screen.findByRole('heading', { name: /Daily Timeline/i });

    // Assert
    expect(screen.queryByRole('dialog', { name: 'Welcome to Cadence' })).not.toBeInTheDocument();
  });
});
