import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../App';
import { createInMemoryCadenceClient } from '../api/cadenceClient';

describe('External Calendar Writes (Opt-In), PAT Dev/Messaging & Meeting RSVP', () => {
  it('enables opt-in External Writes on a Google Calendar account and creates an external event', async () => {
    // Arrange
    const user = userEvent.setup();
    const client = createInMemoryCadenceClient({
      onboarding_completed: true,
      accounts: [
        {
          id: 'acc-gcal-1',
          provider: 'google_calendar',
          label: 'Work Google',
          base_url: null,
          auth_status: 'connected',
          is_enabled: true,
          last_synced_at: null,
          write_enabled: false,
        },
      ],
    });
    render(<App client={client} />);

    // Act
    await user.click(await screen.findByTestId('menu-system-btn'));
    await user.click(await screen.findByRole('button', { name: 'Integrations' }));
    const intDialog = await screen.findByRole('dialog', { name: 'Calendar Integrations' });
    const writeSwitch = within(intDialog).getByRole('switch', {
      name: 'External Writes Work Google',
    });
    await user.click(writeSwitch);
    await user.click(within(intDialog).getAllByRole('button', { name: 'Close' })[0]!);

    await user.click(screen.getByRole('button', { name: 'New Event' }));
    const eventDialog = await screen.findByRole('dialog', { name: 'New Local Event' });
    await user.type(within(eventDialog).getByLabelText('Title'), 'External Release Sync');
    await user.selectOptions(within(eventDialog).getByLabelText('Destination'), 'acc-gcal-1');
    await user.click(within(eventDialog).getByRole('button', { name: 'Add Event' }));
    const timelineList = screen.getByTestId('timeline-list');
    const createdMeeting = await within(timelineList).findByText('External Release Sync');
    const updatedAcc = client.getState().accounts.find((a) => a.id === 'acc-gcal-1');
    const createdSlot = client
      .getState()
      .calendar_slots.find((s) => s.title === 'External Release Sync');

    // Assert
    expect(updatedAcc?.write_enabled).toBe(true);
    expect(createdMeeting).toBeInTheDocument();
    expect(createdSlot?.account_id).toBe('acc-gcal-1');
  });

  it('connects a GitLab PAT account in the Dev & Messaging tab and updates ConnectionsCard', async () => {
    // Arrange
    const user = userEvent.setup();
    const client = createInMemoryCadenceClient({ onboarding_completed: true });
    render(<App client={client} />);

    // Act
    await user.click(await screen.findByTestId('connections-dev-row'));
    const intDialog = await screen.findByRole('dialog', { name: 'Calendar Integrations' });
    await user.type(within(intDialog).getByLabelText('Account label'), 'Corp GitLab');
    await user.type(
      within(intDialog).getByLabelText('Base URL (optional)'),
      'https://gitlab.corp.local',
    );
    await user.type(within(intDialog).getByLabelText('Personal Access Token (PAT)'), 'glpat-demo');
    await user.click(within(intDialog).getByRole('button', { name: 'Connect Account' }));
    const devList = await within(intDialog).findByTestId('dev-accounts-list');
    const keychainNote = within(intDialog).getByText(
      /Personal Access Tokens \(PATs\) are stored exclusively in your OS Keychain/i,
    );

    // Assert
    expect(keychainNote).toBeInTheDocument();
    expect(devList).toHaveTextContent('Corp GitLab');
    expect(client.getState().accounts.some((a) => a.provider === 'gitlab' && a.label === 'Corp GitLab')).toBe(
      true,
    );
  });

  it('supports Going ✓ and Decline & Notify RSVP actions on calendar meetings', async () => {
    // Arrange
    const user = userEvent.setup();
    const baseClient = createInMemoryCadenceClient({ onboarding_completed: true });
    const baseState = baseClient.getState();
    const client = createInMemoryCadenceClient({
      onboarding_completed: true,
      accounts: [
        {
          id: 'acc-gcal-rsvp',
          provider: 'google_calendar',
          label: 'Work Google',
          base_url: null,
          auth_status: 'connected',
          is_enabled: true,
          last_synced_at: null,
          write_enabled: true,
        },
      ],
      calendar_slots: [
        {
          id: 'slot-rsvp-1',
          account_id: 'acc-gcal-rsvp',
          external_id: 'ext-rsvp-1',
          title: 'Sprint Review',
          start_at: `${baseState.workday_date}T10:00:00Z`,
          end_at: `${baseState.workday_date}T10:30:00Z`,
          status: 'busy',
          rsvp_status: 'none',
          hidden_locally: false,
        },
      ],
    });
    render(<App client={client} />);

    // Act
    const goingBtn = await screen.findByRole('button', { name: 'Going ✓ Sprint Review' });
    await user.click(goingBtn);
    const acceptedTag = await screen.findByTestId('rsvp-accepted-slot-rsvp-1');
    const declineBtn = screen.getByRole('button', { name: 'Decline & Notify Sprint Review' });
    await user.click(declineBtn);
    const updatedSlot = client.getState().calendar_slots.find((s) => s.id === 'slot-rsvp-1');

    // Assert
    expect(acceptedTag).toHaveTextContent('Going');
    expect(updatedSlot?.rsvp_status).toBe('declined');
    expect(updatedSlot?.hidden_locally).toBe(true);
  });
});
