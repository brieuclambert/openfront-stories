/**
 * Story mode content: campaigns, their missions, briefings and objectives.
 *
 * Pure data, shared by the campaign menu (homepage) and the in-game mission
 * panel. A mission plays on a stock map with a fixed cast: the player takes
 * the place of one of the map's nations (`player`), and the story's other
 * nations (`nations`) play on fixed sides (GameConfig.story).
 */

import {
  Difficulty,
  GameMapType,
  UnitType,
} from "@openfront/engine-api/game/GameTypes";
import type { StoryNation } from "@openfront/engine-api/Schemas";

/** A side, by its engine team (a ColoredTeams name, so it has a colour). */
export type StorySide = "Blue" | "Red" | "Yellow" | "Green";

export type MissionObjective =
  /** Every nation named (by the name it plays under) is eliminated. */
  | { kind: "eliminate"; targets: string[] }
  /** The player is still alive after this many minutes of play. */
  | { kind: "survive"; minutes: number }
  /** The player's side holds at least this share (%) of the land. */
  | { kind: "territory"; percent: number };

export interface StoryMission {
  id: string;
  title: string;
  /** In-world date, e.g. "Été 1940". */
  date: string;
  location: string;
  /** Briefing paragraphs. */
  briefing: string[];
  /** Shown on victory. */
  debrief: string;
  map: GameMapType;
  /** The manifest nation the player replaces, and where they land. */
  player: { nation: string; displayName: string; spawn: [number, number] };
  humanTeam: StorySide;
  sides: Partial<Record<StorySide, string>>;
  nations: (StoryNation & { team: StorySide })[];
  difficulty: Difficulty;
  objectives: MissionObjective[];
  xp: number;
  /** Awarded on the first victory. */
  medal?: { id: string; name: string; icon: string };
  disabledUnits: UnitType[];
  startingGold?: number;
}

export interface StoryCampaign {
  id: string;
  title: string;
  period: string;
  /** Emoji used as the campaign's emblem. */
  emblem: string;
  summary: string;
  missions: StoryMission[];
}

const NO_NUKES: UnitType[] = [
  UnitType.AtomBomb,
  UnitType.HydrogenBomb,
  UnitType.MIRV,
  UnitType.MissileSilo,
  UnitType.SAMLauncher,
];

const WW2_SIDES = { Blue: "Alliés", Red: "Axe", Yellow: "Neutres" };

// The occupied West, as most WW2 missions have it.
const OCCUPIED_WEST: (StoryNation & { team: StorySide })[] = [
  { name: "Germany", displayName: "Reich allemand", team: "Red" },
  { name: "Austria", displayName: "Ostmark", team: "Red" },
  { name: "Czechia", displayName: "Protectorat de Bohême", team: "Red" },
  { name: "Netherlands", displayName: "Pays-Bas occupés", team: "Red" },
  { name: "Belgium", displayName: "Belgique occupée", team: "Red" },
  { name: "Denmark", displayName: "Danemark occupé", team: "Red" },
  { name: "Norway", displayName: "Norvège occupée", team: "Red" },
];

const WW2_NEUTRALS: (StoryNation & { team: StorySide })[] = [
  { name: "Spain", displayName: "Espagne franquiste", team: "Yellow" },
  { name: "Portugal", team: "Yellow" },
  { name: "Switzerland", displayName: "Suisse", team: "Yellow" },
  { name: "Sweden", displayName: "Suède", team: "Yellow" },
  { name: "Türkiye", displayName: "Turquie", team: "Yellow" },
];

const ww2: StoryCampaign = {
  id: "ww2",
  title: "Seconde Guerre mondiale",
  period: "1940 – 1945",
  emblem: "🎖️",
  summary:
    "De la Bataille d'Angleterre à la chute de Berlin : cinq années de guerre en Europe et en Afrique du Nord, aux côtés des Alliés contre l'Axe.",
  missions: [
    {
      id: "ww2-1-britain",
      title: "L'heure la plus sombre",
      date: "Été 1940",
      location: "Îles Britanniques",
      briefing: [
        "La France est tombée. Le corps expéditionnaire a été évacué de Dunkerque de justesse, sans son matériel. Le Royaume-Uni se retrouve seul face au Reich.",
        "Vous êtes un jeune officier d'état-major, affecté au commandement de la défense de l'île. De l'autre côté de la Manche, la Luftwaffe et la Kriegsmarine se massent pour préparer l'opération Seelöwe.",
        "Tenez. Fortifiez les côtes, construisez des ports et une flotte. Chaque minute gagnée rapproche le jour où l'Amérique entrera en guerre.",
      ],
      debrief:
        "L'invasion n'a pas eu lieu. « Jamais dans l'histoire des conflits humains, tant de gens n'ont dû autant à si peu. » Votre nom circule désormais à Whitehall.",
      map: GameMapType.Europe,
      player: {
        nation: "England",
        displayName: "Royaume-Uni",
        spawn: [962, 780],
      },
      humanTeam: "Blue",
      sides: WW2_SIDES,
      nations: [
        { name: "Scotland", displayName: "Écosse", team: "Blue" },
        { name: "Wales", displayName: "Pays de Galles", team: "Blue" },
        { name: "Northern Ireland", displayName: "Ulster", team: "Blue" },
        { name: "Iceland", displayName: "Islande (garnison)", team: "Blue" },
        ...OCCUPIED_WEST,
        { name: "France", displayName: "France occupée", team: "Red" },
        { name: "Italy", displayName: "Italie fasciste", team: "Red" },
        { name: "Ireland", displayName: "Irlande", team: "Yellow" },
        ...WW2_NEUTRALS,
      ],
      difficulty: Difficulty.Medium,
      objectives: [
        { kind: "survive", minutes: 12 },
        { kind: "territory", percent: 8 },
      ],
      xp: 150,
      medal: { id: "battle-of-britain", name: "Croix de la Bataille d'Angleterre", icon: "🛩️" },
      disabledUnits: NO_NUKES,
    },
    {
      id: "ww2-2-torch",
      title: "Opération Torch",
      date: "Novembre 1942",
      location: "Afrique du Nord",
      briefing: [
        "Les États-Unis sont entrés en guerre. Première grande opération anglo-américaine : débarquer au Maroc et en Algérie, puis prendre en tenaille l'Afrika Korps de Rommel, déjà repoussé à El Alamein par la 8e Armée.",
        "Promu capitaine, vous êtes détaché comme officier de liaison auprès du corps expéditionnaire. Après trois jours de combats, l'armée d'Afrique de Vichy se rallie aux Alliés : à Alger, l'amiral Darlan a signé le cessez-le-feu. Mais l'Axe a déjà fait débarquer ses troupes en Tunisie.",
        "Avec l'armée d'Afrique ralliée et la 8e Armée qui arrive d'Égypte, prenez l'Axe en tenaille : écrasez la tête de pont de Tunisie et l'Afrika Korps.",
      ],
      debrief:
        "Tunis est tombée. 250 000 soldats de l'Axe se rendent. L'Afrique est libérée, et la route de l'Italie est ouverte.",
      map: GameMapType.Europe,
      player: {
        nation: "Morocco",
        displayName: "Corps expéditionnaire allié",
        spawn: [769, 1535],
      },
      humanTeam: "Blue",
      sides: WW2_SIDES,
      nations: [
        { name: "England", displayName: "Royaume-Uni", team: "Blue" },
        { name: "Scotland", displayName: "Écosse", team: "Blue" },
        { name: "Egypt", displayName: "8e Armée britannique", team: "Blue" },
        { name: "Israel", displayName: "Palestine mandataire", team: "Blue" },
        { name: "Algeria", displayName: "Armée d'Afrique (ralliée)", team: "Blue" },
        { name: "Tunisia", displayName: "Tunisie (Axe)", team: "Red" },
        { name: "Libya", displayName: "Afrika Korps", team: "Red" },
        { name: "Italy", displayName: "Italie fasciste", team: "Red" },
        { name: "France", displayName: "France de Vichy", team: "Red" },
        ...OCCUPIED_WEST,
        ...WW2_NEUTRALS,
      ],
      difficulty: Difficulty.Medium,
      objectives: [
        {
          kind: "eliminate",
          targets: ["Tunisie (Axe)", "Afrika Korps"],
        },
      ],
      xp: 250,
      medal: { id: "torch", name: "Étoile d'Afrique", icon: "⭐" },
      disabledUnits: NO_NUKES,
    },
    {
      id: "ww2-3-stalingrad",
      title: "Pas un pas en arrière",
      date: "Hiver 1942",
      location: "Front de l'Est",
      briefing: [
        "Mission d'observation auprès de l'Armée rouge. Le Reich a lancé l'opération Barbarossa : l'Ukraine, la Biélorussie et les pays baltes sont occupés, et la Wehrmacht est aux portes de Stalingrad.",
        "Les flancs de l'offensive allemande sont tenus par les armées roumaines, hongroises et italiennes, moins bien équipées. C'est là que le haut commandement soviétique veut frapper : opération Uranus.",
        "Tenez le front, puis brisez les flancs de l'Axe.",
      ],
      debrief:
        "La 6e Armée allemande est encerclée et capitule. Pour la première fois, la Wehrmacht recule pour de bon. Le vent de la guerre a tourné.",
      map: GameMapType.Europe,
      player: {
        nation: "Russia",
        displayName: "Union soviétique",
        spawn: [2591, 610],
      },
      humanTeam: "Blue",
      sides: WW2_SIDES,
      nations: [
        { name: "Kazakhstan", displayName: "RSS kazakhe", team: "Blue" },
        { name: "Georgia", displayName: "RSS de Géorgie", team: "Blue" },
        { name: "England", displayName: "Royaume-Uni", team: "Blue" },
        { name: "Iraq", displayName: "Irak (britannique)", team: "Blue" },
        { name: "Ukraine", displayName: "Ukraine occupée", team: "Red" },
        { name: "Belarus", displayName: "Biélorussie occupée", team: "Red" },
        { name: "Lithuania", displayName: "Lituanie occupée", team: "Red" },
        { name: "Latvia", displayName: "Lettonie occupée", team: "Red" },
        { name: "Estonia", displayName: "Estonie occupée", team: "Red" },
        { name: "Romania", displayName: "Roumanie", team: "Red" },
        { name: "Hungary", displayName: "Hongrie", team: "Red" },
        { name: "Finland", displayName: "Finlande", team: "Red" },
        { name: "Poland", displayName: "Gouvernement général", team: "Red" },
        { name: "Italy", displayName: "Italie fasciste", team: "Red" },
        { name: "Bulgaria", displayName: "Bulgarie", team: "Red" },
        ...OCCUPIED_WEST,
        { name: "Türkiye", displayName: "Turquie", team: "Yellow" },
        { name: "Sweden", displayName: "Suède", team: "Yellow" },
      ],
      difficulty: Difficulty.Medium,
      objectives: [
        { kind: "survive", minutes: 10 },
        { kind: "eliminate", targets: ["Roumanie", "Ukraine occupée"] },
      ],
      xp: 350,
      medal: { id: "stalingrad", name: "Médaille de la défense de Stalingrad", icon: "🛡️" },
      disabledUnits: NO_NUKES,
    },
    {
      id: "ww2-4-overlord",
      title: "Jour J",
      date: "6 juin 1944",
      location: "Normandie",
      briefing: [
        "Opération Overlord. La plus grande opération amphibie de l'histoire : 5 000 navires, 150 000 hommes. Vous êtes désormais commandant, au sein de l'état-major du SHAEF.",
        "Le mur de l'Atlantique protège la France occupée. Il faut traverser la Manche, établir une tête de pont et libérer la France et la Belgique avant que le Reich ne puisse réagir.",
        "À l'Est, l'Armée rouge lance au même moment l'opération Bagration. L'étau se resserre.",
      ],
      debrief:
        "Paris est libérée le 25 août, Bruxelles le 3 septembre. Les cloches sonnent dans toute l'Europe de l'Ouest. Il reste à franchir le Rhin.",
      map: GameMapType.Europe,
      player: {
        nation: "England",
        displayName: "Forces alliées (SHAEF)",
        spawn: [962, 780],
      },
      humanTeam: "Blue",
      sides: WW2_SIDES,
      nations: [
        { name: "Scotland", displayName: "Écosse", team: "Blue" },
        { name: "Wales", displayName: "Pays de Galles", team: "Blue" },
        { name: "Northern Ireland", displayName: "Ulster", team: "Blue" },
        { name: "Russia", displayName: "Union soviétique", team: "Blue" },
        { name: "Algeria", displayName: "France libre", team: "Blue" },
        { name: "Morocco", displayName: "Maroc (allié)", team: "Blue" },
        { name: "France", displayName: "France occupée", team: "Red" },
        { name: "Italy", displayName: "République sociale italienne", team: "Red" },
        { name: "Hungary", displayName: "Hongrie", team: "Red" },
        ...OCCUPIED_WEST,
        ...WW2_NEUTRALS,
      ],
      difficulty: Difficulty.Hard,
      objectives: [
        {
          kind: "eliminate",
          targets: ["France occupée", "Belgique occupée", "Pays-Bas occupés"],
        },
      ],
      xp: 450,
      medal: { id: "overlord", name: "Croix de guerre (palme)", icon: "⚜️" },
      disabledUnits: NO_NUKES,
    },
    {
      id: "ww2-5-berlin",
      title: "La chute du Reich",
      date: "Avril 1945",
      location: "Allemagne",
      briefing: [
        "Le Rhin est franchi. À l'Est, les fronts soviétiques sont sur l'Oder. Vous voilà colonel, à la tête des forces polonaises libres qui avancent aux côtés de l'Armée rouge.",
        "Le Reich jette ses dernières forces dans la bataille : Volkssturm, Jeunesses hitlériennes, divisions décimées. Mais Berlin reste une forteresse.",
        "Écrasez le Reich allemand et l'Ostmark. Mettez fin à la guerre en Europe.",
      ],
      debrief:
        "8 mai 1945. L'Allemagne capitule sans condition. La guerre en Europe est terminée. Vous rentrez avec vos hommes, mais le monde qui s'annonce est déjà coupé en deux.",
      map: GameMapType.Europe,
      player: {
        nation: "Poland",
        displayName: "Armée polonaise",
        spawn: [1751, 772],
      },
      humanTeam: "Blue",
      sides: WW2_SIDES,
      nations: [
        { name: "Russia", displayName: "Union soviétique", team: "Blue" },
        { name: "Belarus", displayName: "1er Front biélorusse", team: "Blue" },
        { name: "Ukraine", displayName: "1er Front ukrainien", team: "Blue" },
        { name: "England", displayName: "Royaume-Uni", team: "Blue" },
        { name: "France", displayName: "France libérée", team: "Blue" },
        { name: "Belgium", displayName: "Belgique libérée", team: "Blue" },
        { name: "Italy", displayName: "Italie (cobelligérante)", team: "Blue" },
        { name: "Germany", displayName: "Reich allemand", team: "Red" },
        { name: "Austria", displayName: "Ostmark", team: "Red" },
        { name: "Czechia", displayName: "Protectorat de Bohême", team: "Red" },
        { name: "Hungary", displayName: "Hongrie (Croix fléchées)", team: "Red" },
        { name: "Denmark", displayName: "Danemark occupé", team: "Red" },
        { name: "Netherlands", displayName: "Pays-Bas occupés", team: "Red" },
        { name: "Norway", displayName: "Norvège occupée", team: "Red" },
        ...WW2_NEUTRALS,
      ],
      difficulty: Difficulty.Hard,
      objectives: [
        { kind: "eliminate", targets: ["Reich allemand", "Ostmark"] },
      ],
      xp: 600,
      medal: { id: "berlin", name: "Médaille de la Victoire", icon: "🏅" },
      disabledUnits: NO_NUKES,
    },
  ],
};

const KOREA_SIDES = { Blue: "ONU / Corée du Sud", Red: "Corée du Nord / Chine" };

const korea: StoryCampaign = {
  id: "korea",
  title: "Guerre de Corée",
  period: "1950 – 1953",
  emblem: "🏔️",
  summary:
    "Cinq ans après la victoire, la guerre froide devient brûlante. Sous le drapeau de l'ONU, défendez la Corée du Sud face à l'invasion du Nord, puis à l'intervention chinoise.",
  missions: [
    {
      id: "korea-1-pusan",
      title: "Le périmètre de Pusan",
      date: "Août 1950",
      location: "Sud-Est de la Corée",
      briefing: [
        "Le 25 juin 1950, l'armée nord-coréenne a franchi le 38e parallèle. Séoul est tombée en trois jours. Les forces sud-coréennes et les premières unités américaines ont été repoussées jusqu'au port de Pusan.",
        "Vous êtes envoyé comme officier de liaison de l'ONU. Tout se joue sur un petit carré de terre autour de Pusan : si le périmètre cède, la Corée est perdue.",
        "Tenez le périmètre en attendant les renforts venus du Japon.",
      ],
      debrief:
        "Le périmètre a tenu. L'armée nord-coréenne s'est épuisée contre vos lignes. MacArthur prépare désormais un coup audacieux.",
      map: GameMapType.Korea,
      player: {
        nation: "Busan",
        displayName: "Périmètre de Pusan",
        spawn: [1242, 2556],
      },
      humanTeam: "Blue",
      sides: KOREA_SIDES,
      nations: [
        { name: "Ulsan", displayName: "Ulsan (ROK)", team: "Blue" },
        { name: "Daegu", displayName: "Taegu (ROK)", team: "Blue" },
        { name: "Fukuoka", displayName: "Bases US au Japon", team: "Blue" },
        { name: "Tsushima Island", displayName: "Tsushima", team: "Blue" },
        { name: "Seoul", displayName: "Séoul (occupée)", team: "Red" },
        { name: "Daejeon", displayName: "Daejeon (APC)", team: "Red" },
        { name: "Gwangju", displayName: "Gwangju (APC)", team: "Red" },
        { name: "South Jeolla", displayName: "Jeolla du Sud (APC)", team: "Red" },
        { name: "North Jeolla", displayName: "Jeolla du Nord (APC)", team: "Red" },
        { name: "South Gyeongsang", displayName: "4e division (APC)", team: "Red" },
        { name: "North Gyeongsang", displayName: "Gyeongsang du Nord (APC)", team: "Red" },
        { name: "North Chungcheong", displayName: "Chungcheong (APC)", team: "Red" },
        { name: "Gangwon", displayName: "Gangwon (APC)", team: "Red" },
        { name: "Pyongyang", displayName: "Pyongyang", team: "Red" },
      ],
      difficulty: Difficulty.Medium,
      objectives: [
        { kind: "survive", minutes: 12 },
        { kind: "territory", percent: 14 },
      ],
      xp: 400,
      medal: { id: "pusan", name: "Médaille du service en Corée", icon: "🎗️" },
      disabledUnits: NO_NUKES,
    },
    {
      id: "korea-2-inchon",
      title: "Opération Chromite",
      date: "15 septembre 1950",
      location: "Inchon",
      briefing: [
        "Le pari de MacArthur : débarquer à Inchon, loin derrière les lignes ennemies, avec des marées de neuf mètres et une seule fenêtre de quelques heures.",
        "Vous accompagnez le Xe Corps. Si Séoul est reprise, toute l'armée nord-coréenne engagée au Sud sera coupée de ses arrières.",
        "Débarquez, reprenez Séoul et coupez la retraite ennemie à Kaesong.",
      ],
      debrief:
        "Séoul est libérée le 28 septembre. L'armée nord-coréenne s'effondre. À Washington, on parle déjà de pousser jusqu'au Yalu.",
      map: GameMapType.Korea,
      player: {
        nation: "Incheon",
        displayName: "Xe Corps (ONU)",
        spawn: [632, 1907],
      },
      humanTeam: "Blue",
      sides: KOREA_SIDES,
      nations: [
        { name: "Busan", displayName: "Pusan (8e Armée)", team: "Blue" },
        { name: "Ulsan", displayName: "Ulsan (ROK)", team: "Blue" },
        { name: "Daegu", displayName: "Taegu (ROK)", team: "Blue" },
        { name: "Jeju", displayName: "Jeju", team: "Blue" },
        { name: "Seoul", displayName: "Séoul (APC)", team: "Red" },
        { name: "Gyeonggi", displayName: "Gyeonggi (APC)", team: "Red" },
        { name: "Kaesong", displayName: "Kaesong", team: "Red" },
        { name: "Daejeon", displayName: "Daejeon (APC)", team: "Red" },
        { name: "Gangwon", displayName: "Gangwon (APC)", team: "Red" },
        { name: "Pyongyang", displayName: "Pyongyang", team: "Red" },
        { name: "South Hwanghae", displayName: "Hwanghae (APC)", team: "Red" },
        { name: "Kangwon", displayName: "Kangwon (APC)", team: "Red" },
      ],
      difficulty: Difficulty.Hard,
      objectives: [
        { kind: "eliminate", targets: ["Séoul (APC)", "Gyeonggi (APC)", "Kaesong"] },
      ],
      xp: 500,
      medal: { id: "inchon", name: "Citation présidentielle d'unité", icon: "🌊" },
      disabledUnits: NO_NUKES,
    },
    {
      id: "korea-3-chosin",
      title: "Le réservoir de Chosin",
      date: "Décembre 1950",
      location: "Nord-Est de la Corée",
      briefing: [
        "Les forces de l'ONU ont foncé vers le Yalu. Puis la Chine est intervenue : 300 000 « volontaires » ont traversé la frontière en silence et frappé de nuit, par -30 °C.",
        "Vous êtes encerclé avec la 1re division de Marines autour du réservoir de Chosin. Il faut tenir, puis percer jusqu'au port de Hungnam pour être évacué par la mer.",
        "Survivez. Chaque jour tenu sauve des milliers de vies.",
      ],
      debrief:
        "La retraite de Chosin entre dans la légende. 100 000 soldats et autant de réfugiés sont évacués de Hungnam. La guerre s'enlise autour du 38e parallèle, jusqu'à l'armistice de 1953.",
      map: GameMapType.Korea,
      player: {
        nation: "South Hamgyong",
        displayName: "1re division de Marines",
        spawn: [709, 1170],
      },
      humanTeam: "Blue",
      sides: KOREA_SIDES,
      nations: [
        { name: "Seoul", displayName: "Séoul (ONU)", team: "Blue" },
        { name: "Incheon", displayName: "Inchon (ONU)", team: "Blue" },
        { name: "Busan", displayName: "Pusan (8e Armée)", team: "Blue" },
        { name: "Pyongyang", displayName: "Pyongyang (ONU)", team: "Blue" },
        { name: "Chagang", displayName: "9e Groupe d'armées chinois", team: "Red" },
        { name: "Ryanggang", displayName: "20e Armée chinoise", team: "Red" },
        { name: "North Hamgyong", displayName: "27e Armée chinoise", team: "Red" },
        { name: "North Pyongan", displayName: "13e Groupe d'armées chinois", team: "Red" },
        { name: "South Pyongan", displayName: "38e Armée chinoise", team: "Red" },
        { name: "Kangwon", displayName: "Kangwon (APC)", team: "Red" },
      ],
      difficulty: Difficulty.Hard,
      objectives: [{ kind: "survive", minutes: 14 }],
      xp: 650,
      medal: { id: "chosin", name: "Les « Chosin Few »", icon: "❄️" },
      disabledUnits: NO_NUKES,
    },
  ],
};

const VIETNAM_SIDES = {
  Blue: "États-Unis / Sud-Vietnam",
  Red: "Nord-Vietnam / Viet Cong",
  Yellow: "Neutres",
};

const vietnam: StoryCampaign = {
  id: "vietnam",
  title: "Guerre du Vietnam",
  period: "1965 – 1972",
  emblem: "🚁",
  summary:
    "Quinze ans après la Corée, vous voilà conseiller militaire en Asie du Sud-Est. Une guerre sans front, dans la jungle et les rizières, que personne ne sait comment gagner.",
  missions: [
    {
      id: "vietnam-1-danang",
      title: "Les Marines à Da Nang",
      date: "Mars 1965",
      location: "Da Nang",
      briefing: [
        "Le 8 mars 1965, les premières unités de combat américaines débarquent à Da Nang. Officiellement, elles ne font que protéger la base aérienne.",
        "Colonel désormais, vous commandez le secteur. Le Viet Cong infiltre les campagnes, et le Nord-Vietnam envoie hommes et matériel par la piste Hô Chi Minh, à travers le Laos.",
        "Établissez la base, tenez le secteur et étendez la zone sous contrôle allié.",
      ],
      debrief:
        "La base de Da Nang est solidement tenue. Mais chaque village gagné le jour est perdu la nuit. Washington envoie toujours plus d'hommes.",
      map: GameMapType.Indochina,
      player: {
        nation: "Da Nang",
        displayName: "Marines US (Da Nang)",
        spawn: [1575, 1201],
      },
      humanTeam: "Blue",
      sides: VIETNAM_SIDES,
      nations: [
        { name: "Hue", displayName: "Hué (ARVN)", team: "Blue" },
        { name: "Ho Chi Minh City", displayName: "Saïgon (Sud-Vietnam)", team: "Blue" },
        { name: "Nha Trang", displayName: "Nha Trang (ARVN)", team: "Blue" },
        { name: "Bangkok", displayName: "Thaïlande (alliée)", team: "Blue" },
        { name: "Hanoi", displayName: "Hanoï (Nord-Vietnam)", team: "Red" },
        { name: "Vinh", displayName: "Vinh (APV)", team: "Red" },
        { name: "Savannakhet", displayName: "Piste Hô Chi Minh", team: "Red" },
        { name: "Pakse", displayName: "Viet Cong (plateaux)", team: "Red" },
        { name: "Siem Reap", displayName: "Cambodge", team: "Yellow" },
        { name: "Vientiane", displayName: "Laos", team: "Yellow" },
      ],
      difficulty: Difficulty.Medium,
      objectives: [
        { kind: "survive", minutes: 10 },
        { kind: "territory", percent: 9 },
      ],
      xp: 700,
      medal: { id: "danang", name: "Vietnam Service Medal", icon: "🎗️" },
      disabledUnits: NO_NUKES,
    },
    {
      id: "vietnam-2-tet",
      title: "L'offensive du Têt",
      date: "30 janvier 1968",
      location: "Hué et le Delta",
      briefing: [
        "Pendant la trêve du Nouvel An lunaire, le Viet Cong et l'armée nord-vietnamienne attaquent simultanément plus de cent villes du Sud. Même l'ambassade américaine à Saïgon est visée.",
        "Vous êtes à Hué, l'ancienne capitale impériale, quand la ville bascule. Dans le Delta, le Viet Cong s'est soulevé.",
        "Tenez Hué et écrasez le soulèvement du Delta.",
      ],
      debrief:
        "Militairement, l'offensive est un échec pour le Viet Cong, décimé. Politiquement, c'est l'inverse : à la télévision américaine, on ne croit plus à la victoire.",
      map: GameMapType.Indochina,
      player: {
        nation: "Hue",
        displayName: "Hué (ARVN / US)",
        spawn: [1434, 1069],
      },
      humanTeam: "Blue",
      sides: VIETNAM_SIDES,
      nations: [
        { name: "Da Nang", displayName: "Da Nang (Marines)", team: "Blue" },
        { name: "Ho Chi Minh City", displayName: "Saïgon (Sud-Vietnam)", team: "Blue" },
        { name: "Nha Trang", displayName: "Nha Trang (ARVN)", team: "Blue" },
        { name: "Bangkok", displayName: "Thaïlande (alliée)", team: "Blue" },
        { name: "Can Tho", displayName: "Viet Cong du Delta", team: "Red" },
        { name: "Vinh", displayName: "Vinh (APV)", team: "Red" },
        { name: "Hanoi", displayName: "Hanoï (Nord-Vietnam)", team: "Red" },
        { name: "Savannakhet", displayName: "Piste Hô Chi Minh", team: "Red" },
        { name: "Pakse", displayName: "Viet Cong (plateaux)", team: "Red" },
        { name: "Phnom Penh", displayName: "Sanctuaires (Cambodge)", team: "Red" },
      ],
      difficulty: Difficulty.Hard,
      objectives: [
        { kind: "survive", minutes: 8 },
        { kind: "eliminate", targets: ["Viet Cong du Delta"] },
      ],
      xp: 800,
      medal: { id: "tet", name: "Bronze Star", icon: "⭐" },
      disabledUnits: NO_NUKES,
    },
    {
      id: "vietnam-3-easter",
      title: "L'offensive de Pâques",
      date: "Printemps 1972",
      location: "Zone démilitarisée",
      briefing: [
        "Les troupes américaines rentrent au pays : c'est la « vietnamisation ». Hanoï en profite et lance une offensive conventionnelle massive, avec des chars, à travers la zone démilitarisée.",
        "Général de brigade, vous êtes l'un des derniers conseillers sur place. L'aviation américaine peut encore frapper, mais au sol l'ARVN est seule.",
        "Brisez l'offensive et frappez les bases de départ de Vinh et de la piste.",
      ],
      debrief:
        "L'offensive est brisée. Mais l'armistice de Paris, en 1973, laisse le Sud seul. Saïgon tombera en 1975. Vous prenez votre retraite avec plus de questions que de réponses. Votre carrière, elle, est terminée… pour l'instant.",
      map: GameMapType.Indochina,
      player: {
        nation: "Hue",
        displayName: "1re division ARVN",
        spawn: [1434, 1069],
      },
      humanTeam: "Blue",
      sides: VIETNAM_SIDES,
      nations: [
        { name: "Da Nang", displayName: "Da Nang (ARVN)", team: "Blue" },
        { name: "Ho Chi Minh City", displayName: "Saïgon (Sud-Vietnam)", team: "Blue" },
        { name: "Nha Trang", displayName: "Nha Trang (ARVN)", team: "Blue" },
        { name: "Can Tho", displayName: "Delta (ARVN)", team: "Blue" },
        { name: "Vinh", displayName: "Vinh (APV)", team: "Red" },
        { name: "Hanoi", displayName: "Hanoï (Nord-Vietnam)", team: "Red" },
        { name: "Savannakhet", displayName: "Piste Hô Chi Minh", team: "Red" },
        { name: "Luang Prabang", displayName: "Pathet Lao", team: "Red" },
        { name: "Pakse", displayName: "Viet Cong (plateaux)", team: "Red" },
        { name: "Phnom Penh", displayName: "Sanctuaires (Cambodge)", team: "Red" },
      ],
      difficulty: Difficulty.Hard,
      objectives: [
        { kind: "eliminate", targets: ["Vinh (APV)", "Piste Hô Chi Minh"] },
      ],
      xp: 1000,
      medal: { id: "easter", name: "Distinguished Service Medal", icon: "🦅" },
      disabledUnits: NO_NUKES,
    },
  ],
};

// Squad operations: scenarios made for two players on voice, with no roles
// handed out: the pair settles who does what.
const SQUAD_SIDES = { Blue: "Escouade", Red: "Coalition ennemie" };

const squad: StoryCampaign = {
  id: "squad",
  title: "Opérations d'escouade",
  period: "À deux",
  emblem: "👥",
  summary:
    "Des scénarios pensés pour deux joueurs en vocal : un pays, deux commandants, une coalition entière en face. Défendre, percer, survivre : à vous de vous répartir le travail.",
  missions: [
    {
      id: "squad-1-hold",
      title: "Tenir la ligne",
      date: "Défensif",
      location: "France",
      briefing: [
        "Une coalition a déclaré la guerre à la France. Les armées voisines se massent sur toutes les frontières à la fois : Manche, Rhin, Alpes et Pyrénées.",
        "Vous êtes deux à commander. Il y a trop de fronts pour un seul : parlez-vous, décidez qui tient quoi, qui construit et qui envoie des renforts.",
        "Tenez quinze minutes sans perdre le pays. Le temps joue pour vous : chaque minute de résistance use l'ennemi.",
      ],
      debrief:
        "La ligne a tenu. La coalition s'est épuisée sur vos défenses. Le prochain front vous attend.",
      map: GameMapType.Europe,
      player: { nation: "France", displayName: "France", spawn: [1087, 983] },
      humanTeam: "Blue",
      sides: SQUAD_SIDES,
      nations: [
        { name: "Germany", displayName: "Allemagne", team: "Red" },
        { name: "Belgium", displayName: "Belgique", team: "Red" },
        { name: "Netherlands", displayName: "Pays-Bas", team: "Red" },
        { name: "Switzerland", displayName: "Suisse", team: "Red" },
        { name: "Italy", displayName: "Italie", team: "Red" },
        { name: "Spain", displayName: "Espagne", team: "Red" },
        { name: "England", displayName: "Angleterre", team: "Red" },
        { name: "Andorra", displayName: "Andorre", team: "Red" },
        { name: "Monaco", team: "Red" },
      ],
      difficulty: Difficulty.Medium,
      objectives: [
        { kind: "survive", minutes: 15 },
        { kind: "territory", percent: 5 },
      ],
      xp: 200,
      medal: { id: "squad-hold", name: "Insigne de la Ligne", icon: "🛡️" },
      disabledUnits: NO_NUKES,
    },
    {
      id: "squad-2-breakthrough",
      title: "La Percée",
      date: "Offensif",
      location: "Europe centrale",
      briefing: [
        "La Pologne est prise en étau entre deux puissances. Attendre, c'est mourir : il faut frapper la première.",
        "Deux cibles : l'Allemagne à l'ouest et la Tchéquie au sud. Les attaquer en même temps ou l'une après l'autre ? C'est à vous de voir.",
        "Éliminez-les toutes les deux pour briser l'encerclement.",
      ],
      debrief:
        "L'étau est brisé. Deux puissances sont tombées sous vos coups conjugués.",
      map: GameMapType.Europe,
      player: { nation: "Poland", displayName: "Pologne", spawn: [1751, 772] },
      humanTeam: "Blue",
      sides: SQUAD_SIDES,
      nations: [
        { name: "Germany", displayName: "Allemagne", team: "Red" },
        { name: "Czechia", displayName: "Tchéquie", team: "Red" },
        { name: "Austria", displayName: "Autriche", team: "Red" },
        { name: "Slovakia", displayName: "Slovaquie", team: "Red" },
        { name: "Lithuania", displayName: "Lituanie", team: "Red" },
        { name: "Denmark", displayName: "Danemark", team: "Red" },
      ],
      difficulty: Difficulty.Medium,
      objectives: [{ kind: "eliminate", targets: ["Allemagne", "Tchéquie"] }],
      xp: 250,
      medal: { id: "squad-breakthrough", name: "Croix de la Percée", icon: "⚔️" },
      disabledUnits: NO_NUKES,
    },
    {
      id: "squad-3-surrounded",
      title: "Encerclés",
      date: "Survie",
      location: "Alpes",
      briefing: [
        "Toute l'Europe s'est liguée contre un petit pays de montagnes. Il n'y a nulle part où reculer.",
        "Vingt minutes. Tenez vingt minutes face à tout un continent.",
        "Ce scénario est fait pour les escouades rodées : il ne pardonne pas un front oublié.",
      ],
      debrief:
        "Vingt minutes contre tout un continent. Les montagnes, et votre escouade, ont tenu.",
      map: GameMapType.Europe,
      player: {
        nation: "Switzerland",
        displayName: "Suisse",
        spawn: [1339, 997],
      },
      humanTeam: "Blue",
      sides: SQUAD_SIDES,
      nations: [
        { name: "France", team: "Red" },
        { name: "Germany", displayName: "Allemagne", team: "Red" },
        { name: "Italy", displayName: "Italie", team: "Red" },
        { name: "Austria", displayName: "Autriche", team: "Red" },
        { name: "Belgium", displayName: "Belgique", team: "Red" },
        { name: "Netherlands", displayName: "Pays-Bas", team: "Red" },
        { name: "Czechia", displayName: "Tchéquie", team: "Red" },
        { name: "Croatia", displayName: "Croatie", team: "Red" },
        { name: "Monaco", team: "Red" },
      ],
      difficulty: Difficulty.Hard,
      objectives: [{ kind: "survive", minutes: 20 }],
      xp: 400,
      medal: { id: "squad-surrounded", name: "Edelweiss d'escouade", icon: "🏔️" },
      disabledUnits: NO_NUKES,
    },
  ],
};

export const CAMPAIGNS: StoryCampaign[] = [squad, ww2, korea, vietnam];

export function findMission(
  id: string,
): { campaign: StoryCampaign; mission: StoryMission; index: number } | null {
  for (const campaign of CAMPAIGNS) {
    const index = campaign.missions.findIndex((m) => m.id === id);
    if (index >= 0) {
      return { campaign, mission: campaign.missions[index], index };
    }
  }
  return null;
}

export function objectiveLabel(o: MissionObjective): string {
  switch (o.kind) {
    case "eliminate":
      return `Éliminer : ${o.targets.join(", ")}`;
    case "survive":
      return `Tenir ${o.minutes} minutes`;
    case "territory":
      return `Contrôler ${o.percent} % des terres avec votre camp`;
  }
}

export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  [Difficulty.Easy]: "Recrue",
  [Difficulty.Medium]: "Vétéran",
  [Difficulty.Hard]: "Élite",
  [Difficulty.Impossible]: "Légende",
};
