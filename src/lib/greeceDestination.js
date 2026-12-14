const normalize = (value) => typeof value === "string"
  ? (value.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).join(" ")
  : "";

const countries = [
  "Grecia", "Greece", "Grèce", "Griechenland", "Grecja", "Hellas",
  "Republica Elenă", "Hellenic Republic", "Греция", "Греции", "Эллада",
  "Ελλάδα", "Ελλάς",
].map(normalize);

const places = new Set([
  ...countries,
  "Creta", "Crete", "Kriti", "Крит", "Крита", "Κρήτη",
  "Zakynthos", "Zakinthos", "Zakintos", "Zante", "Закинф", "Закинтос", "Ζάκυνθος",
  "Thassos", "Thasos", "Тасос", "Тассос", "Θάσος",
  "Santorini", "Thira", "Санторини", "Σαντορίνη", "Θήρα",
  "Milos", "Милос", "Μήλος", "Mykonos", "Mikonos", "Миконос", "Μύκονος",
  "Rhodes", "Rodos", "Rhodos", "Родос", "Ρόδος",
  "Corfu", "Corfù", "Kerkyra", "Корфу", "Керкира", "Κέρκυρα",
  "Kos", "Кос", "Κως", "Lefkada", "Лефкада", "Λευκάδα",
  "Kefalonia", "Cefalonia", "Cephalonia", "Кефалония", "Κεφαλονιά",
  "Paros", "Парос", "Πάρος", "Naxos", "Наксос", "Νάξος",
  "Skiathos", "Скиатос", "Σκιάθος", "Skopelos", "Скопелос", "Σκόπελος",
  "Samos", "Самос", "Σάμος", "Lesbos", "Lesvos", "Лесбос", "Λέσβος",
  "Atena", "Athens", "Athina", "Atenas", "Афины", "Αθήνα",
  "Thessaloniki", "Salonic", "Saloniki", "Салоники", "Θεσσαλονίκη",
  "Halkidiki", "Chalkidiki", "Халкидики", "Χαλκιδική",
  "Kassandra", "Кассандра", "Sithonia", "Ситония",
  "Heraklion", "Iraklion", "Iraklio", "Ираклион", "Ηράκλειο",
  "Chania", "Hania", "Ханья", "Χανιά", "Rethymno", "Rethymnon", "Ретимно", "Ρέθυμνο",
  "Kavala", "Кавала", "Καβάλα", "Parga", "Парга", "Πάργα",
  "Paralia Katerini", "Паралия Катерини", "Olympiaki Akti", "Olympic Beach",
  "Ionian Islands", "Insulele Ionice", "Ионические острова", "Cyclades", "Ciclade", "Киклады",
].map(normalize));

const removeIslandLabel = (value) => value
  .replace(/^(?:insula|island|isle of|остров|острова|νησος) /u, "")
  .replace(/ (?:island|insula|остров|νησος)$/u, "");

export function isGreeceDestination(value) {
  const destination = normalize(value);
  if (!destination) return false;

  // Full addresses normally end with the country, including translated country names.
  if (countries.some((country) => destination === country || destination.endsWith(` ${country}`))) return true;

  // Without an explicit country, accept only recognized geographic names in every part.
  // This includes "Heraklion, Crete" but excludes "Athens, USA" and partial name matches.
  const parts = value.split(/[,;/|\n]|\s+[–—-]\s+/u).map((part) => removeIslandLabel(normalize(part))).filter(Boolean);
  return parts.length > 0 && parts.every((part) => places.has(part));
}
