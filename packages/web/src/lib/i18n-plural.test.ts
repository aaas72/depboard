import { describe, expect, it } from 'vitest';
import { pickPluralForm, t } from './i18n.js';

describe('pickPluralForm fallbacks', () => {
  it('falls back to "other" when the locale needs a category the message does not spell out', () => {
    // Arabic 3 is "few"; the message only has one/other.
    expect(pickPluralForm('one: {n} update|other: {n} updates', 3, 'ar')).toBe('{n} updates');
  });

  it('falls back to the first keyed form when there is no "other" either', () => {
    expect(pickPluralForm('one: {n} update|two: {n} updates (a pair)', 5, 'ar')).toBe('{n} update');
  });

  it('does not mistake a colon inside the text for a plural category', () => {
    const message = 'Note: {n} update|Note: {n} updates';
    expect(pickPluralForm(message, 1)).toBe('Note: {n} update');
    expect(pickPluralForm(message, 2)).toBe('Note: {n} updates');
  });

  it('accepts spaces around the category name', () => {
    expect(pickPluralForm('  one :{n} update| other : {n} updates', 2)).toBe('{n} updates');
  });

  it('returns a single-form message as it is, whatever the count', () => {
    expect(pickPluralForm('Rescan', 0)).toBe('Rescan');
    expect(pickPluralForm('Rescan', 1)).toBe('Rescan');
    expect(pickPluralForm('Rescan', 7, 'ar')).toBe('Rescan');
  });

  it('uses the English rule for plain two-part messages in other locales', () => {
    // Arabic 0 is "zero" and 2 is "two": not "one", so both take the second part.
    expect(pickPluralForm('{n} update|{n} updates', 0, 'ar')).toBe('{n} updates');
    expect(pickPluralForm('{n} update|{n} updates', 1, 'ar')).toBe('{n} update');
    expect(pickPluralForm('{n} update|{n} updates', 2, 'ar')).toBe('{n} updates');
  });
});

describe('t without a numeric count', () => {
  it('takes the plural form when n is given as text', () => {
    expect(t('activity.count', { n: 'several' })).toBe('several updates');
  });

  it('takes the first form when no n is given', () => {
    expect(t('activity.count')).toBe('{n} update');
  });
});
