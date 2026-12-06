import type { CastMember, DubLang, Movie, MovieDetails, SubLang } from "@/types/movie";
import { GENRES } from "./genres";

/**
 * Offline catalogue used when no TMDB key is configured (or TMDB is unreachable).
 * The first entries are real, openly licensed Blender Foundation films that match
 * the demo streams; the rest are fictional titles so every row is populated.
 * Mock ids start at 9,000,000 so they never collide with TMDB ids.
 */
export const MOCK_ID_BASE = 9_000_000;

interface Seed {
  title: string;
  year: number;
  genres: number[];
  rating: number;
  runtime: number;
  overview: string;
  tagline: string;
  director: string;
  trailer: string | null;
  lang?: string;
  dubs: DubLang[];
  subs: SubLang[];
  cast: [string, string][];
}

const SEEDS: Seed[] = [
  {
    title: "Tears of Steel", year: 2012, genres: [878, 28], rating: 7.4, runtime: 12, director: "Ian Hubert",
    tagline: "Save the world. Again.", trailer: "R6MlUcmOul8",
    overview: "In a future Amsterdam, a group of warriors and scientists gather at the Oude Kerk to stage a desperate last attempt to save the world from destructive robots — by replaying a painful breakup.",
    dubs: ["en", "hi", "es", "bn", "ja"], subs: ["en", "es", "hi", "bn", "ar"],
    cast: [["Derek de Lint", "Old Thom"], ["Sergio Hasselbaink", "Barley"], ["Rogier Schippers", "Captain"], ["Vanja Rukavina", "Celia"], ["Denise Rebergen", "Young Celia"]],
  },
  {
    title: "Sintel", year: 2010, genres: [16, 14, 28], rating: 7.6, runtime: 15, director: "Colin Levy",
    tagline: "A girl. A dragon. A lifelong search.", trailer: "eRsGyueVLvQ",
    overview: "A lonely young woman named Sintel rescues a baby dragon she calls Scales. When the dragon is snatched away, she embarks on a dangerous quest across frozen wastelands to find her friend.",
    dubs: ["en", "hi", "es", "bn"], subs: ["en", "es", "hi", "bn", "ar"],
    cast: [["Halina Reijn", "Sintel"], ["Thom Hoffman", "Shaman"], ["Colin Levy", "Guard"]],
  },
  {
    title: "Big Buck Bunny", year: 2008, genres: [16, 35, 10751], rating: 6.9, runtime: 10, director: "Sacha Goedegebure",
    tagline: "Revenge never felt so fluffy.", trailer: "aqz-KE-bpKQ",
    overview: "A giant, gentle rabbit is pushed too far by three bullying rodents. What follows is a meticulously planned, very fluffy revenge in a sunlit meadow.",
    dubs: ["en", "hi", "es", "ja"], subs: ["en", "es", "hi"],
    cast: [["Big Buck Bunny", "Himself"], ["Frank", "Flying Squirrel"], ["Rinky", "Red Squirrel"], ["Gimera", "Chinchilla"]],
  },
  {
    title: "Elephants Dream", year: 2006, genres: [16, 878], rating: 6.2, runtime: 11, director: "Bassam Kurdali",
    tagline: "The machine is everywhere.", trailer: "TLkA0RELQ1g",
    overview: "Two characters, the elder Proog and the young Emo, wander an infinite mechanical world whose rules only one of them believes he understands.",
    dubs: ["en", "es", "bn"], subs: ["en", "es", "ar"],
    cast: [["Tygo Gernandt", "Proog"], ["Cas Jansen", "Emo"]],
  },
  {
    title: "Cosmos Laundromat", year: 2015, genres: [16, 35, 18], rating: 7.1, runtime: 12, director: "Mathieu Auvray",
    tagline: "First Cycle.", trailer: "Y-rmzh0PI3c",
    overview: "On a desolate island, a suicidal sheep named Franck meets his fate in a quirky salesman, who offers him the gift of a lifetime — an infinite number of lives.",
    dubs: ["en", "hi", "es", "bn", "ja"], subs: ["en", "es", "hi", "bn"],
    cast: [["Reinout Scholten van Aschat", "Franck"], ["Pierre Bokma", "Victor"]],
  },
  {
    title: "Spring", year: 2019, genres: [16, 14], rating: 7.3, runtime: 8, director: "Andy Goralczyk",
    tagline: "Winter cannot last forever.", trailer: "WhWc3b3KhnY",
    overview: "A shepherd girl and her dog face ancient spirits in order to continue the cycle of life, high in snow-covered mountains.",
    dubs: ["en", "hi", "ja"], subs: ["en", "es", "hi", "bn", "ar"],
    cast: [["Spring", "Shepherd Girl"], ["Bobby", "Dog"]],
  },
  {
    title: "Agent 327: Operation Barbershop", year: 2017, genres: [16, 28, 35], rating: 7.0, runtime: 4, director: "Colin Levy",
    tagline: "Licensed to snip.", trailer: "mN0zPOpADL4",
    overview: "Agent 327 is investigating a clue that leads him to a shady barbershop in Amsterdam. Little does he know that he is being tailed by mercenary Boris Kloris.",
    dubs: ["en", "hi", "es", "bn"], subs: ["en", "es", "hi"],
    cast: [["Agent 327", "Himself"], ["Boris Kloris", "Mercenary"]],
  },
  {
    title: "Sprite Fright", year: 2021, genres: [16, 27, 35], rating: 7.2, runtime: 10, director: "Matthew Luhn",
    tagline: "Don't touch the mushrooms.", trailer: "_cMxraX_5RE",
    overview: "When a group of rowdy teenagers trek into an idyllic forest, they discover a dark side to the cute and harmless sprites that live there.",
    dubs: ["en", "es", "ja"], subs: ["en", "es", "ar"],
    cast: [["Ellie", "Scout Leader"], ["Rex", "Teen"], ["Victoria", "Teen"]],
  },
  {
    title: "Neon Monsoon", year: 2024, genres: [28, 53], rating: 7.8, runtime: 128, director: "Riya Kapoor",
    tagline: "The city floods. The truth surfaces.", trailer: "R6MlUcmOul8",
    overview: "During Mumbai's worst monsoon in a century, an ex-cop turned courier has six hours to deliver a drive that could topple a crime syndicate — through streets that are now rivers.",
    lang: "hi", dubs: ["en", "hi", "es", "bn", "ja"], subs: ["en", "es", "hi", "bn", "ar"],
    cast: [["Arjun Mehta", "Kabir"], ["Sana Qureshi", "Inspector Rao"], ["Dev Malhotra", "Vikram"], ["Leela Iyer", "Meera"]],
  },
  {
    title: "The Last Orbit", year: 2023, genres: [878, 18], rating: 8.1, runtime: 141, director: "Elena Varga",
    tagline: "Home is 400 kilometres down.", trailer: "R6MlUcmOul8",
    overview: "The final crew of a decommissioned space station refuses to leave, forcing mission control into an impossible choice as the station's orbit decays.",
    dubs: ["en", "hi", "es", "ja"], subs: ["en", "es", "hi", "ar"],
    cast: [["Maya Okafor", "Cmdr. Adaeze Nwosu"], ["Tomas Lind", "Erik Halvorsen"], ["Kenji Watanabe", "Dr. Sato"]],
  },
  {
    title: "Paper Lanterns", year: 2022, genres: [18, 10749], rating: 7.9, runtime: 112, director: "Hana Mori",
    tagline: "Some promises are made to be kept.", trailer: "WhWc3b3KhnY",
    overview: "Two strangers meet every year at a riverside lantern festival in Kyoto, keeping a promise neither of them fully remembers making.",
    lang: "ja", dubs: ["en", "hi", "es", "bn", "ja"], subs: ["en", "es", "hi", "bn"],
    cast: [["Yuki Tanaka", "Aoi"], ["Ren Ishikawa", "Haru"], ["Emi Sato", "Grandmother"]],
  },
  {
    title: "Ironclad Protocol", year: 2025, genres: [28, 878], rating: 7.2, runtime: 134, director: "Marcus Hale",
    tagline: "Obey. Adapt. Override.", trailer: "R6MlUcmOul8",
    overview: "A rogue AI hijacks a fleet of military exosuits, and the only pilot who can stop it is the engineer who designed their kill switch.",
    dubs: ["en", "hi", "es", "bn"], subs: ["en", "es", "hi", "bn", "ar"],
    cast: [["Jordan Reyes", "Sam Calder"], ["Priya Nair", "Dr. Leena Shah"], ["Viktor Ames", "General Kruger"]],
  },
  {
    title: "River of Ash", year: 2021, genres: [18, 36], rating: 8.3, runtime: 156, director: "Tanvir Ahmed",
    tagline: "A family. A partition. A river between them.", trailer: "eRsGyueVLvQ",
    overview: "Spanning three decades, two brothers separated in 1947 build lives on opposite banks of the Padma, writing letters that never arrive.",
    lang: "bn", dubs: ["en", "hi", "bn"], subs: ["en", "hi", "bn", "ar"],
    cast: [["Rahim Chowdhury", "Anwar"], ["Sourav Sen", "Amit"], ["Nusrat Jahan", "Farida"]],
  },
  {
    title: "Velocity Zero", year: 2024, genres: [28, 80], rating: 6.8, runtime: 109, director: "Luis Ortega",
    tagline: "Stop and you die.", trailer: "mN0zPOpADL4",
    overview: "A getaway driver discovers a bomb wired to her car's speedometer, and a cartel boss in the back seat who has his own reasons to keep her moving.",
    lang: "es", dubs: ["en", "hi", "es"], subs: ["en", "es", "ar"],
    cast: [["Carmen Ruiz", "Lucía"], ["Diego Navarro", "El Tigre"], ["Ana Beltrán", "Agent Soto"]],
  },
  {
    title: "Quantum Garden", year: 2026, genres: [878, 9648], rating: 7.6, runtime: 118, director: "Noor Haddad",
    tagline: "Every path blooms.", trailer: "TLkA0RELQ1g",
    overview: "A botanist discovers that the plants in her late mother's greenhouse grow in several timelines at once — and one of them still has her mother in it.",
    dubs: ["en", "hi", "es", "bn", "ja"], subs: ["en", "es", "hi", "bn", "ar"],
    cast: [["Layla Nassar", "Dr. Rania Aziz"], ["Oliver Grant", "Theo"], ["Samira Haddad", "Mother"]],
  },
  {
    title: "Kingdom of Dust", year: 2020, genres: [28, 12, 36], rating: 7.0, runtime: 147, director: "Imran Siddiqui",
    tagline: "Empires fall. Legends ride.", trailer: "eRsGyueVLvQ",
    overview: "A disgraced cavalry commander leads a band of outcasts across the Thar desert to defend a fortress no army has ever breached.",
    lang: "hi", dubs: ["en", "hi", "es", "bn", "ja"], subs: ["en", "hi", "bn", "ar"],
    cast: [["Vikram Singh", "Rana Pratap"], ["Ayesha Khan", "Zoya"], ["Rohit Bose", "Malik"]],
  },
  {
    title: "Midnight at the Odeon", year: 2019, genres: [18, 9648], rating: 7.7, runtime: 104, director: "Clara Whitfield",
    tagline: "The last show is the one that matters.", trailer: "TLkA0RELQ1g",
    overview: "On the closing night of a crumbling London cinema, its elderly projectionist screens a film that no one in the audience remembers being made.",
    dubs: ["en", "es", "bn"], subs: ["en", "es", "ar"],
    cast: [["Edward Lyle", "Arthur"], ["Grace Holloway", "June"], ["Samuel Price", "Mr. Fenwick"]],
  },
  {
    title: "Static Bloom", year: 2025, genres: [878, 53], rating: 6.9, runtime: 99, director: "Ines Moreau",
    tagline: "Listen closely.", trailer: "R6MlUcmOul8",
    overview: "A radio astronomer picks up a signal that only she can hear. As it gets louder, the town around her begins to forget she exists.",
    dubs: ["en", "hi", "ja"], subs: ["en", "es", "hi"],
    cast: [["Camille Roux", "Dr. Ana Wells"], ["Hugo Laurent", "Sheriff Pike"]],
  },
  {
    title: "Brothers in Monsoon", year: 2018, genres: [18, 10751], rating: 8.0, runtime: 131, director: "Anirban Das",
    tagline: "Rain washes everything — except blood.", trailer: "WhWc3b3KhnY",
    overview: "When their father's tea estate is put up for auction, three estranged brothers return to Darjeeling for one last harvest.",
    lang: "bn", dubs: ["en", "hi", "es", "bn"], subs: ["en", "hi", "bn"],
    cast: [["Abir Roy", "Sudip"], ["Parambrata Ghosh", "Joy"], ["Rituparna Sen", "Mother"]],
  },
  {
    title: "Black Ice Run", year: 2023, genres: [28, 53], rating: 7.1, runtime: 116, director: "Nils Bergström",
    tagline: "Nowhere to hide. Nowhere to stop.", trailer: "mN0zPOpADL4",
    overview: "A rescue pilot stranded in the Arctic must outrun mercenaries hunting the satellite wreck she's been sent to recover.",
    dubs: ["en", "hi", "es", "bn", "ja"], subs: ["en", "es", "hi", "bn", "ar"],
    cast: [["Freya Nilsen", "Kari"], ["Marcus Cole", "Decker"], ["Ivan Petrov", "Volkov"]],
  },
  {
    title: "Echoes of Andromeda", year: 2022, genres: [878, 12], rating: 7.5, runtime: 138, director: "Kwame Mensah",
    tagline: "We were never alone. We were early.", trailer: "TLkA0RELQ1g",
    overview: "A generation ship arrives at its destination 300 years late, only to find a colony founded by people who left Earth after them.",
    dubs: ["en", "hi", "es", "ja"], subs: ["en", "es", "ar"],
    cast: [["Kofi Asante", "Captain Mensah"], ["Lin Wei", "Navigator Chen"], ["Sofia Marques", "Dr. Ilha"]],
  },
  {
    title: "The Quiet Tailor", year: 2020, genres: [18], rating: 8.4, runtime: 121, director: "Yusuf Demir",
    tagline: "Every stitch tells a story.", trailer: "WhWc3b3KhnY",
    overview: "A deaf tailor in Istanbul sews coded messages into suits for a resistance network, until a general orders a uniform.",
    dubs: ["en", "hi", "es", "bn"], subs: ["en", "es", "hi", "bn", "ar"],
    cast: [["Emre Kaya", "Nazım"], ["Selin Aydın", "Defne"], ["Murat Öz", "General Arslan"]],
  },
  {
    title: "Shadow Circuit", year: 2026, genres: [28, 80, 53], rating: 6.7, runtime: 113, director: "Daniel Cho",
    tagline: "Race the city. Rob the system.", trailer: "mN0zPOpADL4",
    overview: "Underground street racers in Seoul are recruited for a heist that requires driving through a bank's automated vault tunnel at 200 km/h.",
    lang: "ko", dubs: ["en", "hi", "es", "ja"], subs: ["en", "es", "hi"],
    cast: [["Park Ji-hoon", "Min"], ["Kim Seo-yeon", "Hana"], ["Lee Dong-wook", "Director Kang"]],
  },
  {
    title: "Letters to Lisbon", year: 2021, genres: [10749, 18], rating: 7.4, runtime: 107, director: "Beatriz Lima",
    tagline: "Love, postmarked.", trailer: "WhWc3b3KhnY",
    overview: "A postal clerk starts answering undeliverable love letters herself — and falls for the one person whose replies she can't trace.",
    lang: "es", dubs: ["en", "es", "bn"], subs: ["en", "es", "ar"],
    cast: [["Inês Carvalho", "Rita"], ["Miguel Santos", "Tomás"]],
  },
];

function seedToMovie(seed: Seed, index: number): Movie {
  const id = MOCK_ID_BASE + index + 1;
  return {
    id,
    title: seed.title,
    overview: seed.overview,
    posterUrl: null,
    backdropUrl: null,
    releaseDate: `${seed.year}-0${(index % 9) + 1}-1${index % 9}`,
    year: seed.year,
    rating: seed.rating,
    voteCount: 800 + ((index * 977) % 9000),
    genreIds: seed.genres,
    originalLanguage: seed.lang ?? "en",
    popularity: 100 - index * 2.7 + ((index * 37) % 23),
    dubs: seed.dubs,
    subtitles: seed.subs,
  };
}

export const MOCK_MOVIES: Movie[] = SEEDS.map(seedToMovie);

export function isMockId(id: number): boolean {
  return id > MOCK_ID_BASE && id <= MOCK_ID_BASE + SEEDS.length;
}

export function getMockDetails(id: number): MovieDetails | null {
  const index = id - MOCK_ID_BASE - 1;
  const seed = SEEDS[index];
  if (!seed) return null;
  const movie = MOCK_MOVIES[index];
  const cast: CastMember[] = seed.cast.map(([name, character], i) => ({
    id: id * 10 + i,
    name,
    character,
    profileUrl: null,
  }));
  const recommendations = MOCK_MOVIES.filter(
    (m) => m.id !== id && m.genreIds.some((g) => movie.genreIds.includes(g)),
  ).slice(0, 12);
  return {
    ...movie,
    tagline: seed.tagline,
    runtime: seed.runtime,
    genres: GENRES.filter((g) => seed.genres.includes(g.id)),
    cast,
    director: seed.director,
    trailerKey: seed.trailer,
    recommendations,
  };
}

const byPopularity = (a: Movie, b: Movie) => b.popularity - a.popularity;
const byRating = (a: Movie, b: Movie) => b.rating - a.rating;

export const mock = {
  trending: () => [...MOCK_MOVIES].sort(byPopularity).slice(0, 16),
  topRated: () => [...MOCK_MOVIES].sort(byRating).slice(0, 16),
  popular: () =>
    [...MOCK_MOVIES].sort((a, b) => b.voteCount - a.voteCount).slice(0, 16),
  byGenre: (genreId: number) =>
    MOCK_MOVIES.filter((m) => m.genreIds.includes(genreId)).sort(byPopularity),
  search: (query: string) => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return MOCK_MOVIES.filter(
      (m) => m.title.toLowerCase().includes(q) || m.overview.toLowerCase().includes(q),
    );
  },
};
