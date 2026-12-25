import { describe, expect, test } from 'bun:test';
import { formatCents, formatCentsForInput, parsePriceToCents } from '../../src/domain/money';

describe('money parsing & formatting', () => {
  test('parses French and dot decimal formats into exact integer cents', () => {
    expect(parsePriceToCents('2')).toBe(200);
    expect(parsePriceToCents('2,5')).toBe(250);
    expect(parsePriceToCents('2,50')).toBe(250);
    expect(parsePriceToCents('2.50')).toBe(250);
    expect(parsePriceToCents('0')).toBe(0);
    expect(parsePriceToCents('0,00')).toBe(0);
    expect(parsePriceToCents(',50')).toBe(50);
    expect(parsePriceToCents('19,99 €')).toBe(1999);
    expect(parsePriceToCents(' 13,00 ')).toBe(1300);
  });

  test('supports signed negative prices (e.g. retour consigne)', () => {
    expect(parsePriceToCents('-1')).toBe(-100);
    expect(parsePriceToCents('-1,00')).toBe(-100);
    expect(parsePriceToCents('-0,5')).toBe(-50);
    expect(parsePriceToCents('−2,50 €')).toBe(-250);
    expect(parsePriceToCents('-0')).toBe(0);
    expect(Object.is(parsePriceToCents('-0'), -0)).toBe(false);
  });

  test('rejects malformed or over-precise strings', () => {
    expect(parsePriceToCents('')).toBeNull();
    expect(parsePriceToCents('   ')).toBeNull();
    expect(parsePriceToCents('abc')).toBeNull();
    expect(parsePriceToCents('1,234')).toBeNull();
    expect(parsePriceToCents('1.2.3')).toBeNull();
    expect(parsePriceToCents('--1')).toBeNull();
    expect(parsePriceToCents('10000,00')).toBeNull();
  });

  test('formats cents cleanly for fr-FR display and editable input', () => {
    expect(formatCents(3300).replace(/\u00A0|\u202F/g, ' ')).toBe('33,00 €');
    expect(formatCents(-100).replace(/\u00A0|\u202F/g, ' ')).toBe('-1,00 €');
    expect(formatCentsForInput(250)).toBe('2,50');
    expect(formatCentsForInput(-100)).toBe('-1,00');
    expect(formatCentsForInput(5)).toBe('0,05');
  });
});
