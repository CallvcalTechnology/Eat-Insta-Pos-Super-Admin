// What a failed request is allowed to say to a person (the websites' security
// review, finding 8).
//
// `describeError` used to return `ApiError.message` for every failure. For a
// 5xx that is the SERVER's sentence, and pos-backend replaces a 5xx message
// with its own only when NODE_ENV=production (src/http/middleware.ts) — so
// against a staging or a local server an error card could carry the
// exception's own text.

import { describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api/client';
import { SOMETHING_WENT_WRONG, describeError, formErrors } from '@/lib/describe-error';

const err = (status: number, message: string, serverMessage: string | null = message) =>
  new ApiError('INTERNAL', message, status, undefined, serverMessage);

describe('describeError', () => {
  it('never shows a 5xx sentence, whoever wrote it', () => {
    expect(describeError(err(500, 'TypeError: cannot read totalMinor of undefined'))).toBe(SOMETHING_WENT_WRONG);
    expect(describeError(err(502, 'upstream connect error to 10.0.3.14:5432'))).toBe(SOMETHING_WENT_WRONG);
    expect(describeError(err(503, 'Something went wrong'))).toBe(SOMETHING_WENT_WRONG);
    // Including the one a production pos-backend would have replaced itself.
    expect(describeError(err(500, 'select * from "DsInvoice" where "tenantId" = $1'))).not.toContain('DsInvoice');
  });

  it('shows a 4xx as it came: that range is worded for a person', () => {
    expect(describeError(err(404, 'Restaurant not found'))).toBe('Restaurant not found');
    expect(describeError(err(403, 'You cannot see this store’s reports'))).toBe('You cannot see this store’s reports');
    expect(describeError(err(429, 'Too many tries. Try again in a minute.'))).toBe('Too many tries. Try again in a minute.');
  });

  it('shows a failure with no answer at all, because that sentence is ours', () => {
    expect(describeError(new ApiError('NETWORK', 'Could not reach the server. Check your connection.', 0))).toBe(
      'Could not reach the server. Check your connection.',
    );
  });

  it('falls back for anything it cannot place, with the caller’s own words when given', () => {
    expect(describeError(new Error('boom'))).toBe(SOMETHING_WENT_WRONG);
    expect(describeError('a string')).toBe(SOMETHING_WENT_WRONG);
    expect(describeError(undefined)).toBe(SOMETHING_WENT_WRONG);
    expect(describeError(err(500, 'stack trace'), 'Google sign-in failed. Please try again.')).toBe(
      'Google sign-in failed. Please try again.',
    );
    expect(describeError(err(404, 'No such install'), 'Could not load it.')).toBe('No such install');
  });

  it('formErrors still puts the server’s field messages on their fields, and no 5xx text anywhere', () => {
    const e = new ApiError('VALIDATION_FAILED', 'Invalid', 422, { fields: { label: ['Too long'] } }, 'Invalid');
    expect(formErrors(e, 'Could not save.')).toEqual({ fields: { label: 'Too long' }, message: null });
    const named = new ApiError('CONFLICT', 'Taken', 409, { field: 'label' }, 'That label is taken.');
    expect(formErrors(named, 'Could not save.')).toEqual({ fields: { label: 'That label is taken.' }, message: null });
    // A 5xx reaches neither a field nor the form.
    const crash = new ApiError('INTERNAL', 'duplicate key value violates "ActivationKey_label_key"', 500, { field: 'label' }, 'duplicate key value');
    expect(formErrors(crash, 'Could not make the key. Please try again.')).toEqual({
      fields: {},
      message: 'Could not make the key. Please try again.',
    });
  });
});
