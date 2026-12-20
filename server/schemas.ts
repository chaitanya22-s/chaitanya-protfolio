import { z } from 'zod';

export const SKILL_CATEGORIES = [
  'Programming',
  'Data and Productivity',
  'Other',
  'Soft Skills',
] as const;

export const ACHIEVEMENT_CATEGORIES = [
  'Academic Achievements',
  'Technical Achievements',
  'Hackathons',
  'Competitions',
  'Certifications',
  'Workshops',
  'Personal Milestones',
] as const;

export const PROJECT_STATUSES = ['Planned', 'In Progress', 'Completed'] as const;

const optionalSafeUrl = z
  .string()
  .trim()
  .max(500)
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
      } catch {
        return false;
      }
    },
    { message: 'URL must start with http:// or https://' }
  )
  .transform((v) => v || '');

const passwordSchema = z
  .string()
  .min(10, 'Password must be at least 10 characters long')
  .max(128, 'Password must be at most 128 characters long')
  .refine((p) => /[A-Za-z]/.test(p) && /\d/.test(p), {
    message: 'Password must contain both letters and numbers',
  });

export const setupOwnerSchema = z.object({
  setupToken: z.string().trim().min(16, 'Valid setup token is required').max(200),
  email: z.string().trim().email('Enter a valid email address').max(200).transform((s) => s.toLowerCase()),
  displayName: z.string().trim().min(2).max(120),
  password: passwordSchema,
});

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').max(200).transform((s) => s.toLowerCase()),
  password: z.string().min(1, 'Password is required').max(128),
  totpCode: z.string().trim().max(24).optional().default(''),
});

export const totpVerifySchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code from your authenticator app'),
});

export const totpDisableSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required').max(128),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').max(200).transform((s) => s.toLowerCase()),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(20, 'Valid reset token is required').max(200),
  newPassword: passwordSchema,
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required').max(128),
  newPassword: passwordSchema,
});

export const profileUpdateSchema = z.object({
  heroLabel: z.string().trim().min(1).max(60),
  heroHeadline: z.string().trim().min(1).max(40),
  ownerName: z.string().trim().min(2).max(120),
  fullName: z.string().trim().min(2).max(140),
  supportingText: z.string().trim().min(2).max(240),
  tagline: z.string().trim().min(2).max(160),
  locationShort: z.string().trim().min(2).max(120),
  locationFull: z.string().trim().min(2).max(160),
  aboutEyebrow: z.string().trim().min(1).max(60),
  aboutTitle: z.string().trim().min(2).max(160),
  aboutParagraphs: z.array(z.string().trim().min(1).max(1500)).min(1).max(8),
  aboutFacts: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(60),
        value: z.string().trim().min(1).max(160),
      })
    )
    .max(12),
});

export const contactSettingsSchema = z.object({
  contactEmail: z.string().trim().email('Enter a valid email address').max(200),
  contactPhone: z.string().trim().min(5).max(40),
  whatsappNumber: z
    .string()
    .trim()
    .max(24)
    .transform((v) => v.replace(/[^\d]/g, ''))
    .refine((v) => v === '' || (v.length >= 10 && v.length <= 15), {
      message: 'WhatsApp number must be 10–15 digits including country code (e.g. 919876543210)',
    }),
  locationFull: z.string().trim().min(2).max(160),
  locationShort: z.string().trim().min(2).max(120),
  linkedinUrl: optionalSafeUrl,
  githubUrl: optionalSafeUrl,
});

export const visibilitySchema = z.object({
  about: z.boolean(),
  skills: z.boolean(),
  education: z.boolean(),
  projects: z.boolean(),
  achievements: z.boolean(),
  contact: z.boolean(),
});

export const skillSchema = z.object({
  name: z.string().trim().min(1).max(80),
  category: z.enum(SKILL_CATEGORIES),
  description: z.string().trim().max(260).default(''),
  sortOrder: z.number().int().min(0).max(9999).default(0),
  isPublished: z.boolean().default(true),
});

export const educationSchema = z.object({
  degree: z.string().trim().min(1).max(120),
  field: z.string().trim().max(160).default(''),
  institution: z.string().trim().min(1).max(160),
  periodOrStatus: z.string().trim().min(1).max(120),
  scoreLabel: z.string().trim().max(60).default(''),
  scoreValue: z.string().trim().max(60).default(''),
  details: z.string().trim().max(600).default(''),
  sortOrder: z.number().int().min(0).max(9999).default(0),
  isPublished: z.boolean().default(true),
});

export const projectSchema = z.object({
  title: z.string().trim().min(2).max(140),
  description: z.string().trim().min(2).max(2000),
  techStack: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  imageFileId: z.string().uuid().nullable().optional(),
  githubUrl: optionalSafeUrl.default(''),
  liveUrl: optionalSafeUrl.default(''),
  status: z.enum(PROJECT_STATUSES).default('In Progress'),
  sortOrder: z.number().int().min(0).max(9999).default(0),
  isPublished: z.boolean().default(false),
});

export const achievementSchema = z.object({
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(2000).default(''),
  achievementDate: z.string().trim().min(1).max(60),
  organization: z.string().trim().min(1).max(160),
  category: z.enum(ACHIEVEMENT_CATEGORIES),
  certificateFileId: z.string().uuid().nullable().optional(),
  allowDownload: z.boolean().default(false),
  verificationUrl: optionalSafeUrl.default(''),
  sortOrder: z.number().int().min(0).max(9999).default(0),
  isPublished: z.boolean().default(true),
});

export const contactSubmissionSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your name').max(120),
  email: z.string().trim().email('Please enter a valid email address').max(200),
  subject: z.string().trim().min(2, 'Please enter a subject').max(160),
  message: z.string().trim().min(10, 'Message must be at least 10 characters').max(3000),
  // Anti-spam fields
  website: z.string().max(0, 'Submission rejected').optional().default(''),
  formStartedAt: z.number().int().positive(),
});

export const analyticsEventSchema = z.object({
  eventType: z.enum([
    'page_view',
    'section_view',
    'project_click',
    'certificate_preview',
    'social_click',
  ]),
  targetId: z.string().trim().max(120).optional().default(''),
  path: z.string().trim().max(200).optional().default('/'),
});
