import { describe, expect, it } from 'vitest';
import { ApiError } from '../api/client';
import { createQueryClient } from './queryClient';

const retry = () => {
  const option = createQueryClient().getDefaultOptions().queries!.retry as (
    failureCount: number,
    error: unknown,
  ) => boolean;
  return option;
};

describe('createQueryClient', () => {
  it('retries a failed load once, unless the server said the request was wrong', () => {
    expect(retry()(0, new ApiError(500, 'Boom.'))).toBe(true);
    expect(retry()(1, new ApiError(500, 'Boom.'))).toBe(false);
    expect(retry()(0, new ApiError(0, 'Offline.'))).toBe(true);
    expect(retry()(0, new Error('Anything else'))).toBe(true);
    expect(retry()(0, new ApiError(404, 'Deal not found.'))).toBe(false);
    expect(retry()(0, new ApiError(422, 'Invalid.'))).toBe(false);
  });
});
