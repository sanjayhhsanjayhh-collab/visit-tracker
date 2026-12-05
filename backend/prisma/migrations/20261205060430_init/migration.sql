-- CreateEnum
CREATE TYPE "TrafficSource" AS ENUM ('INSTAGRAM_IN_APP', 'INSTAGRAM_REFERRAL', 'DIRECT', 'OTHER_REFERRAL', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "VerificationStatus" AS ENUM ('USER_PROVIDED', 'VERIFIED');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "retentionDays" INTEGER NOT NULL DEFAULT 90,
    "instagramFilterOnly" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RecoveryCode" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RecoveryCode_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TrackingLink" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "label" TEXT NOT NULL DEFAULT 'Instagram Bio',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TrackingLink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VisitEvent" (
    "id" TEXT NOT NULL,
    "trackingLinkId" TEXT NOT NULL,
    "anonymousVisitorId" TEXT NOT NULL,
    "sessionKey" TEXT,
    "trafficSource" "TrafficSource" NOT NULL DEFAULT 'UNKNOWN',
    "referrerCategory" TEXT NOT NULL DEFAULT 'none',
    "visitedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "gameStarted" BOOLEAN NOT NULL DEFAULT false,
    "gameScore" INTEGER NOT NULL DEFAULT 0,
    "isBot" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "VisitEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VisitorIdentity" (
    "id" TEXT NOT NULL,
    "trackingLinkId" TEXT NOT NULL,
    "anonymousVisitorId" TEXT NOT NULL,
    "submittedInstagramHandle" TEXT NOT NULL,
    "verificationStatus" "VerificationStatus" NOT NULL DEFAULT 'USER_PROVIDED',
    "consentTimestamp" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VisitorIdentity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "sessionTokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

-- CreateIndex
CREATE INDEX "User_username_idx" ON "User"("username");

-- CreateIndex
CREATE INDEX "RecoveryCode_userId_idx" ON "RecoveryCode"("userId");

-- CreateIndex
CREATE INDEX "RecoveryCode_userId_usedAt_idx" ON "RecoveryCode"("userId", "usedAt");

-- CreateIndex
CREATE UNIQUE INDEX "TrackingLink_slug_key" ON "TrackingLink"("slug");

-- CreateIndex
CREATE INDEX "TrackingLink_userId_idx" ON "TrackingLink"("userId");

-- CreateIndex
CREATE INDEX "TrackingLink_slug_idx" ON "TrackingLink"("slug");

-- CreateIndex
CREATE INDEX "VisitEvent_trackingLinkId_visitedAt_idx" ON "VisitEvent"("trackingLinkId", "visitedAt");

-- CreateIndex
CREATE INDEX "VisitEvent_trackingLinkId_anonymousVisitorId_idx" ON "VisitEvent"("trackingLinkId", "anonymousVisitorId");

-- CreateIndex
CREATE INDEX "VisitEvent_trackingLinkId_trafficSource_idx" ON "VisitEvent"("trackingLinkId", "trafficSource");

-- CreateIndex
CREATE INDEX "VisitEvent_trackingLinkId_isBot_visitedAt_idx" ON "VisitEvent"("trackingLinkId", "isBot", "visitedAt");

-- CreateIndex
CREATE INDEX "VisitorIdentity_trackingLinkId_idx" ON "VisitorIdentity"("trackingLinkId");

-- CreateIndex
CREATE INDEX "VisitorIdentity_submittedInstagramHandle_idx" ON "VisitorIdentity"("submittedInstagramHandle");

-- CreateIndex
CREATE UNIQUE INDEX "VisitorIdentity_trackingLinkId_anonymousVisitorId_key" ON "VisitorIdentity"("trackingLinkId", "anonymousVisitorId");

-- CreateIndex
CREATE UNIQUE INDEX "Session_sessionTokenHash_key" ON "Session"("sessionTokenHash");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");

-- AddForeignKey
ALTER TABLE "RecoveryCode" ADD CONSTRAINT "RecoveryCode_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrackingLink" ADD CONSTRAINT "TrackingLink_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VisitEvent" ADD CONSTRAINT "VisitEvent_trackingLinkId_fkey" FOREIGN KEY ("trackingLinkId") REFERENCES "TrackingLink"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VisitorIdentity" ADD CONSTRAINT "VisitorIdentity_trackingLinkId_fkey" FOREIGN KEY ("trackingLinkId") REFERENCES "TrackingLink"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
