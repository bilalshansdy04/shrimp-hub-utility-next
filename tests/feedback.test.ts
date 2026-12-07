import { describe, expect, it } from 'vitest';
import { generateUniqueFunnyName } from '@/lib/feedback/names';
import {
  formatFeedbackIssueBody,
  formatReplyCommentBody,
  parseFeedbackIssueBody,
  parseReplyCommentBody,
} from '@/lib/feedback/store';

describe('Feedback unique funny name generator', () => {
  it('generates unique names that never collide with existing names', () => {
    const generated = new Set<string>();
    for (let i = 0; i < 60; i++) {
      const name = generateUniqueFunnyName(generated);
      expect(generated.has(name)).toBe(false);
      expect(name).toMatch(/#\d{4}$/);
      generated.add(name);
    }
  });
});

describe('Feedback GitHub Issues metadata encoding', () => {
  it('round-trips anonymous feedback metadata cleanly', () => {
    const body = formatFeedbackIssueBody('Teddy Bear Santai #4821', 'fitur', 'Tambahkan mode gelap ya!');
    const parsed = parseFeedbackIssueBody(body, 'Fallback');
    expect(parsed.author).toBe('Teddy Bear Santai #4821');
    expect(parsed.category).toBe('fitur');
    expect(parsed.message).toBe('Tambahkan mode gelap ya!');
  });

  it('distinguishes anonymous replies from direct GitHub owner replies', () => {
    const anonBody = formatReplyCommentBody('Udang Ceria #7319', 'Setuju banget!');
    const parsedAnon = parseReplyCommentBody(anonBody, 'bilalshansdy04');
    expect(parsedAnon.isAdmin).toBe(false);
    expect(parsedAnon.author).toBe('Udang Ceria #7319');
    expect(parsedAnon.message).toBe('Setuju banget!');

    const adminParsed = parseReplyCommentBody('Siap, segera dikerjakan!', 'bilalshansdy04');
    expect(adminParsed.isAdmin).toBe(true);
    expect(adminParsed.author).toContain('Pemilik ShrimpHub');
    expect(adminParsed.message).toBe('Siap, segera dikerjakan!');
  });
});
