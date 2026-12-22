import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../App';
import { createInMemoryCadenceClient } from '../api/cadenceClient';

describe('Manual & Retroactive Timecard Adjustment', () => {
  it('opens AdjustTimecardModal from TimecardCard, submits adjusted punches with reason, and shows Adjusted badge and updated balance', async () => {
    // Arrange
    const user = userEvent.setup();
    const client = createInMemoryCadenceClient({ onboarding_completed: true });
    render(<App client={client} />);
    const adjustBtn = await screen.findByTestId('timecard-adjust-btn');

    // Act
    await user.click(adjustBtn);
    const clockInInput = await screen.findByLabelText('Clock In');
    const lunchOutInput = screen.getByLabelText('Lunch Out');
    const lunchInInput = screen.getByLabelText('Lunch In');
    const clockOutInput = screen.getByLabelText('Clock Out');
    const reasonInput = screen.getByLabelText('Reason (optional)');

    fireEvent.change(clockInInput, { target: { value: '08:30' } });
    fireEvent.change(lunchOutInput, { target: { value: '12:00' } });
    fireEvent.change(lunchInInput, { target: { value: '13:00' } });
    fireEvent.change(clockOutInput, { target: { value: '18:00' } });
    await user.clear(reasonInput);
    await user.type(reasonInput, 'Corrected morning standup start');

    const saveBtn = screen.getByRole('button', { name: 'Save Adjustment' });
    await user.click(saveBtn);

    const adjustedBadge = await screen.findByTestId('timecard-adjusted-badge');
    const balancePill = screen.getByTestId('hour-balance-pill');

    // Assert
    expect(adjustedBadge).toHaveTextContent('Adjusted');
    expect(adjustedBadge).toHaveAttribute('title', 'Corrected morning standup start');
    expect(balancePill).toHaveTextContent('+30m');
  });

  it('displays inline error banner when punches are not in chronological order', async () => {
    // Arrange
    const user = userEvent.setup();
    const client = createInMemoryCadenceClient({ onboarding_completed: true });
    render(<App client={client} />);
    const adjustBtn = await screen.findByTestId('timecard-adjust-btn');

    // Act
    await user.click(adjustBtn);
    const clockInInput = await screen.findByLabelText('Clock In');
    const clockOutInput = screen.getByLabelText('Clock Out');
    fireEvent.change(clockInInput, { target: { value: '14:00' } });
    fireEvent.change(clockOutInput, { target: { value: '09:00' } });
    await user.click(screen.getByRole('button', { name: 'Save Adjustment' }));
    const errorBanner = await screen.findByTestId('adjust-timecard-error');

    // Assert
    expect(errorBanner).toHaveAttribute('role', 'alert');
    expect(errorBanner.textContent).toMatch(/chronological/i);
  });

  it('displays inline error banner when attempting to adjust a future date', async () => {
    // Arrange
    const user = userEvent.setup();
    const client = createInMemoryCadenceClient({ onboarding_completed: true });
    render(<App client={client} />);
    const adjustBtn = await screen.findByTestId('timecard-adjust-btn');

    // Act
    await user.click(adjustBtn);
    const dateInput = await screen.findByLabelText('Workday Date');
    const clockInInput = screen.getByLabelText('Clock In');
    fireEvent.change(dateInput, { target: { value: '2099-12-31' } });
    fireEvent.change(clockInInput, { target: { value: '09:00' } });
    const form = dateInput.closest('form');
    if (form) {
      fireEvent.submit(form);
    }
    const errorBanner = await screen.findByTestId('adjust-timecard-error');

    // Assert
    expect(errorBanner).toHaveAttribute('role', 'alert');
    expect(errorBanner.textContent).toMatch(/future/i);
  });
});
