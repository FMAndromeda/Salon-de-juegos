import type { CoopHistoryPack } from '@salon/shared';

export interface HistoryEvent {
  id: string;
  pack: Exclude<CoopHistoryPack, 'all'>;
  title: string;
  year: number;
  hint: string;
}

export function formatYearLabel(year: number): string {
  return year < 0 ? `${Math.abs(year)} a. C.` : `${year}`;
}

/** 72 hitos históricos con años estrictamente únicos entre sí */
export const HISTORY_EVENTS: HistoryEvent[] = [
  // Historia universal (24)
  { id: 'u1', pack: 'universal', title: 'Invención de la escritura cuneiforme en Mesopotamia', year: -3200, hint: 'Antigüedad · Sumeria' },
  { id: 'u2', pack: 'universal', title: 'Construcción de la Gran Pirámide de Guiza', year: -2560, hint: 'Egipto antiguo' },
  { id: 'u3', pack: 'universal', title: 'Promulgación del Código de Hammurabi', year: -1754, hint: 'Babilonia' },
  { id: 'u4', pack: 'universal', title: 'Primeros Juegos Olímpicos de la Antigüedad', year: -776, hint: 'Grecia clásica' },
  { id: 'u5', pack: 'universal', title: 'Fundación de la República Romana', year: -509, hint: 'Roma antigua' },
  { id: 'u6', pack: 'universal', title: 'Asesinato de Julio César', year: -44, hint: 'Idus de marzo' },
  { id: 'u7', pack: 'universal', title: 'Caída del Imperio romano de Occidente', year: 476, hint: 'Fin de la Edad Antigua' },
  { id: 'u8', pack: 'universal', title: 'La Hégira de Mahoma hacia Medina', year: 622, hint: 'Inicio del calendario islámico' },
  { id: 'u9', pack: 'universal', title: 'Coronación de Carlomagno como emperador', year: 800, hint: 'Imperio carolingio' },
  { id: 'u10', pack: 'universal', title: 'Convocatoria de la Primera Cruzada', year: 1095, hint: 'Edad Media' },
  { id: 'u11', pack: 'universal', title: 'Firma de la Carta Magna en Inglaterra', year: 1215, hint: 'Juan Sin Tierra' },
  { id: 'u12', pack: 'universal', title: 'Inicio de la peste negra en Europa', year: 1347, hint: 'Siglo XIV' },
  { id: 'u13', pack: 'universal', title: 'Caída de Constantinopla', year: 1453, hint: 'Fin del Imperio bizantino' },
  { id: 'u14', pack: 'universal', title: 'Llegada de Cristóbal Colón a América', year: 1492, hint: 'Edad Moderna' },
  { id: 'u15', pack: 'universal', title: 'Salida de la expedición de Magallanes', year: 1519, hint: 'Primera vuelta al mundo' },
  { id: 'u16', pack: 'universal', title: 'Declaración de Independencia de Estados Unidos', year: 1776, hint: 'Filadelfia' },
  { id: 'u17', pack: 'universal', title: 'Toma de la Bastilla (Revolución Francesa)', year: 1789, hint: 'París' },
  { id: 'u18', pack: 'universal', title: 'Derrota de Napoleón en Waterloo', year: 1815, hint: 'Bélgica' },
  { id: 'u19', pack: 'universal', title: 'Estallido de la Primera Guerra Mundial', year: 1914, hint: 'Atentado de Sarajevo' },
  { id: 'u20', pack: 'universal', title: 'Crack de la Bolsa de Nueva York', year: 1929, hint: 'Gran Depresión' },
  { id: 'u21', pack: 'universal', title: 'Fin de la Segunda Guerra Mundial', year: 1945, hint: 'Creación de la ONU' },
  { id: 'u22', pack: 'universal', title: 'Llegada del Apolo 11 a la Luna', year: 1969, hint: 'Neil Armstrong' },
  { id: 'u23', pack: 'universal', title: 'Caída del Muro de Berlín', year: 1989, hint: 'Final de la Guerra Fría' },
  { id: 'u24', pack: 'universal', title: 'Lanzamiento de Wikipedia', year: 2001, hint: 'Enciclopedia digital' },

  // España y Europa (24)
  { id: 'e1', pack: 'spain_europe', title: 'Desembarco romano en Ampurias', year: -218, hint: 'Segunda guerra púnica' },
  { id: 'e2', pack: 'spain_europe', title: 'Batalla de Guadalete y entrada musulmana', year: 711, hint: 'Al-Ándalus' },
  { id: 'e3', pack: 'spain_europe', title: 'Conquista cristiana de Toledo', year: 1085, hint: 'Alfonso VI' },
  { id: 'e4', pack: 'spain_europe', title: 'Batalla de las Navas de Tolosa', year: 1212, hint: 'Sierra Morena' },
  { id: 'e5', pack: 'spain_europe', title: 'Matrimonio de los Reyes Católicos', year: 1469, hint: 'Isabel y Fernando' },
  { id: 'e6', pack: 'spain_europe', title: 'Inicio del reinado de Carlos I en España', year: 1516, hint: 'Casa de Austria' },
  { id: 'e7', pack: 'spain_europe', title: 'Batalla naval de Lepanto', year: 1571, hint: 'Liga Santa' },
  { id: 'e8', pack: 'spain_europe', title: 'Desastre de la Armada Invencible', year: 1588, hint: 'Felipe II' },
  { id: 'e9', pack: 'spain_europe', title: 'Paz de Westfalia', year: 1648, hint: 'Fin guerra de los 30 años' },
  { id: 'e10', pack: 'spain_europe', title: 'Muerte de Carlos II y cambio de dinastía', year: 1700, hint: 'Guerra de Sucesión' },
  { id: 'e11', pack: 'spain_europe', title: 'Fin del sitio de Barcelona', year: 1714, hint: 'Decreto de Nueva Planta' },
  { id: 'e12', pack: 'spain_europe', title: 'Levantamiento del 2 de mayo en Madrid', year: 1808, hint: 'Guerra de la Independencia' },
  { id: 'e13', pack: 'spain_europe', title: 'Constitución de Cádiz («La Pepa»)', year: 1812, hint: 'Cortes de Cádiz' },
  { id: 'e14', pack: 'spain_europe', title: 'Proclamación de la Primera República española', year: 1873, hint: 'Sexenio Democrático' },
  { id: 'e15', pack: 'spain_europe', title: 'Desastre del 98 (pérdida de Cuba y Filipinas)', year: 1898, hint: 'Generación literaria' },
  { id: 'e16', pack: 'spain_europe', title: 'Proclamación de la Segunda República española', year: 1931, hint: '14 de abril' },
  { id: 'e17', pack: 'spain_europe', title: 'Inicio de la Guerra Civil española', year: 1936, hint: 'Verano del siglo XX' },
  { id: 'e18', pack: 'spain_europe', title: 'Fin de la Guerra Civil española', year: 1939, hint: '1 de abril' },
  { id: 'e19', pack: 'spain_europe', title: 'Firma del Tratado de Roma (CEE)', year: 1957, hint: 'Origen de la UE' },
  { id: 'e20', pack: 'spain_europe', title: 'Inicio de la Transición democrática en España', year: 1975, hint: 'Noviembre' },
  { id: 'e21', pack: 'spain_europe', title: 'Aprobación de la Constitución española actual', year: 1978, hint: 'Referéndum de diciembre' },
  { id: 'e22', pack: 'spain_europe', title: 'Entrada de España en la Comunidad Europea', year: 1986, hint: '1 de enero' },
  { id: 'e23', pack: 'spain_europe', title: 'Juegos Olímpicos de Barcelona y Expo de Sevilla', year: 1992, hint: 'Año olímpico español' },
  { id: 'e24', pack: 'spain_europe', title: 'Entrada en circulación de los billetes en euros', year: 2002, hint: 'Adiós a la peseta' },

  // Ciencia y arte (24)
  { id: 's1', pack: 'science_art', title: 'Invención de la imprenta de tipos móviles', year: 1440, hint: 'Johannes Gutenberg' },
  { id: 's2', pack: 'science_art', title: 'Inicio de la pintura de La Mona Lisa', year: 1503, hint: 'Leonardo da Vinci' },
  { id: 's3', pack: 'science_art', title: 'Teoría heliocéntrica de Copérnico', year: 1543, hint: 'Astronomía renacentista' },
  { id: 's4', pack: 'science_art', title: 'Publicación de la primera parte del Quijote', year: 1605, hint: 'Miguel de Cervantes' },
  { id: 's5', pack: 'science_art', title: 'Primeras observaciones astronómicas con telescopio', year: 1609, hint: 'Galileo Galilei' },
  { id: 's6', pack: 'science_art', title: 'Velázquez pinta Las Meninas', year: 1656, hint: 'Barroco español' },
  { id: 's7', pack: 'science_art', title: 'Principios matemáticos de Newton (gravedad)', year: 1687, hint: 'Física clásica' },
  { id: 's8', pack: 'science_art', title: 'Patente de la máquina de vapor de James Watt', year: 1769, hint: 'Revolución Industrial' },
  { id: 's9', pack: 'science_art', title: 'Primera vacuna contra la viruela', year: 1796, hint: 'Edward Jenner' },
  { id: 's10', pack: 'science_art', title: 'Estreno de la Novena Sinfonía de Beethoven', year: 1824, hint: 'Viena' },
  { id: 's11', pack: 'science_art', title: 'Publicación de El origen de las especies', year: 1859, hint: 'Charles Darwin' },
  { id: 's12', pack: 'science_art', title: 'Patente del teléfono de Alexander Graham Bell', year: 1876, hint: 'Telecomunicaciones' },
  { id: 's13', pack: 'science_art', title: 'Lámpara incandescente práctica de Edison', year: 1879, hint: 'Electricidad' },
  { id: 's14', pack: 'science_art', title: 'Primer vuelo a motor de los hermanos Wright', year: 1903, hint: 'Kitty Hawk' },
  { id: 's15', pack: 'science_art', title: 'Teoría de la relatividad especial de Einstein', year: 1905, hint: 'Annus mirabilis' },
  { id: 's16', pack: 'science_art', title: 'Descubrimiento de la penicilina', year: 1928, hint: 'Alexander Fleming' },
  { id: 's17', pack: 'science_art', title: 'Picasso pinta el Guernica', year: 1937, hint: 'Exposición de París' },
  { id: 's18', pack: 'science_art', title: 'Estructura de doble hélice del ADN', year: 1953, hint: 'Watson, Crick y Franklin' },
  { id: 's19', pack: 'science_art', title: 'Primer trasplante humano de corazón', year: 1967, hint: 'Christiaan Barnard' },
  { id: 's20', pack: 'science_art', title: 'Primer microprocesador comercial (Intel 4004)', year: 1971, hint: 'Informática' },
  { id: 's21', pack: 'science_art', title: 'Adopción del protocolo TCP/IP en ARPANET', year: 1983, hint: 'Nacimiento de Internet' },
  { id: 's22', pack: 'science_art', title: 'Lanzamiento del telescopio espacial Hubble', year: 1990, hint: 'Órbita terrestre' },
  { id: 's23', pack: 'science_art', title: 'Nacimiento de la oveja clonada Dolly', year: 1996, hint: 'Genética' },
  { id: 's24', pack: 'science_art', title: 'Confirmación del bosón de Higgs en el CERN', year: 2012, hint: 'Física de partículas' },
];

export function getHistoryEvents(pack: CoopHistoryPack): HistoryEvent[] {
  if (pack === 'all') return HISTORY_EVENTS;
  return HISTORY_EVENTS.filter((e) => e.pack === pack);
}
