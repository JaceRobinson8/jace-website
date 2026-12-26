import { describe, expect, test } from 'vitest';
import { selectPosts } from '../src/lib/posts';

function makePost(id: string, pubDate: string, draft = false) {
  return { id, data: { pubDate: new Date(pubDate), draft } };
}

describe('selectPosts', () => {
  const posts = [
    makePost('old', '2025-01-01'),
    makePost('draft', '2026-06-01', true),
    makePost('new', '2026-12-01'),
  ];

  test('sorts newest first and hides drafts', () => {
    expect(selectPosts(posts, false).map((post) => post.id)).toEqual(['new', 'old']);
  });

  test('can include drafts', () => {
    expect(selectPosts(posts, true).map((post) => post.id)).toEqual(['new', 'draft', 'old']);
  });

  test('does not reorder the list it was given', () => {
    selectPosts(posts, true);
    expect(posts.map((post) => post.id)).toEqual(['old', 'draft', 'new']);
  });
});
