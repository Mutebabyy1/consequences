// The Help section, in every language the game offers. Plain words,
// short sentences, no jargon — written to be read by anyone, at any
// reading level. Each language carries the SAME sections in the SAME
// order, so the audit can prove no language is a stub. The one honest
// limit, stated in the "language" section itself in every tongue:
// the story's long prose is written in English; everything the
// interface owns — menus, buttons, system messages, this Help, and
// the quick-start lesson — is carried in full.

import type { UiLanguage } from "./settings";

export interface HelpSection {
  id: string;
  heading: string;
  lines: string[];
}

export const HELP_SECTION_IDS = [
  "welcome", "goal", "warden", "watch", "framing", "words", "how", "buttons", "karma",
  "stories", "family", "endings", "stuck", "language", "shortcuts", "sleep", "harbor",
  "afterlife",
] as const;

const en: HelpSection[] = [
  {
    id: "welcome",
    heading: "Welcome",
    lines: [
      "This is a story game. You play a Warden in Vesskar, a harbor city.",
      "You make choices. The city remembers every choice.",
      "People will love you, fear you, or hate you — because of what you did, not because of a script.",
      "There is no wrong way to play. There are only consequences.",
    ],
  },
  {
    id: "goal",
    heading: "What is the goal?",
    lines: [
      "You choose your own goal. Here are real ones:",
      "Finish the main story and reach one of its ten endings.",
      "Build a family. Raise children. Start a line that lasts.",
      "Build businesses and become rich and powerful.",
      "Serve the law. Join the Watch. Work cases, even in secret, undercover.",
      "Or take the villain's chair for yourself.",
      "After an ending, you can keep living in the city for as long as you like.",
    ],
  },
  {
    id: "warden",
    heading: "What is a Warden?",
    lines: [
      "A Warden is the city's sworn keeper — part judge, part guard captain, and the person everyone brings their worst problems to. You play one.",
      "You hold the Warden's seal — your badge of office. The seal lets you open the grain stores in an emergency, order Watch raids, settle disputes, and speak for the city.",
      "You are not a king. The council gave you the seal, the great houses watch everything you do, and the Watch can arrest you like anyone else if your wanted level climbs too high.",
      "Your tools are your scores — Power, Wealth, Reputation, and Karma — plus your skills, your allies, and your name. Everything you do moves at least one of them.",
      "Wardens can also serve the law from inside: join the Watch, rise through its ranks, and even work undercover.",
    ],
  },
  {
    id: "watch",
    heading: "The Watch — and what a watchman is",
    lines: [
      "The Watch is the city's police force. A watchman is one of its officers — the people in the lantern-light uniforms who patrol the streets, guard the gates, and make arrests.",
      "Commander Isolde Brandt runs the Watch. Yara Flint is one of its sharpest officers. Both of them will judge you by what you do, not by your seal.",
      "The Watch arrests first. It uses force only when someone forces the issue. If your wanted level gets high, they will come for you — and you can give up, run, or fight. Each choice has a price.",
      "The Watch is not automatically clean. Some watchmen secretly take money from the Pale Ledger. Finding out who is real work, and real quests depend on it.",
      "You can join the Watch yourself. Its career has ranks, daily duties, and undercover work, all in the Law and Watch panels.",
    ],
  },
  {
    id: "framing",
    heading: "Framing — pinning a crime on the wrong name",
    lines: [
      "You can frame people. If you did a crime, you can plant the blame on someone else: plant evidence, steer a witness, forge paper, or point the Watch at them.",
      "Other people can frame you, too — and each other. The same rules, the same costs, the same risks, for everyone.",
      "A framed person faces the real thing: arrest, a trial where the planted evidence counts, and prison time for that crime.",
      "Every frame can be found out. Investigators, friends of the framed, the newspapers, and the framed person's own digging all close in over time. The Framing panel shows how fast.",
      "If a frame is found out, the framer is punished hard: their good name drops, the Watch hunts them — and they get the prison sentence the framed person was going to get. The framed person is cleared, in print, for everyone to read.",
      "A framer can protect themselves: clean the trail, build an alibi, bribe or discredit the investigator, destroy or re-plant evidence, use a go-between, or lie low. Each way costs something, and none is a promise.",
      "If you are framed, you can fight back: challenge the evidence, find your own witnesses, swear an alibi, bribe the investigator, or dig for the seams yourself. Digging far enough names your framer.",
      "In a shared world, Wardens can frame each other too. There is no protection from it — and no getting away with it for free, either.",
    ],
  },
  {
    id: "words",
    heading: "Words this city uses",
    lines: [
      "The Pale Ledger: the city's big debt company, run from Counting-House Row. It buys people's debts, then collects — with interest, pressure, and patience.",
      "The Karma Census, also called the Registry: a secret government file that scores every citizen's karma. It was built to prevent crime. Now it is used to control people.",
      "Heat: your wanted level with the Watch, from 0 to 100. It rises when crimes are seen, and falls a little at every dawn.",
      "Factions: the five great powers of the city — the Guild (money and trade), the Watch (law), the Dock Crews (the workers), the Pale Ledger (debt), and the Bell Temple (faith and healing). Your standing with each one opens some doors and closes others.",
      "Dawn: the start of a new day. At dawn the whole city settles its accounts — families, businesses, grudges, news, and scores all move at dawn.",
      "The seal: the Warden's badge of office. Holding it is what makes your orders carry the force of law.",
    ],
  },
  {
    id: "how",
    heading: "How to play",
    lines: [
      "Read the scene. Then pick one of the choices under it.",
      "Or use the box under the scene and type anything you want to do or say.",
      "Short answers work. If someone asked you a question, typing “yes”, “ok”, or “do it” is understood.",
      "Each choice moves time forward. Four parts make one day: dawn, day, dusk, night.",
      "At dawn, the whole city settles its accounts — families, businesses, grudges, and news all move.",
      "Rest when you are tired. Eat. Heal your wounds. The hospital treats everyone, good or bad.",
    ],
  },
  {
    id: "buttons",
    heading: "Buttons and screens",
    lines: [
      "The title screen holds your saved games, your endings, your Honors, and Settings.",
      "In the game, panels under the scene hold each part of city life: People, Family, Trade, the Law, your Businesses, and more.",
      "People shows every person: what they think of you, and where they are.",
      "The Codex holds people's life stories, your journal, your family tree, and your own story so far.",
      "Honors shows your achievements — the ones you have earned, and the ones still waiting.",
      "Settings holds big text, high contrast, hints and tips on or off, and the language list.",
    ],
  },
  {
    id: "karma",
    heading: "Karma — how it really works",
    lines: [
      "Karma is your moral record. It is not a politeness score.",
      "Small things move nothing: small talk, haggling, a rude word.",
      "Real deeds move it: harm, help, betrayal, mercy, cruelty — weighed by how much was at stake.",
      "An accident is not evil. A failed rescue is not a sin.",
      "Doing the same small kindness again and again stops counting. Costly good — gold given, risk taken, mercy to an enemy — always counts.",
      "Bad karma can be walked back with good deeds. It is slow, and some people will ask a favor before they forgive you.",
    ],
  },
  {
    id: "stories",
    heading: "The three stories",
    lines: [
      "Three stories run through this city, and they are tied together.",
      "First: the villain in the chair, and the people who serve the chair. Each of them is a full person — with a past, a family, things they want, and things that hurt them. They are not just “villains”.",
      "Second: a quiet man who knows the government's deepest secrets. He took the secrets and refused the money and power that came with them. The government wants him silent. But his family name is too famous to touch — so both sides wait, and watch, and look for a safe way to move. That wait is called the standstill.",
      "Third: the government itself — and the secret government inside it, which scores every citizen and hides its worst deeds.",
      "Everyone in these stories can fall. Every major figure can be beaten, taken out, or arrested — for a short time, or for life — as the crime deserves. Judges, bail, and prison are real, for them and for you.",
    ],
  },
  {
    id: "family",
    heading: "Family and children",
    lines: [
      "You may partner, marry, and raise children. Children need care until they are old enough to think for themselves.",
      "Then they choose their own path — good or bad, hardworking or lazy. The children of people you killed also choose: some forgive, some hate, some come for revenge, and some turn against their own parent's memory.",
      "Anyone may also choose to have no children, ever. The game never forces it. But a line with no children ends with you: your name, your wealth, and your heritage pass to others, or scatter.",
      "If you die with a grown child, you can keep playing as that child, in the same world.",
    ],
  },
  {
    id: "endings",
    heading: "Endings and achievements",
    lines: [
      "The story has ten endings. Each one is judged from your whole record — what you did, who you helped, who you harmed.",
      "One of the ten is the true ending. It is not marked. You will know it when the whole truth is on the table.",
      "If your record fits none of the ten, the game writes an ending from your actual life in the city.",
      "Every ending has its own achievement and reward. Open Honors to see what you have earned and what is still waiting.",
      "Levels go up to 550, for you and for everyone. Skill points stay rare, so each choice of skill matters.",
    ],
  },
  {
    id: "stuck",
    heading: "If you are stuck",
    lines: [
      "No money? Work a daily job, carry cargo between districts, take tasks from strangers, or check the bounty board.",
      "Too much heat with the Watch? Lay low, pay a bribe, find shelter, or serve the time. Heat falls at every dawn.",
      "Everyone hates you? Do real good deeds. Pay what you owe. Do the favor a grudge-holder asks — or accept what refusing brings.",
      "Someone is coming for you? Guard your home, keep a protector close, and read the notices — schemes whisper once before they land.",
      "You died? That is the game working as designed. Continue as your child or heir, or start a new life. The city remembers your old one.",
    ],
  },
  {
    id: "language",
    heading: "About languages",
    lines: [
      "You can change the language at the top of this page, or in Settings. The list is the same in both places.",
      "Menus, buttons, system messages, this Help, and the quick-start lesson are fully in your language.",
      "The story's long text — scenes and narration — is written in English for now. Nothing in this page pretends otherwise.",
      "People in the city who share your character's languages may speak a line in them. The meaning is always made clear.",
    ],
  },
  {
    id: "shortcuts",
    heading: "Keyboard shortcuts (on a computer)",
    lines: [
      "Number keys 1 to 9 pick the choice with that number, in the order they are listed — in scenes and in sudden events alike.",
      "M goes back to the home screen (your game is saved; Continue picks it up exactly where you left it).",
      "Q jumps to the City & quests tab.",
      "Esc closes a result card, or steps back from People, the Codex, Honors, Settings, the tutorial, or this Help to the game.",
      "Shortcuts never fire while you are typing — the type-your-own box is always yours.",
    ],
  },
  {
    id: "sleep",
    heading: "Sleep, saves, and the plain-words panel",
    lines: [
      "Sleep is a real system, in the Warden tab (Rest & body): your own room, home with your family, your crew's base, a paid room at the Gull, or rough wherever you drop. Each place has its own comfort, safety, and dawn. Fatigue stops being a meter with no door.",
      "The game saves by itself after everything you do, and again when you leave or close the tab — Continue restores the exact scene, even a result still waiting for its Continue tap. The Saves button in the game's header also lets you save on purpose, copy a run into another ledger, or load a different one.",
      "The 'What's happening' panel under your stats explains, in plain words, where you are, what just happened, why, and what it means — for you and for the other side. Turn it off in Settings if you outgrow it.",
      "Nobody starts as your friend or your enemy. Every standing in this game is earned by your choices, and every outcome names who felt it and why.",
    ],
  },
  {
    id: "harbor",
    heading: "The Wide Harbor — boards, tides, and the Undertide",
    lines: [
      "Nine classes stand in the forge now, and twenty-six openings begin the story — each in the orbit of one of the harbor's own people, each with its own first thread. The Harbor Board (City tab, Boards & bounties) posts contracts (take one at a time, work it where it lives, or betray it and be remembered for it), and the bounty book beside it posts prices — investigate before you hunt, because some prices are a frame's weapon.",
      "The Drowned Quarter is the sixth district, and the tide rules it: the Harbor panel prints the day's tide table, high water closes the Quarter to walkers, and a licensed Ferryman crosses at any water. Ferryman shifts are worked from the wider-city tab (The wide harbor, Ferryman); the Pits run a dueling ladder with seasons and grudges; Sef's auction nights sell rare lots, some of them traps — informants sell warnings, safehouses cool wanted heat, and mentors and apprentices share XP through a tended bond.",
      "People text you now — spouses, rivals, the pleased and the furious — in the Inbox tab, alongside physical letters. Answer, or don't; mute anyone in their thread or in Settings. Deeds earn you epithets, and the harbor will call you by them. Your will is written in the wider-city tab (The wide harbor, Mentorship & will), and a disputed will can be fought by the heir it names.",
      "And when a Warden dies — in a permadeath world — the dead go to the Undertide, the drowned mirror of the city. Seven stages stand between a soul and true life, the wicked facing harder roads; what passes all seven and returns hungry for revenge comes back as a Ghost, titled for all to see. The dead may instead move on — to an heir, or to a new life — and a finished run of any kind can seed a Legacy Run, a descendant who inherits an heirloom, an echoed name, and a world that remembers.",
    ],
  },
  {
    id: "afterlife",
    heading: "The afterlife — the Bright Shore, Ghosts, and the Guardian Angel",
    lines: [
      "The harbor is organized so nothing hides in a long scroll: Activity holds only what has happened in the game; Notes holds the game's notices, the world's notes, and your journal; News holds the Harbor Press, the rumor mill, and the city right now; the Inbox holds messages and letters. Every shelf's panels open one at a time, and long lists inside them are grouped under their own headings.",
      "When an NPC dies, the afterlife book (People tab, Afterlife) sorts their soul by the life they actually lived. The good go to the Bright Shore — paradise above the harbor mists. They do NOT come back; paradise is not a door. But they can guide the living: dreams, omens, warnings, and investigation hints, and you can seek their guidance once a day.",
      "Everyone else goes down to the Undertide, and for the wicked it is pain and torment all the way down — the stages are harder for them by design. A dead soul returns ONLY by passing all seven stages, and returns as a Ghost, never as flesh. A returned Ghost lives one haunting: hunting the one who killed it, testifying to help an investigation, or menacing the whole harbor. A Ghost can be purged — bell, salt, and the names in order — and purging is FINAL: the soul is unmade, gone forever. Death is permanent; the Undertide road is a single second chance, and a purge burns even that. Nothing restores the purged.",
      "A Warden whose life reads bright (karma 25 or more) does not climb at death either: they rest on the Bright Shore and guide from there. The wicked and the contested climb the stair like everyone else below.",
      "The Guardian Angel: when you — or any character — stand at the very edge of death, there is a 4% chance a good soul from the Bright Shore reaches down and pulls the dying back to life. After any intervention, heaven is silent for at least 14 dawns. It cannot be summoned, bought, or planned around, and it never unmakes a murder or the years — it refuses deaths no living hand dealt, and the Warden's own wounds. When it fires, it is written into Activity and printed in News as the miracle it is.",
    ],
  },
];

const es: HelpSection[] = [
  {
    id: "welcome",
    heading: "Bienvenido",
    lines: [
      "Esto es un juego de historia. Juegas como Guardián en Vesskar, una ciudad puerto.",
      "Tomas decisiones. La ciudad recuerda cada decisión.",
      "La gente te amará, te temerá o te odiará — por lo que hiciste, no por un guion.",
      "No hay una forma incorrecta de jugar. Solo hay consecuencias.",
    ],
  },
  {
    id: "goal",
    heading: "¿Cuál es el objetivo?",
    lines: [
      "Tú eliges tu propio objetivo. Estos son reales:",
      "Terminar la historia principal y llegar a uno de sus diez finales.",
      "Formar una familia. Criar hijos. Empezar una línea que dure.",
      "Crear negocios y volverte rico y poderoso.",
      "Servir a la ley. Unirte a la Guardia. Trabajar casos, incluso en secreto, infiltrado.",
      "O tomar tú mismo la silla del villano.",
      "Después de un final, puedes seguir viviendo en la ciudad todo el tiempo que quieras.",
    ],
  },
  {
    id: "framing",
    heading: "Incriminar — echarle un crimen a otro",
    lines: [
      "Puedes incriminar a otros. Si cometiste un crimen, puedes echarle la culpa a otra persona: plantar pruebas, guiar a un testigo, falsificar papeles o señalarlo a la Guardia.",
      "Otros también pueden incriminarte a ti — y entre ellos. Las mismas reglas, los mismos costos y los mismos riesgos para todos.",
      "La persona incriminada enfrenta lo real: arresto, un juicio donde las pruebas plantadas cuentan, y prisión por ese crimen.",
      "Todo montaje puede descubrirse. Los investigadores, los amigos del incriminado, los periódicos y las propias pesquisas del incriminado se acercan con el tiempo. El panel de Incriminación muestra a qué velocidad.",
      "Si un montaje se descubre, el culpable es castigado con dureza: su buen nombre cae, la Guardia lo persigue — y recibe la sentencia de prisión que iba a recibir el incriminado. El incriminado queda libre de culpa, por escrito, para que todos lo lean.",
      "Quien incrimina puede protegerse: limpiar el rastro, construir una coartada, sobornar o desacreditar al investigador, destruir o replantar pruebas, usar un intermediario o esconderse. Cada camino cuesta algo, y ninguno es una promesa.",
      "Si te incriminan, puedes defenderte: cuestionar las pruebas, buscar tus propios testigos, jurar una coartada, sobornar al investigador o buscar tú mismo las costuras del montaje. Cavar lo suficiente revela el nombre de quien te incriminó.",
      "En un mundo compartido, los Wardens también pueden incriminarse entre sí. No hay protección contra eso — y tampoco impunidad.",
    ],
  },
  {
    id: "how",
    heading: "Cómo jugar",
    lines: [
      "Lee la escena. Luego elige una de las opciones que hay debajo.",
      "O usa el cuadro bajo la escena y escribe lo que quieras hacer o decir.",
      "Las respuestas cortas funcionan. Si alguien te hizo una pregunta, escribir «sí», «vale» o «hazlo» se entiende.",
      "Cada elección hace avanzar el tiempo. Cuatro partes hacen un día: amanecer, día, atardecer, noche.",
      "Al amanecer, toda la ciudad ajusta sus cuentas: familias, negocios, rencores y noticias se mueven.",
      "Descansa cuando estés cansado. Come. Cura tus heridas. El hospital atiende a todos, buenos o malos.",
    ],
  },
  {
    id: "buttons",
    heading: "Botones y pantallas",
    lines: [
      "La pantalla de título guarda tus partidas, tus finales, tus Honores y los Ajustes.",
      "En el juego, los paneles bajo la escena guardan cada parte de la vida de la ciudad: Gente, Familia, Comercio, la Ley, tus Negocios y más.",
      "Gente muestra a cada persona: lo que piensa de ti y dónde está.",
      "El Códice guarda las historias de vida de la gente, tu diario, tu árbol familiar y tu propia historia hasta ahora.",
      "Honores muestra tus logros: los que has ganado y los que aún esperan.",
      "Ajustes guarda el texto grande, el contraste alto, las ayudas y consejos activados o no, y la lista de idiomas.",
    ],
  },
  {
    id: "karma",
    heading: "Karma: cómo funciona de verdad",
    lines: [
      "El karma es tu registro moral. No es una nota de buenos modales.",
      "Las cosas pequeñas no mueven nada: charlas, regateos, una palabra grosera.",
      "Los hechos reales sí lo mueven: daño, ayuda, traición, piedad, crueldad — medidos por lo que estaba en juego.",
      "Un accidente no es maldad. Un rescate fallido no es un pecado.",
      "Repetir la misma pequeña bondad deja de contar. El bien que cuesta — oro dado, riesgo asumido, piedad con un enemigo — siempre cuenta.",
      "El mal karma se puede desandar con buenas obras. Es lento, y algunas personas pedirán un favor antes de perdonarte.",
    ],
  },
  {
    id: "stories",
    heading: "Las tres historias",
    lines: [
      "Tres historias recorren esta ciudad, y están unidas entre sí.",
      "Primera: el villano en la silla, y la gente que sirve a la silla. Cada uno es una persona completa: con un pasado, una familia, cosas que quiere y cosas que le duelen. No son solo «villanos».",
      "Segunda: un hombre tranquilo que conoce los secretos más profundos del gobierno. Tomó los secretos y rechazó el dinero y el poder que venían con ellos. El gobierno lo quiere en silencio. Pero el nombre de su familia es demasiado famoso para tocarlo — así que ambos lados esperan, vigilan y buscan una forma segura de moverse. Esa espera se llama el punto muerto.",
      "Tercera: el propio gobierno — y el gobierno secreto dentro de él, que puntúa a cada ciudadano y oculta sus peores actos.",
      "Todos en estas historias pueden caer. Cada figura importante puede ser vencida, eliminada o arrestada — por poco tiempo, o de por vida — según merezca el crimen. Jueces, fianzas y prisión son reales, para ellos y para ti.",
    ],
  },
  {
    id: "family",
    heading: "Familia e hijos",
    lines: [
      "Puedes tener pareja, casarte y criar hijos. Los niños necesitan cuidados hasta que son lo bastante mayores para pensar por sí mismos.",
      "Entonces eligen su propio camino: bueno o malo, trabajador o perezoso. Los hijos de la gente que mataste también eligen: algunos perdonan, algunos odian, algunos buscan venganza, y algunos se vuelven contra la memoria de su propio padre o madre.",
      "Cualquiera puede también elegir no tener hijos, nunca. El juego nunca lo fuerza. Pero una línea sin hijos termina contigo: tu nombre, tu riqueza y tu herencia pasan a otros, o se dispersan.",
      "Si mueres con un hijo adulto, puedes seguir jugando como ese hijo, en el mismo mundo.",
    ],
  },
  {
    id: "endings",
    heading: "Finales y logros",
    lines: [
      "La historia tiene diez finales. Cada uno se juzga por todo tu registro: lo que hiciste, a quién ayudaste, a quién dañaste.",
      "Uno de los diez es el final verdadero. No está marcado. Lo sabrás cuando toda la verdad esté sobre la mesa.",
      "Si tu registro no encaja en ninguno de los diez, el juego escribe un final a partir de tu vida real en la ciudad.",
      "Cada final tiene su propio logro y recompensa. Abre Honores para ver lo que has ganado y lo que aún espera.",
      "Los niveles llegan hasta 550, para ti y para todos. Los puntos de habilidad son escasos, así que cada elección de habilidad importa.",
    ],
  },
  {
    id: "stuck",
    heading: "Si estás atascado",
    lines: [
      "¿Sin dinero? Trabaja en un empleo diario, lleva carga entre distritos, acepta tareas de desconocidos o mira el tablón de recompensas.",
      "¿Demasiada presión de la Guardia? Mantén un perfil bajo, paga un soborno, busca refugio o cumple la condena. La presión baja en cada amanecer.",
      "¿Todos te odian? Haz buenas obras de verdad. Paga lo que debes. Haz el favor que pide quien guarda rencor — o acepta lo que trae negarse.",
      "¿Alguien viene por ti? Protege tu casa, mantén cerca a un protector y lee los avisos: los planes susurran una vez antes de caer.",
      "¿Moriste? Así funciona el juego. Continúa como tu hijo o heredero, o empieza una vida nueva. La ciudad recuerda la antigua.",
    ],
  },
  {
    id: "language",
    heading: "Sobre los idiomas",
    lines: [
      "Puedes cambiar el idioma en la parte superior de esta página, o en Ajustes. La lista es la misma en ambos lugares.",
      "Menús, botones, mensajes del sistema, esta Ayuda y la lección de inicio rápido están completos en tu idioma.",
      "El texto largo de la historia — escenas y narración — está escrito en inglés por ahora. Nada en esta página finge lo contrario.",
      "La gente de la ciudad que comparte los idiomas de tu personaje puede decir una frase en ellos. El significado siempre queda claro.",
    ],
  },
];

const fr: HelpSection[] = [
  {
    id: "welcome",
    heading: "Bienvenue",
    lines: [
      "Ceci est un jeu d'histoire. Vous jouez un Gardien à Vesskar, une ville portuaire.",
      "Vous faites des choix. La ville se souvient de chaque choix.",
      "Les gens vous aimeront, vous craindront ou vous haïront — à cause de ce que vous avez fait, pas d'un scénario.",
      "Il n'y a pas de mauvaise façon de jouer. Il n'y a que des conséquences.",
    ],
  },
  {
    id: "goal",
    heading: "Quel est le but ?",
    lines: [
      "Vous choisissez votre propre but. En voici de vrais :",
      "Finir l'histoire principale et atteindre l'une de ses dix fins.",
      "Fonder une famille. Élever des enfants. Commencer une lignée qui dure.",
      "Bâtir des entreprises et devenir riche et puissant.",
      "Servir la loi. Rejoindre la Garde. Travailler sur des affaires, même en secret, sous couverture.",
      "Ou prendre vous-même le siège du méchant.",
      "Après une fin, vous pouvez continuer à vivre dans la ville aussi longtemps que vous voulez.",
    ],
  },
  {
    id: "framing",
    heading: "Piéger — mettre un crime sur le dos d'un autre",
    lines: [
      "Vous pouvez piéger les gens. Si vous avez commis un crime, vous pouvez en mettre la faute sur quelqu'un d'autre : planter des preuves, guider un témoin, falsifier des papiers, ou désigner la personne à la Garde.",
      "D'autres peuvent vous piéger aussi — et se piéger entre eux. Les mêmes règles, les mêmes coûts, les mêmes risques, pour tout le monde.",
      "La personne piégée affronte la vraie chose : l'arrestation, un procès où les preuves plantées comptent, et la prison pour ce crime.",
      "Tout piège peut être découvert. Les enquêteurs, les amis de la personne piégée, les journaux et les propres recherches de la victime se rapprochent avec le temps. Le panneau Pièges montre à quelle vitesse.",
      "Si un piège est découvert, le coupable est durement puni : sa réputation tombe, la Garde le pourchasse — et il reçoit la peine de prison que la victime allait recevoir. La victime est innocentée, par écrit, pour que tous le lisent.",
      "Celui qui piège peut se protéger : effacer les traces, se construire un alibi, soudoyer ou discréditer l'enquêteur, détruire ou replanter les preuves, passer par un intermédiaire, ou se cacher. Chaque moyen coûte quelque chose, et aucun n'est une promesse.",
      "Si vous êtes piégé, vous pouvez vous défendre : contester les preuves, trouver vos propres témoins, jurer un alibi, soudoyer l'enquêteur, ou chercher vous-même les failles. Creuser assez loin révèle le nom de celui qui vous a piégé.",
      "Dans un monde partagé, les Wardens peuvent aussi se piéger entre eux. Aucune protection contre cela — et aucune impunité non plus.",
    ],
  },
  {
    id: "how",
    heading: "Comment jouer",
    lines: [
      "Lisez la scène. Puis choisissez l'un des choix en dessous.",
      "Ou utilisez la case sous la scène et écrivez tout ce que vous voulez faire ou dire.",
      "Les réponses courtes marchent. Si quelqu'un vous a posé une question, taper « oui », « ok » ou « fais-le » est compris.",
      "Chaque choix fait avancer le temps. Quatre parties font un jour : aube, jour, crépuscule, nuit.",
      "À l'aube, toute la ville règle ses comptes — familles, entreprises, rancunes et nouvelles bougent.",
      "Reposez-vous quand vous êtes fatigué. Mangez. Soignez vos blessures. L'hôpital soigne tout le monde, bon ou mauvais.",
    ],
  },
  {
    id: "buttons",
    heading: "Boutons et écrans",
    lines: [
      "L'écran de titre garde vos parties sauvegardées, vos fins, vos Honneurs et les Réglages.",
      "Dans le jeu, les panneaux sous la scène gardent chaque partie de la vie de la ville : Gens, Famille, Commerce, la Loi, vos Entreprises, et plus.",
      "Gens montre chaque personne : ce qu'elle pense de vous, et où elle est.",
      "Le Codex garde les histoires de vie des gens, votre journal, votre arbre familial et votre propre histoire jusqu'ici.",
      "Honneurs montre vos succès — ceux que vous avez gagnés, et ceux qui attendent encore.",
      "Réglages garde le grand texte, le contraste élevé, les aides et conseils activés ou non, et la liste des langues.",
    ],
  },
  {
    id: "karma",
    heading: "Le karma — comment il marche vraiment",
    lines: [
      "Le karma est votre dossier moral. Ce n'est pas une note de politesse.",
      "Les petites choses ne bougent rien : bavardages, marchandages, un mot grossier.",
      "Les actes réels le bougent : le mal, l'aide, la trahison, la pitié, la cruauté — pesés selon ce qui était en jeu.",
      "Un accident n'est pas le mal. Un secours raté n'est pas un péché.",
      "Répéter la même petite bonté cesse de compter. Le bien qui coûte — de l'or donné, un risque pris, la pitié pour un ennemi — compte toujours.",
      "Le mauvais karma peut se racheter par de bonnes actions. C'est lent, et certaines personnes demanderont une faveur avant de pardonner.",
    ],
  },
  {
    id: "stories",
    heading: "Les trois histoires",
    lines: [
      "Trois histoires traversent cette ville, et elles sont liées entre elles.",
      "D'abord : le méchant sur le siège, et les gens qui servent le siège. Chacun est une personne entière — avec un passé, une famille, des choses qu'il veut et des choses qui le blessent. Ce ne sont pas juste des « méchants ».",
      "Ensuite : un homme discret qui connaît les secrets les plus profonds du gouvernement. Il a pris les secrets et refusé l'argent et le pouvoir qui venaient avec. Le gouvernement veut son silence. Mais le nom de sa famille est trop célèbre pour qu'on y touche — alors les deux camps attendent, surveillent, et cherchent un moyen sûr de bouger. Cette attente s'appelle l'impasse.",
      "Enfin : le gouvernement lui-même — et le gouvernement secret en son sein, qui note chaque citoyen et cache ses pires actes.",
      "Tout le monde dans ces histoires peut tomber. Chaque grande figure peut être vaincue, éliminée ou arrêtée — pour peu de temps, ou à vie — selon le crime. Juges, cautions et prison sont réels, pour eux et pour vous.",
    ],
  },
  {
    id: "family",
    heading: "Famille et enfants",
    lines: [
      "Vous pouvez avoir un partenaire, vous marier et élever des enfants. Les enfants ont besoin de soins jusqu'à ce qu'ils soient assez grands pour penser par eux-mêmes.",
      "Ensuite ils choisissent leur propre voie — bonne ou mauvaise, travailleuse ou paresseuse. Les enfants des gens que vous avez tués choisissent aussi : certains pardonnent, certains haïssent, certains viennent se venger, et certains se retournent contre la mémoire de leur propre parent.",
      "Chacun peut aussi choisir de ne jamais avoir d'enfants. Le jeu ne force jamais cela. Mais une lignée sans enfants se termine avec vous : votre nom, votre richesse et votre héritage passent à d'autres, ou se dispersent.",
      "Si vous mourez avec un enfant adulte, vous pouvez continuer à jouer comme cet enfant, dans le même monde.",
    ],
  },
  {
    id: "endings",
    heading: "Fins et succès",
    lines: [
      "L'histoire a dix fins. Chacune est jugée sur tout votre dossier — ce que vous avez fait, qui vous avez aidé, qui vous avez blessé.",
      "L'une des dix est la vraie fin. Elle n'est pas marquée. Vous le saurez quand toute la vérité sera sur la table.",
      "Si votre dossier ne correspond à aucune des dix, le jeu écrit une fin à partir de votre vraie vie dans la ville.",
      "Chaque fin a son propre succès et sa propre récompense. Ouvrez Honneurs pour voir ce que vous avez gagné et ce qui attend encore.",
      "Les niveaux montent jusqu'à 550, pour vous et pour tout le monde. Les points de compétence restent rares, donc chaque choix de compétence compte.",
    ],
  },
  {
    id: "stuck",
    heading: "Si vous êtes bloqué",
    lines: [
      "Pas d'argent ? Travaillez un jour, transportez des marchandises entre quartiers, acceptez des tâches d'inconnus, ou regardez le tableau des primes.",
      "Trop de chaleur avec la Garde ? Faites profil bas, payez un pot-de-vin, trouvez un abri, ou purger votre peine. La chaleur baisse à chaque aube.",
      "Tout le monde vous hait ? Faites de vraies bonnes actions. Payez ce que vous devez. Faites la faveur que demande celui qui garde rancune — ou acceptez ce que le refus apporte.",
      "Quelqu'un vient pour vous ? Gardez votre maison, gardez un protecteur près de vous, et lisez les avis — les complots murmurent une fois avant de tomber.",
      "Vous êtes mort ? C'est le jeu qui fonctionne comme prévu. Continuez comme votre enfant ou héritier, ou commencez une nouvelle vie. La ville se souvient de l'ancienne.",
    ],
  },
  {
    id: "language",
    heading: "À propos des langues",
    lines: [
      "Vous pouvez changer la langue en haut de cette page, ou dans les Réglages. La liste est la même aux deux endroits.",
      "Menus, boutons, messages du système, cette Aide et la leçon de démarrage rapide sont complets dans votre langue.",
      "Le long texte de l'histoire — scènes et narration — est écrit en anglais pour l'instant. Rien dans cette page ne prétend le contraire.",
      "Les gens de la ville qui partagent les langues de votre personnage peuvent dire une phrase dans ces langues. Le sens est toujours rendu clair.",
    ],
  },
];

const de: HelpSection[] = [
  {
    id: "welcome",
    heading: "Willkommen",
    lines: [
      "Dies ist ein Geschichten-Spiel. Du spielst einen Wächter in Vesskar, einer Hafenstadt.",
      "Du triffst Entscheidungen. Die Stadt erinnert sich an jede Entscheidung.",
      "Die Leute werden dich lieben, fürchten oder hassen — wegen dem, was du getan hast, nicht wegen eines Drehbuchs.",
      "Es gibt keine falsche Art zu spielen. Es gibt nur Konsequenzen.",
    ],
  },
  {
    id: "goal",
    heading: "Was ist das Ziel?",
    lines: [
      "Du wählst dein eigenes Ziel. Hier sind echte Ziele:",
      "Die Hauptgeschichte beenden und eines ihrer zehn Enden erreichen.",
      "Eine Familie gründen. Kinder großziehen. Eine Linie beginnen, die bleibt.",
      "Geschäfte aufbauen und reich und mächtig werden.",
      "Dem Gesetz dienen. Der Wache beitreten. Fälle bearbeiten, sogar heimlich, undercover.",
      "Oder selbst den Stuhl des Bösewichts nehmen.",
      "Nach einem Ende kannst du so lange in der Stadt weiterleben, wie du willst.",
    ],
  },
  {
    id: "framing",
    heading: "Anhängen — ein Verbrechen dem Falschen unterschieben",
    lines: [
      "Du kannst anderen etwas anhängen. Wenn du ein Verbrechen begangen hast, kannst du die Schuld auf jemand anderen schieben: Beweise platzieren, einen Zeugen lenken, Papiere fälschen oder die Wache auf die Person zeigen.",
      "Andere können dir auch etwas anhängen — und einander. Dieselben Regeln, dieselben Kosten, dieselben Risiken für alle.",
      "Die beschuldigte Person erlebt das Echte: Verhaftung, einen Prozess, in dem die platzierten Beweise zählen, und Gefängnis für dieses Verbrechen.",
      "Jede Falle kann auffliegen. Ermittler, Freunde der beschuldigten Person, die Zeitungen und das eigene Graben der Person kommen mit der Zeit näher. Die Tafel zeigt, wie schnell.",
      "Fliegt eine Falle auf, wird der Täter hart bestraft: Sein guter Name fällt, die Wache jagt ihn — und er bekommt die Gefängnisstrafe, die die beschuldigte Person bekommen hätte. Die beschuldigte Person wird freigesprochen, gedruckt, für alle zu lesen.",
      "Ein Täter kann sich schützen: die Spur verwischen, ein Alibi aufbauen, den Ermittler bestechen oder in Verruf bringen, Beweise vernichten oder neu platzieren, einen Mittelsmann nutzen oder sich verstecken. Jeder Weg kostet etwas, und keiner ist ein Versprechen.",
      "Wirst du beschuldigt, kannst du dich wehren: die Beweise anfechten, eigene Zeugen finden, ein Alibi schwören, den Ermittler bestechen oder selbst nach den Nähten graben. Wer tief genug gräbt, erfährt den Namen seines Täters.",
      "In einer geteilten Welt können sich Wardens auch gegenseitig etwas anhängen. Es gibt keinen Schutz davor — und auch kein kostenloses Davonkommen.",
    ],
  },
  {
    id: "how",
    heading: "So wird gespielt",
    lines: [
      "Lies die Szene. Dann wähle eine der Auswahlmöglichkeiten darunter.",
      "Oder nutze das Feld unter der Szene und schreibe alles, was du tun oder sagen willst.",
      "Kurze Antworten funktionieren. Wenn dich jemand etwas gefragt hat, wird „ja“, „ok“ oder „mach es“ verstanden.",
      "Jede Entscheidung lässt die Zeit vorangehen. Vier Teile machen einen Tag: Morgengrauen, Tag, Dämmerung, Nacht.",
      "Im Morgengrauen rechnet die ganze Stadt ab — Familien, Geschäfte, Groll und Nachrichten bewegen sich.",
      "Ruhe dich aus, wenn du müde bist. Iss. Heile deine Wunden. Das Krankenhaus behandelt jeden, gut oder böse.",
    ],
  },
  {
    id: "buttons",
    heading: "Knöpfe und Bildschirme",
    lines: [
      "Der Titelbildschirm hält deine gespeicherten Spiele, deine Enden, deine Ehrungen und die Einstellungen.",
      "Im Spiel halten die Bereiche unter der Szene jeden Teil des Stadtlebens: Leute, Familie, Handel, das Gesetz, deine Geschäfte und mehr.",
      "Leute zeigt jede Person: was sie von dir denkt und wo sie ist.",
      "Der Kodex hält die Lebensgeschichten der Leute, dein Tagebuch, deinen Stammbaum und deine eigene Geschichte bis hierher.",
      "Ehrungen zeigt deine Erfolge — die, die du verdient hast, und die, die noch warten.",
      "Einstellungen hält großen Text, hohen Kontrast, Hinweise und Tipps an oder aus, und die Sprachenliste.",
    ],
  },
  {
    id: "karma",
    heading: "Karma — wie es wirklich funktioniert",
    lines: [
      "Karma ist deine moralische Bilanz. Es ist keine Höflichkeitsnote.",
      "Kleine Dinge bewegen nichts: Smalltalk, Feilschen, ein grobes Wort.",
      "Echte Taten bewegen es: Schaden, Hilfe, Verrat, Gnade, Grausamkeit — gewogen nach dem, was auf dem Spiel stand.",
      "Ein Unfall ist nicht böse. Eine gescheiterte Rettung ist keine Sünde.",
      "Dieselbe kleine Freundlichkeit immer wieder zu wiederholen, zählt irgendwann nicht mehr. Gutes, das etwas kostet — gegebenes Gold, eingegangenes Risiko, Gnade für einen Feind — zählt immer.",
      "Schlechtes Karma kann man mit guten Taten zurückgehen. Es ist langsam, und manche Leute verlangen einen Gefallen, bevor sie vergeben.",
    ],
  },
  {
    id: "stories",
    heading: "Die drei Geschichten",
    lines: [
      "Drei Geschichten laufen durch diese Stadt, und sie hängen zusammen.",
      "Erstens: der Bösewicht auf dem Stuhl und die Leute, die dem Stuhl dienen. Jeder von ihnen ist ein ganzer Mensch — mit einer Vergangenheit, einer Familie, Dingen, die er will, und Dingen, die ihm wehtun. Sie sind nicht einfach nur „Bösewichte“.",
      "Zweitens: ein stiller Mann, der die tiefsten Geheimnisse der Regierung kennt. Er nahm die Geheimnisse und lehnte das Geld und die Macht ab, die dazugehörten. Die Regierung will ihn zum Schweigen bringen. Aber der Name seiner Familie ist zu berühmt, um ihn anzurühren — also warten beide Seiten, beobachten und suchen einen sicheren Weg, sich zu bewegen. Dieses Warten heißt die Pattsituation.",
      "Drittens: die Regierung selbst — und die geheime Regierung in ihr, die jeden Bürger bewertet und ihre schlimmsten Taten verbirgt.",
      "Jeder in diesen Geschichten kann fallen. Jede große Figur kann besiegt, ausgeschaltet oder verhaftet werden — für kurze Zeit oder für immer — wie es das Verbrechen verdient. Richter, Kaution und Gefängnis sind echt, für sie und für dich.",
    ],
  },
  {
    id: "family",
    heading: "Familie und Kinder",
    lines: [
      "Du kannst einen Partner haben, heiraten und Kinder großziehen. Kinder brauchen Fürsorge, bis sie alt genug sind, selbst zu denken.",
      "Dann wählen sie ihren eigenen Weg — gut oder böse, fleißig oder faul. Auch die Kinder der Leute, die du getötet hast, wählen: manche vergeben, manche hassen, manche kommen zur Rache, und manche wenden sich gegen die Erinnerung an ihre eigenen Eltern.",
      "Jeder darf sich auch entscheiden, niemals Kinder zu haben. Das Spiel zwingt es nie. Aber eine Linie ohne Kinder endet mit dir: dein Name, dein Reichtum und dein Erbe gehen an andere oder zerstreuen sich.",
      "Wenn du mit einem erwachsenen Kind stirbst, kannst du als dieses Kind weiterspielen, in derselben Welt.",
    ],
  },
  {
    id: "endings",
    heading: "Enden und Erfolge",
    lines: [
      "Die Geschichte hat zehn Enden. Jedes wird nach deiner ganzen Bilanz beurteilt — was du getan hast, wem du geholfen hast, wem du geschadet hast.",
      "Eines der zehn ist das wahre Ende. Es ist nicht markiert. Du wirst es wissen, wenn die ganze Wahrheit auf dem Tisch liegt.",
      "Wenn deine Bilanz zu keinem der zehn passt, schreibt das Spiel ein Ende aus deinem echten Leben in der Stadt.",
      "Jedes Ende hat seinen eigenen Erfolg und seine eigene Belohnung. Öffne Ehrungen, um zu sehen, was du verdient hast und was noch wartet.",
      "Stufen gehen bis 550, für dich und für jeden. Fertigkeitspunkte bleiben selten, also zählt jede Wahl einer Fertigkeit.",
    ],
  },
  {
    id: "stuck",
    heading: "Wenn du festhängst",
    lines: [
      "Kein Geld? Arbeite einen Tagesjob, trage Fracht zwischen den Bezirken, nimm Aufgaben von Fremden an oder schau ans Kopfgeldbrett.",
      "Zu viel Hitze bei der Wache? Halte dich bedeckt, zahle eine Bestechung, finde Unterschlupf oder sitze die Strafe ab. Die Hitze sinkt bei jedem Morgengrauen.",
      "Alle hassen dich? Tue echte gute Taten. Zahle, was du schuldest. Tu den Gefallen, den ein Grollträger verlangt — oder nimm an, was eine Weigerung bringt.",
      "Jemand hat es auf dich abgesehen? Bewache dein Zuhause, halte einen Beschützer nahe und lies die Hinweise — Pläne flüstern einmal, bevor sie zuschlagen.",
      "Du bist gestorben? So funktioniert das Spiel. Spiele als dein Kind oder Erbe weiter, oder beginne ein neues Leben. Die Stadt erinnert sich an das alte.",
    ],
  },
  {
    id: "language",
    heading: "Über Sprachen",
    lines: [
      "Du kannst die Sprache oben auf dieser Seite ändern, oder in den Einstellungen. Die Liste ist an beiden Orten dieselbe.",
      "Menüs, Knöpfe, Systemnachrichten, diese Hilfe und die Schnellstart-Lektion sind vollständig in deiner Sprache.",
      "Der lange Text der Geschichte — Szenen und Erzählung — ist vorerst auf Englisch geschrieben. Nichts auf dieser Seite tut so, als wäre es anders.",
      "Leute in der Stadt, die die Sprachen deiner Figur teilen, können einen Satz in ihnen sprechen. Die Bedeutung wird immer klar gemacht.",
    ],
  },
];

const pt: HelpSection[] = [
  {
    id: "welcome",
    heading: "Bem-vindo",
    lines: [
      "Isto é um jogo de história. Jogas como Guardião em Vesskar, uma cidade portuária.",
      "Fazes escolhas. A cidade lembra-se de cada escolha.",
      "As pessoas vão amar-te, temer-te ou odiar-te — pelo que fizeste, não por um guião.",
      "Não há uma forma errada de jogar. Só há consequências.",
    ],
  },
  {
    id: "goal",
    heading: "Qual é o objetivo?",
    lines: [
      "Escolhes o teu próprio objetivo. Estes são reais:",
      "Terminar a história principal e chegar a um dos seus dez finais.",
      "Formar uma família. Criar filhos. Começar uma linha que dure.",
      "Criar negócios e tornar-te rico e poderoso.",
      "Servir a lei. Juntar-te à Guarda. Trabalhar casos, até em segredo, infiltrado.",
      "Ou tomar tu mesmo a cadeira do vilão.",
      "Depois de um final, podes continuar a viver na cidade o tempo que quiseres.",
    ],
  },
  {
    id: "framing",
    heading: "Incriminar — pôr um crime no nome errado",
    lines: [
      "Você pode incriminar pessoas. Se cometeu um crime, pode pôr a culpa em outra pessoa: plantar provas, guiar uma testemunha, falsificar papéis ou apontar a Guarda para ela.",
      "Outros também podem incriminar você — e uns aos outros. As mesmas regras, os mesmos custos e os mesmos riscos para todos.",
      "A pessoa incriminada enfrenta o real: prisão, um julgamento onde as provas plantadas contam, e tempo de prisão por esse crime.",
      "Toda armação pode ser descoberta. Investigadores, amigos do incriminado, os jornais e as próprias buscas da pessoa se aproximam com o tempo. O painel de Incriminação mostra a velocidade.",
      "Se uma armação é descoberta, o culpado é punido com dureza: seu bom nome cai, a Guarda o persegue — e ele recebe a sentença de prisão que o incriminado iria receber. O incriminado é inocentado, por escrito, para todos lerem.",
      "Quem incrimina pode se proteger: limpar o rastro, construir um álibi, subornar ou desacreditar o investigador, destruir ou replantar provas, usar um intermediário ou se esconder. Cada caminho custa algo, e nenhum é uma promessa.",
      "Se você for incriminado, pode se defender: contestar as provas, encontrar suas próprias testemunhas, jurar um álibi, subornar o investigador ou cavar você mesmo as costuras da armação. Cavar fundo o bastante revela o nome de quem incriminou você.",
      "Em um mundo compartilhado, Wardens também podem incriminar uns aos outros. Não há proteção contra isso — e também não há impunidade.",
    ],
  },
  {
    id: "how",
    heading: "Como jogar",
    lines: [
      "Lê a cena. Depois escolhe uma das opções por baixo dela.",
      "Ou usa a caixa sob a cena e escreve o que quiseres fazer ou dizer.",
      "Respostas curtas funcionam. Se alguém te fez uma pergunta, escrever «sim», «ok» ou «faz isso» é compreendido.",
      "Cada escolha faz o tempo avançar. Quatro partes fazem um dia: amanhecer, dia, entardecer, noite.",
      "Ao amanhecer, toda a cidade acerta as suas contas — famílias, negócios, rancores e notícias mexem-se.",
      "Descansa quando estiveres cansado. Come. Cura as tuas feridas. O hospital trata todos, bons ou maus.",
    ],
  },
  {
    id: "buttons",
    heading: "Botões e ecrãs",
    lines: [
      "O ecrã de título guarda os teus jogos guardados, os teus finais, as tuas Honras e as Definições.",
      "No jogo, os painéis sob a cena guardam cada parte da vida da cidade: Gente, Família, Comércio, a Lei, os teus Negócios e mais.",
      "Gente mostra cada pessoa: o que pensa de ti e onde está.",
      "O Códice guarda as histórias de vida das pessoas, o teu diário, a tua árvore familiar e a tua própria história até agora.",
      "Honras mostra as tuas conquistas — as que ganhaste e as que ainda esperam.",
      "Definições guarda o texto grande, o contraste alto, as ajudas e dicas ligadas ou não, e a lista de idiomas.",
    ],
  },
  {
    id: "karma",
    heading: "Karma — como funciona a sério",
    lines: [
      "O karma é o teu registo moral. Não é uma nota de boas maneiras.",
      "Coisas pequenas não mexem nada: conversas, regatear, uma palavra rude.",
      "Atos reais mexem-no: dano, ajuda, traição, misericórdia, crueldade — pesados pelo que estava em jogo.",
      "Um acidente não é maldade. Um salvamento falhado não é um pecado.",
      "Repetir a mesma pequena bondade deixa de contar. O bem que custa — ouro dado, risco assumido, misericórdia com um inimigo — conta sempre.",
      "O mau karma pode ser desfeito com boas ações. É lento, e algumas pessoas vão pedir um favor antes de perdoar.",
    ],
  },
  {
    id: "stories",
    heading: "As três histórias",
    lines: [
      "Três histórias correm por esta cidade, e estão ligadas entre si.",
      "Primeira: o vilão na cadeira, e as pessoas que servem a cadeira. Cada uma é uma pessoa completa — com um passado, uma família, coisas que quer e coisas que a magoam. Não são apenas «vilões».",
      "Segunda: um homem calmo que conhece os segredos mais profundos do governo. Ficou com os segredos e recusou o dinheiro e o poder que vinham com eles. O governo quer silenciá-lo. Mas o nome da família dele é famoso demais para tocar — por isso os dois lados esperam, vigiam e procuram uma forma segura de se mexer. Essa espera chama-se o impasse.",
      "Terceira: o próprio governo — e o governo secreto dentro dele, que pontua cada cidadão e esconde os seus piores atos.",
      "Todos nestas histórias podem cair. Cada figura importante pode ser vencida, eliminada ou presa — por pouco tempo, ou para sempre — como o crime merece. Juízes, fianças e prisão são reais, para eles e para ti.",
    ],
  },
  {
    id: "family",
    heading: "Família e filhos",
    lines: [
      "Podes ter parceiro, casar e criar filhos. As crianças precisam de cuidados até terem idade para pensar por si mesmas.",
      "Depois escolhem o seu próprio caminho — bom ou mau, trabalhador ou preguiçoso. Os filhos das pessoas que mataste também escolhem: alguns perdoam, alguns odeiam, alguns vêm por vingança, e alguns voltam-se contra a memória do próprio pai ou mãe.",
      "Qualquer pessoa pode também escolher nunca ter filhos. O jogo nunca força isso. Mas uma linha sem filhos termina contigo: o teu nome, a tua riqueza e a tua herança passam para outros, ou dispersam-se.",
      "Se morreres com um filho adulto, podes continuar a jogar como esse filho, no mesmo mundo.",
    ],
  },
  {
    id: "endings",
    heading: "Finais e conquistas",
    lines: [
      "A história tem dez finais. Cada um é julgado por todo o teu registo — o que fizeste, quem ajudaste, quem prejudicaste.",
      "Um dos dez é o final verdadeiro. Não está marcado. Saberás quando toda a verdade estiver sobre a mesa.",
      "Se o teu registo não encaixar em nenhum dos dez, o jogo escreve um final a partir da tua vida real na cidade.",
      "Cada final tem a sua própria conquista e recompensa. Abre Honras para veres o que ganhaste e o que ainda espera.",
      "Os níveis vão até 550, para ti e para todos. Os pontos de habilidade são raros, por isso cada escolha de habilidade importa.",
    ],
  },
  {
    id: "stuck",
    heading: "Se estiveres preso",
    lines: [
      "Sem dinheiro? Trabalha num emprego diário, leva carga entre distritos, aceita tarefas de estranhos ou vê o quadro de recompensas.",
      "Demasiada pressão da Guarda? Mantém-te discreto, paga um suborno, encontra abrigo ou cumpre a pena. A pressão desce a cada amanhecer.",
      "Todos te odeiam? Faz boas ações a sério. Paga o que deves. Faz o favor que quem guarda rancor pede — ou aceita o que a recusa traz.",
      "Alguém vem atrás de ti? Protege a tua casa, mantém um protetor por perto e lê os avisos — os planos sussurram uma vez antes de cair.",
      "Morreste? É assim que o jogo funciona. Continua como o teu filho ou herdeiro, ou começa uma vida nova. A cidade lembra-se da antiga.",
    ],
  },
  {
    id: "language",
    heading: "Sobre os idiomas",
    lines: [
      "Podes mudar o idioma no topo desta página, ou nas Definições. A lista é a mesma nos dois lugares.",
      "Menus, botões, mensagens do sistema, esta Ajuda e a lição de início rápido estão completos no teu idioma.",
      "O texto longo da história — cenas e narração — está escrito em inglês por agora. Nada nesta página finge o contrário.",
      "As pessoas da cidade que partilham os idiomas da tua personagem podem dizer uma frase neles. O significado é sempre tornado claro.",
    ],
  },
];

const it: HelpSection[] = [
  {
    id: "welcome",
    heading: "Benvenuto",
    lines: [
      "Questo è un gioco di storia. Giochi come Guardiano a Vesskar, una città portuale.",
      "Fai delle scelte. La città ricorda ogni scelta.",
      "La gente ti amerà, ti temerà o ti odierà — per quello che hai fatto, non per un copione.",
      "Non esiste un modo sbagliato di giocare. Esistono solo conseguenze.",
    ],
  },
  {
    id: "goal",
    heading: "Qual è l'obiettivo?",
    lines: [
      "Scegli tu il tuo obiettivo. Questi sono reali:",
      "Finire la storia principale e raggiungere uno dei suoi dieci finali.",
      "Formare una famiglia. Crescere figli. Iniziare una linea che dura.",
      "Costruire attività e diventare ricco e potente.",
      "Servire la legge. Entrare nella Guardia. Lavorare sui casi, anche in segreto, sotto copertura.",
      "O prendere tu stesso la sedia del cattivo.",
      "Dopo un finale, puoi continuare a vivere in città quanto vuoi.",
    ],
  },
  {
    id: "how",
    heading: "Come si gioca",
    lines: [
      "Leggi la scena. Poi scegli una delle scelte sotto di essa.",
      "Oppure usa la casella sotto la scena e scrivi tutto ciò che vuoi fare o dire.",
      "Le risposte brevi funzionano. Se qualcuno ti ha fatto una domanda, scrivere «sì», «ok» o «fallo» viene capito.",
      "Ogni scelta fa avanzare il tempo. Quattro parti fanno un giorno: alba, giorno, tramonto, notte.",
      "All'alba, tutta la città regola i suoi conti — famiglie, attività, rancori e notizie si muovono.",
      "Riposa quando sei stanco. Mangia. Cura le tue ferite. L'ospedale cura tutti, buoni o cattivi.",
    ],
  },
  {
    id: "buttons",
    heading: "Pulsanti e schermate",
    lines: [
      "La schermata del titolo tiene i tuoi giochi salvati, i tuoi finali, i tuoi Onori e le Impostazioni.",
      "Nel gioco, i pannelli sotto la scena tengono ogni parte della vita della città: Persone, Famiglia, Commercio, la Legge, le tue Attività e altro.",
      "Persone mostra ogni persona: cosa pensa di te e dove si trova.",
      "Il Codice tiene le storie di vita delle persone, il tuo diario, il tuo albero familiare e la tua storia finora.",
      "Onori mostra i tuoi traguardi — quelli che hai guadagnato e quelli che aspettano ancora.",
      "Impostazioni tiene il testo grande, il contrasto alto, gli aiuti e i consigli accesi o spenti, e la lista delle lingue.",
    ],
  },
  {
    id: "karma",
    heading: "Karma — come funziona davvero",
    lines: [
      "Il karma è il tuo registro morale. Non è un voto di buone maniere.",
      "Le cose piccole non muovono nulla: chiacchiere, contrattazioni, una parola scortese.",
      "Le azioni reali lo muovono: danno, aiuto, tradimento, pietà, crudeltà — pesati da ciò che era in gioco.",
      "Un incidente non è malvagità. Un salvataggio fallito non è un peccato.",
      "Ripetere la stessa piccola gentilezza smette di contare. Il bene che costa — oro dato, rischio corso, pietà per un nemico — conta sempre.",
      "Il cattivo karma si può percorrere all'indietro con buone azioni. È lento, e alcune persone chiederanno un favore prima di perdonare.",
    ],
  },
  {
    id: "stories",
    heading: "Le tre storie",
    lines: [
      "Tre storie attraversano questa città, e sono legate tra loro.",
      "Prima: il cattivo sulla sedia, e le persone che servono la sedia. Ognuno di loro è una persona intera — con un passato, una famiglia, cose che vuole e cose che lo feriscono. Non sono solo «cattivi».",
      "Seconda: un uomo tranquillo che conosce i segreti più profondi del governo. Ha preso i segreti e ha rifiutato il denaro e il potere che li accompagnavano. Il governo lo vuole zitto. Ma il nome della sua famiglia è troppo famoso per essere toccato — così entrambe le parti aspettano, osservano e cercano un modo sicuro per muoversi. Questa attesa si chiama la situazione di stallo.",
      "Terza: il governo stesso — e il governo segreto al suo interno, che dà un punteggio a ogni cittadino e nasconde le sue azioni peggiori.",
      "Tutti in queste storie possono cadere. Ogni figura importante può essere sconfitta, eliminata o arrestata — per poco tempo, o per sempre — come merita il crimine. Giudici, cauzioni e prigione sono reali, per loro e per te.",
    ],
  },
  {
    id: "family",
    heading: "Famiglia e figli",
    lines: [
      "Puoi avere un partner, sposarti e crescere figli. I bambini hanno bisogno di cure finché non sono abbastanza grandi da pensare da soli.",
      "Poi scelgono la loro strada — buona o cattiva, laboriosa o pigra. Anche i figli delle persone che hai ucciso scelgono: alcuni perdonano, alcuni odiano, alcuni vengono per vendetta, e alcuni si rivoltano contro la memoria del proprio genitore.",
      "Chiunque può anche scegliere di non avere mai figli. Il gioco non lo forza mai. Ma una linea senza figli finisce con te: il tuo nome, la tua ricchezza e la tua eredità passano ad altri, o si disperdono.",
      "Se muori con un figlio adulto, puoi continuare a giocare come quel figlio, nello stesso mondo.",
    ],
  },
  {
    id: "endings",
    heading: "Finali e traguardi",
    lines: [
      "La storia ha dieci finali. Ognuno è giudicato da tutto il tuo registro — cosa hai fatto, chi hai aiutato, chi hai danneggiato.",
      "Uno dei dieci è il finale vero. Non è segnato. Lo saprai quando tutta la verità sarà sul tavolo.",
      "Se il tuo registro non corrisponde a nessuno dei dieci, il gioco scrive un finale dalla tua vita reale in città.",
      "Ogni finale ha il suo traguardo e la sua ricompensa. Apri Onori per vedere cosa hai guadagnato e cosa aspetta ancora.",
      "I livelli arrivano a 550, per te e per tutti. I punti abilità restano rari, quindi ogni scelta di abilità conta.",
    ],
  },
  {
    id: "stuck",
    heading: "Se sei bloccato",
    lines: [
      "Niente soldi? Lavora a un lavoro giornaliero, porta merci tra i distretti, accetta incarichi da sconosciuti o guarda la bacheca delle taglie.",
      "Troppa pressione dalla Guardia? Tieni un profilo basso, paga una tangente, trova rifugio o sconta la pena. La pressione cala a ogni alba.",
      "Tutti ti odiano? Fai buone azioni vere. Paga ciò che devi. Fai il favore che chiede chi porta rancore — o accetta ciò che il rifiuto porta.",
      "Qualcuno viene a prenderti? Proteggi la tua casa, tieni un protettore vicino e leggi gli avvisi — i piani sussurrano una volta prima di colpire.",
      "Sei morto? È così che funziona il gioco. Continua come tuo figlio o erede, o inizia una nuova vita. La città ricorda quella vecchia.",
    ],
  },
  {
    id: "language",
    heading: "Sulle lingue",
    lines: [
      "Puoi cambiare la lingua in cima a questa pagina, o nelle Impostazioni. La lista è la stessa in entrambi i posti.",
      "Menu, pulsanti, messaggi di sistema, questo Aiuto e la lezione di avvio rapido sono completi nella tua lingua.",
      "Il testo lungo della storia — scene e narrazione — è scritto in inglese per ora. Niente in questa pagina finge il contrario.",
      "Le persone in città che condividono le lingue del tuo personaggio possono dire una frase in quelle lingue. Il significato è sempre reso chiaro.",
    ],
  },
];

const nl: HelpSection[] = [
  {
    id: "welcome",
    heading: "Welkom",
    lines: [
      "Dit is een verhaalspel. Je speelt een Wachter in Vesskar, een havenstad.",
      "Je maakt keuzes. De stad onthoudt elke keuze.",
      "Mensen zullen van je houden, je vrezen of je haten — om wat je deed, niet om een script.",
      "Er is geen verkeerde manier om te spelen. Er zijn alleen gevolgen.",
    ],
  },
  {
    id: "goal",
    heading: "Wat is het doel?",
    lines: [
      "Je kiest je eigen doel. Dit zijn echte doelen:",
      "Het hoofdverhaal afmaken en een van de tien eindes bereiken.",
      "Een gezin stichten. Kinderen grootbrengen. Een lijn beginnen die blijft.",
      "Bedrijven bouwen en rijk en machtig worden.",
      "De wet dienen. Bij de Wacht gaan. Zaken bewerken, zelfs in het geheim, undercover.",
      "Of zelf de stoel van de schurk nemen.",
      "Na een einde kun je zo lang in de stad blijven leven als je wilt.",
    ],
  },
  {
    id: "how",
    heading: "Zo speel je",
    lines: [
      "Lees de scène. Kies dan een van de keuzes eronder.",
      "Of gebruik het vak onder de scène en typ alles wat je wilt doen of zeggen.",
      "Korte antwoorden werken. Als iemand je iets vroeg, wordt “ja”, “ok” of “doe het” begrepen.",
      "Elke keuze laat de tijd vooruitgaan. Vier delen maken een dag: dageraad, dag, schemering, nacht.",
      "Bij dageraad rekent de hele stad af — gezinnen, bedrijven, wrok en nieuws bewegen allemaal.",
      "Rust als je moe bent. Eet. Heel je wonden. Het ziekenhuis behandelt iedereen, goed of slecht.",
    ],
  },
  {
    id: "buttons",
    heading: "Knoppen en schermen",
    lines: [
      "Het titelscherm houdt je opgeslagen spellen, je eindes, je Eerbewijzen en Instellingen.",
      "In het spel houden de panelen onder de scène elk deel van het stadsleven: Mensen, Gezin, Handel, de Wet, je Bedrijven en meer.",
      "Mensen toont elke persoon: wat ze van je denken en waar ze zijn.",
      "De Codex houdt de levensverhalen van mensen, je dagboek, je stamboom en je eigen verhaal tot nu toe.",
      "Eerbewijzen toont je prestaties — die je hebt verdiend en die nog wachten.",
      "Instellingen houdt grote tekst, hoog contrast, hints en tips aan of uit, en de talenlijst.",
    ],
  },
  {
    id: "karma",
    heading: "Karma — hoe het echt werkt",
    lines: [
      "Karma is je morele staat. Het is geen beleefdheidscijfer.",
      "Kleine dingen bewegen niets: praatjes, afdingen, een grof woord.",
      "Echte daden bewegen het: schade, hulp, verraad, genade, wreedheid — gewogen naar wat er op het spel stond.",
      "Een ongeluk is niet kwaad. Een mislukte redding is geen zonde.",
      "Dezelfde kleine vriendelijkheid blijven herhalen telt op een gegeven moment niet meer. Goed dat iets kost — gegeven goud, genomen risico, genade voor een vijand — telt altijd.",
      "Slecht karma kun je met goede daden teruglopen. Het is langzaam, en sommige mensen vragen een gunst voordat ze vergeven.",
    ],
  },
  {
    id: "stories",
    heading: "De drie verhalen",
    lines: [
      "Drie verhalen lopen door deze stad, en ze hangen samen.",
      "Eén: de schurk op de stoel, en de mensen die de stoel dienen. Ieder van hen is een heel mens — met een verleden, een gezin, dingen die ze willen en dingen die hen pijn doen. Ze zijn niet zomaar “schurken”.",
      "Twee: een stille man die de diepste geheimen van de regering kent. Hij nam de geheimen en weigerde het geld en de macht die erbij hoorden. De regering wil hem stil hebben. Maar de naam van zijn familie is te beroemd om aan te raken — dus wachten beide kanten, kijken toe en zoeken een veilige manier om te bewegen. Dat wachten heet de patstelling.",
      "Drie: de regering zelf — en de geheime regering erin, die elke burger een score geeft en haar ergste daden verbergt.",
      "Iedereen in deze verhalen kan vallen. Elke belangrijke figuur kan worden verslagen, uitgeschakeld of gearresteerd — voor korte tijd, of voor het leven — zoals de misdaad verdient. Rechters, borg en gevangenis zijn echt, voor hen en voor jou.",
    ],
  },
  {
    id: "family",
    heading: "Gezin en kinderen",
    lines: [
      "Je kunt een partner hebben, trouwen en kinderen grootbrengen. Kinderen hebben zorg nodig tot ze oud genoeg zijn om zelf te denken.",
      "Dan kiezen ze hun eigen weg — goed of slecht, hardwerkend of lui. De kinderen van mensen die je hebt gedood kiezen ook: sommigen vergeven, sommigen haten, sommigen komen voor wraak, en sommigen keren zich tegen de herinnering aan hun eigen ouder.",
      "Iedereen mag ook kiezen om nooit kinderen te hebben. Het spel dwingt het nooit. Maar een lijn zonder kinderen eindigt met jou: je naam, je rijkdom en je erfgoed gaan naar anderen, of verstrooien.",
      "Als je sterft met een volwassen kind, kun je als dat kind verder spelen, in dezelfde wereld.",
    ],
  },
  {
    id: "endings",
    heading: "Eindes en prestaties",
    lines: [
      "Het verhaal heeft tien eindes. Elk wordt beoordeeld op je hele staat — wat je deed, wie je hielp, wie je schaadde.",
      "Een van de tien is het ware einde. Het is niet gemarkeerd. Je weet het als de hele waarheid op tafel ligt.",
      "Als je staat bij geen van de tien past, schrijft het spel een einde uit je echte leven in de stad.",
      "Elk einde heeft zijn eigen prestatie en beloning. Open Eerbewijzen om te zien wat je hebt verdiend en wat nog wacht.",
      "Niveaus gaan tot 550, voor jou en voor iedereen. Vaardigheidspunten blijven zeldzaam, dus elke keuze van vaardigheid telt.",
    ],
  },
  {
    id: "stuck",
    heading: "Als je vastzit",
    lines: [
      "Geen geld? Werk een dagbaan, vervoer vracht tussen districten, neem taken van vreemden aan of kijk op het premiebord.",
      "Te veel hitte bij de Wacht? Blijf onopvallend, betaal een steekpenning, vind onderdak of zit de straf uit. De hitte daalt bij elke dageraad.",
      "Iedereen haat je? Doe echte goede daden. Betaal wat je schuldig bent. Doe de gunst die een wrokdrager vraagt — of aanvaard wat weigeren brengt.",
      "Iemand komt je halen? Bewaak je huis, houd een beschermer dichtbij en lees de berichten — plannen fluisteren één keer voordat ze toeslaan.",
      "Je bent gestorven? Zo werkt het spel. Ga verder als je kind of erfgenaam, of begin een nieuw leven. De stad onthoudt het oude.",
    ],
  },
  {
    id: "language",
    heading: "Over talen",
    lines: [
      "Je kunt de taal bovenaan deze pagina veranderen, of in Instellingen. De lijst is op beide plaatsen dezelfde.",
      "Menu's, knoppen, systeemberichten, deze Hulp en de snelstartles zijn volledig in jouw taal.",
      "De lange tekst van het verhaal — scènes en vertelling — is voorlopig in het Engels geschreven. Niets op deze pagina doet alsof dat anders is.",
      "Mensen in de stad die de talen van je personage delen, kunnen een zin in die talen spreken. De betekenis wordt altijd duidelijk gemaakt.",
    ],
  },
];

const pl: HelpSection[] = [
  {
    id: "welcome",
    heading: "Witaj",
    lines: [
      "To jest gra fabularna. Grasz Strażnikiem w Vesskar, mieście portowym.",
      "Podejmujesz decyzje. Miasto pamięta każdą decyzję.",
      "Ludzie będą cię kochać, bać się ciebie lub cię nienawidzić — za to, co zrobiłeś, nie za scenariusz.",
      "Nie ma złego sposobu grania. Są tylko konsekwencje.",
    ],
  },
  {
    id: "goal",
    heading: "Jaki jest cel?",
    lines: [
      "Sam wybierasz swój cel. Oto prawdziwe cele:",
      "Ukończyć główną historię i dojść do jednego z jej dziesięciu zakończeń.",
      "Założyć rodzinę. Wychować dzieci. Zacząć linię, która przetrwa.",
      "Budować firmy i stać się bogatym i potężnym.",
      "Służyć prawu. Wstąpić do Straży. Pracować nad sprawami, nawet w tajemnicy, pod przykrywką.",
      "Albo samemu zająć krzesło złoczyńcy.",
      "Po zakończeniu możesz dalej żyć w mieście tak długo, jak chcesz.",
    ],
  },
  {
    id: "how",
    heading: "Jak grać",
    lines: [
      "Przeczytaj scenę. Potem wybierz jedną z opcji pod nią.",
      "Albo użyj pola pod sceną i wpisz wszystko, co chcesz zrobić lub powiedzieć.",
      "Krótkie odpowiedzi działają. Jeśli ktoś zadał ci pytanie, wpisanie „tak”, „ok” lub „zrób to” jest zrozumiałe.",
      "Każda decyzja przesuwa czas do przodu. Cztery części tworzą dzień: świt, dzień, zmierzch, noc.",
      "O świcie całe miasto rozlicza swoje rachunki — rodziny, firmy, urazy i wiadomości poruszają się.",
      "Odpoczywaj, gdy jesteś zmęczony. Jedz. Lecz swoje rany. Szpital leczy każdego, dobrego czy złego.",
    ],
  },
  {
    id: "buttons",
    heading: "Przyciski i ekrany",
    lines: [
      "Ekran tytułowy trzyma twoje zapisane gry, twoje zakończenia, twoje Odznaczenia i Ustawienia.",
      "W grze panele pod sceną trzymają każdą część życia miasta: Ludzie, Rodzina, Handel, Prawo, twoje Firmy i więcej.",
      "Ludzie pokazują każdą osobę: co o tobie myśli i gdzie jest.",
      "Kodeks trzyma historie życia ludzi, twój dziennik, twoje drzewo rodzinne i twoją własną historię do tej pory.",
      "Odznaczenia pokazują twoje osiągnięcia — te, które zdobyłeś, i te, które jeszcze czekają.",
      "Ustawienia trzymają duży tekst, wysoki kontrast, podpowiedzi i wskazówki włączone lub wyłączone oraz listę języków.",
    ],
  },
  {
    id: "karma",
    heading: "Karma — jak to naprawdę działa",
    lines: [
      "Karma to twój zapis moralny. To nie jest ocena za grzeczność.",
      "Małe rzeczy niczego nie poruszają: pogawędki, targowanie się, jedno niegrzeczne słowo.",
      "Prawdziwe czyny ją poruszają: krzywda, pomoc, zdrada, litość, okrucieństwo — ważone tym, co było stawką.",
      "Wypadek nie jest złem. Nieudana akcja ratunkowa nie jest grzechem.",
      "Powtarzanie tej samej małej uprzejmości w końcu przestaje się liczyć. Dobro, które kosztuje — oddane złoto, podjęte ryzyko, litość dla wroga — liczy się zawsze.",
      "Złą karmę można cofnąć dobrymi czynami. To powolne, a niektórzy ludzie poproszą o przysługę, zanim przebaczą.",
    ],
  },
  {
    id: "stories",
    heading: "Trzy historie",
    lines: [
      "Trzy historie biegną przez to miasto i są ze sobą powiązane.",
      "Pierwsza: złoczyńca na krześle i ludzie, którzy służą krzesłu. Każdy z nich jest pełną osobą — z przeszłością, rodziną, rzeczami, których chce, i rzeczami, które go bolą. Nie są po prostu „złoczyńcami”.",
      "Druga: cichy człowiek, który zna najgłębsze sekrety rządu. Wziął sekrety i odrzucił pieniądze oraz władzę, które z nimi przychodziły. Rząd chce go uciszyć. Ale nazwisko jego rodziny jest zbyt sławne, by go tknąć — więc obie strony czekają, obserwują i szukają bezpiecznego sposobu, by się ruszyć. To czekanie nazywa się patem.",
      "Trzecia: sam rząd — i tajny rząd w jego wnętrzu, który punktuje każdego obywatela i ukrywa swoje najgorsze czyny.",
      "Każdy w tych historiach może upaść. Każda ważna postać może zostać pokonana, usunięta lub aresztowana — na krótko albo na zawsze — tak, jak zasługuje zbrodnia. Sędziowie, kaucje i więzienie są prawdziwe, dla nich i dla ciebie.",
    ],
  },
  {
    id: "family",
    heading: "Rodzina i dzieci",
    lines: [
      "Możesz mieć partnera, ożenić się i wychowywać dzieci. Dzieci potrzebują opieki, dopóki nie są dość duże, by myśleć samodzielnie.",
      "Potem wybierają własną drogę — dobrą lub złą, pracowitą lub leniwą. Dzieci ludzi, których zabiłeś, też wybierają: niektórzy przebaczają, niektórzy nienawidzą, niektórzy przychodzą po zemstę, a niektórzy zwracają się przeciw pamięci własnego rodzica.",
      "Każdy może też wybrać, by nigdy nie mieć dzieci. Gra nigdy tego nie wymusza. Ale linia bez dzieci kończy się na tobie: twoje imię, bogactwo i dziedzictwo przechodzą na innych albo się rozpraszają.",
      "Jeśli umrzesz, mając dorosłe dziecko, możesz dalej grać jako to dziecko, w tym samym świecie.",
    ],
  },
  {
    id: "endings",
    heading: "Zakończenia i osiągnięcia",
    lines: [
      "Historia ma dziesięć zakończeń. Każde jest oceniane po całym twoim zapisie — co zrobiłeś, komu pomogłeś, kogo skrzywdziłeś.",
      "Jedno z dziesięciu jest prawdziwym zakończeniem. Nie jest oznaczone. Będziesz wiedział, gdy cała prawda leży na stole.",
      "Jeśli twój zapis nie pasuje do żadnego z dziesięciu, gra pisze zakończenie z twojego prawdziwego życia w mieście.",
      "Każde zakończenie ma własne osiągnięcie i nagrodę. Otwórz Odznaczenia, aby zobaczyć, co zdobyłeś i co jeszcze czeka.",
      "Poziomy sięgają 550, dla ciebie i dla każdego. Punkty umiejętności są rzadkie, więc każdy wybór umiejętności się liczy.",
    ],
  },
  {
    id: "stuck",
    heading: "Jeśli utknąłeś",
    lines: [
      "Brak pieniędzy? Pracuj na dniówkę, przewoź ładunek między dzielnicami, przyjmuj zadania od obcych lub sprawdź tablicę nagród.",
      "Za dużo gorąca u Straży? Ukrywaj się, zapłać łapówkę, znajdź schronienie lub odsiedź karę. Gorąco spada o każdym świcie.",
      "Wszyscy cię nienawidzą? Czyń prawdziwe dobre uczynki. Spłacaj, co jesteś winien. Wyświadcz przysługę, o którą prosi ten, kto trzyma urazę — albo przyjmij to, co przynosi odmowa.",
      "Ktoś idzie po ciebie? Strzeż swojego domu, trzymaj obrońcę blisko i czytaj zawiadomienia — plany szepczą raz, zanim uderzą.",
      "Umarłeś? Tak działa ta gra. Graj dalej jako swoje dziecko lub spadkobierca, albo zacznij nowe życie. Miasto pamięta stare.",
    ],
  },
  {
    id: "language",
    heading: "O językach",
    lines: [
      "Możesz zmienić język na górze tej strony lub w Ustawieniach. Lista jest taka sama w obu miejscach.",
      "Menu, przyciski, komunikaty systemowe, ta Pomoc i lekcja szybkiego startu są w pełni w twoim języku.",
      "Długi tekst historii — sceny i narracja — jest na razie napisany po angielsku. Nic na tej stronie nie udaje, że jest inaczej.",
      "Ludzie w mieście, którzy dzielą języki twojej postaci, mogą powiedzieć zdanie w tych językach. Znaczenie zawsze jest wyjaśnione.",
    ],
  },
];

const ru: HelpSection[] = [
  {
    id: "welcome",
    heading: "Добро пожаловать",
    lines: [
      "Это сюжетная игра. Вы играете Стража в Весскаре, портовом городе.",
      "Вы делаете выборы. Город помнит каждый выбор.",
      "Люди будут любить вас, бояться вас или ненавидеть вас — за то, что вы сделали, а не по сценарию.",
      "Неправильного способа играть нет. Есть только последствия.",
    ],
  },
  {
    id: "goal",
    heading: "Какова цель?",
    lines: [
      "Вы выбираете свою цель сами. Вот настоящие цели:",
      "Пройти главную историю и достичь одной из её десяти концовок.",
      "Создать семью. Вырастить детей. Начать род, который продолжится.",
      "Построить предприятия и стать богатым и влиятельным.",
      "Служить закону. Вступить в Стражу. Вести дела, даже тайно, под прикрытием.",
      "Или самому занять кресло злодея.",
      "После концовки можно продолжать жить в городе столько, сколько захотите.",
    ],
  },
  {
    id: "how",
    heading: "Как играть",
    lines: [
      "Прочитайте сцену. Затем выберите один из вариантов под ней.",
      "Или используйте поле под сценой и напишите всё, что хотите сделать или сказать.",
      "Короткие ответы работают. Если кто-то задал вам вопрос, «да», «ок» или «сделай это» будет понято.",
      "Каждый выбор двигает время вперёд. Четыре части составляют день: рассвет, день, сумерки, ночь.",
      "На рассвете весь город подводит счета — семьи, предприятия, обиды и новости движутся.",
      "Отдыхайте, когда устали. Ешьте. Лечите раны. Больница лечит всех, хороших и плохих.",
    ],
  },
  {
    id: "buttons",
    heading: "Кнопки и экраны",
    lines: [
      "Титульный экран хранит ваши сохранённые игры, ваши концовки, ваши Награды и Настройки.",
      "В игре панели под сценой хранят каждую часть жизни города: Люди, Семья, Торговля, Закон, ваши Предприятия и другое.",
      "Люди показывают каждого человека: что он о вас думает и где он находится.",
      "Кодекс хранит жизненные истории людей, ваш дневник, ваше семейное древо и вашу собственную историю до сих пор.",
      "Награды показывают ваши достижения — те, что вы заработали, и те, что ещё ждут.",
      "Настройки хранят крупный текст, высокую контрастность, подсказки включёнными или выключенными и список языков.",
    ],
  },
  {
    id: "karma",
    heading: "Карма — как она работает на самом деле",
    lines: [
      "Карма — это ваша нравственная запись. Это не оценка за вежливость.",
      "Мелочи ничего не двигают: болтовня, торг, одно грубое слово.",
      "Настоящие поступки двигают её: вред, помощь, предательство, милосердие, жестокость — взвешенные по тому, что было на кону.",
      "Несчастный случай — не зло. Неудавшееся спасение — не грех.",
      "Повторение одного и того же маленького добра перестаёт считаться. Добро, которое чего-то стоит, — отданное золото, принятый риск, милосердие к врагу — считается всегда.",
      "Плохую карму можно отработать добрыми делами. Это медленно, и некоторые люди попросят об услуге, прежде чем простить.",
    ],
  },
  {
    id: "stories",
    heading: "Три истории",
    lines: [
      "Через этот город проходят три истории, и они связаны между собой.",
      "Первая: злодей в кресле и люди, которые служат креслу. Каждый из них — целый человек: с прошлым, семьёй, вещами, которых он хочет, и вещами, которые его ранят. Они не просто «злодеи».",
      "Вторая: тихий человек, который знает глубочайшие тайны правительства. Он взял тайны и отказался от денег и власти, которые шли с ними. Правительство хочет его молчания. Но имя его семьи слишком знаменито, чтобы его тронуть, — поэтому обе стороны ждут, наблюдают и ищут безопасный способ двинуться. Это ожидание называется патовой ситуацией.",
      "Третья: само правительство — и тайное правительство внутри него, которое оценивает каждого гражданина и скрывает свои худшие дела.",
      "Каждый в этих историях может пасть. Каждую важную фигуру можно победить, убрать или арестовать — ненадолго или на всю жизнь — как заслуживает преступление. Судьи, залог и тюрьма настоящие — для них и для вас.",
    ],
  },
  {
    id: "family",
    heading: "Семья и дети",
    lines: [
      "Вы можете найти партнёра, жениться и растить детей. Детям нужна забота, пока они не станут достаточно взрослыми, чтобы думать самостоятельно.",
      "Потом они выбирают свой путь — хороший или плохой, трудолюбивый или ленивый. Дети людей, которых вы убили, тоже выбирают: некоторые прощают, некоторые ненавидят, некоторые приходят мстить, а некоторые обращаются против памяти собственного родителя.",
      "Любой может также выбрать никогда не иметь детей. Игра никогда этого не навязывает. Но род без детей заканчивается на вас: ваше имя, богатство и наследие переходят к другим или рассеиваются.",
      "Если вы умрёте, имея взрослого ребёнка, вы сможете продолжить играть за этого ребёнка, в том же мире.",
    ],
  },
  {
    id: "endings",
    heading: "Концовки и достижения",
    lines: [
      "У истории десять концовок. Каждая судится по всей вашей записи — что вы сделали, кому помогли, кому навредили.",
      "Одна из десяти — истинная концовка. Она не отмечена. Вы узнаете её, когда вся правда будет на столе.",
      "Если ваша запись не подходит ни к одной из десяти, игра напишет концовку из вашей настоящей жизни в городе.",
      "У каждой концовки есть своё достижение и награда. Откройте Награды, чтобы увидеть, что вы заработали и что ещё ждёт.",
      "Уровни доходят до 550 — для вас и для всех. Очки умений редки, поэтому каждый выбор умения важен.",
    ],
  },
  {
    id: "stuck",
    heading: "Если вы застряли",
    lines: [
      "Нет денег? Работайте на дневной работе, возите грузы между районами, берите задания от незнакомцев или смотрите доску наград.",
      "Слишком много жара у Стражи? Залягте на дно, заплатите взятку, найдите укрытие или отсидите срок. Жар падает на каждом рассвете.",
      "Все вас ненавидят? Делайте настоящие добрые дела. Платите то, что должны. Сделайте услугу, о которой просит держатель обиды, — или примите то, что приносит отказ.",
      "Кто-то идёт за вами? Охраняйте свой дом, держите защитника рядом и читайте уведомления — планы шепчут один раз, прежде чем ударить.",
      "Вы умерли? Так работает эта игра. Продолжите за своего ребёнка или наследника, или начните новую жизнь. Город помнит старую.",
    ],
  },
  {
    id: "language",
    heading: "О языках",
    lines: [
      "Вы можете сменить язык в верхней части этой страницы или в Настройках. Список одинаков в обоих местах.",
      "Меню, кнопки, системные сообщения, эта Справка и урок быстрого старта полностью на вашем языке.",
      "Длинный текст истории — сцены и повествование — пока написан на английском. Ничто на этой странице не делает вид, что это не так.",
      "Люди в городе, которые разделяют языки вашего персонажа, могут сказать фразу на этих языках. Смысл всегда разъясняется.",
    ],
  },
];

const ja: HelpSection[] = [
  {
    id: "welcome",
    heading: "ようこそ",
    lines: [
      "これは物語のゲームです。あなたは港町ヴェスカーの番人（ウォーデン）を演じます。",
      "あなたは選択をします。街はすべての選択を覚えています。",
      "人々はあなたを愛し、恐れ、憎むでしょう。それは台本ではなく、あなたがしたことのためです。",
      "間違った遊び方はありません。あるのは結果だけです。",
    ],
  },
  {
    id: "goal",
    heading: "目的は何ですか？",
    lines: [
      "目的は自分で選びます。本物の目的はこうです：",
      "メインの物語を終え、10の結末のどれかにたどり着くこと。",
      "家族を作ること。子どもを育てること。続いていく家系を始めること。",
      "事業を作り、豊かで力のある人になること。",
      "法に仕えること。衛兵隊に入ること。秘密の潜入捜査も含め、事件を扱うこと。",
      "あるいは、自分で悪役の椅子を取ること。",
      "結末のあとも、好きなだけ街で生き続けることができます。",
    ],
  },
  {
    id: "how",
    heading: "遊び方",
    lines: [
      "場面を読んでください。そして、その下の選択肢から1つ選んでください。",
      "または、場面の下の欄を使って、したいことや言いたいことを何でも入力してください。",
      "短い返事でも大丈夫です。誰かに質問されたら、「はい」「ok」「やって」と入力すれば伝わります。",
      "選択のたびに時間が進みます。夜明け、昼、黄昏、夜の4つで1日です。",
      "夜明けに、街全体が精算をします。家族、事業、恨み、ニュースがすべて動きます。",
      "疲れたら休んでください。食べてください。傷を治してください。病院は善人も悪人も治療します。",
    ],
  },
  {
    id: "buttons",
    heading: "ボタンと画面",
    lines: [
      "タイトル画面には、保存したゲーム、結末、栄誉、設定があります。",
      "ゲーム中、場面の下のパネルに街の暮らしの各部分があります。人々、家族、交易、法、あなたの事業などです。",
      "「人々」は全員を表示します。あなたをどう思っているか、どこにいるか。",
      "「コーデックス」には人々の人生の物語、あなたの日記、家系図、これまでのあなたの物語があります。",
      "「栄誉」はあなたの実績を表示します。獲得したものと、まだ待っているもの。",
      "「設定」には大きな文字、高コントラスト、ヒントとコツのオン・オフ、言語リストがあります。",
    ],
  },
  {
    id: "karma",
    heading: "カルマ ― 本当の仕組み",
    lines: [
      "カルマはあなたの道徳の記録です。礼儀の点数ではありません。",
      "小さなことは何も動かしません。おしゃべり、値切り、失礼な一言。",
      "本物の行いが動かします。害、助け、裏切り、慈悲、残酷さ ― 何がかかっていたかで重さが決まります。",
      "事故は悪ではありません。救助の失敗は罪ではありません。",
      "同じ小さな親切を繰り返しても、やがて数えられなくなります。代償のある善 ― 金を渡す、危険を引き受ける、敵への慈悲 ― は常に対象になります。",
      "悪いカルマは善行で歩いて戻れます。ゆっくりですし、許す前に頼みごとをする人もいます。",
    ],
  },
  {
    id: "stories",
    heading: "3つの物語",
    lines: [
      "この街には3つの物語が流れていて、互いに結びついています。",
      "1つ目：椅子に座る悪役と、椅子に仕える人々。彼らは全員、まるごとの人間です。過去、家族、欲しいもの、傷つくものを持っています。ただの「悪役」ではありません。",
      "2つ目：政府の最も深い秘密を知る静かな男。彼は秘密を取り、それに付随する金と権力を拒みました。政府は彼を黙らせたい。しかし彼の家の名は有名すぎて手が出せない。だから両側は待ち、見張り、安全に動ける方法を探します。この待ちを膠着（こうちゃく）と呼びます。",
      "3つ目：政府そのもの ― そしてその内部の秘密政府。すべての市民に点数をつけ、最悪の行いを隠しています。",
      "この物語の誰もが倒れ得ます。主要な人物は誰でも、倒す、排除する、逮捕することができます。犯罪にふさわしく、短期間でも、一生でも。裁判官、保釈、刑務所は本物です。彼らにとっても、あなたにとっても。",
    ],
  },
  {
    id: "family",
    heading: "家族と子ども",
    lines: [
      "パートナーを持ち、結婚し、子どもを育てることができます。子どもは自分で考えられる年齢になるまで世話が必要です。",
      "その後は自分の道を選びます。善くも悪くも、働き者にも怠け者にも。あなたが殺した人々の子どもも選びます。許す者、憎む者、復讐に来る者、自分の親の記憶に背く者。",
      "子どもを持たない選択も誰にでもできます。ゲームが強制することは決してありません。ただし、子どものいない家系はあなたで終わります。名、富、遺産は他者へ渡るか、散ってしまいます。",
      "成人した子がいる状態で死んだら、その子として同じ世界で遊び続けることができます。",
    ],
  },
  {
    id: "endings",
    heading: "結末と実績",
    lines: [
      "物語には10の結末があります。各結末はあなたの記録全体 ― 何をしたか、誰を助けたか、誰を傷つけたか ― で判断されます。",
      "10のうち1つが真の結末です。印はありません。すべての真実が机の上にそろったとき、分かります。",
      "記録が10のどれにも合わなければ、ゲームは街でのあなたの実際の人生から結末を書きます。",
      "各結末には独自の実績と報酬があります。「栄誉」を開いて、獲得したものと待っているものを見てください。",
      "レベルは550までです。あなたも全員も。スキルポイントは貴重なままなので、スキルの選択1つ1つが大切です。",
    ],
  },
  {
    id: "stuck",
    heading: "困ったとき",
    lines: [
      "お金がない？日雇いの仕事をする、地区間で貨物を運ぶ、見知らぬ人の依頼を受ける、賞金掲示板を見る。",
      "衛兵隊の熱が高すぎる？身を潜める、賄賂を払う、隠れ家を見つける、刑に服する。熱は夜明けごとに下がります。",
      "みんなに嫌われている？本物の善行をする。借りを返す。恨みを持つ人の頼みを引き受ける ― あるいは拒んだ結果を受け入れる。",
      "誰かがあなたを狙っている？家を守り、守ってくれる人をそばに置き、知らせを読むこと。陰謀は落ちる前に一度だけささやきます。",
      "死んだ？それがこのゲームの仕組みです。子か相続人として続けるか、新しい人生を始めてください。街は前の人生を覚えています。",
    ],
  },
  {
    id: "language",
    heading: "言語について",
    lines: [
      "言語はこのページの上部、または設定で変更できます。リストは両方とも同じです。",
      "メニュー、ボタン、システムメッセージ、このヘルプ、クイックスタートのレッスンは、あなたの言語で完全に対応しています。",
      "物語の長い文章 ― 場面と語り ― は今のところ英語で書かれています。このページの何も、その反対であるふりはしません。",
      "あなたのキャラクターと同じ言語を話す街の人は、その言語で一言話すことがあります。意味は常にはっきり示されます。",
    ],
  },
];

const ko: HelpSection[] = [
  {
    id: "welcome",
    heading: "환영합니다",
    lines: [
      "이것은 이야기 게임입니다. 당신은 항구 도시 베스카르의 워든(수호자)을 맡습니다.",
      "당신은 선택을 합니다. 도시는 모든 선택을 기억합니다.",
      "사람들은 당신을 사랑하거나, 두려워하거나, 미워할 것입니다. 대본 때문이 아니라 당신이 한 일 때문입니다.",
      "잘못된 플레이 방식은 없습니다. 결과만 있을 뿐입니다.",
    ],
  },
  {
    id: "goal",
    heading: "목표는 무엇인가요?",
    lines: [
      "목표는 스스로 정합니다. 실제 목표는 이렇습니다:",
      "메인 이야기를 끝내고 열 가지 결말 중 하나에 도달하기.",
      "가족을 만들기. 아이를 키우기. 이어지는 가문을 시작하기.",
      "사업을 세우고 부유하고 강력해지기.",
      "법을 섬기기. 경비대에 들어가기. 비밀 잠입 수사까지, 사건을 맡기.",
      "아니면 악당의 의자를 직접 차지하기.",
      "결말 이후에도 원하는 만큼 도시에서 계속 살 수 있습니다.",
    ],
  },
  {
    id: "how",
    heading: "플레이 방법",
    lines: [
      "장면을 읽으세요. 그런 다음 아래의 선택지 중 하나를 고르세요.",
      "또는 장면 아래의 칸을 이용해 하고 싶은 일이나 말을 무엇이든 입력하세요.",
      "짧은 답도 됩니다. 누군가 질문했다면 “응”, “ok”, “해 줘”라고 입력하면 이해됩니다.",
      "선택할 때마다 시간이 흐릅니다. 새벽, 낮, 황혼, 밤 네 부분이 하루를 만듭니다.",
      "새벽에는 도시 전체가 정산합니다. 가족, 사업, 원한, 소식이 모두 움직입니다.",
      "피곤하면 쉬세요. 먹고, 상처를 치료하세요. 병원은 선한 사람도 악한 사람도 치료합니다.",
    ],
  },
  {
    id: "buttons",
    heading: "버튼과 화면",
    lines: [
      "타이틀 화면에는 저장한 게임, 결말, 명예, 설정이 있습니다.",
      "게임 중 장면 아래의 패널에는 도시 생활의 각 부분이 있습니다. 사람들, 가족, 거래, 법, 당신의 사업 등입니다.",
      "사람들은 모든 사람을 보여줍니다. 당신을 어떻게 생각하는지, 어디에 있는지.",
      "코덱스에는 사람들의 인생 이야기, 당신의 일지, 가계도, 지금까지의 당신 이야기가 있습니다.",
      "명예는 당신의 업적을 보여줍니다. 얻은 것과 아직 기다리는 것.",
      "설정에는 큰 글자, 고대비, 힌트와 팁 켜기/끄기, 언어 목록이 있습니다.",
    ],
  },
  {
    id: "karma",
    heading: "카르마 — 실제로 작동하는 방식",
    lines: [
      "카르마는 당신의 도덕 기록입니다. 예의 점수가 아닙니다.",
      "작은 일은 아무것도 움직이지 않습니다. 잡담, 흥정, 무례한 한마디.",
      "실제 행동이 움직입니다. 해침, 도움, 배신, 자비, 잔인함 — 무엇이 걸렸는지에 따라 무게가 달라집니다.",
      "사고는 악이 아닙니다. 실패한 구조는 죄가 아닙니다.",
      "같은 작은 친절을 반복하면 결국 세어지지 않게 됩니다. 대가가 있는 선 — 돈을 내어줌, 위험을 감수함, 적에 대한 자비 — 은 항상 셉니다.",
      "나쁜 카르마는 선행으로 되돌아갈 수 있습니다. 느리고, 어떤 사람들은 용서하기 전에 부탁을 하기도 합니다.",
    ],
  },
  {
    id: "stories",
    heading: "세 가지 이야기",
    lines: [
      "이 도시에는 세 가지 이야기가 흐르고, 서로 연결되어 있습니다.",
      "첫째: 의자에 앉은 악당과 의자를 섬기는 사람들. 그들은 모두 온전한 사람입니다. 과거, 가족, 원하는 것, 아픈 것을 가지고 있습니다. 그저 “악당”이 아닙니다.",
      "둘째: 정부의 가장 깊은 비밀을 아는 조용한 남자. 그는 비밀을 가져갔고, 함께 오는 돈과 권력을 거부했습니다. 정부는 그를 침묵시키고 싶어 합니다. 하지만 그의 가문 이름은 너무 유명해서 건드릴 수 없습니다. 그래서 양쪽 모두 기다리고, 지켜보고, 안전하게 움직일 방법을 찾습니다. 이 기다림을 교착 상태라고 합니다.",
      "셋째: 정부 그 자체 — 그리고 그 안에 있는 비밀 정부. 모든 시민에게 점수를 매기고 최악의 행위를 숨깁니다.",
      "이 이야기 속 누구나 쓰러질 수 있습니다. 주요 인물은 누구나 패배시키거나, 제거하거나, 체포할 수 있습니다. 범죄에 맞게, 단기간이든 평생이든. 판사, 보석, 감옥은 실재합니다. 그들에게도, 당신에게도.",
    ],
  },
  {
    id: "family",
    heading: "가족과 아이들",
    lines: [
      "파트너를 만나고, 결혼하고, 아이를 키울 수 있습니다. 아이는 스스로 생각할 수 있는 나이가 될 때까지 돌봄이 필요합니다.",
      "그 후에는 자신의 길을 선택합니다. 선하게도 악하게도, 부지런하게도 게으르게도. 당신이 죽인 사람들의 아이들도 선택합니다. 용서하는 아이, 미워하는 아이, 복수하러 오는 아이, 자기 부모의 기억에 등을 돌리는 아이.",
      "누구나 아이를 갖지 않기로 선택할 수도 있습니다. 게임은 절대 강요하지 않습니다. 하지만 아이 없는 가문은 당신으로 끝납니다. 이름, 부, 유산은 다른 사람에게 넘어가거나 흩어집니다.",
      "성인 자녀가 있는 상태에서 죽으면, 그 자녀로 같은 세계에서 계속 플레이할 수 있습니다.",
    ],
  },
  {
    id: "endings",
    heading: "결말과 업적",
    lines: [
      "이야기에는 열 가지 결말이 있습니다. 각 결말은 당신의 전체 기록 — 무엇을 했고, 누구를 도왔고, 누구를 해쳤는지 — 으로 판단됩니다.",
      "열 가지 중 하나가 진정한 결말입니다. 표시되어 있지 않습니다. 모든 진실이 탁자 위에 오를 때 알게 됩니다.",
      "기록이 열 가지 중 어디에도 맞지 않으면, 게임은 도시에서의 당신의 실제 삶으로 결말을 씁니다.",
      "각 결말에는 고유한 업적과 보상이 있습니다. 명예를 열어 얻은 것과 아직 기다리는 것을 확인하세요.",
      "레벨은 550까지입니다. 당신도, 모든 사람도. 스킬 포인트는 귀하게 유지되므로 스킬 선택 하나하나가 중요합니다.",
    ],
  },
  {
    id: "stuck",
    heading: "막혔을 때",
    lines: [
      "돈이 없나요? 일용직 일을 하고, 지구 사이로 화물을 나르고, 낯선 사람의 일을 맡고, 현상금 게시판을 보세요.",
      "경비대의 열이 너무 높나요? 몸을 숨기고, 뇌물을 주고, 은신처를 찾고, 형을 사세요. 열은 새벽마다 내려갑니다.",
      "모두가 당신을 미워하나요? 진짜 선행을 하세요. 빚진 것을 갚으세요. 원한을 품은 사람의 부탁을 들어주세요 — 아니면 거절이 가져오는 것을 받아들이세요.",
      "누군가 당신을 노리나요? 집을 지키고, 보호자를 가까이 두고, 알림을 읽으세요. 음모는 떨어지기 전에 한 번 속삭입니다.",
      "죽었나요? 그것이 이 게임의 작동 방식입니다. 자녀나 상속인으로 계속하거나, 새 삶을 시작하세요. 도시는 이전 삶을 기억합니다.",
    ],
  },
  {
    id: "language",
    heading: "언어에 대해",
    lines: [
      "이 페이지 상단이나 설정에서 언어를 바꿀 수 있습니다. 목록은 두 곳 모두 같습니다.",
      "메뉴, 버튼, 시스템 메시지, 이 도움말, 빠른 시작 수업은 당신의 언어로 완전히 제공됩니다.",
      "이야기의 긴 글 — 장면과 서술 — 은 지금은 영어로 쓰여 있습니다. 이 페이지의 무엇도 그렇지 않은 척하지 않습니다.",
      "당신의 캐릭터와 같은 언어를 쓰는 도시 사람들은 그 언어로 한마디 할 수 있습니다. 의미는 항상 분명히 전달됩니다.",
    ],
  },
];

const zh: HelpSection[] = [
  {
    id: "welcome",
    heading: "欢迎",
    lines: [
      "这是一个故事游戏。你扮演港口城市维斯卡的守望者。",
      "你做出选择。城市会记住每一个选择。",
      "人们会爱你、怕你或恨你——因为你所做的事，而不是因为剧本。",
      "没有错误的玩法。只有后果。",
    ],
  },
  {
    id: "goal",
    heading: "目标是什么？",
    lines: [
      "你自己选择目标。以下是真实的目标：",
      "完成主线故事，到达十个结局中的一个。",
      "建立家庭。养育孩子。开始一个延续下去的家族。",
      "建立产业，变得富有而强大。",
      "服务于法律。加入守望队。办理案件，甚至秘密卧底。",
      "或者亲自坐上反派的椅子。",
      "结局之后，你可以想在城里生活多久就多久。",
    ],
  },
  {
    id: "how",
    heading: "怎么玩",
    lines: [
      "阅读场景。然后选择它下面的一个选项。",
      "或者用场景下面的输入框，输入你想做的或想说的任何事。",
      "简短的回答也可以。如果有人问了你问题，输入“好”、“ok”或“就这么做”都能被理解。",
      "每个选择都会让时间前进。四段构成一天：黎明、白天、黄昏、夜晚。",
      "黎明时，整座城市结算账目——家庭、产业、怨恨和新闻都会动。",
      "累了就休息。吃饭。治疗伤口。医院治疗所有人，好人坏人都一样。",
    ],
  },
  {
    id: "buttons",
    heading: "按钮和界面",
    lines: [
      "标题界面有你保存的游戏、你的结局、你的荣誉和设置。",
      "游戏中，场景下方的面板包含城市生活的每个部分：人物、家庭、贸易、法律、你的产业等等。",
      "“人物”显示每一个人：他们对你的看法，以及他们在哪里。",
      "“法典”保存人们的人生故事、你的日志、你的家谱，以及到目前为止你自己的故事。",
      "“荣誉”显示你的成就——已经获得的，和还在等待的。",
      "“设置”里有大字体、高对比度、提示和技巧的开关，以及语言列表。",
    ],
  },
  {
    id: "karma",
    heading: "业报——它真正的运作方式",
    lines: [
      "业报是你的道德记录。它不是礼貌分数。",
      "小事什么都不改变：闲聊、讨价还价、一句粗话。",
      "真实的行为才会改变它：伤害、帮助、背叛、怜悯、残忍——按事情的轻重来衡量。",
      "意外不是恶。救援失败不是罪。",
      "反复做同样的小善事，最终不再计数。有代价的善——送出金钱、承担风险、对敌人的怜悯——永远计数。",
      "坏的业报可以用善行走回来。很慢，而且有些人会在原谅之前要求一个恩惠。",
    ],
  },
  {
    id: "stories",
    heading: "三个故事",
    lines: [
      "这座城市里有三个故事在流动，它们彼此相连。",
      "第一：坐在椅子上的反派，以及侍奉这把椅子的人。他们每一个都是完整的人——有过去、有家庭、有想要的东西，也有会受伤的地方。他们不只是“反派”。",
      "第二：一个知道政府最深秘密的安静男人。他拿走了秘密，拒绝了随之而来的金钱和权力。政府想让他沉默。但他家族的名字太有名，没人敢碰——所以双方都在等待、观望，寻找安全行动的方法。这种等待叫做僵局。",
      "第三：政府本身——以及它内部的秘密政府，给每个公民打分，掩盖自己最恶劣的行为。",
      "这些故事里的每个人都可能倒下。每个重要人物都可以被击败、除掉或逮捕——按罪行应得的，短期或终身。法官、保释和监狱都是真实的，对他们如此，对你也如此。",
    ],
  },
  {
    id: "family",
    heading: "家庭与孩子",
    lines: [
      "你可以有伴侣、结婚、养育孩子。孩子在能够独立思考之前需要照顾。",
      "之后他们选择自己的路——善或恶、勤劳或懒惰。你杀过的人的孩子也会选择：有的原谅，有的仇恨，有的来复仇，有的背弃自己父母的记忆。",
      "任何人也可以选择永远不要孩子。游戏从不强迫。但没有孩子的家族会随你而终：你的名字、财富和遗产会传给别人，或消散。",
      "如果你死时有成年的孩子，你可以以那个孩子的身份在同一个世界继续游戏。",
    ],
  },
  {
    id: "endings",
    heading: "结局与成就",
    lines: [
      "故事有十个结局。每个结局都根据你的完整记录来判断——你做了什么、帮助了谁、伤害了谁。",
      "十个中有一个是真正的结局。它没有标记。当全部真相摆上桌时，你就会知道。",
      "如果你的记录不符合十个中的任何一个，游戏会根据你在城里的真实生活写一个结局。",
      "每个结局都有自己的成就和奖励。打开“荣誉”查看你已获得的和还在等待的。",
      "等级上限是550，你和所有人一样。技能点始终稀少，所以每个技能选择都很重要。",
    ],
  },
  {
    id: "stuck",
    heading: "如果你卡住了",
    lines: [
      "没钱？做日工、在区与区之间运货、接受陌生人的任务，或者看赏金公告板。",
      "守望队的通缉热度太高？低调行事、行贿、找庇护所，或者服刑。热度在每个黎明下降。",
      "所有人都恨你？做真正的好事。偿还你欠的。答应怀恨者的请求——或者接受拒绝带来的后果。",
      "有人要对付你？守好你的家、让保护者待在身边、阅读通知——阴谋在落下之前会低语一次。",
      "你死了？这正是游戏的设计。以你的孩子或继承人继续，或者开始新的人生。城市记得旧的那一个。",
    ],
  },
  {
    id: "language",
    heading: "关于语言",
    lines: [
      "你可以在本页顶部或在设置中更改语言。两个地方的列表相同。",
      "菜单、按钮、系统消息、本帮助和快速入门课程都完整提供你的语言版本。",
      "故事的长文本——场景和叙述——目前以英文写成。本页的任何内容都不假装并非如此。",
      "城里与你角色语言相同的人可能会用那种语言说一句话。意思总是会交代清楚。",
    ],
  },
];

const ar: HelpSection[] = [
  {
    id: "welcome",
    heading: "مرحبًا بك",
    lines: [
      "هذه لعبة قصة. تلعب دور حارس في فيسكار، مدينة الميناء.",
      "أنت تتخذ قرارات. والمدينة تتذكر كل قرار.",
      "سيحبك الناس أو يخافونك أو يكرهونك — بسبب ما فعلته، لا بسبب نص مكتوب.",
      "لا توجد طريقة خاطئة للعب. توجد فقط عواقب.",
    ],
  },
  {
    id: "goal",
    heading: "ما هو الهدف؟",
    lines: [
      "أنت تختار هدفك بنفسك. إليك أهدافًا حقيقية:",
      "إنهاء القصة الرئيسية والوصول إلى واحدة من نهاياتها العشر.",
      "تكوين عائلة. تربية أطفال. بدء نسل يستمر.",
      "بناء أعمال وأن تصبح غنيًا وقويًا.",
      "خدمة القانون. الانضمام إلى الحرس. العمل على القضايا، حتى سرًا ومتخفيًا.",
      "أو الجلوس على كرسي الشرير بنفسك.",
      "بعد النهاية، يمكنك الاستمرار في العيش في المدينة بقدر ما تشاء.",
    ],
  },
  {
    id: "how",
    heading: "كيف تلعب",
    lines: [
      "اقرأ المشهد. ثم اختر أحد الخيارات الموجودة تحته.",
      "أو استخدم المربع الموجود تحت المشهد واكتب أي شيء تريد فعله أو قوله.",
      "الإجابات القصيرة تعمل. إذا سألك أحدهم سؤالًا، فإن كتابة «نعم» أو «حسنًا» أو «افعل ذلك» ستُفهم.",
      "كل اختيار يقدّم الوقت. أربع فترات تصنع يومًا واحدًا: الفجر، النهار، الغسق، الليل.",
      "عند الفجر، تسوّي المدينة كلها حساباتها — العائلات والأعمال والأحقاد والأخبار كلها تتحرك.",
      "استرح عندما تتعب. كُل. عالج جروحك. المستشفى يعالج الجميع، الصالح والطالح.",
    ],
  },
  {
    id: "buttons",
    heading: "الأزرار والشاشات",
    lines: [
      "شاشة العنوان تحتوي على ألعابك المحفوظة ونهاياتك وأوسمتك والإعدادات.",
      "في اللعبة، تحتوي اللوحات الموجودة تحت المشهد على كل جزء من حياة المدينة: الناس، العائلة، التجارة، القانون، أعمالك، والمزيد.",
      "«الناس» يعرض كل شخص: ما يفكر فيه عنك، وأين هو.",
      "«المخطوط» يحتوي على قصص حياة الناس ويومياتك وشجرة عائلتك وقصتك الخاصة حتى الآن.",
      "«الأوسمة» يعرض إنجازاتك — ما كسبته وما لا يزال ينتظر.",
      "«الإعدادات» يحتوي على النص الكبير والتباين العالي والتلميحات والنصائح تشغيلًا أو إيقافًا وقائمة اللغات.",
    ],
  },
  {
    id: "karma",
    heading: "الكارما — كيف تعمل حقًا",
    lines: [
      "الكارما هي سجلك الأخلاقي. ليست درجة في التهذيب.",
      "الأشياء الصغيرة لا تحرك شيئًا: الأحاديث الصغيرة والمساومة وكلمة فظة واحدة.",
      "الأفعال الحقيقية تحركها: الأذى والمساعدة والخيانة والرحمة والقسوة — موزونة بما كان على المحك.",
      "الحادث ليس شرًا. وفشل الإنقاذ ليس خطيئة.",
      "تكرار اللطف الصغير نفسه يتوقف عن الاحتساب في النهاية. الخير الذي يكلّف — مال يُعطى، مخاطرة تُتخذ، رحمة بعدو — يُحتسب دائمًا.",
      "يمكن التراجع عن الكارما السيئة بالأفعال الصالحة. الأمر بطيء، وبعض الناس سيطلبون خدمة قبل أن يغفروا.",
    ],
  },
  {
    id: "stories",
    heading: "القصص الثلاث",
    lines: [
      "ثلاث قصص تجري في هذه المدينة، وهي مرتبطة ببعضها.",
      "الأولى: الشرير الجالس على الكرسي، والناس الذين يخدمون الكرسي. كل واحد منهم شخص كامل — له ماضٍ وعائلة وأشياء يريدها وأشياء تؤلمه. إنهم ليسوا مجرد «أشرار».",
      "الثانية: رجل هادئ يعرف أعمق أسرار الحكومة. أخذ الأسرار ورفض المال والسلطة اللذين جاءا معها. الحكومة تريد إسكاته. لكن اسم عائلته مشهور جدًا بحيث لا يمكن المساس به — لذا ينتظر الطرفان ويراقبان ويبحثان عن طريقة آمنة للتحرك. هذا الانتظار يُسمى الجمود.",
      "الثالثة: الحكومة نفسها — والحكومة السرية داخلها، التي تمنح كل مواطن درجة وتخفي أسوأ أفعالها.",
      "كل من في هذه القصص يمكن أن يسقط. كل شخصية مهمة يمكن هزيمتها أو القضاء عليها أو اعتقالها — لفترة قصيرة أو مدى الحياة — كما تستحق الجريمة. القضاة والكفالة والسجن حقيقية، لهم ولك.",
    ],
  },
  {
    id: "family",
    heading: "العائلة والأطفال",
    lines: [
      "يمكنك أن يكون لك شريك، وأن تتزوج، وأن تربي أطفالًا. يحتاج الأطفال إلى رعاية حتى يصبحوا كبارًا بما يكفي للتفكير بأنفسهم.",
      "ثم يختارون طريقهم الخاص — صالحًا أو طالحًا، مجتهدًا أو كسولًا. أطفال الناس الذين قتلتهم يختارون أيضًا: بعضهم يغفر، وبعضهم يكره، وبعضهم يأتي للانتقام، وبعضهم ينقلب على ذكرى والده أو والدته.",
      "يمكن لأي شخص أيضًا أن يختار ألا ينجب أطفالًا أبدًا. اللعبة لا تفرض ذلك أبدًا. لكن النسل الذي بلا أطفال ينتهي بك: اسمك وثروتك وتراثك تنتقل إلى آخرين أو تتبدد.",
      "إذا متّ ولك طفل بالغ، يمكنك الاستمرار في اللعب بذلك الطفل، في العالم نفسه.",
    ],
  },
  {
    id: "endings",
    heading: "النهايات والإنجازات",
    lines: [
      "للقصة عشر نهايات. تُحكم كل نهاية من سجلك الكامل — ما فعلته، ومن ساعدته، ومن آذيته.",
      "واحدة من العشر هي النهاية الحقيقية. ليست معلّمة. ستعرفها عندما تكون الحقيقة كلها على الطاولة.",
      "إذا لم يناسب سجلك أيًا من العشر، تكتب اللعبة نهاية من حياتك الفعلية في المدينة.",
      "لكل نهاية إنجازها ومكافأتها الخاصة. افتح «الأوسمة» لترى ما كسبته وما لا يزال ينتظر.",
      "المستويات تصل إلى 550، لك وللجميع. نقاط المهارة تبقى نادرة، لذا كل اختيار مهارة مهم.",
    ],
  },
  {
    id: "stuck",
    heading: "إذا علقت",
    lines: [
      "لا مال؟ اعمل في وظيفة يومية، وانقل البضائع بين الأحياء، واقبل مهام من الغرباء، أو انظر إلى لوحة المكافآت.",
      "حرارة الحراس مرتفعة جدًا؟ اختبئ، ادفع رشوة، اعثر على مأوى، أو اقضِ العقوبة. الحرارة تنخفض عند كل فجر.",
      "الجميع يكرهك؟ افعل أعمالًا صالحة حقيقية. ادفع ما عليك. افعل الخدمة التي يطلبها صاحب الضغينة — أو اقبل ما يجلبه الرفض.",
      "أحدهم قادم من أجلك؟ احرس بيتك، وأبقِ حاميًا قريبًا، واقرأ الإشعارات — المخططات تهمس مرة واحدة قبل أن تسقط.",
      "متّ؟ هكذا تعمل اللعبة. تابع كطفلك أو وريثك، أو ابدأ حياة جديدة. المدينة تتذكر القديمة.",
    ],
  },
  {
    id: "language",
    heading: "عن اللغات",
    lines: [
      "يمكنك تغيير اللغة في أعلى هذه الصفحة، أو في الإعدادات. القائمة هي نفسها في المكانين.",
      "القوائم والأزرار ورسائل النظام وهذه المساعدة ودرس البدء السريع كاملة بلغتك.",
      "النص الطويل للقصة — المشاهد والسرد — مكتوب بالإنجليزية في الوقت الحالي. لا شيء في هذه الصفحة يدّعي عكس ذلك.",
      "الناس في المدينة الذين يشاركون لغات شخصيتك قد يقولون جملة بتلك اللغات. والمعنى يُوضَّح دائمًا.",
    ],
  },
];

const hi: HelpSection[] = [
  {
    id: "welcome",
    heading: "स्वागत है",
    lines: [
      "यह एक कहानी वाला खेल है। आप बंदरगाह शहर वेस्कर में एक वार्डन (रक्षक) की भूमिका निभाते हैं।",
      "आप चुनाव करते हैं। शहर हर चुनाव को याद रखता है।",
      "लोग आपसे प्यार करेंगे, आपसे डरेंगे या आपसे नफ़रत करेंगे — आपके किए के कारण, किसी पटकथा के कारण नहीं।",
      "खेलने का कोई ग़लत तरीका नहीं है। केवल परिणाम हैं।",
    ],
  },
  {
    id: "goal",
    heading: "लक्ष्य क्या है?",
    lines: [
      "आप अपना लक्ष्य ख़ुद चुनते हैं। ये असली लक्ष्य हैं:",
      "मुख्य कहानी पूरी करना और उसके दस अंतों में से किसी एक तक पहुँचना।",
      "परिवार बनाना। बच्चे पालना। एक वंश शुरू करना जो आगे बढ़े।",
      "व्यवसाय बनाना और अमीर व शक्तिशाली बनना।",
      "क़ानून की सेवा करना। पहरेदारों में शामिल होना। गुप्त रूप से, भेष बदलकर भी, मामलों पर काम करना।",
      "या ख़ुद खलनायक की कुर्सी ले लेना।",
      "किसी अंत के बाद भी, आप जितना चाहें शहर में जीते रह सकते हैं।",
    ],
  },
  {
    id: "how",
    heading: "कैसे खेलें",
    lines: [
      "दृश्य पढ़ें। फिर उसके नीचे दिए विकल्पों में से एक चुनें।",
      "या दृश्य के नीचे वाले खाने का उपयोग करें और जो भी करना या कहना चाहें, लिखें।",
      "छोटे जवाब भी चलते हैं। अगर किसी ने आपसे सवाल पूछा है, तो “हाँ”, “ok” या “कर दो” लिखना समझा जाएगा।",
      "हर चुनाव समय को आगे बढ़ाता है। चार हिस्से एक दिन बनाते हैं: भोर, दिन, संध्या, रात।",
      "भोर में पूरा शहर हिसाब चुकता करता है — परिवार, व्यवसाय, द्वेष और ख़बरें सब हिलते हैं।",
      "थक जाएँ तो आराम करें। खाएँ। अपने घाव ठीक करें। अस्पताल हर किसी का इलाज करता है, अच्छे का भी, बुरे का भी।",
    ],
  },
  {
    id: "buttons",
    heading: "बटन और स्क्रीन",
    lines: [
      "शीर्षक स्क्रीन पर आपके सहेजे गए खेल, आपके अंत, आपके सम्मान और सेटिंग्स हैं।",
      "खेल में, दृश्य के नीचे के पैनल शहर के जीवन का हर हिस्सा रखते हैं: लोग, परिवार, व्यापार, क़ानून, आपके व्यवसाय और भी बहुत कुछ।",
      "“लोग” हर व्यक्ति को दिखाता है: वे आपके बारे में क्या सोचते हैं, और वे कहाँ हैं।",
      "“कोडेक्स” में लोगों की जीवन-कहानियाँ, आपकी डायरी, आपका वंश-वृक्ष और अब तक की आपकी अपनी कहानी है।",
      "“सम्मान” आपकी उपलब्धियाँ दिखाता है — जो आपने कमाई हैं, और जो अभी प्रतीक्षा कर रही हैं।",
      "“सेटिंग्स” में बड़ा अक्षर, उच्च कंट्रास्ट, संकेत और सुझाव चालू या बंद, और भाषाओं की सूची है।",
    ],
  },
  {
    id: "karma",
    heading: "कर्म — यह सच में कैसे काम करता है",
    lines: [
      "कर्म आपका नैतिक रिकॉर्ड है। यह शिष्टाचार का अंक नहीं है।",
      "छोटी बातें कुछ नहीं हिलातीं: गपशप, मोलभाव, एक रूखा शब्द।",
      "असली काम इसे हिलाते हैं: हानि, मदद, विश्वासघात, दया, क्रूरता — इस आधार पर तौले गए कि दाँव पर क्या था।",
      "दुर्घटना बुराई नहीं है। असफल बचाव पाप नहीं है।",
      "एक ही छोटी दया बार-बार दोहराना अंततः गिना जाना बंद हो जाता है। वह भलाई जिसकी कीमत है — दिया गया सोना, उठाया गया जोखिम, दुश्मन पर दया — हमेशा गिनी जाती है।",
      "बुरे कर्म को अच्छे कामों से वापस चला जा सकता है। यह धीमा है, और कुछ लोग माफ़ करने से पहले एक एहसान माँगेंगे।",
    ],
  },
  {
    id: "stories",
    heading: "तीन कहानियाँ",
    lines: [
      "इस शहर में तीन कहानियाँ बहती हैं, और वे आपस में जुड़ी हैं।",
      "पहली: कुर्सी पर बैठा खलनायक, और कुर्सी की सेवा करने वाले लोग। उनमें से हर एक पूरा इंसान है — अतीत, परिवार, चाही हुई चीज़ें और दुखने वाली चीज़ों के साथ। वे सिर्फ़ “खलनायक” नहीं हैं।",
      "दूसरी: एक शांत आदमी जो सरकार के सबसे गहरे रहस्य जानता है। उसने रहस्य लिए और उनके साथ आने वाले पैसे व ताक़त को ठुकरा दिया। सरकार उसे चुप कराना चाहती है। लेकिन उसके परिवार का नाम इतना प्रसिद्ध है कि उसे छुआ नहीं जा सकता — इसलिए दोनों पक्ष इंतज़ार करते हैं, नज़र रखते हैं और सुरक्षित तरीक़ा खोजते हैं। इस इंतज़ार को गतिरोध कहते हैं।",
      "तीसरी: ख़ुद सरकार — और उसके अंदर की गुप्त सरकार, जो हर नागरिक को अंक देती है और अपने सबसे बुरे काम छिपाती है।",
      "इन कहानियों में हर कोई गिर सकता है। हर बड़े व्यक्ति को हराया, हटाया या गिरफ़्तार किया जा सकता है — अपराध के अनुसार, थोड़े समय के लिए या जीवन भर के लिए। न्यायाधीश, ज़मानत और जेल असली हैं, उनके लिए भी और आपके लिए भी।",
    ],
  },
  {
    id: "family",
    heading: "परिवार और बच्चे",
    lines: [
      "आप साथी बना सकते हैं, शादी कर सकते हैं और बच्चे पाल सकते हैं। बच्चों को तब तक देखभाल चाहिए जब तक वे ख़ुद सोचने लायक़ बड़े न हो जाएँ।",
      "फिर वे अपना रास्ता ख़ुद चुनते हैं — अच्छा या बुरा, मेहनती या आलसी। जिन लोगों को आपने मारा, उनके बच्चे भी चुनते हैं: कुछ माफ़ करते हैं, कुछ नफ़रत करते हैं, कुछ बदला लेने आते हैं, और कुछ अपने ही माता-पिता की याद से मुँह मोड़ लेते हैं।",
      "कोई भी यह भी चुन सकता है कि कभी बच्चे न हों। खेल कभी मजबूर नहीं करता। लेकिन बिना बच्चों वाला वंश आपके साथ ख़त्म हो जाता है: आपका नाम, धन और विरासत दूसरों को चली जाती है या बिखर जाती है।",
      "अगर आपकी मृत्यु के समय कोई वयस्क बच्चा है, तो आप उसी दुनिया में उस बच्चे के रूप में खेल जारी रख सकते हैं।",
    ],
  },
  {
    id: "endings",
    heading: "अंत और उपलब्धियाँ",
    lines: [
      "कहानी के दस अंत हैं। हर अंत आपके पूरे रिकॉर्ड से आँका जाता है — आपने क्या किया, किसकी मदद की, किसे नुक़सान पहुँचाया।",
      "दस में से एक सच्चा अंत है। वह चिह्नित नहीं है। जब पूरी सच्चाई मेज़ पर होगी, तब आप जान जाएँगे।",
      "अगर आपका रिकॉर्ड दस में से किसी से न मिले, तो खेल शहर में आपके असली जीवन से एक अंत लिखता है।",
      "हर अंत की अपनी उपलब्धि और अपना इनाम है। “सम्मान” खोलकर देखें कि आपने क्या कमाया और क्या अभी बाकी है।",
      "स्तर 550 तक जाते हैं, आपके लिए भी और हर किसी के लिए। कौशल अंक दुर्लभ रहते हैं, इसलिए हर कौशल चुनाव मायने रखता है।",
    ],
  },
  {
    id: "stuck",
    heading: "अगर आप अटक जाएँ",
    lines: [
      "पैसे नहीं हैं? दिहाड़ी का काम करें, ज़िलों के बीच माल ढोएँ, अजनबियों के काम लें, या इनाम बोर्ड देखें।",
      "पहरेदारों की गरमी बहुत ज़्यादा है? छिपकर रहें, रिश्वत दें, शरण खोजें, या सज़ा काटें। गरमी हर भोर घटती है।",
      "सब आपसे नफ़रत करते हैं? असली अच्छे काम करें। जो देना है, चुकाएँ। द्वेष रखने वाले की माँगी हुई मदद करें — या इनकार का परिणाम स्वीकार करें।",
      "कोई आपके पीछे है? अपने घर की रखवाली करें, एक रक्षक पास रखें, और सूचनाएँ पढ़ें — योजनाएँ गिरने से पहले एक बार फुसफुसाती हैं।",
      "आप मर गए? खेल ऐसे ही चलता है। अपने बच्चे या वारिस के रूप में जारी रखें, या नई ज़िंदगी शुरू करें। शहर पुरानी को याद रखता है।",
    ],
  },
  {
    id: "language",
    heading: "भाषाओं के बारे में",
    lines: [
      "आप इस पृष्ठ के ऊपर से, या सेटिंग्स में, भाषा बदल सकते हैं। सूची दोनों जगह एक ही है।",
      "मेनू, बटन, सिस्टम संदेश, यह मदद और त्वरित-शुरुआत पाठ आपकी भाषा में पूरी तरह उपलब्ध हैं।",
      "कहानी का लंबा पाठ — दृश्य और वर्णन — फ़िलहाल अंग्रेज़ी में लिखा गया है। इस पृष्ठ पर कुछ भी इसके विपरीत दिखावा नहीं करता।",
      "शहर में जो लोग आपके पात्र की भाषाएँ साझा करते हैं, वे उन भाषाओं में एक पंक्ति बोल सकते हैं। अर्थ हमेशा स्पष्ट किया जाता है।",
    ],
  },
];

export const HELP_I18N: Record<UiLanguage, HelpSection[]> = {
  en, es, fr, de, pt, it, nl, pl, ru, ja, ko, zh, ar, hi,
};

/** The Help sections in the player's language (English fallback).
 *  Sections a translation does not carry yet — newest first among
 *  them the round-21 world explainers — are folded in from English,
 *  in their English order, so no player misses an explainer just
 *  because their language's page is older. */
export function helpSections(lang: UiLanguage): HelpSection[] {
  const base = HELP_I18N[lang] ?? en;
  if (lang === "en") return base;
  const missing = en.filter((s) => !base.some((b) => b.id === s.id));
  if (missing.length === 0) return base;
  const out = [...base];
  for (const sec of missing) {
    const enIdx = en.indexOf(sec);
    let insertAt = out.length;
    for (let i = enIdx - 1; i >= 0; i--) {
      const pos = out.findIndex((b) => b.id === en[i]!.id);
      if (pos >= 0) {
        insertAt = pos + 1;
        break;
      }
    }
    out.splice(insertAt, 0, sec);
  }
  return out;
}
