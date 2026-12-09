import React, { createContext, useCallback, useContext, useState } from 'react';

export interface ActiveLocation {
  label: string;
  lat: number;
  lng: number;
  isLiveGps?: boolean;
}

export const PRESET_LOCATIONS: ActiveLocation[] = [
  { label: 'Coimbatore, Tamil Nadu', lat: 11.0168, lng: 76.9558 },
  { label: 'Pollachi, Tamil Nadu', lat: 10.6588, lng: 77.0087 },
  { label: 'Ooty (Nilgiris), Tamil Nadu', lat: 11.4102, lng: 76.695 },
  { label: 'Kodaikanal, Tamil Nadu', lat: 10.2381, lng: 77.4892 },
  { label: 'Salem, Tamil Nadu', lat: 11.6643, lng: 78.146 },
  { label: 'Madurai, Tamil Nadu', lat: 9.9252, lng: 78.1198 },
  { label: 'Chennai, Tamil Nadu', lat: 13.0827, lng: 80.2707 },
  { label: 'Kochi, Kerala', lat: 9.9312, lng: 76.2673 },
  { label: 'Munnar (Idukki), Kerala', lat: 10.0889, lng: 77.0595 },
  { label: 'Kalpetta (Wayanad), Kerala', lat: 11.6103, lng: 76.082 },
  { label: 'Palakkad, Kerala', lat: 10.7867, lng: 76.6548 },
  { label: 'Kollam, Kerala', lat: 8.8932, lng: 76.6141 },
  { label: 'Bengaluru, Karnataka', lat: 12.9716, lng: 77.5946 },
  { label: 'Mysuru, Karnataka', lat: 12.2958, lng: 76.6394 },
  { label: 'Panaji, Goa', lat: 15.4909, lng: 73.8278 },
];

interface LocationContextValue {
  location: ActiveLocation;
  detecting: boolean;
  setLocation: (loc: ActiveLocation) => void;
  detectCurrentLocation: () => Promise<{ ok: boolean; message: string }>;
}

const LocationContext = createContext<LocationContextValue | null>(null);

export const LocationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [location, setLocation] = useState<ActiveLocation>(() => {
    try {
      const saved = localStorage.getItem('hotspot_location');
      if (saved) return JSON.parse(saved) as ActiveLocation;
    } catch {
      // ignore
    }
    return PRESET_LOCATIONS[0];
  });
  const [detecting, setDetecting] = useState(false);

  const updateLocation = useCallback((loc: ActiveLocation) => {
    setLocation(loc);
    try {
      localStorage.setItem('hotspot_location', JSON.stringify(loc));
    } catch {
      // ignore
    }
  }, []);

  const detectCurrentLocation = useCallback(() => {
    return new Promise<{ ok: boolean; message: string }>((resolve) => {
      if (!navigator.geolocation) {
        resolve({ ok: false, message: 'Geolocation is not supported by this browser.' });
        return;
      }
      setDetecting(true);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const next: ActiveLocation = {
            label: `Current Location (${pos.coords.latitude.toFixed(2)}, ${pos.coords.longitude.toFixed(2)})`,
            lat: Number(pos.coords.latitude.toFixed(4)),
            lng: Number(pos.coords.longitude.toFixed(4)),
            isLiveGps: true,
          };
          updateLocation(next);
          setDetecting(false);
          resolve({
            ok: true,
            message: `Location detected (±${Math.round(pos.coords.accuracy)}m). Map & discovery updated.`,
          });
        },
        (err) => {
          setDetecting(false);
          let msg = 'Location unavailable. Select a regional city manually.';
          if (err.code === err.PERMISSION_DENIED) {
            msg = 'Location permission denied. Select a city manually from the selector.';
          } else if (err.code === err.TIMEOUT) {
            msg = 'GPS fix timed out. Please try again or pick a city manually.';
          }
          resolve({ ok: false, message: msg });
        },
        { enableHighAccuracy: false, timeout: 7500, maximumAge: 60000 },
      );
    });
  }, [updateLocation]);

  return (
    <LocationContext.Provider
      value={{
        location,
        detecting,
        setLocation: updateLocation,
        detectCurrentLocation,
      }}
    >
      {children}
    </LocationContext.Provider>
  );
};

export function useLocationContext() {
  const ctx = useContext(LocationContext);
  if (!ctx) throw new Error('useLocationContext must be used within LocationProvider');
  return ctx;
}
