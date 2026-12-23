import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../App';
import { createInMemoryCadenceClient } from '../api/cadenceClient';

describe('Vacation & Day Off Management and Release Updater', () => {
  it('adds a Vacation range and a Day Off in SettingsModal and deletes an entry', async () => {
    // Arrange
    const user = userEvent.setup();
    const client = createInMemoryCadenceClient({ onboarding_completed: true });
    render(<App client={client} />);
    const systemMenuBtn = await screen.findByTestId('menu-system-btn');

    // Act
    await user.click(systemMenuBtn);
    await user.click(await screen.findByRole('button', { name: 'Settings' }));
    const holidaysTab = await screen.findByRole('tab', { name: 'Holidays' });
    await user.click(holidaysTab);

    const kindSelect = await screen.findByLabelText('Kind');
    const labelInput = screen.getByLabelText('Label');
    const startInput = screen.getByLabelText('Start Date');
    const endInput = screen.getByLabelText('End Date');
    const addBtn = screen.getByTestId('add-time-off-btn');

    await user.selectOptions(kindSelect, 'vacation');
    fireEvent.change(startInput, { target: { value: '2026-07-01' } });
    fireEvent.change(endInput, { target: { value: '2026-07-10' } });
    await user.type(labelInput, 'July Break');
    await user.click(addBtn);

    await screen.findByText('July Break');

    await user.selectOptions(kindSelect, 'day_off');
    fireEvent.change(startInput, { target: { value: '2026-08-14' } });
    await user.type(labelInput, 'Personal Day');
    await user.click(addBtn);

    await screen.findByText('Personal Day');
    const deletePersonalBtn = screen.getByRole('button', { name: 'Delete Personal Day' });
    await user.click(deletePersonalBtn);

    const listEl = await screen.findByTestId('time-off-list');
    const remainingText = listEl.textContent ?? '';

    // Assert
    expect(remainingText).toContain('July Break');
    expect(remainingText).toContain('2026-07-01 → 2026-07-10');
    expect(remainingText).not.toContain('Personal Day');
  });

  it('adds a Half Day Off in SettingsModal, auto-syncing end_date and rendering its pill badge', async () => {
    // Arrange
    const user = userEvent.setup();
    const client = createInMemoryCadenceClient({ onboarding_completed: true });
    render(<App client={client} />);
    const systemMenuBtn = await screen.findByTestId('menu-system-btn');

    // Act
    await user.click(systemMenuBtn);
    await user.click(await screen.findByRole('button', { name: 'Settings' }));
    const holidaysTab = await screen.findByRole('tab', { name: 'Holidays' });
    await user.click(holidaysTab);

    const kindSelect = await screen.findByLabelText('Kind');
    const labelInput = screen.getByLabelText('Label');
    const startInput = screen.getByLabelText('Start Date');
    const endInput = screen.getByLabelText('End Date') as HTMLInputElement;
    const addBtn = screen.getByTestId('add-time-off-btn');

    fireEvent.change(startInput, { target: { value: '2026-09-04' } });
    await user.selectOptions(kindSelect, 'half_day_off');
    const endDisabled = endInput.disabled;
    const syncedEndVal = endInput.value;

    await user.type(labelInput, 'Doctor Appointment');
    await user.click(addBtn);

    await screen.findByText('Doctor Appointment');
    const listEl = await screen.findByTestId('time-off-list');
    const listText = listEl.textContent ?? '';

    // Assert
    expect(endDisabled).toBe(true);
    expect(syncedEndVal).toBe('2026-09-04');
    expect(listText).toContain('Half Day Off (50% target)');
    expect(listText).toContain('2026-09-04');
    expect(listText).toContain('Doctor Appointment');
  });

  it('renders and dismisses the Update Available banner when checkForUpdates reports a newer release', async () => {
    // Arrange
    const user = userEvent.setup();
    const baseClient = createInMemoryCadenceClient({ onboarding_completed: true });
    const client = {
      ...baseClient,
      checkForUpdates: async () => ({
        status: 'update_available' as const,
        current_version: '0.3.0',
        latest_version: '0.4.0',
        update_available: true,
        release_url: 'https://github.com/fabioferreccio/cadence/releases/tag/v0.4.0',
        release_notes: 'Manual timecard adjustments, vacation ranges, and Windows NSIS installer fix.',
      }),
    };
    render(<App client={client} />);

    // Act
    const banner = await screen.findByTestId('update-available-banner');
    const bannerText = banner.textContent ?? '';
    const downloadLink = screen.getByRole('link', { name: 'Download Release' });
    const downloadHref = downloadLink.getAttribute('href');
    const dismissBtn = screen.getByRole('button', { name: 'Dismiss' });
    await user.click(dismissBtn);
    const afterDismiss = screen.queryByTestId('update-available-banner');

    // Assert
    expect(bannerText).toContain('v0.4.0');
    expect(bannerText).toContain('Manual timecard adjustments');
    expect(downloadHref).toBe('https://github.com/fabioferreccio/cadence/releases/tag/v0.4.0');
    expect(afterDismiss).toBeNull();
  });
});
