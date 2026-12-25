import { z } from 'zod';

export const PageItemSchema = z.object({
  slug: z
    .string()
    .min(1)
    .max(64)
    .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric or hyphens'),
  dirName: z.string().min(1).max(80),
  title: z.string().min(1).max(80),
  updatedAt: z.string().min(1),
  sizeKo: z.number().nonnegative(),
  html: z.string(),
});

export const SiteContentSchema = z.object({
  siteTitle: z.string().min(1).max(120),
  serverSignature: z.string().min(1).max(180),
  pages: z.array(PageItemSchema).min(1),
});

export const LoginPayloadSchema = z.object({
  password: z.string().min(1),
});

export const UploadPayloadSchema = z.object({
  filename: z.string().min(1).max(160),
  contentType: z.enum([
    'image/png',
    'image/jpeg',
    'image/gif',
    'image/webp',
    'image/svg+xml',
  ]),
  base64: z.string().min(1),
});

export type PageItem = z.infer<typeof PageItemSchema>;
export type SiteContent = z.infer<typeof SiteContentSchema>;
export type UploadPayload = z.infer<typeof UploadPayloadSchema>;

/** Compute French Apache-style file size in Ko (minimum 1 Ko). */
export function computeSizeKo(html: string): number {
  const bytes = new TextEncoder().encode(html).length;
  return Math.max(1, Math.ceil(bytes / 1024));
}

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

/** Format ISO date string into classic Apache listing date: "25-Dec-2026 19:30". */
export function formatApacheDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const dd = String(date.getDate()).padStart(2, '0');
  const mmm = MONTHS[date.getMonth()];
  const yyyy = date.getFullYear();
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${dd}-${mmm}-${yyyy} ${hh}:${mm}`;
}
