export type Role = "student" | "faculty" | "company" | "university" | "admin";

export interface Certification {
  name: string;
  issuer: string;
  year: string;
}

export interface User {
  id: string;
  role: Role;
  name: string;
  email: string;
  password: string;
  verified: boolean;
  suspended?: boolean;
  createdAt: string;
  bio?: string;
  city?: string;
  // student + faculty (+ university: its own name)
  university?: string;
  department?: string;
  // student
  program?: string;
  semester?: number;
  skills: string[];
  interests: string[];
  github?: string;
  linkedin?: string;
  portfolioUrl?: string;
  certifications?: Certification[];
  achievements?: string[];
  openToWork?: boolean;
  // faculty
  designation?: string;
  qualifications?: string;
  researchInterests?: string[];
  acceptingSupervision?: boolean;
  maxTeams?: number;
  // company
  industry?: string;
  website?: string;
  companySize?: string;
  // university
  departments?: string[];
  hecCode?: string;
}

export type IpTerms = "company-owns" | "shared" | "team-owns" | "license";

export interface Challenge {
  id: string;
  companyId: string;
  title: string;
  category: string;
  description: string;
  businessRequirements: string;
  technologies: string[];
  deliverables: string;
  durationMonths: number;
  budget: number; // PKR, 0 = unpaid / mentorship only
  studentsRequired: number;
  preferredDisciplines: string;
  ipTerms: IpTerms;
  ipNotes: string;
  deadline: string; // ISO date
  status: "open" | "closed";
  hidden?: boolean; // moderated by admin
  createdAt: string;
}

export type ProposalStatus = "submitted" | "shortlisted" | "accepted" | "rejected";

export interface Proposal {
  id: string;
  challengeId: string;
  teamId: string;
  submittedBy: string;
  summary: string;
  approach: string;
  timeline: string;
  status: ProposalStatus;
  createdAt: string;
}

export interface TeamMember {
  userId: string;
  role: string;
}

export interface Team {
  id: string;
  name: string;
  leaderId: string;
  projectTitle: string;
  description: string;
  category: string;
  members: TeamMember[];
  openRoles: string[];
  recruiting: boolean;
  maxSize: number;
  supervisorId?: string;
  challengeId?: string;
  ideaId?: string;
  createdAt: string;
}

export type RequestStatus = "pending" | "accepted" | "declined";

export interface JoinRequest {
  id: string;
  teamId: string;
  userId: string;
  kind: "request" | "invite";
  role: string;
  message: string;
  status: RequestStatus;
  createdAt: string;
}

export interface SupervisionRequest {
  id: string;
  teamId: string;
  facultyId: string;
  message: string;
  status: RequestStatus;
  response?: string;
  createdAt: string;
}

export interface Notification {
  id: string;
  userId: string;
  text: string;
  href: string;
  read: boolean;
  createdAt: string;
}

/* ---------------- Phase 2: FYP workspace ---------------- */

export type MilestoneStatus = "pending" | "submitted" | "approved" | "changes";

export interface Milestone {
  id: string;
  title: string;
  description: string;
  due: string; // ISO date
  weight: number; // % of project
  status: MilestoneStatus;
  submissionNote?: string;
  submittedAt?: string;
  reviewNote?: string;
  reviewedBy?: string;
}

export type TaskStatus = "todo" | "doing" | "done";

export interface Task {
  id: string;
  title: string;
  assigneeId?: string;
  milestoneId?: string;
  status: TaskStatus;
  due?: string;
  createdAt: string;
}

export interface FileItem {
  id: string;
  name: string;
  url: string; // external link or data: URL for small uploads
  size?: number;
  kind: "link" | "upload";
  uploadedBy: string;
  createdAt: string;
}

export interface Message {
  id: string;
  authorId: string;
  text: string;
  createdAt: string;
}

export interface Meeting {
  id: string;
  title: string;
  at: string; // ISO datetime
  link: string;
  agenda: string;
  notes?: string;
  createdBy: string;
}

export interface Feedback {
  id: string;
  authorId: string;
  kind: "supervisor" | "industry";
  text: string;
  createdAt: string;
}

export interface Evaluation {
  industry?: { rating: number; comment: string; by: string; at: string };
  academic?: { grade: string; marks: number; comment: string; by: string; at: string };
}

export interface Listing {
  published: boolean;
  tagline: string;
  demoUrl: string;
  repoUrl: string;
  salePrice: number; // 0 = not for sale
  licensePrice: number; // per year, 0 = not offered
  openToSponsorship: boolean;
  openToHire: boolean;
  publishedAt?: string;
}

export interface Project {
  id: string;
  teamId: string;
  title: string;
  summary: string;
  status: "active" | "completed";
  milestones: Milestone[];
  tasks: Task[];
  files: FileItem[];
  messages: Message[];
  meetings: Meeting[];
  feedback: Feedback[];
  evaluation: Evaluation;
  listing?: Listing;
  createdAt: string;
  completedAt?: string;
}

/* ---------------- Module 2: Idea hub ---------------- */

export type Complexity = "Beginner" | "Intermediate" | "Advanced";

export interface Idea {
  id: string;
  authorId: string;
  title: string;
  description: string;
  category: string;
  complexity: Complexity;
  skills: string[];
  stack: string[];
  timelineMonths: number;
  teamSize: number;
  forSupervision: boolean; // faculty offering to supervise this idea
  upvotes: string[]; // user ids
  hidden?: boolean;
  createdAt: string;
}

export interface Comment {
  id: string;
  ideaId: string;
  authorId: string;
  text: string;
  createdAt: string;
}

/* ---------------- Phase 3: Marketplace ---------------- */

export type InquiryKind = "demo" | "purchase" | "license" | "sponsor" | "hire" | "internship";

export interface Agreement {
  ownership: string;
  licensing: string;
  revenueShare: string;
  amount: number;
  proposedBy: string;
  teamAccepted: boolean;
  companyAccepted: boolean;
  signedAt?: string;
}

export interface Inquiry {
  id: string;
  projectId: string;
  companyId: string;
  kind: InquiryKind;
  message: string;
  targetUserId?: string; // for hire / internship
  status: "pending" | "accepted" | "declined" | "closed";
  agreement?: Agreement;
  createdAt: string;
}

export interface Report {
  id: string;
  reporterId: string;
  targetType: "challenge" | "idea" | "user" | "project" | "inquiry";
  targetId: string;
  reason: string;
  status: "open" | "resolved" | "dismissed";
  resolution?: string;
  createdAt: string;
}

/* ---------------- Messaging & saved items ---------------- */

export interface DirectMessage {
  id: string;
  authorId: string;
  text: string;
  createdAt: string;
}

export interface Conversation {
  id: string;
  participantIds: [string, string];
  messages: DirectMessage[];
  lastReadAt: Record<string, string>;
  updatedAt: string;
}

export type BookmarkKind = "challenge" | "idea" | "project";

export interface Bookmark {
  userId: string;
  kind: BookmarkKind;
  targetId: string;
  createdAt: string;
}

export interface DB {
  version: number;
  users: User[];
  challenges: Challenge[];
  proposals: Proposal[];
  teams: Team[];
  joinRequests: JoinRequest[];
  supervisionRequests: SupervisionRequest[];
  notifications: Notification[];
  projects: Project[];
  ideas: Idea[];
  comments: Comment[];
  inquiries: Inquiry[];
  reports: Report[];
  conversations: Conversation[];
  bookmarks: Bookmark[];
}
