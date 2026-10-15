/**
 * Five-year pharmacy curriculum fixture.
 *
 * Titles are intentionally stable: the Admin import matches them exactly so a
 * repeated import only adds missing years and modules.
 */

export interface PharmacyCurriculumYear {
  year: string;
  modules: string[];
}

export const PHARMACY_CURRICULUM: PharmacyCurriculumYear[] = [
  {
    year: "1st Year — Première année",
    modules: [
      "Biomathématiques, informatique et biostatistiques",
      "Chimie pharmaceutique générale",
      "Chimie pharmaceutique organique",
      "Biologie cellulaire",
      "Physique pharmaceutique",
      "Biologie végétale",
      "Anatomie fonctionnelle descriptive",
      "Physiologie",
      "Histoire de la pharmacie et galénique",
      "Langue française",
      "Langue anglaise",
    ],
  },
  {
    year: "2nd Year — Deuxième année",
    modules: [
      "Biophysique",
      "Botanique pharmaceutique",
      "Chimie analytique fondamentale",
      "Chimie minérale pharmaceutique",
      "Génétique",
      "Biochimie structurale et métabolique",
      "Physiopathologie",
      "Culture générale (français et anglais)",
    ],
  },
  {
    year: "3rd Year — Troisième année",
    modules: [
      "Chimie thérapeutique",
      "Pharmacie galénique",
      "Chimie analytique",
      "Pharmacognosie",
      "Pharmacologie générale",
      "Sémiologie médicale",
    ],
  },
  {
    year: "4th Year — Quatrième année",
    modules: [
      "Biochimie médicale / biochimie clinique",
      "Microbiologie médicale",
      "Immunologie",
      "Parasitologie–mycologie",
      "Hémobiologie et transfusion sanguine",
    ],
  },
  {
    year: "5th Year — Cinquième année",
    modules: [
      "Toxicologie",
      "Hydro-bromatologie",
      "Épidémiologie et méthodologie de la recherche",
      "Droit pharmaceutique",
      "Gestion pharmaceutique",
      "Pharmacie hospitalière",
      "Pharmacie clinique",
      "Pharmacie industrielle",
      "Éthique",
    ],
  },
];
