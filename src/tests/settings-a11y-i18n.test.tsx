import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../App';
import { createInMemoryCadenceClient } from '../api/cadenceClient';
import { detectOsLocale, suggestedCountryForLocale } from '../hooks/useI18n';

describe('Settings, Accessibility, Theme & Decoupled i18n', () => {
  it('switches locale independently without altering country_code', async () => {
    // Arrange
    const user = userEvent.setup();
    const client = createInMemoryCadenceClient({
      onboarding_completed: true,
      settings: {
        ...createInMemoryCadenceClient().getState().settings,
        locale: 'en',
        country_code: 'US',
      },
    });
    render(<App client={client} />);
    const langSelect = await screen.findByLabelText('Language');

    // Act
    await user.selectOptions(langSelect, 'pt-BR');
    const ptHeading = await screen.findByRole('heading', { name: 'Ponto do Dia' });
    const nextSettings = client.getState().settings;

    // Assert
    expect(ptHeading).toBeInTheDocument();
    expect(nextSettings.locale).toBe('pt-BR');
    expect(nextSettings.country_code).toBe('US');
  });

  it('toggles Light mode on document root and body', async () => {
    // Arrange
    const user = userEvent.setup();
    const client = createInMemoryCadenceClient({ onboarding_completed: true });
    render(<App client={client} />);
    const viewMenuBtn = await screen.findByTestId('menu-view-btn');

    // Act
    await user.click(viewMenuBtn);
    await user.click(await screen.findByRole('button', { name: 'Light' }));
    await user.click(viewMenuBtn);
    await screen.findByRole('button', { name: 'Dark' });

    // Assert
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(document.body).toHaveClass('light');
  });

  it('navigates all 5 Settings tabs with accessible roles and saves via Preferences modal', async () => {
    // Arrange
    const user = userEvent.setup();
    const client = createInMemoryCadenceClient({ onboarding_completed: true });
    render(<App client={client} />);
    const systemMenuBtn = await screen.findByTestId('menu-system-btn');

    // Act
    await user.click(systemMenuBtn);
    await user.click(await screen.findByRole('button', { name: 'Settings' }));
    const dialog = await screen.findByRole('dialog', { name: 'Preferences' });
    await user.click(within(dialog).getByRole('tab', { name: 'Wellness & Breaks' }));
    const waterGoalInput = await within(dialog).findByLabelText('Water goal (cups)');
    await user.clear(waterGoalInput);
    await user.type(waterGoalInput, '10');
    const hadHolidaysTab = within(dialog).getByRole('tab', { name: 'Holidays' }).isConnected;
    const hadBackupTab = within(dialog).getByRole('tab', { name: 'Backup & Data' }).isConnected;
    await user.click(within(dialog).getByRole('tab', { name: 'Desktop & Shortcuts' }));
    await user.selectOptions(within(dialog).getByLabelText('Interface language (locale)'), 'es');
    await user.click(within(dialog).getByRole('button', { name: 'Save Preferences' }));
    const esHeading = await screen.findByRole('heading', { name: 'Registro Diario' });

    // Assert
    expect(hadHolidaysTab).toBe(true);
    expect(hadBackupTab).toBe(true);
    expect(esHeading).toBeInTheDocument();
    expect(client.getState().settings.water_goal_cups).toBe(10);
    expect(client.getState().settings.country_code).toBe('BR');
  });

  it('shows expired account Reconnect CTA, real Local AI row, and Dev & Messaging row in ConnectionsCard', async () => {
    // Arrange
    const user = userEvent.setup();
    const client = createInMemoryCadenceClient({
      onboarding_completed: true,
      accounts: [
        {
          id: 'acc-gcal-exp',
          provider: 'google_calendar',
          label: 'Work Google',
          base_url: null,
          auth_status: 'expired',
          is_enabled: true,
          last_synced_at: null,
        },
      ],
    });
    render(<App client={client} />);
    const reconnectBtn = await screen.findByRole('button', { name: 'Reconnect' });

    // Act
    await user.click(reconnectBtn);
    const dialog = await screen.findByRole('dialog', { name: 'Calendar Integrations' });
    const keychainNote = within(dialog).getByText(/OS Keychain/i);
    const localAiRow = screen.getByTestId('connections-local-ai-row');
    const devRow = screen.getByTestId('connections-dev-row');

    // Assert
    expect(keychainNote).toBeInTheDocument();
    expect(localAiRow).toHaveTextContent('Local AI');
    expect(localAiRow).toHaveTextContent('Deterministic Mode');
    expect(devRow).toHaveTextContent('Dev & Messaging');
  });

  it('maps OS locale strings and suggested holiday countries cleanly', () => {
    // Arrange
    const inputs = ['pt-BR', 'pt-PT', 'es-MX', 'it-IT', 'fr-FR'];

    // Act
    const locales = inputs.map((raw) => detectOsLocale(raw));
    const countries = locales.map((loc) => suggestedCountryForLocale(loc));

    // Assert
    expect(locales).toEqual(['pt-BR', 'pt-BR', 'es', 'it', 'en']);
    expect(countries).toEqual(['BR', 'BR', 'ES', 'IT', 'US']);
  });
});
