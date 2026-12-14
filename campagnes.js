// KitClub — kits de campagne et temps forts de la saison
// Un kit regroupe plusieurs visuels prêts à faire, dans le bon format et au bon moment
// (avant, pendant, après). Le calendrier s'en sert pour suggérer le bon kit au bon mois.
(() => {
  const KITS = [
    {
      id: 'course', conseils: ['Publie les engagés la veille au soir : c’est là que tes abonnés regardent le plus.', 'Le podium part le soir même, tant que l’émotion est là.', 'Identifie les partenaires dans le visuel plein écran (story) du lendemain : ils la repartagent souvent.'], nom: 'Week-end de course', couleur: '#0071e3',
      accroche: 'Avant, pendant et après la course : les cinq publications qui font vivre un week-end.',
      periode: 'Chaque week-end de course', mois: [2, 3, 4, 5, 6, 7, 8, 9],
      besoins: ['logo', 'colors', 'riders'],
      livrables: [
        { tpl: 'engages', format: 'post', quand: 'Jeudi ou vendredi', titre: 'Qui court ce week-end', legende: 'Ce week-end, {club} sera au départ ! 🚴 Voici nos engagés. Venez les encourager au bord de la route 💪' },
        { tpl: 'affiche', format: 'story', quand: 'Le matin de la course', titre: 'Jour de course', legende: 'C’est le grand jour ! Départ à 14 h. Allez {club} ! 🔥' },
        { tpl: 'podium', format: 'post', quand: 'Le soir même', titre: 'Le podium', legende: 'Quelle course ! 🏆 Bravo à nos coureurs pour ce podium. Merci à tous ceux qui étaient au bord de la route.' },
        { tpl: 'resultats', format: 'post', quand: 'Le soir même', titre: 'Tous les classés', legende: 'Tous les résultats de la journée 👇 Bravo à chacun de nos coureurs pour leur course.' },
        { tpl: 'partenaires', format: 'story', quand: 'Le lendemain', titre: 'Merci aux partenaires', legende: 'Merci à nos partenaires qui rendent tout ça possible 🙏' },
      ],
    },
    {
      id: 'saison', conseils: ['Présente l’équipe avant la première course, pas après.', 'Une recrue par publication marche mieux qu’une publication groupée.', 'Envoie le visuel partenaires à chaque partenaire : ils le relaient.'], nom: 'Lancement de saison', couleur: '#1f8a4c',
      accroche: 'Présenter l’équipe, les recrues et le programme avant les premières courses.',
      periode: 'Janvier à mars', mois: [0, 1, 2],
      besoins: ['logo', 'colors', 'riders', 'sponsors'],
      livrables: [
        { tpl: 'trio', format: 'post', quand: 'Semaine 1', titre: 'L’équipe de la saison', legende: 'La voilà, l’équipe {club} pour cette nouvelle saison ! 🚴 Prêts à rouler fort.' },
        { tpl: 'bienvenue', format: 'post', quand: 'Semaine 1', titre: 'Les nouvelles recrues', legende: 'Bienvenue à nos nouvelles recrues 👋 Ravis de vous compter parmi nous cette saison !' },
        { tpl: 'programme', format: 'post', quand: 'Semaine 2', titre: 'Le programme des courses', legende: 'Le programme des prochaines semaines est là 📅 Notez les dates et venez nous encourager !' },
        { tpl: 'partenaires', format: 'facebook', quand: 'Semaine 2', titre: 'Les partenaires de la saison', legende: 'Ils nous accompagnent toute la saison : merci à nos partenaires 🙏' },
        { tpl: 'chiffre', format: 'story', quand: 'Semaine 3', titre: 'Un chiffre qui claque', legende: 'Un chiffre pour lancer la saison 🔥 Et ce n’est qu’un début.' },
      ],
    },
    {
      id: 'organisation', conseils: ['Annonce la course un mois avant, puis relance une semaine avant.', 'Le visuel plein écran « infos pratiques » évite beaucoup de messages privés.', 'Le merci aux bénévoles se publie le lendemain, avec une photo de groupe.'], nom: 'Le club organise une course', couleur: '#e8590c',
      accroche: 'De l’annonce un mois avant au merci aux bénévoles, toute la communication de ta course.',
      periode: 'Toute l’année', mois: [],
      besoins: ['logo', 'colors', 'sponsors'],
      livrables: [
        { tpl: 'affiche', format: 'post', quand: 'Un mois avant', titre: 'L’annonce', legende: '{club} organise sa course ! 📣 Toutes les infos sur l’affiche. Inscriptions ouvertes.' },
        { tpl: 'affiche', format: 'facebook', quand: 'Un mois avant', titre: 'L’annonce pour Facebook', legende: '{club} organise sa course ! 📣 Partagez autour de vous, on vous attend nombreux.' },
        { tpl: 'info', format: 'story', quand: 'Une semaine avant', titre: 'Infos pratiques', legende: 'J-7 ! Parcours, horaires, stationnement : toutes les infos pratiques sont ici 👇' },
        { tpl: 'resultats', format: 'post', quand: 'Le soir même', titre: 'Les résultats', legende: 'Merci à tous pour cette belle journée ! Voici le classement complet 🏁' },
        { tpl: 'merci', format: 'post', quand: 'Le lendemain', titre: 'Merci aux bénévoles', legende: 'Sans eux, pas de course : un immense merci à nos bénévoles 💙' },
      ],
    },
    {
      id: 'recrutement', conseils: ['Publie juste avant le forum des associations de ta ville.', 'Mets un contact clair : téléphone ou message privé.', 'Une photo de jeunes du club donne plus envie qu’une photo de course.'], nom: 'Rentrée et recrutement', couleur: '#a23fd1',
      accroche: 'Forums des associations, séances d’essai : donner envie de rejoindre le club.',
      periode: 'Août à octobre', mois: [7, 8, 9],
      besoins: ['logo', 'colors'],
      livrables: [
        { tpl: 'recrute', format: 'post', quand: 'Fin août', titre: 'Le club recrute', legende: 'Envie de rouler avec nous ? {club} recrute, de l’école de vélo aux adultes 🚴 Écrivez-nous !' },
        { tpl: 'recrute', format: 'story', quand: 'Fin août', titre: 'Le club recrute (story)', legende: 'On recrute ! Écris-nous en message privé 👋' },
        { tpl: 'info', format: 'post', quand: 'Début septembre', titre: 'Séance d’essai', legende: 'Viens découvrir le club lors d’une séance d’essai, gratuite et sans engagement 🚴' },
        { tpl: 'chiffre', format: 'post', quand: 'Mi-septembre', titre: 'Le club en un chiffre', legende: 'Le club en un chiffre 👇 Et si tu étais le prochain ?' },
      ],
    },
    {
      id: 'bilan', conseils: ['Choisis trois chiffres simples : victoires, podiums, kilomètres.', 'Demande une phrase à un coureur pour le visuel citation.', 'Publie le bilan avant l’assemblée générale pour donner envie d’y venir.'], nom: 'Bilan de saison', couleur: '#5b5bd6',
      accroche: 'Victoires, kilomètres, souvenirs : refermer la saison en beauté avant l’assemblée générale.',
      periode: 'Octobre et novembre', mois: [9, 10],
      besoins: ['logo', 'colors', 'riders'],
      livrables: [
        { tpl: 'bilan', format: 'post', quand: 'Fin de saison', titre: 'La saison en trois chiffres', legende: 'La saison {club} en trois chiffres 📊 Merci à tous pour cette belle année !' },
        { tpl: 'citation', format: 'post', quand: 'Fin de saison', titre: 'Les mots d’un coureur', legende: 'Il nous raconte sa saison 💬' },
        { tpl: 'victoire', format: 'post', quand: 'Fin de saison', titre: 'La plus belle victoire', legende: 'Notre plus beau souvenir de la saison 🏆 Vous vous en souvenez ?' },
        { tpl: 'info', format: 'facebook', quand: 'Avant l’AG', titre: 'L’assemblée générale', legende: 'Rendez-vous à l’assemblée générale du club ! Bilan, projets et verre de l’amitié 🥂' },
      ],
    },
    {
      id: 'merci', conseils: ['Un merci par partenaire, c’est encore mieux qu’un merci groupé.', 'Publie avant les fêtes, quand on pense aux cadeaux.', 'Termine l’année sur le visuel plein écran « bonnes fêtes ».'], nom: 'Merci les partenaires', couleur: '#d6336c',
      accroche: 'Remercier ceux qui font vivre le club : partenaires, bénévoles, supporters.',
      periode: 'Décembre', mois: [11],
      besoins: ['logo', 'colors', 'sponsors', 'partnerLogos'],
      livrables: [
        { tpl: 'partenaires', format: 'post', quand: 'Début décembre', titre: 'Nos partenaires', legende: 'Merci à nos partenaires pour leur soutien tout au long de la saison 🙏' },
        { tpl: 'merci', format: 'post', quand: 'Mi-décembre', titre: 'Merci les bénévoles', legende: 'Merci à nos bénévoles, le cœur du club 💙' },
        { tpl: 'partenaires', format: 'facebook', quand: 'Mi-décembre', titre: 'Nos partenaires (Facebook)', legende: 'Merci à nos partenaires ! Pensez à eux pour vos achats de fin d’année 🎁' },
        { tpl: 'merci', format: 'story', quand: 'Fin décembre', titre: 'Bonnes fêtes', legende: 'Toute l’équipe {club} vous souhaite de belles fêtes 🎄' },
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
