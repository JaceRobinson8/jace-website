import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { afterEach, expect, test, vi } from 'vitest';
import PostList from '../src/components/PostList.astro';

// `vi.stubEnv` is like pytest's `monkeypatch.setenv`, but needs undoing by hand.
afterEach(() => {
  vi.unstubAllEnvs();
});

async function renderPosts(posts: unknown[]): Promise<string> {
  const container = await AstroContainer.create();
  return container.renderToString(PostList, { props: { posts } });
}

test('links each post under the base path', async () => {
  vi.stubEnv('BASE_URL', '/jace-website');
  const html = await renderPosts([
    {
      id: 'my-post',
      data: {
        title: 'My post',
        description: 'About something',
        pubDate: new Date('2026-12-26'),
        tags: [],
        draft: false,
      },
    },
  ]);
  expect(html).toContain('href="/jace-website/blog/my-post/"');
  expect(html).toContain('My post');
  expect(html).toContain('December 26, 2026');
});

test('says so when there are no posts', async () => {
  expect(await renderPosts([])).toContain('No posts yet.');
});
