export interface AboutFact {
  label: string;
  value: string;
}

export interface SectionVisibility {
  about: boolean;
  skills: boolean;
  education: boolean;
  projects: boolean;
  achievements: boolean;
  contact: boolean;
}

export interface ProfileData {
  heroLabel: string;
  heroHeadline: string;
  ownerName: string;
  fullName: string;
  supportingText: string;
  tagline: string;
  locationShort: string;
  locationFull: string;
  portraitFileId?: string | null;
  portraitUrl: string | null;
  aboutEyebrow: string;
  aboutTitle: string;
  aboutParagraphs: string[];
  aboutFacts: AboutFact[];
  contactEmail: string;
  contactPhone: string;
  whatsappNumber: string;
  linkedinUrl: string;
  githubUrl: string;
  sectionVisibility: SectionVisibility;
  updatedAt: string;
}

export type SkillCategory = 'Programming' | 'Data and Productivity' | 'Other' | 'Soft Skills';

export const SKILL_CATEGORIES: SkillCategory[] = [
  'Programming',
  'Data and Productivity',
  'Other',
  'Soft Skills',
];

export interface SkillItem {
  id: string;
  name: string;
  category: SkillCategory;
  description: string;
  sortOrder: number;
  isPublished?: boolean;
}

export interface EducationItem {
  id: string;
  degree: string;
  field: string;
  institution: string;
  periodOrStatus: string;
  scoreLabel: string;
  scoreValue: string;
  details: string;
  sortOrder: number;
  isPublished?: boolean;
}

export type ProjectStatus = 'Planned' | 'In Progress' | 'Completed';

export interface ProjectItem {
  id: string;
  title: string;
  description: string;
  techStack: string[];
  imageFileId?: string | null;
  imageUrl: string | null;
  githubUrl: string;
  liveUrl: string;
  status: ProjectStatus;
  sortOrder: number;
  isPublished?: boolean;
  createdAt: string;
}

export type AchievementCategory =
  | 'Academic Achievements'
  | 'Technical Achievements'
  | 'Hackathons'
  | 'Competitions'
  | 'Certifications'
  | 'Workshops'
  | 'Personal Milestones';

export const ACHIEVEMENT_CATEGORIES: AchievementCategory[] = [
  'Academic Achievements',
  'Technical Achievements',
  'Hackathons',
  'Competitions',
  'Certifications',
  'Workshops',
  'Personal Milestones',
];

export interface AchievementItem {
  id: string;
  title: string;
  description: string;
  achievementDate: string;
  organization: string;
  category: AchievementCategory;
  certificateFileId?: string | null;
  certificateUrl: string | null;
  certificateType: 'image' | 'pdf' | 'none';
  certificateName: string | null;
  certificateSize: number | null;
  allowDownload: boolean;
  verificationUrl: string;
  sortOrder: number;
  isPublished?: boolean;
  createdAt: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface PortfolioResponse {
  profile: ProfileData;
  skills: SkillItem[];
  education: EducationItem[];
  projects: ProjectItem[];
  achievements: AchievementItem[];
}

export interface AnalyticsSummary {
  totalViews: number;
  views7d: number;
  uniqueVisitors30d: number;
  certPreviews: number;
  certDownloads: number;
  projectClicks: number;
  unreadMessages: number;
  totalMessages: number;
  dailyViews: Array<{ day: string; count: number }>;
}

export interface AdminOverviewResponse extends PortfolioResponse {
  messages: ContactMessage[];
  analytics: AnalyticsSummary;
}

export interface OwnerInfo {
  id: string;
  email: string;
  displayName: string;
}

export interface AuthStatusResponse {
  hasOwner: boolean;
  authenticated: boolean;
  owner: OwnerInfo | null;
}

export interface SessionInfo {
  id: string;
  userAgent: string;
  ipAddress: string;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

export interface UploadedFileResponse {
  file: {
    id: string;
    originalName: string;
    mimeType: string;
    byteSize: number;
    kind: string;
    url: string;
  };
}
