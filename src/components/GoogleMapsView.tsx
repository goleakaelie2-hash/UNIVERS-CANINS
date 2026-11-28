import React, { useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { Compass, MapPin, Navigation, Route as RouteIcon, Star } from 'lucide-react';
import { GeoLocationState, ProCategory, ProfessionalProfile } from '../types';
import { formatFcfa, haversineKm } from '../data/abidjanSeed';

interface GoogleMapsViewProps {
  apiKey: string;
  userLocation: GeoLocationState;
  professionals: ProfessionalProfile[];
  selectedPro: ProfessionalProfile | null;
  onSelectPro: (pro: ProfessionalProfile) => void;
  onOpenProfile: (pro: ProfessionalProfile) => void;
  routeTarget: ProfessionalProfile | null;
  onRequestRoute: (pro: ProfessionalProfile) => void;
}

const CATEGORY_COLORS: Record<ProCategory, { bg: string; border: string; label: string }> = {
  trainer: { bg: '#4CAF50', border: '#1B5E20', label: 'Dresseur' },
  vet: { bg: '#0099CC', border: '#01579B', label: 'Vétérinaire' },
  shop: { bg: '#EA580C', border: '#9A3412', label: 'Boutique' },
};

interface PolylineInstance {
  setOptions: (opts: Record<string, unknown>) => void;
  setMap: (map: unknown) => void;
}

interface ComputedRoute {
  createPolylines: () => PolylineInstance[];
  viewport?: unknown;
  distanceMeters?: number;
  durationMillis?: number;
}

function RouteOverlay({
  origin,
  destination,
  onRouteInfo,
}: {
  origin: { lat: number; lng: number };
  destination: { lat: number; lng: number } | null;
  onRouteInfo: (info: { distanceKm: string; durationMin: number } | null) => void;
}) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<PolylineInstance[]>([]);

  useEffect(() => {
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];

    if (!map || !routesLib || !destination) {
      onRouteInfo(null);
      return;
    }

    let cancelled = false;
    const request = {
      origin: { lat: origin.lat, lng: origin.lng },
      destination: { lat: destination.lat, lng: destination.lng },
      travelMode: 'DRIVING',
      fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
    };

    const routeClass = (
      routesLib as unknown as {
        Route?: { computeRoutes: (req: unknown) => Promise<{ routes?: ComputedRoute[] }> };
      }
    ).Route;

    if (!routeClass || typeof routeClass.computeRoutes !== 'function') {
      const dist = haversineKm(origin.lat, origin.lng, destination.lat, destination.lng);
      onRouteInfo({ distanceKm: dist.toFixed(1), durationMin: Math.max(4, Math.round(dist * 3)) });
      return;
    }

    routeClass
      .computeRoutes(request)
      .then((res) => {
        if (cancelled) return;
        const primaryRoute = res?.routes?.[0];
        if (!primaryRoute) return;

        const created = primaryRoute.createPolylines();
        created.forEach((line) => {
          line.setOptions({
            strokeColor: '#D4AF37',
            strokeWeight: 5,
            strokeOpacity: 0.9,
          });
          line.setMap(map);
        });
        polylinesRef.current = created;

        if (primaryRoute.viewport) {
          (map as unknown as { fitBounds: (bounds: unknown) => void }).fitBounds(
            primaryRoute.viewport
          );
        }

        const km = ((primaryRoute.distanceMeters || 0) / 1000).toFixed(1);
        const mins = Math.max(1, Math.round((primaryRoute.durationMillis || 0) / 60000));
        onRouteInfo({ distanceKm: km, durationMin: mins });
      })
      .catch(() => {
        if (!cancelled) {
          const dist = haversineKm(origin.lat, origin.lng, destination.lat, destination.lng);
          onRouteInfo({
            distanceKm: dist.toFixed(1),
            durationMin: Math.max(4, Math.round(dist * 3)),
          });
        }
      });

    return () => {
      cancelled = true;
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, [map, routesLib, origin.lat, origin.lng, destination?.lat, destination?.lng]);

  return null;
}

export const GoogleMapsView: React.FC<GoogleMapsViewProps> = ({
  apiKey,
  userLocation,
  professionals,
  selectedPro,
  onSelectPro,
  onOpenProfile,
  routeTarget,
  onRequestRoute,
}) => {
  const [routeInfo, setRouteInfo] = useState<{ distanceKm: string; durationMin: number } | null>(
    null
  );

  const activePro =
    (selectedPro && professionals.some((p) => p.id === selectedPro.id)
      ? selectedPro
      : professionals[0]) || null;

  if (!apiKey) {
    // Interactive Abidjan spatial canvas when VITE_GOOGLE_MAPS_API_KEY is not yet injected
    const minLat = 5.27;
    const maxLat = 5.4;
    const minLng = -4.1;
    const maxLng = -3.87;
    const project = (lat: number, lng: number) => ({
      x: Math.min(92, Math.max(8, ((lng - minLng) / (maxLng - minLng)) * 100)),
      y: Math.min(88, Math.max(12, ((maxLat - lat) / (maxLat - minLat)) * 100)),
    });
    const userPos = project(userLocation.lat, userLocation.lng);

    return (
      <div className="relative w-full h-[460px] md:h-[540px] rounded-2xl overflow-hidden border border-slate-200 dark:border-[#D4AF37]/25 bg-[#EDF1F7] dark:bg-[#12161E]">
        <svg className="absolute inset-0 w-full h-full opacity-60 dark:opacity-35" viewBox="0 0 100 100" preserveAspectRatio="none">
          <defs>
            <pattern id="uc-grid" width="10" height="10" patternUnits="userSpaceOnUse">
              <path
                d="M 10 0 L 0 0 0 10"
                fill="none"
                className="stroke-slate-300 dark:stroke-[#2B3444]"
                strokeWidth="0.3"
              />
            </pattern>
          </defs>
          <rect width="100" height="100" fill="url(#uc-grid)" />
          <path
            d="M 0 68 Q 30 62 55 72 T 100 66 L 100 100 L 0 100 Z"
            className="fill-sky-200/70 dark:fill-[#0B2239]"
            opacity="0.7"
          />
          <path
            d="M 12 20 L 82 48 M 34 10 L 42 85 M 20 55 L 90 35"
            className="stroke-slate-300 dark:stroke-[#2D3748]"
            strokeWidth="0.8"
          />
          {routeTarget && (
            <line
              x1={userPos.x}
              y1={userPos.y}
              x2={project(routeTarget.lat, routeTarget.lng).x}
              y2={project(routeTarget.lat, routeTarget.lng).y}
              stroke="#D4AF37"
              strokeWidth="1.2"
              strokeDasharray="2 1.5"
            />
          )}
        </svg>

        <div className="absolute top-3 left-3 z-10 px-3 py-1.5 rounded-xl bg-white/90 dark:bg-[#0D0D0D]/85 backdrop-blur-md border border-slate-200 dark:border-[#D4AF37]/30 text-xs text-slate-800 dark:text-neutral-200 flex items-center gap-2 shadow-sm">
          <Compass className="w-3.5 h-3.5 text-[#9A6F09] dark:text-[#D4AF37]" />
          <span>
            {userLocation.source === 'gps' ? 'Position GPS' : 'Zone'} : {userLocation.label}
          </span>
        </div>

        {/* User marker */}
        <div
          style={{ left: `${userPos.x}%`, top: `${userPos.y}%` }}
          className="absolute -translate-x-1/2 -translate-y-1/2 z-10 flex flex-col items-center"
        >
          <div className="w-4 h-4 rounded-full bg-[#D4AF37] ring-4 ring-[#D4AF37]/25 border-2 border-white" />
          <span className="mt-1 px-2 py-0.5 rounded bg-white/95 dark:bg-[#0D0D0D]/85 border border-slate-200 dark:border-transparent text-[10px] font-semibold text-[#9A6F09] dark:text-[#D4AF37] whitespace-nowrap shadow-sm">
            Vous
          </span>
        </div>

        {/* Pro markers */}
        {professionals.map((pro) => {
          const pt = project(pro.lat, pro.lng);
          const color = CATEGORY_COLORS[pro.category];
          const isSelected = activePro?.id === pro.id;
          return (
            <button
              key={pro.id}
              onClick={() => onSelectPro(pro)}
              style={{ left: `${pt.x}%`, top: `${pt.y}%` }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center transition-transform ${
                isSelected ? 'scale-110 z-30' : 'hover:scale-105'
              }`}
            >
              <div
                style={{ backgroundColor: color.bg, borderColor: isSelected ? '#D4AF37' : '#FFFFFF' }}
                className="w-8 h-8 rounded-full border-2 shadow-lg flex items-center justify-center text-white"
              >
                <MapPin className="w-4 h-4" />
              </div>
              <span className="mt-1 px-2 py-0.5 rounded bg-white/95 dark:bg-[#0D0D0D]/90 border border-slate-200 dark:border-white/10 text-[10px] font-medium text-slate-900 dark:text-white whitespace-nowrap max-w-[120px] truncate shadow-sm">
                {pro.businessName}
              </span>
            </button>
          );
        })}

        {routeTarget && (
          <div className="absolute top-3 right-3 z-20 px-3 py-2 rounded-xl bg-white/95 dark:bg-[#0D0D0D]/90 border border-slate-200 dark:border-[#D4AF37]/40 text-xs text-slate-900 dark:text-white flex items-center gap-2 shadow-md">
            <RouteIcon className="w-4 h-4 text-[#9A6F09] dark:text-[#D4AF37]" />
            <span className="tabular-nums">
              {haversineKm(userLocation.lat, userLocation.lng, routeTarget.lat, routeTarget.lng)} km · ~
              {Math.max(5, Math.round(haversineKm(userLocation.lat, userLocation.lng, routeTarget.lat, routeTarget.lng) * 3.5))} min
            </span>
          </div>
        )}

        {activePro ? (
          <MapPreviewCard
            pro={activePro}
            userLocation={userLocation}
            onOpenProfile={onOpenProfile}
            onRequestRoute={onRequestRoute}
          />
        ) : (
          <div className="absolute bottom-3 left-3 right-3 md:left-4 md:right-auto md:w-[360px] z-20 rounded-2xl bg-white/95 dark:bg-[#1A1A1A]/95 backdrop-blur-md border border-slate-200 dark:border-[#D4AF37]/30 p-3.5 text-xs text-slate-600 dark:text-neutral-300 shadow-xl">
            Aucun professionnel ne correspond aux critères sélectionnés. Ajustez les filtres du volet avancé.
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="relative w-full h-[460px] md:h-[540px] rounded-2xl overflow-hidden border border-slate-200 dark:border-[#D4AF37]/25 bg-slate-100 dark:bg-[#12161E]">
      <APIProvider apiKey={apiKey} language="fr" region="CI">
        <GoogleMap
          mapId="DEMO_MAP_ID"
          defaultCenter={{ lat: userLocation.lat, lng: userLocation.lng }}
          defaultZoom={12}
          gestureHandling="greedy"
          disableDefaultUI={false}
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          style={{ width: '100%', height: '100%' }}
        >
          {/* Current User Position */}
          <AdvancedMarker position={{ lat: userLocation.lat, lng: userLocation.lng }} title="Votre position">
            <Pin background="#D4AF37" borderColor="#FFFFFF" glyphColor="#0D0D0D" scale={1.1} />
          </AdvancedMarker>

          {/* Professional Markers */}
          {professionals.map((pro) => {
            const palette = CATEGORY_COLORS[pro.category];
            const isSelected = activePro?.id === pro.id;
            return (
              <AdvancedMarker
                key={pro.id}
                position={{ lat: pro.lat, lng: pro.lng }}
                title={pro.businessName}
                onClick={() => onSelectPro(pro)}
              >
                <Pin
                  background={palette.bg}
                  borderColor={isSelected ? '#D4AF37' : palette.border}
                  glyphColor="#FFFFFF"
                  scale={isSelected ? 1.25 : 1}
                />
              </AdvancedMarker>
            );
          })}

          <RouteOverlay
            origin={{ lat: userLocation.lat, lng: userLocation.lng }}
            destination={routeTarget ? { lat: routeTarget.lat, lng: routeTarget.lng } : null}
            onRouteInfo={setRouteInfo}
          />
        </GoogleMap>
      </APIProvider>

      {routeInfo && routeTarget && (
        <div className="absolute top-3 left-3 z-20 px-3.5 py-2 rounded-xl bg-white/95 dark:bg-[#0D0D0D]/90 backdrop-blur-md border border-slate-200 dark:border-[#D4AF37]/40 text-xs text-slate-900 dark:text-white flex items-center gap-2 shadow-lg">
          <RouteIcon className="w-4 h-4 text-[#9A6F09] dark:text-[#D4AF37]" />
          <span>
            Itinéraire vers <strong>{routeTarget.businessName}</strong> :{' '}
            <span className="tabular-nums text-[#9A6F09] dark:text-[#D4AF37] font-semibold">
              {routeInfo.distanceKm} km · {routeInfo.durationMin} min
            </span>
          </span>
        </div>
      )}

      {activePro ? (
        <MapPreviewCard
          pro={activePro}
          userLocation={userLocation}
          onOpenProfile={onOpenProfile}
          onRequestRoute={onRequestRoute}
        />
      ) : (
        <div className="absolute bottom-3 left-3 right-3 md:left-4 md:right-auto md:w-[360px] z-20 rounded-2xl bg-white/95 dark:bg-[#1A1A1A]/95 backdrop-blur-md border border-slate-200 dark:border-[#D4AF37]/30 p-3.5 text-xs text-slate-600 dark:text-neutral-300 shadow-xl">
          Aucun professionnel ne correspond aux critères sélectionnés. Ajustez les filtres du volet avancé.
        </div>
      )}
    </div>
  );
};

function MapPreviewCard({
  pro,
  userLocation,
  onOpenProfile,
  onRequestRoute,
}: {
  pro: ProfessionalProfile;
  userLocation: GeoLocationState;
  onOpenProfile: (pro: ProfessionalProfile) => void;
  onRequestRoute: (pro: ProfessionalProfile) => void;
}) {
  const distKm = haversineKm(userLocation.lat, userLocation.lng, pro.lat, pro.lng);
  return (
    <div className="absolute bottom-3 left-3 right-3 md:left-4 md:right-auto md:w-[390px] z-20 rounded-2xl bg-white/95 dark:bg-[#1A1A1A]/95 backdrop-blur-md border border-slate-200 dark:border-[#D4AF37]/30 p-3.5 shadow-xl dark:shadow-2xl flex items-center gap-3.5">
      <img
        src={pro.coverImage}
        alt={pro.businessName}
        referrerPolicy="no-referrer"
        className="w-16 h-16 rounded-xl object-cover shrink-0 border border-slate-200 dark:border-white/10"
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <h4 className="font-semibold text-sm text-slate-900 dark:text-white truncate">
            {pro.businessName}
          </h4>
          <span className="text-xs font-medium text-[#9A6F09] dark:text-[#D4AF37] flex items-center gap-1 shrink-0 tabular-nums">
            <Star className="w-3.5 h-3.5 fill-[#D4AF37] text-[#D4AF37]" />
            {pro.ratingAvg.toFixed(1)}
          </span>
        </div>
        <p className="text-xs text-slate-500 dark:text-neutral-400 truncate mt-0.5">
          {pro.city}, {pro.commune} · <span className="tabular-nums">{distKm} km</span>
        </p>
        <div className="flex items-center justify-between gap-2 mt-2">
          <span className="text-xs font-semibold text-[#9A6F09] dark:text-[#D4AF37] tabular-nums">
            À partir de {formatFcfa(pro.basePriceFcfa)}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => onRequestRoute(pro)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-[#232323] dark:hover:bg-[#2F2F2F] text-xs font-medium text-slate-700 dark:text-neutral-200 flex items-center gap-1 transition-colors whitespace-nowrap"
              title="Afficher l'itinéraire"
            >
              <Navigation className="w-3 h-3 text-[#9A6F09] dark:text-[#D4AF37]" />
              Itinéraire
            </button>
            <button
              onClick={() => onOpenProfile(pro)}
              className="px-3 py-1.5 rounded-lg bg-[#D4AF37] hover:bg-[#B8860B] text-xs font-semibold text-[#0D0D0D] transition-colors whitespace-nowrap"
            >
              Voir
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
