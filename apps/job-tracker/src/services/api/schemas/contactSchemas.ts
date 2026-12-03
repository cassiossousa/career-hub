import { z } from 'zod';
import type {
  ApplicationContact,
  Contact,
  ContactListPage,
} from '@/services/types/contact';

const contactSchema = z.object({
  id: z.number(),
  name: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  linkedinUrl: z.string().nullable(),
  company: z.string().nullable(),
  role: z.string().nullable(),
  notes: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
}) satisfies z.ZodType<Contact>;

export const contactResponseSchema = contactSchema;

export const contactsResponseSchema = z.object({
  contacts: z.array(contactSchema),
  total: z.number(),
}) satisfies z.ZodType<ContactListPage>;

const applicationContactSchema = z.object({
  applicationId: z.number(),
  contact: contactSchema,
  isPrimary: z.boolean(),
}) satisfies z.ZodType<ApplicationContact>;

export const applicationContactsResponseSchema = z.array(
  applicationContactSchema,
);
