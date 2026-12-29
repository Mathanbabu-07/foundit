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

const phoneRegex = /^[+\d][\d\s\-()]{5,18}\d$/;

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
    contactEmail: z
      .string()
      .trim()
      .toLowerCase()
      .email('Please provide a valid contact email address')
      .max(160, 'Contact email cannot exceed 160 characters')
      .optional()
      .or(z.literal('')),
    contactPhone: z
      .string()
      .trim()
      .max(24, 'Phone number cannot exceed 24 characters')
      .refine((val) => !val || phoneRegex.test(val), {
        message: 'Please provide a valid phone number',
      })
      .optional()
      .or(z.literal('')),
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

export const updateItemSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(2, 'Title must be at least 2 characters')
      .max(120, 'Title cannot exceed 120 characters')
      .optional(),
    category: z
      .string()
      .trim()
      .min(1, 'Category is required')
      .max(60, 'Category cannot exceed 60 characters')
      .optional(),
    description: z
      .string()
      .trim()
      .min(5, 'Description must be at least 5 characters')
      .max(2000, 'Description cannot exceed 2000 characters')
      .optional(),
    location: z
      .string()
      .trim()
      .min(2, 'Location must be at least 2 characters')
      .max(200, 'Location cannot exceed 200 characters')
      .optional(),
    reportedAt: z
      .string()
      .trim()
      .refine((value) => !Number.isNaN(Date.parse(value)), {
        message: 'Please provide a valid date',
      })
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Please provide at least one field to update.',
  });

export const updateItemStatusSchema = z.object({
  status: z.enum(['OPEN', 'CLAIM_PENDING', 'RETURNED'], {
    errorMap: () => ({
      message: 'Status must be OPEN, CLAIM_PENDING, or RETURNED',
    }),
  }),
});

export const listItemsQuerySchema = z.object({
  kind: z.enum(['LOST', 'FOUND']).optional(),
  category: z.string().trim().max(60).optional(),
  status: z.enum(['OPEN', 'CLAIM_PENDING', 'RETURNED']).optional(),
  location: z.string().trim().max(120).optional(),
  search: z.string().trim().max(120).optional(),
  exactTitle: z.string().trim().max(120).optional(),
  dateFrom: z
    .string()
    .trim()
    .refine((v) => !v || !Number.isNaN(Date.parse(v)), {
      message: 'Invalid start date',
    })
    .optional(),
  dateTo: z
    .string()
    .trim()
    .refine((v) => !v || !Number.isNaN(Date.parse(v)), {
      message: 'Invalid end date',
    })
    .optional(),
  sort: z.enum(['newest', 'oldest']).default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});
