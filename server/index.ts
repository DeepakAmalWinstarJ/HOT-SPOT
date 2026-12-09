import './env-bootstrap.js';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import multer from 'multer';
import { z } from 'zod';
import type { GoogleTravelMode } from '../shared/types.js';
import {
  attachCurrentUser,
  clearUserSession,
  createUserSession,
  hashPassword,
  requireAdmin,
  requireAuth,
  verifyPassword,
  type AuthenticatedRequest,
} from './auth.js';
import {
  createNotification,
  db,
  haversineKm,
  mapCategoryRow,
  mapCommentRow,
  mapDestinationRow,
  mapNotificationRow,
  mapReviewRow,
  mapSafetyReportRow,
  mapSavedPlaceRow,
  mapStoryRow,
  mapTripPlanRow,
  mapUserRow,
  recalculateDestinationRating,
  slugify,
} from './db.js';
import {
  autocompleteGooglePlaces,
  computeGoogleRoute,
  fetchGoogleNearbyFacilities,
  fetchGooglePlacePhotoBuffer,
  getGooglePlaceDetails,
  searchGooglePlacesNearby,
  searchGooglePlacesText,
} from './googleMaps.js';
import { seedIfEmpty } from './seed.js';
import {
  fetchLiveWeather,
  generateTripItinerary,
  getCapabilities,
} from './services.js';

seedIfEmpty();

const app = express();
const PORT = Number(process.env.PORT ?? 4000);

const uploadsDir = path.resolve(process.cwd(), 'uploads');
fs.mkdirSync(uploadsDir, { recursive: true });

app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());
app.use(attachCurrentUser);
app.use('/uploads', express.static(uploadsDir));

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeExt = ['.jpg', '.jpeg', '.png', '.webp'].includes(ext) ? ext : '.jpg';
    cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) {
      cb(new Error('Only image files are permitted.'));
      return;
    }
    cb(null, true);
  },
});

function getUserSavedMap(userId?: number): Map<number, string> {
  const map = new Map<number, string>();
  if (!userId) return map;
  const rows = db
    .prepare('SELECT destination_id, collection_name FROM saved_places WHERE user_id = ?')
    .all(userId) as Array<{ destination_id: number; collection_name: string }>;
  for (const r of rows) {
    map.set(Number(r.destination_id), String(r.collection_name));
  }
  return map;
}

// Health & Capabilities
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'hotspot-2-api', timestamp: new Date().toISOString() });
});

app.get('/api/config/capabilities', (_req, res) => {
  res.json(getCapabilities());
});

// ---------------------- AUTHENTICATION ----------------------
app.get('/api/auth/me', (req: AuthenticatedRequest, res) => {
  res.json({ user: req.currentUser ?? null });
});

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.'),
  email: z.string().trim().email('Enter a valid email address.').toLowerCase(),
  password: z.string().min(8, 'Password must be at least 8 characters.'),
  location: z.string().trim().optional(),
});

app.post('/api/auth/register', (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid registration data.' });
    return;
  }

  const { fullName, email, password, location } = parsed.data;
  const existingEmail = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existingEmail) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const baseUsername = slugify(fullName.split(' ')[0] || email.split('@')[0]) || 'explorer';
  let username = baseUsername;
  let counter = 1;
  while (db.prepare('SELECT id FROM users WHERE username = ?').get(username)) {
    counter += 1;
    username = `${baseUsername}${counter}`;
  }

  const passwordHash = hashPassword(password);
  const result = db
    .prepare(
      `INSERT INTO users (full_name, username, email, password_hash, role, status, location, interests_json)
       VALUES (?, ?, ?, ?, 'user', 'active', ?, ?)`,
    )
    .run(
      fullName,
      username,
      email,
      passwordHash,
      location || 'Coimbatore, Tamil Nadu',
      JSON.stringify(['Waterfalls', 'Viewpoints']),
    );

  const userId = Number(result.lastInsertRowid);
  createNotification(
    userId,
    'account',
    'Welcome to HotSpot 2.0',
    'Your explorer profile is ready. Start discovering hidden spots across India.',
    '/explore',
  );

  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, unknown>;
  createUserSession(userId, res, true);
  res.status(201).json({ user: mapUserRow(userRow) });
});

const loginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1),
  rememberMe: z.boolean().optional(),
});

app.post('/api/auth/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a valid email and password.' });
    return;
  }

  const { email, password, rememberMe } = parsed.data;
  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as
    | (Record<string, unknown> & { password_hash: string; status: string })
    | undefined;

  if (!row || !verifyPassword(password, row.password_hash)) {
    res.status(401).json({ error: 'Incorrect email or password.' });
    return;
  }

  if (row.status !== 'active') {
    res.status(403).json({ error: 'This account has been suspended. Please contact support.' });
    return;
  }

  const user = mapUserRow(row);
  createUserSession(user.id, res, rememberMe !== false);
  res.json({ user });
});

app.post('/api/auth/logout', (req, res) => {
  clearUserSession(req, res);
  res.json({ success: true });
});

app.post('/api/auth/forgot-password', (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  if (!email) {
    res.status(400).json({ error: 'Email address is required.' });
    return;
  }
  const userRow = db.prepare('SELECT id FROM users WHERE email = ?').get(email) as { id: number } | undefined;
  let devResetToken: string | undefined;

  if (userRow) {
    const rawToken = crypto.randomBytes(16).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    db.prepare('INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES (?, ?, ?)').run(
      userRow.id,
      tokenHash,
      expiresAt,
    );
    if (process.env.NODE_ENV !== 'production') {
      devResetToken = rawToken;
    }
  }

  res.json({
    message:
      'If an account matches this email, password reset instructions have been prepared.',
    devResetToken,
  });
});

app.post('/api/auth/reset-password', (req, res) => {
  const token = String(req.body?.token ?? '').trim();
  const newPassword = String(req.body?.newPassword ?? '');
  if (!token || newPassword.length < 8) {
    res.status(400).json({ error: 'Valid reset token and new password (8+ chars) required.' });
    return;
  }

  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const resetRow = db
    .prepare('SELECT * FROM password_resets WHERE token_hash = ? AND used = 0 ORDER BY id DESC LIMIT 1')
    .get(tokenHash) as { id: number; user_id: number; expires_at: string } | undefined;

  if (!resetRow || new Date(resetRow.expires_at).getTime() < Date.now()) {
    res.status(400).json({ error: 'Reset token is invalid or expired.' });
    return;
  }

  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(
    hashPassword(newPassword),
    resetRow.user_id,
  );
  db.prepare('UPDATE password_resets SET used = 1 WHERE id = ?').run(resetRow.id);
  res.json({ message: 'Password updated successfully.' });
});

app.post('/api/auth/change-password', requireAuth, (req: AuthenticatedRequest, res) => {
  const currentPassword = String(req.body?.currentPassword ?? '');
  const newPassword = String(req.body?.newPassword ?? '');
  if (newPassword.length < 8) {
    res.status(400).json({ error: 'New password must be at least 8 characters.' });
    return;
  }

  const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.currentUser!.id) as {
    password_hash: string;
  };
  if (!verifyPassword(currentPassword, row.password_hash)) {
    res.status(400).json({ error: 'Current password does not match.' });
    return;
  }

  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(
    hashPassword(newPassword),
    req.currentUser!.id,
  );
  res.json({ message: 'Password changed successfully.' });
});

// ---------------------- PROFILE & UPLOADS ----------------------
app.patch('/api/profile', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.currentUser!.id;
  const body = req.body ?? {};
  const fullName =
    typeof body.fullName === 'string' && body.fullName.trim().length >= 2
      ? body.fullName.trim()
      : req.currentUser!.fullName;
  const bio = typeof body.bio === 'string' ? body.bio.trim().slice(0, 400) : req.currentUser!.bio;
  const location =
    typeof body.location === 'string' ? body.location.trim().slice(0, 120) : req.currentUser!.location;
  const avatarUrl = typeof body.avatarUrl === 'string' ? body.avatarUrl : req.currentUser!.avatarUrl;
  const interests = Array.isArray(body.interests)
    ? body.interests.map(String).slice(0, 12)
    : req.currentUser!.interests;

  const notifyReviews =
    body.notifyReviews !== undefined ? Number(Boolean(body.notifyReviews)) : Number(req.currentUser!.notifyReviews);
  const notifySubmissions =
    body.notifySubmissions !== undefined
      ? Number(Boolean(body.notifySubmissions))
      : Number(req.currentUser!.notifySubmissions);
  const notifyCommunity =
    body.notifyCommunity !== undefined
      ? Number(Boolean(body.notifyCommunity))
      : Number(req.currentUser!.notifyCommunity);
  const notifyTrips =
    body.notifyTrips !== undefined ? Number(Boolean(body.notifyTrips)) : Number(req.currentUser!.notifyTrips);
  const profilePublic =
    body.profilePublic !== undefined ? Number(Boolean(body.profilePublic)) : Number(req.currentUser!.profilePublic);
  const showSavedPublicly =
    body.showSavedPublicly !== undefined
      ? Number(Boolean(body.showSavedPublicly))
      : Number(req.currentUser!.showSavedPublicly);

  db.prepare(
    `UPDATE users SET
      full_name = ?, bio = ?, location = ?, avatar_url = ?, interests_json = ?,
      notify_reviews = ?, notify_submissions = ?, notify_community = ?, notify_trips = ?,
      profile_public = ?, show_saved_publicly = ?
     WHERE id = ?`,
  ).run(
    fullName,
    bio,
    location,
    avatarUrl,
    JSON.stringify(interests),
    notifyReviews,
    notifySubmissions,
    notifyCommunity,
    notifyTrips,
    profilePublic,
    showSavedPublicly,
    userId,
  );

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, unknown>;
  res.json({ user: mapUserRow(updated) });
});

app.delete('/api/account', requireAuth, (req: AuthenticatedRequest, res) => {
  const password = String(req.body?.password ?? '');
  const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.currentUser!.id) as {
    password_hash: string;
  };
  if (!verifyPassword(password, row.password_hash)) {
    res.status(400).json({ error: 'Password confirmation failed.' });
    return;
  }
  db.prepare('DELETE FROM users WHERE id = ?').run(req.currentUser!.id);
  clearUserSession(req, res);
  res.json({ success: true });
});

app.post('/api/uploads', requireAuth, upload.single('image'), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'Please select an image file to upload (max 5MB).' });
    return;
  }
  res.status(201).json({ url: `/uploads/${req.file.filename}` });
});

// ---------------------- GOOGLE MAPS PLATFORM PROXIES ----------------------
app.get('/api/places/autocomplete', async (req, res) => {
  const input = String(req.query.input ?? '');
  const lat = req.query.lat ? Number(req.query.lat) : undefined;
  const lng = req.query.lng ? Number(req.query.lng) : undefined;
  const result = await autocompleteGooglePlaces({ input, lat, lng });
  res.json(result);
});

app.post('/api/places/text-search', async (req, res) => {
  const textQuery = String(req.body?.textQuery ?? '').trim();
  if (textQuery.length < 2) {
    res.status(400).json({ error: 'Search query must be at least 2 characters.' });
    return;
  }
  const lat = req.body?.lat !== undefined ? Number(req.body.lat) : undefined;
  const lng = req.body?.lng !== undefined ? Number(req.body.lng) : undefined;
  const radiusMeters = req.body?.radiusKm ? Number(req.body.radiusKm) * 1000 : 50000;
  const result = await searchGooglePlacesText({ textQuery, lat, lng, radiusMeters });
  res.json(result);
});

app.post('/api/places/nearby', async (req, res) => {
  const lat = Number(req.body?.lat ?? 11.0168);
  const lng = Number(req.body?.lng ?? 76.9558);
  const radiusMeters = Number(req.body?.radiusKm ?? 25) * 1000;
  const includedTypes = Array.isArray(req.body?.includedTypes)
    ? req.body.includedTypes.map(String)
    : ['tourist_attraction', 'natural_feature', 'park'];
  const result = await searchGooglePlacesNearby({ lat, lng, radiusMeters, includedTypes });
  res.json(result);
});

// Note: Must be registered before /api/places/:placeId
app.get('/api/places/photo', async (req, res) => {
  const photoName = String(req.query.name ?? '').trim();
  const maxWidthPx = Number(req.query.maxWidthPx ?? 900);
  if (!photoName || !photoName.startsWith('places/')) {
    res.status(400).json({ error: 'Valid Google photo resource reference required.' });
    return;
  }
  const result = await fetchGooglePlacePhotoBuffer(photoName, maxWidthPx);
  if (!result.ok || !result.buffer) {
    res.status(result.status).json({ error: 'Photo unavailable.' });
    return;
  }
  res.setHeader('Content-Type', result.contentType || 'image/jpeg');
  res.setHeader('Cache-Control', 'private, max-age=1800');
  res.send(result.buffer);
});

app.get('/api/places/:placeId', async (req, res) => {
  const result = await getGooglePlaceDetails(req.params.placeId);
  res.json(result);
});

app.post('/api/routes/compute', async (req, res) => {
  const origin = req.body?.origin as { lat: number; lng: number } | undefined;
  const destination = req.body?.destination as { lat: number; lng: number } | undefined;
  const intermediates = Array.isArray(req.body?.intermediates)
    ? (req.body.intermediates as Array<{ lat: number; lng: number }>)
    : undefined;
  const travelMode = (req.body?.travelMode as GoogleTravelMode) || 'DRIVE';
  const optimizeWaypoints = Boolean(req.body?.optimizeWaypoints);

  if (!origin || !destination) {
    res.status(400).json({ error: 'Origin and destination coordinates are required.' });
    return;
  }

  const route = await computeGoogleRoute({
    origin,
    destination,
    intermediates,
    travelMode,
    optimizeWaypoints,
  });
  res.json(route);
});

// ---------------------- CATEGORIES & INDIA HIERARCHY ----------------------
app.get('/api/categories', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT c.*, COUNT(d.id) AS destination_count
       FROM categories c
       LEFT JOIN destinations d
         ON d.category_slug = c.slug
         AND d.verification_status = 'approved'
         AND d.is_archived = 0
       GROUP BY c.id
       ORDER BY c.sort_order ASC, c.name ASC`,
    )
    .all() as Array<Record<string, unknown>>;

  res.json({ categories: rows.map(mapCategoryRow) });
});

app.get('/api/districts', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT state, district, city_or_taluk, COUNT(*) AS destination_count, MIN(hero_image) AS cover_image
       FROM destinations
       WHERE verification_status = 'approved' AND is_archived = 0
       GROUP BY state, district, city_or_taluk
       ORDER BY CASE WHEN state = 'Tamil Nadu' THEN 0 WHEN state = 'Kerala' THEN 1 ELSE 2 END,
                CASE WHEN district = 'Coimbatore' THEN 0 ELSE 1 END,
                destination_count DESC, district ASC`,
    )
    .all() as Array<{
    state: string;
    district: string;
    city_or_taluk: string;
    destination_count: number;
    cover_image: string | null;
  }>;

  const statesMap = new Map<
    string,
    Map<
      string,
      {
        district: string;
        state: string;
        destinationCount: number;
        coverImage: string | null;
        cities: string[];
      }
    >
  >();

  for (const r of rows) {
    if (!statesMap.has(r.state)) statesMap.set(r.state, new Map());
    const distMap = statesMap.get(r.state)!;
    if (!distMap.has(r.district)) {
      distMap.set(r.district, {
        district: r.district,
        state: r.state,
        destinationCount: 0,
        coverImage: r.cover_image,
        cities: [],
      });
    }
    const entry = distMap.get(r.district)!;
    entry.destinationCount += Number(r.destination_count);
    if (!entry.coverImage && r.cover_image) entry.coverImage = r.cover_image;
    if (r.city_or_taluk && !entry.cities.includes(r.city_or_taluk)) {
      entry.cities.push(r.city_or_taluk);
    }
  }

  const states = Array.from(statesMap.entries()).map(([state, distMap]) => {
    const districts = Array.from(distMap.values());
    return {
      state,
      totalDestinations: districts.reduce((sum, d) => sum + d.destinationCount, 0),
      districts,
    };
  });

  res.json({ states });
});

// ---------------------- DESTINATIONS ----------------------
app.get('/api/destinations', (req: AuthenticatedRequest, res) => {
  const q = String(req.query.q ?? '').trim().toLowerCase();
  const state = String(req.query.state ?? '').trim();
  const district = String(req.query.district ?? '').trim();
  const city = String(req.query.city ?? '').trim();
  const category = String(req.query.category ?? '').trim();
  const risk = String(req.query.risk ?? '').trim();
  const sourceType = String(req.query.sourceType ?? '').trim();
  const season = String(req.query.season ?? '').trim().toLowerCase();
  const minRating = req.query.minRating ? Number(req.query.minRating) : null;
  const featured = req.query.featured === 'true';
  const sort = String(req.query.sort ?? 'recommended');
  const limit = req.query.limit ? Math.min(Number(req.query.limit), 100) : 50;
  const offset = req.query.offset ? Math.max(Number(req.query.offset), 0) : 0;

  const lat = req.query.lat !== undefined && req.query.lat !== '' ? Number(req.query.lat) : undefined;
  const lng = req.query.lng !== undefined && req.query.lng !== '' ? Number(req.query.lng) : undefined;
  const radiusKm =
    req.query.radiusKm !== undefined && req.query.radiusKm !== '' ? Number(req.query.radiusKm) : undefined;
  const hasCoords = lat !== undefined && lng !== undefined && !Number.isNaN(lat) && !Number.isNaN(lng);

  const conditions: string[] = [`d.verification_status = 'approved'`, `d.is_archived = 0`];
  const params: Array<string | number> = [];

  if (state) {
    conditions.push('LOWER(d.state) = LOWER(?)');
    params.push(state);
  }
  if (district) {
    conditions.push('LOWER(d.district) = LOWER(?)');
    params.push(district);
  }
  if (city) {
    conditions.push('LOWER(d.city_or_taluk) LIKE LOWER(?)');
    params.push(`%${city}%`);
  }
  if (category) {
    conditions.push('d.category_slug = ?');
    params.push(category);
  }
  if (risk && ['low', 'medium', 'high'].includes(risk)) {
    conditions.push('d.risk_level = ?');
    params.push(risk);
  }
  if (sourceType) {
    conditions.push('d.source_type = ?');
    params.push(sourceType);
  }
  if (featured) {
    conditions.push('d.is_featured = 1');
  }
  if (minRating !== null && !Number.isNaN(minRating) && minRating > 0) {
    conditions.push('d.average_rating IS NOT NULL AND d.average_rating >= ?');
    params.push(minRating);
  }

  const sql = `
    SELECT d.*, c.name AS category_name, u.full_name AS submitted_by_name
    FROM destinations d
    LEFT JOIN categories c ON c.slug = d.category_slug
    LEFT JOIN users u ON u.id = d.submitted_by_user_id
    WHERE ${conditions.join(' AND ')}
  `;

  const rows = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
  const savedMap = getUserSavedMap(req.currentUser?.id);
  const refCoords = hasCoords ? { lat: lat!, lng: lng! } : { lat: 11.0168, lng: 76.9558 };

  let items = rows.map((r) => mapDestinationRow(r, refCoords, savedMap));

  if (q) {
    items = items.filter((d) =>
      `${d.name} ${d.locality} ${d.cityOrTaluk} ${d.district} ${d.state} ${d.categoryName ?? ''} ${d.shortExcerpt}`
        .toLowerCase()
        .includes(q),
    );
  }

  if (season) {
    items = items.filter((d) => (d.bestSeason ?? '').toLowerCase().includes(season));
  }

  if (hasCoords && radiusKm !== undefined && !Number.isNaN(radiusKm) && radiusKm > 0) {
    items = items.filter((d) => (d.distanceKm ?? Infinity) <= radiusKm);
  }

  if (sort === 'nearest') {
    items.sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));
  } else if (sort === 'rating') {
    items.sort((a, b) => (b.averageRating ?? 0) - (a.averageRating ?? 0));
  } else if (sort === 'reviews') {
    items.sort((a, b) => b.reviewCount - a.reviewCount);
  } else if (sort === 'recent') {
    items.sort((a, b) => b.id - a.id);
  } else {
    items.sort((a, b) => {
      const scoreA = (a.isFeatured ? 20 : 0) + (a.averageRating ?? 3.5) * 3 - (a.distanceKm ?? 200) * 0.03;
      const scoreB = (b.isFeatured ? 20 : 0) + (b.averageRating ?? 3.5) * 3 - (b.distanceKm ?? 200) * 0.03;
      return scoreB - scoreA;
    });
  }

  const total = items.length;
  const sliced = items.slice(offset, offset + limit);

  res.json({ destinations: sliced, total });
});

app.get('/api/destinations/:slug', (req: AuthenticatedRequest, res) => {
  const row = db
    .prepare(
      `SELECT d.*, c.name AS category_name, u.full_name AS submitted_by_name
       FROM destinations d
       LEFT JOIN categories c ON c.slug = d.category_slug
       LEFT JOIN users u ON u.id = d.submitted_by_user_id
       WHERE d.slug = ?`,
    )
    .get(req.params.slug) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(404).json({ error: 'Destination not found.' });
    return;
  }

  const isOwnerOrAdmin =
    req.currentUser &&
    (req.currentUser.role === 'admin' || req.currentUser.id === Number(row.submitted_by_user_id));

  if ((row.verification_status !== 'approved' || Boolean(row.is_archived)) && !isOwnerOrAdmin) {
    res.status(404).json({ error: 'Destination is not currently published.' });
    return;
  }

  const lat = req.query.lat ? Number(req.query.lat) : 11.0168;
  const lng = req.query.lng ? Number(req.query.lng) : 76.9558;
  const savedMap = getUserSavedMap(req.currentUser?.id);
  const destination = mapDestinationRow(
    row,
    { lat: Number.isNaN(lat) ? 11.0168 : lat, lng: Number.isNaN(lng) ? 76.9558 : lng },
    savedMap,
  );

  if (req.currentUser && row.verification_status === 'approved') {
    db.prepare(
      `INSERT INTO recently_viewed (user_id, destination_id, viewed_at)
       VALUES (?, ?, datetime('now'))
       ON CONFLICT(user_id, destination_id) DO UPDATE SET viewed_at = datetime('now')`,
    ).run(req.currentUser.id, destination.id);
  }

  const simRows = db
    .prepare(
      `SELECT d.*, c.name AS category_name
       FROM destinations d
       LEFT JOIN categories c ON c.slug = d.category_slug
       WHERE d.verification_status = 'approved' AND d.is_archived = 0 AND d.id != ?
       ORDER BY CASE WHEN d.category_slug = ? THEN 0 ELSE 1 END,
                CASE WHEN d.state = ? THEN 0 ELSE 1 END,
                d.average_rating DESC
       LIMIT 4`,
    )
    .all(destination.id, destination.categorySlug, destination.state) as Array<Record<string, unknown>>;

  const similarDestinations = simRows.map((r) =>
    mapDestinationRow(r, { lat: destination.latitude, lng: destination.longitude }, savedMap),
  );

  res.json({ destination, similarDestinations });
});

app.get('/api/destinations/:slug/weather', async (req, res) => {
  const row = db
    .prepare('SELECT latitude, longitude FROM destinations WHERE slug = ?')
    .get(req.params.slug) as { latitude: number; longitude: number } | undefined;
  if (!row) {
    res.status(404).json({ error: 'Destination not found.' });
    return;
  }
  const weather = await fetchLiveWeather(row.latitude, row.longitude);
  res.json(weather);
});

app.get('/api/destinations/:slug/route', async (req, res) => {
  const row = db
    .prepare('SELECT latitude, longitude FROM destinations WHERE slug = ?')
    .get(req.params.slug) as { latitude: number; longitude: number } | undefined;
  if (!row) {
    res.status(404).json({ error: 'Destination not found.' });
    return;
  }
  const startLat = req.query.startLat ? Number(req.query.startLat) : 11.0168;
  const startLng = req.query.startLng ? Number(req.query.startLng) : 76.9558;
  const travelMode = (String(req.query.mode ?? 'DRIVE') as GoogleTravelMode) || 'DRIVE';

  if (Number.isNaN(startLat) || Number.isNaN(startLng)) {
    res.status(400).json({ error: 'Valid start coordinates required.' });
    return;
  }

  const route = await computeGoogleRoute({
    origin: { lat: startLat, lng: startLng },
    destination: { lat: row.latitude, lng: row.longitude },
    travelMode,
  });
  res.json(route);
});

app.get('/api/destinations/:slug/facilities-live', async (req, res) => {
  const row = db
    .prepare('SELECT latitude, longitude FROM destinations WHERE slug = ?')
    .get(req.params.slug) as { latitude: number; longitude: number } | undefined;
  if (!row) {
    res.status(404).json({ error: 'Destination not found.' });
    return;
  }
  const result = await fetchGoogleNearbyFacilities(row.latitude, row.longitude);
  res.json(result);
});

app.post('/api/destinations/:slug/safety-report', (req: AuthenticatedRequest, res) => {
  const dest = db
    .prepare('SELECT id, name FROM destinations WHERE slug = ?')
    .get(req.params.slug) as { id: number; name: string } | undefined;
  if (!dest) {
    res.status(404).json({ error: 'Destination not found.' });
    return;
  }

  const reportType = String(req.body?.reportType ?? 'safety_hazard');
  const details = String(req.body?.details ?? '').trim();
  const reporterName = req.currentUser?.fullName || String(req.body?.reporterName ?? 'Explorer').trim();
  if (!['safety_hazard', 'incorrect_info', 'road_closure', 'suggested_correction'].includes(reportType)) {
    res.status(400).json({ error: 'Invalid report type.' });
    return;
  }
  if (details.length < 10) {
    res.status(400).json({ error: 'Please include at least 10 characters explaining your observation.' });
    return;
  }

  db.prepare(
    `INSERT INTO safety_reports (destination_id, user_id, reporter_name, report_type, details)
     VALUES (?, ?, ?, ?, ?)`,
  ).run(dest.id, req.currentUser?.id ?? null, reporterName, reportType, details);

  const admins = db.prepare(`SELECT id FROM users WHERE role = 'admin'`).all() as Array<{ id: number }>;
  for (const a of admins) {
    createNotification(
      a.id,
      'safety',
      `Safety / Info Report: ${dest.name}`,
      `${reporterName} submitted a ${reportType.replace('_', ' ')} note for admin review.`,
      '/admin/reviews',
    );
  }

  res.status(201).json({
    message:
      'Thank you. Your safety observation has been logged for administrator review and does not automatically alter the verified rating.',
  });
});

const submitDestinationSchema = z.object({
  name: z.string().trim().min(3),
  categorySlug: z.string().trim().min(2),
  locality: z.string().trim().min(2),
  cityOrTaluk: z.string().trim().optional(),
  district: z.string().trim().min(2),
  state: z.string().trim().min(2),
  shortExcerpt: z.string().trim().min(10).max(260),
  description: z.string().trim().min(20),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  heroImage: z.string().trim().nullable().optional(),
  galleryImages: z.array(z.string()).optional(),
  riskLevel: z.enum(['low', 'medium', 'high']),
  terrainDifficulty: z.string().trim().min(2),
  waterDepth: z.string().trim().optional(),
  wildlifePresence: z.string().trim().optional(),
  mobileNetwork: z.string().trim().optional(),
  roadConditions: z.string().trim().optional(),
  safetyNotes: z.string().trim().optional(),
  bestSeason: z.string().trim().optional(),
  entryFee: z.string().trim().optional(),
  openingHours: z.string().trim().optional(),
});

app.post('/api/destinations/submit', requireAuth, (req: AuthenticatedRequest, res) => {
  const parsed = submitDestinationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid submission details.' });
    return;
  }
  const d = parsed.data;

  const catExists = db.prepare('SELECT slug FROM categories WHERE slug = ?').get(d.categorySlug);
  if (!catExists) {
    res.status(400).json({ error: 'Selected category does not exist.' });
    return;
  }

  const baseSlug = slugify(`${d.name}-${d.district}`) || 'hidden-spot';
  let slug = baseSlug;
  let i = 1;
  while (db.prepare('SELECT id FROM destinations WHERE slug = ?').get(slug)) {
    i += 1;
    slug = `${baseSlug}-${i}`;
  }

  const riskFactors = {
    terrainDifficulty: d.terrainDifficulty,
    waterDepth: d.waterDepth || 'Not verified',
    wildlifePresence: d.wildlifePresence || 'Not verified',
    mobileNetwork: d.mobileNetwork || 'Not verified',
    roadConditions: d.roadConditions || 'Not verified',
    historicalIncidents: 'Community submission — pending verification',
    recommendations: d.safetyNotes ? [d.safetyNotes] : ['Await official admin verification before visiting'],
    warnings: ['Unverified community submission — conditions unverified'],
    emergencyGuidance: 'Dial 112 and follow local forest/police rules.',
    verifiedDate: null,
    assessmentSource: 'Community Contributor (Unverified)',
  };

  const heroImg = d.heroImage || null;
  const mediaMetadata = heroImg
    ? [
        {
          url: heroImg,
          source: 'Community Submitted Photograph',
          attribution: req.currentUser!.fullName,
          license: 'Contributor Upload Permission',
          sourceUrl: '',
        },
      ]
    : [];

  const result = db
    .prepare(
      `INSERT INTO destinations (
        slug, name, category_slug, country, state, district, city_or_taluk, locality,
        short_excerpt, description, latitude, longitude, source_type, source_name,
        hero_image, gallery_images_json, media_metadata_json, risk_level, risk_factors_json,
        entry_fee, opening_hours, best_season,
        is_sample_data, is_featured, verification_status, submitted_by_user_id
      ) VALUES (?, ?, ?, 'India', ?, ?, ?, ?, ?, ?, ?, ?, 'community', 'Community Submitted', ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 'pending', ?)`,
    )
    .run(
      slug,
      d.name,
      d.categorySlug,
      d.state,
      d.district,
      d.cityOrTaluk || d.district,
      d.locality,
      d.shortExcerpt,
      d.description,
      d.latitude,
      d.longitude,
      heroImg,
      JSON.stringify(d.galleryImages?.length ? d.galleryImages : heroImg ? [heroImg] : []),
      JSON.stringify(mediaMetadata),
      d.riskLevel,
      JSON.stringify(riskFactors),
      d.entryFee || null,
      d.openingHours || null,
      d.bestSeason || null,
      req.currentUser!.id,
    );

  const newId = Number(result.lastInsertRowid);
  createNotification(
    req.currentUser!.id,
    'submission',
    'Destination Submitted for Review',
    `"${d.name}" entered the verification queue.`,
    '/contributions',
  );

  const admins = db.prepare(`SELECT id FROM users WHERE role = 'admin'`).all() as Array<{ id: number }>;
  for (const a of admins) {
    createNotification(
      a.id,
      'submission',
      'New Hidden Spot Submission',
      `${req.currentUser!.fullName} submitted "${d.name}" (${d.district}, ${d.state}).`,
      '/admin/submissions',
    );
  }

  const created = db
    .prepare(
      'SELECT d.*, c.name AS category_name FROM destinations d LEFT JOIN categories c ON c.slug = d.category_slug WHERE d.id = ?',
    )
    .get(newId) as Record<string, unknown>;
  res.status(201).json({ destination: mapDestinationRow(created) });
});

// ---------------------- REVIEWS ----------------------
app.get('/api/destinations/:slug/reviews', (req: AuthenticatedRequest, res) => {
  const dest = db.prepare('SELECT id FROM destinations WHERE slug = ?').get(req.params.slug) as
    | { id: number }
    | undefined;
  if (!dest) {
    res.status(404).json({ error: 'Destination not found.' });
    return;
  }

  const sort = String(req.query.sort ?? 'recent');
  const orderBy =
    sort === 'helpful' ? 'r.helpful_count DESC, r.created_at DESC' : 'r.created_at DESC';

  const rows = db
    .prepare(
      `SELECT r.*, u.full_name AS user_name, u.username AS user_username, u.avatar_url AS user_avatar
       FROM reviews r
       JOIN users u ON u.id = r.user_id
       WHERE r.destination_id = ? AND r.status != 'hidden'
       ORDER BY ${orderBy}`,
    )
    .all(dest.id) as Array<Record<string, unknown>>;

  const helpfulSet = new Set<number>();
  if (req.currentUser) {
    const votes = db
      .prepare('SELECT review_id FROM review_helpful_votes WHERE user_id = ?')
      .all(req.currentUser.id) as Array<{ review_id: number }>;
    votes.forEach((v) => helpfulSet.add(Number(v.review_id)));
  }

  const reviews = rows.map((r) => mapReviewRow(r, helpfulSet));
  const distribution: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  for (const rev of reviews) {
    distribution[rev.rating] = (distribution[rev.rating] ?? 0) + 1;
  }

  res.json({ reviews, distribution });
});

app.post('/api/destinations/:slug/reviews', requireAuth, (req: AuthenticatedRequest, res) => {
  const dest = db
    .prepare('SELECT id, name, slug FROM destinations WHERE slug = ? AND verification_status = ?')
    .get(req.params.slug, 'approved') as { id: number; name: string; slug: string } | undefined;

  if (!dest) {
    res.status(404).json({ error: 'Approved destination not found.' });
    return;
  }

  const rating = Number(req.body?.rating);
  const title = String(req.body?.title ?? '').trim();
  const comment = String(req.body?.comment ?? '').trim();
  const photos = Array.isArray(req.body?.photos) ? req.body.photos.map(String).slice(0, 4) : [];

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    res.status(400).json({ error: 'Rating must be between 1 and 5 stars.' });
    return;
  }
  if (title.length < 3 || comment.length < 10) {
    res.status(400).json({ error: 'Include a short title and at least 10 characters of feedback.' });
    return;
  }

  const existing = db
    .prepare('SELECT id FROM reviews WHERE destination_id = ? AND user_id = ?')
    .get(dest.id, req.currentUser!.id);
  if (existing) {
    res.status(409).json({
      error: 'You have already reviewed this destination. Edit your existing review instead.',
    });
    return;
  }

  const result = db
    .prepare(
      `INSERT INTO reviews (destination_id, user_id, rating, title, comment, photos_json)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(dest.id, req.currentUser!.id, rating, title, comment, JSON.stringify(photos));

  recalculateDestinationRating(dest.id);
  createNotification(
    req.currentUser!.id,
    'review',
    'Review Published',
    `Your review for ${dest.name} is now live.`,
    `/destinations/${dest.slug}`,
  );

  const row = db
    .prepare(
      `SELECT r.*, u.full_name AS user_name, u.username AS user_username, u.avatar_url AS user_avatar
       FROM reviews r JOIN users u ON u.id = r.user_id WHERE r.id = ?`,
    )
    .get(Number(result.lastInsertRowid)) as Record<string, unknown>;

  res.status(201).json({ review: mapReviewRow(row) });
});

app.patch('/api/reviews/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const reviewId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM reviews WHERE id = ?').get(reviewId) as
    | { id: number; user_id: number; destination_id: number }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Review not found.' });
    return;
  }
  if (existing.user_id !== req.currentUser!.id && req.currentUser!.role !== 'admin') {
    res.status(403).json({ error: 'You may only edit your own reviews.' });
    return;
  }

  const rating = Number(req.body?.rating);
  const title = String(req.body?.title ?? '').trim();
  const comment = String(req.body?.comment ?? '').trim();
  if (!Number.isInteger(rating) || rating < 1 || rating > 5 || title.length < 3 || comment.length < 10) {
    res.status(400).json({ error: 'Valid rating, title, and comment required.' });
    return;
  }

  db.prepare(
    `UPDATE reviews SET rating = ?, title = ?, comment = ?, updated_at = datetime('now') WHERE id = ?`,
  ).run(rating, title, comment, reviewId);
  recalculateDestinationRating(existing.destination_id);

  const updated = db
    .prepare(
      `SELECT r.*, u.full_name AS user_name, u.username AS user_username, u.avatar_url AS user_avatar
       FROM reviews r JOIN users u ON u.id = r.user_id WHERE r.id = ?`,
    )
    .get(reviewId) as Record<string, unknown>;
  res.json({ review: mapReviewRow(updated) });
});

app.delete('/api/reviews/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const reviewId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM reviews WHERE id = ?').get(reviewId) as
    | { id: number; user_id: number; destination_id: number }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Review not found.' });
    return;
  }
  if (existing.user_id !== req.currentUser!.id && req.currentUser!.role !== 'admin') {
    res.status(403).json({ error: 'Unauthorized.' });
    return;
  }

  db.prepare('DELETE FROM reviews WHERE id = ?').run(reviewId);
  recalculateDestinationRating(existing.destination_id);
  res.json({ success: true });
});

app.post('/api/reviews/:id/helpful', requireAuth, (req: AuthenticatedRequest, res) => {
  const reviewId = Number(req.params.id);
  const exists = db
    .prepare('SELECT 1 FROM review_helpful_votes WHERE review_id = ? AND user_id = ?')
    .get(reviewId, req.currentUser!.id);

  if (exists) {
    db.prepare('DELETE FROM review_helpful_votes WHERE review_id = ? AND user_id = ?').run(
      reviewId,
      req.currentUser!.id,
    );
    db.prepare('UPDATE reviews SET helpful_count = MAX(0, helpful_count - 1) WHERE id = ?').run(reviewId);
  } else {
    db.prepare('INSERT INTO review_helpful_votes (review_id, user_id) VALUES (?, ?)').run(
      reviewId,
      req.currentUser!.id,
    );
    db.prepare('UPDATE reviews SET helpful_count = helpful_count + 1 WHERE id = ?').run(reviewId);
  }

  const row = db.prepare('SELECT helpful_count FROM reviews WHERE id = ?').get(reviewId) as {
    helpful_count: number;
  };
  res.json({ helpfulCount: Number(row?.helpful_count ?? 0), marked: !exists });
});

app.post('/api/reviews/:id/report', requireAuth, (req: AuthenticatedRequest, res) => {
  const reviewId = Number(req.params.id);
  const reason = String(req.body?.reason ?? 'Inappropriate or inaccurate content').trim().slice(0, 200);
  db.prepare(`UPDATE reviews SET status = 'reported', report_reason = ? WHERE id = ?`).run(
    reason,
    reviewId,
  );
  res.json({ message: 'Review flagged for moderator inspection.' });
});

// ---------------------- SAVED PLACES ----------------------
app.get('/api/saved', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare(
      `SELECT sp.id AS saved_id, sp.destination_id, sp.collection_name, sp.notes AS saved_notes, sp.created_at AS saved_created_at,
              d.*, c.name AS category_name
       FROM saved_places sp
       JOIN destinations d ON d.id = sp.destination_id
       LEFT JOIN categories c ON c.slug = d.category_slug
       WHERE sp.user_id = ?
       ORDER BY sp.created_at DESC`,
    )
    .all(req.currentUser!.id) as Array<Record<string, unknown>>;

  res.json({ saved: rows.map((r) => mapSavedPlaceRow(r, { lat: 11.0168, lng: 76.9558 })) });
});

app.post('/api/saved', requireAuth, (req: AuthenticatedRequest, res) => {
  const destinationId = Number(req.body?.destinationId);
  const collectionName = String(req.body?.collectionName ?? 'Weekend Wishlist').trim() || 'Weekend Wishlist';
  const notes = String(req.body?.notes ?? '').trim();

  if (!destinationId) {
    res.status(400).json({ error: 'Destination ID required.' });
    return;
  }

  const existing = db
    .prepare('SELECT id FROM saved_places WHERE user_id = ? AND destination_id = ?')
    .get(req.currentUser!.id, destinationId) as { id: number } | undefined;

  if (existing && req.body?.toggle !== false && req.body?.forceSave !== true) {
    db.prepare('DELETE FROM saved_places WHERE id = ?').run(existing.id);
    res.json({ saved: false, collectionName: null });
    return;
  }

  db.prepare(
    `INSERT INTO saved_places (user_id, destination_id, collection_name, notes)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(user_id, destination_id) DO UPDATE SET collection_name = excluded.collection_name, notes = excluded.notes`,
  ).run(req.currentUser!.id, destinationId, collectionName, notes);

  res.json({ saved: true, collectionName });
});

app.patch('/api/saved/:destinationId', requireAuth, (req: AuthenticatedRequest, res) => {
  const destinationId = Number(req.params.destinationId);
  const collectionName = String(req.body?.collectionName ?? 'Weekend Wishlist').trim();
  const notes = String(req.body?.notes ?? '').trim();
  db.prepare(
    'UPDATE saved_places SET collection_name = ?, notes = ? WHERE user_id = ? AND destination_id = ?',
  ).run(collectionName, notes, req.currentUser!.id, destinationId);
  res.json({ success: true });
});

app.delete('/api/saved/:destinationId', requireAuth, (req: AuthenticatedRequest, res) => {
  db.prepare('DELETE FROM saved_places WHERE user_id = ? AND destination_id = ?').run(
    req.currentUser!.id,
    Number(req.params.destinationId),
  );
  res.json({ success: true });
});

// ---------------------- COMMUNITY STORIES ----------------------
app.get('/api/stories', (req: AuthenticatedRequest, res) => {
  const q = String(req.query.q ?? '').trim().toLowerCase();
  const category = String(req.query.category ?? '').trim();
  const sort = String(req.query.sort ?? 'latest');

  const conditions: string[] = [];
  const params: string[] = [];
  if (category) {
    conditions.push('ts.category_slug = ?');
    params.push(category);
  }

  const whereSql = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const orderSql =
    sort === 'trending' ? 'ts.likes_count DESC, ts.comments_count DESC' : 'ts.created_at DESC';

  const rows = db
    .prepare(
      `SELECT ts.*, u.full_name AS user_name, u.username AS user_username, u.avatar_url AS user_avatar
       FROM travel_stories ts
       JOIN users u ON u.id = ts.user_id
       ${whereSql}
       ORDER BY ${orderSql}`,
    )
    .all(...params) as Array<Record<string, unknown>>;

  const likedSet = new Set<number>();
  if (req.currentUser) {
    const likes = db
      .prepare('SELECT story_id FROM story_likes WHERE user_id = ?')
      .all(req.currentUser.id) as Array<{ story_id: number }>;
    likes.forEach((l) => likedSet.add(Number(l.story_id)));
  }

  let stories = rows.map((r) => mapStoryRow(r, likedSet));
  if (q) {
    stories = stories.filter((s) =>
      `${s.title} ${s.destinationName} ${s.destinationDistrict} ${s.destinationState} ${s.excerpt}`
        .toLowerCase()
        .includes(q),
    );
  }

  res.json({ stories });
});

app.get('/api/stories/:slug', (req: AuthenticatedRequest, res) => {
  const row = db
    .prepare(
      `SELECT ts.*, u.full_name AS user_name, u.username AS user_username, u.avatar_url AS user_avatar
       FROM travel_stories ts
       JOIN users u ON u.id = ts.user_id
       WHERE ts.slug = ?`,
    )
    .get(req.params.slug) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(404).json({ error: 'Travel story not found.' });
    return;
  }

  const likedSet = new Set<number>();
  if (req.currentUser) {
    const liked = db
      .prepare('SELECT 1 FROM story_likes WHERE story_id = ? AND user_id = ?')
      .get(Number(row.id), req.currentUser.id);
    if (liked) likedSet.add(Number(row.id));
  }

  const story = mapStoryRow(row, likedSet);
  const commentRows = db
    .prepare(
      `SELECT sc.*, u.full_name AS user_name, u.username AS user_username, u.avatar_url AS user_avatar
       FROM story_comments sc
       JOIN users u ON u.id = sc.user_id
       WHERE sc.story_id = ?
       ORDER BY sc.created_at ASC`,
    )
    .all(story.id) as Array<Record<string, unknown>>;

  story.comments = commentRows.map(mapCommentRow);

  let relatedDestination = null;
  if (story.destinationId) {
    const dRow = db
      .prepare(
        'SELECT d.*, c.name AS category_name FROM destinations d LEFT JOIN categories c ON c.slug = d.category_slug WHERE d.id = ?',
      )
      .get(story.destinationId) as Record<string, unknown> | undefined;
    if (dRow) relatedDestination = mapDestinationRow(dRow);
  }

  res.json({ story, relatedDestination });
});

app.post('/api/stories', requireAuth, (req: AuthenticatedRequest, res) => {
  const title = String(req.body?.title ?? '').trim();
  const destinationName = String(req.body?.destinationName ?? '').trim();
  const destinationDistrict = String(req.body?.destinationDistrict ?? '').trim();
  const destinationState = String(req.body?.destinationState ?? 'Tamil Nadu').trim();
  const categorySlug = String(req.body?.categorySlug ?? 'nature-trails').trim();
  const content = String(req.body?.content ?? '').trim();
  const coverImage = req.body?.coverImage ? String(req.body.coverImage).trim() : null;
  const destinationId = req.body?.destinationId ? Number(req.body.destinationId) : null;
  const safetyTips = Array.isArray(req.body?.safetyTips)
    ? req.body.safetyTips.map(String).filter(Boolean)
    : [];

  if (title.length < 5 || content.length < 30 || !destinationName) {
    res.status(400).json({ error: 'Title, destination name, and full story text required.' });
    return;
  }

  const excerpt = content.split('\n')[0].slice(0, 180) + (content.length > 180 ? '...' : '');
  const baseSlug = slugify(title) || 'travel-story';
  let slug = baseSlug;
  let idx = 1;
  while (db.prepare('SELECT id FROM travel_stories WHERE slug = ?').get(slug)) {
    idx += 1;
    slug = `${baseSlug}-${idx}`;
  }

  const result = db
    .prepare(
      `INSERT INTO travel_stories (
        slug, destination_id, destination_name, destination_district, destination_state,
        user_id, title, excerpt, content, cover_image, gallery_images_json, safety_tips_json, category_slug, is_sample_data
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
    )
    .run(
      slug,
      destinationId,
      destinationName,
      destinationDistrict || 'Coimbatore',
      destinationState,
      req.currentUser!.id,
      title,
      excerpt,
      content,
      coverImage,
      JSON.stringify(coverImage ? [coverImage] : []),
      JSON.stringify(safetyTips),
      categorySlug,
    );

  const row = db
    .prepare(
      `SELECT ts.*, u.full_name AS user_name, u.username AS user_username, u.avatar_url AS user_avatar
       FROM travel_stories ts JOIN users u ON u.id = ts.user_id WHERE ts.id = ?`,
    )
    .get(Number(result.lastInsertRowid)) as Record<string, unknown>;

  res.status(201).json({ story: mapStoryRow(row) });
});

app.post('/api/stories/:id/like', requireAuth, (req: AuthenticatedRequest, res) => {
  const storyId = Number(req.params.id);
  const existing = db
    .prepare('SELECT 1 FROM story_likes WHERE story_id = ? AND user_id = ?')
    .get(storyId, req.currentUser!.id);

  if (existing) {
    db.prepare('DELETE FROM story_likes WHERE story_id = ? AND user_id = ?').run(storyId, req.currentUser!.id);
    db.prepare('UPDATE travel_stories SET likes_count = MAX(0, likes_count - 1) WHERE id = ?').run(storyId);
  } else {
    db.prepare('INSERT INTO story_likes (story_id, user_id) VALUES (?, ?)').run(storyId, req.currentUser!.id);
    db.prepare('UPDATE travel_stories SET likes_count = likes_count + 1 WHERE id = ?').run(storyId);
  }

  const row = db.prepare('SELECT likes_count FROM travel_stories WHERE id = ?').get(storyId) as {
    likes_count: number;
  };
  res.json({ likesCount: Number(row?.likes_count ?? 0), liked: !existing });
});

app.post('/api/stories/:id/comments', requireAuth, (req: AuthenticatedRequest, res) => {
  const storyId = Number(req.params.id);
  const content = String(req.body?.content ?? '').trim();
  if (content.length < 2) {
    res.status(400).json({ error: 'Comment cannot be empty.' });
    return;
  }

  const story = db
    .prepare('SELECT id, user_id, title, slug FROM travel_stories WHERE id = ?')
    .get(storyId) as { id: number; user_id: number; title: string; slug: string } | undefined;
  if (!story) {
    res.status(404).json({ error: 'Travel story not found.' });
    return;
  }

  const result = db
    .prepare('INSERT INTO story_comments (story_id, user_id, content) VALUES (?, ?, ?)')
    .run(storyId, req.currentUser!.id, content);
  db.prepare('UPDATE travel_stories SET comments_count = comments_count + 1 WHERE id = ?').run(storyId);

  if (story.user_id !== req.currentUser!.id) {
    createNotification(
      story.user_id,
      'community',
      'New Story Comment',
      `${req.currentUser!.fullName} commented on "${story.title}".`,
      `/community/${story.slug}`,
    );
  }

  const commentRow = db
    .prepare(
      `SELECT sc.*, u.full_name AS user_name, u.username AS user_username, u.avatar_url AS user_avatar
       FROM story_comments sc JOIN users u ON u.id = sc.user_id WHERE sc.id = ?`,
    )
    .get(Number(result.lastInsertRowid)) as Record<string, unknown>;

  res.status(201).json({ comment: mapCommentRow(commentRow) });
});

// ---------------------- TRIP PLANNER & SHAREABLE TRIPS ----------------------
app.post('/api/planner/generate', async (req, res) => {
  const body = req.body ?? {};
  const startingLocation = String(body.startingLocation ?? 'Coimbatore, Tamil Nadu').trim();
  const startLat = Number(body.startLat ?? 11.0168);
  const startLng = Number(body.startLng ?? 76.9558);
  const travelDate = String(body.travelDate ?? new Date().toISOString().slice(0, 10));
  const travellersCount = Math.max(1, Number(body.travellersCount ?? 2));
  const durationDays = Math.max(1, Math.min(7, Number(body.durationDays ?? 1)));
  const maxRadiusKm = Math.max(5, Math.min(600, Number(body.maxRadiusKm ?? 100)));
  const budgetRange = String(body.budgetRange ?? '₹2,500 – ₹5,000');
  const travelStyle = String(body.travelStyle ?? 'Nature Escape');
  const travelMode = String(body.travelMode ?? 'DRIVE');
  const riskPreference = (body.riskPreference as 'any' | 'low_only' | 'low_medium') || 'any';
  const interests = Array.isArray(body.interests) ? body.interests.map(String) : [];
  const promptText = typeof body.promptText === 'string' ? body.promptText : '';

  const rows = db
    .prepare(
      `SELECT d.*, c.name AS category_name
       FROM destinations d LEFT JOIN categories c ON c.slug = d.category_slug
       WHERE d.verification_status = 'approved' AND d.is_archived = 0`,
    )
    .all() as Array<Record<string, unknown>>;

  const candidates = rows.map((r) => mapDestinationRow(r, { lat: startLat, lng: startLng }));
  const built = await generateTripItinerary(
    {
      startingLocation,
      startLat,
      startLng,
      travelDate,
      travellersCount,
      durationDays,
      maxRadiusKm,
      budgetRange,
      travelStyle,
      travelMode,
      riskPreference,
      interests,
      promptText,
    },
    candidates,
  );

  res.json({
    planPreview: {
      startingLocation,
      startLat,
      startLng,
      travelDate,
      travellersCount,
      durationDays,
      maxRadiusKm,
      budgetRange,
      travelStyle,
      travelMode,
      interests,
      ...built,
    },
  });
});

app.get('/api/trips', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare('SELECT * FROM trip_plans WHERE user_id = ? ORDER BY created_at DESC')
    .all(req.currentUser!.id) as Array<Record<string, unknown>>;
  res.json({ trips: rows.map(mapTripPlanRow) });
});

// Public Read-Only Shared Trip Endpoint (protects user private data)
app.get('/api/trips/shared/:shareToken', (req, res) => {
  const row = db
    .prepare('SELECT * FROM trip_plans WHERE share_token = ?')
    .get(req.params.shareToken) as Record<string, unknown> | undefined;
  if (!row) {
    res.status(404).json({ error: 'Shared trip link not found or expired.' });
    return;
  }
  const trip = mapTripPlanRow(row);
  res.json({
    sharedTrip: {
      title: trip.title,
      startingLocation: trip.startingLocation,
      startLat: trip.startLat,
      startLng: trip.startLng,
      travelDate: trip.travelDate,
      travellersCount: trip.travellersCount,
      durationDays: trip.durationDays,
      travelStyle: trip.travelStyle,
      travelMode: trip.travelMode,
      totalEstimatedDistanceKm: trip.totalEstimatedDistanceKm,
      estimatedBudgetSummary: trip.estimatedBudgetSummary,
      safetySummary: trip.safetySummary,
      itinerary: trip.itinerary,
      mode: trip.mode,
      aiDisclaimer: trip.aiDisclaimer,
    },
  });
});

app.post('/api/trips', requireAuth, (req: AuthenticatedRequest, res) => {
  const b = req.body ?? {};
  const shareToken = crypto.randomBytes(10).toString('hex');
  const result = db
    .prepare(
      `INSERT INTO trip_plans (
        user_id, share_token, title, starting_location, start_lat, start_lng, travel_date,
        travellers_count, duration_days, max_radius_km, budget_range, travel_style, travel_mode,
        interests_json, mode, ai_disclaimer, total_estimated_distance_km,
        estimated_budget_summary, safety_summary, itinerary_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      req.currentUser!.id,
      shareToken,
      String(b.title || 'Custom Hidden Escape'),
      String(b.startingLocation || 'Coimbatore, Tamil Nadu'),
      Number(b.startLat ?? 11.0168),
      Number(b.startLng ?? 76.9558),
      String(b.travelDate || new Date().toISOString().slice(0, 10)),
      Number(b.travellersCount ?? 2),
      Number(b.durationDays ?? 1),
      Number(b.maxRadiusKm ?? 100),
      String(b.budgetRange || '₹2,500 – ₹5,000'),
      String(b.travelStyle || 'Nature Escape'),
      String(b.travelMode || 'DRIVE'),
      JSON.stringify(Array.isArray(b.interests) ? b.interests : []),
      b.mode === 'ai' ? 'ai' : 'sample_preview',
      String(b.aiDisclaimer || 'Saved trip plan.'),
      Number(b.totalEstimatedDistanceKm ?? 0),
      String(b.estimatedBudgetSummary || ''),
      String(b.safetySummary || ''),
      JSON.stringify(Array.isArray(b.itinerary) ? b.itinerary : []),
    );

  createNotification(
    req.currentUser!.id,
    'trip',
    'Trip Plan Saved',
    `Saved "${b.title || 'Custom Hidden Escape'}" with a shareable itinerary link.`,
    '/my-trips',
  );

  const row = db
    .prepare('SELECT * FROM trip_plans WHERE id = ?')
    .get(Number(result.lastInsertRowid)) as Record<string, unknown>;
  res.status(201).json({ trip: mapTripPlanRow(row) });
});

app.patch('/api/trips/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const tripId = Number(req.params.id);
  const existing = db.prepare('SELECT user_id FROM trip_plans WHERE id = ?').get(tripId) as
    | { user_id: number }
    | undefined;
  if (!existing || existing.user_id !== req.currentUser!.id) {
    res.status(404).json({ error: 'Saved trip not found.' });
    return;
  }

  const title = typeof req.body?.title === 'string' ? req.body.title.trim() : undefined;
  const itinerary = Array.isArray(req.body?.itinerary) ? req.body.itinerary : undefined;
  if (title) db.prepare('UPDATE trip_plans SET title = ? WHERE id = ?').run(title, tripId);
  if (itinerary) {
    db.prepare('UPDATE trip_plans SET itinerary_json = ? WHERE id = ?').run(
      JSON.stringify(itinerary),
      tripId,
    );
  }

  const updated = db.prepare('SELECT * FROM trip_plans WHERE id = ?').get(tripId) as Record<string, unknown>;
  res.json({ trip: mapTripPlanRow(updated) });
});

app.delete('/api/trips/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  db.prepare('DELETE FROM trip_plans WHERE id = ? AND user_id = ?').run(
    Number(req.params.id),
    req.currentUser!.id,
  );
  res.json({ success: true });
});

// ---------------------- USER DASHBOARD & NOTIFICATIONS ----------------------
app.get('/api/user/dashboard', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.currentUser!.id;
  const savedCount = Number(
    (db.prepare('SELECT COUNT(*) AS cnt FROM saved_places WHERE user_id = ?').get(userId) as { cnt: number })
      .cnt,
  );
  const reviewsCount = Number(
    (db.prepare('SELECT COUNT(*) AS cnt FROM reviews WHERE user_id = ?').get(userId) as { cnt: number }).cnt,
  );
  const contributionsCount = Number(
    (
      db
        .prepare('SELECT COUNT(*) AS cnt FROM destinations WHERE submitted_by_user_id = ?')
        .get(userId) as { cnt: number }
    ).cnt,
  );
  const tripsCount = Number(
    (db.prepare('SELECT COUNT(*) AS cnt FROM trip_plans WHERE user_id = ?').get(userId) as { cnt: number })
      .cnt,
  );

  const savedMap = getUserSavedMap(userId);
  const recentRows = db
    .prepare(
      `SELECT d.*, c.name AS category_name
       FROM recently_viewed rv
       JOIN destinations d ON d.id = rv.destination_id
       LEFT JOIN categories c ON c.slug = d.category_slug
       WHERE rv.user_id = ? AND d.verification_status = 'approved' AND d.is_archived = 0
       ORDER BY rv.viewed_at DESC LIMIT 4`,
    )
    .all(userId) as Array<Record<string, unknown>>;

  const allApproved = db
    .prepare(
      `SELECT d.*, c.name AS category_name
       FROM destinations d LEFT JOIN categories c ON c.slug = d.category_slug
       WHERE d.verification_status = 'approved' AND d.is_archived = 0`,
    )
    .all() as Array<Record<string, unknown>>;

  const interestsLower = req.currentUser!.interests.map((i) => i.toLowerCase());
  const recommendations = allApproved
    .map((r) => mapDestinationRow(r, { lat: 11.0168, lng: 76.9558 }, savedMap))
    .filter((d) => !savedMap.has(d.id))
    .sort((a, b) => {
      const matchA = interestsLower.some((i) =>
        `${a.categoryName ?? ''} ${a.categorySlug}`.toLowerCase().includes(i),
      )
        ? 10
        : 0;
      const matchB = interestsLower.some((i) =>
        `${b.categoryName ?? ''} ${b.categorySlug}`.toLowerCase().includes(i),
      )
        ? 10
        : 0;
      return matchB + (b.averageRating ?? 4) - (matchA + (a.averageRating ?? 4));
    })
    .slice(0, 4);

  const myReviews = (
    db
      .prepare(
        `SELECT r.*, u.full_name AS user_name, u.username AS user_username, u.avatar_url AS user_avatar,
                d.name AS destination_name, d.slug AS destination_slug
         FROM reviews r
         JOIN users u ON u.id = r.user_id
         JOIN destinations d ON d.id = r.destination_id
         WHERE r.user_id = ?
         ORDER BY r.created_at DESC`,
      )
      .all(userId) as Array<Record<string, unknown>>
  ).map((r) => mapReviewRow(r));

  const myContributions = (
    db
      .prepare(
        `SELECT d.*, c.name AS category_name
         FROM destinations d LEFT JOIN categories c ON c.slug = d.category_slug
         WHERE d.submitted_by_user_id = ?
         ORDER BY d.created_at DESC`,
      )
      .all(userId) as Array<Record<string, unknown>>
  ).map((r) => mapDestinationRow(r));

  const myStories = (
    db
      .prepare(
        `SELECT ts.*, u.full_name AS user_name, u.username AS user_username, u.avatar_url AS user_avatar
         FROM travel_stories ts JOIN users u ON u.id = ts.user_id
         WHERE ts.user_id = ?
         ORDER BY ts.created_at DESC`,
      )
      .all(userId) as Array<Record<string, unknown>>
  ).map((r) => mapStoryRow(r));

  res.json({
    counts: {
      savedDestinations: savedCount,
      myReviews: reviewsCount,
      myContributions: contributionsCount,
      myTripPlans: tripsCount,
    },
    recentlyViewed: recentRows.map((r) => mapDestinationRow(r, { lat: 11.0168, lng: 76.9558 }, savedMap)),
    recommendations,
    myReviews,
    myContributions,
    myStories,
  });
});

app.get('/api/notifications', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50')
    .all(req.currentUser!.id) as Array<Record<string, unknown>>;
  const notifications = rows.map(mapNotificationRow);
  const unreadCount = notifications.filter((n) => !n.isRead).length;
  res.json({ notifications, unreadCount });
});

app.post('/api/notifications/mark-read', requireAuth, (req: AuthenticatedRequest, res) => {
  const notificationId = req.body?.id ? Number(req.body.id) : null;
  if (notificationId) {
    db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(
      notificationId,
      req.currentUser!.id,
    );
  } else {
    db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.currentUser!.id);
  }
  res.json({ success: true });
});

// ---------------------- CONTACT ----------------------
app.post('/api/contact', (req, res) => {
  const name = String(req.body?.name ?? '').trim();
  const email = String(req.body?.email ?? '').trim();
  const topic = String(req.body?.topic ?? 'General Enquiry').trim();
  const message = String(req.body?.message ?? '').trim();

  if (name.length < 2 || !email.includes('@') || message.length < 10) {
    res.status(400).json({ error: 'Name, valid email, and message (10+ characters) required.' });
    return;
  }

  db.prepare('INSERT INTO contact_messages (name, email, topic, message) VALUES (?, ?, ?, ?)').run(
    name,
    email,
    topic,
    message,
  );
  res.status(201).json({ message: 'Thank you for reaching out. Your message has been logged.' });
});

// ---------------------- ADMIN PORTAL 2.0 (RBAC PROTECTED) ----------------------
app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  const totalUsers = Number((db.prepare('SELECT COUNT(*) AS c FROM users').get() as { c: number }).c);
  const activeUsers = Number(
    (db.prepare(`SELECT COUNT(*) AS c FROM users WHERE status = 'active'`).get() as { c: number }).c,
  );
  const totalDestinations = Number(
    (db.prepare('SELECT COUNT(*) AS c FROM destinations').get() as { c: number }).c,
  );
  const verifiedDestinations = Number(
    (
      db
        .prepare(`SELECT COUNT(*) AS c FROM destinations WHERE verification_status = 'approved' AND is_archived = 0`)
        .get() as { c: number }
    ).c,
  );
  const pendingSubmissions = Number(
    (
      db
        .prepare(
          `SELECT COUNT(*) AS c FROM destinations WHERE verification_status IN ('pending', 'under_review', 'changes_requested')`,
        )
        .get() as { c: number }
    ).c,
  );
  const communityContributions = Number(
    (
      db
        .prepare(`SELECT COUNT(*) AS c FROM destinations WHERE source_type = 'community'`)
        .get() as { c: number }
    ).c,
  );
  const totalReviews = Number((db.prepare('SELECT COUNT(*) AS c FROM reviews').get() as { c: number }).c);
  const reportedReviews = Number(
    (db.prepare(`SELECT COUNT(*) AS c FROM reviews WHERE status = 'reported'`).get() as { c: number }).c,
  );
  const openSafetyReports = Number(
    (db.prepare(`SELECT COUNT(*) AS c FROM safety_reports WHERE status = 'open'`).get() as { c: number }).c,
  );
  const totalStories = Number(
    (db.prepare('SELECT COUNT(*) AS c FROM travel_stories').get() as { c: number }).c,
  );

  const stateDistribution = db
    .prepare(
      `SELECT state, COUNT(*) AS count FROM destinations WHERE is_archived = 0 GROUP BY state ORDER BY count DESC`,
    )
    .all() as Array<{ state: string; count: number }>;

  const categoryDistribution = db
    .prepare(
      `SELECT c.name, c.slug, COUNT(d.id) AS count
       FROM categories c
       LEFT JOIN destinations d ON d.category_slug = c.slug AND d.is_archived = 0
       GROUP BY c.id
       ORDER BY count DESC`,
    )
    .all() as Array<{ name: string; slug: string; count: number }>;

  const districtDistribution = db
    .prepare(
      `SELECT district, state, COUNT(*) AS count
       FROM destinations
       WHERE is_archived = 0
       GROUP BY state, district
       ORDER BY count DESC
       LIMIT 12`,
    )
    .all() as Array<{ district: string; state: string; count: number }>;

  const apiUsageSummary = db
    .prepare(
      `SELECT service, COUNT(*) AS totalCalls,
              SUM(CASE WHEN status_code >= 400 THEN 1 ELSE 0 END) AS errorCalls,
              ROUND(AVG(duration_ms)) AS avgLatencyMs
       FROM api_usage_logs
       GROUP BY service`,
    )
    .all() as Array<{ service: string; totalCalls: number; errorCalls: number; avgLatencyMs: number }>;

  const recentSubmissions = db
    .prepare(
      `SELECT id, name, verification_status, created_at FROM destinations ORDER BY created_at DESC LIMIT 4`,
    )
    .all() as Array<{ id: number; name: string; verification_status: string; created_at: string }>;

  const recentSafety = db
    .prepare(
      `SELECT sr.id, sr.report_type, d.name AS dest_name, sr.created_at
       FROM safety_reports sr JOIN destinations d ON d.id = sr.destination_id
       ORDER BY sr.created_at DESC LIMIT 3`,
    )
    .all() as Array<{ id: number; report_type: string; dest_name: string; created_at: string }>;

  const recentActivity = [
    ...recentSubmissions.map((s) => ({
      id: `sub-${s.id}`,
      kind: 'submission' as const,
      summary: `Destination "${s.name}" (${s.verification_status})`,
      createdAt: s.created_at,
    })),
    ...recentSafety.map((sr) => ({
      id: `safe-${sr.id}`,
      kind: 'safety' as const,
      summary: `Safety report (${sr.report_type}) on ${sr.dest_name}`,
      createdAt: sr.created_at,
    })),
  ]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 7);

  res.json({
    overview: {
      totalUsers,
      activeUsers,
      totalDestinations,
      verifiedDestinations,
      pendingSubmissions,
      communityContributions,
      totalReviews,
      reportedReviews,
      openSafetyReports,
      totalStories,
      stateDistribution: stateDistribution.map((s) => ({ state: s.state, count: Number(s.count) })),
      categoryDistribution: categoryDistribution.map((c) => ({ ...c, count: Number(c.count) })),
      districtDistribution: districtDistribution.map((d) => ({ ...d, count: Number(d.count) })),
      apiUsageSummary: apiUsageSummary.map((a) => ({
        service: a.service,
        totalCalls: Number(a.totalCalls),
        errorCalls: Number(a.errorCalls),
        avgLatencyMs: Number(a.avgLatencyMs ?? 0),
      })),
      recentActivity,
    },
  });
});

app.get('/api/admin/destinations', requireAdmin, (_req, res) => {
  const rows = db
    .prepare(
      `SELECT d.*, c.name AS category_name, u.full_name AS submitted_by_name
       FROM destinations d
       LEFT JOIN categories c ON c.slug = d.category_slug
       LEFT JOIN users u ON u.id = d.submitted_by_user_id
       ORDER BY d.updated_at DESC, d.id DESC`,
    )
    .all() as Array<Record<string, unknown>>;

  res.json({ destinations: rows.map((r) => mapDestinationRow(r)) });
});

app.post('/api/admin/destinations', requireAdmin, (req: AuthenticatedRequest, res) => {
  const b = req.body ?? {};
  const name = String(b.name ?? '').trim();
  const categorySlug = String(b.categorySlug ?? 'waterfalls').trim();
  const district = String(b.district ?? 'Coimbatore').trim();
  const state = String(b.state ?? 'Tamil Nadu').trim();
  const cityOrTaluk = String(b.cityOrTaluk ?? district).trim();
  const locality = String(b.locality ?? district).trim();

  if (name.length < 3) {
    res.status(400).json({ error: 'Destination name required.' });
    return;
  }

  const baseSlug = slugify(`${name}-${district}`) || 'spot';
  let slug = baseSlug;
  let i = 1;
  while (db.prepare('SELECT id FROM destinations WHERE slug = ?').get(slug)) {
    i += 1;
    slug = `${baseSlug}-${i}`;
  }

  const heroImage = b.heroImage ? String(b.heroImage) : null;
  const mediaMeta = heroImage
    ? [
        {
          url: heroImage,
          source: String(b.mediaSource || 'Admin Upload / Verified Source'),
          attribution: String(b.mediaAttribution || req.currentUser!.fullName),
          license: String(b.mediaLicense || 'Platform Permitted'),
          sourceUrl: String(b.mediaSourceUrl || ''),
        },
      ]
    : [];

  const result = db
    .prepare(
      `INSERT INTO destinations (
        slug, name, category_slug, country, state, district, city_or_taluk, locality,
        short_excerpt, description, latitude, longitude, google_place_id,
        source_type, source_name, hero_image, gallery_images_json, media_metadata_json,
        risk_level, risk_factors_json, entry_fee, opening_hours, best_season, recommended_time,
        accessibility_info, parking_info, facilities_json,
        is_sample_data, is_featured, verification_status, submitted_by_user_id, verified_at
      ) VALUES (?, ?, ?, 'India', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, datetime('now'))`,
    )
    .run(
      slug,
      name,
      categorySlug,
      state,
      district,
      cityOrTaluk,
      locality,
      String(b.shortExcerpt || `${name} in ${district}, ${state}.`),
      String(b.description || `${name} — verified destination record.`),
      Number(b.latitude ?? 11.0168),
      Number(b.longitude ?? 76.9558),
      b.googlePlaceId ? String(b.googlePlaceId) : null,
      String(b.sourceType || 'hotspot_verified'),
      String(b.sourceName || 'HotSpot Admin Verification'),
      heroImage,
      JSON.stringify(heroImage ? [heroImage] : []),
      JSON.stringify(mediaMeta),
      ['low', 'medium', 'high'].includes(b.riskLevel) ? b.riskLevel : 'medium',
      JSON.stringify(
        b.riskFactors ?? {
          terrainDifficulty: String(b.terrainDifficulty || 'Standard outdoor terrain'),
          waterDepth: String(b.waterDepth || 'Not verified'),
          wildlifePresence: String(b.wildlifePresence || 'Not verified'),
          mobileNetwork: String(b.mobileNetwork || 'Not verified'),
          roadConditions: String(b.roadConditions || 'Not verified'),
          historicalIncidents: 'Admin verified',
          recommendations: ['Verify local conditions before departure'],
          warnings: [],
          emergencyGuidance: 'Dial 112 in emergencies.',
          verifiedDate: new Date().toISOString().slice(0, 10),
          assessmentSource: 'HotSpot Admin Review',
        },
      ),
      b.entryFee ? String(b.entryFee) : null,
      b.openingHours ? String(b.openingHours) : null,
      b.bestSeason ? String(b.bestSeason) : null,
      b.recommendedTime ? String(b.recommendedTime) : null,
      b.accessibilityInfo ? String(b.accessibilityInfo) : null,
      b.parkingInfo ? String(b.parkingInfo) : null,
      JSON.stringify(Array.isArray(b.facilities) ? b.facilities : []),
      Number(Boolean(b.isFeatured)),
      String(b.verificationStatus || 'approved'),
      req.currentUser!.id,
    );

  const row = db
    .prepare(
      'SELECT d.*, c.name AS category_name FROM destinations d LEFT JOIN categories c ON c.slug = d.category_slug WHERE d.id = ?',
    )
    .get(Number(result.lastInsertRowid)) as Record<string, unknown>;
  res.status(201).json({ destination: mapDestinationRow(row) });
});

app.patch('/api/admin/destinations/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM destinations WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Destination not found.' });
    return;
  }

  const b = req.body ?? {};
  db.prepare(
    `UPDATE destinations SET
      name = ?, category_slug = ?, state = ?, district = ?, city_or_taluk = ?, locality = ?,
      short_excerpt = ?, description = ?, latitude = ?, longitude = ?, google_place_id = ?,
      source_type = ?, source_name = ?, hero_image = ?, risk_level = ?,
      entry_fee = ?, opening_hours = ?, best_season = ?,
      is_featured = ?, is_archived = ?, verification_status = ?, updated_at = datetime('now')
     WHERE id = ?`,
  ).run(
    String(b.name ?? existing.name),
    String(b.categorySlug ?? existing.category_slug),
    String(b.state ?? existing.state),
    String(b.district ?? existing.district),
    String(b.cityOrTaluk ?? existing.city_or_taluk ?? existing.district),
    String(b.locality ?? existing.locality),
    String(b.shortExcerpt ?? existing.short_excerpt),
    String(b.description ?? existing.description),
    b.latitude !== undefined ? Number(b.latitude) : Number(existing.latitude),
    b.longitude !== undefined ? Number(b.longitude) : Number(existing.longitude),
    b.googlePlaceId !== undefined
      ? b.googlePlaceId
        ? String(b.googlePlaceId)
        : null
      : existing.google_place_id
        ? String(existing.google_place_id)
        : null,
    String(b.sourceType ?? existing.source_type ?? 'hotspot_verified'),
    String(b.sourceName ?? existing.source_name ?? 'HotSpot Field Record'),
    b.heroImage !== undefined
      ? b.heroImage
        ? String(b.heroImage)
        : null
      : existing.hero_image
        ? String(existing.hero_image)
        : null,
    String(b.riskLevel ?? existing.risk_level),
    b.entryFee !== undefined
      ? b.entryFee
        ? String(b.entryFee)
        : null
      : existing.entry_fee
        ? String(existing.entry_fee)
        : null,
    b.openingHours !== undefined
      ? b.openingHours
        ? String(b.openingHours)
        : null
      : existing.opening_hours
        ? String(existing.opening_hours)
        : null,
    b.bestSeason !== undefined
      ? b.bestSeason
        ? String(b.bestSeason)
        : null
      : existing.best_season
        ? String(existing.best_season)
        : null,
    b.isFeatured !== undefined ? Number(Boolean(b.isFeatured)) : Number(existing.is_featured),
    b.isArchived !== undefined ? Number(Boolean(b.isArchived)) : Number(existing.is_archived ?? 0),
    String(b.verificationStatus ?? existing.verification_status),
    id,
  );

  const updated = db
    .prepare(
      'SELECT d.*, c.name AS category_name FROM destinations d LEFT JOIN categories c ON c.slug = d.category_slug WHERE d.id = ?',
    )
    .get(id) as Record<string, unknown>;
  res.json({ destination: mapDestinationRow(updated) });
});

app.delete('/api/admin/destinations/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM destinations WHERE id = ?').run(Number(req.params.id));
  res.json({ success: true });
});

app.post('/api/admin/places-inspect', requireAdmin, async (req, res) => {
  const query = String(req.body?.query ?? '').trim();
  const lat = req.body?.lat ? Number(req.body.lat) : undefined;
  const lng = req.body?.lng ? Number(req.body.lng) : undefined;
  const result = await searchGooglePlacesText({ textQuery: query, lat, lng, maxResultCount: 8 });
  const existing = db
    .prepare('SELECT id, name, slug, latitude, longitude, google_place_id FROM destinations')
    .all() as Array<{
    id: number;
    name: string;
    slug: string;
    latitude: number;
    longitude: number;
    google_place_id: string | null;
  }>;

  const annotated = result.places.map((p) => {
    const duplicate = existing.find(
      (d) =>
        d.google_place_id === p.placeId ||
        haversineKm(d.latitude, d.longitude, p.latitude, p.longitude) < 1.5,
    );
    return {
      ...p,
      possibleDuplicate: duplicate ? { id: duplicate.id, name: duplicate.name, slug: duplicate.slug } : null,
    };
  });

  res.json({ configured: result.configured, places: annotated, error: result.error });
});

app.get('/api/admin/submissions', requireAdmin, (_req, res) => {
  const rows = db
    .prepare(
      `SELECT d.*, c.name AS category_name, u.full_name AS submitted_by_name
       FROM destinations d
       LEFT JOIN categories c ON c.slug = d.category_slug
       LEFT JOIN users u ON u.id = d.submitted_by_user_id
       WHERE d.verification_status IN ('pending', 'under_review', 'changes_requested', 'rejected')
       ORDER BY CASE WHEN d.verification_status = 'pending' THEN 0 ELSE 1 END, d.created_at DESC`,
    )
    .all() as Array<Record<string, unknown>>;

  res.json({ submissions: rows.map((r) => mapDestinationRow(r)) });
});

app.post('/api/admin/submissions/:id/verify', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const action = String(req.body?.action ?? '');
  const feedback = String(req.body?.feedback ?? '').trim() || null;

  const existing = db
    .prepare('SELECT id, name, slug, submitted_by_user_id FROM destinations WHERE id = ?')
    .get(id) as
    | { id: number; name: string; slug: string; submitted_by_user_id: number | null }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Submission not found.' });
    return;
  }

  let newStatus: string;
  if (action === 'approve') newStatus = 'approved';
  else if (action === 'reject') newStatus = 'rejected';
  else if (action === 'under_review') newStatus = 'under_review';
  else if (action === 'request_changes') newStatus = 'changes_requested';
  else {
    res.status(400).json({ error: 'Action must be approve, under_review, reject, or request_changes.' });
    return;
  }

  db.prepare(
    `UPDATE destinations SET
       verification_status = ?,
       admin_feedback = ?,
       verified_at = CASE WHEN ? = 'approved' THEN datetime('now') ELSE verified_at END,
       updated_at = datetime('now')
     WHERE id = ?`,
  ).run(newStatus, feedback, newStatus, id);

  if (existing.submitted_by_user_id) {
    const title =
      newStatus === 'approved'
        ? 'Submission Approved!'
        : newStatus === 'rejected'
          ? 'Submission Declined'
          : newStatus === 'under_review'
            ? 'Submission Under Review'
            : 'Changes Requested on Submission';
    const message =
      newStatus === 'approved'
        ? `"${existing.name}" has passed verification and is now live on HotSpot!`
        : `"${existing.name}" status changed to ${newStatus.replace('_', ' ')}.${feedback ? ` Note: ${feedback}` : ''}`;

    createNotification(
      existing.submitted_by_user_id,
      'submission',
      title,
      message,
      newStatus === 'approved' ? `/destinations/${existing.slug}` : '/contributions',
    );
  }

  res.json({ status: newStatus, feedback });
});

app.get('/api/admin/users', requireAdmin, (_req, res) => {
  const rows = db.prepare('SELECT * FROM users ORDER BY created_at DESC').all() as Array<
    Record<string, unknown>
  >;
  res.json({ users: rows.map(mapUserRow) });
});

app.patch('/api/admin/users/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
  const targetId = Number(req.params.id);
  const status = req.body?.status;
  const role = req.body?.role;

  if (targetId === req.currentUser!.id && (status === 'suspended' || role === 'user')) {
    res.status(400).json({ error: 'Cannot suspend or demote your own active admin session.' });
    return;
  }

  if (status && ['active', 'suspended'].includes(status)) {
    db.prepare('UPDATE users SET status = ? WHERE id = ?').run(status, targetId);
  }
  if (role && ['user', 'admin'].includes(role)) {
    db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, targetId);
  }

  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(targetId) as Record<string, unknown>;
  res.json({ user: mapUserRow(row) });
});

app.get('/api/admin/reviews', requireAdmin, (_req, res) => {
  const rows = db
    .prepare(
      `SELECT r.*, u.full_name AS user_name, u.username AS user_username, u.avatar_url AS user_avatar,
              d.name AS destination_name, d.slug AS destination_slug
       FROM reviews r
       JOIN users u ON u.id = r.user_id
       JOIN destinations d ON d.id = r.destination_id
       ORDER BY CASE WHEN r.status = 'reported' THEN 0 ELSE 1 END, r.created_at DESC`,
    )
    .all() as Array<Record<string, unknown>>;

  res.json({ reviews: rows.map((r) => mapReviewRow(r)) });
});

app.patch('/api/admin/reviews/:id', requireAdmin, (req, res) => {
  const reviewId = Number(req.params.id);
  const status = String(req.body?.status ?? '');
  if (!['published', 'hidden'].includes(status)) {
    res.status(400).json({ error: 'Status must be published or hidden.' });
    return;
  }
  const existing = db.prepare('SELECT destination_id FROM reviews WHERE id = ?').get(reviewId) as
    | { destination_id: number }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Review not found.' });
    return;
  }

  db.prepare('UPDATE reviews SET status = ?, report_reason = NULL WHERE id = ?').run(status, reviewId);
  recalculateDestinationRating(existing.destination_id);
  res.json({ success: true });
});

app.get('/api/admin/safety-reports', requireAdmin, (_req, res) => {
  const rows = db
    .prepare(
      `SELECT sr.*, d.name AS destination_name, d.slug AS destination_slug
       FROM safety_reports sr
       JOIN destinations d ON d.id = sr.destination_id
       ORDER BY CASE WHEN sr.status = 'open' THEN 0 ELSE 1 END, sr.created_at DESC`,
    )
    .all() as Array<Record<string, unknown>>;
  res.json({ reports: rows.map(mapSafetyReportRow) });
});

app.patch('/api/admin/safety-reports/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const status = String(req.body?.status ?? 'reviewed');
  const adminNote = String(req.body?.adminNote ?? '').trim() || null;
  if (!['open', 'reviewed', 'resolved'].includes(status)) {
    res.status(400).json({ error: 'Invalid status.' });
    return;
  }
  db.prepare('UPDATE safety_reports SET status = ?, admin_note = ? WHERE id = ?').run(
    status,
    adminNote,
    id,
  );
  res.json({ success: true });
});

app.post('/api/admin/categories', requireAdmin, (req, res) => {
  const name = String(req.body?.name ?? '').trim();
  const description = String(req.body?.description ?? '').trim();
  const iconName = String(req.body?.iconName ?? 'Compass').trim();
  const coverImage = req.body?.coverImage ? String(req.body.coverImage).trim() : null;
  if (name.length < 2) {
    res.status(400).json({ error: 'Category name required.' });
    return;
  }
  const slug = slugify(name);
  const maxOrder = Number(
    (db.prepare('SELECT MAX(sort_order) AS m FROM categories').get() as { m: number | null }).m ?? 17,
  );
  db.prepare(
    'INSERT INTO categories (slug, name, description, icon_name, cover_image, sort_order) VALUES (?, ?, ?, ?, ?, ?)',
  ).run(slug, name, description, iconName, coverImage, maxOrder + 1);
  res.status(201).json({ success: true });
});

app.patch('/api/admin/categories/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const b = req.body ?? {};
  const existing = db.prepare('SELECT * FROM categories WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Category not found.' });
    return;
  }
  db.prepare(
    'UPDATE categories SET name = ?, description = ?, icon_name = ?, cover_image = ? WHERE id = ?',
  ).run(
    String(b.name ?? existing.name),
    String(b.description ?? existing.description),
    String(b.iconName ?? existing.icon_name),
    b.coverImage !== undefined
      ? b.coverImage
        ? String(b.coverImage)
        : null
      : existing.cover_image
        ? String(existing.cover_image)
        : null,
    id,
  );
  res.json({ success: true });
});

app.delete('/api/admin/categories/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const cat = db.prepare('SELECT slug FROM categories WHERE id = ?').get(id) as { slug: string } | undefined;
  if (!cat) {
    res.status(404).json({ error: 'Category not found.' });
    return;
  }
  const inUse = Number(
    (db.prepare('SELECT COUNT(*) AS c FROM destinations WHERE category_slug = ?').get(cat.slug) as { c: number }).c,
  );
  if (inUse > 0) {
    res.status(400).json({ error: `Cannot delete: ${inUse} destinations still use this category.` });
    return;
  }
  db.prepare('DELETE FROM categories WHERE id = ?').run(id);
  res.json({ success: true });
});

// Serve built Vite SPA in production
const distDir = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) {
      next();
      return;
    }
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`HotSpot 2.0 API server listening on http://localhost:${PORT}`);
});
