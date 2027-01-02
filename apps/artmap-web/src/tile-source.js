// Default source is the upstream example's public preview service. For production
// or heavy use, set VITE_ARTMAP_TILE_TEMPLATE to a licensed/self-hosted compatible MVT source.
const env = import.meta.env ?? {};
export const SOURCE_TEMPLATE = env.VITE_ARTMAP_TILE_TEMPLATE || '/api/tiles/{z}/{x}/{y}.mvt';
export const DEFAULT_CREDIT = 'Re:Earth Papers · © OpenStreetMap contributors · Protomaps';
export let CREDIT = env.VITE_ARTMAP_ATTRIBUTION || DEFAULT_CREDIT;
export let SOURCE_LINK = env.VITE_ARTMAP_SOURCE_LINK || 'https://papers.reearth.land/attribution';
export function tileUrl(z,x,y){return SOURCE_TEMPLATE.replace('{z}',String(z)).replace('{x}',String(x)).replace('{y}',String(y));}

export function configureCredit(info){if(['offline','hybrid'].includes(info?.mode)){CREDIT='Protomaps Basemap · © OpenStreetMap contributors · Natural Earth';SOURCE_LINK='https://www.openstreetmap.org/copyright';}}
