export type UserRole = 'user' | 'admin';
export type UserStatus = 'active' | 'suspended';
export type RiskLevel = 'low' | 'medium' | 'high';
export type VerificationStatus = 'approved' | 'pending' | 'under_review' | 'rejected' | 'changes_requested';
export type DestinationSourceType =
  | 'hotspot_verified'
  | 'official_tourism'
  | 'community'
  | 'google_places';

export interface MediaAttribution {
  url: string;
  source: string;
  attribution: string;
  license: string;
  sourceUrl: string;
}

export interface User {
  id: number;
  fullName: string;
  username: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  avatarUrl: string | null;
  bio: string;
  location: string;
  interests: string[];
  notifyReviews: boolean;
  notifySubmissions: boolean;
  notifyCommunity: boolean;
  notifyTrips: boolean;
  profilePublic: boolean;
  showSavedPublicly: boolean;
  createdAt: string;
}

export interface Category {
  id: number;
  slug: string;
  name: string;
  description: string;
  iconName: string;
  coverImage: string | null;
  destinationCount?: number;
  sortOrder: number;
}

export interface RiskFactors {
  terrainDifficulty: string;
  waterDepth: string;
  wildlifePresence: string;
  mobileNetwork: string;
  roadConditions: string;
  seasonalRestrictions?: string;
  historicalIncidents: string;
  recommendations: string[];
  warnings: string[];
  emergencyGuidance: string;
  verifiedDate: string | null;
  assessmentSource?: string;
}

export interface NearbyFacility {
  type:
    | 'Restaurant'
    | 'Cafe'
    | 'Tea Shop'
    | 'Petrol Station'
    | 'Hospital'
    | 'Pharmacy'
    | 'Parking Area'
    | 'Hotel'
    | 'Lodge'
    | 'Resort'
    | 'ATM'
    | 'Public Transport'
    | 'Local Shop';
  name: string;
  distanceKm: number | null;
  note?: string;
  googleMapsUri?: string | null;
  rating?: number | null;
  openNow?: boolean | null;
  phoneNumber?: string | null;
}

export interface Destination {
  id: number;
  slug: string;
  name: string;
  categorySlug: string;
  categoryName?: string;
  country: string;
  state: string;
  district: string;
  cityOrTaluk: string;
  locality: string;
  shortExcerpt: string;
  description: string;
  latitude: number;
  longitude: number;
  googlePlaceId: string | null;
  sourceType: DestinationSourceType;
  sourceName: string;
  heroImage: string | null;
  galleryImages: string[];
  mediaMetadata: MediaAttribution[];
  riskLevel: RiskLevel;
  riskFactors: RiskFactors;
  entryFee: string | null;
  openingHours: string | null;
  bestSeason: string | null;
  recommendedTime: string | null;
  accessibilityInfo: string | null;
  parkingInfo: string | null;
  facilities: NearbyFacility[];
  averageRating: number | null;
  reviewCount: number;
  isSampleData: boolean;
  isFeatured: boolean;
  isArchived: boolean;
  verificationStatus: VerificationStatus;
  submittedByUserId: number | null;
  submittedByName?: string | null;
  adminFeedback: string | null;
  verifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
  distanceKm?: number;
  estimatedTravelMinutes?: number;
  isSaved?: boolean;
  savedCollection?: string | null;
}

export interface GooglePlacePhotoRef {
  name: string;
  widthPx: number;
  heightPx: number;
  authorAttributions: Array<{
    displayName: string;
    uri: string | null;
  }>;
}

export interface GooglePlaceLiveResult {
  placeId: string;
  name: string;
  formattedAddress: string;
  latitude: number;
  longitude: number;
  googleMapsUri: string;
  primaryType: string | null;
  types: string[];
  rating: number | null;
  userRatingCount: number | null;
  openNow: boolean | null;
  weekdayDescriptions: string[];
  phoneNumber: string | null;
  websiteUri: string | null;
  photos: GooglePlacePhotoRef[];
  distanceKm?: number;
  sourceType: 'google_places';
}

export interface Review {
  id: number;
  destinationId: number;
  destinationName?: string;
  destinationSlug?: string;
  userId: number;
  userName: string;
  userUsername: string;
  userAvatar: string | null;
  rating: number;
  title: string;
  comment: string;
  photos: string[];
  helpfulCount: number;
  viewerHasMarkedHelpful?: boolean;
  status: 'published' | 'reported' | 'hidden';
  reportReason?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StoryComment {
  id: number;
  storyId: number;
  userId: number;
  userName: string;
  userUsername: string;
  userAvatar: string | null;
  content: string;
  createdAt: string;
}

export interface TravelStory {
  id: number;
  slug: string;
  destinationId: number | null;
  destinationName: string;
  destinationDistrict: string;
  destinationState: string;
  userId: number;
  userName: string;
  userUsername: string;
  userAvatar: string | null;
  title: string;
  excerpt: string;
  content: string;
  coverImage: string | null;
  galleryImages: string[];
  safetyTips: string[];
  categorySlug: string;
  likesCount: number;
  viewerHasLiked?: boolean;
  commentsCount: number;
  isSampleData: boolean;
  createdAt: string;
  comments?: StoryComment[];
}

export interface SavedPlaceItem {
  id: number;
  destinationId: number;
  collectionName: string;
  notes: string;
  createdAt: string;
  destination: Destination;
}

export interface TripTimelineStop {
  timeOfDay: 'Morning' | 'Afternoon' | 'Evening' | 'Return';
  timeLabel: string;
  title: string;
  destinationId?: number;
  destinationSlug?: string;
  destinationName?: string;
  googlePlaceId?: string;
  categoryName?: string;
  latitude?: number;
  longitude?: number;
  distanceFromPrevKm?: number;
  estimatedDriveMinutes?: number;
  riskLevel?: RiskLevel;
  notes: string;
  facilitiesHint?: string;
}

export interface TripPlan {
  id: number;
  userId: number | null;
  shareToken: string | null;
  title: string;
  startingLocation: string;
  startLat: number;
  startLng: number;
  travelDate: string;
  travellersCount: number;
  durationDays: number;
  maxRadiusKm: number;
  budgetRange: string;
  travelStyle: string;
  travelMode: string;
  interests: string[];
  mode: 'ai' | 'sample_preview';
  aiDisclaimer: string;
  totalEstimatedDistanceKm: number;
  estimatedBudgetSummary: string;
  safetySummary: string;
  itinerary: TripTimelineStop[];
  createdAt: string;
}

export interface NotificationItem {
  id: number;
  userId: number;
  type: 'review' | 'submission' | 'community' | 'trip' | 'account' | 'safety';
  title: string;
  message: string;
  linkUrl: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface WeatherForecastDay {
  date: string;
  tempMaxC: number;
  tempMinC: number;
  precipitationProbability: number | null;
  weatherCode: number;
  conditionLabel: string;
}

export interface WeatherResponse {
  available: boolean;
  source: string;
  message?: string;
  current?: {
    temperatureC: number;
    windSpeedKmh: number;
    weatherCode: number;
    conditionLabel: string;
    observedAt: string;
  };
  daily?: WeatherForecastDay[];
}

export type GoogleTravelMode = 'DRIVE' | 'WALK' | 'TWO_WHEELER' | 'TRANSIT';

export interface RoutePreviewResponse {
  available: boolean;
  provider: string;
  travelMode: GoogleTravelMode;
  message?: string;
  straightLineKm: number;
  routes: Array<{
    label: string;
    distanceKm: number;
    durationMinutes: number;
    geometry: Array<[number, number]>;
    waypointOrder?: number[];
  }>;
}

export interface SafetyObservationReport {
  id: number;
  destinationId: number;
  destinationName: string;
  destinationSlug: string;
  userId: number | null;
  reporterName: string;
  reportType: 'safety_hazard' | 'incorrect_info' | 'road_closure' | 'suggested_correction';
  details: string;
  status: 'open' | 'reviewed' | 'resolved';
  adminNote: string | null;
  createdAt: string;
}

export interface CapabilitiesConfig {
  googleMapsBrowserConfigured: boolean;
  googleMapsServerConfigured: boolean;
  placesApiEnabled: boolean;
  routesApiEnabled: boolean;
  aiConfigured: boolean;
  aiProvider: string | null;
  weatherProvider: string;
}

export interface AdminOverviewStats {
  totalUsers: number;
  activeUsers: number;
  totalDestinations: number;
  verifiedDestinations: number;
  pendingSubmissions: number;
  communityContributions: number;
  totalReviews: number;
  reportedReviews: number;
  openSafetyReports: number;
  totalStories: number;
  stateDistribution: Array<{ state: string; count: number }>;
  categoryDistribution: Array<{ name: string; slug: string; count: number }>;
  districtDistribution: Array<{ district: string; state: string; count: number }>;
  apiUsageSummary: Array<{ service: string; totalCalls: number; errorCalls: number; avgLatencyMs: number }>;
  recentActivity: Array<{
    id: string;
    kind: 'submission' | 'review' | 'story' | 'user' | 'safety';
    summary: string;
    createdAt: string;
  }>;
}
