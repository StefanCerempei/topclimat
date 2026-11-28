import { z } from 'zod';
import { normalizeMdPhone } from './text.js';
import { SERVICE_CODES } from './services.js';
import { isValidDate } from './time.js';

const name = z.string().trim().min(2).max(120);
const phone = z
    .string()
    .trim()
    .max(32)
    .refine((v) => normalizeMdPhone(v) !== null, 'invalid_phone')
    .transform((v) => normalizeMdPhone(v));
const email = z
    .string()
    .trim()
    .toLowerCase()
    .max(255)
    .optional()
    .transform((v) => (v ? v : null))
    .refine((v) => v === null || z.email().safeParse(v).success, 'invalid_email');
const address = z.string().trim().min(3).max(500);
const notes = z.string().trim().max(2000).optional().transform((v) => v || null);
const lang = z.enum(['ro', 'ru']).default('ro');
const day = z.string().refine(isValidDate, 'invalid_date');
const slot = z.string().regex(/^\d{2}:\d{2}$/);
// Câmp-capcană pentru roboți: oamenii nu-l văd și nu-l completează
const website = z.string().max(0).optional();

export const customerSchema = z.object({ fullName: name, phone, email, address: address.optional() });

export const orderSchema = z.object({
    customer: z.object({ fullName: name, phone, email }),
    address,
    items: z
        .array(z.object({ productId: z.number().int().positive(), qty: z.number().int().min(1).max(20) }))
        .min(1)
        .max(20),
    withInstallation: z.boolean().default(false),
    // Opțional: programarea montajului direct din comandă
    installDay: day.optional(),
    installSlot: slot.optional(),
    notes,
    lang,
    website
});

export const bookingSchema = z.object({
    customer: z.object({ fullName: name, phone, email }),
    address,
    service: z.enum(SERVICE_CODES),
    units: z.number().int().min(1).max(10).default(1),
    day,
    slot,
    notes,
    lang,
    website
});

export const contactSchema = z.object({
    fullName: name,
    phone,
    message: z.string().trim().min(2).max(2000),
    lang,
    website
});

export const loginSchema = z.object({
    email: z.string().trim().toLowerCase().max(255),
    password: z.string().min(1).max(200)
});

// ---- Administrare ----

export const productSchema = z.object({
    brand: z.string().trim().min(1).max(60),
    series: z.string().trim().max(80).optional().transform((v) => v || null),
    model: z.string().trim().min(1).max(160),
    btu: z.number().int().min(5000).max(60000),
    areaM2: z.number().int().min(5).max(300),
    energyClass: z.string().trim().min(1).max(8),
    inverter: z.boolean(),
    wifi: z.boolean().default(false),
    priceMdl: z.number().int().min(0).max(1_000_000),
    oldPriceMdl: z.number().int().min(0).max(1_000_000).nullable().optional(),
    stock: z.enum(['in_stock', 'on_order', 'out']).default('in_stock'),
    imageUrl: z
        .string()
        .trim()
        .max(500)
        .optional()
        .transform((v) => v || null)
        .refine((v) => v === null || /^https?:\/\//.test(v) || v.startsWith('/'), 'invalid_url'),
    descriptionRo: z.string().trim().max(5000).optional().transform((v) => v || null),
    descriptionRu: z.string().trim().max(5000).optional().transform((v) => v || null),
    featured: z.boolean().default(false),
    active: z.boolean().default(true)
});

export const orderUpdateSchema = z.object({
    status: z.enum(['new', 'confirmed', 'delivered', 'completed', 'cancelled']).optional(),
    internalNotes: z.string().max(5000).nullable().optional()
});

export const bookingUpdateSchema = z.object({
    status: z.enum(['new', 'confirmed', 'in_progress', 'done', 'cancelled']).optional(),
    technicianId: z.number().int().positive().nullable().optional(),
    day: day.optional(),
    slot: slot.optional(),
    finalMdl: z.number().int().min(0).max(1_000_000).nullable().optional(),
    internalNotes: z.string().max(5000).nullable().optional()
});

export const customerUpdateSchema = z.object({
    fullName: name.optional(),
    email: email.optional(),
    address: z.string().trim().max(500).nullable().optional(),
    stage: z.enum(['lead', 'client', 'vip', 'lost']).optional(),
    notes: z.string().max(5000).nullable().optional()
});

export const adminCustomerSchema = z.object({
    fullName: name,
    phone,
    email,
    address: z.string().trim().max(500).optional().transform((v) => v || null),
    source: z.string().trim().max(40).default('telefon')
});

export const activitySchema = z.object({
    kind: z.enum(['note', 'call', 'message']),
    body: z.string().trim().min(1).max(5000)
});

export const technicianSchema = z.object({
    fullName: name,
    phone: phone.optional(),
    active: z.boolean().default(true)
});

export const blockSchema = z.object({
    day,
    slot: z.union([slot, z.literal('*')]),
    reason: z.string().trim().max(200).optional()
});

/** Validează corpul cererii; la eroare răspunde 400 cu câmpurile greșite și întoarce null. */
export function parseBody(schema, req, res) {
    const result = schema.safeParse(req.body ?? {});
    if (result.success) return result.data;
    const fields = {};
    for (const issue of result.error.issues) {
        const key = issue.path.join('.');
        if (!fields[key]) fields[key] = issue.message;
    }
    if ('website' in fields) {
        res.status(400).json({ error: 'Cerere respinsă.' });
        return null;
    }
    res.status(400).json({ error: 'Verifică datele introduse.', code: 'VALIDATION', fields });
    return null;
}
