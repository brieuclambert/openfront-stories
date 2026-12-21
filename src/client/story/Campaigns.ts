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
  /** Scales the difficulty's militias (tribes), for smaller theatres. */
  militias?: number;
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
      map: GameMapType.Britannia,
      player: {
        nation: "Hampshire",
        displayName: "Royaume-Uni (Sud)",
        spawn: [1148, 1820],
      },
      humanTeam: "Blue",
      sides: WW2_SIDES,
      nations: [
        { name: "Devon", displayName: "Cornouailles et Devon", team: "Blue" },
        { name: "Suffolk", displayName: "East Anglia", team: "Blue" },
        { name: "Lincolnshire", team: "Blue" },
        { name: "North Yorkshire", displayName: "Yorkshire", team: "Blue" },
        { name: "Powys", displayName: "Pays de Galles", team: "Blue" },
        { name: "Perthshire and Kinross", displayName: "Écosse", team: "Blue" },
        { name: "Pas-de-Calais", displayName: "Luftwaffe (Pas-de-Calais)", team: "Red" },
      ],
      militias: 0.5,
      difficulty: Difficulty.Medium,
      objectives: [
        { kind: "survive", minutes: 12 },
        { kind: "territory", percent: 20 },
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
      map: GameMapType.Mena,
      player: {
        nation: "Morocco",
        displayName: "Corps expéditionnaire allié",
        spawn: [142, 348],
      },
      humanTeam: "Blue",
      sides: WW2_SIDES,
      nations: [
        { name: "Algeria", displayName: "Armée d'Afrique (ralliée)", team: "Blue" },
        { name: "Egypt", displayName: "8e Armée britannique", team: "Blue" },
        { name: "Israel", displayName: "Palestine mandataire", team: "Blue" },
        { name: "Tunisia", displayName: "Tunisie (Axe)", team: "Red" },
        { name: "Libyan Arab Jamahiriya", displayName: "Afrika Korps", team: "Red" },
        { name: "Italy", displayName: "Italie fasciste", team: "Red" },
      ],
      militias: 0.5,
      difficulty: Difficulty.Medium,
      objectives: [
        { kind: "eliminate", targets: ["Tunisie (Axe)", "Afrika Korps"] },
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
      map: GameMapType.BetweenTwoSeas,
      player: {
        nation: "Russian Federation",
        displayName: "Union soviétique",
        spawn: [980, 24],
      },
      humanTeam: "Blue",
      sides: WW2_SIDES,
      nations: [
        { name: "Georgia", displayName: "RSS de Géorgie", team: "Blue" },
        { name: "Republic of Armenia", displayName: "RSS d'Arménie", team: "Blue" },
        { name: "Republic of Azerbaijan", displayName: "RSS d'Azerbaïdjan", team: "Blue" },
        { name: "Kazakhstan", displayName: "RSS kazakhe", team: "Blue" },
        { name: "Ukraine", displayName: "Ukraine occupée", team: "Red" },
        { name: "Romania", displayName: "Roumanie", team: "Red" },
        { name: "Moldova", displayName: "Bessarabie (roumaine)", team: "Red" },
        { name: "Bulgaria", displayName: "Bulgarie", team: "Red" },
      ],
      militias: 0.5,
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
        "Le mur de l'Atlantique protège la France occupée. Vous avez pris pied sur les plages de Normandie. Élargissez la tête de pont et battez les 7e et 15e armées allemandes : la route de Paris passe par elles.",
        "À l'Est, l'Armée rouge lance au même moment l'opération Bagration. L'étau se resserre.",
      ],
      debrief:
        "La poche de Falaise se referme sur les débris de deux armées allemandes. La Normandie est libre, et la route de Paris est ouverte.",
      map: GameMapType.France,
      player: {
        nation: "Basse-Normandie",
        displayName: "Forces alliées (SHAEF)",
        spawn: [684, 621],
      },
      humanTeam: "Blue",
      sides: WW2_SIDES,
      nations: [
        { name: "Brittany", displayName: "FFI de Bretagne", team: "Blue" },
        { name: "Haute-Normandie", displayName: "15e Armée allemande", team: "Red" },
        { name: "Pays de la Loire", displayName: "7e Armée allemande", team: "Red" },
        { name: "Île-de-France", displayName: "Paris occupé", team: "Red" },
        { name: "Picardy", displayName: "Somme (Wehrmacht)", team: "Red" },
        { name: "Centre-Val de Loire", displayName: "Loire (Wehrmacht)", team: "Red" },
      ],
      militias: 0.5,
      difficulty: Difficulty.Medium,
      objectives: [
        {
          kind: "eliminate",
          targets: ["15e Armée allemande", "7e Armée allemande"],
        },
      ],
      xp: 450,
      medal: { id: "overlord", name: "Croix de guerre (palme)", icon: "⚜️" },
      disabledUnits: NO_NUKES,
    },
    {
      id: "ww2-paris",
      title: "Paris se soulève",
      date: "Août 1944",
      location: "Paris",
      briefing: [
        "19 août 1944. Les policiers parisiens se mettent en grève et occupent la Préfecture, les FFI prennent l'Hôtel de Ville, les barricades montent dans les rues. Paris s'est soulevée seule, avant l'arrivée des Alliés.",
        "Vous commandez les insurgés de l'Hôtel de Ville. Les munitions manquent. Von Choltitz tient la ville depuis l'hôtel Meurice, avec ses points d'appui : le Sénat, le Palais Bourbon, l'École militaire, l'Opéra, la caserne Prince-Eugène.",
        "Vous n'êtes pas seuls : la Préfecture tient l'île de la Cité, Rol-Tanguy commande depuis Denfert, les FTP tiennent Belleville, et la 2e DB de Leclerc entre par la porte d'Italie. Tenez, puis prenez le Meurice.",
      ],
      debrief:
        "25 août 1944 : les chars de Leclerc entrent dans Paris, von Choltitz signe la reddition. « Paris outragé ! Paris brisé ! Paris martyrisé ! mais Paris libéré ! » Bruxelles tombe le 3 septembre. Il reste à franchir le Rhin.",
      map: GameMapType.Paris,
      player: {
        nation: "Saint-Gervais",
        displayName: "FFI (Hôtel de Ville)",
        spawn: [1330, 720],
      },
      humanTeam: "Blue",
      sides: WW2_SIDES,
      nations: [
        { name: "Île de la Cité", displayName: "Préfecture de police (insurgée)", team: "Blue" },
        { name: "Petit-Montrouge", displayName: "PC Rol-Tanguy (Denfert)", team: "Blue" },
        { name: "Belleville", displayName: "FTP de Belleville", team: "Blue" },
        { name: "Maison-Blanche", displayName: "2e DB (Leclerc)", team: "Blue" },
        { name: "Bel-Air", displayName: "4e DI américaine", team: "Blue" },
        { name: "Saint-Germain-l'Auxerrois", displayName: "Hôtel Meurice (von Choltitz)", team: "Red" },
        { name: "Odéon", displayName: "Sénat (Wehrmacht)", team: "Red" },
        { name: "Invalides", displayName: "Palais Bourbon (Wehrmacht)", team: "Red" },
        { name: "École Militaire", displayName: "École militaire (Wehrmacht)", team: "Red" },
        { name: "Chaussée-d'Antin", displayName: "Kommandantur (Opéra)", team: "Red" },
        { name: "Hôpital Saint-Louis", displayName: "Caserne Prince-Eugène", team: "Red" },
        { name: "Batignolles", displayName: "Renforts allemands (Nord)", team: "Red" },
      ],
      militias: 0.5,
      difficulty: Difficulty.Medium,
      objectives: [
        { kind: "survive", minutes: 10 },
        { kind: "eliminate", targets: ["Hôtel Meurice (von Choltitz)"] },
      ],
      xp: 500,
      medal: { id: "paris", name: "Croix de la Libération", icon: "🗼" },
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
        "Prenez Berlin et écrasez le réduit alpin. Mettez fin à la guerre en Europe.",
      ],
      debrief:
        "8 mai 1945. L'Allemagne capitule sans condition. La guerre en Europe est terminée. Vous rentrez avec vos hommes, mais le monde qui s'annonce est déjà coupé en deux.",
      map: GameMapType.Germany,
      player: {
        nation: "Brandenburg",
        displayName: "1re Armée polonaise",
        spawn: [1254, 708],
      },
      humanTeam: "Blue",
      sides: WW2_SIDES,
      nations: [
        { name: "Mecklenburg-Vorpommern", displayName: "2e Front biélorusse", team: "Blue" },
        { name: "Saxony", displayName: "1er Front ukrainien", team: "Blue" },
        { name: "North Rhine-Westphalia", displayName: "Alliés occidentaux (Ruhr)", team: "Blue" },
        { name: "Hesse", displayName: "3e Armée US", team: "Blue" },
        { name: "Berlin", displayName: "Berlin (Reich)", team: "Red" },
        { name: "Bavaria", displayName: "Réduit alpin", team: "Red" },
        { name: "Saxony-Anhalt", displayName: "12e Armée (Wenck)", team: "Red" },
        { name: "Thuringia", displayName: "Wehrmacht (Thuringe)", team: "Red" },
        { name: "Hamburg", displayName: "Hambourg", team: "Red" },
      ],
      militias: 0.5,
      difficulty: Difficulty.Medium,
      objectives: [
        { kind: "eliminate", targets: ["Berlin (Reich)", "Réduit alpin"] },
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
      difficulty: Difficulty.Medium,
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
      difficulty: Difficulty.Medium,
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
        "Établissez la base, tenez le secteur et chassez le Viet Cong des hauts plateaux de Pleiku.",
      ],
      debrief:
        "La base de Da Nang est solidement tenue. Mais chaque village gagné le jour est perdu la nuit. Washington envoie toujours plus d'hommes.",
      map: GameMapType.Vietnam,
      player: {
        nation: "Da Nang",
        displayName: "Marines US (Da Nang)",
        spawn: [1633, 1983],
      },
      humanTeam: "Blue",
      sides: VIETNAM_SIDES,
      nations: [
        { name: "Hue", displayName: "Hué (ARVN)", team: "Blue" },
        { name: "Quang Ngai", displayName: "Quang Ngai (ARVN)", team: "Blue" },
        { name: "Khanh Hoa", displayName: "Nha Trang (ARVN)", team: "Blue" },
        { name: "Saigon", displayName: "Saïgon (Sud-Vietnam)", team: "Blue" },
        { name: "Quang Tri", displayName: "Zone démilitarisée (APV)", team: "Red" },
        { name: "Gia Lai", displayName: "Viet Cong (Pleiku)", team: "Red" },
        { name: "Dak Lak", displayName: "Viet Cong (plateaux)", team: "Red" },
        { name: "Ha Tinh", displayName: "Piste Hô Chi Minh", team: "Red" },
        { name: "Nghe An", displayName: "Vinh (APV)", team: "Red" },
        { name: "Ha Noi", displayName: "Hanoï (Nord-Vietnam)", team: "Red" },
      ],
      difficulty: Difficulty.Medium,
      objectives: [
        { kind: "survive", minutes: 10 },
        { kind: "eliminate", targets: ["Viet Cong (Pleiku)"] },
      ],
      xp: 700,
      medal: { id: "danang", name: "Vietnam Service Medal", icon: "🎗️" },
      disabledUnits: NO_NUKES,
    },
    {
      id: "vietnam-2-tet",
      title: "L'offensive du Têt",
      date: "30 janvier 1968",
      location: "Saïgon et le Delta",
      briefing: [
        "Pendant la trêve du Nouvel An lunaire, le Viet Cong et l'armée nord-vietnamienne attaquent simultanément plus de cent villes du Sud. Même l'ambassade américaine à Saïgon est visée.",
        "Vous êtes à Saïgon quand la ville bascule. Plus au nord, à Hué, l'ancienne capitale impériale, les Marines se battent rue par rue. Dans le Delta, le Viet Cong s'est soulevé.",
        "Tenez Saïgon et écrasez le soulèvement du Delta.",
      ],
      debrief:
        "Militairement, l'offensive est un échec pour le Viet Cong, décimé. Politiquement, c'est l'inverse : à la télévision américaine, on ne croit plus à la victoire.",
      map: GameMapType.Vietnam,
      player: {
        nation: "Saigon",
        displayName: "Saïgon (ARVN / US)",
        spawn: [1227, 3020],
      },
      humanTeam: "Blue",
      sides: VIETNAM_SIDES,
      nations: [
        { name: "Dong Nai", displayName: "Biên Hòa (US)", team: "Blue" },
        { name: "Khanh Hoa", displayName: "Nha Trang (ARVN)", team: "Blue" },
        { name: "Da Nang", displayName: "Da Nang (Marines)", team: "Blue" },
        { name: "Hue", displayName: "Hué (assiégée)", team: "Blue" },
        { name: "Can Tho", displayName: "Viet Cong du Delta", team: "Red" },
        { name: "Vinh Long", displayName: "Viet Cong (Mékong)", team: "Red" },
        { name: "Tay Ninh", displayName: "Viet Cong (Tây Ninh)", team: "Red" },
        { name: "Lam Dong", displayName: "Viet Cong (plateaux)", team: "Red" },
        { name: "Quang Tri", displayName: "Khe Sanh (APV)", team: "Red" },
        { name: "Ha Noi", displayName: "Hanoï (Nord-Vietnam)", team: "Red" },
      ],
      difficulty: Difficulty.Medium,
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
      location: "Quảng Trị",
      briefing: [
        "Les troupes américaines rentrent au pays : c'est la « vietnamisation ». Hanoï en profite et lance une offensive conventionnelle massive, avec des chars, à travers la zone démilitarisée.",
        "Général de brigade, vous êtes l'un des derniers conseillers sur place. L'aviation américaine peut encore frapper, mais au sol l'ARVN est seule.",
        "Vous êtes avec la 1re division, à Hué, face aux chars qui franchissent la zone démilitarisée. Tenez la ligne, puis frappez leurs bases de départ : la DMZ et la piste.",
      ],
      debrief:
        "L'offensive est brisée. Mais l'armistice de Paris, en 1973, laisse le Sud seul. Saïgon tombera en 1975. Vous prenez votre retraite avec plus de questions que de réponses. Votre carrière, elle, est terminée… pour l'instant.",
      map: GameMapType.Vietnam,
      player: {
        nation: "Hue",
        displayName: "1re division ARVN",
        spawn: [1547, 1822],
      },
      humanTeam: "Blue",
      sides: VIETNAM_SIDES,
      nations: [
        { name: "Da Nang", displayName: "Da Nang (ARVN)", team: "Blue" },
        { name: "Quang Ngai", displayName: "Quang Ngai (ARVN)", team: "Blue" },
        { name: "Gia Lai", displayName: "Pleiku (ARVN)", team: "Blue" },
        { name: "Saigon", displayName: "Saïgon (Sud-Vietnam)", team: "Blue" },
        { name: "Quang Tri", displayName: "Zone démilitarisée (APV)", team: "Red" },
        { name: "Ha Tinh", displayName: "Piste Hô Chi Minh", team: "Red" },
        { name: "Nghe An", displayName: "Vinh (APV)", team: "Red" },
        { name: "Thanh Hoa", displayName: "Thanh Hoa (APV)", team: "Red" },
        { name: "Dak Lak", displayName: "Divisions APV (plateaux)", team: "Red" },
        { name: "Ha Noi", displayName: "Hanoï (Nord-Vietnam)", team: "Red" },
      ],
      difficulty: Difficulty.Medium,
      objectives: [
        { kind: "eliminate", targets: ["Zone démilitarisée (APV)", "Piste Hô Chi Minh"] },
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
        "Le pays s'est soulevé contre Paris. Six armées marchent sur la capitale à la fois : du Nord, de l'Est, du Rhin, de l'Ouest, du Sud-Ouest et des Alpes.",
        "Vous êtes deux à commander. Il y a trop de fronts pour un seul : parlez-vous, décidez qui tient quoi, qui construit et qui envoie des renforts.",
        "Vous n'êtes pas seuls : des résistants loyalistes tiennent la Picardie, la Champagne, le Centre et la Bourgogne. Ils couvrent vos flancs, suivent vos offensives et vous envoient des renforts quand la capitale est attaquée.",
        "Tenez quinze minutes sans perdre la capitale. Le temps joue pour vous : chaque minute de résistance use l'ennemi.",
      ],
      debrief:
        "La ligne a tenu. La coalition s'est épuisée sur vos défenses. Le prochain front vous attend.",
      map: GameMapType.France,
      player: {
        nation: "Île-de-France",
        displayName: "France",
        spawn: [1284, 714],
      },
      humanTeam: "Blue",
      sides: SQUAD_SIDES,
      nations: [
        { name: "Picardy", displayName: "Résistance picarde", team: "Blue" },
        { name: "Champagne-Ardenne", displayName: "Résistance champenoise", team: "Blue" },
        { name: "Centre-Val de Loire", displayName: "Maquis du Centre", team: "Blue" },
        { name: "Burgundy", displayName: "Maquis de Bourgogne", team: "Blue" },
        { name: "Nord-Pas-de-Calais", displayName: "Armée du Nord", team: "Red" },
        { name: "Lorraine", displayName: "Armée de Lorraine", team: "Red" },
        { name: "Alsace", displayName: "Armée du Rhin", team: "Red" },
        { name: "Brittany", displayName: "Armée de l'Ouest", team: "Red" },
        { name: "Aquitaine", displayName: "Armée du Sud-Ouest", team: "Red" },
        { name: "Provence-Alpes-Côte d'Azur", displayName: "Armée des Alpes", team: "Red" },
      ],
      militias: 0.4,
      difficulty: Difficulty.Medium,
      objectives: [
        { kind: "survive", minutes: 15 },
        { kind: "territory", percent: 20 },
      ],
      xp: 200,
      medal: { id: "squad-hold", name: "Insigne de la Ligne", icon: "🛡️" },
      disabledUnits: NO_NUKES,
    },
    {
      id: "squad-2-breakthrough",
      title: "La Percée",
      date: "Offensif",
      location: "Benelux",
      briefing: [
        "Le petit Luxembourg est pris en étau par les plats pays coalisés. Attendre, c'est mourir : il faut frapper le premier.",
        "Deux cibles : la Flandre à l'ouest et la Hollande au nord. Les attaquer en même temps ou l'une après l'autre ? C'est à vous de voir.",
        "Éliminez-les toutes les deux pour briser l'encerclement.",
      ],
      debrief:
        "L'étau est brisé. Deux puissances sont tombées sous vos coups conjugués.",
      map: GameMapType.Benelux,
      player: {
        nation: "Luxembourg",
        displayName: "Luxembourg",
        spawn: [1052, 1173],
      },
      humanTeam: "Blue",
      sides: SQUAD_SIDES,
      nations: [
        { name: "Wallonia", displayName: "Wallonie", team: "Red" },
        { name: "Flanders", displayName: "Flandre", team: "Red" },
        { name: "North Brabant", displayName: "Brabant", team: "Red" },
        { name: "Netherlands", displayName: "Hollande", team: "Red" },
        { name: "Gelderland", displayName: "Gueldre", team: "Red" },
      ],
      militias: 0.4,
      difficulty: Difficulty.Medium,
      objectives: [
        { kind: "eliminate", targets: ["Flandre", "Hollande"] },
      ],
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
        "Tout l'arc alpin s'est ligué contre le Tessin, au cœur des montagnes. Il n'y a nulle part où reculer.",
        "Vingt minutes. Tenez vingt minutes face à huit armées.",
        "Ce scénario est fait pour les escouades rodées : il ne pardonne pas un front oublié.",
      ],
      debrief:
        "Vingt minutes contre tout l'arc alpin. Les montagnes, et votre escouade, ont tenu.",
      map: GameMapType.Alps,
      player: {
        nation: "Ticino",
        displayName: "Tessin",
        spawn: [1041, 854],
      },
      humanTeam: "Blue",
      sides: SQUAD_SIDES,
      nations: [
        { name: "Bern", displayName: "Berne", team: "Red" },
        { name: "Zürich", displayName: "Zurich", team: "Red" },
        { name: "Valais", team: "Red" },
        { name: "Graubünden", displayName: "Grisons", team: "Red" },
        { name: "Milan", team: "Red" },
        { name: "Lombardy", displayName: "Lombardie", team: "Red" },
        { name: "Piedmont", displayName: "Piémont", team: "Red" },
        { name: "Tyrol", team: "Red" },
      ],
      militias: 0.5,
      difficulty: Difficulty.Medium,
      objectives: [
        { kind: "survive", minutes: 20 },
      ],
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
