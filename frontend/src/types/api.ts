export type TrafficSource =
  | 'INSTAGRAM_IN_APP'
  | 'INSTAGRAM_REFERRAL'
  | 'DIRECT'
  | 'OTHER_REFERRAL'
  | 'UNKNOWN';

export type VerificationStatus = 'USER_PROVIDED' | 'VERIFIED';

export interface User {
  id: string;
  username: string;
  retentionDays: number;
  instagramFilterOnly: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TrackingLink {
  id: string;
  slug: string;
  label: string;
  enabled: boolean;
  url: string;
  createdAt: string;
  updatedAt: string;
  totalEvents?: number;
}

export interface OverviewResponse {
  days: number;
  instagramOnly: boolean;
  estimatedInstagramDisclaimer: string;
  metrics: {
    totalClicks: number;
    approximateUniqueVisitors: number;
    returningVisitors: number;
    estimatedInstagramVisits: number;
    anonymousVisits: number;
    submittedHandlesCount: number;
    verifiedHandlesCount: number;
    gameStarts: number;
    topGameScore: number;
    filteredBotRequests: number;
  };
  sourceBreakdown: Array<{
    source: TrafficSource;
    count: number;
  }>;
}

export interface VisitorRow {
  visitorId: string;
  visitorIdentifier: string;
  trackingLinkId: string;
  instagramUsername: string | null;
  verificationStatus: VerificationStatus | null;
  consentTimestamp: string | null;
  totalVisits: number;
  firstVisit: string;
  lastVisit: string;
  trafficSource: TrafficSource;
  referrerCategory: string;
  highestScore: number;
  gamesPlayed: number;
}

export interface TimelinePoint {
  date: string;
  totalClicks: number;
  uniqueVisitors: number;
  returningVisitors: number;
  estimatedInstagramVisits: number;
  gameStarts: number;
}

export interface TimelineResponse {
  days: number;
  granularity: 'daily' | 'weekly';
  instagramOnly: boolean;
  series: TimelinePoint[];
  sourceBreakdown: Array<{
    source: TrafficSource;
    count: number;
  }>;
  gameMetrics: {
    totalGamesStarted: number;
    averageScore: number;
    highScore: number;
    engagementRate: number;
  };
}
