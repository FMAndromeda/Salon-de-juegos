import type { CoopCinemaPack } from '@salon/shared';

export interface CinemaEntry {
  id: string;
  pack: Exclude<CoopCinemaPack, 'all'>;
  title: string;
  year: number;
  director: string;
  composer: string;
  hint: string;
}

/** 68 películas verificadas (título en español, dirección y banda sonora) */
export const CINEMA_ENTRIES: CinemaEntry[] = [
  // Clásicos y Óscar (17)
  { id: 'c1', pack: 'classics_oscar', title: 'El Padrino', year: 1972, director: 'Francis Ford Coppola', composer: 'Nino Rota', hint: 'Saga familiar mafiosa' },
  { id: 'c2', pack: 'classics_oscar', title: 'Pulp Fiction', year: 1994, director: 'Quentin Tarantino', composer: 'Varios (Dick Dale)', hint: 'Historias cruzadas en L. A.' },
  { id: 'c3', pack: 'classics_oscar', title: 'Forrest Gump', year: 1994, director: 'Robert Zemeckis', composer: 'Alan Silvestri', hint: 'Banco y bombones' },
  { id: 'c4', pack: 'classics_oscar', title: 'La lista de Schindler', year: 1993, director: 'Steven Spielberg', composer: 'John Williams', hint: 'Drama en blanco y negro' },
  { id: 'c5', pack: 'classics_oscar', title: 'Parásitos', year: 2019, director: 'Bong Joon-ho', composer: 'Jung Jae-il', hint: 'Óscar a mejor película' },
  { id: 'c6', pack: 'classics_oscar', title: 'Psicosis', year: 1960, director: 'Alfred Hitchcock', composer: 'Bernard Herrmann', hint: 'Motel Bates' },
  { id: 'c7', pack: 'classics_oscar', title: 'Ciudadano Kane', year: 1941, director: 'Orson Welles', composer: 'Bernard Herrmann', hint: 'Rosebud' },
  { id: 'c8', pack: 'classics_oscar', title: 'El silencio de los corderos', year: 1991, director: 'Jonathan Demme', composer: 'Howard Shore', hint: 'Clarice Starling' },
  { id: 'c9', pack: 'classics_oscar', title: 'Cadena perpetua', year: 1994, director: 'Frank Darabont', composer: 'Thomas Newman', hint: 'Prisión de Shawshank' },
  { id: 'c10', pack: 'classics_oscar', title: 'Uno de los nuestros', year: 1990, director: 'Martin Scorsese', composer: 'Varios (Clásicos rock)', hint: 'Henry Hill' },
  { id: 'c11', pack: 'classics_oscar', title: 'Titanic', year: 1997, director: 'James Cameron', composer: 'James Horner', hint: 'Transatlántico de 1912' },
  { id: 'c12', pack: 'classics_oscar', title: 'Gladiator', year: 2000, director: 'Ridley Scott', composer: 'Hans Zimmer', hint: 'Máximo Décimo Meridio' },
  { id: 'c13', pack: 'classics_oscar', title: 'La La Land', year: 2016, director: 'Damien Chazelle', composer: 'Justin Hurwitz', hint: 'Musical en Los Ángeles' },
  { id: 'c14', pack: 'classics_oscar', title: 'El resplandor', year: 1980, director: 'Stanley Kubrick', composer: 'Wendy Carlos', hint: 'Hotel Overlook' },
  { id: 'c15', pack: 'classics_oscar', title: 'Casablanca', year: 1942, director: 'Michael Curtiz', composer: 'Max Steiner', hint: 'Café de Rick' },
  { id: 'c16', pack: 'classics_oscar', title: 'American Beauty', year: 1999, director: 'Sam Mendes', composer: 'Thomas Newman', hint: 'Pétalos rojos' },
  { id: 'c17', pack: 'classics_oscar', title: 'Oppenheimer', year: 2023, director: 'Christopher Nolan', composer: 'Ludwig Göransson', hint: 'Proyecto Manhattan' },

  // Ciencia ficción y fantasía (17)
  { id: 'f1', pack: 'scifi_fantasy', title: 'Blade Runner', year: 1982, director: 'Ridley Scott', composer: 'Vangelis', hint: 'Replicantes bajo la lluvia' },
  { id: 'f2', pack: 'scifi_fantasy', title: 'Interstellar', year: 2014, director: 'Christopher Nolan', composer: 'Hans Zimmer', hint: 'Agujero negro Gargantua' },
  { id: 'f3', pack: 'scifi_fantasy', title: 'El Señor de los Anillos: La Comunidad', year: 2001, director: 'Peter Jackson', composer: 'Howard Shore', hint: 'La Comarca y Mordor' },
  { id: 'f4', pack: 'scifi_fantasy', title: 'Matrix', year: 1999, director: 'Hermanas Wachowski', composer: 'Don Davis', hint: 'Pastilla roja o azul' },
  { id: 'f5', pack: 'scifi_fantasy', title: 'El viaje de Chihiro', year: 2001, director: 'Hayao Miyazaki', composer: 'Joe Hisaishi', hint: 'Casa de baños termales' },
  { id: 'f6', pack: 'scifi_fantasy', title: 'Star Wars: Una nueva esperanza', year: 1977, director: 'George Lucas', composer: 'John Williams', hint: 'Tatooine y la Fuerza' },
  { id: 'f7', pack: 'scifi_fantasy', title: 'Dune', year: 2021, director: 'Denis Villeneuve', composer: 'Hans Zimmer', hint: 'Planeta Arrakis' },
  { id: 'f8', pack: 'scifi_fantasy', title: 'E.T. el extraterrestre', year: 1982, director: 'Steven Spielberg', composer: 'John Williams', hint: 'Bicicleta voladora' },
  { id: 'f9', pack: 'scifi_fantasy', title: 'Regreso al futuro', year: 1985, director: 'Robert Zemeckis', composer: 'Alan Silvestri', hint: 'DeLorean y 1955' },
  { id: 'f10', pack: 'scifi_fantasy', title: 'El laberinto del fauno', year: 2006, director: 'Guillermo del Toro', composer: 'Javier Navarrete', hint: 'Fábula oscura de 1944' },
  { id: 'f11', pack: 'scifi_fantasy', title: 'Mad Max: Furia en la carretera', year: 2015, director: 'George Miller', composer: 'Junkie XL', hint: 'Persecución por el desierto' },
  { id: 'f12', pack: 'scifi_fantasy', title: 'La llegada', year: 2016, director: 'Denis Villeneuve', composer: 'Jóhann Jóhannsson', hint: 'Lenguaje heptápodo' },
  { id: 'f13', pack: 'scifi_fantasy', title: '2001: Una odisea del espacio', year: 1968, director: 'Stanley Kubrick', composer: 'Richard Strauss / Ligeti', hint: 'HAL 9000' },
  { id: 'f14', pack: 'scifi_fantasy', title: 'Avatar', year: 2009, director: 'James Cameron', composer: 'James Horner', hint: 'Luna de Pandora' },
  { id: 'f15', pack: 'scifi_fantasy', title: 'Eduardo Manostijeras', year: 1990, director: 'Tim Burton', composer: 'Danny Elfman', hint: 'Nieve esculpida en hielo' },
  { id: 'f16', pack: 'scifi_fantasy', title: 'El quinto elemento', year: 1997, director: 'Luc Besson', composer: 'Éric Serra', hint: 'Taxi volador en 2263' },
  { id: 'f17', pack: 'scifi_fantasy', title: 'Todo a la vez en todas partes', year: 2022, director: 'Daniel Kwan y Daniel Scheinert', composer: 'Son Lux', hint: 'Multiverso y lavandería' },

  // Cine español y europeo (17)
  { id: 'e1', pack: 'spanish_euro', title: 'Todo sobre mi madre', year: 1999, director: 'Pedro Almodóvar', composer: 'Alberto Iglesias', hint: 'Óscar a película extranjera' },
  { id: 'e2', pack: 'spanish_euro', title: 'Mar adentro', year: 2004, director: 'Alejandro Amenábar', composer: 'Alejandro Amenábar', hint: 'Historia de Ramón Sampedro' },
  { id: 'e3', pack: 'spanish_euro', title: 'Amélie', year: 2001, director: 'Jean-Pierre Jeunet', composer: 'Yann Tiersen', hint: 'Montmartre en París' },
  { id: 'e4', pack: 'spanish_euro', title: 'La vida es bella', year: 1997, director: 'Roberto Benigni', composer: 'Nicola Piovani', hint: '¡Buenos días, princesa!' },
  { id: 'e5', pack: 'spanish_euro', title: 'Cinema Paradiso', year: 1988, director: 'Giuseppe Tornatore', composer: 'Ennio Morricone', hint: 'Proyeccionista en Sicilia' },
  { id: 'e6', pack: 'spanish_euro', title: 'Celda 211', year: 2009, director: 'Daniel Monzón', composer: 'Roque Baños', hint: 'Motín carcelario' },
  { id: 'e7', pack: 'spanish_euro', title: 'La isla mínima', year: 2014, director: 'Alberto Rodríguez', composer: 'Julio de la Rosa', hint: 'Marismas del Guadalquivir' },
  { id: 'e8', pack: 'spanish_euro', title: 'Lo imposible', year: 2012, director: 'J. A. Bayona', composer: 'Fernando Velázquez', hint: 'Tsunami de 2004' },
  { id: 'e9', pack: 'spanish_euro', title: 'El ángel exterminador', year: 1962, director: 'Luis Buñuel', composer: 'Raúl Lavista', hint: 'Surrealismo español' },
  { id: 'e10', pack: 'spanish_euro', title: 'El verdugo', year: 1963, director: 'Luis García Berlanga', composer: 'Miguel Asins Arbó', hint: 'Humor negro clásico' },
  { id: 'e11', pack: 'spanish_euro', title: 'Intocable', year: 2011, director: 'Olivier Nakache y Éric Toledano', composer: 'Ludovico Einaudi', hint: 'Amistad en París' },
  { id: 'e12', pack: 'spanish_euro', title: 'El pianista', year: 2002, director: 'Roman Polanski', composer: 'Wojciech Kilar', hint: 'Varsovia en la guerra' },
  { id: 'e13', pack: 'spanish_euro', title: 'La gran belleza', year: 2013, director: 'Paolo Sorrentino', composer: 'Lele Marchitelli', hint: 'Noches en Roma' },
  { id: 'e14', pack: 'spanish_euro', title: 'As bestas', year: 2022, director: 'Rodrigo Sorogoyen', composer: 'Olivier Arson', hint: 'Aldea gallega' },
  { id: 'e15', pack: 'spanish_euro', title: 'Alcarràs', year: 2022, director: 'Carla Simón', composer: 'Andrea Koch', hint: 'Familia de melocotoneros' },
  { id: 'e16', pack: 'spanish_euro', title: 'La sociedad de la nieve', year: 2023, director: 'J. A. Bayona', composer: 'Michael Giacchino', hint: 'Los Andes, 1972' },
  { id: 'e17', pack: 'spanish_euro', title: 'Volver', year: 2006, director: 'Pedro Almodóvar', composer: 'Alberto Iglesias', hint: 'La Mancha y tango' },

  // Grandes bandas sonoras (17)
  { id: 's1', pack: 'soundtracks', title: 'El bueno, el feo y el malo', year: 1966, director: 'Sergio Leone', composer: 'Ennio Morricone', hint: 'Silbido mítico del oeste' },
  { id: 's2', pack: 'soundtracks', title: 'El rey león', year: 1994, director: 'Roger Allers y Rob Minkoff', composer: 'Hans Zimmer', hint: 'El ciclo de la vida' },
  { id: 's3', pack: 'soundtracks', title: 'Parque Jurásico', year: 1993, director: 'Steven Spielberg', composer: 'John Williams', hint: 'Trompas en Isla Nublar' },
  { id: 's4', pack: 'soundtracks', title: 'Carros de fuego', year: 1981, director: 'Hugh Hudson', composer: 'Vangelis', hint: 'Atletas en la playa' },
  { id: 's5', pack: 'soundtracks', title: 'Piratas del Caribe', year: 2003, director: 'Gore Verbinski', composer: 'Klaus Badelt', hint: 'Jack Sparrow' },
  { id: 's6', pack: 'soundtracks', title: 'Up', year: 2009, director: 'Pete Docter', composer: 'Michael Giacchino', hint: 'Casa con globos' },
  { id: 's7', pack: 'soundtracks', title: 'El último mohicano', year: 1992, director: 'Michael Mann', composer: 'Trevor Jones', hint: 'Violín en los bosques' },
  { id: 's8', pack: 'soundtracks', title: 'Pesadilla antes de Navidad', year: 1993, director: 'Henry Selick', composer: 'Danny Elfman', hint: 'Jack Skellington' },
  { id: 's9', pack: 'soundtracks', title: 'La misión', year: 1986, director: 'Roland Joffé', composer: 'Ennio Morricone', hint: 'Oboe de Gabriel' },
  { id: 's10', pack: 'soundtracks', title: 'Braveheart', year: 1995, director: 'Mel Gibson', composer: 'James Horner', hint: 'Gaitas escocesas' },
  { id: 's11', pack: 'soundtracks', title: 'Mi vecino Totoro', year: 1988, director: 'Hayao Miyazaki', composer: 'Joe Hisaishi', hint: 'Bosque japonés' },
  { id: 's12', pack: 'soundtracks', title: 'La Pantera Rosa', year: 1963, director: 'Blake Edwards', composer: 'Henry Mancini', hint: 'Saxofón jazz' },
  { id: 's13', pack: 'soundtracks', title: 'Requiem por un sueño', year: 2000, director: 'Darren Aronofsky', composer: 'Clint Mansell', hint: 'Lux Aeterna' },
  { id: 's14', pack: 'soundtracks', title: 'La teoría del todo', year: 2014, director: 'James Marsh', composer: 'Jóhann Jóhannsson', hint: 'Globo de Oro musical' },
  { id: 's15', pack: 'soundtracks', title: 'Her', year: 2013, director: 'Spike Jonze', composer: 'Arcade Fire', hint: 'Piano íntimo futurista' },
  { id: 's16', pack: 'soundtracks', title: 'Soul', year: 2020, director: 'Pete Docter', composer: 'Trent Reznor y Atticus Ross', hint: 'Óscar de animación y música' },
  { id: 's17', pack: 'soundtracks', title: 'Babylon', year: 2022, director: 'Damien Chazelle', composer: 'Justin Hurwitz', hint: 'Jazz frenético años 20' },
];

export function getCinemaEntries(pack: CoopCinemaPack): CinemaEntry[] {
  if (pack === 'all') return CINEMA_ENTRIES;
  return CINEMA_ENTRIES.filter((e) => e.pack === pack);
}
