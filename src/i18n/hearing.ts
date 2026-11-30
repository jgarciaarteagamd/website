// Texts of the online hearing check (/prueba-audicion/ and /en/hearing-check/).
// The page renders the fixed steps from here; the script gets the same object as JSON for the
// questions and the result. "{0}" and "{1}" are filled in by the script.
import type { Lang } from '../data/site';

const es = {
  title: 'Prueba de audición online gratuita · Dr. Juan García Arteaga, otorrino en Huelva',
  description: 'Prueba de audición orientativa en 5 minutos con tus auriculares, desde el móvil o el ordenador. Gratuita, sin registro y sin enviar datos.',
  label: 'Prueba de audición online',

  start: 'Empezar',
  next: 'Siguiente',
  back: 'Atrás',
  continue: 'Continuar',

  introTitle: 'Comprueba tu audición en unos 5 minutos',
  introNeed: 'Necesitas unos auriculares y un lugar tranquilo.',
  introSteps: [
    'Responde unas preguntas sobre cómo oyes en tu día a día.',
    'Escucha unos pitidos con tus auriculares y pulsa cada vez que oigas uno.',
    'Mira tu resultado al momento y, si lo necesitas, pide cita.',
  ],
  disclaimer: 'Es una prueba orientativa, hecha con tu propio móvil u ordenador y tus auriculares, que no están calibrados. No es un diagnóstico ni sustituye a una audiometría en consulta.',
  privacy: 'Todo se hace en tu dispositivo: no te pido tu nombre ni tus datos, y tus respuestas y tu resultado no se envían a ningún sitio. Al cerrar la página se borran.',
  adults: 'Está pensada para adultos. Si eres menor de 18 años, hazla con un adulto.',
  accept: 'Entiendo que esta prueba es orientativa y no es un diagnóstico médico.',

  qCounter: '{0} de {1}',
  questions: {
    selfRating: '¿Cómo describirías tu audición?',
    quiet: 'En una conversación en un sitio tranquilo, ¿te cuesta entender lo que te dicen?',
    noise: '¿Te cuesta seguir una conversación en sitios con ruido, como un bar o una comida familiar?',
    phone: '¿Te cuesta entender cuando hablas por teléfono?',
    tv: '¿Te dicen que pones la televisión o la radio demasiado alta?',
    worseEar: '¿Notas que un oído oye claramente peor que el otro?',
    tinnitus: '¿Oyes pitidos, zumbidos u otros ruidos en los oídos (acúfenos)?',
  },
  options: {
    rating: ['Muy buena', 'Buena', 'Tengo algo de dificultad', 'Tengo bastante dificultad', 'Tengo mucha dificultad'],
    freq: ['Nunca', 'Rara vez', 'A veces', 'A menudo', 'Siempre'],
    worseEar: { none: 'No, los dos igual', right: 'Sí, el derecho oye peor', left: 'Sí, el izquierdo oye peor' },
    tinnitus: { no: 'No', sometimes: 'A veces', constant: 'Casi siempre' },
  },

  flagsTitle: '¿Te ocurre alguna de estas cosas?',
  flagsHint: 'Marca todas las que correspondan.',
  flags: {
    sudden: 'He perdido audición de forma brusca (en horas o pocos días) en las últimas semanas',
    pain_discharge: 'Tengo dolor de oído o me sale líquido o pus del oído',
    vertigo: 'Tengo mareos o vértigo intensos (todo da vueltas)',
    pulsatile: 'Oigo un ruido que late al ritmo de mi corazón',
    trauma: 'Hace poco he tenido un golpe en la cabeza o he oído un ruido muy fuerte (explosión, petardo)',
  },
  flagsNone: 'Ninguna de ellas',
  urgentTitle: 'Consulta con un médico pronto',
  urgentBody: 'Lo que has marcado debe valorarlo un médico. Si has perdido audición de forma brusca, acude hoy mismo a tu médico o a urgencias: el tratamiento funciona mejor en los primeros días. Puedes hacer la prueba igualmente, pero no esperes al resultado para consultar.',

  quietTitle: 'Busca un lugar tranquilo',
  quietBody: 'El ruido de fondo (conversaciones, tráfico, televisión, ventiladores) altera el resultado. Cierra puertas y ventanas y siéntate cómodamente.',
  quietOk: 'Estoy en un lugar tranquilo',

  hpTitle: '¿Qué auriculares vas a usar?',
  hpOver: 'De diadema (cubren la oreja)',
  hpIn: 'De botón o intraurales (dentro del oído)',
  hpHint: 'Mejor de diadema. Evita auriculares infantiles o de muy baja calidad. El altavoz del móvil no sirve.',
  connTitle: '¿Cómo están conectados?',
  connWired: 'Con cable',
  connWireless: 'Sin cable (Bluetooth)',
  connHint: 'Si puedes, usa cable. Desactiva la cancelación de ruido, el audio espacial, los ecualizadores y los ajustes de audición del teléfono (por ejemplo, «Adaptación de auriculares» en iPhone).',

  volTitle: 'Ajusta el volumen',
  volBody: 'Ponte los auriculares (el derecho en el oído derecho). Pulsa «Reproducir sonido» y sube o baja el volumen de tu dispositivo hasta que se oiga con claridad y te resulte cómodo, como una conversación normal: ni fuerte ni débil.',
  volPlay: 'Reproducir sonido',
  volStop: 'Parar',
  volKeep: 'No cambies el volumen hasta terminar la prueba.',
  volIphone: 'En iPhone, si no oyes nada, quita el modo silencio.',
  volDone: 'Ya está ajustado',

  chTitle: 'Comprueba los lados',
  chBody: 'Vas a oír un pitido. Indica por qué lado lo oyes.',
  chPlay: 'Reproducir pitido',
  chCounter: 'Pitido {0} de {1}',
  chQuestion: '¿Por dónde lo has oído?',
  chLeft: 'Izquierda',
  chRight: 'Derecha',
  chBoth: 'Por los dos',
  chWrong: 'No coincide. Comprueba que el auricular derecho está en el oído derecho y que los dos suenan; después repite la comprobación.',
  chAgain: 'Repetir la comprobación',

  insTitle: 'Cómo funciona la prueba',
  insBody: [
    'Oirás pitidos cortos, primero por un oído y luego por el otro: unos más fuertes y otros muy débiles.',
    'Pulsa el botón grande cada vez que oigas un pitido, aunque sea muy débil. Si no oyes nada, no pulses.',
    'Dura unos 4–5 minutos. Quédate en silencio y no toques el volumen. En un ordenador también puedes usar la barra espaciadora.',
  ],
  insStart: 'Empezar la prueba',

  testInstructions: 'Pulsa el botón cada vez que oigas un pitido, aunque sea muy débil.',
  testButton: 'Lo oigo',
  testCancel: 'Cancelar',
  testProgress: 'Tono {0} de {1}',

  resTitle: 'Tu resultado',
  ears: { right: 'Oído derecho', left: 'Oído izquierdo' },
  categories: {
    good: 'Probablemente buena audición',
    possible_loss: 'Posible pérdida de audición',
    probable_loss: 'Probable pérdida de audición importante',
    incomplete: 'Resultado incompleto',
  },
  gauge: ['Buena', 'Posible pérdida', 'Pérdida importante'],
  recommendations: {
    ok: {
      title: 'No se observan alteraciones llamativas',
      body: 'Con tus auriculares y en estas condiciones, la prueba no muestra alteraciones llamativas. No descarta una pérdida de audición: si notas dificultades para oír, consúltalo.',
    },
    review: {
      title: 'Recomendable revisión',
      body: 'Te recomiendo una revisión en la consulta de otorrinolaringología para hacer una audiometría.',
    },
    repeat: {
      title: 'Resultado poco fiable',
      body: 'Algunas respuestas no han sido coherentes (por ejemplo, pulsaciones sin pitido o ruido de fondo). Puedes repetir la prueba en un lugar más tranquilo.',
    },
  },
  reasons: {
    asymmetry: 'Un oído parece oír peor que el otro.',
    complaints: 'Refieres dificultades para oír en tu día a día.',
    reported_worse_ear: 'Notas que un oído oye peor que el otro.',
    constant_tinnitus: 'Oyes acúfenos casi siempre.',
    unreliable: 'Algunas respuestas no han sido del todo coherentes.',
  },
  book: 'Pedir cita',
  print: 'Imprimir o guardar en PDF',
  printHint: 'Si pides cita, puedes traer el resultado impreso o en el móvil.',
  repeat: 'Repetir la prueba',

  sheetTitle: 'Prueba de audición online (orientativa, no calibrada)',
  sheetDate: 'Fecha',
  sheetForDoctor: 'Para el médico',
  sheetNote: 'Niveles ESTIMADOS con el dispositivo del paciente (±15–20 dB), con el volumen ajustado a una conversación cómoda. Lo más fiable: diferencias entre oídos y forma de la curva. No permite descartar una pérdida simétrica.',
  sheetFreq: 'dB HL estimados',
  sheetNr: 'No oye',
  sheetPta: 'Media estimada (500–4000 Hz)',
  sheetQuestionnaire: 'Cuestionario (dificultad {0}/20)',
  sheetFlags: 'Signos de alarma',
  sheetNone: 'Ninguno',
  sheetDevice: 'Auriculares',
  sheetQuality: 'Pulsaciones sin pitido: {0} de {1}',
  sheetFooter: 'Dr. Juan García Arteaga · Otorrinolaringólogo · jgarciaarteaga.pro',
};

export type HearingText = typeof es;

const en: HearingText = {
  title: 'Free online hearing check · Dr. Juan García Arteaga, ENT in Huelva',
  description: 'A 5-minute hearing check with your own headphones, on your phone or computer. Free, no sign-up, and nothing is sent anywhere.',
  label: 'Online hearing check',

  start: 'Start',
  next: 'Next',
  back: 'Back',
  continue: 'Continue',

  introTitle: 'Check your hearing in about 5 minutes',
  introNeed: 'You will need headphones and a quiet place.',
  introSteps: [
    'Answer a few questions about how you hear day to day.',
    'Listen to some beeps with your headphones and press each time you hear one.',
    'See your result straight away and, if you need to, book a visit.',
  ],
  disclaimer: 'This is only a guide, done with your own phone or computer and headphones, which are not calibrated. It is not a diagnosis and does not replace an audiometry in the clinic.',
  privacy: 'Everything happens on your device: I do not ask for your name or details, and your answers and result are not sent anywhere. They are gone when you close the page.',
  adults: 'It is designed for adults. If you are under 18, do it with an adult.',
  accept: 'I understand this check is only a guide and is not a medical diagnosis.',

  qCounter: '{0} of {1}',
  questions: {
    selfRating: 'How would you describe your hearing?',
    quiet: 'In a conversation in a quiet place, do you find it hard to understand what people say?',
    noise: 'Do you find it hard to follow a conversation in noisy places, such as a bar or a family meal?',
    phone: 'Do you find it hard to understand on the phone?',
    tv: 'Do people tell you the TV or radio is too loud?',
    worseEar: 'Do you feel one ear hears clearly worse than the other?',
    tinnitus: 'Do you hear ringing, buzzing or other noises in your ears (tinnitus)?',
  },
  options: {
    rating: ['Very good', 'Good', 'I have a little trouble', 'I have some trouble', 'I have a lot of trouble'],
    freq: ['Never', 'Rarely', 'Sometimes', 'Often', 'Always'],
    worseEar: { none: 'No, both about the same', right: 'Yes, the right ear is worse', left: 'Yes, the left ear is worse' },
    tinnitus: { no: 'No', sometimes: 'Sometimes', constant: 'Almost always' },
  },

  flagsTitle: 'Does any of this apply to you?',
  flagsHint: 'Tick all that apply.',
  flags: {
    sudden: 'I have lost hearing suddenly (within hours or a few days) in the last few weeks',
    pain_discharge: 'I have ear pain, or fluid or pus coming out of my ear',
    vertigo: 'I have severe dizziness or vertigo (everything spins)',
    pulsatile: 'I hear a noise that beats in time with my heart',
    trauma: 'I recently had a blow to the head or heard a very loud noise (explosion, firecracker)',
  },
  flagsNone: 'None of these',
  urgentTitle: 'See a doctor soon',
  urgentBody: 'What you ticked should be assessed by a doctor. If you have lost hearing suddenly, see your doctor or go to the emergency department today: treatment works best in the first few days. You can still do the check, but do not wait for the result to seek care.',

  quietTitle: 'Find a quiet place',
  quietBody: 'Background noise (people talking, traffic, TV, fans) affects the result. Close doors and windows and sit comfortably.',
  quietOk: "I'm in a quiet place",

  hpTitle: 'Which headphones will you use?',
  hpOver: 'Over-ear (cover the ear)',
  hpIn: 'Earbuds or in-ear',
  hpHint: "Over-ear is best. Avoid children's or very low-quality headphones. The phone speaker will not work.",
  connTitle: 'How are they connected?',
  connWired: 'By wire',
  connWireless: 'Wireless (Bluetooth)',
  connHint: "Use a wire if you can. Turn off noise cancelling, spatial audio, equalisers and the phone's hearing settings (e.g. 'Headphone Accommodations' on iPhone).",

  volTitle: 'Set the volume',
  volBody: "Put on your headphones (right one on the right ear). Press 'Play sound' and turn your device volume up or down until it sounds clear and comfortable, like a normal conversation: neither loud nor faint.",
  volPlay: 'Play sound',
  volStop: 'Stop',
  volKeep: 'Do not change the volume until the check is finished.',
  volIphone: 'On iPhone, if you hear nothing, turn off silent mode.',
  volDone: 'Volume is set',

  chTitle: 'Check left and right',
  chBody: 'You will hear a beep. Say which side you hear it on.',
  chPlay: 'Play beep',
  chCounter: 'Beep {0} of {1}',
  chQuestion: 'Where did you hear it?',
  chLeft: 'Left',
  chRight: 'Right',
  chBoth: 'Both',
  chWrong: "That doesn't match. Check that the right headphone is on the right ear and that both work, then repeat the check.",
  chAgain: 'Repeat the check',

  insTitle: 'How the check works',
  insBody: [
    'You will hear short beeps, first in one ear and then in the other: some louder, some very faint.',
    "Press the big button every time you hear a beep, even a very faint one. If you hear nothing, don't press.",
    "It takes about 4–5 minutes. Stay quiet and don't touch the volume. On a computer you can also use the space bar.",
  ],
  insStart: 'Start the check',

  testInstructions: 'Press the button every time you hear a beep, even a very faint one.',
  testButton: 'I hear it',
  testCancel: 'Cancel',
  testProgress: 'Tone {0} of {1}',

  resTitle: 'Your result',
  ears: { right: 'Right ear', left: 'Left ear' },
  categories: {
    good: 'Probably good hearing',
    possible_loss: 'Possible hearing loss',
    probable_loss: 'Probable significant hearing loss',
    incomplete: 'Incomplete result',
  },
  gauge: ['Good', 'Possible loss', 'Significant loss'],
  recommendations: {
    ok: {
      title: 'No notable findings',
      body: 'With your headphones and in these conditions, the check shows no notable findings. It does not rule out hearing loss: if you notice difficulties, get it checked.',
    },
    review: {
      title: 'A check-up is advisable',
      body: 'I recommend a visit to an ENT clinic for an audiometry.',
    },
    repeat: {
      title: 'Unreliable result',
      body: 'Some responses were inconsistent (e.g. presses without a beep, or background noise). You can repeat the check in a quieter place.',
    },
  },
  reasons: {
    asymmetry: 'One ear seems to hear worse than the other.',
    complaints: 'You report hearing difficulties in daily life.',
    reported_worse_ear: 'You feel one ear hears worse than the other.',
    constant_tinnitus: 'You hear tinnitus almost always.',
    unreliable: 'Some responses were not fully consistent.',
  },
  book: 'Book a visit',
  print: 'Print or save as PDF',
  printHint: 'If you book a visit, you can bring the result printed or on your phone.',
  repeat: 'Repeat the check',

  sheetTitle: 'Online hearing check (guide only, not calibrated)',
  sheetDate: 'Date',
  sheetForDoctor: 'For the doctor',
  sheetNote: "ESTIMATED levels on the patient's own device (±15–20 dB), with the volume set to a comfortable conversation. Most reliable: differences between ears and curve shape. A symmetrical loss cannot be ruled out.",
  sheetFreq: 'Estimated dB HL',
  sheetNr: 'Not heard',
  sheetPta: 'Estimated average (500–4000 Hz)',
  sheetQuestionnaire: 'Questionnaire (difficulty {0}/20)',
  sheetFlags: 'Red flags',
  sheetNone: 'None',
  sheetDevice: 'Headphones',
  sheetQuality: 'Presses without a beep: {0} of {1}',
  sheetFooter: 'Dr. Juan García Arteaga · ENT surgeon · jgarciaarteaga.pro',
};

export const hearingText: Record<Lang, HearingText> = { es, en };
