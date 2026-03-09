import { PUBLIC_MAPBOX_TOKEN } from '$env/static/public';

export const fallbackBasemap = 'openStreetMap';
export const fallbackTerrainSource = 'mapterhorn';

const placeholderTokens = new Set(['', 'YOUR_MAPBOX_TOKEN']);
const mapboxBasemapIds = new Set(['mapboxOutdoors', 'mapboxSatellite']);

export const hasMapboxToken = !placeholderTokens.has(PUBLIC_MAPBOX_TOKEN.trim());

export function getEffectiveBasemapId(basemapId: string) {
    if (mapboxBasemapIds.has(basemapId) && !hasMapboxToken) {
        return fallbackBasemap;
    }
    return basemapId;
}

export function getEffectiveTerrainSourceId(terrainSourceId: string) {
    if (terrainSourceId === 'mapbox-dem' && !hasMapboxToken) {
        return fallbackTerrainSource;
    }
    return terrainSourceId;
}
