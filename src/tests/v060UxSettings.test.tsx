import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createInMemoryCadenceClient, defaultSettings, type WorkdaySession } from '../api/cadenceClient';
import { TimecardCard } from '../features/TimecardCard';
import { SettingsModal } from '../features/modals/SettingsModal';
import { CadenceProvider } from '../hooks/CadenceClientContext';
import { en } from '../i18n/en';

describe('v0.6.0 UX: TimecardCard & Sidebar Settings', () => {
  it('renders a calm Scheduled pill instead of red Deficit for future days', () => {
    // Arrange
    const t = en;
    const futureSession: WorkdaySession = {
      workday_date: '2026-12-28',
      status: 'not_started',
      clock_in_at: null,
      lunch_out_at: null,
      lunch_in_at: null,
      clock_out_at: null,
      expected_exit_at: null,
      target_work_min: 504,
      actual_work_min: 0,
      lunch_actual_min: 0,
      lunch_delta_min: 0,
      balance_min: -504,
      overtime_authorized_min: 0,
      overtime_exceeds_cap: false,
      sleep_gap_min: 0,
      adjustment_reason: null,
    };

    // Act
    render(
      <TimecardCard
        session={futureSession}
        lunchAllowanceMin={60}
        locale="en"
        isPending={false}
        isToday={false}
        todayDate="2026-12-23"
        cumulativeBalanceMin={12}
        t={t}
        onPunch={vi.fn()}
      />,
    );
    const pill = screen.getByTestId('hour-balance-pill');
    const cumulative = screen.getByTestId('cumulative-bank-pill');

    // Assert
    expect(pill.className).toContain('bal-scheduled');
    expect(pill.textContent).toContain('Scheduled');
    expect(pill.textContent).toContain('8h 24m');
    expect(pill.textContent).not.toContain('Deficit');
    expect(cumulative.textContent).toContain('Cumulative Bank');
    expect(cumulative.textContent).toContain('+12m');
  });

  it('toggles 7 weekday pills to update workdays_csv and displays unsaved changes badge', () => {
    // Arrange
    const client = createInMemoryCadenceClient();
    const t = en;
    const onSave = vi.fn();

    render(
      <CadenceProvider client={client}>
        <SettingsModal
          open
          initialTab="workday"
          workdayDate="2026-12-23"
          settings={{ ...defaultSettings(), workdays_csv: '1,2,3,4,5' }}
          isPending={false}
          t={t}
          onSave={onSave}
          onClose={vi.fn()}
          onPreviewToast={vi.fn()}
          onPreviewCalmBreak={vi.fn()}
        />
      </CadenceProvider>,
    );

    // Act
    fireEvent.click(screen.getByTestId('workday-pill-6'));
    const unsavedBadge = screen.getByTestId('settings-unsaved-badge');
    const netTargetPill = screen.getByTestId('net-target-summary-pill');
    fireEvent.click(screen.getByRole('button', { name: t.settings.save }));

    // Assert
    expect(unsavedBadge.textContent).toContain('Unsaved changes');
    expect(netTargetPill.textContent).toContain('Net target');
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0]?.[0].workdays_csv).toBe('1,2,3,4,5,6');
  });

  it('switches holiday country immediately from the Holidays tab selector', async () => {
    // Arrange
    const client = createInMemoryCadenceClient();
    const t = en;
    const onSave = vi.fn();

    render(
      <CadenceProvider client={client}>
        <SettingsModal
          open
          initialTab="holidays"
          workdayDate="2026-12-23"
          settings={{ ...defaultSettings(), country_code: 'US' }}
          isPending={false}
          t={t}
          onSave={onSave}
          onClose={vi.fn()}
          onPreviewToast={vi.fn()}
          onPreviewCalmBreak={vi.fn()}
        />
      </CadenceProvider>,
    );

    // Act
    fireEvent.change(screen.getByTestId('holidays-country-select'), {
      target: { value: 'BR' },
    });
    await waitFor(() => {
      if (client.getState().settings.country_code !== 'BR') {
        throw new Error('waiting for country_code update');
      }
    });

    // Assert
    expect(client.getState().settings.country_code).toBe('BR');
    expect(onSave).not.toHaveBeenCalled();
  });

  it('renders and saves Global Shortcuts in the Desktop tab', async () => {
    // Arrange
    const client = createInMemoryCadenceClient();
    const t = en;

    render(
      <CadenceProvider client={client}>
        <SettingsModal
          open
          initialTab="desktop"
          workdayDate="2026-12-23"
          settings={defaultSettings()}
          isPending={false}
          t={t}
          onSave={vi.fn()}
          onClose={vi.fn()}
          onPreviewToast={vi.fn()}
          onPreviewCalmBreak={vi.fn()}
        />
      </CadenceProvider>,
    );

    // Act
    const shortcutsList = await screen.findByTestId('global-shortcuts-list');
    fireEvent.click(screen.getByTestId('save-shortcuts-btn'));
    const feedback = await waitFor(() => screen.getByTestId('shortcuts-feedback'));

    // Assert
    expect(shortcutsList.children.length).toBeGreaterThan(0);
    expect(feedback.textContent).toContain(t.settings.shortcuts.savedMsg);
  });
});
