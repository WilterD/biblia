// Judges: the land, who lives in it and who wants it. Data, the drawing of the map, and the rules of the lots.
// Outlines and places are approximate: several towns of the list have not been located with certainty.
const { min, max, sin, cos, PI } = Math;
const COSTA = [[35.47, 33.75], [35.2, 33.27], [35.1, 33.05], [35.07, 32.92], [34.95, 32.83], [34.9, 32.5], [34.77, 32.08], [34.55, 31.66], [34.4, 31.48], [34.2, 31.32], [33.95, 31.2]];
const JORDAN = [[35.62, 33.25], [35.61, 32.9], [35.58, 32.7], [35.55, 32.35], [35.54, 32.1], [35.53, 31.76]];
const MAR_MUERTO = [[35.47, 31.76], [35.57, 31.76], [35.6, 31.45], [35.5, 31.05], [35.39, 31.1], [35.42, 31.45]];
export const TRIBUS = {
  Judá: { c: "#c98b3c", p: [[34.55, 31.66], [34.7, 31.92], [35.0, 31.77], [35.24, 31.75], [35.47, 31.76], [35.42, 31.45], [35.39, 31.1], [35.1, 30.85], [34.6, 30.9], [34.3, 31.4]] },
  Efraín: { c: "#6f9a5b", p: [[34.78, 32.1], [34.83, 32.25], [35.2, 32.2], [35.54, 32.15], [35.53, 31.92], [35.25, 31.95], [35.03, 31.9], [35.0, 32.05]] },
  Manasés: { c: "#8f7fb8", p: [[34.83, 32.25], [34.9, 32.5], [34.93, 32.68], [35.1, 32.6], [35.2, 32.45], [35.4, 32.42], [35.55, 32.35], [35.54, 32.15], [35.2, 32.2]] },
  Benjamín: { c: "#b86a5a", p: [[35.0, 31.78], [35.03, 31.9], [35.25, 31.95], [35.53, 31.92], [35.5, 31.76], [35.24, 31.75]] },
  Simeón: { c: "#d9b867", p: [[34.45, 31.38], [34.9, 31.38], [35.08, 31.22], [34.95, 31.02], [34.55, 31.05]] },
  Zabulón: { c: "#4f8f96", p: [[35.1, 32.6], [35.15, 32.78], [35.3, 32.85], [35.42, 32.78], [35.45, 32.68], [35.25, 32.65]] },
  Isacar: { c: "#a9a24a", p: [[35.1, 32.6], [35.25, 32.65], [35.45, 32.68], [35.57, 32.68], [35.55, 32.35], [35.4, 32.42], [35.2, 32.45]] },
  Aser: { c: "#c77f97", p: [[34.93, 32.68], [34.95, 32.83], [35.07, 32.92], [35.1, 33.05], [35.2, 33.27], [35.42, 33.65], [35.52, 33.45], [35.35, 33.1], [35.3, 32.85], [35.15, 32.78], [35.1, 32.6]] },
  Neftalí: { c: "#5f86c0", p: [[35.3, 32.85], [35.35, 33.1], [35.52, 33.4], [35.64, 33.25], [35.61, 33.0], [35.59, 32.7], [35.45, 32.68], [35.42, 32.78]] },
  Dan: { c: "#9c6f45", p: [[34.7, 31.92], [34.78, 32.1], [35.0, 32.05], [35.03, 31.9], [35.0, 31.77]] },
};
export const CIUDADES = {
  Bezec: [35.4, 32.37], Jerusalén: [35.23, 31.78], Hebrón: [35.1, 31.53], Debir: [34.98, 31.42], Arad: [35.13, 31.28], Zefat: [34.9, 31.2], Gaza: [34.47, 31.5], Ascalón: [34.57, 31.67], Ecrón: [34.85, 31.78],
  "Bet-el": [35.22, 31.93], "Bet-seán": [35.5, 32.5], Taanac: [35.22, 32.52], Dor: [34.92, 32.62], Meguido: [35.18, 32.59], Gezer: [34.92, 31.86], Quitrón: [35.28, 32.75], Aco: [35.08, 32.93], Sidón: [35.38, 33.56], "Bet-anat": [35.45, 33.05], "Bet-semes": [35.5, 32.78], Ajalón: [35.02, 31.85],
};
// Each verse of chapter 1: who goes, where, who lives there, and how it ends (toma, queda, tributo, vive)
export const FRENTES = [
  { v: 1, van: ["Judá"], a: [], de: "Cananeo", n: "los cananeos", di: "Quieren la tierra que les tocó en suerte" },
  { v: 4, van: ["Judá", "Simeón"], a: ["Bezec"], de: "Adoni-bezec", fin: "toma" },
  { v: 8, van: ["Judá"], a: ["Jerusalén"], de: "Jebuseo", n: "los jebuseos", fin: "toma" },
  { v: 9, van: ["Judá"], a: ["Hebrón"], de: "Sesai", n: "Sesai, Ahimán y Talmai", fin: "toma" },
  { v: 11, van: ["Otoniel"], a: ["Debir"], de: "Cananeo", n: "los de Quiriat-sefer", fin: "toma", c: "Judá" },
  { v: 14, van: ["Acsa", "Otoniel"], a: ["Debir"], de: "Caleb", di: "Acsa pide manantiales a su padre", fin: "toma", c: "Judá" },
  { v: 16, van: ["Judá"], a: ["Arad"], n: "los ceneos", di: "Los ceneos se quedan a vivir junto a Judá", fin: "toma" },
  { v: 17, van: ["Judá", "Simeón"], a: ["Zefat"], de: "Cananeo", n: "los cananeos de Zefat", fin: "toma", c: "Simeón" },
  { v: 18, van: ["Judá"], a: ["Gaza", "Ascalón", "Ecrón"], de: "Cananeo", n: "los de la costa", fin: "toma" },
  { v: 19, van: ["Judá"], a: ["Gaza", "Ascalón", "Ecrón"], de: "Cananeo", n: "los de los carros de hierro", fin: "queda" },
  { v: 20, van: ["Caleb"], a: ["Hebrón"], de: "Sesai", n: "los tres hijos de Anac", fin: "toma", c: "Judá" },
  { v: 21, van: ["Benjamín"], a: ["Jerusalén"], de: "Jebuseo", n: "los jebuseos", fin: "queda" },
  { v: 22, van: ["Efraín", "Manasés"], a: ["Bet-el"], de: "Betelita", n: "los de Luz", fin: "toma" },
  { v: 27, van: ["Manasés"], a: ["Bet-seán", "Taanac", "Dor", "Meguido"], de: "Cananeo", n: "los cananeos", fin: "tributo" },
  { v: 29, van: ["Efraín"], a: ["Gezer"], de: "Cananeo", n: "los cananeos", fin: "queda" },
  { v: 30, van: ["Zabulón"], a: ["Quitrón"], de: "Cananeo", n: "los de Quitrón y Naalal", fin: "tributo" },
  { v: 31, van: ["Aser"], a: ["Aco", "Sidón"], de: "Cananeo", n: "los de Aco y Sidón", fin: "queda" },
  { v: 33, van: ["Neftalí"], a: ["Bet-semes", "Bet-anat"], de: "Cananeo", n: "los cananeos", fin: "tributo" },
  { v: 34, van: ["Dan"], a: ["Ajalón"], de: "Amorreo", n: "los amorreos", fin: "tributo" },
];
// The wars of the other chapters: from verse v to verse z, who attacks, from where, which place, and who holds it.
// `van` and `de` are portraits; `q` and `n` the names written under them; ti and td what each one does.
Object.assign(CIUDADES, {
  Jericó: [35.44, 31.87], "vados del Jordán": [35.54, 31.86], "Quiriat-sefer": [34.98, 31.42], "monte Tabor": [35.39, 32.69], "torrente de Cisón": [35.2, 32.62], Haroset: [35.1, 32.68], "valle de Jezreel": [35.36, 32.6],
  Carcor: [36.0, 32.0], Siquem: [35.28, 32.21], Tebes: [35.37, 32.32], Aroer: [35.82, 31.47], Minit: [35.87, 31.85], "vados de Galaad": [35.56, 32.12], Lehi: [34.98, 31.72], Lais: [35.65, 33.25], Gabaa: [35.23, 31.83], "Jabes-galaad": [35.62, 32.4], Israel: [35.25, 32.1], "costa filistea": [34.6, 31.65],
});
export const PUEBLOS = {
  Moab: [[35.58, 31.76], [36.1, 31.76], [36.1, 30.95], [35.6, 30.95], [35.5, 31.05], [35.6, 31.45]],
  Amón: [[35.85, 32.25], [36.3, 32.25], [36.3, 31.76], [35.85, 31.76]],
  Galaad: [[35.6, 32.7], [36.05, 32.7], [36.05, 32.25], [35.85, 32.25], [35.85, 31.76], [35.55, 31.76], [35.56, 32.35]],
  Filistea: [[34.2, 31.32], [34.4, 31.48], [34.55, 31.66], [34.7, 31.92], [34.88, 31.82], [34.75, 31.5], [34.5, 31.3]],
};
const MOAB = [35.85, 31.4], AMON = [36.05, 32.0], GALAAD = [35.75, 32.4], FILISTEA = [34.6, 31.65], NORTE = [35.95, 33.4], ESTE = [36.2, 32.55];
export const CAMPANAS = {
  3: [
    { v: 8, z: 8, van: ["Rey de Siria"], q: "Cusán, rey de Mesopotamia", desde: NORTE, a: ["Israel"], de: "Israel", n: "Israel", ti: "Somete", td: "Le sirve 8 años" },
    { v: 9, z: 11, van: ["Otoniel"], a: ["Israel"], de: "Rey de Siria", n: "Cusán, rey de Mesopotamia", desde: [35.0, 31.5], ti: "Libera", td: "Dominaba" },
    { v: 12, z: 14, van: ["Eglón"], q: "Eglón de Moab", desde: MOAB, a: ["Jericó"], de: "Israel", n: "Israel", ti: "Conquista", td: "Vivía allí", tierra: "Moab" },
    { v: 27, z: 30, van: ["Aod"], q: "Aod y Efraín", desde: [35.25, 32.05], a: ["vados del Jordán"], de: "Moabita", n: "Moab", ti: "Recupera", td: "Dominaba", tierra: "Moab" },
    { v: 31, z: 31, van: ["Samgar"], desde: [34.95, 31.75], a: ["costa filistea"], de: "Filisteo", n: "los filisteos", ti: "Defiende", td: "Atacan", tierra: "Filistea" },
  ],
  4: [
    { v: 2, z: 3, van: ["Sísara"], q: "Sísara, general de Jabín", desde: [35.1, 32.68], a: ["Israel"], de: "Israel", n: "Israel", ti: "Oprime", td: "Sufre 20 años" },
    { v: 10, z: 12, van: ["Barac"], q: "Barac y Débora", desde: [35.53, 33.1], a: ["monte Tabor"], de: "Sísara", n: "Sísara", ti: "Sube", td: "Domina el valle" },
    { v: 13, z: 13, van: ["Sísara"], q: "Sísara y sus carros", desde: [35.1, 32.68], a: ["torrente de Cisón"], de: "Barac", n: "Barac, en el Tabor", ti: "Avanza", td: "Espera" },
    { v: 14, z: 16, van: ["Barac"], q: "Barac y Débora", desde: [35.39, 32.69], a: ["torrente de Cisón", "Haroset"], de: "Sísara", n: "Sísara y sus carros", ti: "Ataca", td: "Domina el valle" },
  ],
  5: [{ v: 19, z: 22, van: ["Barac"], q: "Barac y Débora", desde: [35.39, 32.69], a: ["torrente de Cisón"], de: "Sísara", n: "Sísara y sus carros", ti: "Ataca", td: "Domina el valle" }],
  6: [{ v: 2, z: 6, van: ["Zeba"], q: "Madián y Amalec", desde: ESTE, a: ["valle de Jezreel", "Israel"], de: "Israel", n: "Israel", ti: "Saquea", td: "Se esconde" }],
  7: [{ v: 19, z: 25, van: ["Gedeón"], q: "Gedeón y los 300", desde: [35.35, 32.53], a: ["valle de Jezreel"], de: "Zeba", n: "Madián", ti: "Ataca", td: "Acampa allí" }],
  8: [{ v: 4, z: 12, van: ["Gedeón"], q: "Gedeón y los 300", desde: [35.4, 32.5], a: ["Carcor"], de: "Zeba", n: "Zeba y Zalmunna", ti: "Persigue", td: "Huyen allí" }],
  9: [
    { v: 34, z: 40, van: ["Abimelec"], q: "Abimelec, cuatro escuadrones", desde: [35.32, 32.14], a: ["Siquem"], de: "Gaal", n: "Gaal y los siquemitas", ti: "Ataca", td: "Se rebelan" },
    { v: 42, z: 45, van: ["Abimelec"], q: "Abimelec, tres escuadrones", desde: [35.32, 32.14], a: ["Siquem"], de: "Gaal", n: "los de Siquem", ti: "Destruye", td: "Salen al campo" },
    { v: 50, z: 54, van: ["Abimelec"], desde: [35.28, 32.21], a: ["Tebes"], de: "Mujer de la torre", n: "los de Tebes", ti: "Sitia", td: "Resisten" },
  ],
  11: [
    { v: 4, z: 4, van: ["Rey de Amón"], q: "Amón", desde: AMON, a: ["Israel"], de: "Jefté", n: "Israel", ti: "Ataca", td: "Busca un jefe", tierra: "Amón" },
    { v: 32, z: 33, van: ["Jefté"], q: "Jefté y Galaad", desde: GALAAD, a: ["Aroer", "Minit"], de: "Rey de Amón", n: "Amón", ti: "Conquista", td: "Domina", tierra: "Amón" },
  ],
  12: [{ v: 4, z: 6, van: ["Jefté"], q: "Jefté y Galaad", desde: GALAAD, a: ["vados de Galaad"], de: "Efraín", n: "Efraín", ti: "Toma los vados", td: "Quiere cruzar", tierra: "Galaad" }],
  15: [{ v: 9, z: 10, van: ["Filisteo"], q: "Los filisteos", desde: [34.72, 31.68], a: ["Lehi"], de: "Judá", n: "Judá", ti: "Acampan", td: "Vive allí", tierra: "Judá" }, { v: 14, z: 17, van: ["Sansón"], desde: [35.0, 31.6], a: ["Lehi"], de: "Filisteo", n: "los filisteos", ti: "Pelea solo", td: "Acampan allí", tierra: "Filistea" }],
  18: [{ v: 27, z: 29, van: ["Danita"], q: "Dan", desde: [34.88, 31.92], a: ["Lais"], de: "Cananeo", n: "los de Lais", ti: "Conquista", td: "Vivían en paz" }],
  20: [
    { v: 14, z: 17, van: ["Benjamín"], q: "Benjamín", desde: [35.38, 31.9], a: ["Gabaa"], de: "Israel", n: "Israel", ti: "Se reúne", td: "Viene a la guerra" },
    { v: 19, z: 25, van: ["Israel"], q: "Israel", desde: [35.2, 31.85], a: ["Gabaa"], de: "Benjamín", n: "Benjamín", ti: "Ataca", td: "Resiste" },
    { v: 29, z: 30, van: ["Israel"], q: "Israel", desde: [35.22, 31.93], a: ["Gabaa"], de: "Benjamín", n: "Benjamín", ti: "Rodea", td: "Defiende" },
    { v: 35, z: 44, van: ["Israel"], q: "Israel", desde: [35.25, 31.86], a: ["Gabaa"], de: "Benjamín", n: "Benjamín", ti: "Vence", td: "Huye al este" },
    { v: 48, z: 48, van: ["Israel"], q: "Israel", desde: [35.31, 31.95], a: ["Gabaa"], de: "Benjamín", n: "Benjamín", ti: "Quema", td: "Queda destruido" },
  ],
};
// ---- the places that are named without a war --------------------------------------------------------
Object.assign(CIUDADES, {
  Gilgal: [35.49, 31.88], Boquim: [35.2, 31.97], "Timnat-heres": [35.1, 32.03], "monte de Gaas": [35.13, 31.97], Líbano: [35.72, 33.6], "Baal-hermón": [35.86, 33.42], Seirat: [35.32, 32.02], Canaán: [35.05, 32.4],
  "río Jordán": [35.55, 32.25], Hazor: [35.57, 33.02], Ramá: [35.23, 31.86], Cedes: [35.53, 33.11], Zaanaim: [35.48, 32.86], Meroz: [35.36, 32.76], Jezreel: [35.33, 32.56], Ofra: [35.3, 32.63], Harod: [35.36, 32.55], "collado de More": [35.36, 32.62],
  "Bet-sita": [35.44, 32.52], Zerera: [35.58, 32.2], "Abel-mehola": [35.53, 32.36], Tabat: [35.68, 32.33], "Bet-bara": [35.54, 32.12], Sucot: [35.62, 32.2], Penuel: [35.71, 32.18], Noba: [35.92, 32.12], Jogbehá: [35.87, 32.07],
  "monte Gerizim": [35.27, 32.19], Beer: [35.2, 31.9], Aruma: [35.32, 32.14], "monte Zalmón": [35.24, 32.25], Samir: [35.2, 32.28], Camón: [35.74, 32.55], "Mizpa de Galaad": [35.84, 32.27], Tob: [36.08, 32.6], "río Arnón": [35.72, 31.45], "río Jaboc": [35.75, 32.19],
  Hesbón: [35.81, 31.8], Jahaza: [35.95, 31.6], "Abel-queramim": [35.9, 31.92], Belén: [35.2, 31.7], "Ajalón de Zabulón": [35.33, 32.8], Piratón: [35.12, 32.19], Zora: [34.98, 31.77], Estaol: [35.02, 31.79], Timnat: [34.91, 31.78], "peña de Etam": [35.05, 31.7],
  "valle de Sorec": [34.93, 31.76], "Quiriat-jearim": [35.1, 31.81], "Bet-rehob": [35.63, 33.3], Silo: [35.29, 32.05], Betel: [35.22, 31.93], "Baal-tamar": [35.25, 31.86], "peña de Rimón": [35.31, 31.95], Gidom: [35.28, 31.92], Beerseba: [34.79, 31.25], Lebona: [35.24, 32.1], Mizpa: [35.21, 31.88],
  "costa de Sidón": [35.38, 33.5],
});
// Beyond the edges of the picture: which way they are
export const FUERA = { Egipto: [33.0, 30.6], Sinaí: [34.0, 28.6], "mar Rojo": [34.6, 29.4], "Cades-barnea": [34.45, 30.6], Edom: [35.6, 30.4], Mesopotamia: [38.5, 35.6], Siria: [36.6, 33.9], Hamat: [36.6, 35.0], Madián: [36.4, 29.6] };
const TODAS = Object.keys(TRIBUS);
// [from verse, to verse, portrait, what happens there, places (towns, tribes, peoples or lands far away), does somebody travel from the first to the last?]
const M = (v, z, c, di, a, ruta = 0) => ({ v, z, c, di, a, ruta });
export const LUGARES_DE = {
  2: [
    M(1, 1, "Ángel", "El Ángel de Yahvé sube de Gilgal a Boquim. Recuerda quién los sacó de Egipto.", ["Gilgal", "Boquim", "Egipto"], 1), M(2, 3, "Cananeo", "Los habitantes que Israel dejó en la tierra serán un tropiezo.", ["Canaán"]), M(5, 5, "Israel", "Lloran en Boquim, «los que lloran».", ["Boquim"]),
    M(6, 6, "Josué", "Josué despide al pueblo: cada tribu va a su heredad.", TODAS), M(9, 9, "Josué", "Entierran a Josué en su heredad, en el monte de Efraín.", ["Efraín", "Timnat-heres", "monte de Gaas"]),
    M(12, 13, "Israel", "Dejan al Dios que los sacó de Egipto por los dioses de sus vecinos.", ["Egipto", "Canaán", "costa de Sidón"]), M(14, 15, "Moabita", "Caen en manos de los enemigos de alrededor.", ["Filistea", "Moab", "Amón", "Siria"]), M(21, 23, "Cananeo", "Las naciones que Josué dejó siguen en la tierra.", ["Filistea", "Canaán", "costa de Sidón"]),
  ],
  3: [M(1, 2, "Cananeo", "Las guerras de Canaán, que los jóvenes no conocieron.", ["Canaán"]), M(3, 6, "Cananeo", "Los pueblos que se quedan, desde los filisteos hasta la entrada de Hamat.", ["Filistea", "Canaán", "costa de Sidón", "Líbano", "Baal-hermón", "Hamat"]), M(15, 18, "Aod", "Aod, de Benjamín, lleva el tributo a Moab.", ["Benjamín", "Jericó", "Moab"]), M(19, 19, "Aod", "Aod da la vuelta en los ídolos de Gilgal.", ["Gilgal", "Jericó"], 1), M(26, 26, "Aod", "Aod escapa a Seirat mientras los siervos esperan.", ["Jericó", "Gilgal", "Seirat"], 1)],
  4: [M(4, 5, "Débora", "Débora juzga bajo su palmera, entre Ramá y Betel.", ["Ramá", "Betel", "Efraín"]), M(6, 7, "Barac", "Barac vive en Cedes. Debe subir al Tabor; Sísara vendrá al Cisón.", ["Cedes", "monte Tabor", "torrente de Cisón", "Neftalí", "Zabulón"], 1), M(8, 9, "Débora", "Débora va con Barac a Cedes.", ["Betel", "Cedes"], 1), M(17, 18, "Sísara", "Sísara huye a la tienda de Jael, en paz con el rey de Hazor.", ["torrente de Cisón", "Zaanaim", "Hazor"]), M(23, 24, "Israel", "Israel somete a Jabín, rey de Canaán.", ["Hazor", "Canaán"])],
  5: [M(4, 5, "Yahvé", "Yahvé viene desde Edom y el Sinaí, en el sur.", ["Edom", "Sinaí"]), M(14, 14, "Débora", "Las tribus que bajan a pelear.", ["Efraín", "Benjamín", "Manasés", "Zabulón"]), M(15, 16, "Isacar", "Isacar baja al valle. Rubén se queda con sus rebaños.", ["Isacar", "torrente de Cisón"]), M(17, 17, "Aser", "Galaad, Dan y Aser no acuden.", ["Galaad", "Dan", "Aser"]), M(18, 18, "Neftalí", "Zabulón y Neftalí arriesgan la vida.", ["Zabulón", "Neftalí"]), M(23, 23, "Ángel", "Meroz no acudió. Su lugar es dudoso.", ["Meroz", "torrente de Cisón"])],
  6: [M(1, 1, "Zeba", "Madián llega del desierto del este y del sur.", ["Madián", "Israel"]), M(7, 10, "Israel", "Un profeta recuerda la salida de Egipto.", ["Egipto", "Israel"]), M(11, 14, "Gedeón", "Ofra, el pueblo de Gedeón, en Manasés.", ["Ofra", "Manasés", "Egipto"]), M(15, 15, "Gedeón", "Su familia es la más pobre de Manasés.", ["Ofra", "Manasés"]), M(24, 24, "Gedeón", "El altar «Yahvé es paz», en Ofra.", ["Ofra"]), M(33, 33, "Zeba", "Madián y Amalec cruzan el Jordán y acampan en Jezreel.", ["Tabat", "río Jordán", "valle de Jezreel"], 1), M(34, 35, "Gedeón", "Gedeón llama a las tribus desde Ofra.", ["Ofra", "Manasés", "Aser", "Zabulón", "Neftalí"])],
  7: [M(1, 2, "Gedeón", "Israel acampa en Harod; Madián, junto al collado de More.", ["Harod", "collado de More"]), M(3, 7, "Gedeón", "Los que tienen miedo vuelven a casa.", ["Harod", "Galaad"]), M(8, 14, "Zeba", "Madián acampa abajo, en el valle.", ["Harod", "collado de More"]), M(22, 22, "Zeba", "Madián huye hacia el Jordán.", ["collado de More", "Bet-sita", "Abel-mehola", "Tabat", "Zerera"], 1), M(23, 23, "Israel", "Salen a perseguirlos.", ["Neftalí", "Aser", "Manasés"]), M(24, 25, "Efraín", "Efraín cierra los vados del Jordán.", ["Efraín", "Bet-bara", "río Jordán"])],
  8: [M(1, 3, "Efraín", "Efraín reclama que no lo llamaran.", ["Efraín"]), M(4, 4, "Gedeón", "Los trescientos cruzan el Jordán, cansados.", ["Bet-bara", "río Jordán"]), M(5, 7, "Gedeón", "Sucot les niega el pan.", ["río Jordán", "Sucot"], 1), M(8, 9, "Gedeón", "Penuel responde lo mismo.", ["Sucot", "Penuel"], 1), M(10, 10, "Zeba", "Los reyes descansan en Carcor.", ["Carcor", "Penuel"]), M(11, 12, "Gedeón", "Gedeón sube por el camino de las tiendas.", ["Penuel", "Jogbehá", "Noba", "Carcor"], 1), M(13, 16, "Gedeón", "Vuelve y castiga a Sucot.", ["Carcor", "Sucot"], 1), M(17, 17, "Gedeón", "Derriba la torre de Penuel.", ["Penuel"]), M(18, 19, "Zeba", "Los hermanos de Gedeón murieron en el Tabor.", ["monte Tabor"]), M(22, 26, "Gedeón", "Israel, libre de Madián, le ofrece el gobierno.", ["Ofra", "Madián"]), M(27, 27, "Gedeón", "El efod de Ofra se vuelve un tropiezo.", ["Ofra"]), M(28, 28, "Israel", "Madián queda sometido.", ["Madián", "Israel"]), M(31, 31, "Abimelec", "Abimelec nace en Siquem.", ["Siquem", "Ofra"]), M(32, 32, "Gedeón", "Entierran a Gedeón en Ofra.", ["Ofra"])],
  9: [M(1, 4, "Abimelec", "Abimelec pide apoyo a la familia de su madre, en Siquem.", ["Ofra", "Siquem"], 1), M(5, 5, "Abimelec", "Mata a sus hermanos en Ofra.", ["Siquem", "Ofra"], 1), M(6, 6, "Abimelec", "Lo hacen rey en Siquem.", ["Siquem"]), M(7, 15, "Jotam", "Jotam grita su fábula desde el monte Gerizim.", ["monte Gerizim", "Siquem"]), M(16, 20, "Jotam", "La maldición va contra Siquem.", ["monte Gerizim", "Siquem"]), M(21, 21, "Jotam", "Jotam huye a Beer. Su lugar es dudoso.", ["monte Gerizim", "Beer"], 1), M(22, 24, "Abimelec", "Siquem se vuelve contra Abimelec.", ["Siquem"]), M(25, 25, "Abimelec", "Le ponen emboscadas en las cumbres de los montes, junto al camino.", ["monte Gerizim", "Siquem"]), M(26, 29, "Gaal", "Gaal llega con sus hermanos y Siquem confía en él.", ["Siquem"]), M(30, 33, "Abimelec", "Zebul manda mensajeros a Abimelec, que está en Aruma.", ["Siquem", "Aruma"], 1), M(41, 41, "Abimelec", "Abimelec se queda en Aruma y Zebul echa a Gaal de Siquem.", ["Aruma", "Siquem"]), M(46, 47, "Abimelec", "Los de la torre de Siquem se encierran en la fortaleza.", ["Siquem"]), M(48, 49, "Abimelec", "Corta ramas en el Zalmón y quema la torre.", ["monte Zalmón", "Siquem"], 1), M(56, 57, "Jotam", "Se cumple la maldición de Jotam.", ["Siquem", "Tebes"])],
  10: [M(1, 2, "Isacar", "Tola, de Isacar, juzga desde Samir.", ["Samir", "Efraín", "Isacar"]), M(3, 5, "Jefté", "Jair y sus treinta ciudades, en Galaad.", ["Galaad", "Camón"]), M(6, 6, "Israel", "Los dioses de los pueblos vecinos.", ["Siria", "costa de Sidón", "Moab", "Amón", "Filistea"]), M(7, 7, "Rey de Amón", "Filisteos por el oeste, Amón por el este.", ["Filistea", "Amón"]), M(8, 9, "Rey de Amón", "Amón oprime Galaad y cruza el Jordán.", ["Amón", "Galaad", "río Jordán", "Judá", "Benjamín", "Efraín"], 1), M(11, 12, "Israel", "Los pueblos de los que Dios ya los había librado.", ["Egipto", "Amón", "Filistea", "costa de Sidón"]), M(17, 18, "Rey de Amón", "Amón acampa en Galaad; Israel, en Mizpa.", ["Amón", "Galaad", "Mizpa de Galaad"])],
  11: [M(1, 2, "Jefté", "Jefté nace en Galaad.", ["Galaad"]), M(3, 3, "Jefté", "Sus hermanos lo echan y huye a Tob.", ["Mizpa de Galaad", "Tob"], 1), M(5, 10, "Jefté", "Los ancianos van a buscarlo a Tob.", ["Mizpa de Galaad", "Tob"], 1), M(11, 11, "Jefté", "Vuelve con los ancianos y lo hacen jefe en Mizpa.", ["Tob", "Mizpa de Galaad"], 1), M(12, 12, "Jefté", "Manda mensajeros al rey de Amón.", ["Mizpa de Galaad", "Amón"], 1), M(13, 13, "Rey de Amón", "Reclama la tierra entre el Arnón, el Jaboc y el Jordán.", ["río Arnón", "río Jaboc", "río Jordán"]), M(14, 15, "Jefté", "Los mensajeros vuelven a Amón.", ["Mizpa de Galaad", "Amón"], 1), M(16, 17, "Israel", "El camino desde Egipto: Edom y Moab no los dejan pasar.", ["Egipto", "mar Rojo", "Cades-barnea", "Edom", "Moab"]), M(18, 18, "Israel", "Rodean Edom y Moab, hasta el Arnón.", ["Cades-barnea", "Edom", "Moab", "río Arnón"]), M(19, 22, "Israel", "Sehón, rey de Hesbón, pelea en Jahaza y pierde su tierra.", ["Hesbón", "Jahaza", "río Arnón", "río Jaboc"]), M(23, 25, "Rey de Amón", "Ni Balac de Moab reclamó esa tierra.", ["Moab", "Amón"]), M(26, 28, "Israel", "Trescientos años viviendo allí.", ["Hesbón", "Aroer", "río Arnón"]), M(29, 31, "Jefté", "Recorre Galaad y Manasés, pasa por Mizpa y va contra Amón.", ["Galaad", "Mizpa de Galaad", "Amón"], 1), M(33, 33, "Jefté", "Desde Aroer hasta Minit y Abel-queramim.", ["Aroer", "Minit", "Abel-queramim"], 1), M(34, 40, "Jefté", "Jefté vuelve a su casa, en Mizpa.", ["Minit", "Mizpa de Galaad"], 1)],
  12: [M(1, 3, "Efraín", "Efraín cruza el Jordán y amenaza a Jefté.", ["Efraín", "río Jordán", "Galaad"], 1), M(7, 7, "Jefté", "Entierran a Jefté en Galaad.", ["Galaad"]), M(8, 10, "Judá", "Ibzán juzga desde Belén.", ["Belén"]), M(11, 12, "Zabulón", "Elón, de Zabulón, descansa en Ajalón.", ["Zabulón", "Ajalón de Zabulón"]), M(13, 15, "Efraín", "Abdón juzga desde Piratón.", ["Piratón", "Efraín"])],
  13: [M(1, 1, "Filisteo", "Los filisteos dominan cuarenta años.", ["Filistea", "Israel"]), M(2, 2, "Manoa", "Zora, el pueblo de los padres de Sansón.", ["Zora", "Dan"]), M(5, 5, "Filisteo", "El niño empezará a salvar a Israel de los filisteos.", ["Zora", "Filistea"]), M(24, 25, "Sansón", "El Espíritu lo mueve entre Zora y Estaol.", ["Zora", "Estaol"])],
  14: [M(1, 1, "Sansón", "Sansón baja a Timnat y ve a una filistea.", ["Zora", "Timnat"], 1), M(2, 4, "Sansón", "Pide a sus padres la mujer de Timnat.", ["Zora", "Timnat", "Filistea"]), M(5, 6, "Sansón", "El león sale en las viñas de Timnat.", ["Zora", "Timnat"], 1), M(19, 20, "Sansón", "Baja a Ascalón y vuelve a casa de su padre.", ["Timnat", "Ascalón", "Zora"], 1)],
  15: [M(1, 5, "Sansón", "Las zorras queman los campos filisteos.", ["Timnat", "Filistea"]), M(6, 6, "Filisteo", "Los filisteos queman la casa de Timnat.", ["Timnat"]), M(8, 8, "Sansón", "Sansón se esconde en la peña de Etam.", ["Timnat", "peña de Etam"], 1), M(11, 13, "Judá", "Tres mil de Judá bajan a Etam y lo llevan atado a Lehi.", ["peña de Etam", "Lehi"], 1), M(18, 19, "Sansón", "Brota la fuente de Lehi.", ["Lehi"]), M(20, 20, "Sansón", "Juzga veinte años, bajo dominio filisteo.", ["Israel", "Filistea"])],
  16: [M(1, 2, "Sansón", "Sansón entra en Gaza, ciudad filistea.", ["Zora", "Gaza"], 1), M(3, 3, "Sansón", "Lleva las puertas de Gaza hasta el monte frente a Hebrón.", ["Gaza", "Hebrón"], 1), M(4, 5, "Dalila", "Dalila vive en el valle de Sorec.", ["valle de Sorec", "Filistea"]), M(21, 23, "Sansón", "Lo llevan preso a Gaza.", ["valle de Sorec", "Gaza"], 1), M(31, 31, "Manoa", "Lo entierran entre Zora y Estaol.", ["Gaza", "Zora", "Estaol"], 1)],
  17: [M(1, 5, "Micaía", "La casa de Micaía, en el monte de Efraín.", ["Efraín"]), M(7, 9, "Levita", "Un levita deja Belén y busca dónde vivir.", ["Belén", "Efraín"], 1)],
  18: [M(1, 1, "Danita", "Dan no tiene tierra donde vivir.", ["Dan", "Filistea"]), M(2, 6, "Danita", "Cinco espías llegan a la casa de Micaía.", ["Zora", "Estaol", "Efraín"], 1), M(7, 7, "Danita", "Lais vive en paz, lejos de Sidón.", ["Efraín", "Lais", "costa de Sidón"], 1), M(8, 11, "Danita", "Vuelven y salen seiscientos hombres.", ["Zora", "Estaol", "Lais"]), M(12, 12, "Danita", "Acampan en Quiriat-jearim, en Judá.", ["Zora", "Quiriat-jearim", "Judá"], 1), M(13, 20, "Danita", "Pasan por la casa de Micaía.", ["Quiriat-jearim", "Efraín"], 1), M(28, 28, "Cananeo", "Sidón estaba lejos: nadie los defendió.", ["Lais", "Bet-rehob", "costa de Sidón"]), M(30, 31, "Danita", "El ídolo de Dan; la casa de Dios seguía en Silo.", ["Lais", "Silo"])],
  19: [M(1, 1, "Levita", "Un levita de Efraín y una mujer de Belén.", ["Efraín", "Belén"]), M(2, 9, "Levita", "Va a buscarla a Belén.", ["Efraín", "Belén"], 1), M(10, 11, "Levita", "Pasan de largo ante Jebús, que es Jerusalén.", ["Belén", "Jerusalén"], 1), M(12, 13, "Levita", "No quiere dormir entre extranjeros.", ["Jerusalén", "Gabaa", "Ramá"], 1), M(14, 18, "Levita", "Llegan a Gabaa, de Benjamín, al ponerse el sol.", ["Belén", "Gabaa"], 1), M(27, 29, "Levita", "Vuelve a su casa y avisa a todo Israel.", ["Gabaa", "Efraín"], 1), M(30, 30, "Israel", "Nada igual desde la salida de Egipto.", ["Egipto", "Israel"])],
  20: [M(1, 3, "Israel", "Desde Dan hasta Beerseba se reúnen en Mizpa.", ["Lais", "Beerseba", "Galaad", "Mizpa"]), M(4, 7, "Levita", "El levita cuenta lo de Gabaa.", ["Gabaa", "Efraín"]), M(9, 13, "Israel", "Todas las tribus contra Gabaa.", ["Mizpa", "Gabaa", "Benjamín"], 1), M(18, 18, "Judá", "Suben a Betel a preguntar quién irá primero.", ["Mizpa", "Betel"], 1), M(26, 28, "Finees", "Lloran y ayunan en Betel, ante el arca.", ["Gabaa", "Betel"], 1), M(31, 32, "Benjamín", "Israel finge huir y Benjamín sale tras él por los caminos.", ["Gabaa", "Betel"], 1), M(33, 34, "Israel", "Israel forma en Baal-tamar y la emboscada sale contra Gabaa.", ["Baal-tamar", "Gabaa"], 1), M(45, 47, "Benjamín", "Seiscientos se refugian en la peña de Rimón.", ["Gabaa", "Gidom", "peña de Rimón"], 1)],
  21: [M(1, 5, "Israel", "El juramento de Mizpa; lloran en Betel.", ["Mizpa", "Betel"]), M(8, 11, "Israel", "Nadie de Jabes-galaad acudió a Mizpa.", ["Mizpa", "Jabes-galaad"], 1), M(12, 12, "Israel", "Traen a cuatrocientas al campamento de Silo, en Canaán.", ["Jabes-galaad", "Silo"], 1), M(13, 14, "Benjamín", "Ofrecen paz a los de la peña de Rimón.", ["Silo", "peña de Rimón"], 1), M(19, 21, "Benjamín", "La fiesta de Silo, al norte de Betel.", ["Betel", "Silo", "Lebona", "Siquem"]), M(23, 24, "Benjamín", "Benjamín reconstruye sus ciudades.", ["Silo", "Benjamín"], 1)],
};
// The places named in verse v of a chapter (from 1), or nothing
export const mencion = (c, v) => LUGARES_DE[c]?.find((m) => v >= m.v && v <= m.z) || null;
// The front that the map shows in verse v of a chapter (from 1), or nothing
export const frente = (c, v) => (c === 1 ? frenteDe(v) : CAMPANAS[c]?.find((f) => v >= f.v && v <= f.z) || null);
export const frenteDe = (v) => FRENTES.findLast((f) => f.v <= v) || FRENTES[0];
// What is known of each town when verse v is told
export function duenos(v) {
  const m = {};
  for (const f of FRENTES) if (f.v < frenteDe(v).v) for (const c of f.a) m[c] = f.fin === "toma" ? { de: f.c || f.van[0], fin: "toma" } : { de: f.de, fin: f.fin };
  return m;
}
// Portraits of Caras.webp, taken from the figures of the cast by Tools/caras.mjs
export const CARAS = ["Judá", "Efraín", "Manasés", "Benjamín", "Simeón", "Zabulón", "Isacar", "Aser", "Neftalí", "Dan", "Caleb", "Otoniel", "Acsa", "Adoni-bezec", "Jebuseo", "Sesai", "Cananeo", "Amorreo", "Betelita", "Rey de Siria", "Israel", "Eglón", "Aod", "Moabita", "Samgar", "Filisteo", "Sísara", "Barac", "Zeba", "Gedeón", "Abimelec", "Gaal", "Mujer de la torre", "Rey de Amón", "Jefté", "Sansón", "Danita", "Ángel", "Josué", "Débora", "Yahvé", "Jotam", "Manoa", "Dalila", "Micaía", "Levita", "Finees"];
export const LADO = 96;

const enMedio = (n) => CIUDADES[n] || (TRIBUS[n] ? centro(TRIBUS[n].p) : PUEBLOS[n] ? centro(PUEBLOS[n]) : null);
// The window of the map: the whole land, or closer when everything that is named is near
function ventana(a, mas = []) {
  if (a.some((n) => FUERA[n])) return [34.12, 36.32, 30.82, 33.68];
  const p = a.flatMap((n) => (CIUDADES[n] ? [CIUDADES[n]] : (TRIBUS[n]?.p || PUEBLOS[n]))).concat(mas), xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
  // a degree of longitude is shorter than one of latitude: the picture keeps the shape of the whole map
  // and neighbours, such as Shechem and Arumah, are brought near enough to tell one from the other
  const dy = max(...ys) - min(...ys), dx = (max(...xs) - min(...xs)) * (2.86 / 2.2), junto = max(dy, dx);
  const alto = min(2.86, max(junto ? min(1.3, max(0.5, 3.2 * junto)) : 1.1, dy * 1.5, dx * 1.7)), ancho = alto * (2.2 / 2.86);
  const cx = min(36.32 - ancho / 2, max(34.12 + ancho / 2, (max(...xs) + min(...xs)) / 2)), cy = min(33.68 - alto / 2, max(30.82 + alto / 2, (max(...ys) + min(...ys)) / 2));
  return [cx - ancho / 2, cx + ancho / 2, cy - alto / 2, cy + alto / 2];
}
const poli = (x, p, en, cierra = true) => {
  x.beginPath();
  p.forEach((q, i) => x[i ? "lineTo" : "moveTo"](...en(q)));
  if (cierra) x.closePath();
};
const centro = (p) => p.reduce((a, q) => [a[0] + q[0] / p.length, a[1] + q[1] / p.length], [0, 0]);
// A round portrait with a rim
export function cara(x, atlas, n, cx, cy, r, borde = "#ffda90") {
  const i = CARAS.indexOf(n);
  x.save();
  x.beginPath();
  x.arc(cx, cy, r, 0, 7);
  x.fillStyle = "#2a3440";
  x.fill();
  if (i >= 0 && atlas) x.clip(), x.drawImage(atlas, i * LADO, 0, LADO, LADO, cx - r, cy - r, 2 * r, 2 * r);
  x.restore();
  x.beginPath();
  x.arc(cx, cy, r, 0, 7);
  x.lineWidth = max(1.5, r * 0.13);
  x.strokeStyle = borde;
  x.stroke();
}
function rotulo(x, t, cx, cy, px, color = "#fff6e2") {
  x.font = `600 ${px}px system-ui, sans-serif`;
  x.textAlign = "center";
  x.lineWidth = px * 0.3;
  x.strokeStyle = "#1a1410";
  x.lineJoin = "round";
  x.strokeText(t, cx, cy);
  x.fillStyle = color;
  x.fillText(t, cx, cy);
}
// Pins with their names, which look for a free side; lands beyond the edge, with an arrow; and whoever travels
function senalar(x, m, en, { x0, y0, w, h, u, t, atlas, late }) {
  const cajas = [...(m.ocupa || [])], px = 12 * u, puntos = [];
  x.font = `600 ${px}px system-ui, sans-serif`;
  const libre = (c) => c[0] > x0 + 2 && c[2] < x0 + w - 2 && c[1] > y0 + 2 && c[3] < y0 + h - 2 && !cajas.some((q) => c[0] < q[2] && c[2] > q[0] && c[1] < q[3] && c[3] > q[1]);
  for (const n of m.a) {
    const lejos = FUERA[n], [a, b] = en(lejos || enMedio(n));
    if (!lejos) puntos.push([n, a, b]), cajas.push([a - 6 * u, b - 6 * u, a + 6 * u, b + 6 * u]);
    else {
      const cx = x0 + w / 2, cy = y0 + h / 2, k = min((w / 2 - 20 * u) / Math.abs(a - cx || 1), (h / 2 - 20 * u) / Math.abs(b - cy || 1)), g = Math.atan2(b - cy, a - cx);
      puntos.push([n, cx + (a - cx) * k + 3 * u * late * cos(g), cy + (b - cy) * k + 3 * u * late * sin(g), g]);
      cajas.push([puntos.at(-1)[1] - 11 * u, puntos.at(-1)[2] - 11 * u, puntos.at(-1)[1] + 11 * u, puntos.at(-1)[2] + 11 * u]);
    }
  }
  if (m.ruta) {
    x.setLineDash([5 * u, 4 * u]);
    x.lineDashOffset = -t * 14 * u;
    x.beginPath();
    puntos.filter((q) => q[3] === undefined).forEach(([, a, b], i) => x[i ? "lineTo" : "moveTo"](a, b));
    x.lineWidth = 2.4 * u;
    x.strokeStyle = "#fff1c2";
    x.stroke();
    x.setLineDash([]);
  }
  for (const [n, a, b, g] of puntos) {
    x.fillStyle = g === undefined ? "#ff5a36" : "#ffda90";
    x.beginPath();
    if (g === undefined) CIUDADES[n] && x.arc(a, b, (4.5 + 1.6 * late) * u, 0, 7);
    else for (const [r, q] of [[11, 0], [9, 2.5], [9, -2.5]]) x.lineTo(a + r * u * cos(g + q), b + r * u * sin(g + q));
    x.closePath();
    x.fill();
    x.lineWidth = 1.4 * u;
    x.strokeStyle = "#1a1410";
    x.stroke();
  }
  for (const [n, a, b, g] of puntos) {
    const l = x.measureText(n).width / 2 + 2 * u, region = !CIUDADES[n] && g === undefined;
    const lados = [...(region ? [[0, 4]] : []), [0, -11], [0, 20], [l + 10 * u, 4, 1], [-l - 10 * u, 4, 1], [0, -25], [0, 34], [l * 0.7, -14, 1], [-l * 0.7, -14, 1], [l * 0.7, 24, 1], [-l * 0.7, 24, 1]].map(([dx, dy]) => [a + dx, b + dy * u]);
    const caja = ([cx, cy]) => [cx - l, cy - px * 0.9, cx + l, cy + px * 0.25];
    if (region) cajas.splice(cajas.findIndex((c) => c[0] === a - 6 * u && c[1] === b - 6 * u), 1);
    const q = lados.find((c) => libre(caja(c))) || [min(x0 + w - l - 2, max(x0 + l + 2, a)), min(y0 + h - 5 * u, max(y0 + px, b - 11 * u))];
    cajas.push(caja(q));
    rotulo(x, n, q[0], q[1], px, g === undefined ? "#fff6e2" : "#ffe3a0");
  }
  const pasos = puntos.filter((q) => q[3] === undefined);
  if (m.ruta && pasos.length > 1) {
    const s = (t * 0.35) % (pasos.length - 1 + 0.5), i = min(pasos.length - 2, Math.floor(s)), k = min(1, s - i), [, a, b] = pasos[i], [, c, d] = pasos[i + 1];
    cara(x, atlas, m.c, a + (c - a) * k, b + (d - b) * k, 13 * u);
  }
}
// The land inside x0, y0, w, h. o: { v, t, atlas, dadas (tribes that already have their lot), nueva, frente }
export function dibujarTierra(x, x0, y0, w, h, { cap = 1, v = 1, t = 0, atlas = null, dadas = null, nueva = null, u = h / 360 } = {}) {
  // the other wars reach beyond the Jordan: the picture opens to the east
  const lejos = cap !== 1 && !dadas, f = dadas ? null : frente(cap, v), sitios = dadas ? null : mencion(cap, v), [O, E, S, N] = lejos && f ? ventana([...f.a, ...(sitios?.a || []).filter((n) => CIUDADES[n])], [f.desde]) : lejos && sitios ? ventana(sitios.a) : [34.12, lejos ? 36.32 : 35.78, 30.82, 33.68];
  const en = ([a, b]) => [x0 + ((a - O) / (E - O)) * w, y0 + ((N - b) / (N - S)) * h], de = lejos ? {} : duenos(v), late = 0.5 + 0.5 * sin(t * 4);
  x.save();
  x.beginPath();
  x.rect(x0, y0, w, h);
  x.clip();
  x.fillStyle = "#cdb88c";
  x.fillRect(x0, y0, w, h);
  poli(x, [...COSTA, [30, 31.2], [30, 34]], en);
  x.fillStyle = "#3d6f86";
  x.fill();
  for (const [n, q] of Object.entries(TRIBUS)) {
    const suya = dadas ? dadas.includes(n) : true, ahora = nueva === n || f?.van.includes(n) || (!f && !!sitios?.a.includes(n));
    poli(x, q.p, en);
    x.globalAlpha = !suya ? 0.1 : ahora ? 0.95 : dadas ? 0.8 : 0.42;
    x.fillStyle = suya ? q.c : "#6b5b45";
    x.fill();
    x.globalAlpha = 1;
    x.lineWidth = (ahora ? 2.4 : 1) * u;
    x.strokeStyle = ahora ? "#fff1c2" : "#5b4a35";
    x.stroke();
  }
  if (lejos)
    for (const [n, p] of Object.entries(PUEBLOS)) {
      const suya = f ? f.tierra === n : sitios.a.includes(n);
      poli(x, p, en);
      x.globalAlpha = suya ? 0.75 : 0.35;
      x.fillStyle = n === "Galaad" ? "#7d9a6a" : "#a8503a";
      x.fill();
      x.globalAlpha = 1;
      x.lineWidth = (suya ? 2.2 : 1) * u;
      x.strokeStyle = suya ? "#ffd0b8" : "#5b4a35";
      x.stroke();
    }
  poli(x, JORDAN, en, false);
  x.lineWidth = 2.4 * u;
  x.strokeStyle = "#3d6f86";
  x.stroke();
  poli(x, MAR_MUERTO, en);
  x.fillStyle = "#3d6f86";
  x.fill();
  const [gx, gy] = en([35.6, 32.82]);
  x.beginPath();
  x.ellipse(gx, gy, (0.036 / (E - O)) * w, (0.087 / (N - S)) * h, 0, 0, 7);
  x.fill();
  for (const [n, q] of Object.entries(TRIBUS)) {
    if (dadas && !dadas.includes(n)) continue;
    const [a, b] = en(centro(q.p)), ahora = nueva === n;
    if (dadas) cara(x, atlas, n, a, b - 4 * u, (ahora ? 21 : 13) * u, ahora ? "#fff1c2" : "#3a2c1c");
    if (dadas || (f ? !f.van.includes(n) : !sitios.a.includes(n))) rotulo(x, n, a, b + (dadas ? (ahora ? 28 : 18) : 3) * u, (ahora ? 13 : 9) * u, dadas ? "#fff6e2" : "#f1e4c8");
  }
  if (lejos) for (const [n, p] of Object.entries(PUEBLOS)) if (f || !sitios.a.includes(n)) rotulo(x, n, ...en(centro(p)), 9.5 * u, "#ffe0cc");
  if (!dadas && !f) senalar(x, sitios, en, { x0, y0, w, h, u, t, atlas, late });
  if (f) {
    // the other places of the verse, smaller
    if (lejos && sitios) senalar(x, { ...sitios, a: sitios.a.filter((n) => CIUDADES[n] && !f.a.includes(n)), c: null, ruta: 0, ocupa: f.a.map((n) => en(CIUDADES[n])).map(([a, b]) => [a - 34 * u, b - 34 * u, a + 34 * u, b + 22 * u]) }, en, { x0, y0, w, h, u: u * 0.8, t, atlas, late: 0 });
    for (const [n, q] of Object.entries(CIUDADES)) {
      const [a, b] = en(q), d = de[n], ahora = f.a.includes(n);
      if (!d && !ahora) continue;
      x.beginPath();
      x.arc(a, b, (ahora ? 5 + 2 * late : 3.4) * u, 0, 7);
      x.fillStyle = ahora ? "#ff5a36" : d.fin === "toma" ? TRIBUS[d.de]?.c || "#c98b3c" : d.fin === "tributo" ? "#e8c65a" : "#c4472f";
      x.fill();
      x.lineWidth = 1.4 * u;
      x.strokeStyle = "#1a1410";
      x.stroke();
    }
    // the army on its way, from its land to the town, and the owner of the town over it
    const meta = f.a[Math.floor(t / 2.2) % (f.a.length || 1)], tribu = f.van.find((n) => TRIBUS[n]) || f.c || "Judá", casa = en(f.desde || centro(TRIBUS[tribu].p));
    if (meta) {
      const [a, b] = en(CIUDADES[meta]), k = (t % 2.2) / 2.2, arriba = b > y0 + 60 * u ? -1 : 1;
      x.setLineDash([5 * u, 4 * u]);
      x.lineDashOffset = -t * 14 * u;
      x.beginPath();
      x.moveTo(...casa);
      x.lineTo(a, b);
      x.lineWidth = 2.4 * u;
      x.strokeStyle = "#fff1c2";
      x.stroke();
      x.setLineDash([]);
      cara(x, atlas, f.van[0], casa[0] + (a - casa[0]) * min(0.75, k), casa[1] + (b - casa[1]) * min(0.75, k), 15 * u);
      if (f.de) cara(x, atlas, f.de, a + 14 * u, b + arriba * 21 * u, 18 * u, "#ff7a55");
      rotulo(x, meta, a, b + (arriba < 0 ? 15 : -9) * u, 12 * u);
    } else cara(x, atlas, f.van[0], ...casa, 18 * u), rotulo(x, f.van[0], casa[0], casa[1] + 26 * u, 12 * u);
  }
  x.restore();
}
const lista = (n) => (n.length > 1 ? n.slice(0, -1).join(", ") + " y " + n.at(-1) : n[0]);
// What a screen reader, or whoever does not see the map, needs to know of it
export const describe = (c, v) => {
  const f = frente(c, v), m = mencion(c, v);
  if (!f) return m ? `${m.di} Lugares: ${lista(m.a)}.` : "";
  if (c !== 1) return `${f.q || f.van[0]}: ${f.ti.toLowerCase()} en ${lista(f.a)}. ${f.n}: ${f.td.toLowerCase()}.`;
  const fin = { toma: "la toman", queda: "no los arrojan", tributo: "se quedan y pagan tributo" }[f.fin];
  return `${lista(f.van)} ${f.van.length > 1 ? "van" : "va"} a ${f.a.length ? lista(f.a) : "la tierra"}. ${f.di || `Allí viven ${f.n || f.de}`}${fin ? `: ${fin}` : ""}.`;
};

// ---- the lots -----------------------------------------------------------------------------------
// The order of Joshua 15-19. A lot leaps out of the jar; it is caught while it passes in front of the hand.
export const SUERTES = ["Judá", "Efraín", "Manasés", "Benjamín", "Simeón", "Zabulón", "Isacar", "Aser", "Neftalí", "Dan"];
export const MANO = [0.56, 0.86]; // part of the flight in which it can be caught
export class Suertes {
  constructor() {
    Object.assign(this, { t: 0, i: 0, dadas: [], hace: "agita", desde: 0, fallos: 0, seguidas: 0, estado: "juega", sucesos: [] });
  }
  get tribu() {
    return SUERTES[this.i];
  }
  get u() {
    return (this.t - this.desde) / this.vuelo;
  }
  // each lot flies faster than the one before
  get vuelo() {
    return max(0.85, 1.7 - 0.085 * this.i);
  }
  pasar(hace) {
    this.hace = hace;
    this.desde = this.t;
  }
  suceso(que) {
    this.sucesos.push({ que, t: this.t });
  }
  paso(dt, { da = false } = {}) {
    this.t += dt;
    this.sucesos = this.sucesos.filter((s) => this.t - s.t < 1);
    if (this.estado !== "juega") return;
    const s = this.t - this.desde;
    if (this.hace === "agita" && s > (this.i ? 0.7 : 1.3)) this.pasar("vuela"), this.suceso("salta");
    else if (this.hace === "vuela") {
      if (da && !this.torpe && this.u >= MANO[0] && this.u <= MANO[1]) (this.dadas = [...this.dadas, this.tribu]), this.seguidas++, this.pasar("muestra"), this.suceso("atrapa");
      else if (this.u >= 1 || (da && !this.torpe)) {
        // whoever snatches too soon misses it, and it goes back into the jar
        if (this.u < 1) this.torpe = true;
        else (this.torpe = false), this.fallos++, (this.seguidas = 0), this.pasar("cae"), this.suceso("cae");
      }
    } else if (this.hace === "cae" && s > 0.9) this.pasar("agita");
    else if (this.hace === "muestra" && s > 2.1) {
      if (++this.i >= SUERTES.length) (this.i = SUERTES.length - 1), (this.estado = "victoria"), this.suceso("victoria");
      else this.pasar("agita");
    }
    if (this.hace !== "vuela") this.torpe = false;
  }
  pensar() {
    return { da: this.hace === "vuela" && this.u > 0.68 && this.u < 0.8 };
  }
}
