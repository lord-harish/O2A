import { z } from 'zod';

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
const PHONE_REGEX = /^[\d\s+\-()]{10,20}$/;

export const VALID_UNITS = ['kg', 'g', 'L', 'ml', 'piece', 'packet', 'carton'] as const;

export const loginSchema = z.object({
  email: z.string().trim().min(1, 'Email is required').email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100),
    email: z.string().trim().min(1, 'Email is required').email('Enter a valid email address'),
    phone: z
      .string()
      .trim()
      .optional()
      .or(z.literal(''))
      .refine((val) => !val || PHONE_REGEX.test(val), 'Enter a valid phone number (at least 10 digits)'),
    password: z.string().min(6, 'Password must be at least 6 characters'),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const customerSchema = z.object({
  customer_code: z.string().trim().min(1, 'Customer code is required').max(20),
  name: z.string().trim().min(1, 'Customer name is required').max(200),
  type: z.enum(['RETAILER', 'DISTRIBUTOR'], {
    errorMap: () => ({ message: 'Customer type must be Retailer or Distributor' }),
  }),
  phone: z
    .string()
    .trim()
    .optional()
    .or(z.literal(''))
    .refine((val) => !val || PHONE_REGEX.test(val), 'Enter a valid phone number (at least 10 digits)'),
  email: z.string().trim().email('Invalid email').optional().or(z.literal('')),
  address: z.string().trim().optional().or(z.literal('')),
  city: z.string().trim().optional().or(z.literal('')),
  state: z.string().trim().optional().or(z.literal('')),
  pincode: z
    .string()
    .trim()
    .optional()
    .or(z.literal(''))
    .refine((val) => !val || /^\d{6}$/.test(val), 'Pincode must be 6 digits'),
  gstin: z
    .string()
    .trim()
    .optional()
    .or(z.literal(''))
    .refine((val) => !val || GSTIN_REGEX.test(val.toUpperCase()), 'Invalid 15-character GSTIN format'),
});

export const productSchema = z.object({
  product_code: z.string().trim().min(1, 'Product code is required').max(20),
  name: z.string().trim().min(1, 'Product name is required').max(200),
  description: z.string().trim().optional().or(z.literal('')),
  category: z.string().trim().optional().or(z.literal('')),
  pack_size_value: z.coerce.number().positive('Pack size value must be positive').optional().nullable(),
  pack_size_unit: z.string().trim().optional().or(z.literal('')),
  selling_price: z.coerce.number().positive('Selling price must be greater than 0'),
  gst_rate: z.coerce.number().min(0, 'GST rate must be 0 or higher').max(100, 'GST rate cannot exceed 100%'),
  hsn_code: z.string().trim().optional().or(z.literal('')),
});

export const rawMaterialSchema = z.object({
  material_code: z.string().trim().min(1, 'Material code is required').max(20),
  name: z.string().trim().min(1, 'Material name is required').max(200),
  description: z.string().trim().optional().or(z.literal('')),
  category: z.string().trim().optional().or(z.literal('')),
  base_unit: z.enum(VALID_UNITS, {
    errorMap: () => ({ message: 'Select a valid unit' }),
  }),
  reorder_level: z.coerce.number().min(0, 'Reorder level cannot be negative'),
});

export const packagingMaterialSchema = z.object({
  material_code: z.string().trim().min(1, 'Material code is required').max(20),
  name: z.string().trim().min(1, 'Material name is required').max(200),
  description: z.string().trim().optional().or(z.literal('')),
  base_unit: z.enum(VALID_UNITS, {
    errorMap: () => ({ message: 'Select a valid unit' }),
  }),
  reorder_level: z.coerce.number().min(0, 'Reorder level cannot be negative'),
});

export const supplierSchema = z.object({
  supplier_code: z.string().trim().min(1, 'Supplier code is required').max(20),
  name: z.string().trim().min(1, 'Supplier name is required').max(200),
  phone: z
    .string()
    .trim()
    .optional()
    .or(z.literal(''))
    .refine((val) => !val || PHONE_REGEX.test(val), 'Enter a valid phone number'),
  email: z.string().trim().email('Invalid email').optional().or(z.literal('')),
  address: z.string().trim().optional().or(z.literal('')),
  city: z.string().trim().optional().or(z.literal('')),
  state: z.string().trim().optional().or(z.literal('')),
  pincode: z
    .string()
    .trim()
    .optional()
    .or(z.literal(''))
    .refine((val) => !val || /^\d{6}$/.test(val), 'Pincode must be 6 digits'),
  gstin: z
    .string()
    .trim()
    .optional()
    .or(z.literal(''))
    .refine((val) => !val || GSTIN_REGEX.test(val.toUpperCase()), 'Invalid 15-character GSTIN format'),
});

export const bomItemSchema = z.object({
  material_type: z.enum(['RAW_MATERIAL', 'PACKAGING']),
  material_id: z.string().min(1, 'Select a material'),
  quantity: z.coerce.number().positive('Quantity must be greater than 0'),
  unit: z.enum(VALID_UNITS),
});

export const bomSchema = z.object({
  bom_code: z.string().trim().min(1, 'BOM code is required').max(20),
  product_id: z.string().min(1, 'Product is required'),
  batch_size: z.coerce.number().positive('Batch size must be greater than 0'),
  batch_unit: z.enum(VALID_UNITS),
  expected_output: z.coerce.number().positive('Expected output must be greater than 0'),
  output_unit: z.enum(VALID_UNITS),
  items: z.array(bomItemSchema).min(1, 'At least one material item is required'),
});
