import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../test/render';
import { FollowUpCheckbox } from './FollowUpCheckbox';

afterEach(() => vi.unstubAllGlobals());

describe('FollowUpCheckbox', () => {
  it('shows the new state while saving, and reopens a done follow-up', async () => {
    let answer: () => void = () => {};
    const fetchMock = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          answer = () => resolve(new Response('{"id":5}', { status: 200 }));
        }),
    );
    vi.stubGlobal('fetch', fetchMock);
    renderWithProviders(<FollowUpCheckbox activityId={5} done label="Follow-up done" />);
    const box = screen.getByRole('checkbox', { name: 'Follow-up done' });
    expect(box).toBeChecked();

    await userEvent.click(box);
    await waitFor(() => expect(box).toBeDisabled());
    expect(box).not.toBeChecked();
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/activities/5');
    expect(JSON.parse(String(init.body))).toEqual({ follow_up_done: false });

    answer();
    await waitFor(() => expect(box).toBeEnabled());
  });
});
