import type { GraphData } from './types'

/**
 * Coordenadas geográficas (lat/lon) dos nós das topologias prontas.
 *
 * Fonte: geocodificação (Nominatim/OpenStreetMap) do nome de cada cidade;
 * os códigos GEANT foram mapeados às suas cidades (ex.: `lon` → Londres,
 * que é o id usado em geant.txt). Precisão ~0,1 km — mais que suficiente
 * para um "mapinha" de referência.
 */
export interface GeoPoint {
  lat: number
  lon: number
}

export const TOPOLOGY_COORDINATES: Record<string, GeoPoint> = {
  Beijing: { lat: 39.9057, lon: 116.3913 },
  Chengdu: { lat: 30.6599, lon: 104.0633 },
  Chongqing: { lat: 30.0552, lon: 107.8749 },
  Guangzhou: { lat: 23.1288, lon: 113.2590 },
  Guiyang: { lat: 26.5878, lon: 106.7087 },
  Haikou: { lat: 20.0462, lon: 110.1957 },
  Hohhot: { lat: 40.8185, lon: 111.6602 },
  HongKong: { lat: 22.3492, lon: 114.1858 },
  Lanzhou: { lat: 36.2859, lon: 103.6323 },
  Lhasa: { lat: 29.6542, lon: 91.1173 },
  Nanjing: { lat: 32.0438, lon: 118.7789 },
  Shanghai: { lat: 31.2313, lon: 121.4700 },
  Suzhou: { lat: 31.3111, lon: 120.6213 },
  Taiyuan: { lat: 37.8700, lon: 112.5437 },
  Tianjin: { lat: 39.3033, lon: 117.4164 },
  Urumqi: { lat: 43.8244, lon: 87.6139 },
  Wuhan: { lat: 30.5789, lon: 114.2921 },
  XiAn: { lat: 34.2610, lon: 108.9423 },
  Xining: { lat: 36.8245, lon: 101.4408 },
  Yinchuan: { lat: 38.4872, lon: 106.2267 },
  albany: { lat: 42.6512, lon: -73.7550 },
  albuquerque: { lat: 35.0841, lon: -106.6510 },
  ams: { lat: 52.3731, lon: 4.8925 },
  aracaju: { lat: -10.9162, lon: -37.0775 },
  ashburn: { lat: 31.7060, lon: -83.6536 },
  ath: { lat: 37.9756, lon: 23.7348 },
  atlanta: { lat: 33.7545, lon: -84.3898 },
  baltimore: { lat: 39.2909, lon: -76.6108 },
  baton_rouge: { lat: 30.4494, lon: -91.1870 },
  bel: { lat: 44.8153, lon: 20.4457 },
  belem: { lat: -1.4506, lon: -48.4682 },
  belo_horizonte: { lat: -19.9286, lon: -43.9350 },
  ber: { lat: 52.5174, lon: 13.3951 },
  bil: { lat: 43.2630, lon: -2.9350 },
  boa_vista: { lat: 2.8208, lon: -60.6720 },
  boise: { lat: 43.6166, lon: -116.2009 },
  boston: { lat: 42.3588, lon: -71.0578 },
  bozeman: { lat: 45.6794, lon: -111.0440 },
  bra: { lat: 48.1435, lon: 17.1083 },
  brasilia: { lat: -15.7940, lon: -47.8828 },
  bru: { lat: 50.8467, lon: 4.3525 },
  buc: { lat: 44.4361, lon: 26.1027 },
  bud: { lat: 47.4818, lon: 19.1449 },
  buffalo: { lat: 42.8864, lon: -78.8781 },
  campina_grande: { lat: -7.2247, lon: -35.8771 },
  campo_grande: { lat: -20.4640, lon: -54.6163 },
  charlotte: { lat: 35.2272, lon: -80.8431 },
  chi: { lat: 47.0245, lon: 28.8323 },
  chicago: { lat: 41.8756, lon: -87.6244 },
  cincinnati: { lat: 39.1013, lon: -84.5127 },
  cleveland: { lat: 41.4997, lon: -81.6937 },
  cop: { lat: 55.6867, lon: 12.5701 },
  cuiaba: { lat: -15.4106, lon: -56.0458 },
  curitiba: { lat: -25.4296, lon: -49.2713 },
  dallas: { lat: 32.7763, lon: -96.7969 },
  denver: { lat: 39.7392, lon: -104.9849 },
  dub: { lat: 53.3494, lon: -6.2606 },
  el_paso: { lat: 31.7601, lon: -106.4870 },
  eugene: { lat: 44.0505, lon: -123.0951 },
  fargo: { lat: 46.8772, lon: -96.7898 },
  florianopolis: { lat: -27.5973, lon: -48.5496 },
  fortaleza: { lat: -3.7932, lon: -38.5280 },
  fra: { lat: 50.1106, lon: 8.6821 },
  gen: { lat: 46.2018, lon: 6.1466 },
  goiania: { lat: -16.6433, lon: -49.2656 },
  ham: { lat: 53.5502, lon: 10.0013 },
  hartford: { lat: 41.7662, lon: -72.6733 },
  hel: { lat: 60.1666, lon: 24.9435 },
  houston: { lat: 29.7589, lon: -95.3677 },
  indianapolis: { lat: 39.7683, lon: -86.1584 },
  ist: { lat: 41.0064, lon: 28.9759 },
  jackson: { lat: 32.2999, lon: -90.1830 },
  jacksonville: { lat: 30.3262, lon: -81.6579 },
  joao_pessoa: { lat: -7.1216, lon: -34.8820 },
  kansas_city: { lat: 39.1001, lon: -94.5781 },
  kie: { lat: 50.4500, lon: 30.5241 },
  las_vegas: { lat: 36.1674, lon: -115.1484 },
  lis: { lat: 38.7078, lon: -9.1366 },
  lon: { lat: 51.5074, lon: -0.1278 },
  los_angeles: { lat: 34.0537, lon: -118.2428 },
  louisville: { lat: 38.2542, lon: -85.7594 },
  luj: { lat: 46.0500, lon: 14.5069 },
  lux: { lat: 49.6113, lon: 6.1298 },
  macapa: { lat: 0.0402, lon: -51.0570 },
  maceio: { lat: -9.6477, lon: -35.7339 },
  mad: { lat: 40.4168, lon: -3.7035 },
  madison: { lat: 43.0747, lon: -89.3842 },
  manaus: { lat: -3.1316, lon: -59.9825 },
  mar: { lat: 43.2964, lon: 5.3778 },
  memphis: { lat: 35.1460, lon: -90.0518 },
  mil: { lat: 45.4642, lon: 9.1896 },
  milwaukee: { lat: 43.0386, lon: -87.9091 },
  minneapolis: { lat: 44.9773, lon: -93.2655 },
  missoula: { lat: 46.8701, lon: -113.9953 },
  nashville: { lat: 36.1623, lon: -86.7743 },
  natal: { lat: -5.8054, lon: -35.2081 },
  new_york: { lat: 40.7127, lon: -74.0060 },
  nic: { lat: 43.7009, lon: 7.2684 },
  olympia: { lat: 47.0451, lon: -122.8950 },
  osl: { lat: 59.9133, lon: 10.7390 },
  palmas: { lat: -10.1914, lon: -48.1118 },
  par: { lat: 48.8535, lon: 2.3484 },
  pensacola: { lat: 30.4213, lon: -87.2169 },
  philadelphia: { lat: 39.9527, lon: -75.1635 },
  phoenix: { lat: 33.4484, lon: -112.0741 },
  pittsburgh: { lat: 40.4407, lon: -80.0026 },
  pod: { lat: 42.4415, lon: 19.2621 },
  por: { lat: 41.1502, lon: -8.6103 },
  portland: { lat: 45.5202, lon: -122.6742 },
  porto_alegre: { lat: -30.1009, lon: -51.1888 },
  porto_velho: { lat: -8.7495, lon: -63.8735 },
  pra: { lat: 50.0875, lon: 14.4213 },
  raleigh: { lat: 35.7804, lon: -78.6391 },
  recife: { lat: -8.0585, lon: -34.8848 },
  reno: { lat: 39.5262, lon: -119.8127 },
  rig: { lat: 56.9494, lon: 24.1052 },
  rio_branco: { lat: -9.9765, lon: -67.8221 },
  rio_de_janeiro: { lat: -22.9382, lon: -43.4638 },
  sacramento: { lat: 38.5811, lon: -121.4939 },
  salt_lake_city: { lat: 40.7596, lon: -111.8868 },
  salvador: { lat: -12.9822, lon: -38.4813 },
  san_antonio: { lat: 29.4246, lon: -98.4951 },
  sao_luis: { lat: -2.5295, lon: -44.2964 },
  sao_paulo: { lat: -23.5507, lon: -46.6334 },
  seattle: { lat: 47.6038, lon: -122.3301 },
  sko: { lat: 41.9961, lon: 21.4317 },
  sof: { lat: 42.6977, lon: 23.3217 },
  spokane: { lat: 47.6572, lon: -117.4235 },
  st_louis: { lat: 38.6254, lon: -90.1900 },
  sto: { lat: 59.3251, lon: 18.0711 },
  sunnyvale: { lat: 37.3688, lon: -122.0363 },
  tal: { lat: 59.4372, lon: 24.7573 },
  tel: { lat: 32.0853, lon: 34.7818 },
  teresina: { lat: -5.0875, lon: -42.8050 },
  the: { lat: 40.6403, lon: 22.9353 },
  tir: { lat: 41.3284, lon: 19.8180 },
  toledo: { lat: 41.6529, lon: -83.5378 },
  tucson: { lat: 32.2229, lon: -110.9748 },
  tulsa: { lat: 36.1563, lon: -95.9928 },
  val: { lat: 39.4697, lon: -0.3763 },
  var: { lat: 52.2320, lon: 21.0067 },
  vie: { lat: 48.2084, lon: 16.3725 },
  vil: { lat: 54.6870, lon: 25.2829 },
  vitoria: { lat: -20.2796, lon: -40.3150 },
  washington_dc: { lat: 38.8951, lon: -77.0364 },
  zag: { lat: 45.8131, lon: 15.9773 },
}

/**
 * Projeta lat/lon em posições de canvas (equiretangular, norte para cima).
 * - y invertido: o canvas cresce para baixo, logo sul = y maior.
 * - x comprimido por cos(latitude central) do grafo, para não esticar o
 *   mapa horizontalmente (relevante p/ ChinaNet e Internet2).
 * - Nós sem coordenada ficam sem posição (o layout automático os posiciona).
 */
const SCALE = 20 // unidades de canvas por grau (nós têm 34px)

export function withGeographicPositions(data: GraphData): GraphData {
  const placed = data.nodes.filter((node) => TOPOLOGY_COORDINATES[node.id] != null)
  if (placed.length === 0) return data

  const meanLat =
    placed.reduce((sum, node) => sum + TOPOLOGY_COORDINATES[node.id].lat, 0) / placed.length
  const meanLon =
    placed.reduce((sum, node) => sum + TOPOLOGY_COORDINATES[node.id].lon, 0) / placed.length
  const k = Math.cos((meanLat * Math.PI) / 180)

  return {
    ...data,
    nodes: data.nodes.map((node) => {
      const geo = TOPOLOGY_COORDINATES[node.id]
      if (geo == null) return node
      return {
        ...node,
        position: {
          x: (geo.lon - meanLon) * k * SCALE,
          y: -(geo.lat - meanLat) * SCALE,
        },
      }
    }),
  }
}
