import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { resume } from '../data/resume';
import { withBase } from '../lib/paths';
import { getPosts } from '../lib/posts';

export async function GET(context: APIContext) {
  const posts = await getPosts();
  return rss({
    title: resume.name,
    description: `Blog posts by ${resume.name}`,
    site: new URL(withBase('/'), context.site).href,
    items: posts.map(({ id, data }) => ({
      title: data.title,
      description: data.description,
      pubDate: data.pubDate,
      categories: data.tags,
      link: withBase(`/blog/${id}/`),
    })),
  });
}
