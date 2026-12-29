import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { MembersSidebar } from './MembersSidebar';

vi.mock('@/features/auth/hooks/useAuth', () => ({
  useSession: () => ({ user: { id: 'bob' } }),
}));
afterEach(cleanup);

const team = {
  id: 'team',
  name: 'Example',
  invite_code: 'ABC123',
  created_by: 'owner',
  members: [
    { id: 'dan', display_name: 'Dan' },
    { id: 'cara', display_name: 'Cara' },
    { id: 'bob', display_name: 'bob' },
    { id: 'amy', display_name: 'Amy' },
    { id: 'owner', display_name: 'Zoe' },
  ],
};

function names() {
  return screen
    .getAllByRole('listitem')
    .map(
      row =>
        within(row).getByText(/./, { ignore: '[aria-hidden]' }).textContent,
    );
}

it('pins the creator and alphabetizes each presence group as connections change', () => {
  const { rerender } = render(
    <MembersSidebar team={team} online={new Set(['bob', 'cara'])} />,
  );
  expect(names()).toEqual(['Zoe', 'bob (You)', 'Cara', 'Amy', 'Dan']);
  rerender(
    <MembersSidebar team={team} online={new Set(['owner', 'dan', 'bob'])} />,
  );
  expect(names()).toEqual(['Zoe', 'bob (You)', 'Dan', 'Amy', 'Cara']);
  rerender(<MembersSidebar team={team} />);
  expect(names()).toEqual(['Zoe', 'Amy', 'bob (You)', 'Cara', 'Dan']);
});
