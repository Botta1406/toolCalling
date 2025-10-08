// types.ts - Create this file in your app folder

export interface CoordinatesResult {
    location: string;
    latitude: number;
    longitude: number;
    formatted: string;
    type?: string;
    importance?: number;
    osm_id?: number;
    error?: string;
}

export interface DistanceResult {
    location1: string;
    location2: string;
    distance_km: number;
    distance_miles: number;
    direction: string;
    bearing_degrees: number;
    coordinates1: {
        lat: number;
        lng: number;
    };
    coordinates2: {
        lat: number;
        lng: number;
    };
    error?: string;
}

export interface TimezoneResult {
    location: string;
    timezone: string;
    current_time: string;
    utc_offset?: string;
    is_dst?: boolean;
    coordinates?: {
        lat: number;
        lng: number;
    };
    note?: string;
    error?: string;
}

export interface ReverseGeocodeResult {
    latitude: number;
    longitude: number;
    address: string;
    city?: string;
    state?: string;
    country?: string;
    country_code?: string;
    postcode?: string;
    road?: string;
    neighbourhood?: string;
    error?: string;
}

export interface NearbyPlace {
    name: string;
    type: string;
    distance_km: number;
    address: string;
    phone?: string;
    website?: string;
    opening_hours?: string;
    coordinates: {
        lat: number;
        lng: number;
    };
}

export interface NearbyPlacesResult {
    location: string;
    category: string;
    search_radius_km: number;
    center_coordinates: {
        lat: number;
        lng: number;
    };
    count: number;
    places: NearbyPlace[];
    error?: string;
}

export type ToolResult =
    | CoordinatesResult
    | DistanceResult
    | TimezoneResult
    | ReverseGeocodeResult
    | NearbyPlacesResult
    | { error: string };

export interface ToolCall {
    name: string;
    arguments: Record<string, any>;
}

export interface DetectionResult {
    shouldCallTool: boolean;
    toolCall?: ToolCall;
    response?: string;
}
