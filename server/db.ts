import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type {
  Category,
  Destination,
  DestinationSourceType,
  MediaAttribution,
  NearbyFacility,
  NotificationItem,
  Review,
  RiskFactors,
  RiskLevel,
  SafetyObservationReport,
  SavedPlaceItem,
  StoryComment,
  TravelStory,
  TripPlan,
  TripTimelineStop,
  User,
  VerificationStatus,
} from '../shared/types.js';

const dataDir = path.resolve(process.cwd(), 'data');
fs.mkdirSync(dataDir, { recursive: true });

export const dbPath = path.join(dataDir, 'hotspot.db');
export const db = new DatabaseSync(dbPath);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

function ensureColumn(table: string, colName: string, definition: string): void {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === colName)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${colName} ${definition};`);
  }
}

export function initSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      username TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
      avatar_url TEXT,
      bio TEXT NOT NULL DEFAULT '',
      location TEXT NOT NULL DEFAULT 'Coimbatore, Tamil Nadu',
      interests_json TEXT NOT NULL DEFAULT '[]',
      notify_reviews INTEGER NOT NULL DEFAULT 1,
      notify_submissions INTEGER NOT NULL DEFAULT 1,
      notify_community INTEGER NOT NULL DEFAULT 1,
      notify_trips INTEGER NOT NULL DEFAULT 1,
      profile_public INTEGER NOT NULL DEFAULT 1,
      show_saved_publicly INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS password_resets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      used INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      icon_name TEXT NOT NULL,
      cover_image TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS destinations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      category_slug TEXT NOT NULL REFERENCES categories(slug) ON UPDATE CASCADE,
      country TEXT NOT NULL DEFAULT 'India',
      state TEXT NOT NULL,
      district TEXT NOT NULL,
      city_or_taluk TEXT NOT NULL DEFAULT '',
      locality TEXT NOT NULL,
      short_excerpt TEXT NOT NULL,
      description TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      google_place_id TEXT,
      source_type TEXT NOT NULL DEFAULT 'hotspot_verified',
      source_name TEXT NOT NULL DEFAULT 'HotSpot Field Record',
      hero_image TEXT,
      gallery_images_json TEXT NOT NULL DEFAULT '[]',
      media_metadata_json TEXT NOT NULL DEFAULT '[]',
      risk_level TEXT NOT NULL DEFAULT 'medium' CHECK (risk_level IN ('low', 'medium', 'high')),
      risk_factors_json TEXT NOT NULL,
      entry_fee TEXT,
      opening_hours TEXT,
      best_season TEXT,
      recommended_time TEXT,
      accessibility_info TEXT,
      parking_info TEXT,
      facilities_json TEXT NOT NULL DEFAULT '[]',
      average_rating REAL,
      review_count INTEGER NOT NULL DEFAULT 0,
      is_sample_data INTEGER NOT NULL DEFAULT 1,
      is_featured INTEGER NOT NULL DEFAULT 0,
      is_archived INTEGER NOT NULL DEFAULT 0,
      verification_status TEXT NOT NULL DEFAULT 'pending',
      submitted_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      admin_feedback TEXT,
      verified_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      destination_id INTEGER NOT NULL REFERENCES destinations(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
      title TEXT NOT NULL,
      comment TEXT NOT NULL,
      photos_json TEXT NOT NULL DEFAULT '[]',
      helpful_count INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'reported', 'hidden')),
      report_reason TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (destination_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS review_helpful_votes (
      review_id INTEGER NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      PRIMARY KEY (review_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS saved_places (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      destination_id INTEGER NOT NULL REFERENCES destinations(id) ON DELETE CASCADE,
      collection_name TEXT NOT NULL DEFAULT 'Weekend Trips',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (user_id, destination_id)
    );

    CREATE TABLE IF NOT EXISTS travel_stories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      destination_id INTEGER REFERENCES destinations(id) ON DELETE SET NULL,
      destination_name TEXT NOT NULL,
      destination_district TEXT NOT NULL,
      destination_state TEXT NOT NULL,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      excerpt TEXT NOT NULL,
      content TEXT NOT NULL,
      cover_image TEXT,
      gallery_images_json TEXT NOT NULL DEFAULT '[]',
      safety_tips_json TEXT NOT NULL DEFAULT '[]',
      category_slug TEXT NOT NULL,
      likes_count INTEGER NOT NULL DEFAULT 0,
      comments_count INTEGER NOT NULL DEFAULT 0,
      is_sample_data INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS story_likes (
      story_id INTEGER NOT NULL REFERENCES travel_stories(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      PRIMARY KEY (story_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS story_comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      story_id INTEGER NOT NULL REFERENCES travel_stories(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS trip_plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      share_token TEXT UNIQUE,
      title TEXT NOT NULL,
      starting_location TEXT NOT NULL,
      start_lat REAL NOT NULL,
      start_lng REAL NOT NULL,
      travel_date TEXT NOT NULL,
      travellers_count INTEGER NOT NULL DEFAULT 2,
      duration_days INTEGER NOT NULL DEFAULT 1,
      max_radius_km INTEGER NOT NULL DEFAULT 100,
      budget_range TEXT NOT NULL,
      travel_style TEXT NOT NULL,
      travel_mode TEXT NOT NULL DEFAULT 'DRIVE',
      interests_json TEXT NOT NULL DEFAULT '[]',
      mode TEXT NOT NULL DEFAULT 'sample_preview',
      ai_disclaimer TEXT NOT NULL,
      total_estimated_distance_km REAL NOT NULL DEFAULT 0,
      estimated_budget_summary TEXT NOT NULL,
      safety_summary TEXT NOT NULL,
      itinerary_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type TEXT NOT NULL CHECK (type IN ('review', 'submission', 'community', 'trip', 'account', 'safety')),
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      link_url TEXT,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS recently_viewed (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      destination_id INTEGER NOT NULL REFERENCES destinations(id) ON DELETE CASCADE,
      viewed_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, destination_id)
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      topic TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS safety_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      destination_id INTEGER NOT NULL REFERENCES destinations(id) ON DELETE CASCADE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      reporter_name TEXT NOT NULL,
      report_type TEXT NOT NULL CHECK (report_type IN ('safety_hazard', 'incorrect_info', 'road_closure', 'suggested_correction')),
      details TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'resolved')),
      admin_note TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS api_usage_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      service TEXT NOT NULL,
      endpoint TEXT NOT NULL,
      status_code INTEGER NOT NULL,
      duration_ms INTEGER NOT NULL DEFAULT 0,
      error_message TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_destinations_status_cat ON destinations(verification_status, category_slug);
    CREATE INDEX IF NOT EXISTS idx_destinations_state_district ON destinations(state, district);
    CREATE INDEX IF NOT EXISTS idx_reviews_dest ON reviews(destination_id, status);
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);
  `);

  // Safe non-destructive upgrades for existing v1 databases
  ensureColumn('destinations', 'country', `TEXT NOT NULL DEFAULT 'India'`);
  ensureColumn('destinations', 'city_or_taluk', `TEXT NOT NULL DEFAULT ''`);
  ensureColumn('destinations', 'google_place_id', `TEXT`);
  ensureColumn('destinations', 'source_type', `TEXT NOT NULL DEFAULT 'hotspot_verified'`);
  ensureColumn('destinations', 'source_name', `TEXT NOT NULL DEFAULT 'HotSpot Field Record'`);
  ensureColumn('destinations', 'media_metadata_json', `TEXT NOT NULL DEFAULT '[]'`);
  ensureColumn('destinations', 'is_archived', `INTEGER NOT NULL DEFAULT 0`);
  ensureColumn('destinations', 'verified_at', `TEXT`);
  ensureColumn('trip_plans', 'share_token', `TEXT`);
  ensureColumn('trip_plans', 'travel_mode', `TEXT NOT NULL DEFAULT 'DRIVE'`);
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function estimateMountainRoadMinutes(straightKm: number): number {
  return Math.max(10, Math.round(((straightKm * 1.32) / 42) * 60));
}

export function safeJsonParse<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || !raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function mapUserRow(row: Record<string, unknown>): User {
  return {
    id: Number(row.id),
    fullName: String(row.full_name),
    username: String(row.username),
    email: String(row.email),
    role: row.role as User['role'],
    status: row.status as User['status'],
    avatarUrl: row.avatar_url ? String(row.avatar_url) : null,
    bio: String(row.bio ?? ''),
    location: String(row.location ?? ''),
    interests: safeJsonParse<string[]>(row.interests_json, []),
    notifyReviews: Boolean(row.notify_reviews),
    notifySubmissions: Boolean(row.notify_submissions),
    notifyCommunity: Boolean(row.notify_community),
    notifyTrips: Boolean(row.notify_trips),
    profilePublic: Boolean(row.profile_public),
    showSavedPublicly: Boolean(row.show_saved_publicly),
    createdAt: String(row.created_at),
  };
}

export function mapCategoryRow(row: Record<string, unknown>): Category {
  return {
    id: Number(row.id),
    slug: String(row.slug),
    name: String(row.name),
    description: String(row.description),
    iconName: String(row.icon_name),
    coverImage: row.cover_image ? String(row.cover_image) : null,
    sortOrder: Number(row.sort_order ?? 0),
    destinationCount:
      row.destination_count !== undefined && row.destination_count !== null
        ? Number(row.destination_count)
        : undefined,
  };
}

export function mapDestinationRow(
  row: Record<string, unknown>,
  refCoords?: { lat: number; lng: number },
  savedSet?: Map<number, string>,
): Destination {
  const lat = Number(row.latitude);
  const lng = Number(row.longitude);
  const id = Number(row.id);
  const dist =
    refCoords !== undefined ? Number(haversineKm(refCoords.lat, refCoords.lng, lat, lng).toFixed(1)) : undefined;

  return {
    id,
    slug: String(row.slug),
    name: String(row.name),
    categorySlug: String(row.category_slug),
    categoryName: row.category_name ? String(row.category_name) : undefined,
    country: String(row.country ?? 'India'),
    state: String(row.state),
    district: String(row.district),
    cityOrTaluk: String(row.city_or_taluk ?? row.district ?? ''),
    locality: String(row.locality),
    shortExcerpt: String(row.short_excerpt),
    description: String(row.description),
    latitude: lat,
    longitude: lng,
    googlePlaceId: row.google_place_id ? String(row.google_place_id) : null,
    sourceType: (row.source_type as DestinationSourceType) ?? 'hotspot_verified',
    sourceName: String(row.source_name ?? 'HotSpot Field Record'),
    heroImage: row.hero_image ? String(row.hero_image) : null,
    galleryImages: safeJsonParse<string[]>(row.gallery_images_json, []),
    mediaMetadata: safeJsonParse<MediaAttribution[]>(row.media_metadata_json, []),
    riskLevel: row.risk_level as RiskLevel,
    riskFactors: safeJsonParse<RiskFactors>(row.risk_factors_json, {
      terrainDifficulty: 'Not verified',
      waterDepth: 'Not verified',
      wildlifePresence: 'Not verified',
      mobileNetwork: 'Not verified',
      roadConditions: 'Not verified',
      historicalIncidents: 'Not verified',
      recommendations: [],
      warnings: [],
      emergencyGuidance: 'Dial 112 in an emergency and verify local forest/police checkpost advisories.',
      verifiedDate: null,
    }),
    entryFee: row.entry_fee ? String(row.entry_fee) : null,
    openingHours: row.opening_hours ? String(row.opening_hours) : null,
    bestSeason: row.best_season ? String(row.best_season) : null,
    recommendedTime: row.recommended_time ? String(row.recommended_time) : null,
    accessibilityInfo: row.accessibility_info ? String(row.accessibility_info) : null,
    parkingInfo: row.parking_info ? String(row.parking_info) : null,
    facilities: safeJsonParse<NearbyFacility[]>(row.facilities_json, []),
    averageRating: row.average_rating !== null && row.average_rating !== undefined ? Number(row.average_rating) : null,
    reviewCount: Number(row.review_count ?? 0),
    isSampleData: Boolean(row.is_sample_data),
    isFeatured: Boolean(row.is_featured),
    isArchived: Boolean(row.is_archived),
    verificationStatus: row.verification_status as VerificationStatus,
    submittedByUserId: row.submitted_by_user_id ? Number(row.submitted_by_user_id) : null,
    submittedByName: row.submitted_by_name ? String(row.submitted_by_name) : null,
    adminFeedback: row.admin_feedback ? String(row.admin_feedback) : null,
    verifiedAt: row.verified_at ? String(row.verified_at) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    distanceKm: dist,
    estimatedTravelMinutes: dist !== undefined ? estimateMountainRoadMinutes(dist) : undefined,
    isSaved: savedSet ? savedSet.has(id) : false,
    savedCollection: savedSet ? (savedSet.get(id) ?? null) : null,
  };
}

export function mapReviewRow(row: Record<string, unknown>, helpfulSet?: Set<number>): Review {
  const id = Number(row.id);
  return {
    id,
    destinationId: Number(row.destination_id),
    destinationName: row.destination_name ? String(row.destination_name) : undefined,
    destinationSlug: row.destination_slug ? String(row.destination_slug) : undefined,
    userId: Number(row.user_id),
    userName: String(row.user_name ?? 'Explorer'),
    userUsername: String(row.user_username ?? 'explorer'),
    userAvatar: row.user_avatar ? String(row.user_avatar) : null,
    rating: Number(row.rating),
    title: String(row.title),
    comment: String(row.comment),
    photos: safeJsonParse<string[]>(row.photos_json, []),
    helpfulCount: Number(row.helpful_count ?? 0),
    viewerHasMarkedHelpful: helpfulSet ? helpfulSet.has(id) : false,
    status: row.status as Review['status'],
    reportReason: row.report_reason ? String(row.report_reason) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function mapStoryRow(row: Record<string, unknown>, likedSet?: Set<number>): TravelStory {
  const id = Number(row.id);
  return {
    id,
    slug: String(row.slug),
    destinationId: row.destination_id ? Number(row.destination_id) : null,
    destinationName: String(row.destination_name),
    destinationDistrict: String(row.destination_district),
    destinationState: String(row.destination_state),
    userId: Number(row.user_id),
    userName: String(row.user_name ?? 'Explorer'),
    userUsername: String(row.user_username ?? 'explorer'),
    userAvatar: row.user_avatar ? String(row.user_avatar) : null,
    title: String(row.title),
    excerpt: String(row.excerpt),
    content: String(row.content),
    coverImage: row.cover_image ? String(row.cover_image) : null,
    galleryImages: safeJsonParse<string[]>(row.gallery_images_json, []),
    safetyTips: safeJsonParse<string[]>(row.safety_tips_json, []),
    categorySlug: String(row.category_slug),
    likesCount: Number(row.likes_count ?? 0),
    viewerHasLiked: likedSet ? likedSet.has(id) : false,
    commentsCount: Number(row.comments_count ?? 0),
    isSampleData: Boolean(row.is_sample_data),
    createdAt: String(row.created_at),
  };
}

export function mapCommentRow(row: Record<string, unknown>): StoryComment {
  return {
    id: Number(row.id),
    storyId: Number(row.story_id),
    userId: Number(row.user_id),
    userName: String(row.user_name ?? 'Explorer'),
    userUsername: String(row.user_username ?? 'explorer'),
    userAvatar: row.user_avatar ? String(row.user_avatar) : null,
    content: String(row.content),
    createdAt: String(row.created_at),
  };
}

export function mapTripPlanRow(row: Record<string, unknown>): TripPlan {
  return {
    id: Number(row.id),
    userId: row.user_id ? Number(row.user_id) : null,
    shareToken: row.share_token ? String(row.share_token) : null,
    title: String(row.title),
    startingLocation: String(row.starting_location),
    startLat: Number(row.start_lat),
    startLng: Number(row.start_lng),
    travelDate: String(row.travel_date),
    travellersCount: Number(row.travellers_count),
    durationDays: Number(row.duration_days),
    maxRadiusKm: Number(row.max_radius_km),
    budgetRange: String(row.budget_range),
    travelStyle: String(row.travel_style),
    travelMode: String(row.travel_mode ?? 'DRIVE'),
    interests: safeJsonParse<string[]>(row.interests_json, []),
    mode: row.mode as TripPlan['mode'],
    aiDisclaimer: String(row.ai_disclaimer),
    totalEstimatedDistanceKm: Number(row.total_estimated_distance_km),
    estimatedBudgetSummary: String(row.estimated_budget_summary),
    safetySummary: String(row.safety_summary),
    itinerary: safeJsonParse<TripTimelineStop[]>(row.itinerary_json, []),
    createdAt: String(row.created_at),
  };
}

export function mapNotificationRow(row: Record<string, unknown>): NotificationItem {
  return {
    id: Number(row.id),
    userId: Number(row.user_id),
    type: row.type as NotificationItem['type'],
    title: String(row.title),
    message: String(row.message),
    linkUrl: row.link_url ? String(row.link_url) : null,
    isRead: Boolean(row.is_read),
    createdAt: String(row.created_at),
  };
}

export function mapSavedPlaceRow(row: Record<string, unknown>, refCoords?: { lat: number; lng: number }): SavedPlaceItem {
  const dest = mapDestinationRow(row, refCoords, new Map([[Number(row.destination_id), String(row.collection_name)]]));
  return {
    id: Number(row.saved_id),
    destinationId: Number(row.destination_id),
    collectionName: String(row.collection_name),
    notes: String(row.saved_notes ?? ''),
    createdAt: String(row.saved_created_at),
    destination: dest,
  };
}

export function mapSafetyReportRow(row: Record<string, unknown>): SafetyObservationReport {
  return {
    id: Number(row.id),
    destinationId: Number(row.destination_id),
    destinationName: String(row.destination_name ?? ''),
    destinationSlug: String(row.destination_slug ?? ''),
    userId: row.user_id ? Number(row.user_id) : null,
    reporterName: String(row.reporter_name ?? 'Explorer'),
    reportType: row.report_type as SafetyObservationReport['reportType'],
    details: String(row.details),
    status: row.status as SafetyObservationReport['status'],
    adminNote: row.admin_note ? String(row.admin_note) : null,
    createdAt: String(row.created_at),
  };
}

export function recalculateDestinationRating(destinationId: number): void {
  const stats = db
    .prepare(
      `SELECT COUNT(*) AS cnt, AVG(rating) AS avg_rating
       FROM reviews
       WHERE destination_id = ? AND status = 'published'`,
    )
    .get(destinationId) as { cnt: number; avg_rating: number | null } | undefined;

  const count = Number(stats?.cnt ?? 0);
  const avg =
    count > 0 && stats?.avg_rating !== null && stats?.avg_rating !== undefined
      ? Number(Number(stats.avg_rating).toFixed(1))
      : null;

  db.prepare(`UPDATE destinations SET average_rating = ?, review_count = ? WHERE id = ?`).run(
    avg,
    count,
    destinationId,
  );
}

export function createNotification(
  userId: number,
  type: NotificationItem['type'],
  title: string,
  message: string,
  linkUrl: string | null = null,
): void {
  db.prepare(
    `INSERT INTO notifications (user_id, type, title, message, link_url) VALUES (?, ?, ?, ?, ?)`,
  ).run(userId, type, title, message, linkUrl);
}
