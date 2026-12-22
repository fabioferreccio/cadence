import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../App';
import { createInMemoryCadenceClient, type ScheduleBlock, type TimerSnapshot } from '../api/cadenceClient';
import { ActiveTimerStrip } from '../features/ActiveTimerStrip';
import { TimecardCard } from '../features/TimecardCard';
import { useI18n } from '../hooks/useI18n';

describe('v0.5.0 Living Workday, Multi-Day Navigation & Workday Map', () => {
  it('renders non-punitive in-progress pill with progressbar on TimecardCard during active workday', () => {
    // Arrange
    const t = useI18n('en');
    const session = {
      workday_date: '2026-04-15',
      status: 'working' as const,
      clock_in_at: '2026-04-15T09:00:00Z',
      lunch_out_at: null,
      lunch_in_at: null,
      clock_out_at: null,
      target_work_min: 480,
      actual_work_min: 120,
      lunch_delta_min: 0,
      sleep_gap_min: 0,
      balance_min: -360,
      expected_exit_at: '2026-04-15T18:00:00Z',
      lunch_actual_min: 0,
      overtime_authorized_min: 0,
      overtime_exceeds_cap: false,
    };

    // Act
    render(
      <TimecardCard
        session={session}
        lunchAllowanceMin={60}
        locale="en"
        isPending={false}
        isToday
        t={t}
        onPunch={() => {}}
      />,
    );
    const pill = screen.getByTestId('hour-balance-pill');
    const progressBar = screen.getByRole('progressbar', { name: 'Workday progress' });

    // Assert
    expect(pill).toHaveClass('bal-progress');
    expect(pill).toHaveTextContent('In progress · 6h 00m remaining');
    expect(pill).not.toHaveTextContent('Deficit');
    expect(progressBar).toHaveAttribute('aria-valuenow', '25');
  });

  it('localizes ActiveTimerStrip active title, next hint, and up-next blocks in pt-BR', () => {
    // Arrange
    const t = useI18n('pt-BR');
    const timer: TimerSnapshot = {
      state: 'running',
      active_block_id: 'b-water',
      active_block_title: 'Break · Water',
      active_block_type: 'water',
      remaining_sec: 180,
      total_sec: 300,
      next_hint: 'Break · Water + Stretch',
    };
    const upNextBlocks: ScheduleBlock[] = [
      {
        id: 'b-next',
        workday_date: '2026-04-15',
        title: 'Break · Water',
        block_type: 'water',
        task_id: null,
        calendar_slot_id: null,
        start_at: '2026-04-15T10:30:00Z',
        end_at: '2026-04-15T10:35:00Z',
        status: 'planned',
        source: 'deterministic',
      },
    ];

    // Act
    render(
      <ActiveTimerStrip
        timer={timer}
        upNextBlocks={upNextBlocks}
        locale="pt-BR"
        isPending={false}
        t={t}
        onTimerAction={() => {}}
      />,
    );
    const localizedWaterMatches = screen.getAllByText('Pausa · Água');
    const localizedStretchHint = screen.getByText(/Pausa · Água \+ Alongamento/);

    // Assert
    expect(localizedWaterMatches).toHaveLength(2);
    expect(localizedStretchHint).toBeInTheDocument();
    expect(screen.queryByText('Break · Water')).not.toBeInTheDocument();
  });

  it('navigates to previous day on DailyTimeline, disables live punches, and returns to Today', async () => {
    // Arrange
    const user = userEvent.setup();
    const client = createInMemoryCadenceClient({
      onboarding_completed: true,
      workday_date: '2026-04-15',
    });
    render(<App client={client} />);
    const prevBtn = await screen.findByTestId('timeline-prev-day');

    // Act
    await user.click(prevBtn);
    const viewingBanner = await screen.findByTestId('timecard-viewing-date-banner');
    const clockInWhilePast = screen.getByRole('button', { name: 'Clock-In' });
    const wasClockInDisabled = clockInWhilePast.hasAttribute('disabled');
    const todayBtn = await screen.findByTestId('timeline-today-btn');
    await user.click(todayBtn);
    const bannerAfterReturn = screen.queryByTestId('timecard-viewing-date-banner');

    // Assert
    expect(viewingBanner).toHaveTextContent('Viewing 2026-04-14');
    expect(wasClockInDisabled).toBe(true);
    expect(bannerAfterReturn).not.toBeInTheDocument();
  });

  it('opens WorkdayMapModal, updates Journey Start Date, and opens AdjustTimecardModal from a Missing Punch day', async () => {
    // Arrange
    const user = userEvent.setup();
    const client = createInMemoryCadenceClient({
      onboarding_completed: true,
      workday_date: '2026-04-15',
    });
    render(<App client={client} />);
    const openMapBtn = await screen.findByTestId('timecard-workday-map-btn');

    // Act
    await user.click(openMapBtn);
    const mapModal = await screen.findByTestId('workday-map-modal');
    const journeyInput = await screen.findByTestId('journey-start-date-input');
    fireEvent.change(journeyInput, { target: { value: '2026-04-10' } });

    const preTrackingCell = await screen.findByTestId('workday-cell-2026-04-08');
    const preTrackingStatus = preTrackingCell.getAttribute('data-status');

    const missingPunchCell = await screen.findByTestId('workday-cell-2026-04-13');
    const missingPunchStatus = missingPunchCell.getAttribute('data-status');
    await user.click(missingPunchCell);

    const adjustBtn = await screen.findByTestId('workday-map-adjust-day-btn');
    await user.click(adjustBtn);
    const adjustModal = await screen.findByTestId('adjust-timecard-modal');
    const adjustDateInput = screen.getByLabelText('Workday Date') as HTMLInputElement;

    // Assert
    expect(mapModal).toBeDefined();
    expect(preTrackingStatus).toBe('pre_tracking');
    expect(missingPunchStatus).toBe('missing_punch');
    expect(adjustModal).toBeInTheDocument();
    expect(adjustDateInput.value).toBe('2026-04-13');
  });
});
