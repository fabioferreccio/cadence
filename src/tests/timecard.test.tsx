import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../App';
import { createInMemoryCadenceClient } from '../api/cadenceClient';

describe('TimecardCard & HealthCard', () => {
  it('punches Lunch Out then Lunch In and displays overrun delta badge and adjusted exit time', async () => {
    // Arrange
    const user = userEvent.setup();
    const client = createInMemoryCadenceClient({ onboarding_completed: true });
    render(<App client={client} />);
    const lunchOutBtn = await screen.findByRole('button', { name: 'Lunch Out' });

    // Act
    await user.click(lunchOutBtn);
    const lunchInBtn = await screen.findByRole('button', { name: 'Lunch In' });
    await user.click(lunchInBtn);
    const overrunBadge = await screen.findByTestId('lunch-overrun-badge');
    const expectedExit = screen.getByTestId('expected-exit-time');
    const statusBadge = screen.getByTestId('timecard-status-badge');

    // Assert
    expect(statusBadge).toHaveTextContent('Working');
    expect(overrunBadge).toHaveTextContent('+15m over');
    expect(expectedExit).toHaveTextContent('18:15');
  });

  it('supports Clock-Out and Reopen transitions and exposes deficit balance badge', async () => {
    // Arrange
    const user = userEvent.setup();
    const client = createInMemoryCadenceClient({ onboarding_completed: true });
    render(<App client={client} />);
    const clockOutBtn = await screen.findByRole('button', { name: 'Clock-Out' });

    // Act
    await user.click(clockOutBtn);
    const reopenBtn = await screen.findByRole('button', { name: 'Reopen' });
    const endedStatus = screen.getByTestId('timecard-status-badge').textContent;
    const balancePill = screen.getByTestId('hour-balance-pill');
    const endedHasDeficitClass = balancePill.classList.contains('bal-bad');
    const endedBalanceText = balancePill.textContent;
    await user.click(reopenBtn);
    await screen.findByRole('button', { name: 'Clock-Out' });
    const reopenedStatus = screen.getByTestId('timecard-status-badge').textContent;

    // Assert
    expect(endedStatus).toBe('Ended');
    expect(reopenedStatus).toBe('Working');
    expect(endedHasDeficitClass).toBe(true);
    expect(endedBalanceText).toContain('-360m');
  });

  it('logs water and stretch progress with accessible progressbars', async () => {
    // Arrange
    const user = userEvent.setup();
    const client = createInMemoryCadenceClient({ onboarding_completed: true });
    render(<App client={client} />);
    const waterBtn = await screen.findByRole('button', { name: '+1 Water' });
    const stretchBtn = screen.getByRole('button', { name: '+1 Stretch' });

    // Act
    await user.click(waterBtn);
    await user.click(stretchBtn);
    const waterBar = screen.getByRole('progressbar', { name: 'Daily water intake progress' });
    const stretchBar = screen.getByRole('progressbar', { name: 'Daily stretch break progress' });

    // Assert
    expect(waterBar).toHaveAttribute('aria-valuenow', '3');
    expect(waterBar).toHaveAttribute('aria-valuemin', '0');
    expect(waterBar).toHaveAttribute('aria-valuemax', '8');
    expect(stretchBar).toHaveAttribute('aria-valuenow', '2');
    expect(stretchBar).toHaveAttribute('aria-valuemax', '4');
  });
});
