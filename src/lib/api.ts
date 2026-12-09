import type {
  AdminOverviewStats,
  CapabilitiesConfig,
  Category,
  Destination,
  GooglePlaceLiveResult,
  GoogleTravelMode,
  NearbyFacility,
  NotificationItem,
  Review,
  RoutePreviewResponse,
  SafetyObservationReport,
  SavedPlaceItem,
  StoryComment,
  TravelStory,
  TripPlan,
  User,
  WeatherResponse,
} from '@shared/types';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const isFormData = options.body instanceof FormData;
  const headers: Record<string, string> = isFormData ? {} : { 'Content-Type': 'application/json' };

  const res = await fetch(url, {
    credentials: 'include',
    ...options,
    headers: {
      ...headers,
      ...(options.headers as Record<string, string> | undefined),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(
      (data as { error?: string }).error || `Request failed with status ${res.status}`,
      res.status,
    );
  }
  return data as T;
}

export interface DistrictSummary {
  state: string;
  totalDestinations: number;
  districts: Array<{
    district: string;
    state: string;
    destinationCount: number;
    coverImage: string | null;
    cities: string[];
  }>;
}

export interface DashboardPayload {
  counts: {
    savedDestinations: number;
    myReviews: number;
    myContributions: number;
    myTripPlans: number;
  };
  recentlyViewed: Destination[];
  recommendations: Destination[];
  myReviews: Review[];
  myContributions: Destination[];
  myStories: TravelStory[];
}

export const api = {
  getCapabilities: () => request<CapabilitiesConfig>('/api/config/capabilities'),

  // Auth
  me: () => request<{ user: User | null }>('/api/auth/me'),
  login: (body: { email: string; password: string; rememberMe?: boolean }) =>
    request<{ user: User }>('/api/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  register: (body: { fullName: string; email: string; password: string; location?: string }) =>
    request<{ user: User }>('/api/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  logout: () => request<{ success: boolean }>('/api/auth/logout', { method: 'POST' }),
  forgotPassword: (email: string) =>
    request<{ message: string; devResetToken?: string }>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  resetPassword: (token: string, newPassword: string) =>
    request<{ message: string }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, newPassword }),
    }),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ message: string }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),
  updateProfile: (body: Partial<User>) =>
    request<{ user: User }>('/api/profile', { method: 'PATCH', body: JSON.stringify(body) }),
  deleteAccount: (password: string) =>
    request<{ success: boolean }>('/api/account', {
      method: 'DELETE',
      body: JSON.stringify({ password }),
    }),

  uploadImage: async (file: File): Promise<string> => {
    const fd = new FormData();
    fd.append('image', file);
    const res = await request<{ url: string }>('/api/uploads', { method: 'POST', body: fd });
    return res.url;
  },

  // Google Maps Platform Proxies
  autocompletePlaces: (input: string, lat?: number, lng?: number) => {
    const qs = new URLSearchParams({ input });
    if (lat !== undefined && lng !== undefined) {
      qs.set('lat', String(lat));
      qs.set('lng', String(lng));
    }
    return request<{
      configured: boolean;
      suggestions: Array<{ placeId: string; text: string; secondaryText: string }>;
    }>(`/api/places/autocomplete?${qs.toString()}`);
  },
  searchPlacesText: (textQuery: string, lat?: number, lng?: number, radiusKm = 50) =>
    request<{ configured: boolean; places: GooglePlaceLiveResult[]; error?: string }>(
      '/api/places/text-search',
      {
        method: 'POST',
        body: JSON.stringify({ textQuery, lat, lng, radiusKm }),
      },
    ),
  searchPlacesNearby: (lat: number, lng: number, radiusKm: number, includedTypes: string[]) =>
    request<{ configured: boolean; places: GooglePlaceLiveResult[]; error?: string }>(
      '/api/places/nearby',
      {
        method: 'POST',
        body: JSON.stringify({ lat, lng, radiusKm, includedTypes }),
      },
    ),
  getPlaceDetails: (placeId: string) =>
    request<{ configured: boolean; place: GooglePlaceLiveResult | null; error?: string }>(
      `/api/places/${encodeURIComponent(placeId)}`,
    ),
  computeRoute: (payload: {
    origin: { lat: number; lng: number };
    destination: { lat: number; lng: number };
    intermediates?: Array<{ lat: number; lng: number }>;
    travelMode?: GoogleTravelMode;
    optimizeWaypoints?: boolean;
  }) =>
    request<RoutePreviewResponse>('/api/routes/compute', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Discovery
  getCategories: () => request<{ categories: Category[] }>('/api/categories'),
  getDistricts: () => request<{ states: DistrictSummary[] }>('/api/districts'),
  getDestinations: (params: Record<string, string | number | boolean | undefined> = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '' && v !== null) {
        qs.set(k, String(v));
      }
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ destinations: Destination[]; total: number }>(`/api/destinations${suffix}`);
  },
  getDestination: (slug: string, coords?: { lat: number; lng: number }) => {
    const qs = coords ? `?lat=${coords.lat}&lng=${coords.lng}` : '';
    return request<{ destination: Destination; similarDestinations: Destination[] }>(
      `/api/destinations/${encodeURIComponent(slug)}${qs}`,
    );
  },
  getWeather: (slug: string) =>
    request<WeatherResponse>(`/api/destinations/${encodeURIComponent(slug)}/weather`),
  getRoutePreview: (
    slug: string,
    startLat: number,
    startLng: number,
    mode: GoogleTravelMode = 'DRIVE',
  ) =>
    request<RoutePreviewResponse>(
      `/api/destinations/${encodeURIComponent(slug)}/route?startLat=${startLat}&startLng=${startLng}&mode=${mode}`,
    ),
  getLiveFacilities: (slug: string) =>
    request<{ configured: boolean; facilities: NearbyFacility[] }>(
      `/api/destinations/${encodeURIComponent(slug)}/facilities-live`,
    ),
  reportSafety: (
    slug: string,
    payload: { reportType: SafetyObservationReport['reportType']; details: string; reporterName?: string },
  ) =>
    request<{ message: string }>(`/api/destinations/${encodeURIComponent(slug)}/safety-report`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  submitDestination: (payload: Record<string, unknown>) =>
    request<{ destination: Destination }>('/api/destinations/submit', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Reviews
  getReviews: (slug: string, sort: 'recent' | 'helpful' = 'recent') =>
    request<{ reviews: Review[]; distribution: Record<number, number> }>(
      `/api/destinations/${encodeURIComponent(slug)}/reviews?sort=${sort}`,
    ),
  createReview: (
    slug: string,
    payload: { rating: number; title: string; comment: string; photos?: string[] },
  ) =>
    request<{ review: Review }>(`/api/destinations/${encodeURIComponent(slug)}/reviews`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateReview: (id: number, payload: { rating: number; title: string; comment: string }) =>
    request<{ review: Review }>(`/api/reviews/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteReview: (id: number) => request<{ success: boolean }>(`/api/reviews/${id}`, { method: 'DELETE' }),
  toggleReviewHelpful: (id: number) =>
    request<{ helpfulCount: number; marked: boolean }>(`/api/reviews/${id}/helpful`, {
      method: 'POST',
    }),
  reportReview: (id: number, reason: string) =>
    request<{ message: string }>(`/api/reviews/${id}/report`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  // Saved
  getSaved: () => request<{ saved: SavedPlaceItem[] }>('/api/saved'),
  toggleSaveDestination: (
    destinationId: number,
    options?: { collectionName?: string; notes?: string; forceSave?: boolean; toggle?: boolean },
  ) =>
    request<{ saved: boolean; collectionName: string | null }>('/api/saved', {
      method: 'POST',
      body: JSON.stringify({ destinationId, ...options }),
    }),
  updateSavedDestination: (destinationId: number, collectionName: string, notes: string) =>
    request<{ success: boolean }>(`/api/saved/${destinationId}`, {
      method: 'PATCH',
      body: JSON.stringify({ collectionName, notes }),
    }),
  removeSavedDestination: (destinationId: number) =>
    request<{ success: boolean }>(`/api/saved/${destinationId}`, { method: 'DELETE' }),

  // Community Stories
  getStories: (params: { q?: string; category?: string; sort?: 'latest' | 'trending' } = {}) => {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.category) qs.set('category', params.category);
    if (params.sort) qs.set('sort', params.sort);
    const s = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ stories: TravelStory[] }>(`/api/stories${s}`);
  },
  getStory: (slug: string) =>
    request<{ story: TravelStory; relatedDestination: Destination | null }>(
      `/api/stories/${encodeURIComponent(slug)}`,
    ),
  createStory: (payload: Record<string, unknown>) =>
    request<{ story: TravelStory }>('/api/stories', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  toggleStoryLike: (id: number) =>
    request<{ likesCount: number; liked: boolean }>(`/api/stories/${id}/like`, { method: 'POST' }),
  addStoryComment: (id: number, content: string) =>
    request<{ comment: StoryComment }>(`/api/stories/${id}/comments`, {
      method: 'POST',
      body: JSON.stringify({ content }),
    }),

  // Trip Planner & Shareable Trips
  generateTrip: (payload: Record<string, unknown>) =>
    request<{ planPreview: Omit<TripPlan, 'id' | 'userId' | 'createdAt' | 'shareToken'> }>(
      '/api/planner/generate',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),
  getTrips: () => request<{ trips: TripPlan[] }>('/api/trips'),
  getSharedTrip: (shareToken: string) =>
    request<{ sharedTrip: Omit<TripPlan, 'id' | 'userId' | 'createdAt' | 'shareToken' | 'maxRadiusKm' | 'budgetRange' | 'interests'> }>(
      `/api/trips/shared/${encodeURIComponent(shareToken)}`,
    ),
  saveTrip: (payload: Record<string, unknown>) =>
    request<{ trip: TripPlan }>('/api/trips', { method: 'POST', body: JSON.stringify(payload) }),
  updateTrip: (id: number, payload: { title?: string; itinerary?: TripPlan['itinerary'] }) =>
    request<{ trip: TripPlan }>(`/api/trips/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteTrip: (id: number) => request<{ success: boolean }>(`/api/trips/${id}`, { method: 'DELETE' }),

  // Dashboard & Notifications
  getDashboard: () => request<DashboardPayload>('/api/user/dashboard'),
  getNotifications: () =>
    request<{ notifications: NotificationItem[]; unreadCount: number }>('/api/notifications'),
  markNotificationsRead: (id?: number) =>
    request<{ success: boolean }>('/api/notifications/mark-read', {
      method: 'POST',
      body: JSON.stringify({ id }),
    }),

  sendContact: (payload: { name: string; email: string; topic: string; message: string }) =>
    request<{ message: string }>('/api/contact', { method: 'POST', body: JSON.stringify(payload) }),

  // Admin 2.0
  adminOverview: () => request<{ overview: AdminOverviewStats }>('/api/admin/overview'),
  adminDestinations: () => request<{ destinations: Destination[] }>('/api/admin/destinations'),
  adminCreateDestination: (payload: Record<string, unknown>) =>
    request<{ destination: Destination }>('/api/admin/destinations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  adminUpdateDestination: (id: number, payload: Record<string, unknown>) =>
    request<{ destination: Destination }>(`/api/admin/destinations/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  adminDeleteDestination: (id: number) =>
    request<{ success: boolean }>(`/api/admin/destinations/${id}`, { method: 'DELETE' }),
  adminInspectPlaces: (query: string, lat?: number, lng?: number) =>
    request<{
      configured: boolean;
      places: Array<
        GooglePlaceLiveResult & { possibleDuplicate: { id: number; name: string; slug: string } | null }
      >;
      error?: string;
    }>('/api/admin/places-inspect', {
      method: 'POST',
      body: JSON.stringify({ query, lat, lng }),
    }),
  adminSubmissions: () => request<{ submissions: Destination[] }>('/api/admin/submissions'),
  adminVerifySubmission: (
    id: number,
    action: 'approve' | 'under_review' | 'reject' | 'request_changes',
    feedback: string,
  ) =>
    request<{ status: string; feedback: string | null }>(`/api/admin/submissions/${id}/verify`, {
      method: 'POST',
      body: JSON.stringify({ action, feedback }),
    }),
  adminUsers: () => request<{ users: User[] }>('/api/admin/users'),
  adminUpdateUser: (id: number, payload: { status?: 'active' | 'suspended'; role?: 'user' | 'admin' }) =>
    request<{ user: User }>(`/api/admin/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  adminReviews: () => request<{ reviews: Review[] }>('/api/admin/reviews'),
  adminModerateReview: (id: number, status: 'published' | 'hidden') =>
    request<{ success: boolean }>(`/api/admin/reviews/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  adminSafetyReports: () => request<{ reports: SafetyObservationReport[] }>('/api/admin/safety-reports'),
  adminResolveSafetyReport: (id: number, status: 'open' | 'reviewed' | 'resolved', adminNote: string) =>
    request<{ success: boolean }>(`/api/admin/safety-reports/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, adminNote }),
    }),
  adminCreateCategory: (payload: Record<string, unknown>) =>
    request<{ success: boolean }>('/api/admin/categories', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  adminUpdateCategory: (id: number, payload: Record<string, unknown>) =>
    request<{ success: boolean }>(`/api/admin/categories/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  adminDeleteCategory: (id: number) =>
    request<{ success: boolean }>(`/api/admin/categories/${id}`, { method: 'DELETE' }),
};
