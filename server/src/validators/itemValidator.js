import { z } from 'zod';

export const ITEM_CATEGORIES = [
  'Electronics',
  'Bags & Wallets',
  'Keys',
  'ID & Documents',
  'Clothing',
  'Accessories',
  'Books & Notes',
  'Water Bottles',
  'Other',
];

export const createItemSchema = z
  .object({
    kind: z.enum(['LOST', 'FOUND'], {
      errorMap: () => ({ message: 'Item type must be LOST or FOUND' }),
    }),
    title: z
      .string({ required_error: 'Title is required' })
      .trim()
      .min(2, 'Title must be at least 2 characters')
      .max(120, 'Title cannot exceed 120 characters'),
    category: z
      .string({ required_error: 'Category is required' })
      .trim()
      .min(1, 'Category is required')
      .max(60, 'Category cannot exceed 60 characters'),
    description: z
      .string({ required_error: 'Description is required' })
      .trim()
      .min(5, 'Description must be at least 5 characters')
      .max(2000, 'Description cannot exceed 2000 characters'),
    location: z
      .string({ required_error: 'Location is required' })
      .trim()
      .min(2, 'Location must be at least 2 characters')
      .max(200, 'Location cannot exceed 200 characters'),
    reportedAt: z
      .string({ required_error: 'Reported date is required' })
      .trim()
      .min(1, 'Reported date is required')
      .refine((value) => !Number.isNaN(Date.parse(value)), {
        message: 'Please provide a valid date',
      }),
    privateDetail: z
      .string()
      .trim()
      .max(500, 'Private identifying detail cannot exceed 500 characters')
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (
      data.kind === 'FOUND' &&
      (!data.privateDetail || data.privateDetail.trim().length < 3)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['privateDetail'],
        message:
          'A private identifying detail (at least 3 characters) is required for found items.',
      });
    }
  });

export const updateItemStatusSchema = z.object({
  status: z.enum(['OPEN', 'RETURNED'], {
    errorMap: () => ({ message: 'Status must be OPEN or RETURNED' }),
  }),
});

export const listItemsQuerySchema = z.object({
  kind: z.enum(['LOST', 'FOUND']).optional(),
  category: z.string().trim().max(60).optional(),
  status: z.enum(['OPEN', 'RETURNED']).optional(),
  location: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});
