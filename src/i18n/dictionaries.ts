/**
 * QuizHall translations — English, French, Arabic.
 *
 * `en` is the source of truth; every key must exist in `fr` and `ar`.
 * Arabic renders right-to-left; the provider flips <html dir> automatically.
 */

export const LANGS = ["en", "fr", "ar"] as const;
export type Lang = (typeof LANGS)[number];

export const LANG_LABELS: Record<Lang, { native: string; short: string; dir: "ltr" | "rtl" }> = {
  en: { native: "English", short: "EN", dir: "ltr" },
  fr: { native: "Français", short: "FR", dir: "ltr" },
  ar: { native: "العربية", short: "ع", dir: "rtl" },
};

export function isLang(value: unknown): value is Lang {
  return typeof value === "string" && (LANGS as readonly string[]).includes(value);
}

const en = {
  // ---------------------------------------------------------------- common
  appName: "QuizHall",
  loading: "Loading…",
  backToDashboard: "Back to dashboard",
  dashboard: "Dashboard",
  dashboardShort: "Dashboard",
  admin: "Admin",
  signIn: "Sign in",
  getStarted: "Get started",
  goToDashboard: "Go to dashboard",
  language: "Language",
  theme: "Theme",
  themeLight: "Light",
  themeDark: "Dark",
  themeSystem: "System",
  notFoundTitle: "404",
  notFoundBody: "Page Not Found",

  // ---------------------------------------------------------------- landing
  landingBadge: "For university students",
  landingHeroTitle1: "Practice your MCQs",
  landingHeroTitle2: "under real exam pressure",
  landingHeroBody:
    "One semester pass unlocks every timed MCQ exam in the bank. Sit real, clocked simulations of your uni exams with navigation, flagging, auto-submit and instant grading.",
  landingCta: "Get the semester pass",
  landingHow: "See how it works",
  landingFeatures: "Features",
  landingHowNav: "How it works",
  featureBankTitle: "Curated exam bank",
  featureBankBody:
    "Past papers and practice sets, uploaded and maintained by your course admins — always exam-relevant.",
  featureTimerTitle: "True exam timing",
  featureTimerBody:
    "Every attempt runs on a countdown that auto-submits when time is up — exactly like the real thing.",
  featureNavTitle: "Question navigator",
  featureNavBody:
    "Jump between questions, mark ones to revisit, and track answered vs. unanswered at a glance.",
  featureGradeTitle: "Instant grading",
  featureGradeBody:
    "Scores land the second you submit, with a per-question breakdown of what you got right and wrong.",
  featureHistoryTitle: "Attempt history",
  featureHistoryBody:
    "Revisit every past attempt and review the answer key with explanations for missed questions.",
  landingPassCardTitle: "One pass, every exam",
  landingPassCardBody:
    "350 DZD once per semester. Unlimited attempts across the whole bank — cheaper than a single textbook.",
  landingGetPass: "Get the pass",
  landingFeaturesTitle: "Everything a timed MCQ drill needs",
  landingFeaturesBody:
    "Version one keeps it focused: your questions, a real clock, and honest grading. Nothing else in the way.",
  howTitle: "How it works",
  howBody: "From question paper to graded attempt in under five minutes.",
  howStep1Title: "Create your account",
  howStep1Body: "Sign up with your email or Google — takes less than a minute.",
  howStep2Title: "Buy the semester pass",
  howStep2Body:
    "One payment of 350 DZD unlocks every exam for the whole semester. Pay with your CIB or Edahabia card.",
  howStep3Title: "Sit & review",
  howStep3Body:
    "Practice under real exam conditions. Answer, flag, and navigate like the real hall.",
  landingCtaTitle: "Your next exam starts with practice",
  landingCtaBody:
    "One semester pass. Every exam. Unlimited attempts. Rehearse the real thing before it counts.",
  landingFooterTag: "Timed MCQ practice for university students.",
  mockExamTitle: "Midterm Simulation · Cell Biology",

  // ---------------------------------------------------------------- auth
  authGetStarted: "Get Started",
  authEmailHint: "Enter your email to log in or sign up",
  authEmailPlaceholder: "name@example.com",
  authOr: "Or",
  authContinueGoogle: "Continue with Google",
  authContinueGuest: "Continue as Guest",
  authCheckEmail: "Check your email",
  authCodeSent: "We've sent a code to",
  authNoCode: "Didn't receive a code?",
  authTryAgain: "Try again",
  authVerify: "Verify code",
  authVerifying: "Verifying...",
  authUseDifferentEmail: "Use different email",
  authSecuredBy: "Secured by",
  authFailedCode: "Failed to send verification code. Please try again.",
  authWrongCode: "The verification code you entered is incorrect.",
  authFailedGoogle: "Failed to sign in with Google. Please try again.",

  // ---------------------------------------------------------------- dashboard
  welcome: "Welcome",
  studentPassActive: "Semester pass active through",
  studentNoPass: "Get a semester pass to unlock every exam.",
  buySemesterPass: "Buy semester pass",
  attemptsCompleted: "Attempts completed",
  averageScore: "Average score",
  bestScore: "Best score",
  exams: "Exams",
  recentAttempts: "Recent attempts",
  score: "Score",
  noExamsPublished: "No exams published yet",
  noExamsPublishedBody: "Check back soon — new exam sets are added regularly.",
  sitAnExam: "Sit an exam and your results will show up here.",
  noAdminYet: "No admin account exists yet",
  noAdminBody:
    "The first account to claim admin becomes the site owner who uploads exams.",
  claimAdmin: "Claim admin",
  adminConsole: "Admin console",
  adminConsoleBody:
    "Upload MCQ exams. Students with an active semester pass see every published exam.",
  statExams: "Exams",
  statStudents: "Students",
  statAttempts: "Attempts",
  statRevenue: "Revenue",
  examBank: "Exam bank",
  uploadExam: "Upload exam",
  noExamsYet: "No exams yet",
  noExamsYetBody: "Upload your first MCQ set — paste a past paper or import a file.",
  deleteExamTitle: "Delete this exam?",
  deleteExamBody:
    "This permanently removes the exam, its questions, and all attempts.",
  cancel: "Cancel",
  delete: "Delete",
  studentsPasses: "Students & passes",
  tableStudent: "Student",
  tablePassStatus: "Pass status",
  tableGrant: "Grant",
  noStudentsYet: "No students have signed up yet.",
  passActiveUntil: "Active · until",
  noActivePass: "No active pass",
  grantDaysHint:
    "Grant days to comp a pass (e.g. for support). Payments extend passes automatically.",
  questions: "questions",
  min: "min",
  passRequired: "Pass required",
  account: "Account",

  // ---------------------------------------------------------------- create exam
  adminUpload: "Admin upload",
  createExamTitle: "Create a new exam",
  createExamBody: "Import your MCQs or add them one by one, then set the clock.",
  importQuestions: "Import questions",
  importQuestionsBody:
    "Paste a question list or import a Word, PDF or text file — the parser reads options and answer keys automatically.",
  importFile: "Import file",
  readingFile: "Reading file…",
  pasteQuestions: "Paste questions",
  hidePasteBox: "Hide paste box",
  parseAdd: "Parse & add",
  loadSample: "Load sample",
  formatsHint: 'Formats: "Answer: B", "*B) option", or a bare "B" line.',
  examTitleLabel: "Exam title",
  examTitlePlaceholder: "e.g. Cell Biology Midterm Practice",
  subjectOptional: "Subject (optional)",
  subjectPlaceholder: "e.g. Biology",
  duration: "Duration",
  minutes: "minutes",
  questionCountLabel: "Questions",
  addBlankQuestion: "Add blank question",
  noQuestionsYet: "No questions yet. Import them above or add a blank question.",
  needsPromptAndOptions: "Needs prompt + 2 options",
  questionText: "Question text",
  option: "Option",
  correct: "Correct",
  addOption: "Add option",
  explanationOptional: "Explanation (optional, shown in review)",
  explanationPlaceholder: "Why is this answer correct?",
  validQuestions: "valid question",
  validQuestionsPlural: "valid questions",
  createExamBtn: "Create exam",
  saving: "Saving…",
  importEmptyError:
    "No readable text found in the file. Scanned PDFs (images) can't be read — try a text-based file.",
  importError:
    "Couldn't read the file. Supported formats: Word (.docx), PDF and plain text.",
  skippedQuestions: "Some questions were skipped:",

  // ---------------------------------------------------------------- exam detail
  loadingExam: "Loading exam…",
  lockedExamTitle: "This exam needs a semester pass",
  examNotFound: "Exam not found",
  lockedExamBody:
    "Buy the semester pass to unlock every exam in the bank, including this one.",
  lockedExamBodyShort: "This exam doesn't exist or isn't published.",
  getThePass: "Get the pass",
  adminPreview: "Admin preview",
  mcQuestions: "multiple-choice questions",
  minuteLimit: "minute time limit",
  startExam: "Start exam",
  examRules: "Exam rules.",
  examRulesBody:
    "The timer starts as soon as you begin and won't pause. Move freely between questions and flag any you want to revisit. When time runs out, the exam auto-submits. Progress saves continuously, but the clock keeps running.",
  readyHint: "Ready? The clock starts when you click the button.",
  startNMinuteExam: "Start {n}-minute exam",

  // ---------------------------------------------------------------- take exam
  questionOf: "Question {i} of {n}",
  submit: "Submit",
  preparingExam: "Preparing your exam…",
  dontRefresh: "Don't refresh — the clock is about to start.",
  couldntStart: "Couldn't start the exam",
  flaggedForReview: "Flagged for review",
  clearAnswer: "Clear answer",
  previous: "Previous",
  next: "Next",
  finishExam: "Finish exam",
  navigator: "Navigator",
  answered: "answered",
  unflagQuestion: "Unflag question",
  flagForReview: "Flag for review",
  autosaveHint:
    "Answers save automatically. The exam submits itself when the timer hits zero.",
  submitExamTitle: "Submit your exam?",
  submitExamBody:
    "You've answered {answered} of {total} questions{extra}. Once submitted, your score is final.",
  submitExamSkippedSuffix: " — {n} will be marked as skipped",
  keepWorking: "Keep working",
  submitting: "Submitting…",
  submitExamBtn: "Submit exam",
  getSemesterPass: "Get the semester pass",

  // ---------------------------------------------------------------- result
  loadingResults: "Loading results…",
  resultNotFound: "Result not found",
  excellent: "Excellent",
  goodPass: "Good pass",
  needsWork: "Needs work",
  keepPracticing: "Keep practicing",
  of: "of",
  correctStat: "Correct",
  wrong: "Wrong",
  skipped: "Skipped",
  retakeExam: "Retake exam",
  answerReview: "Answer review",
  correctAnswer: "Correct answer",
  yourAnswer: "Your answer",
  youSkipped: "You skipped this question.",
  explanation: "Explanation:",
  timeUsed: "Time used: {m}m {s}s of {total}m",

  // ---------------------------------------------------------------- pricing
  onePaymentSemester: "One payment, one semester",
  semesterPass: "Semester Pass",
  pricingBody:
    "Pay once and practice every exam in the bank for the entire semester. No subscriptions to manage.",
  allAccessPass: "All-access pass",
  perSemester: "/ semester",
  daysOfAccess: "~150 days of access from the moment you pay",
  perk1: "Every exam in the bank, all semester",
  perk2: "Real exam timer with auto-submit",
  perk3: "Unlimited attempts and instant grading",
  perk4: "Full answer review with explanations",
  perk5: "Score tracking across all your attempts",
  passActive: "Pass active",
  validThrough: "Valid through",
  goToExams: "Go to exams",
  startingCheckout: "Starting checkout…",
  buyPass350: "Buy semester pass — 350 DZD",
  checkoutError: "Couldn't start checkout. Please try again.",
  checkoutFailed: "Checkout failed. Please try again.",
  paymentsNotReady:
    "Online payments are being set up right now. Please try again in a few minutes.",
  googleNotReady:
    "Google sign-in isn't set up yet — use your email or continue as a guest for now.",
  paymentHint:
    "Pay securely with your CIB or Edahabia card (Baridi Mob). Access unlocks automatically after payment.",
  featureRealTiming: "Real exam timing",
  featureRealTimingBody: "Every attempt runs against the clock.",
  featureTrackProgress: "Track progress",
  featureTrackProgressBody: "Scores and review for every attempt.",
  featureOneTime: "One-time payment",
  featureOneTimeBody: "No auto-renewals, no hidden fees.",

  // ---------------------------------------------------------------- billing
  confirmingPayment: "Confirming your payment…",
  paymentConfirmed: "Payment confirmed — your semester pass is active!",
  paymentThanks: "Thanks! Your payment is being confirmed.",
  paymentConfirmedBody: "Every exam in the bank is now unlocked for you.",
  paymentThanksBody: "This usually takes a few seconds.",
  verificationFailed: "Verification failed.",
  semesterPassCard: "Semester pass",
  activeThrough: "Active through",
  noActivePassCard: "No active pass",
  buyPass: "Buy pass",
  unlimitedAccessNote:
    "You have unlimited access to every published exam, including new ones added during your semester.",
  paymentHistory: "Payment history",
  noPaymentsYet: "No payments yet.",
  semesterPassItem: "Semester pass",
  paid: "Paid",
  pending: "Pending",
  billingSupport:
    "Questions about a charge? Contact your course admin with the date and amount.",
};

export type Dict = typeof en;

const fr: Dict = {
  // ---------------------------------------------------------------- common
  appName: "QuizHall",
  loading: "Chargement…",
  backToDashboard: "Retour au tableau de bord",
  dashboard: "Tableau de bord",
  dashboardShort: "Tableau de bord",
  admin: "Admin",
  signIn: "Se connecter",
  getStarted: "Commencer",
  goToDashboard: "Aller au tableau de bord",
  language: "Langue",
  theme: "Thème",
  themeLight: "Clair",
  themeDark: "Sombre",
  themeSystem: "Système",
  notFoundTitle: "404",
  notFoundBody: "Page introuvable",

  // ---------------------------------------------------------------- landing
  landingBadge: "Pour les étudiants universitaires",
  landingHeroTitle1: "Révisez vos QCM",
  landingHeroTitle2: "sous la vraie pression d'examen",
  landingHeroBody:
    "Un seul pass semestre débloque tous les examens QCM chronométrés de la banque. Passez de vraies simulations chronométrées avec navigation, marquage, remise automatique et correction instantanée.",
  landingCta: "Obtenir le pass semestre",
  landingHow: "Voir comment ça marche",
  landingFeatures: "Fonctionnalités",
  landingHowNav: "Comment ça marche",
  featureBankTitle: "Banque d'examens organisée",
  featureBankBody:
    "Annales et séries d'entraînement, publiées et maintenues par vos admins — toujours en phase avec vos examens.",
  featureTimerTitle: "Chrono d'examen réel",
  featureTimerBody:
    "Chaque tentative tourne sur un compte à rebours qui remet automatiquement à la fin — comme le vrai examen.",
  featureNavTitle: "Navigateur de questions",
  featureNavBody:
    "Sautez d'une question à l'autre, marquez celles à revoir et suivez répondu / non répondu d'un coup d'œil.",
  featureGradeTitle: "Correction instantanée",
  featureGradeBody:
    "La note tombe dès la remise, avec le détail question par question de vos justes et vos faux.",
  featureHistoryTitle: "Historique des tentatives",
  featureHistoryBody:
    "Retrouvez chaque tentative passée et révisez le corrigé avec explications.",
  landingPassCardTitle: "Un pass, tous les examens",
  landingPassCardBody:
    "350 DZD une fois par semestre. Tentatives illimitées sur toute la banque — moins cher qu'un seul manuel.",
  landingGetPass: "Obtenir le pass",
  landingFeaturesTitle: "Tout ce qu'il faut pour s'entraîner en conditions réelles",
  landingFeaturesBody:
    "La version une reste simple : vos questions, un vrai chrono et une correction honnête. Rien d'autre.",
  howTitle: "Comment ça marche",
  howBody: "Du sujet à la note corrigée en moins de cinq minutes.",
  howStep1Title: "Créez votre compte",
  howStep1Body: "Inscrivez-vous avec votre e-mail ou Google — moins d'une minute.",
  howStep2Title: "Achetez le pass semestre",
  howStep2Body:
    "Un paiement de 350 DZD débloque tous les examens pour tout le semestre. Payez avec votre carte CIB ou Edahabia.",
  howStep3Title: "Passez & révisez",
  howStep3Body:
    "Entraînez-vous en conditions réelles. Répondez, marquez et naviguez comme dans une vraie salle.",
  landingCtaTitle: "Votre prochain examen commence par l'entraînement",
  landingCtaBody:
    "Un pass semestre. Tous les examens. Tentatives illimitées. Répétez le vrai avant que ça compte.",
  landingFooterTag: "Entraînement QCM chronométré pour étudiants universitaires.",
  mockExamTitle: "Partiel blanc · Biologie cellulaire",

  // ---------------------------------------------------------------- auth
  authGetStarted: "Commencer",
  authEmailHint: "Entrez votre e-mail pour vous connecter ou vous inscrire",
  authEmailPlaceholder: "nom@exemple.com",
  authOr: "Ou",
  authContinueGoogle: "Continuer avec Google",
  authContinueGuest: "Continuer en invité",
  authCheckEmail: "Consultez votre e-mail",
  authCodeSent: "Nous avons envoyé un code à",
  authNoCode: "Code non reçu ?",
  authTryAgain: "Réessayer",
  authVerify: "Vérifier le code",
  authVerifying: "Vérification...",
  authUseDifferentEmail: "Utiliser un autre e-mail",
  authSecuredBy: "Sécurisé par",
  authFailedCode: "Échec de l'envoi du code de vérification. Veuillez réessayer.",
  authWrongCode: "Le code de vérification saisi est incorrect.",
  authFailedGoogle: "Échec de la connexion avec Google. Veuillez réessayer.",

  // ---------------------------------------------------------------- dashboard
  welcome: "Bienvenue",
  studentPassActive: "Pass semestre actif jusqu'au",
  studentNoPass: "Obtenez un pass semestre pour débloquer tous les examens.",
  buySemesterPass: "Acheter le pass semestre",
  attemptsCompleted: "Tentatives terminées",
  averageScore: "Score moyen",
  bestScore: "Meilleur score",
  exams: "Examens",
  recentAttempts: "Tentatives récentes",
  score: "Score",
  noExamsPublished: "Aucun examen publié pour le moment",
  noExamsPublishedBody: "Revenez bientôt — de nouvelles séries sont ajoutées régulièrement.",
  sitAnExam: "Passez un examen et vos résultats apparaîtront ici.",
  noAdminYet: "Aucun compte admin n'existe encore",
  noAdminBody:
    "Le premier compte qui réclame le rôle admin devient le propriétaire du site qui publie les examens.",
  claimAdmin: "Devenir admin",
  adminConsole: "Console admin",
  adminConsoleBody:
    "Publiez des examens QCM. Les étudiants avec un pass semestre actif voient tous les examens publiés.",
  statExams: "Examens",
  statStudents: "Étudiants",
  statAttempts: "Tentatives",
  statRevenue: "Revenus",
  examBank: "Banque d'examens",
  uploadExam: "Publier un examen",
  noExamsYet: "Aucun examen pour le moment",
  noExamsYetBody:
    "Publiez votre première série de QCM — collez une annale ou importez un fichier.",
  deleteExamTitle: "Supprimer cet examen ?",
  deleteExamBody:
    "Cela supprime définitivement l'examen, ses questions et toutes les tentatives.",
  cancel: "Annuler",
  delete: "Supprimer",
  studentsPasses: "Étudiants & pass",
  tableStudent: "Étudiant",
  tablePassStatus: "Statut du pass",
  tableGrant: "Accorder",
  noStudentsYet: "Aucun étudiant inscrit pour le moment.",
  passActiveUntil: "Actif · jusqu'au",
  noActivePass: "Pas de pass actif",
  grantDaysHint:
    "Accordez des jours pour offrir un pass (ex. support). Les paiements prolongent automatiquement.",
  questions: "questions",
  min: "min",
  passRequired: "Pass requis",
  account: "Compte",

  // ---------------------------------------------------------------- create exam
  adminUpload: "Publication admin",
  createExamTitle: "Créer un nouvel examen",
  createExamBody: "Importez vos QCM ou ajoutez-les un par un, puis réglez le chrono.",
  importQuestions: "Importer des questions",
  importQuestionsBody:
    "Collez une liste de questions ou importez un fichier Word, PDF ou texte — le parser lit les options et les réponses automatiquement.",
  importFile: "Importer un fichier",
  readingFile: "Lecture du fichier…",
  pasteQuestions: "Coller des questions",
  hidePasteBox: "Masquer la zone",
  parseAdd: "Analyser & ajouter",
  loadSample: "Charger un exemple",
  formatsHint: "Formats : « Réponse : B », « *B) option » ou une simple ligne « B ».",
  examTitleLabel: "Titre de l'examen",
  examTitlePlaceholder: "ex. Biologie cellulaire — Partiel d'entraînement",
  subjectOptional: "Matière (optionnel)",
  subjectPlaceholder: "ex. Biologie",
  duration: "Durée",
  minutes: "minutes",
  questionCountLabel: "Questions",
  addBlankQuestion: "Ajouter une question vide",
  noQuestionsYet:
    "Aucune question pour le moment. Importez-les ci-dessus ou ajoutez une question vide.",
  needsPromptAndOptions: "Énoncé + 2 options requis",
  questionText: "Texte de la question",
  option: "Option",
  correct: "Correcte",
  addOption: "Ajouter une option",
  explanationOptional: "Explication (optionnelle, affichée en révision)",
  explanationPlaceholder: "Pourquoi cette réponse est-elle correcte ?",
  validQuestions: "question valide",
  validQuestionsPlural: "questions valides",
  createExamBtn: "Créer l'examen",
  saving: "Enregistrement…",
  importEmptyError:
    "Aucun texte lisible dans le fichier. Les PDF scannés (images) ne peuvent pas être lus — essayez un fichier texte.",
  importError:
    "Impossible de lire le fichier. Formats pris en charge : Word (.docx), PDF et texte brut.",
  skippedQuestions: "Certaines questions ont été ignorées :",


  // ---------------------------------------------------------------- exam detail
  loadingExam: "Chargement de l'examen…",
  lockedExamTitle: "Cet examen nécessite un pass semestre",
  examNotFound: "Examen introuvable",
  lockedExamBody:
    "Achetez le pass semestre pour débloquer tous les examens de la banque, y compris celui-ci.",
  lockedExamBodyShort: "Cet examen n'existe pas ou n'est pas publié.",
  getThePass: "Obtenir le pass",
  adminPreview: "Aperçu admin",
  mcQuestions: "questions à choix multiples",
  minuteLimit: "minutes de temps limité",
  startExam: "Commencer l'examen",
  examRules: "Règles de l'examen.",
  examRulesBody:
    "Le chrono démarre dès le début et ne se met pas en pause. Naviguez librement entre les questions et marquez celles à revoir. À la fin du temps, l'examen est remis automatiquement. La progression est sauvegardée en continu, mais le chrono continue.",
  readyHint: "Prêt ? Le chrono démarre quand vous cliquez sur le bouton.",
  startNMinuteExam: "Commencer l'examen ({n} min)",


  // ---------------------------------------------------------------- take exam
  questionOf: "Question {i} sur {n}",
  submit: "Remettre",
  preparingExam: "Préparation de votre examen…",
  dontRefresh: "N'actualisez pas — le chrono va démarrer.",
  couldntStart: "Impossible de démarrer l'examen",
  flaggedForReview: "Marquée pour révision",
  clearAnswer: "Effacer la réponse",
  previous: "Précédent",
  next: "Suivant",
  finishExam: "Terminer l'examen",
  navigator: "Navigateur",
  answered: "répondues",
  unflagQuestion: "Retirer le marqueur",
  flagForReview: "Marquer pour révision",
  autosaveHint:
    "Les réponses sont enregistrées automatiquement. L'examen se remet seul quand le chrono atteint zéro.",
  submitExamTitle: "Remettre votre examen ?",
  submitExamBody:
    "Vous avez répondu à {answered} questions sur {total}{extra}. Une fois remis, votre note est définitive.",
  submitExamSkippedSuffix: " — {n} seront marquées comme ignorées",
  keepWorking: "Continuer",
  submitting: "Remise en cours…",
  submitExamBtn: "Remettre l'examen",
  getSemesterPass: "Obtenir le pass semestre",


  // ---------------------------------------------------------------- result
  loadingResults: "Chargement des résultats…",
  resultNotFound: "Résultat introuvable",
  excellent: "Excellent",
  goodPass: "Bien",
  needsWork: "À retravailler",
  keepPracticing: "Continuez à vous entraîner",
  of: "sur",
  correctStat: "Correctes",
  wrong: "Faux",
  skipped: "Ignorées",
  retakeExam: "Repasser l'examen",
  answerReview: "Corrigé détaillé",
  correctAnswer: "Bonne réponse",
  yourAnswer: "Votre réponse",
  youSkipped: "Vous avez ignoré cette question.",
  explanation: "Explication :",
  timeUsed: "Temps utilisé : {m} min {s} s sur {total} min",

  // ---------------------------------------------------------------- pricing
  onePaymentSemester: "Un paiement, un semestre",
  semesterPass: "Pass Semestre",
  pricingBody:
    "Payez une fois et révisez tous les examens de la banque pendant tout le semestre. Aucun abonnement à gérer.",
  allAccessPass: "Pass accès complet",
  perSemester: "/ semestre",
  daysOfAccess: "~150 jours d'accès à partir du paiement",
  perk1: "Tous les examens de la banque, tout le semestre",
  perk2: "Chrono d'examen réel avec remise automatique",
  perk3: "Tentatives illimitées et correction instantanée",
  perk4: "Corrigé complet avec explications",
  perk5: "Suivi des scores sur toutes vos tentatives",
  passActive: "Pass actif",
  validThrough: "Valable jusqu'au",
  goToExams: "Aller aux examens",
  startingCheckout: "Démarrage du paiement…",
  buyPass350: "Acheter le pass semestre — 350 DZD",
  checkoutError: "Impossible de démarrer le paiement. Veuillez réessayer.",
  checkoutFailed: "Le paiement a échoué. Veuillez réessayer.",
  paymentsNotReady:
    "Le paiement en ligne est en cours de configuration. Réessayez dans quelques minutes.",
  googleNotReady:
    "La connexion Google n'est pas encore configurée — utilisez votre e-mail ou continuez en invité.",
  paymentHint:
    "Payez en toute sécurité avec votre carte CIB ou Edahabia (Baridi Mob). L'accès se débloque automatiquement après paiement.",
  featureRealTiming: "Chrono réel",
  featureRealTimingBody: "Chaque tentative tourne contre la montre.",
  featureTrackProgress: "Suivi des progrès",
  featureTrackProgressBody: "Scores et corrigés pour chaque tentative.",
  featureOneTime: "Paiement unique",
  featureOneTimeBody: "Aucun renouvellement auto, aucun frais caché.",


  // ---------------------------------------------------------------- billing
  confirmingPayment: "Confirmation de votre paiement…",
  paymentConfirmed: "Paiement confirmé — votre pass semestre est actif !",
  paymentThanks: "Merci ! Votre paiement est en cours de confirmation.",
  paymentConfirmedBody: "Tous les examens de la banque sont maintenant débloqués.",
  paymentThanksBody: "Cela prend généralement quelques secondes.",
  verificationFailed: "Échec de la vérification.",
  semesterPassCard: "Pass semestre",
  activeThrough: "Actif jusqu'au",
  noActivePassCard: "Pas de pass actif",
  buyPass: "Acheter le pass",
  unlimitedAccessNote:
    "Vous avez un accès illimité à tous les examens publiés, y compris les nouveaux ajoutés pendant votre semestre.",
  paymentHistory: "Historique des paiements",
  noPaymentsYet: "Aucun paiement pour le moment.",
  semesterPassItem: "Pass semestre",
  paid: "Payé",
  pending: "En attente",
  billingSupport:
    "Une question sur un paiement ? Contactez votre admin avec la date et le montant.",
};

const ar: Dict = {
  // ---------------------------------------------------------------- common
  appName: "كويز هول",
  loading: "جارٍ التحميل…",
  backToDashboard: "العودة إلى لوحة التحكم",
  dashboard: "لوحة التحكم",
  dashboardShort: "لوحة التحكم",
  admin: "مسؤول",
  signIn: "تسجيل الدخول",
  getStarted: "ابدأ الآن",
  goToDashboard: "اذهب إلى لوحة التحكم",
  language: "اللغة",
  theme: "المظهر",
  themeLight: "فاتح",
  themeDark: "داكن",
  themeSystem: "حسب النظام",
  notFoundTitle: "404",
  notFoundBody: "الصفحة غير موجودة",

  // ---------------------------------------------------------------- landing
  landingBadge: "لطلبة الجامعة",
  landingHeroTitle1: "تدرّب على أسئلتك الاختيارية",
  landingHeroTitle2: " تحت ضغط الامتحان الحقيقي",
  landingHeroBody:
    "باقة الفصل الواحدة تفتح كل الامتحانات الاختيارية الموقوتة في البنك. خضِع لمحاكاة حقيقية موقوتة لامتحاناتك الجامعية مع التنقل والتمييز والتسليم التلقائي والتصحيح الفوري.",
  landingCta: "احصل على باقة الفصل",
  landingHow: "شاهد كيف يعمل",
  landingFeatures: "المزايا",
  landingHowNav: "كيف يعمل",
  featureBankTitle: "بنك امتحانات منتقاة",
  featureBankBody:
    "امتحانات سابقة ومجموعات تدريب، يرفعها ويحدّثها مسؤولو مؤسستك — دائمًا بمواصفات امتحانك.",
  featureTimerTitle: "توقيت امتحان حقيقي",
  featureTimerBody:
    "كل محاولة تعمل بعدّاد تنازلي يسلّم تلقائيًا عند انتهاء الوقت — تمامًا كالامتحان الحقيقي.",
  featureNavTitle: "متصفّح الأسئلة",
  featureNavBody:
    "انتقل بين الأسئلة، ميّز ما تريد مراجعته، وتابع ما أجبت عليه وما تبقّى بنظرة واحدة.",
  featureGradeTitle: "تصحيح فوري",
  featureGradeBody:
    "تظهر النتيجة لحظة التسليم، مع تفصيل سؤالًا بسؤال لما أصبت وأخطأت فيه.",
  featureHistoryTitle: "سجل المحاولات",
  featureHistoryBody:
    "عُد إلى كل محاولاتك السابقة وراجع مفتاح الإجابات مع الشرح للأسئلة الخاطئة.",
  landingPassCardTitle: "باقة واحدة، كل الامتحانات",
  landingPassCardBody:
    "350 دج مرة واحدة في الفصل. محاولات غير محدودة على البنك كله — أرخص من كتاب واحد.",
  landingGetPass: "احصل على الباقة",
  landingFeaturesTitle: "كل ما تحتاجه للتدريب بظروف الامتحان",
  landingFeaturesBody:
    "الإصدار الأول يبقى مركّزًا: أسئلتك، مؤقّت حقيقي، وتصحيح أمين. لا شيء في الطريق.",
  howTitle: "كيف يعمل",
  howBody: "من ورقة الأسئلة إلى نتيجة مصحّحة في أقل من خمس دقائق.",
  howStep1Title: "أنشئ حسابك",
  howStep1Body: "سجّل ببريدك الإلكتروني أو عبر Google — أقل من دقيقة.",
  howStep2Title: "اشترِ باقة الفصل",
  howStep2Body:
    "دفعة واحدة بـ350 دج تفتح كل الامتحانات طوال الفصل. ادفع ببطاقتك CIB أو الذهبية.",
  howStep3Title: "اختبر وراجع",
  howStep3Body: "تدرّب بظروف الامتحان الحقيقية. أجب، ميّز، وتنقّل كأنك في القاعة.",
  landingCtaTitle: "امتحانك القادم يبدأ بالتدريب",
  landingCtaBody:
    "باقة فصل واحدة. كل الامتحانات. محاولات غير محدودة. تدرّب على الحقيقي قبل أن يحتسب.",
  landingFooterTag: "تدريب موقوت على الأسئلة الاختيارية لطلبة الجامعة.",
  mockExamTitle: "امتحان تجريبي · أحياء خلوية",

  // ---------------------------------------------------------------- auth
  authGetStarted: "ابدأ الآن",
  authEmailHint: "أدخل بريدك الإلكتروني لتسجيل الدخول أو إنشاء حساب",
  authEmailPlaceholder: "name@example.com",
  authOr: "أو",
  authContinueGoogle: "المتابعة عبر Google",
  authContinueGuest: "المتابعة كزائر",
  authCheckEmail: "تحقق من بريدك الإلكتروني",
  authCodeSent: "أرسلنا رمزًا إلى",
  authNoCode: "لم يصلك الرمز؟",
  authTryAgain: "حاول مجددًا",
  authVerify: "تحقق من الرمز",
  authVerifying: "جارٍ التحقق...",
  authUseDifferentEmail: "استخدم بريدًا آخر",
  authSecuredBy: "مؤمَّن بواسطة",
  authFailedCode: "تعذّر إرسال رمز التحقق. يرجى المحاولة مرة أخرى.",
  authWrongCode: "رمز التحقق الذي أدخلته غير صحيح.",
  authFailedGoogle: "تعذّر تسجيل الدخول عبر Google. يرجى المحاولة مرة أخرى.",


  // ---------------------------------------------------------------- dashboard
  welcome: "مرحبًا",
  studentPassActive: "باقة الفصل نشطة حتى",
  studentNoPass: "احصل على باقة الفصل لفتح كل الامتحانات.",
  buySemesterPass: "شراء باقة الفصل",
  attemptsCompleted: "المحاولات المكتملة",
  averageScore: "متوسط النتيجة",
  bestScore: "أفضل نتيجة",
  exams: "الامتحانات",
  recentAttempts: "أحدث المحاولات",
  score: "النتيجة",
  noExamsPublished: "لا توجد امتحانات منشورة بعد",
  noExamsPublishedBody: "عد قريبًا — تُضاف مجموعات امتحانات جديدة بانتظام.",
  sitAnExam: "اخضِع امتحانًا وستظهر نتائجك هنا.",
  noAdminYet: "لا يوجد حساب مسؤول بعد",
  noAdminBody: "أول حساب يطالب بصفة المسؤول يصبح مالك الموقع الذي يرفع الامتحانات.",
  claimAdmin: "طالب بصفة المسؤول",
  adminConsole: "لوحة المسؤول",
  adminConsoleBody:
    "ارفع امتحانات اختيارية. الطلبة أصحاب الباقة النشطة يرون كل الامتحانات المنشورة.",
  statExams: "الامتحانات",
  statStudents: "الطلبة",
  statAttempts: "المحاولات",
  statRevenue: "الإيرادات",
  examBank: "بنك الامتحانات",
  uploadExam: "رفع امتحان",
  noExamsYet: "لا توجد امتحانات بعد",
  noExamsYetBody: "ارفع مجموعتك الأولى — الصق امتحانًا سابقًا أو استورد ملفًا.",
  deleteExamTitle: "حذف هذا الامتحان؟",
  deleteExamBody: "يؤدي هذا إلى حذف الامتحان وأسئلته وجميع المحاولات نهائيًا.",
  cancel: "إلغاء",
  delete: "حذف",
  studentsPasses: "الطلبة والباقات",
  tableStudent: "الطالب",
  tablePassStatus: "حالة الباقة",
  tableGrant: "منح",
  noStudentsYet: "لم يسجّل أي طالب بعد.",
  passActiveUntil: "نشطة · حتى",
  noActivePass: "لا توجد باقة نشطة",
  grantDaysHint:
    "امنح أيامًا لتقديم باقة مجانية (مثلًا للدعم). المدفوعات تمدّد الباقات تلقائيًا.",
  questions: "أسئلة",
  min: "د",
  passRequired: "الباقة مطلوبة",
  account: "الحساب",


  // ---------------------------------------------------------------- create exam
  adminUpload: "رفع المسؤول",
  createExamTitle: "إنشاء امتحان جديد",
  createExamBody: "استورد أسئلتك أو أضفها واحدًا تلو الآخر، ثم اضبط المؤقّت.",
  importQuestions: "استيراد الأسئلة",
  importQuestionsBody:
    "الصق قائمة أسئلة أو استورد ملف Word أو PDF أو نصًا — يقوم المحلل بقراءة الخيارات ومفاتيح الإجابات تلقائيًا.",
  importFile: "استيراد ملف",
  readingFile: "جارٍ قراءة الملف…",
  pasteQuestions: "لصق الأسئلة",
  hidePasteBox: "إخفاء مربع اللصق",
  parseAdd: "تحليل وإضافة",
  loadSample: "تحميل مثال",
  formatsHint: "الصيغ: «الإجابة: B» أو «*B) خيار» أو سطر «B» وحده.",
  examTitleLabel: "عنوان الامتحان",
  examTitlePlaceholder: "مثال: أحياء خلوية — امتحان تدريبي",
  subjectOptional: "المادة (اختياري)",
  subjectPlaceholder: "مثال: أحياء",
  duration: "المدة",
  minutes: "دقيقة",
  questionCountLabel: "الأسئلة",
  addBlankQuestion: "إضافة سؤال فارغ",
  noQuestionsYet: "لا توجد أسئلة بعد. استوردها أعلاه أو أضف سؤالًا فارغًا.",
  needsPromptAndOptions: "يلزم نص السؤال + خياران",
  questionText: "نص السؤال",
  option: "الخيار",
  correct: "الصحيح",
  addOption: "إضافة خيار",
  explanationOptional: "الشرح (اختياري، يظهر في المراجعة)",
  explanationPlaceholder: "لماذا هذه الإجابة صحيحة؟",
  validQuestions: "سؤال صالح",
  validQuestionsPlural: "أسئلة صالحة",
  createExamBtn: "إنشاء الامتحان",
  saving: "جارٍ الحفظ…",
  importEmptyError:
    "لا يوجد نص قابل للقراءة في الملف. لا يمكن قراءة ملفات PDF الممسوحة ضوئيًا (صور) — جرّب ملفًا نصيًا.",
  importError:
    "تعذّرت قراءة الملف. الصيغ المدعومة: Word (.docx) و PDF والنص العادي.",
  skippedQuestions: "تم تخطي بعض الأسئلة:",


  // ---------------------------------------------------------------- exam detail
  loadingExam: "جارٍ تحميل الامتحان…",
  lockedExamTitle: "هذا الامتحان يتطلب باقة الفصل",
  examNotFound: "الامتحان غير موجود",
  lockedExamBody:
    "اشترِ باقة الفصل لفتح كل امتحانات البنك، بما في ذلك هذا الامتحان.",
  lockedExamBodyShort: "هذا الامتحان غير موجود أو غير منشور.",
  getThePass: "احصل على الباقة",
  adminPreview: "معاينة المسؤول",
  mcQuestions: "أسئلة اختيار من متعدد",
  minuteLimit: "دقيقة حدًا للوقت",
  startExam: "ابدأ الامتحان",
  examRules: "قواعد الامتحان.",
  examRulesBody:
    "يبدأ المؤقّت بمجرد البدء ولا يتوقف. تنقّل بحرية بين الأسئلة وميّز ما تريد مراجعته. عند انتهاء الوقت يُسلَّم الامتحان تلقائيًا. يتم حفظ التقدم باستمرار، لكن المؤقّت يستمر في العمل.",
  readyHint: "جاهز؟ يبدأ المؤقّت عند النقر على الزر.",
  startNMinuteExam: "ابدأ الامتحان ({n} دقيقة)",


  // ---------------------------------------------------------------- take exam
  questionOf: "السؤال {i} من {n}",
  submit: "تسليم",
  preparingExam: "جارٍ تجهيز امتحانك…",
  dontRefresh: "لا تُحدِّث الصفحة — المؤقّت على وشك البدء.",
  couldntStart: "تعذّر بدء الامتحان",
  flaggedForReview: "مميَّز للمراجعة",
  clearAnswer: "مسح الإجابة",
  previous: "السابق",
  next: "التالي",
  finishExam: "إنهاء الامتحان",
  navigator: "المتصفّح",
  answered: "مُجاب",
  unflagQuestion: "إزالة التمييز",
  flagForReview: "تمييز للمراجعة",
  autosaveHint:
    "تُحفظ الإجابات تلقائيًا. يسلّم الامتحان نفسه عند وصول المؤقّت إلى الصفر.",
  submitExamTitle: "تسليم امتحانك؟",
  submitExamBody:
    "لقد أجبت على {answered} من {total} سؤالًا{extra}. بعد التسليم تصبح نتيجتك نهائية.",
  submitExamSkippedSuffix: " — سيُوسَم {n} كأسئلة متخطّاة",
  keepWorking: "مواصلة العمل",
  submitting: "جارٍ التسليم…",
  submitExamBtn: "تسليم الامتحان",
  getSemesterPass: "احصل على باقة الفصل",


  // ---------------------------------------------------------------- result
  loadingResults: "جارٍ تحميل النتائج…",
  resultNotFound: "النتيجة غير موجودة",
  excellent: "ممتاز",
  goodPass: "جيد",
  needsWork: "يحتاج مراجعة",
  keepPracticing: "واصل التدريب",
  of: "من",
  correctStat: "صحيحة",
  wrong: "خاطئة",
  skipped: "متخطّاة",
  retakeExam: "إعادة الامتحان",
  answerReview: "مراجعة الإجابات",
  correctAnswer: "الإجابة الصحيحة",
  yourAnswer: "إجابتك",
  youSkipped: "لقد تخطّيت هذا السؤال.",
  explanation: "الشرح:",
  timeUsed: "الوقت المستخدم: {m} د {s} ث من {total} د",


  // ---------------------------------------------------------------- pricing
  onePaymentSemester: "دفعة واحدة، فصل كامل",
  semesterPass: "باقة الفصل",
  pricingBody:
    "ادفع مرة واحدة وتدرّب على كل امتحانات البنك طوال الفصل. لا اشتراكات لإدارتها.",
  allAccessPass: "باقة الوصول الكامل",
  perSemester: "/ فصل",
  daysOfAccess: "~150 يومًا من الوصول ابتداءً من الدفع",
  perk1: "كل امتحانات البنك طوال الفصل",
  perk2: "مؤقّت امتحان حقيقي مع التسليم التلقائي",
  perk3: "محاولات غير محدودة وتصحيح فوري",
  perk4: "مراجعة كاملة للإجابات مع الشرح",
  perk5: "تتبّع النتائج عبر كل محاولاتك",
  passActive: "الباقة نشطة",
  validThrough: "صالحة حتى",
  goToExams: "الذهاب إلى الامتحانات",
  startingCheckout: "جارٍ بدء الدفع…",
  buyPass350: "شراء باقة الفصل — 350 دج",
  checkoutError: "تعذّر بدء الدفع. يرجى المحاولة مرة أخرى.",
  checkoutFailed: "فشل الدفع. يرجى المحاولة مرة أخرى.",
  paymentsNotReady:
    "جارٍ إعداد الدفع الإلكتروني حاليًا. يرجى المحاولة بعد قليل.",
  googleNotReady:
    "تسجيل الدخول عبر Google غير مُعدّ بعد — استخدم بريدك الإلكتروني أو تابع كزائر.",
  paymentHint:
    "ادفع بأمان ببطاقتك CIB أو الذهبية (بريدي موب). يُفتح الوصول تلقائيًا بعد الدفع.",
  featureRealTiming: "توقيت حقيقي",
  featureRealTimingBody: "كل محاولة تعمل ضد الساعة.",
  featureTrackProgress: "تتبّع التقدم",
  featureTrackProgressBody: "نتائج ومراجعة لكل محاولة.",
  featureOneTime: "دفعة واحدة",
  featureOneTimeBody: "لا تجديد تلقائي، لا رسوم خفية.",


  // ---------------------------------------------------------------- billing
  confirmingPayment: "جارٍ تأكيد دفعتك…",
  paymentConfirmed: "تم تأكيد الدفع — باقة الفصل الخاصة بك نشطة!",
  paymentThanks: "شكرًا! دفعتك قيد التأكيد.",
  paymentConfirmedBody: "كل امتحانات البنك مفتوحة لك الآن.",
  paymentThanksBody: "يستغرق ذلك عادةً بضع ثوانٍ.",
  verificationFailed: "فشل التحقق.",
  semesterPassCard: "باقة الفصل",
  activeThrough: "نشطة حتى",
  noActivePassCard: "لا توجد باقة نشطة",
  buyPass: "شراء الباقة",
  unlimitedAccessNote:
    "لديك وصول غير محدود إلى كل امتحان منشور، بما في ذلك الجديد المضاف خلال فصلك.",
  paymentHistory: "سجل المدفوعات",
  noPaymentsYet: "لا توجد مدفوعات بعد.",
  semesterPassItem: "باقة الفصل",
  paid: "مدفوع",
  pending: "قيد الانتظار",
  billingSupport: "سؤال حول مبلغ مدفوع؟ تواصل مع مسؤول مؤسستك مع التاريخ والمبلغ.",
};

export const dictionaries: Record<Lang, Dict> = { en, fr, ar };

/** Latin digits for en/fr, Eastern Arabic numerals for ar. */
export function localeOf(lang: Lang): string {
  return lang === "ar" ? "ar-DZ" : lang === "fr" ? "fr-DZ" : "en-GB";
}
