import Database from 'better-sqlite3';
import fs from 'fs';

// Create database file
const db = new Database('./prisma/dev.db');

// Enable foreign keys
db.pragma('foreign_keys = ON');

// Read and execute the SQLite schema
const schema = `
CREATE TABLE "Company" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "name" TEXT NOT NULL,
  "industry" TEXT,
  "size" TEXT,
  "employees" INTEGER,
  "digitalMaturity" TEXT,
  "mainSystems" TEXT,
  "regulatoryLevel" TEXT,
  "strategicObjectives" TEXT,
  "contactName" TEXT,
  "email" TEXT,
  "description" TEXT,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL
);

CREATE TABLE "Framework" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "name" TEXT NOT NULL,
  "version" TEXT,
  "category" TEXT,
  "description" TEXT,
  "complexity" TEXT,
  "applicability" TEXT,
  "strategicFocus" TEXT,
  "strengths" TEXT,
  "weaknesses" TEXT,
  "useCases" TEXT,
  "prerequisites" TEXT,
  "isActive" INTEGER NOT NULL DEFAULT 1,
  "weight" REAL NOT NULL DEFAULT 1.0,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL
);

CREATE TABLE "Dimension" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "weight" REAL NOT NULL DEFAULT 1.0
);

CREATE TABLE "FrameworkAffinity" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "frameworkId" TEXT NOT NULL,
  "dimensionId" TEXT NOT NULL,
  "affinity" REAL NOT NULL,
  CONSTRAINT "FrameworkAffinity_frameworkId_fkey" FOREIGN KEY ("frameworkId") REFERENCES "Framework" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "FrameworkAffinity_dimensionId_fkey" FOREIGN KEY ("dimensionId") REFERENCES "Dimension" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "Question" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "text" TEXT NOT NULL,
  "description" TEXT,
  "dimensionId" TEXT NOT NULL,
  "order" INTEGER NOT NULL DEFAULT 0,
  "weight" REAL NOT NULL DEFAULT 1.0,
  CONSTRAINT "Question_dimensionId_fkey" FOREIGN KEY ("dimensionId") REFERENCES "Dimension" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "Case" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "status" TEXT NOT NULL DEFAULT 'DRAFT',
  "globalScore" REAL,
  "companyId" TEXT NOT NULL,
  "notes" TEXT,
  "aiRecommendation" TEXT,
  "recommendedFrameworks" TEXT,
  "aiStatus" TEXT NOT NULL DEFAULT 'PENDING',
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL,
  CONSTRAINT "Case_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "AssessmentResponse" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "score" INTEGER NOT NULL,
  "evidence" TEXT,
  "questionId" TEXT NOT NULL,
  "caseId" TEXT NOT NULL,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AssessmentResponse_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "Question" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "AssessmentResponse_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "Case" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "AssessmentResult" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "score" REAL NOT NULL,
  "targetScore" REAL NOT NULL DEFAULT 5.0,
  "gap" REAL NOT NULL,
  "maturityLevel" TEXT,
  "dimensionId" TEXT NOT NULL,
  "caseId" TEXT NOT NULL,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AssessmentResult_dimensionId_fkey" FOREIGN KEY ("dimensionId") REFERENCES "Dimension" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "AssessmentResult_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "Case" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "Gap" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "severity" TEXT NOT NULL,
  "dimensionId" TEXT NOT NULL,
  "caseId" TEXT NOT NULL,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Gap_dimensionId_fkey" FOREIGN KEY ("dimensionId") REFERENCES "Dimension" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "Gap_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "Case" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "Recommendation" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "priority" TEXT NOT NULL,
  "effort" TEXT NOT NULL,
  "impact" TEXT NOT NULL,
  "term" TEXT NOT NULL,
  "frameworkId" TEXT,
  "dimensionId" TEXT,
  "caseId" TEXT NOT NULL,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Recommendation_frameworkId_fkey" FOREIGN KEY ("frameworkId") REFERENCES "Framework" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "Recommendation_dimensionId_fkey" FOREIGN KEY ("dimensionId") REFERENCES "Dimension" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "Recommendation_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "Case" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "RoadmapItem" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "phase" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "ownerRole" TEXT,
  "timeframe" TEXT,
  "dependency" TEXT,
  "expectedResult" TEXT,
  "order" INTEGER NOT NULL DEFAULT 0,
  "caseId" TEXT NOT NULL,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RoadmapItem_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "Case" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "Document" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "name" TEXT NOT NULL,
  "type" TEXT NOT NULL DEFAULT 'PDF',
  "extractedText" TEXT,
  "summary" TEXT,
  "caseId" TEXT NOT NULL,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Document_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "Case" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "Objective" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "description" TEXT NOT NULL,
  "isCompleted" INTEGER NOT NULL DEFAULT 0,
  "caseId" TEXT NOT NULL,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Objective_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "Case" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
`;

try {
  db.exec(schema);
  console.log('Database schema created successfully');
  db.close();
} catch (err) {
  console.error('Error creating schema:', err);
  process.exit(1);
}
