import { getCollection, type CollectionEntry } from 'astro:content';

export type Post = CollectionEntry<'blog'>;

/** The only fields sorting and filtering need, so tests don't have to build whole posts. */
interface Publishable {
  data: { pubDate: Date; draft: boolean };
}

/** Return posts newest first, leaving out drafts unless asked for. */
export function selectPosts<T extends Publishable>(posts: T[], includeDrafts: boolean): T[] {
  return posts
    .filter((post) => includeDrafts || !post.data.draft)
    .sort((a, b) => b.data.pubDate.getTime() - a.data.pubDate.getTime());
}

/** Load the blog posts. Drafts show up in the dev server but never in a production build. */
export async function getPosts(): Promise<Post[]> {
  return selectPosts(await getCollection('blog'), import.meta.env.DEV);
}
