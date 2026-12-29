export type CoopGeoRegion = 'world' | 'europe' | 'americas' | 'asia_oceania' | 'africa';
export type CoopGeoCountryRegion = Exclude<CoopGeoRegion, 'world'>;

export interface CoopGeoCountry {
  iso2: string;
  isoNum: string;
  name: string;
  capital: string;
  flag: string;
  region: CoopGeoCountryRegion;
}

/**
 * Países seleccionados con geometría visible en Natural Earth 110m.
 * Mínimo 16 países por región para soportar partidas de 12, 18 y 25 objetivos.
 */
export const COOP_GEO_COUNTRIES: CoopGeoCountry[] = [
  // Europa (24)
  { iso2: 'ES', isoNum: '724', name: 'España', capital: 'Madrid', flag: '🇪🇸', region: 'europe' },
  { iso2: 'PT', isoNum: '620', name: 'Portugal', capital: 'Lisboa', flag: '🇵🇹', region: 'europe' },
  { iso2: 'FR', isoNum: '250', name: 'Francia', capital: 'París', flag: '🇫🇷', region: 'europe' },
  { iso2: 'GB', isoNum: '826', name: 'Reino Unido', capital: 'Londres', flag: '🇬🇧', region: 'europe' },
  { iso2: 'IE', isoNum: '372', name: 'Irlanda', capital: 'Dublín', flag: '🇮🇪', region: 'europe' },
  { iso2: 'IT', isoNum: '380', name: 'Italia', capital: 'Roma', flag: '🇮🇹', region: 'europe' },
  { iso2: 'DE', isoNum: '276', name: 'Alemania', capital: 'Berlín', flag: '🇩🇪', region: 'europe' },
  { iso2: 'NL', isoNum: '528', name: 'Países Bajos', capital: 'Ámsterdam', flag: '🇳🇱', region: 'europe' },
  { iso2: 'BE', isoNum: '056', name: 'Bélgica', capital: 'Bruselas', flag: '🇧🇪', region: 'europe' },
  { iso2: 'CH', isoNum: '756', name: 'Suiza', capital: 'Berna', flag: '🇨🇭', region: 'europe' },
  { iso2: 'AT', isoNum: '040', name: 'Austria', capital: 'Viena', flag: '🇦🇹', region: 'europe' },
  { iso2: 'PL', isoNum: '616', name: 'Polonia', capital: 'Varsovia', flag: '🇵🇱', region: 'europe' },
  { iso2: 'CZ', isoNum: '203', name: 'Chequia', capital: 'Praga', flag: '🇨🇿', region: 'europe' },
  { iso2: 'HU', isoNum: '348', name: 'Hungría', capital: 'Budapest', flag: '🇭🇺', region: 'europe' },
  { iso2: 'RO', isoNum: '642', name: 'Rumanía', capital: 'Bucarest', flag: '🇷🇴', region: 'europe' },
  { iso2: 'GR', isoNum: '300', name: 'Grecia', capital: 'Atenas', flag: '🇬🇷', region: 'europe' },
  { iso2: 'SE', isoNum: '752', name: 'Suecia', capital: 'Estocolmo', flag: '🇸🇪', region: 'europe' },
  { iso2: 'NO', isoNum: '578', name: 'Noruega', capital: 'Oslo', flag: '🇳🇴', region: 'europe' },
  { iso2: 'FI', isoNum: '246', name: 'Finlandia', capital: 'Helsinki', flag: '🇫🇮', region: 'europe' },
  { iso2: 'DK', isoNum: '208', name: 'Dinamarca', capital: 'Copenhague', flag: '🇩🇰', region: 'europe' },
  { iso2: 'IS', isoNum: '352', name: 'Islandia', capital: 'Reikiavik', flag: '🇮🇸', region: 'europe' },
  { iso2: 'UA', isoNum: '804', name: 'Ucrania', capital: 'Kiev', flag: '🇺🇦', region: 'europe' },
  { iso2: 'BG', isoNum: '100', name: 'Bulgaria', capital: 'Sofía', flag: '🇧🇬', region: 'europe' },
  { iso2: 'HR', isoNum: '191', name: 'Croacia', capital: 'Zagreb', flag: '🇭🇷', region: 'europe' },

  // Américas (20)
  { iso2: 'CA', isoNum: '124', name: 'Canadá', capital: 'Ottawa', flag: '🇨🇦', region: 'americas' },
  { iso2: 'US', isoNum: '840', name: 'Estados Unidos', capital: 'Washington D. C.', flag: '🇺🇸', region: 'americas' },
  { iso2: 'MX', isoNum: '484', name: 'México', capital: 'Ciudad de México', flag: '🇲🇽', region: 'americas' },
  { iso2: 'GT', isoNum: '320', name: 'Guatemala', capital: 'Ciudad de Guatemala', flag: '🇬🇹', region: 'americas' },
  { iso2: 'HN', isoNum: '340', name: 'Honduras', capital: 'Tegucigalpa', flag: '🇭🇳', region: 'americas' },
  { iso2: 'CR', isoNum: '188', name: 'Costa Rica', capital: 'San José', flag: '🇨🇷', region: 'americas' },
  { iso2: 'PA', isoNum: '591', name: 'Panamá', capital: 'Ciudad de Panamá', flag: '🇵🇦', region: 'americas' },
  { iso2: 'CU', isoNum: '192', name: 'Cuba', capital: 'La Habana', flag: '🇨🇺', region: 'americas' },
  { iso2: 'DO', isoNum: '214', name: 'República Dominicana', capital: 'Santo Domingo', flag: '🇩🇴', region: 'americas' },
  { iso2: 'CO', isoNum: '170', name: 'Colombia', capital: 'Bogotá', flag: '🇨🇴', region: 'americas' },
  { iso2: 'VE', isoNum: '862', name: 'Venezuela', capital: 'Caracas', flag: '🇻🇪', region: 'americas' },
  { iso2: 'EC', isoNum: '218', name: 'Ecuador', capital: 'Quito', flag: '🇪🇨', region: 'americas' },
  { iso2: 'PE', isoNum: '604', name: 'Perú', capital: 'Lima', flag: '🇵🇪', region: 'americas' },
  { iso2: 'BR', isoNum: '076', name: 'Brasil', capital: 'Brasilia', flag: '🇧🇷', region: 'americas' },
  { iso2: 'BO', isoNum: '068', name: 'Bolivia', capital: 'Sucre', flag: '🇧🇴', region: 'americas' },
  { iso2: 'PY', isoNum: '600', name: 'Paraguay', capital: 'Asunción', flag: '🇵🇾', region: 'americas' },
  { iso2: 'UY', isoNum: '858', name: 'Uruguay', capital: 'Montevideo', flag: '🇺🇾', region: 'americas' },
  { iso2: 'AR', isoNum: '032', name: 'Argentina', capital: 'Buenos Aires', flag: '🇦🇷', region: 'americas' },
  { iso2: 'CL', isoNum: '152', name: 'Chile', capital: 'Santiago', flag: '🇨🇱', region: 'americas' },
  { iso2: 'NI', isoNum: '558', name: 'Nicaragua', capital: 'Managua', flag: '🇳🇮', region: 'americas' },

  // Asia y Oceanía (20)
  { iso2: 'RU', isoNum: '643', name: 'Rusia', capital: 'Moscú', flag: '🇷🇺', region: 'asia_oceania' },
  { iso2: 'TR', isoNum: '792', name: 'Turquía', capital: 'Ankara', flag: '🇹🇷', region: 'asia_oceania' },
  { iso2: 'SA', isoNum: '682', name: 'Arabia Saudí', capital: 'Riad', flag: '🇸🇦', region: 'asia_oceania' },
  { iso2: 'IR', isoNum: '364', name: 'Irán', capital: 'Teherán', flag: '🇮🇷', region: 'asia_oceania' },
  { iso2: 'IQ', isoNum: '368', name: 'Irak', capital: 'Bagdad', flag: '🇮🇶', region: 'asia_oceania' },
  { iso2: 'KZ', isoNum: '398', name: 'Kazajistán', capital: 'Astaná', flag: '🇰🇿', region: 'asia_oceania' },
  { iso2: 'PK', isoNum: '586', name: 'Pakistán', capital: 'Islamabad', flag: '🇵🇰', region: 'asia_oceania' },
  { iso2: 'IN', isoNum: '356', name: 'India', capital: 'Nueva Delhi', flag: '🇮🇳', region: 'asia_oceania' },
  { iso2: 'NP', isoNum: '524', name: 'Nepal', capital: 'Katmandú', flag: '🇳🇵', region: 'asia_oceania' },
  { iso2: 'CN', isoNum: '156', name: 'China', capital: 'Pekín', flag: '🇨🇳', region: 'asia_oceania' },
  { iso2: 'MN', isoNum: '496', name: 'Mongolia', capital: 'Ulán Bator', flag: '🇲🇳', region: 'asia_oceania' },
  { iso2: 'JP', isoNum: '392', name: 'Japón', capital: 'Tokio', flag: '🇯🇵', region: 'asia_oceania' },
  { iso2: 'KR', isoNum: '410', name: 'Corea del Sur', capital: 'Seúl', flag: '🇰🇷', region: 'asia_oceania' },
  { iso2: 'VN', isoNum: '704', name: 'Vietnam', capital: 'Hanói', flag: '🇻🇳', region: 'asia_oceania' },
  { iso2: 'TH', isoNum: '764', name: 'Tailandia', capital: 'Bangkok', flag: '🇹🇭', region: 'asia_oceania' },
  { iso2: 'MY', isoNum: '458', name: 'Malasia', capital: 'Kuala Lumpur', flag: '🇲🇾', region: 'asia_oceania' },
  { iso2: 'ID', isoNum: '360', name: 'Indonesia', capital: 'Yakarta', flag: '🇮🇩', region: 'asia_oceania' },
  { iso2: 'PH', isoNum: '608', name: 'Filipinas', capital: 'Manila', flag: '🇵🇭', region: 'asia_oceania' },
  { iso2: 'AU', isoNum: '036', name: 'Australia', capital: 'Canberra', flag: '🇦🇺', region: 'asia_oceania' },
  { iso2: 'NZ', isoNum: '554', name: 'Nueva Zelanda', capital: 'Wellington', flag: '🇳🇿', region: 'asia_oceania' },

  // África (18)
  { iso2: 'MA', isoNum: '504', name: 'Marruecos', capital: 'Rabat', flag: '🇲🇦', region: 'africa' },
  { iso2: 'DZ', isoNum: '012', name: 'Argelia', capital: 'Argel', flag: '🇩🇿', region: 'africa' },
  { iso2: 'TN', isoNum: '788', name: 'Túnez', capital: 'Túnez', flag: '🇹🇳', region: 'africa' },
  { iso2: 'LY', isoNum: '434', name: 'Libia', capital: 'Trípoli', flag: '🇱🇾', region: 'africa' },
  { iso2: 'EG', isoNum: '818', name: 'Egipto', capital: 'El Cairo', flag: '🇪🇬', region: 'africa' },
  { iso2: 'SN', isoNum: '686', name: 'Senegal', capital: 'Dakar', flag: '🇸🇳', region: 'africa' },
  { iso2: 'ML', isoNum: '466', name: 'Malí', capital: 'Bamako', flag: '🇲🇱', region: 'africa' },
  { iso2: 'GH', isoNum: '288', name: 'Ghana', capital: 'Acra', flag: '🇬🇭', region: 'africa' },
  { iso2: 'NG', isoNum: '566', name: 'Nigeria', capital: 'Abuya', flag: '🇳🇬', region: 'africa' },
  { iso2: 'CM', isoNum: '120', name: 'Camerún', capital: 'Yaundé', flag: '🇨🇲', region: 'africa' },
  { iso2: 'CD', isoNum: '180', name: 'R. D. del Congo', capital: 'Kinsasa', flag: '🇨🇩', region: 'africa' },
  { iso2: 'ET', isoNum: '231', name: 'Etiopía', capital: 'Adís Abeba', flag: '🇪🇹', region: 'africa' },
  { iso2: 'KE', isoNum: '404', name: 'Kenia', capital: 'Nairobi', flag: '🇰🇪', region: 'africa' },
  { iso2: 'TZ', isoNum: '834', name: 'Tanzania', capital: 'Dodoma', flag: '🇹🇿', region: 'africa' },
  { iso2: 'AO', isoNum: '024', name: 'Angola', capital: 'Luanda', flag: '🇦🇴', region: 'africa' },
  { iso2: 'NA', isoNum: '516', name: 'Namibia', capital: 'Windhoek', flag: '🇳🇦', region: 'africa' },
  { iso2: 'ZA', isoNum: '710', name: 'Sudáfrica', capital: 'Pretoria', flag: '🇿🇦', region: 'africa' },
  { iso2: 'MG', isoNum: '450', name: 'Madagascar', capital: 'Antananarivo', flag: '🇲🇬', region: 'africa' },
];

export const COOP_GEO_COUNTRY_BY_ISO2: Record<string, CoopGeoCountry> = Object.fromEntries(
  COOP_GEO_COUNTRIES.map((c) => [c.iso2, c])
);

export const COOP_GEO_REGION_LABELS: Record<CoopGeoRegion, string> = {
  world: 'Mundo',
  europe: 'Europa',
  americas: 'Américas',
  asia_oceania: 'Asia y Oceanía',
  africa: 'África',
};

export function getCountriesForRegion(region: CoopGeoRegion): CoopGeoCountry[] {
  if (region === 'world') return COOP_GEO_COUNTRIES;
  return COOP_GEO_COUNTRIES.filter((c) => c.region === region);
}
