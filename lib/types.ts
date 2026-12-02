export type Role = "student" | "faculty" | "company";

export interface User {
  id: string;
  role: Role;
  name: string;
  email: string;
  password: string;
  verified: boolean;
  createdAt: string;
  bio?: string;
  city?: string;
  // student + faculty
  university?: string;
  department?: string;
  // student
  program?: string;
  semester?: number;
  skills: string[];
  interests: string[];
  github?: string;
  linkedin?: string;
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

export interface DB {
  version: number;
  users: User[];
  challenges: Challenge[];
  proposals: Proposal[];
  teams: Team[];
  joinRequests: JoinRequest[];
  supervisionRequests: SupervisionRequest[];
  notifications: Notification[];
}
