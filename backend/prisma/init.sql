-- CreateTable
CREATE TABLE "users" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "email" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "hashedPassword" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'analyst',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "colleges" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "collegeCode" TEXT,
    "collegeType" TEXT NOT NULL DEFAULT 'Private Engineering',
    "affiliation" TEXT,
    "website" TEXT,
    "city" TEXT NOT NULL DEFAULT 'Kurnool',
    "district" TEXT NOT NULL DEFAULT 'Kurnool',
    "state" TEXT NOT NULL DEFAULT 'Andhra Pradesh',
    "address" TEXT,
    "totalStudentStrength" INTEGER,
    "studentStrengthEstimate" TEXT,
    "sourceUrl" TEXT,
    "retrievedAt" DATETIME,
    "lastVerifiedDate" DATETIME,
    "verificationStatus" TEXT NOT NULL DEFAULT 'Unverified',
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "college_departments" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "collegeId" INTEGER NOT NULL,
    "departmentName" TEXT NOT NULL,
    "intakeOrStrength" INTEGER,
    "sourceUrl" TEXT,
    "retrievedAt" DATETIME,
    "verificationStatus" TEXT NOT NULL DEFAULT 'Unverified',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "college_departments_collegeId_fkey" FOREIGN KEY ("collegeId") REFERENCES "colleges" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "college_contacts" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "collegeId" INTEGER NOT NULL,
    "contactType" TEXT NOT NULL DEFAULT 'Placement Officer',
    "contactName" TEXT,
    "email" TEXT,
    "alternateEmail" TEXT,
    "phone" TEXT,
    "alternatePhone" TEXT,
    "officePhone" TEXT,
    "sourceUrl" TEXT,
    "retrievedAt" DATETIME,
    "verificationStatus" TEXT NOT NULL DEFAULT 'Verified',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "college_contacts_collegeId_fkey" FOREIGN KEY ("collegeId") REFERENCES "colleges" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "placement_metrics" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "collegeId" INTEGER NOT NULL,
    "academicYear" TEXT NOT NULL,
    "departmentName" TEXT NOT NULL DEFAULT 'Overall',
    "eligibleStudents" INTEGER,
    "placedStudents" INTEGER,
    "placementPercentage" REAL,
    "averagePackageLpa" REAL,
    "highestPackageLpa" REAL,
    "documentedSkillGaps" TEXT,
    "sourceUrl" TEXT,
    "retrievedAt" DATETIME,
    "verificationStatus" TEXT NOT NULL DEFAULT 'Unverified',
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "placement_metrics_collegeId_fkey" FOREIGN KEY ("collegeId") REFERENCES "colleges" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "recruiters" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "collegeId" INTEGER NOT NULL,
    "companyName" TEXT NOT NULL,
    "academicYear" TEXT,
    "rolesOffered" TEXT,
    "packageLpa" REAL,
    "sourceUrl" TEXT,
    "retrievedAt" DATETIME,
    "verificationStatus" TEXT NOT NULL DEFAULT 'Unverified',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "recruiters_collegeId_fkey" FOREIGN KEY ("collegeId") REFERENCES "colleges" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "data_sources" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "collegeId" INTEGER NOT NULL,
    "fieldName" TEXT NOT NULL,
    "fieldValue" TEXT,
    "sourceName" TEXT NOT NULL,
    "sourceUrl" TEXT NOT NULL,
    "retrievedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "verificationStatus" TEXT NOT NULL DEFAULT 'Verified',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "data_sources_collegeId_fkey" FOREIGN KEY ("collegeId") REFERENCES "colleges" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "opportunities" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "collegeId" INTEGER NOT NULL,
    "overallScore" REAL,
    "category" TEXT NOT NULL,
    "completenessPct" REAL NOT NULL DEFAULT 0,
    "isProvisional" BOOLEAN NOT NULL DEFAULT true,
    "weightsUsed" TEXT NOT NULL,
    "explanation" TEXT,
    "missingDataNotes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "opportunities_collegeId_fkey" FOREIGN KEY ("collegeId") REFERENCES "colleges" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "opportunity_factors" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "opportunityId" INTEGER NOT NULL,
    "factorName" TEXT NOT NULL,
    "rawScore" REAL,
    "weight" REAL NOT NULL,
    "weightedContribution" REAL,
    "dataAvailable" BOOLEAN NOT NULL DEFAULT false,
    "supportingData" TEXT,
    "explanation" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "opportunity_factors_opportunityId_fkey" FOREIGN KEY ("opportunityId") REFERENCES "opportunities" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "training_programs" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "defaultDuration" TEXT NOT NULL,
    "deliveryMode" TEXT NOT NULL DEFAULT 'Hybrid (On-Campus + Lab)',
    "description" TEXT NOT NULL,
    "targetBranches" TEXT NOT NULL DEFAULT 'CSE, IT, ECE',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "training_recommendations" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "collegeId" INTEGER NOT NULL,
    "programId" INTEGER,
    "programName" TEXT NOT NULL,
    "targetDepartment" TEXT NOT NULL,
    "targetStudentGroup" TEXT NOT NULL,
    "suggestedDuration" TEXT NOT NULL,
    "deliveryMode" TEXT NOT NULL,
    "identifiedNeed" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "expectedOutcomes" TEXT NOT NULL,
    "evidenceStatus" TEXT NOT NULL DEFAULT 'Evidence-Based',
    "isEdited" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "training_recommendations_collegeId_fkey" FOREIGN KEY ("collegeId") REFERENCES "colleges" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "proposals" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "collegeId" INTEGER NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "title" TEXT NOT NULL,
    "collegeIntroduction" TEXT NOT NULL,
    "placementOverview" TEXT NOT NULL,
    "trainingRequirements" TEXT NOT NULL,
    "recommendedPrograms" TEXT NOT NULL,
    "trainingObjectives" TEXT NOT NULL,
    "courseDuration" TEXT NOT NULL,
    "deliveryMethod" TEXT NOT NULL,
    "expectedOutcomes" TEXT NOT NULL,
    "proposedSchedule" TEXT NOT NULL,
    "commercialAssumptions" TEXT NOT NULL,
    "nextSteps" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'Draft',
    "generatedBy" TEXT NOT NULL DEFAULT 'demo-fallback',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "proposals_collegeId_fkey" FOREIGN KEY ("collegeId") REFERENCES "colleges" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "outreach_messages" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "collegeId" INTEGER NOT NULL,
    "proposalId" INTEGER,
    "channel" TEXT NOT NULL,
    "subject" TEXT,
    "body" TEXT NOT NULL,
    "approvalStatus" TEXT NOT NULL DEFAULT 'Pending Approval',
    "approvedBy" TEXT,
    "approvedAt" DATETIME,
    "rejectionReason" TEXT,
    "externalSendEnabled" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "outreach_messages_collegeId_fkey" FOREIGN KEY ("collegeId") REFERENCES "colleges" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "outreach_messages_proposalId_fkey" FOREIGN KEY ("proposalId") REFERENCES "proposals" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "crm_records" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "collegeId" INTEGER NOT NULL,
    "stage" TEXT NOT NULL DEFAULT 'New Prospect',
    "assignedOwner" TEXT NOT NULL DEFAULT 'Partnership Team',
    "lastInteractionDate" DATETIME,
    "nextFollowUpDate" DATETIME,
    "notes" TEXT,
    "interactionHistory" TEXT NOT NULL DEFAULT '[]',
    "outcome" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "crm_records_collegeId_fkey" FOREIGN KEY ("collegeId") REFERENCES "colleges" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "follow_up_tasks" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "collegeId" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "dueDate" DATETIME NOT NULL,
    "assignedTo" TEXT NOT NULL DEFAULT 'Partnership Team',
    "status" TEXT NOT NULL DEFAULT 'Pending',
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "follow_up_tasks_collegeId_fkey" FOREIGN KEY ("collegeId") REFERENCES "colleges" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "activity_logs" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "userEmail" TEXT,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT,
    "summary" TEXT NOT NULL,
    "previousState" TEXT,
    "newState" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "approvals" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "entityType" TEXT NOT NULL,
    "entityId" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'Pending',
    "reviewerEmail" TEXT,
    "reviewedAt" DATETIME,
    "comments" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "training_programs_name_key" ON "training_programs"("name");

