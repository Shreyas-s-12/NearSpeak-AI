import React, { useEffect, useRef, useState } from 'react';
import { MapPin, AlertCircle } from 'lucide-react';

// =============================================================================
// CONFIGURATION
// =============================================================================
// Google Maps API Key - uses environment variable
// Get one from: https://console.cloud.google.com/google/maps-apis/
// Enable Maps JavaScript API in Google Cloud Console
const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

// Track if script is already loaded to avoid multiple loads
let isScriptLoaded = false;
let isLoadingScript = false;

/**
 * MapView Component
 * Displays a Google Map centered on the provided coordinates
 * 
 * @param {number} latitude - User's latitude
 * @param {number} longitude - User's longitude
 */
function MapView({ latitude, longitude }) {
  const mapRef = useRef(null);
  const [mapError, setMapError] = useState(null);
  const [isMapLoaded, setIsMapLoaded] = useState(false);

  // Load Google Maps script dynamically
  useEffect(() => {
    // Check if API key is set (not empty)
    if (!GOOGLE_MAPS_API_KEY) {
      setMapError('Map cannot be loaded - API key not configured');
      return;
    }

    // Create script URL with the API key
    const mapsScriptUrl = `https://maps.googleapis.com/maps/api/js?key=${GOOGLE_MAPS_API_KEY}&libraries=places`;

    // If script is already loaded, just initialize the map
    if (isScriptLoaded && window.google && window.google.maps) {
      initializeMap();
      return;
    }

    // If script is currently loading, wait for it
    if (isLoadingScript) {
      const checkScript = setInterval(() => {
        if (isScriptLoaded && window.google && window.google.maps) {
          clearInterval(checkScript);
          initializeMap();
        }
      }, 100);
      return () => clearInterval(checkScript);
    }

    // Load the script
    isLoadingScript = true;
    const script = document.createElement('script');
    script.src = mapsScriptUrl;
    script.async = true;
    script.defer = true;
    
    script.onload = () => {
      isScriptLoaded = true;
      isLoadingScript = false;
      initializeMap();
    };
    
    script.onerror = () => {
      isLoadingScript = false;
      setMapError('Failed to load Google Maps');
    };
    
    document.head.appendChild(script);

    return () => {
      // Cleanup if needed
    };
  }, []);

  const initializeMap = () => {
    if (!mapRef.current || !window.google || !window.google.maps) {
      return;
    }

    try {
      const { google } = window;
      
      // Create map instance
      const map = new google.maps.Map(mapRef.current, {
        center: { lat: latitude, lng: longitude },
        zoom: 15,
        disableDefaultUI: false,
        zoomControl: true,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
        // Black & white theme styling
        styles: [
          {
            featureType: 'all',
            elementType: 'geometry',
            stylers: [{ color: '#f5f5f5' }]
          },
          {
            featureType: 'all',
            elementType: 'labels.text.fill',
            stylers: [{ color: '#616161' }]
          },
          {
            featureType: 'all',
            elementType: 'labels.text.stroke',
            stylers: [{ color: '#f5f5f5' }]
          },
          {
            featureType: 'administrative',
            elementType: 'geometry',
            stylers: [{ visibility: 'off' }]
          },
          {
            featureType: 'poi',
            stylers: [{ visibility: 'off' }]
          },
          {
            featureType: 'road',
            elementType: 'geometry',
            stylers: [{ color: '#ffffff' }]
          },
          {
            featureType: 'road.arterial',
            elementType: 'labels',
            stylers: [{ visibility: 'off' }]
          },
          {
            featureType: 'road.highway',
            elementType: 'geometry',
            stylers: [{ color: '#dadada' }]
          },
          {
            featureType: 'road.highway',
            elementType: 'labels',
            stylers: [{ visibility: 'off' }]
          },
          {
            featureType: 'road.local',
            stylers: [{ visibility: 'off' }]
          },
          {
            featureType: 'transit',
            stylers: [{ visibility: 'off' }]
          },
          {
            featureType: 'water',
            elementType: 'geometry',
            stylers: [{ color: '#c9c9c9' }]
          }
        ]
      });

      // Add marker at user location
      const marker = new google.maps.Marker({
        position: { lat: latitude, lng: longitude },
        map: map,
        title: 'Patient Location',
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          scale: 10,
          fillColor: '#000000',
          fillOpacity: 1,
          strokeColor: '#ffffff',
          strokeWeight: 2
        }
      });

      // Add info window
      const infoWindow = new google.maps.InfoWindow({
        content: `
          <div style="padding: 8px; font-family: sans-serif;">
            <strong>Patient Location</strong><br/>
            Lat: ${latitude.toFixed(6)}<br/>
            Lng: ${longitude.toFixed(6)}
          </div>
        `
      });

      marker.addListener('click', () => {
        infoWindow.open(map, marker);
      });

      setIsMapLoaded(true);
    } catch (error) {
      console.error('Error initializing map:', error);
      setMapError('Failed to initialize map');
    }
  };

  // Handle error state
  if (mapError) {
    return (
      <div className="flex flex-col items-center justify-center p-4 bg-gray-100 dark:bg-gray-800 rounded-lg min-h-[200px]">
        <AlertCircle className="w-8 h-8 text-gray-500 dark:text-gray-400 mb-2" />
        <p className="text-sm text-gray-600 dark:text-gray-400 text-center">
          {mapError}
        </p>
        <p className="text-xs text-gray-500 dark:text-gray-500 mt-2 text-center">
          Configure Google Maps API key in MapView.jsx
        </p>
      </div>
    );
  }

  // Handle location not available
  if (latitude === undefined || longitude === undefined || latitude === null || longitude === null) {
    return (
      <div className="flex flex-col items-center justify-center p-4 bg-gray-100 dark:bg-gray-800 rounded-lg min-h-[200px]">
        <MapPin className="w-8 h-8 text-gray-500 dark:text-gray-400 mb-2" />
        <p className="text-sm text-gray-600 dark:text-gray-400">
          Location not available
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-lg overflow-hidden border border-gray-200 dark:border-gray-700">
      {/* Map Container */}
      <div 
        ref={mapRef} 
        className="w-full h-[250px] bg-gray-100 dark:bg-gray-800"
        style={{ minHeight: '200px' }}
      />
      
      {/* Loading State */}
      {!isMapLoaded && !mapError && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-100 dark:bg-gray-800">
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
            <span className="text-sm text-gray-600 dark:text-gray-400">Loading map...</span>
          </div>
        </div>
      )}
    </div>
  );
}

export default MapView;
