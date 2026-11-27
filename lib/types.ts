/** Shared types for TravelGather (spec Draft 8). */

export type MemberStatus =
  | "active"
  | "grace"
  | "lapsed"
  | "removed"
  | "no_membership_yet";

export type MemberRole = "member" | "leader" | "admin";

export interface Member {
  id: string;
  username: string;
  first_name: string;
  last_name: string;
  email: string;
  address: string | null;
  telephone: string | null;
  role: MemberRole;
  emergency_name: string | null;
  emergency_phone: string | null;
  membership_expires_at: string | null;
  waiver_accepted_at: string | null;
  waiver_version: string | null;
  is_adult_confirmed_at: string | null;
  status: MemberStatus;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  grace_started_at: string | null;
  trial_used_at: string | null;
  removed_at: string | null;
  created_at: string;
}

export type OutingType = "hike" | "bike";
export type Difficulty = "easy" | "moderate" | "hard";
export type OutingStatus = "draft" | "published" | "cancelled";

export interface Outing {
  id: string;
  leader_id: string;
  type: OutingType;
  title: string;
  description: string | null;
  starts_at: string;
  meeting_place: string;
  meeting_lat: number | null;
  meeting_lng: number | null;
  state: string;
  county: string;
  checkin_token: string;
  attendance_finalized_at: string | null;
  distance_miles: number | null;
  elevation_ft: number | null;
  difficulty: Difficulty;
  terrain: string | null;
  pace: string | null;
  gear: string | null;
  capacity: number;
  cancel_cutoff_hours: number | null;
  photo_url: string | null;
  status: OutingStatus;
  created_at: string;
}

export type SignupStatus =
  | "confirmed"
  | "waitlist"
  | "offered"
  | "canceled";

export interface Signup {
  id: string;
  outing_id: string;
  member_id: string;
  status: SignupStatus;
  canceled_at: string | null;
  checked_in_at: string | null;
  checkin_method: "qr" | "button" | "leader" | null;
  created_at: string;
  /** Joined for display: member name + badges. */
  member_name?: string;
  badges?: string[];
  waiver_signed?: boolean;
}

export interface RouteInfo {
  id: string;
  outing_id: string;
  source: string | null;
  source_url: string | null;
  file_url: string | null;
  file_type: string | null;
  /** Simplified GeoJSON LineString. */
  geometry: GeoJSONLineString | null;
  distance_miles: number | null;
  elevation_ft: number | null;
  elevation_loss_ft: number | null;
  duration_minutes: number | null;
  avg_speed_mph: number | null;
  rights_confirmed_at: string | null;
}

export interface GeoJSONLineString {
  type: "LineString";
  coordinates: [number, number, number?][];
}

export interface Badge {
  id: string;
  name: string;
  description: string | null;
  icon: string | null;
  criteria: Record<string, unknown> | null;
}

/** Result of parsing an uploaded route file (GPX / TCX / FIT). */
export interface ParsedRoute {
  points: { lat: number; lng: number; ele: number | null; time: string | null }[];
  distance_miles: number;
  elevation_ft: number;
  elevation_loss_ft: number;
  duration_minutes: number | null;
  avg_speed_mph: number | null;
  min_elevation_ft: number | null;
  max_elevation_ft: number | null;
  start: { lat: number; lng: number } | null;
  end: { lat: number; lng: number } | null;
  /** Simplified GeoJSON LineString (Douglas-Peucker, tolerance in degrees). */
  geometry: GeoJSONLineString;
}

export const SERVICE_AREA: Record<string, string[]> = {
  PA: ["Bucks", "Chester", "Delaware", "Lehigh", "Montgomery", "Northampton", "Philadelphia"],
  NJ: ["Burlington", "Camden", "Gloucester", "Hunterdon", "Mercer", "Warren"],
};

export const DIFFICULTY_TOOLTIPS: Record<Difficulty, string> = {
  easy: "Easy: mostly flat, under 4 miles, relaxed pace. Good for beginners.",
  moderate: "Moderate: 4–8 miles with steady climbs (up to ~800 ft). Some experience helps.",
  hard: "Hard: 8+ miles or steep climbs (800+ ft). For fit, experienced members.",
};

export const PACE_BANDS = ["leisurely", "moderate", "fast"] as const;
