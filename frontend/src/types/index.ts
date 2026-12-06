export interface User {
  id: number;
  email: string;
  fullName: string;
  role: string;
  isActive: boolean;
  createdAt: string;
}

export interface Department {
  id: number;
  collegeId: number;
  departmentName: string;
  intakeOrStrength: number | null;
  sourceUrl: string | null;
  retrievedAt: string | null;
  verificationStatus: string;
}

export interface PlacementMetric {
  id: number;
  collegeId: number;
  academicYear: string;
  departmentName: string;
  eligibleStudents: number | null;
  placedStudents: number | null;
  placementPercentage: number | null;
  averagePackageLpa: number | null;
  highestPackageLpa: number | null;
  documentedSkillGaps: string | null;
  sourceUrl: string | null;
  retrievedAt: string | null;
  verificationStatus: string;
  isDemo: boolean;
}

export interface Recruiter {
  id: number;
  collegeId: number;
  companyName: string;
  academicYear: string | null;
  rolesOffered: string | null;
  packageLpa: number | null;
  sourceUrl: string | null;
  verificationStatus: string;
}

export interface DataSource {
  id: number;
  collegeId: number;
  fieldName: string;
  fieldValue: string | null;
  sourceName: string;
  sourceUrl: string;
  retrievedAt: string;
  verificationStatus: string;
}

export interface CollegeContact {
  id: number;
  collegeId: number;
  contactType: string;
  contactName: string | null;
  email: string | null;
  alternateEmail: string | null;
  phone: string | null;
  alternatePhone: string | null;
  officePhone: string | null;
  sourceUrl: string | null;
  retrievedAt: string | null;
  verificationStatus: string;
}

export interface College {
  id: number;
  name: string;
  collegeCode: string | null;
  collegeType: string;
  affiliation: string | null;
  website: string | null;
  city: string;
  district: string;
  state: string;
  address: string | null;
  totalStudentStrength: number | null;
  studentStrengthEstimate: string | null;
  sourceUrl: string | null;
  retrievedAt: string | null;
  lastVerifiedDate: string | null;
  verificationStatus: string;
  isDemo: boolean;
  notes: string | null;
  departments: Department[];
  contacts?: CollegeContact[];
  placementMetrics: PlacementMetric[];
  recruiters: Recruiter[];
  dataSources: DataSource[];
  createdAt: string;
  updatedAt: string;
}

export interface AgentStepTrace {
  step: string;
  status: string;
  detail: string;
  sourcesUsed: string[];
  requiresHumanApproval: boolean;
}

export interface OpportunityFactor {
  id: number;
  factorName: string;
  rawScore: number | null;
  weight: number;
  weightedContribution: number | null;
  dataAvailable: boolean;
  supportingData: string | null;
  explanation: string | null;
}

export interface Opportunity {
  id: number;
  collegeId: number;
  college?: { name: string; city: string; isDemo: boolean };
  overallScore: number | null;
  category: string;
  completenessPct: number;
  isProvisional: boolean;
  weightsUsed: string;
  explanation: string | null;
  missingDataNotes: string | null;
  createdAt: string;
  factors: OpportunityFactor[];
}

export interface TrainingRecommendation {
  id: number;
  collegeId: number;
  programId: number | null;
  programName: string;
  targetDepartment: string;
  targetStudentGroup: string;
  suggestedDuration: string;
  deliveryMode: string;
  identifiedNeed: string;
  reason: string;
  expectedOutcomes: string;
  evidenceStatus: string;
  isEdited: boolean;
}

export interface Proposal {
  id: number;
  collegeId: number;
  college?: { name: string; isDemo: boolean };
  version: number;
  title: string;
  collegeIntroduction: string;
  placementOverview: string;
  trainingRequirements: string;
  recommendedPrograms: string;
  trainingObjectives: string;
  courseDuration: string;
  deliveryMethod: string;
  expectedOutcomes: string;
  proposedSchedule: string;
  commercialAssumptions: string;
  nextSteps: string;
  status: string;
  generatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface OutreachMessage {
  id: number;
  collegeId: number;
  college?: { name: string; isDemo: boolean };
  proposalId: number | null;
  channel: "email" | "whatsapp" | "call_script";
  subject: string | null;
  body: string;
  approvalStatus: string;
  approvedBy: string | null;
  approvedAt: string | null;
  rejectionReason: string | null;
  externalSendEnabled: boolean;
  createdAt: string;
}

export interface CRMRecord {
  id: number;
  collegeId: number;
  college?: { name: string; city: string; isDemo: boolean };
  stage: string;
  assignedOwner: string;
  lastInteractionDate: string | null;
  nextFollowUpDate: string | null;
  notes: string | null;
  interactionHistory: string;
  outcome: string | null;
  updatedAt: string;
}

export interface FollowUpTask {
  id: number;
  collegeId: number;
  college?: { name: string; city: string };
  title: string;
  dueDate: string;
  assignedTo: string;
  status: string;
  notes: string | null;
}

export interface ActivityLog {
  id: number;
  userEmail: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  summary: string;
  createdAt: string;
}
