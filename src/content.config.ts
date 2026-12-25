import { defineCollection } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { z } from 'astro/zod';

const projects = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    url: z.string().optional(),
    release: z.string().optional(),
    repo: z.string().optional(),
    tags: z.array(z.string()),
    featured: z.boolean().default(false),
    date: z.date(),
  }),
});

const experiments = defineCollection({
  loader: file('./src/content/experiments/experiments.json'),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    url: z.string(),
    date: z.iso.date().pipe(z.coerce.date()),
  }),
});

const experiences = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/experiences' }),
  schema: ({ image }) =>
    z.object({
      company: z.string(),
      position: z.string(),
      startDate: z.date(),
      endDate: z.date().optional(),
      image: image(),
      skills: z.array(z.string()).optional(),
    }),
});

const blogs = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/blogs' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    date: z.date(),
    tags: z.array(z.string()).optional(),
  }),
});

const games = defineCollection({
  loader: file('./src/content/games/games.json', {
    parser: (text) => {
      const entries: Record<string, unknown>[] = JSON.parse(text);
      return entries.map((entry, order) => ({ ...entry, order }));
    },
  }),
  schema: z.object({
    name: z.string(),
    url: z.string(),
    description: z.string(),
    order: z.number().int().nonnegative(),
  }),
});

export const collections = { projects, experiences, blogs, games, experiments };
