// src/app/api/chat/route.ts
import { NextRequest, NextResponse } from 'next/server';

// Type definitions
interface ErrorResult {
    error: string;
    [key: string]: any;
}

interface CoordinatesResult {
    location: string;
    latitude: number;
    longitude: number;
    formatted: string;
    type?: string;
}

interface DistanceResult {
    location1: string;
    location2: string;
    distance_km: number;
    distance_miles: number;
    direction: string;
    bearing_degrees: number;
    coordinates1: { lat: number; lng: number };
    coordinates2: { lat: number; lng: number };
}

interface TimezoneResult {
    location: string;
    timezone: string;
    current_time: string;
    utc_offset?: string;
    is_dst?: boolean;
    note?: string;
}

interface ReverseGeocodeResult {
    latitude: number;
    longitude: number;
    address: string;
    city?: string;
    state?: string;
    country?: string;
    postcode?: string;
}

interface NearbyPlacesResult {
    location: string;
    category: string;
    search_radius_km: number;
    count: number;
    places: Array<{
        name: string;
        type: string;
        distance_km: number;
        address: string;
        phone?: string;
        coordinates: { lat: number; lng: number };
    }>;
}

// Type guards
function isErrorResult(result: any): result is ErrorResult {
    return result && typeof result === 'object' && 'error' in result;
}

function isCoordinatesResult(result: any): result is CoordinatesResult {
    return result && typeof result === 'object' && 'latitude' in result && 'longitude' in result && !('error' in result);
}

function isDistanceResult(result: any): result is DistanceResult {
    return result && typeof result === 'object' && 'distance_km' in result && 'distance_miles' in result && !('error' in result);
}

function isTimezoneResult(result: any): result is TimezoneResult {
    return result && typeof result === 'object' && 'timezone' in result && !('error' in result);
}

function isNearbyPlacesResult(result: any): result is NearbyPlacesResult {
    return result && typeof result === 'object' && 'places' in result && !('error' in result);
}

// Add delay to respect API rate limits
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Geocoding function
async function getCoordinatesLive(location: string): Promise<CoordinatesResult | ErrorResult> {
    try {
        await delay(1000);

        const response = await fetch(
            `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(location)}&format=json&limit=1`,
            { headers: { 'User-Agent': 'GeolocationToolCallingApp/1.0' } }
        );

        if (!response.ok) {
            return { error: 'Geocoding service unavailable' };
        }

        const data = await response.json();

        if (!data || data.length === 0) {
            return { error: `Location "${location}" not found` };
        }

        const result = data[0];
        return {
            location: result.display_name,
            latitude: parseFloat(result.lat),
            longitude: parseFloat(result.lon),
            formatted: `${parseFloat(result.lat).toFixed(4)}°${parseFloat(result.lat) >= 0 ? 'N' : 'S'}, ${Math.abs(parseFloat(result.lon)).toFixed(4)}°${parseFloat(result.lon) >= 0 ? 'E' : 'W'}`,
            type: result.type
        };
    } catch (error) {
        return { error: `Geocoding failed: ${error instanceof Error ? error.message : 'Unknown'}` };
    }
}

// Calculate distance using Haversine formula
function calculateHaversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
}

// Calculate distance between two locations
async function calculateDistanceLive(location1: string, location2: string): Promise<DistanceResult | ErrorResult> {
    try {
        const coord1 = await getCoordinatesLive(location1);
        const coord2 = await getCoordinatesLive(location2);

        if (isErrorResult(coord1)) {
            return { error: `Location 1: ${coord1.error}` };
        }
        if (isErrorResult(coord2)) {
            return { error: `Location 2: ${coord2.error}` };
        }

        const distanceKm = calculateHaversineDistance(
            coord1.latitude,
            coord1.longitude,
            coord2.latitude,
            coord2.longitude
        );
        const distanceMiles = distanceKm * 0.621371;

        const y = Math.sin((coord2.longitude - coord1.longitude) * Math.PI / 180) *
            Math.cos(coord2.latitude * Math.PI / 180);
        const x = Math.cos(coord1.latitude * Math.PI / 180) *
            Math.sin(coord2.latitude * Math.PI / 180) -
            Math.sin(coord1.latitude * Math.PI / 180) *
            Math.cos(coord2.latitude * Math.PI / 180) *
            Math.cos((coord2.longitude - coord1.longitude) * Math.PI / 180);
        const bearing = ((Math.atan2(y, x) * 180 / Math.PI) + 360) % 360;

        const directions = ['North', 'NE', 'East', 'SE', 'South', 'SW', 'West', 'NW'];
        const direction = directions[Math.round(bearing / 45) % 8];

        return {
            location1: coord1.location,
            location2: coord2.location,
            distance_km: Math.round(distanceKm * 100) / 100,
            distance_miles: Math.round(distanceMiles * 100) / 100,
            direction: `${coord1.location.split(',')[0]} is ${direction} of ${coord2.location.split(',')[0]}`,
            bearing_degrees: Math.round(bearing),
            coordinates1: { lat: coord1.latitude, lng: coord1.longitude },
            coordinates2: { lat: coord2.latitude, lng: coord2.longitude }
        };
    } catch (error) {
        return { error: `Distance calculation failed: ${error instanceof Error ? error.message : 'Unknown'}` };
    }
}

// Get timezone information
async function getTimezoneLive(location: string): Promise<TimezoneResult | ErrorResult> {
    try {
        const coords = await getCoordinatesLive(location);
        if (isErrorResult(coords)) {
            return coords;
        }

        try {
            const response = await fetch(
                `https://timeapi.io/api/TimeZone/coordinate?latitude=${coords.latitude}&longitude=${coords.longitude}`
            );

            if (!response.ok) {
                const timezoneOffset = Math.round(coords.longitude / 15);
                return {
                    location: coords.location,
                    timezone: `UTC${timezoneOffset >= 0 ? '+' : ''}${timezoneOffset}`,
                    current_time: new Date().toISOString(),
                    note: "Estimated timezone"
                };
            }

            const data = await response.json();

            return {
                location: coords.location,
                timezone: data.timeZone || 'Unknown',
                current_time: data.currentLocalTime || new Date().toISOString(),
                utc_offset: data.currentUtcOffset?.seconds ?
                    `UTC${data.currentUtcOffset.seconds >= 0 ? '+' : ''}${Math.round(data.currentUtcOffset.seconds / 3600)}` : undefined,
                is_dst: data.isDaylightSavingTime
            };
        } catch {
            const timezoneOffset = Math.round(coords.longitude / 15);
            return {
                location: coords.location,
                timezone: `UTC${timezoneOffset >= 0 ? '+' : ''}${timezoneOffset}`,
                current_time: new Date().toISOString(),
                note: "Timezone service unavailable"
            };
        }
    } catch (error) {
        return { error: `Timezone lookup failed: ${error instanceof Error ? error.message : 'Unknown'}` };
    }
}

// Reverse geocoding
async function reverseGeocodeLive(latitude: number, longitude: number): Promise<ReverseGeocodeResult | ErrorResult> {
    try {
        await delay(1000);

        const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json`,
            { headers: { 'User-Agent': 'GeolocationToolCallingApp/1.0' } }
        );

        if (!response.ok) {
            return { error: 'Reverse geocoding unavailable' };
        }

        const data = await response.json();

        return {
            latitude,
            longitude,
            address: data.display_name || 'Unknown',
            city: data.address?.city || data.address?.town,
            state: data.address?.state,
            country: data.address?.country,
            postcode: data.address?.postcode
        };
    } catch (error) {
        return { error: `Reverse geocoding failed: ${error instanceof Error ? error.message : 'Unknown'}` };
    }
}

// Search nearby places
async function searchNearbyPlacesLive(location: string, category: string, radius: number = 5): Promise<NearbyPlacesResult | ErrorResult> {
    try {
        const coords = await getCoordinatesLive(location);
        if (isErrorResult(coords)) {
            return coords;
        }

        const searchRadius = Math.min(radius * 1000, 50000);
        const categoryMap: Record<string, string> = {
            restaurant: 'restaurant', cafe: 'cafe', hotel: 'hotel',
            hospital: 'hospital', school: 'school', bank: 'bank',
            atm: 'atm', pharmacy: 'pharmacy', gas_station: 'fuel', park: 'park'
        };
        const amenity = categoryMap[category] || category;

        try {
            const query = `[out:json][timeout:25];(node["amenity"="${amenity}"](around:${searchRadius},${coords.latitude},${coords.longitude});way["amenity"="${amenity}"](around:${searchRadius},${coords.latitude},${coords.longitude}););out body;>;out skel qt;`;

            const response = await fetch('https://overpass-api.de/api/interpreter', {
                method: 'POST',
                body: query,
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
            });

            if (!response.ok) {
                return {
                    location: coords.location,
                    category,
                    search_radius_km: radius,
                    count: 0,
                    places: []
                };
            }

            const data = await response.json();

            const places = data.elements
                .filter((el: any) => el.tags?.name)
                .map((el: any) => {
                    const placeLat = el.lat || el.center?.lat;
                    const placeLon = el.lon || el.center?.lon;
                    const distance = calculateHaversineDistance(coords.latitude, coords.longitude, placeLat, placeLon);

                    return {
                        name: el.tags.name,
                        type: el.tags.amenity || category,
                        distance_km: Math.round(distance * 100) / 100,
                        address: el.tags['addr:street'] ?
                            `${el.tags['addr:street']}${el.tags['addr:city'] ? ', ' + el.tags['addr:city'] : ''}` :
                            'Address not available',
                        phone: el.tags.phone,
                        coordinates: { lat: placeLat, lng: placeLon }
                    };
                })
                .sort((a: any, b: any) => a.distance_km - b.distance_km)
                .slice(0, 10);

            return {
                location: coords.location,
                category,
                search_radius_km: radius,
                count: places.length,
                places
            };
        } catch {
            return {
                location: coords.location,
                category,
                search_radius_km: radius,
                count: 0,
                places: []
            };
        }
    } catch (error) {
        return { error: `Search failed: ${error instanceof Error ? error.message : 'Unknown'}` };
    }
}

// Execute tool
async function executeTool(toolName: string, args: any): Promise<CoordinatesResult | DistanceResult | TimezoneResult | ReverseGeocodeResult | NearbyPlacesResult | ErrorResult> {
    switch (toolName) {
        case "get_coordinates":
            return await getCoordinatesLive(args.location);
        case "calculate_distance":
            return await calculateDistanceLive(args.location1, args.location2);
        case "get_timezone":
            return await getTimezoneLive(args.location);
        case "reverse_geocode":
            return await reverseGeocodeLive(args.latitude, args.longitude);
        case "search_nearby_places":
            return await searchNearbyPlacesLive(args.location, args.category, args.radius || 5);
        default:
            return { error: `Unknown tool: ${toolName}` };
    }
}

// Detect tool from message
function detectToolFromMessage(message: string) {
    const lowerMessage = message.toLowerCase();

    if (lowerMessage.includes('distance') || lowerMessage.includes('far') ||
        (lowerMessage.includes('between') && (lowerMessage.includes('and') || lowerMessage.includes('to')))) {

        // Improved patterns that better isolate location names
        const patterns = [
            /between\s+([^to\s][^to]+?)\s+(?:and|to)\s+([^?.\n]+)/i,
            /from\s+([^to\s][^to]+?)\s+(?:and|to)\s+([^?.\n]+)/i,
            /distance.*?(?:between|from)\s+([^to\s][^to]+?)\s+(?:and|to)\s+([^?.\n]+)/i
        ];

        for (const pattern of patterns) {
            const matches = message.match(pattern);
            if (matches?.[1] && matches[2]) {
                return {
                    shouldCallTool: true,
                    toolCall: {
                        name: "calculate_distance",
                        arguments: {
                            location1: matches[1].trim(),
                            location2: matches[2].trim()
                        }
                    }
                };
            }
        }
    }

    if (lowerMessage.includes('coordinate') || lowerMessage.includes('latitude') ||
        lowerMessage.includes('longitude') || lowerMessage.includes('location of')) {
        const matches = message.match(/(?:of|for|find|get|show|locate)\s+([^?.\n]+)/i);
        if (matches?.[1]) {
            return {
                shouldCallTool: true,
                toolCall: { name: "get_coordinates", arguments: { location: matches[1].trim() } }
            };
        }
    }

    if (lowerMessage.includes('time') && lowerMessage.includes('in')) {
        const matches = message.match(/in\s+([^?.\n]+)/i);
        if (matches?.[1]) {
            return {
                shouldCallTool: true,
                toolCall: { name: "get_timezone", arguments: { location: matches[1].trim() } }
            };
        }
    }

    if (lowerMessage.includes('near') || lowerMessage.includes('nearby') || lowerMessage.includes('find')) {
        const categories = ['restaurant', 'cafe', 'hotel', 'hospital', 'school', 'bank', 'atm', 'pharmacy', 'gas_station', 'park'];
        const foundCategory = categories.find(cat => lowerMessage.includes(cat) || lowerMessage.includes(cat.replace('_', ' ')));

        if (foundCategory) {
            const locationMatch = message.match(/(?:in|near|around|at)\s+([^?.\n,]+)/i);
            const radiusMatch = message.match(/(?:within|radius)\s+(\d+)\s*k?m/i);

            if (locationMatch?.[1]) {
                return {
                    shouldCallTool: true,
                    toolCall: {
                        name: "search_nearby_places",
                        arguments: {
                            location: locationMatch[1].trim(),
                            category: foundCategory,
                            radius: radiusMatch ? parseInt(radiusMatch[1]) : 5
                        }
                    }
                };
            }
        }
    }

    return {
        shouldCallTool: false,
        response: "I can help with:\n• Distance between locations\n• Coordinates of any place\n• Current time in any location\n• Nearby places\n\nTry: 'Distance between Paris and Tokyo'"
    };
}

// Main POST handler
export async function POST(request: NextRequest) {
    try {
        const { message } = await request.json();

        if (!message || typeof message !== 'string') {
            return NextResponse.json({ error: 'Invalid message' }, { status: 400 });
        }

        const responseMessages: any[] = [];
        const detection = detectToolFromMessage(message);

        if (detection.shouldCallTool && detection.toolCall) {
            responseMessages.push({
                role: 'assistant',
                content: `🔧 Calling tool: ${detection.toolCall.name}`,
                toolCall: detection.toolCall
            });

            const toolResult = await executeTool(detection.toolCall.name, detection.toolCall.arguments);

            responseMessages.push({
                role: 'tool',
                content: JSON.stringify(toolResult, null, 2),
                toolName: detection.toolCall.name
            });

            let naturalResponse = '';

            if (detection.toolCall.name === 'calculate_distance') {
                if (isErrorResult(toolResult)) {
                    naturalResponse = `❌ ${toolResult.error}`;
                } else if (isDistanceResult(toolResult)) {
                    naturalResponse = `📍 **Distance Calculation**\n\nFrom: ${toolResult.location1}\nTo: ${toolResult.location2}\n\n🛣️ Distance: **${toolResult.distance_km} km** (${toolResult.distance_miles} miles)\n🧭 Direction: ${toolResult.direction}\n📐 Bearing: ${toolResult.bearing_degrees}°`;
                }
            } else if (detection.toolCall.name === 'get_coordinates') {
                if (isErrorResult(toolResult)) {
                    naturalResponse = `❌ ${toolResult.error}`;
                } else if (isCoordinatesResult(toolResult)) {
                    naturalResponse = `📍 **Coordinates**\n\n🌐 Location: ${toolResult.location}\n📌 Latitude: ${toolResult.latitude}°\n📌 Longitude: ${toolResult.longitude}°\n📋 Formatted: ${toolResult.formatted}`;
                }
            } else if (detection.toolCall.name === 'get_timezone') {
                if (isErrorResult(toolResult)) {
                    naturalResponse = `❌ ${toolResult.error}`;
                } else if (isTimezoneResult(toolResult)) {
                    naturalResponse = `🕐 **Timezone Information**\n\n📍 Location: ${toolResult.location.split(',')[0]}\n🌍 Timezone: ${toolResult.timezone}\n⏰ Current Time: ${toolResult.current_time}`;
                    if (toolResult.note) {
                        naturalResponse += `\n\nℹ️ Note: ${toolResult.note}`;
                    }
                }
            } else if (detection.toolCall.name === 'search_nearby_places') {
                if (isErrorResult(toolResult)) {
                    naturalResponse = `❌ ${toolResult.error}`;
                } else if (isNearbyPlacesResult(toolResult)) {
                    naturalResponse = `🔍 **Nearby ${toolResult.category}s**\n\n📍 Location: ${toolResult.location.split(',')[0]}\n🎯 Search Radius: ${toolResult.search_radius_km} km\n📊 Found: ${toolResult.count} place(s)\n\n`;
                    if (toolResult.places.length > 0) {
                        toolResult.places.forEach((place, idx) => {
                            naturalResponse += `${idx + 1}. **${place.name}**\n   📏 ${place.distance_km} km away\n   📫 ${place.address}\n\n`;
                        });
                    } else {
                        naturalResponse += `No ${toolResult.category}s found.`;
                    }
                }
            }

            responseMessages.push({ role: 'assistant', content: naturalResponse });
        } else {
            responseMessages.push({
                role: 'assistant',
                content: detection.response || "I can help with geolocation queries!"
            });
        }

        return NextResponse.json({ messages: responseMessages });
    } catch (error) {
        return NextResponse.json(
            { error: 'Server error', details: error instanceof Error ? error.message : 'Unknown' },
            { status: 500 }
        );
    }
}
