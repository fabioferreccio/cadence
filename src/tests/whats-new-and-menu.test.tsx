import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../App';
import { createInMemoryCadenceClient } from '../api/cadenceClient';
import { extractChangelogSection } from '../features/modals/WhatsNewModal';

describe('WhatsNewModal & Desktop Menu Bar', () => {
  it('opens WhatsNewModal with current version changelog when clicking the version badge', async () => {
    // Arrange
    const user = userEvent.setup();
    const client = createInMemoryCadenceClient({ onboarding_completed: true });
    render(<App client={client} />);
    const versionBtn = await screen.findByTestId('version-badge-btn');

    // Act
    await user.click(versionBtn);
    const modal = await screen.findByTestId('whats-new-modal');
    const modalText = modal.textContent ?? '';

    // Assert
    expect(modal).toBeInTheDocument();
    expect(modalText).toContain(`v${client.getState().metrics.app_version}`);
    expect(extractChangelogSection('0.6.1')).toContain('0.6.1');
  });

  it('opens WhatsNewModal with release notes from the update banner', async () => {
    // Arrange
    const user = userEvent.setup();
    const client = createInMemoryCadenceClient({ onboarding_completed: true });
    client.checkForUpdates = async () => ({
      status: 'update_available',
      current_version: '0.6.1',
      latest_version: '0.7.0',
      update_available: true,
      release_url: 'https://github.com/fabioferreccio/cadence/releases/tag/v0.7.0',
      release_notes: '## [0.7.0]\n- Brand new desktop polish',
      checked_at: '2026-12-23T10:00:00Z',
    });
    render(<App client={client} />);
    const viewNotesBtn = await screen.findByTestId('update-view-notes-btn');

    // Act
    await user.click(viewNotesBtn);
    const modal = await screen.findByTestId('whats-new-modal');
    const downloadLink = within(modal).getByRole('link', { name: /Download Release/i });

    // Assert
    expect(modal).toHaveTextContent('v0.7.0');
    expect(modal).toHaveTextContent('Brand new desktop polish');
    expect(downloadLink).toHaveAttribute(
      'href',
      'https://github.com/fabioferreccio/cadence/releases/tag/v0.7.0',
    );
  });
});
