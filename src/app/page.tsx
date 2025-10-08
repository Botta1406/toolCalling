'use client';

import { useState, useEffect, useRef } from 'react';
import { MapPin, Navigation, Loader2, Search, X, ArrowRight } from 'lucide-react';

interface Message {
    role: 'user' | 'assistant' | 'tool';
    content: string;
    toolCall?: any;
    toolName?: string;
}

interface LocationSuggestion {
    display_name: string;
    lat: string;
    lon: string;
    type: string;
    importance: number;
}

export default function GeolocationChat() {
    const [messages, setMessages] = useState<Message[]>([]);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);

    // Distance calculator states
    const [showDistanceCalculator, setShowDistanceCalculator] = useState(false);
    const [fromLocation, setFromLocation] = useState('');
    const [toLocation, setToLocation] = useState('');
    const [fromQuery, setFromQuery] = useState('');
    const [toQuery, setToQuery] = useState('');
    const [fromSuggestions, setFromSuggestions] = useState<LocationSuggestion[]>([]);
    const [toSuggestions, setToSuggestions] = useState<LocationSuggestion[]>([]);
    const [loadingFromSuggestions, setLoadingFromSuggestions] = useState(false);
    const [loadingToSuggestions, setLoadingToSuggestions] = useState(false);
    const [activeField, setActiveField] = useState<'from' | 'to' | null>(null);

    const calculatorRef = useRef<HTMLDivElement>(null);

    // Close dropdown when clicking outside
    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (calculatorRef.current && !calculatorRef.current.contains(event.target as Node)) {
                setShowDistanceCalculator(false);
                setActiveField(null);
            }
        }
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Search locations for FROM field
    const searchFromLocations = async (query: string) => {
        if (query.length < 3) {
            setFromSuggestions([]);
            return;
        }

        setLoadingFromSuggestions(true);
        try {
            const response = await fetch(
                `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=8`,
                { headers: { 'User-Agent': 'GeolocationToolCallingApp/1.0' } }
            );

            if (response.ok) {
                const data = await response.json();
                setFromSuggestions(data);
            }
        } catch (error) {
            console.error('Search error:', error);
        }
        setLoadingFromSuggestions(false);
    };

    // Search locations for TO field
    const searchToLocations = async (query: string) => {
        if (query.length < 3) {
            setToSuggestions([]);
            return;
        }

        setLoadingToSuggestions(true);
        try {
            const response = await fetch(
                `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=8`,
                { headers: { 'User-Agent': 'GeolocationToolCallingApp/1.0' } }
            );

            if (response.ok) {
                const data = await response.json();
                setToSuggestions(data);
            }
        } catch (error) {
            console.error('Search error:', error);
        }
        setLoadingToSuggestions(false);
    };

    // Debounce FROM search
    useEffect(() => {
        const timer = setTimeout(() => {
            if (fromQuery && activeField === 'from') {
                searchFromLocations(fromQuery);
            }
        }, 500);
        return () => clearTimeout(timer);
    }, [fromQuery, activeField]);

    // Debounce TO search
    useEffect(() => {
        const timer = setTimeout(() => {
            if (toQuery && activeField === 'to') {
                searchToLocations(toQuery);
            }
        }, 500);
        return () => clearTimeout(timer);
    }, [toQuery, activeField]);

    const handleFromLocationSelect = (location: LocationSuggestion) => {
        setFromLocation(location.display_name);
        setFromQuery('');
        setFromSuggestions([]);
        setActiveField(null);
    };

    const handleToLocationSelect = (location: LocationSuggestion) => {
        setToLocation(location.display_name);
        setToQuery('');
        setToSuggestions([]);
        setActiveField(null);
    };

    const clearFromLocation = () => {
        setFromLocation('');
        setFromQuery('');
        setFromSuggestions([]);
    };

    const clearToLocation = () => {
        setToLocation('');
        setToQuery('');
        setToSuggestions([]);
    };

    const handleCalculateDistance = () => {
        if (fromLocation && toLocation) {
            setInput(`What's the distance between ${fromLocation} and ${toLocation}`);
            setShowDistanceCalculator(false);
            setFromLocation('');
            setToLocation('');
        }
    };

    const handleSend = async () => {
        if (!input.trim() || loading) return;

        const userMessage: Message = { role: 'user', content: input };
        setMessages(prev => [...prev, userMessage]);
        setInput('');
        setLoading(true);

        try {
            const response = await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ message: input, messages })
            });

            const data = await response.json();

            if (data.error) {
                setMessages(prev => [...prev, {
                    role: 'assistant',
                    content: `Error: ${data.error}`
                }]);
                setLoading(false);
                return;
            }

            setMessages(prev => [...prev, ...data.messages]);
        } catch (error: any) {
            setMessages(prev => [...prev, {
                role: 'assistant',
                content: `Error: ${error.message}`
            }]);
        }

        setLoading(false);
    };

    return (
        <div className="flex flex-col h-screen bg-gradient-to-br from-blue-50 to-green-50">
            {/* Header */}
            <div className="bg-white shadow-md p-6 border-b">
                <div className="max-w-4xl mx-auto">
                    <h1 className="text-3xl font-bold text-gray-800 flex items-center gap-3">
                        <MapPin className="text-blue-500" size={32} />
                        Geolocation Assistant with Tool Calling
                    </h1>
                    <p className="text-sm text-gray-600 mt-2">
                        Calculate distances, find coordinates, get timezone info, and search nearby places
                    </p>
                </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
                <div className="max-w-4xl mx-auto">
                    {messages.length === 0 && (
                        <div className="text-center text-gray-500 mt-20">
                            <Navigation size={48} className="mx-auto mb-4 text-blue-400" />
                            <p className="text-lg">Ask me anything about locations, distances, or coordinates!</p>
                            <p className="text-sm mt-2">Use the distance calculator button to find distances between two locations</p>
                        </div>
                    )}

                    {messages.map((msg, idx) => (
                        <div
                            key={idx}
                            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                        >
                            <div
                                className={`max-w-2xl px-5 py-3 rounded-lg ${
                                    msg.role === 'user'
                                        ? 'bg-blue-500 text-white'
                                        : msg.role === 'tool'
                                            ? 'bg-gray-100 text-gray-800 border-2 border-gray-300 font-mono text-sm'
                                            : 'bg-white text-gray-800 shadow-lg'
                                }`}
                            >
                                {msg.role === 'tool' && (
                                    <div className="text-xs text-gray-500 mb-2 font-bold">
                                        Tool Result: {msg.toolName}
                                    </div>
                                )}
                                {msg.toolCall && (
                                    <div className="text-xs bg-blue-100 text-blue-700 mb-2 p-2 rounded flex items-start gap-2">
                                        <MapPin size={14} className="mt-0.5" />
                                        <div>
                                            <div className="font-bold">{msg.toolCall.name}</div>
                                            <div className="text-xs mt-1">{JSON.stringify(msg.toolCall.arguments, null, 2)}</div>
                                        </div>
                                    </div>
                                )}
                                <div className="whitespace-pre-wrap">{msg.content}</div>
                            </div>
                        </div>
                    ))}

                    {loading && (
                        <div className="flex justify-start">
                            <div className="bg-white px-5 py-3 rounded-lg shadow-lg flex items-center gap-2">
                                <Loader2 className="animate-spin text-blue-500" size={20} />
                                <span className="text-gray-600">Thinking...</span>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Input */}
            <div className="bg-white border-t p-6">
                <div className="max-w-4xl mx-auto">
                    <div className="flex gap-3">
                        {/* Distance Calculator Button */}
                        <div className="relative" ref={calculatorRef}>
                            <button
                                onClick={() => setShowDistanceCalculator(!showDistanceCalculator)}
                                className="p-3 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors"
                                title="Distance Calculator"
                            >
                                <Navigation size={24} />
                            </button>

                            {/* Distance Calculator Dropdown */}
                            {showDistanceCalculator && (
                                <div className="absolute bottom-full mb-2 left-0 w-[500px] bg-white rounded-lg shadow-2xl border-2 border-blue-300 z-50">
                                    <div className="p-6">
                                        <div className="flex items-center justify-between mb-4">
                                            <h3 className="font-bold text-gray-800 text-lg flex items-center gap-2">
                                                <Navigation size={20} className="text-blue-500" />
                                                Distance Calculator
                                            </h3>
                                            <button
                                                onClick={() => {
                                                    setShowDistanceCalculator(false);
                                                    setActiveField(null);
                                                }}
                                                className="text-gray-500 hover:text-gray-700"
                                            >
                                                <X size={20} />
                                            </button>
                                        </div>

                                        {/* FROM Location */}
                                        <div className="mb-4">
                                            <label className="block text-sm font-semibold text-gray-700 mb-2">
                                                From Location
                                            </label>
                                            <div className="relative">
                                                {fromLocation ? (
                                                    <div className="flex items-center gap-2 px-4 py-2 bg-blue-50 border-2 border-blue-300 rounded-lg">
                                                        <MapPin size={16} className="text-blue-500" />
                                                        <span className="flex-1 text-sm">{fromLocation.split(',').slice(0, 3).join(',')}</span>
                                                        <button
                                                            onClick={clearFromLocation}
                                                            className="text-red-500 hover:text-red-700"
                                                        >
                                                            <X size={16} />
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <>
                                                        <input
                                                            type="text"
                                                            value={fromQuery}
                                                            onChange={(e) => {
                                                                setFromQuery(e.target.value);
                                                                setActiveField('from');
                                                            }}
                                                            onFocus={() => setActiveField('from')}
                                                            placeholder="Search starting location..."
                                                            className="w-full px-4 py-2 border-2 border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                                        />

                                                        {activeField === 'from' && fromQuery.length >= 3 && (
                                                            <div className="absolute top-full mt-1 w-full bg-white rounded-lg shadow-xl border-2 border-gray-200 max-h-60 overflow-y-auto z-50">
                                                                {loadingFromSuggestions ? (
                                                                    <div className="flex items-center justify-center py-4">
                                                                        <Loader2 className="animate-spin text-blue-500" size={20} />
                                                                    </div>
                                                                ) : fromSuggestions.length > 0 ? (
                                                                    fromSuggestions.map((suggestion, idx) => (
                                                                        <button
                                                                            key={idx}
                                                                            onClick={() => handleFromLocationSelect(suggestion)}
                                                                            className="w-full text-left px-4 py-3 hover:bg-blue-50 border-b border-gray-200 transition-colors"
                                                                        >
                                                                            <div className="font-semibold text-gray-800 flex items-center gap-2 text-sm">
                                                                                <MapPin size={14} className="text-blue-500" />
                                                                                {suggestion.display_name.split(',')[0]}
                                                                            </div>
                                                                            <div className="text-xs text-gray-500 mt-1 line-clamp-2">
                                                                                {suggestion.display_name}
                                                                            </div>
                                                                        </button>
                                                                    ))
                                                                ) : (
                                                                    <div className="text-center py-4 text-gray-500 text-sm">
                                                                        No locations found
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}
                                                    </>
                                                )}
                                            </div>
                                        </div>

                                        {/* Arrow */}
                                        <div className="flex justify-center mb-4">
                                            <ArrowRight className="text-blue-500" size={24} />
                                        </div>

                                        {/* TO Location */}
                                        <div className="mb-6">
                                            <label className="block text-sm font-semibold text-gray-700 mb-2">
                                                To Location
                                            </label>
                                            <div className="relative">
                                                {toLocation ? (
                                                    <div className="flex items-center gap-2 px-4 py-2 bg-green-50 border-2 border-green-300 rounded-lg">
                                                        <MapPin size={16} className="text-green-500" />
                                                        <span className="flex-1 text-sm">{toLocation.split(',').slice(0, 3).join(',')}</span>
                                                        <button
                                                            onClick={clearToLocation}
                                                            className="text-red-500 hover:text-red-700"
                                                        >
                                                            <X size={16} />
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <>
                                                        <input
                                                            type="text"
                                                            value={toQuery}
                                                            onChange={(e) => {
                                                                setToQuery(e.target.value);
                                                                setActiveField('to');
                                                            }}
                                                            onFocus={() => setActiveField('to')}
                                                            placeholder="Search destination..."
                                                            className="w-full px-4 py-2 border-2 border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent"
                                                        />

                                                        {activeField === 'to' && toQuery.length >= 3 && (
                                                            <div className="absolute top-full mt-1 w-full bg-white rounded-lg shadow-xl border-2 border-gray-200 max-h-60 overflow-y-auto z-50">
                                                                {loadingToSuggestions ? (
                                                                    <div className="flex items-center justify-center py-4">
                                                                        <Loader2 className="animate-spin text-green-500" size={20} />
                                                                    </div>
                                                                ) : toSuggestions.length > 0 ? (
                                                                    toSuggestions.map((suggestion, idx) => (
                                                                        <button
                                                                            key={idx}
                                                                            onClick={() => handleToLocationSelect(suggestion)}
                                                                            className="w-full text-left px-4 py-3 hover:bg-green-50 border-b border-gray-200 transition-colors"
                                                                        >
                                                                            <div className="font-semibold text-gray-800 flex items-center gap-2 text-sm">
                                                                                <MapPin size={14} className="text-green-500" />
                                                                                {suggestion.display_name.split(',')[0]}
                                                                            </div>
                                                                            <div className="text-xs text-gray-500 mt-1 line-clamp-2">
                                                                                {suggestion.display_name}
                                                                            </div>
                                                                        </button>
                                                                    ))
                                                                ) : (
                                                                    <div className="text-center py-4 text-gray-500 text-sm">
                                                                        No locations found
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}
                                                    </>
                                                )}
                                            </div>
                                        </div>

                                        {/* Calculate Button */}
                                        <button
                                            onClick={handleCalculateDistance}
                                            disabled={!fromLocation || !toLocation}
                                            className="w-full py-3 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors font-semibold"
                                        >
                                            Calculate Distance
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>

                        <input
                            type="text"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyPress={(e) => e.key === 'Enter' && handleSend()}
                            placeholder="Ask about locations, distances, coordinates..."
                            className="flex-1 px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            disabled={loading}
                        />
                        <button
                            onClick={handleSend}
                            disabled={loading}
                            className="px-8 py-3 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors font-semibold"
                        >
                            Send
                        </button>
                    </div>

                    <div className="mt-3 text-xs text-gray-500 text-center">
                        Powered by OpenStreetMap Nominatim • Live geolocation data
                    </div>
                </div>
            </div>
        </div>
    );
}
