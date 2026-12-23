import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../App';
import { createInMemoryCadenceClient } from '../api/cadenceClient';

function createJsonFile(name: string, content: string): File {
  const file = new File([content], name, { type: 'application/json' });
  if (typeof file.text !== 'function') {
    Object.defineProperty(file, 'text', {
      value: async () => content,
    });
  }
  return file;
}

describe('Backup & Data and Holidays Management', () => {
  it('exports a sanitized backup bundle with zero token/secret keys', async () => {
    // Arrange
    const client = createInMemoryCadenceClient({
      onboarding_completed: true,
      workday_date: '2026-12-21',
    });

    // Act
    const payload = await client.exportBackup('full');
    const parsed = JSON.parse(payload.content) as Record<string, unknown>;
    const rawLower = payload.content.toLowerCase();

    // Assert
    expect(payload.filename).toBe('cadence-full-2026-12-21.json');
    expect(parsed.schema_version).toBe('1.0');
    expect(parsed.app).toBe('cadence');
    expect(rawLower).not.toContain('refresh_token');
    expect(rawLower).not.toContain('access_token');
    expect(rawLower).not.toContain('client_secret');
    expect('tokens' in parsed).toBe(false);
    expect('secrets' in parsed).toBe(false);
  });

  it('imports backups in Merge and Replace modes and rejects malformed or token-bearing JSON', async () => {
    // Arrange
    const user = userEvent.setup();
    const client = createInMemoryCadenceClient({
      onboarding_completed: true,
      workday_date: '2026-12-21',
    });
    render(<App client={client} />);
    await user.click(await screen.findByTestId('menu-system-btn'));
    const settingsBtn = await screen.findByRole('button', { name: 'Settings' });
    await user.click(settingsBtn);
    const dialog = await screen.findByRole('dialog', { name: 'Preferences' });
    await user.click(within(dialog).getByRole('tab', { name: 'Backup & Data' }));
    const fileInput = within(dialog).getByTestId('backup-file-input');

    const badSecretBundle = createJsonFile(
      'secret.json',
      JSON.stringify({
        schema_version: '1.0',
        app: 'cadence',
        refresh_token: 'super-secret',
        workday_settings: { water_goal_cups: 12 },
      }),
    );
    const badJsonFile = createJsonFile('broken.json', '{not-valid-json');
    const mergeBundle = createJsonFile(
      'merge.json',
      JSON.stringify({
        schema_version: '1.0',
        app: 'cadence',
        workday_settings: { water_goal_cups: 11 },
        holidays: [
          {
            date: '2026-07-09',
            country_code: 'BR',
            scope: 'state',
            name: 'Revolução SP',
            source: 'manual',
          },
        ],
      }),
    );
    const replaceBundle = createJsonFile(
      'replace.json',
      JSON.stringify({
        schema_version: '1.0',
        app: 'cadence',
        holidays: [
          {
            date: '2026-12-21',
            country_code: 'BR',
            scope: 'custom',
            name: 'Company Rest Day',
            source: 'manual',
          },
        ],
      }),
    );

    // Act
    fireEvent.change(fileInput, { target: { files: [badSecretBundle] } });
    const secretError = (await within(dialog).findByTestId('backup-feedback')).textContent;

    fireEvent.change(fileInput, { target: { files: [badJsonFile] } });
    await waitFor(() => {
      if (!within(dialog).getByTestId('backup-feedback').textContent?.includes('Invalid JSON')) {
        throw new Error('Waiting for invalid json error');
      }
    });
    const invalidJsonError = within(dialog).getByTestId('backup-feedback').textContent;

    fireEvent.change(fileInput, { target: { files: [mergeBundle] } });
    await waitFor(() => {
      if (client.getState().settings.water_goal_cups !== 11) {
        throw new Error('Waiting for merge import');
      }
    });
    const mergedHolidays = await client.listHolidays(2026, 'BR');

    await user.selectOptions(within(dialog).getByLabelText('Import Mode'), 'replace');
    fireEvent.change(fileInput, { target: { files: [replaceBundle] } });
    await waitFor(() => {
      if (!client.getState().is_holiday_today) {
        throw new Error('Waiting for replace import');
      }
    });
    const replacedHolidays = await client.listHolidays(2026, 'BR');

    // Assert
    expect(secretError).toMatch(/forbidden secret/i);
    expect(invalidJsonError).toMatch(/Invalid JSON/i);
    expect(mergedHolidays.some((h) => h.name === 'Natal')).toBe(true);
    expect(mergedHolidays.some((h) => h.name === 'Revolução SP')).toBe(true);
    expect(replacedHolidays).toHaveLength(1);
    expect(replacedHolidays[0]?.name).toBe('Company Rest Day');
    expect(client.getState().today_holiday_name).toBe('Company Rest Day');
  });

  it('syncs holidays, adds and deletes custom holiday, and displays alert-suppression banner on holiday', async () => {
    // Arrange
    const user = userEvent.setup();
    const client = createInMemoryCadenceClient({
      onboarding_completed: true,
      workday_date: '2026-12-21',
    });
    render(<App client={client} />);
    const systemMenuBtn = await screen.findByTestId('menu-system-btn');

    // Act
    await user.click(systemMenuBtn);
    await user.click(await screen.findByRole('button', { name: 'Settings' }));
    const dialog = await screen.findByRole('dialog', { name: 'Preferences' });
    await user.click(within(dialog).getByRole('tab', { name: 'Holidays' }));
    await user.click(within(dialog).getByRole('button', { name: 'Sync BrasilAPI / Nager.Date' }));
    const syncedItem = await within(dialog).findByText('Tiradentes');

    const dateInput = within(dialog).getByLabelText('Holiday Date');
    const nameInput = within(dialog).getByLabelText('Holiday Name');
    const scopeSelect = within(dialog).getByLabelText('Scope');
    await user.clear(dateInput);
    await user.type(dateInput, '2026-12-21');
    await user.type(nameInput, 'Local Founder Day');
    await user.selectOptions(scopeSelect, 'municipal');
    await user.click(within(dialog).getByRole('button', { name: 'Add Holiday' }));
    await within(dialog).findByText('Local Founder Day');
    const bannerWhileHoliday = await screen.findByTestId('holiday-banner');
    const bannerText = bannerWhileHoliday.textContent;

    await user.click(within(dialog).getByRole('button', { name: 'Delete Local Founder Day' }));
    await waitFor(() => {
      if (within(dialog).queryByText('Local Founder Day') !== null) {
        throw new Error('Waiting for holiday delete');
      }
    });

    // Assert
    expect(syncedItem).toBeInTheDocument();
    expect(bannerText).toContain('Local Founder Day');
    expect(bannerText).toMatch(/suppressed/i);
    expect(within(dialog).queryByText('Local Founder Day')).not.toBeInTheDocument();
    expect(client.getState().is_holiday_today).toBe(false);
  });
});
