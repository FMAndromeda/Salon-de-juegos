import type { ConnectionsGroup } from '@salon/shared';

export interface ConnectionsPuzzle {
  id: string;
  title: string;
  groups: [ConnectionsGroup, ConnectionsGroup, ConnectionsGroup, ConnectionsGroup];
}

export const CONNECTIONS_PUZZLES: ConnectionsPuzzle[] = [
  {
    id: 'conn-01',
    title: 'Tapas y dobles sentidos',
    groups: [
      { id: 'c01-0', title: 'Raciones típicas de bar', difficulty: 0, items: ['BRAVAS', 'CALAMARES', 'CROQUETAS', 'TORTILLA'] },
      { id: 'c01-1', title: 'Sinónimos de dinero (coloquial)', difficulty: 1, items: ['PASTA', 'GUITA', 'PARNÉ', 'BILLETE'] },
      { id: 'c01-2', title: 'Cosas que tienen hoja', difficulty: 2, items: ['ÁRBOL', 'CUCHILLO', 'PUERTA', 'LIBRO'] },
      { id: 'c01-3', title: 'Palabras con "SOL" al inicio', difficulty: 3, items: ['SOLAPA', 'SOLOMILLO', 'SOLTERO', 'SOLDADO'] },
    ],
  },
  {
    id: 'conn-02',
    title: 'Sobre la mesa',
    groups: [
      { id: 'c02-0', title: 'Frutas de hueso', difficulty: 0, items: ['CEREZA', 'MELOCOTÓN', 'CIRUELA', 'ALBARICOQUE'] },
      { id: 'c02-1', title: 'Partes de una carta de baraja', difficulty: 1, items: ['AS', 'SOTA', 'CABALLO', 'REY'] },
      { id: 'c02-2', title: 'Piezas de ajedrez', difficulty: 2, items: ['TORRE', 'ALFIL', 'DAMA', 'PEÓN'] },
      { id: 'c02-3', title: 'Tipos de salsa clásica', difficulty: 3, items: ['PESTO', 'ALIOLI', 'ROSA', 'TÁRTARA'] },
    ],
  },
  {
    id: 'conn-03',
    title: 'Viaje por el mundo',
    groups: [
      { id: 'c03-0', title: 'Capitales europeas', difficulty: 0, items: ['LISBOA', 'PRAGA', 'VIENA', 'ATENAS'] },
      { id: 'c03-1', title: 'Monedas históricas o actuales', difficulty: 1, items: ['EURO', 'PESETA', 'CORONA', 'LIBRA'] },
      { id: 'c03-2', title: 'Signos del zodiaco', difficulty: 2, items: ['LEO', 'ARIES', 'TAURO', 'VIRGO'] },
      { id: 'c03-3', title: 'Cosas que también son un nombre propio', difficulty: 3, items: ['PILAR', 'ALBA', 'PALOMA', 'VICTORIA'] },
    ],
  },
  {
    id: 'conn-04',
    title: 'Cine y música',
    groups: [
      { id: 'c04-0', title: 'Instrumentos de cuerda', difficulty: 0, items: ['VIOLÍN', 'ARPA', 'CELLO', 'LAÚD'] },
      { id: 'c04-1', title: 'Géneros de cine', difficulty: 1, items: ['WESTERN', 'THRILLER', 'COMEDIA', 'DRAMA'] },
      { id: 'c04-2', title: 'Términos de edición de vídeo', difficulty: 2, items: ['PLANO', 'CORTE', 'MONTAJE', 'FUNDE'] },
      { id: 'c04-3', title: 'Directores de cine español', difficulty: 3, items: ['ALMODÓVAR', 'AMENÁBAR', 'BERLANGA', 'SAURA'] },
    ],
  },
  {
    id: 'conn-05',
    title: 'Ciencia cotidiana',
    groups: [
      { id: 'c05-0', title: 'Planetas del sistema solar', difficulty: 0, items: ['MARTE', 'VENUS', 'SATURNO', 'URANO'] },
      { id: 'c05-1', title: 'Elementos químicos metálicos', difficulty: 1, items: ['HIERRO', 'COBRE', 'PLATA', 'PLOMO'] },
      { id: 'c05-2', title: 'Partes del ojo', difficulty: 2, items: ['IRIS', 'PUPILA', 'CÓRNEA', 'RETINA'] },
      { id: 'c05-3', title: 'Cosas llamadas "MERCURIO"', difficulty: 3, items: ['DIOS', 'METAL', 'ASTEROIDE', 'TERMÓMETRO'] },
    ],
  },
  {
    id: 'conn-06',
    title: 'Deportes y juego',
    groups: [
      { id: 'c06-0', title: 'Deportes con raqueta', difficulty: 0, items: ['TENIS', 'PÁDEL', 'SQUASH', 'BÁDMINTON'] },
      { id: 'c06-1', title: 'Tipos de falta o infracción', difficulty: 1, items: ['CÓRNER', 'PENALTI', 'DOBLES', 'FUERA'] },
      { id: 'c06-2', title: 'Cosas que se pueden lanzar', difficulty: 2, items: ['DARDO', 'JABALINA', 'DISCO', 'MARTILLO'] },
      { id: 'c06-3', title: 'Palos de golf', difficulty: 3, items: ['DRIVER', 'PUTTER', 'HIERRO', 'WEDGE'] },
    ],
  },
  {
    id: 'conn-07',
    title: 'Naturaleza viva',
    groups: [
      { id: 'c07-0', title: 'Árboles mediterráneos', difficulty: 0, items: ['OLIVO', 'PINO', 'CIPRÉS', 'ENCINA'] },
      { id: 'c07-1', title: 'Animales nocturnos', difficulty: 1, items: ['BÚHO', 'MURCIÉLAGO', 'TEJÓN', 'ERIZO'] },
      { id: 'c07-2', title: 'Fenómenos meteorológicos', difficulty: 2, items: ['NIEBLA', 'GRANIZO', 'BOCHORNO', 'BRUMA'] },
      { id: 'c07-3', title: 'Tonos de verde', difficulty: 3, items: ['ESMERALDA', 'PISTACHO', 'MUSGO', 'OLIVA'] },
    ],
  },
  {
    id: 'conn-08',
    title: 'Casa y taller',
    groups: [
      { id: 'c08-0', title: 'Herramientas de bricolaje', difficulty: 0, items: ['TALADRO', 'SIERRA', 'ALICATE', 'LLAVE'] },
      { id: 'c08-1', title: 'Estancias de una vivienda', difficulty: 1, items: ['SALÓN', 'COCINA', 'GARAJE', 'DESVÁN'] },
      { id: 'c08-2', title: 'Tipos de cierre', difficulty: 2, items: ['CREMALLERA', 'BOTÓN', 'VELCRO', 'BROCHE'] },
      { id: 'c08-3', title: 'Cosas que tienen dientes', difficulty: 3, items: ['PEINE', 'AJO', 'ENGRANAJE', 'TENEDOR'] },
    ],
  },
  {
    id: 'conn-09',
    title: 'Mundo digital',
    groups: [
      { id: 'c09-0', title: 'Navegadores web', difficulty: 0, items: ['CHROME', 'FIREFOX', 'SAFARI', 'OPERA'] },
      { id: 'c09-1', title: 'Partes de un ordenador', difficulty: 1, items: ['PLACA', 'RATÓN', 'FUENTE', 'DISCO'] },
      { id: 'c09-2', title: 'Conceptos de redes', difficulty: 2, items: ['NUBE', 'PUERTO', 'ROUTER', 'DOMINIO'] },
      { id: 'c09-3', title: 'Amenazas o fallos con nombre animal', difficulty: 3, items: ['GUSANO', 'TROYANO', 'ARAÑA', 'BUG'] },
    ],
  },
  {
    id: 'conn-10',
    title: 'Letras y tiempo',
    groups: [
      { id: 'c10-0', title: 'Estaciones o momentos del día', difficulty: 0, items: ['ALBA', 'MEDIODÍA', 'OCASO', 'MADRUGADA'] },
      { id: 'c10-1', title: 'Signos de puntuación', difficulty: 1, items: ['COMA', 'PUNTO', 'GUIÓN', 'PARÉNTESIS'] },
      { id: 'c10-2', title: 'Figuras literarias', difficulty: 2, items: ['METÁFORA', 'HIPÉRBOLE', 'IRONÍA', 'ELIPSIS'] },
      { id: 'c10-3', title: 'Palabras palíndromas', difficulty: 3, items: ['RADAR', 'RECONOCER', 'SOMOS', 'SALAS'] },
    ],
  },
  {
    id: 'conn-11',
    title: 'Fiesta y música española',
    groups: [
      { id: 'c11-0', title: 'Bailes tradicionales o latinos', difficulty: 0, items: ['SALSA', 'RUMBA', 'TANGO', 'JOTA'] },
      { id: 'c11-1', title: 'Dulces de fiesta', difficulty: 1, items: ['CHURRO', 'ROSCÓN', 'TURRÓN', 'BUÑUELO'] },
      { id: 'c11-2', title: 'Cosas que hay en una feria', difficulty: 2, items: ['NORIA', 'CASETA', 'FAROLILLO', 'TÓMBOLA'] },
      { id: 'c11-3', title: 'Ríos de la península ibérica', difficulty: 3, items: ['EBRO', 'TAJO', 'DUERO', 'MIÑO'] },
    ],
  },
  {
    id: 'conn-12',
    title: 'Café y lectura',
    groups: [
      { id: 'c12-0', title: 'Formas de pedir café', difficulty: 0, items: ['SOLO', 'CORTADO', 'BOMBÓN', 'CARAJILLO'] },
      { id: 'c12-1', title: 'Partes de un libro', difficulty: 1, items: ['LOMO', 'PRÓLOGO', 'ÍNDICE', 'PORTADA'] },
      { id: 'c12-2', title: 'Tipos de pasta italiana', difficulty: 2, items: ['PENNE', 'RAVIOLI', 'GNOCCHI', 'FUSILLI'] },
      { id: 'c12-3', title: 'Palabras que preceden a "NOCHE"', difficulty: 3, items: ['MEDIA', 'BUENA', 'ÚLTIMA', 'ESTA'] },
    ],
  },
  {
    id: 'conn-13',
    title: 'Aventuras de mar',
    groups: [
      { id: 'c13-0', title: 'Partes de un barco', difficulty: 0, items: ['PROA', 'POPA', 'MÁSTIL', 'TIMÓN'] },
      { id: 'c13-1', title: 'Habitantes del océano', difficulty: 1, items: ['PULPO', 'DELFÍN', 'TIBURÓN', 'MEDUSA'] },
      { id: 'c13-2', title: 'Nudos o cuerdas náuticas', difficulty: 2, items: ['AMURA', 'CABO', 'ANCLA', 'VELA'] },
      { id: 'c13-3', title: 'Vientos conocidos en España', difficulty: 3, items: ['LEVANTE', 'PONIENTE', 'CIERZO', 'TRAMONTANA'] },
    ],
  },
  {
    id: 'conn-14',
    title: 'Color y forma',
    groups: [
      { id: 'c14-0', title: 'Figuras geométricas', difficulty: 0, items: ['ROMBO', 'CÍRCULO', 'CUBO', 'TRAPECIO'] },
      { id: 'c14-1', title: 'Tonos de azul', difficulty: 1, items: ['CIAN', 'ÍNDIGO', 'TURQUESA', 'COBALTO'] },
      { id: 'c14-2', title: 'Piedras preciosas', difficulty: 2, items: ['RUBÍ', 'ZAFIRO', 'TOPACIO', 'AMATISTA'] },
      { id: 'c14-3', title: 'Palabras con "ORO" dentro', difficulty: 3, items: ['TESORO', 'LORO', 'TORO', 'CORO'] },
    ],
  },
  {
    id: 'conn-15',
    title: 'Oficios y ropa',
    groups: [
      { id: 'c15-0', title: 'Prendas de abrigo', difficulty: 0, items: ['ABRIGO', 'BUFANDA', 'JERSEY', 'ANORAK'] },
      { id: 'c15-1', title: 'Tipos de sombrero', difficulty: 1, items: ['BOINA', 'PAMELA', 'GORRA', 'BOMBÍN'] },
      { id: 'c15-2', title: 'Tejidos clásicos', difficulty: 2, items: ['LINO', 'SEDA', 'LANA', 'PANA'] },
      { id: 'c15-3', title: 'Profesiones antiguas', difficulty: 3, items: ['HERRERO', 'SERENO', 'PREGONERO', 'ALFARERO'] },
    ],
  },
  {
    id: 'conn-16',
    title: 'Especias y cocina',
    groups: [
      { id: 'c16-0', title: 'Especias aromáticas', difficulty: 0, items: ['CANELA', 'COMINO', 'ORÉGANO', 'TOMILLO'] },
      { id: 'c16-1', title: 'Técnicas de cocina', difficulty: 1, items: ['SOFREÍR', 'HERVIR', 'HORNEAR', 'SALTEAR'] },
      { id: 'c16-2', title: 'Tipos de queso', difficulty: 2, items: ['BRIE', 'MANCHEGO', 'GOUDA', 'CABRALES'] },
      { id: 'c16-3', title: 'Verbos que terminan en "-AR" de 5 letras', difficulty: 3, items: ['ANDAR', 'TOCAR', 'MIRAR', 'LAVAR'] },
    ],
  },
  {
    id: 'conn-17',
    title: 'Motor y ciudad',
    groups: [
      { id: 'c17-0', title: 'Medios de transporte urbano', difficulty: 0, items: ['METRO', 'TRANVÍA', 'BUS', 'PATINETE'] },
      { id: 'c17-1', title: 'Elementos de una calle', difficulty: 1, items: ['ACERA', 'FAROLA', 'SEMÁFORO', 'ROTONDA'] },
      { id: 'c17-2', title: 'Partes de un coche', difficulty: 2, items: ['EMBRAGUE', 'CAPÓ', 'MALETERO', 'VOLANTE'] },
      { id: 'c17-3', title: 'Cosas que tienen cámara', difficulty: 3, items: ['MÓVIL', 'RUEDA', 'DIPUTADOS', 'FRIGORÍFICO'] },
    ],
  },
  {
    id: 'conn-18',
    title: 'Mitología e historia',
    groups: [
      { id: 'c18-0', title: 'Dioses griegos', difficulty: 0, items: ['ZEUS', 'ATENEA', 'APOLO', 'HADES'] },
      { id: 'c18-1', title: 'Civilizaciones antiguas', difficulty: 1, items: ['EGIPTO', 'ROMA', 'PERSIA', 'MAYA'] },
      { id: 'c18-2', title: 'Armas medievales', difficulty: 2, items: ['ESPADA', 'LANZA', 'BALLESTA', 'MAZA'] },
      { id: 'c18-3', title: 'Maravillas o monumentos icónicos', difficulty: 3, items: ['COLISEO', 'ALHAMBRA', 'PETRA', 'PARTENÓN'] },
    ],
  },
  {
    id: 'conn-19',
    title: 'Juegos y azar',
    groups: [
      { id: 'c19-0', title: 'Juegos de mesa clásicos', difficulty: 0, items: ['PARCHÍS', 'DOMINÓ', 'DAMAS', 'OCA'] },
      { id: 'c19-1', title: 'Palos de la baraja española', difficulty: 1, items: ['OROS', 'COPAS', 'ESPADAS', 'BASTOS'] },
      { id: 'c19-2', title: 'Jugadas de póker', difficulty: 2, items: ['ESCALERA', 'COLOR', 'FULL', 'TRÍO'] },
      { id: 'c19-3', title: 'Sinónimos de suerte', difficulty: 3, items: ['AZAR', 'CHIRIPA', 'FORTUNA', 'CHISPA'] },
    ],
  },
  {
    id: 'conn-20',
    title: 'Música y ritmo',
    groups: [
      { id: 'c20-0', title: 'Notas musicales', difficulty: 0, items: ['DO', 'RE', 'MI', 'FA'] },
      { id: 'c20-1', title: 'Estilos musicales modernos', difficulty: 1, items: ['ROCK', 'JAZZ', 'INDIE', 'SOUL'] },
      { id: 'c20-2', title: 'Elementos de una canción', difficulty: 2, items: ['VERSO', 'ESTRIBILLO', 'PUENTE', 'RITMO'] },
      { id: 'c20-3', title: 'Instrumentos de percusión', difficulty: 3, items: ['BATERÍA', 'CAJÓN', 'TIMBAL', 'XILÓFONO'] },
    ],
  },
  {
    id: 'conn-21',
    title: 'Huerto y bosque',
    groups: [
      { id: 'c21-0', title: 'Hortalizas de raíz', difficulty: 0, items: ['ZANAHORIA', 'RÁBANO', 'NABO', 'REMOLACHA'] },
      { id: 'c21-1', title: 'Setas comestibles', difficulty: 1, items: ['NÍSCALO', 'BOLETUS', 'SHITAKE', 'CHAMPIÑÓN'] },
      { id: 'c21-2', title: 'Aromáticas de balcón', difficulty: 2, items: ['MENTA', 'ALBAHACA', 'ROMERO', 'LAVANDA'] },
      { id: 'c21-3', title: 'Partes de una flor', difficulty: 3, items: ['PÉTALO', 'TALLO', 'CÁLIZ', 'PISTILO'] },
    ],
  },
  {
    id: 'conn-22',
    title: 'Colegio y estudio',
    groups: [
      { id: 'c22-0', title: 'Material de estuche', difficulty: 0, items: ['LÁPIZ', 'GOMA', 'COMPÁS', 'SUBRAYADOR'] },
      { id: 'c22-1', title: 'Asignaturas de ciencias', difficulty: 1, items: ['FÍSICA', 'QUÍMICA', 'BIOLOGÍA', 'ÁLGEBRA'] },
      { id: 'c22-2', title: 'Tipos de triángulo', difficulty: 2, items: ['RECTÁNGULO', 'ISÓSCELES', 'ESCALENO', 'EQUILÁTERO'] },
      { id: 'c22-3', title: 'Elementos de un aula', difficulty: 3, items: ['TIZA', 'PIZARRA', 'PUPITRE', 'GLOBO'] },
    ],
  },
  {
    id: 'conn-23',
    title: 'Palabras trampas',
    groups: [
      { id: 'c23-0', title: 'Animales de granja', difficulty: 0, items: ['VACA', 'CERDO', 'GALLO', 'OVEJA'] },
      { id: 'c23-1', title: 'Capitales de América', difficulty: 1, items: ['LIMA', 'QUITO', 'BOGOTÁ', 'CARACAS'] },
      { id: 'c23-2', title: 'Cosas que son verdes', difficulty: 2, items: ['ESPINACA', 'RANA', 'ESMERALDAS', 'TRÉBOL'] },
      { id: 'c23-3', title: 'Palabras que también son verbos', difficulty: 3, items: ['LLAMA', 'PASA', 'VINO', 'COMO'] },
    ],
  },
  {
    id: 'conn-24',
    title: 'Escapada de fin de semana',
    groups: [
      { id: 'c24-0', title: 'Qué meter en la maleta', difficulty: 0, items: ['CARGADOR', 'NECESER', 'PIJAMA', 'TOALLA'] },
      { id: 'c24-1', title: 'Tipos de alojamiento', difficulty: 1, items: ['HOTEL', 'ALBERGUE', 'CABAÑA', 'CAMPING'] },
      { id: 'c24-2', title: 'Documentos de viaje', difficulty: 2, items: ['DNI', 'PASAPORTE', 'BILLETES', 'SEGURO'] },
      { id: 'c24-3', title: 'Palabras con "RR"', difficulty: 3, items: ['CARRETERA', 'FERROCARRIL', 'SIERRA', 'PERRO'] },
    ],
  },
];
