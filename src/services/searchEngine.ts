/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import Fuse, { IFuseOptions } from 'fuse.js';
import { Book, Chapter } from './db';

const BOOK_FUSE_OPTIONS: IFuseOptions<Book> = {
  keys: [
    { name: 'title', weight: 0.4 },
    { name: 'authorName', weight: 0.25 },
    { name: 'tags', weight: 0.2 },
    { name: 'synopsis', weight: 0.15 },
  ],
  threshold: 0.38, // Balance between typo tolerance and precision
  ignoreLocation: true,
  includeScore: true,
  includeMatches: true,
  minMatchCharLength: 1,
};

const CHAPTER_FUSE_OPTIONS: IFuseOptions<Chapter> = {
  keys: [
    { name: 'title', weight: 0.6 },
    { name: 'content', weight: 0.4 },
  ],
  threshold: 0.4,
  ignoreLocation: true,
  includeScore: true,
  minMatchCharLength: 2,
};

/**
 * Searches a list of books with Fuse.js fuzzy engine
 */
export function searchBooksWithFuse(books: Book[], query: string): Book[] {
  const trimmed = query.trim();
  if (!trimmed) return books;

  const fuse = new Fuse(books, BOOK_FUSE_OPTIONS);
  const results = fuse.search(trimmed);
  return results.map((r) => r.item);
}

/**
 * Detailed book search returning scores and highlighted matches
 */
export function searchBooksDetailed(books: Book[], query: string) {
  const trimmed = query.trim();
  if (!trimmed) {
    return books.map((b) => ({ item: b, score: 0 }));
  }

  const fuse = new Fuse(books, BOOK_FUSE_OPTIONS);
  return fuse.search(trimmed);
}

/**
 * Searches chapters within a novel
 */
export function searchChaptersWithFuse(chapters: Chapter[], query: string): Chapter[] {
  const trimmed = query.trim();
  if (!trimmed) return chapters;

  const fuse = new Fuse(chapters, CHAPTER_FUSE_OPTIONS);
  const results = fuse.search(trimmed);
  return results.map((r) => r.item);
}
