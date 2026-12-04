// KitClub — kits de campagne et temps forts de la saison
// Un kit regroupe plusieurs visuels prêts à faire, dans le bon format et au bon moment
// (avant, pendant, après). Le calendrier s'en sert pour suggérer le bon kit au bon mois.
(() => {
  const KITS = [
    {
      id: 'course', nom: 'Week-end de course', couleur: '#0071e3',
      accroche: 'Avant, pendant et après la course : les cinq publications qui font vivre un week-end.',
      periode: 'Chaque week-end de course', mois: [2, 3, 4, 5, 6, 7, 8, 9],
      besoins: ['logo', 'colors', 'riders'],
      livrables: [
        { tpl: 'engages', format: 'post', quand: 'Jeudi ou vendredi', titre: 'Qui court ce week-end' },
        { tpl: 'affiche', format: 'story', quand: 'Le matin de la course', titre: 'Jour de course' },
        { tpl: 'podium', format: 'post', quand: 'Le soir même', titre: 'Le podium' },
        { tpl: 'resultats', format: 'post', quand: 'Le soir même', titre: 'Tous les classés' },
        { tpl: 'partenaires', format: 'story', quand: 'Le lendemain', titre: 'Merci aux partenaires' },
      ],
    },
    {
      id: 'saison', nom: 'Lancement de saison', couleur: '#1f8a4c',
      accroche: 'Présenter l’équipe, les recrues et le programme avant les premières courses.',
      periode: 'Janvier à mars', mois: [0, 1, 2],
      besoins: ['logo', 'colors', 'riders', 'sponsors'],
      livrables: [
        { tpl: 'trio', format: 'post', quand: 'Semaine 1', titre: 'L’équipe de la saison' },
        { tpl: 'bienvenue', format: 'post', quand: 'Semaine 1', titre: 'Les nouvelles recrues' },
        { tpl: 'programme', format: 'post', quand: 'Semaine 2', titre: 'Le programme des courses' },
        { tpl: 'partenaires', format: 'facebook', quand: 'Semaine 2', titre: 'Les partenaires de la saison' },
        { tpl: 'chiffre', format: 'story', quand: 'Semaine 3', titre: 'Un chiffre qui claque' },
      ],
    },
    {
      id: 'organisation', nom: 'Le club organise une course', couleur: '#e8590c',
      accroche: 'De l’annonce un mois avant au merci aux bénévoles, toute la communication de ta course.',
      periode: 'Toute l’année', mois: [],
      besoins: ['logo', 'colors', 'sponsors'],
      livrables: [
        { tpl: 'affiche', format: 'post', quand: 'Un mois avant', titre: 'L’annonce' },
        { tpl: 'affiche', format: 'facebook', quand: 'Un mois avant', titre: 'L’annonce pour Facebook' },
        { tpl: 'info', format: 'story', quand: 'Une semaine avant', titre: 'Infos pratiques' },
        { tpl: 'resultats', format: 'post', quand: 'Le soir même', titre: 'Les résultats' },
        { tpl: 'merci', format: 'post', quand: 'Le lendemain', titre: 'Merci aux bénévoles' },
      ],
    },
    {
      id: 'recrutement', nom: 'Rentrée et recrutement', couleur: '#a23fd1',
      accroche: 'Forums des associations, séances d’essai : donner envie de rejoindre le club.',
      periode: 'Août à octobre', mois: [7, 8, 9],
      besoins: ['logo', 'colors'],
      livrables: [
        { tpl: 'recrute', format: 'post', quand: 'Fin août', titre: 'Le club recrute' },
        { tpl: 'recrute', format: 'story', quand: 'Fin août', titre: 'Le club recrute (story)' },
        { tpl: 'info', format: 'post', quand: 'Début septembre', titre: 'Séance d’essai' },
        { tpl: 'chiffre', format: 'post', quand: 'Mi-septembre', titre: 'Le club en un chiffre' },
      ],
    },
    {
      id: 'bilan', nom: 'Bilan de saison', couleur: '#5b5bd6',
      accroche: 'Victoires, kilomètres, souvenirs : refermer la saison en beauté avant l’assemblée générale.',
      periode: 'Octobre et novembre', mois: [9, 10],
      besoins: ['logo', 'colors', 'riders'],
      livrables: [
        { tpl: 'bilan', format: 'post', quand: 'Fin de saison', titre: 'La saison en trois chiffres' },
        { tpl: 'citation', format: 'post', quand: 'Fin de saison', titre: 'Les mots d’un coureur' },
        { tpl: 'victoire', format: 'post', quand: 'Fin de saison', titre: 'La plus belle victoire' },
        { tpl: 'info', format: 'facebook', quand: 'Avant l’AG', titre: 'L’assemblée générale' },
      ],
    },
    {
      id: 'merci', nom: 'Merci les partenaires', couleur: '#d6336c',
      accroche: 'Remercier ceux qui font vivre le club : partenaires, bénévoles, supporters.',
      periode: 'Décembre', mois: [11],
      besoins: ['logo', 'colors', 'sponsors', 'partnerLogos'],
      livrables: [
        { tpl: 'partenaires', format: 'post', quand: 'Début décembre', titre: 'Nos partenaires' },
        { tpl: 'merci', format: 'post', quand: 'Mi-décembre', titre: 'Merci les bénévoles' },
        { tpl: 'partenaires', format: 'facebook', quand: 'Mi-décembre', titre: 'Nos partenaires (Facebook)' },
        { tpl: 'merci', format: 'story', quand: 'Fin décembre', titre: 'Bonnes fêtes' },
      ],
    },
  ];

  // Prérequis : ce qu'un kit utilise du Kit du club. Affichés avant de commencer, jamais bloquants.
  const BESOINS = {
    logo: { nom: 'Logo du club', ok: (d) => !!d.logo, vue: 'kit' },
    colors: { nom: 'Couleurs du club', ok: (d) => !!d.colorsSet, vue: 'kit' },
    riders: { nom: 'Coureurs dans l’effectif', ok: (d) => (d.riders || []).length > 0, vue: 'effectif' },
    sponsors: { nom: 'Noms des partenaires', ok: (d) => (d.sponsors || []).length > 0, vue: 'kit' },
    partnerLogos: { nom: 'Logos des partenaires', ok: (d) => (d.partnerLogos || []).length > 0, vue: 'kit' },
  };

  // Le kit à mettre en avant ce mois-ci (le premier dont la période couvre le mois)
  const duMois = (m = new Date().getMonth()) => KITS.filter((k) => k.mois.includes(m));

  window.KCK = { KITS, BESOINS, duMois, get: (id) => KITS.find((k) => k.id === id) };
})();
