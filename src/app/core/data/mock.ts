import type { Branch, Copy, Fine, Hold, Loan, Reader, ReaderProfile, Rules, Subject, Work } from './types'

// ---- Imagens ------------------------------------------------------------
// Conjuntos Unsplash curados (IDs já verificados no monorepo).

const IMG: Record<string, string[]> = {
  work: [
    '1544947950-fa07a98d237f',
    '1543002588-bfa74002ed7e',
    '1512820790803-83ca734da794',
    '1495446815901-a7297e633e8d',
    '1541963463532-d68292c34b19',
    '1497633762265-9d179a990aa6',
    '1524995997946-a1c2e315a42f',
    '1519682337058-a94d519337bc',
    '1476275466078-4007374efbbe',
    '1516979187457-637abb4f9353',
    '1457369804613-52c61a468e7d',
    '1532012197267-da84d127e765',
  ],
  place: [
    '1481627834876-b7833e8f5570',
    '1521587760476-6c12a4b040da',
    '1568667256549-094345857637',
    '1507842217343-583bb7270b66',
  ],
  people: [
    '1500648767791-00dcc994a43e',
    '1494790108377-be9c29b29330',
    '1507003211169-0a1dd7228f2d',
    '1438761681033-6461ffad8d80',
    '1633332755192-727a05c4013d',
    '1573496359142-b8d87734a5a2',
  ],
}

function imgHash(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0
  return h
}

function imgCategory(seed: string): string {
  const s = seed.toLowerCase()
  if (/avatar|leitor|reader|people|person|profile|user|bibliotec/.test(s)) return 'people'
  if (/unidade|branch|predio|sala|salao|biblioteca|place|hero/.test(s)) return 'place'
  return 'work'
}

function unsplash(id: string, w: number, h: number): string {
  return `https://images.unsplash.com/photo-${id}?w=${w}&h=${h}&fit=crop&q=70&auto=format`
}

/** URL determinística por semente — capas, fotos de unidade e avatares. */
export function lbImage(seed: string, w = 640, h = 900): string {
  const ids = IMG[imgCategory(seed)]
  return unsplash(ids[imgHash('lb-' + seed) % ids.length], w, h)
}

const av = (seed: string) => unsplash(IMG.people[imgHash('lb-av-' + seed) % IMG.people.length], 120, 120)

// ---- Aleatoriedade determinística ---------------------------------------

/** Gerador determinístico: a mesma semente devolve sempre a mesma sequência. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return function () {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const rng = (seed: string) => mulberry32(imgHash(seed))
const pick = <T,>(list: T[], r: () => number): T => list[Math.floor(r() * list.length)]
const between = (r: () => number, min: number, max: number) => min + Math.floor(r() * (max - min + 1))

// ---- Tempo --------------------------------------------------------------
// Tudo é relativo ao instante em que a semente nasce, resolvido UMA vez.

const BASE = Date.now()
const DAY = 86_400_000

const iso = (ms: number) => new Date(ms).toISOString()

/** Data com `offset` dias a partir de hoje, numa hora de expediente. */
function dayAt(offsetDays: number, hour = 10, minute = 0): string {
  const d = new Date(BASE + offsetDays * DAY)
  d.setHours(hour, minute, 0, 0)
  return d.toISOString()
}

export const SEED_BASE = BASE

// ---- Regras -------------------------------------------------------------

export const DEFAULT_RULES: Rules = {
  term: {
    aluno: { days: 7, maxItems: 5, maxRenewals: 2 },
    professor: { days: 21, maxItems: 10, maxRenewals: 4 },
    comunidade: { days: 14, maxItems: 3, maxRenewals: 1 },
  },
  finePerDay: 1.5,
  fineExempt: ['professor'],
  holdValidDays: 3,
}

// ---- Assuntos -----------------------------------------------------------

export const SUBJECTS: Subject[] = [
  { id: 1, slug: 'literatura', name: 'Literatura', icon: 'book-open', color: '#7a5af8' },
  { id: 2, slug: 'historia', name: 'História', icon: 'clock', color: '#f79009' },
  { id: 3, slug: 'ciencias', name: 'Ciências', icon: 'activity', color: '#12b76a' },
  { id: 4, slug: 'tecnologia', name: 'Tecnologia', icon: 'cpu', color: '#0ba5ec' },
  { id: 5, slug: 'arte', name: 'Arte e fotografia', icon: 'palette', color: '#f04438' },
  { id: 6, slug: 'filosofia', name: 'Filosofia', icon: 'sparkles', color: '#6538e8' },
  { id: 7, slug: 'direito', name: 'Direito', icon: 'shield', color: '#475467' },
  { id: 8, slug: 'educacao', name: 'Educação', icon: 'graduation', color: '#0e9384' },
  { id: 9, slug: 'infantil', name: 'Infantojuvenil', icon: 'star', color: '#fdb022' },
  { id: 10, slug: 'saude', name: 'Saúde', icon: 'heart', color: '#f63d68' },
]

// ---- Unidades -----------------------------------------------------------

export const BRANCHES: Branch[] = [
  {
    id: 1,
    name: 'Unidade Central',
    address: 'Praça da Sé, 220 — Centro',
    phone: '(11) 3255-4180',
    weekdays: '08h — 21h',
    saturday: '09h — 14h',
    coverSeed: 'unidade-central',
  },
  {
    id: 2,
    name: 'Unidade Vila Nova',
    address: 'Rua dos Bandeirantes, 47 — Vila Nova',
    phone: '(11) 3255-4192',
    weekdays: '09h — 19h',
    saturday: '09h — 13h',
    coverSeed: 'unidade-vila-nova',
  },
  {
    id: 3,
    name: 'Unidade Campus Leste',
    address: 'Av. das Acácias, 1.500 — Campus Leste',
    phone: '(11) 3255-4133',
    weekdays: '07h — 22h',
    saturday: 'fechada',
    coverSeed: 'unidade-campus-leste',
  },
]

// ---- Obras --------------------------------------------------------------
// 60 fichas fictícias em 10 assuntos. Título, subtítulo e autoria são
// escritos à mão; ISBN, ano, páginas e valor de reposição saem da semente.

interface WorkSeed {
  subject: number
  title: string
  subtitle: string
  authors: string[]
  cdd: string
}

const WORK_SEEDS: WorkSeed[] = [
  { subject: 1, title: 'A casa de barro vermelho', subtitle: 'romance', authors: ['Ivone Bragança'], cdd: '869.3' },
  {
    subject: 1,
    title: 'Os dias sem correnteza',
    subtitle: 'contos reunidos',
    authors: ['Aldo Peixoto Neves'],
    cdd: '869.3',
  },
  {
    subject: 1,
    title: 'Cartas para o inverno seguinte',
    subtitle: 'romance epistolar',
    authors: ['Marta Bezerril'],
    cdd: '869.3',
  },
  { subject: 1, title: 'O jardim que não pedimos', subtitle: 'novela', authors: ['Hélio Sarmento'], cdd: '869.3' },
  {
    subject: 1,
    title: 'Poemas de estrada aberta',
    subtitle: 'antologia 1998–2014',
    authors: ['Célia Andrade Pinto'],
    cdd: '869.1',
  },
  {
    subject: 1,
    title: 'A gramática do adeus',
    subtitle: 'ensaios sobre a prosa breve',
    authors: ['Renato Volpi', 'Lúcia Tavares'],
    cdd: '869.09',
  },
  {
    subject: 2,
    title: 'Rotas do sal e da prata',
    subtitle: 'o comércio atlântico em três séculos',
    authors: ['Anselmo Ribas'],
    cdd: '981',
  },
  {
    subject: 2,
    title: 'Cidades que a estrada inventou',
    subtitle: 'interior brasileiro, 1870–1940',
    authors: ['Vera Nogueira Assis'],
    cdd: '981.05',
  },
  {
    subject: 2,
    title: 'O século dos telegramas',
    subtitle: 'comunicação e poder',
    authors: ['Fausto Amarante'],
    cdd: '909.8',
  },
  {
    subject: 2,
    title: 'Memória das cheias',
    subtitle: 'o rio e as vilas ribeirinhas',
    authors: ['Dulce Marim'],
    cdd: '981.6',
  },
  {
    subject: 2,
    title: 'Antes do mapa',
    subtitle: 'cartografia e imaginação',
    authors: ['Otávio Sanchez Braga'],
    cdd: '912',
  },
  {
    subject: 2,
    title: 'Greves de fevereiro',
    subtitle: 'trabalho e cidade no pós-guerra',
    authors: ['Neusa Portela'],
    cdd: '981.06',
  },
  { subject: 3, title: 'A vida discreta dos fungos', subtitle: 'ecologia do subsolo', authors: ['Paula Grimaldi'], cdd: '579.5' },
  {
    subject: 3,
    title: 'Física para andar devagar',
    subtitle: 'movimento, energia e intuição',
    authors: ['Jonas Villaça'],
    cdd: '531',
  },
  {
    subject: 3,
    title: 'O clima em escala de bairro',
    subtitle: 'microclimas urbanos',
    authors: ['Elis Camarinha', 'Rui Amado'],
    cdd: '551.6',
  },
  { subject: 3, title: 'Química das coisas simples', subtitle: 'do sabão ao pão', authors: ['Teresa Buzzi'], cdd: '540' },
  {
    subject: 3,
    title: 'Estatística sem susto',
    subtitle: 'ler números com honestidade',
    authors: ['Marcos Delfino'],
    cdd: '519.5',
  },
  { subject: 3, title: 'Aves de quintal', subtitle: 'guia de campo ilustrado', authors: ['Bianca Ferraz Lodi'], cdd: '598' },
  {
    subject: 4,
    title: 'Sistemas que não caem sozinhos',
    subtitle: 'confiabilidade na prática',
    authors: ['Gabriel Sequeira'],
    cdd: '004.2',
  },
  {
    subject: 4,
    title: 'Bancos de dados por dentro',
    subtitle: 'índices, transações e planos',
    authors: ['Aline Kuroda'],
    cdd: '005.74',
  },
  {
    subject: 4,
    title: 'Redes explicadas com barbante',
    subtitle: 'da camada física ao HTTP',
    authors: ['Ivan Peçanha'],
    cdd: '004.6',
  },
  {
    subject: 4,
    title: 'A ética das recomendações',
    subtitle: 'algoritmos e escolha pública',
    authors: ['Sônia Reis Malta'],
    cdd: '006.3',
  },
  {
    subject: 4,
    title: 'Interfaces que não atrapalham',
    subtitle: 'desenho de interação',
    authors: ['Bruno Talarico'],
    cdd: '005.437',
  },
  {
    subject: 4,
    title: 'Criptografia para curiosos',
    subtitle: 'segredos, chaves e confiança',
    authors: ['Wagner Estrela'],
    cdd: '005.82',
  },
  { subject: 5, title: 'Luz de ateliê', subtitle: 'retrato em película', authors: ['Norma Chiaretti'], cdd: '770' },
  { subject: 5, title: 'Muros pintados', subtitle: 'grafite e cidade', authors: ['Diego Aranha Costa'], cdd: '751.7' },
  {
    subject: 5,
    title: 'O azul que faltava',
    subtitle: 'pigmentos e história da pintura',
    authors: ['Regina Poppe'],
    cdd: '750.1',
  },
  { subject: 5, title: 'Cadernos de gravura', subtitle: 'xilogravura popular', authors: ['Adelmo Vieira Rocha'], cdd: '769' },
  {
    subject: 5,
    title: 'Cinema de quintal',
    subtitle: 'produção independente no interior',
    authors: ['Kátia Sarmento'],
    cdd: '791.43',
  },
  {
    subject: 5,
    title: 'Tipografia de esquina',
    subtitle: 'letras pintadas à mão',
    authors: ['Fernão Bittencourt'],
    cdd: '686.22',
  },
  { subject: 6, title: 'O que devemos aos vizinhos', subtitle: 'ensaio sobre obrigação', authors: ['Clarice Bonfim'], cdd: '170' },
  { subject: 6, title: 'A dúvida como método', subtitle: 'ceticismo e ciência', authors: ['Rubem Guedes Filho'], cdd: '121' },
  { subject: 6, title: 'Tempo, hábito e liberdade', subtitle: 'três lições', authors: ['Ester Vilanova'], cdd: '128' },
  {
    subject: 6,
    title: 'Justiça em voz baixa',
    subtitle: 'filosofia política do cotidiano',
    authors: ['Armando Léo Prates'],
    cdd: '320.01',
  },
  { subject: 6, title: 'Estética do inacabado', subtitle: 'sobre ruína e forma', authors: ['Iara Mendonça'], cdd: '111.85' },
  {
    subject: 6,
    title: 'Lógica para conversas difíceis',
    subtitle: 'argumentar sem vencer',
    authors: ['Tobias Junqueira'],
    cdd: '160',
  },
  {
    subject: 7,
    title: 'Contratos em linguagem clara',
    subtitle: 'redação e boa-fé',
    authors: ['Márcia Delgado Rocha'],
    cdd: '346.02',
  },
  { subject: 7, title: 'O processo por dentro', subtitle: 'ritos, prazos e nulidades', authors: ['Heitor Balbino'], cdd: '347.05' },
  { subject: 7, title: 'Direito de vizinhança', subtitle: 'conflitos urbanos', authors: ['Silvana Coutinho'], cdd: '346.043' },
  {
    subject: 7,
    title: 'Trabalho e algoritmo',
    subtitle: 'novas formas de subordinação',
    authors: ['Emerson Padovan'],
    cdd: '344.01',
  },
  { subject: 7, title: 'Consumo e reparação', subtitle: 'práticas de defesa', authors: ['Lorena Tibúrcio'], cdd: '343.071' },
  {
    subject: 7,
    title: 'Ambiente e licenciamento',
    subtitle: 'estudos de caso',
    authors: ['Nuno Barcelos', 'Vânia Cerqueira'],
    cdd: '344.046',
  },
  { subject: 8, title: 'A aula que se escuta', subtitle: 'mediação e leitura', authors: ['Solange Peruzzo'], cdd: '371.3' },
  {
    subject: 8,
    title: 'Alfabetizar com o bairro',
    subtitle: 'territórios e letramento',
    authors: ['Carlos Eduardo Mainardi'],
    cdd: '372.4',
  },
  {
    subject: 8,
    title: 'Avaliação sem medo',
    subtitle: 'instrumentos e devolutivas',
    authors: ['Rita Salamanca'],
    cdd: '371.26',
  },
  {
    subject: 8,
    title: 'Bibliotecas escolares vivas',
    subtitle: 'formação de leitores',
    authors: ['Wilson Antunes Prado'],
    cdd: '027.8',
  },
  { subject: 8, title: 'Matemática que faz sentido', subtitle: 'sequências didáticas', authors: ['Nara Espósito'], cdd: '372.7' },
  {
    subject: 8,
    title: 'Educação de jovens e adultos',
    subtitle: 'percursos e evasão',
    authors: ['Jairo Bezerra Lima'],
    cdd: '374',
  },
  { subject: 9, title: 'O menino que colecionava trovões', subtitle: 'ilustrado', authors: ['Beatriz Cordovil'], cdd: 'I869' },
  { subject: 9, title: 'A biblioteca do porão', subtitle: 'aventura', authors: ['Tiago Malheiros'], cdd: 'I869' },
  {
    subject: 9,
    title: 'Dona Estrela e o vento sul',
    subtitle: 'histórias para ler alto',
    authors: ['Lúcia Bertoldo'],
    cdd: 'I869',
  },
  { subject: 9, title: 'Bicho de sete cadernos', subtitle: 'poemas para crianças', authors: ['Ana Clara Fontoura'], cdd: 'I869.1' },
  {
    subject: 9,
    title: 'Um dia inteiro de segunda-feira',
    subtitle: 'novela juvenil',
    authors: ['Rafael Quirino'],
    cdd: 'IJ869',
  },
  { subject: 9, title: 'O mapa do pátio', subtitle: 'aventura ilustrada', authors: ['Priscila Damasceno'], cdd: 'I869' },
  {
    subject: 10,
    title: 'Primeiros socorros no dia a dia',
    subtitle: 'manual ilustrado',
    authors: ['Ítalo Bastos'],
    cdd: '616.02',
  },
  { subject: 10, title: 'Sono, o remédio esquecido', subtitle: 'higiene do sono', authors: ['Camila Werneck'], cdd: '616.849' },
  {
    subject: 10,
    title: 'Cozinha e pressão alta',
    subtitle: 'sal, sabor e substituições',
    authors: ['Denise Frugoli'],
    cdd: '641.563',
  },
  {
    subject: 10,
    title: 'Saúde mental na escola',
    subtitle: 'acolhimento e encaminhamento',
    authors: ['Paulo Sérgio Tannus'],
    cdd: '616.89',
  },
  {
    subject: 10,
    title: 'Envelhecer em movimento',
    subtitle: 'atividade física e autonomia',
    authors: ['Marlene Iizuka'],
    cdd: '613.7',
  },
  {
    subject: 10,
    title: 'Vacinas: perguntas honestas',
    subtitle: 'imunização explicada',
    authors: ['Renata Chaib', 'Gil Moreno'],
    cdd: '614.47',
  },
]

const PUBLISHERS = [
  'Editora Aurora',
  'Casa do Verbo',
  'Selo Miramar',
  'Edições Farol',
  'Tipografia Nova',
  'Editora Cerrado',
  'Livraria do Sul',
  'Boralinha Editorial',
]

const LANGUAGES = ['pt-BR', 'pt-BR', 'pt-BR', 'pt-BR', 'en', 'es']

const SYNOPSIS_OPEN: Record<number, string[]> = {
  1: [
    'Uma narrativa de fôlego curto e memória longa, construída em capítulos que se abrem como quartos de uma casa antiga.',
    'A prosa acompanha personagens comuns em decisões que só parecem pequenas até o fim do parágrafo.',
  ],
  2: [
    'A pesquisa parte de arquivos municipais pouco visitados e recompõe um período que os manuais resumem em duas linhas.',
    'O livro cruza documentação oficial e relatos orais para mostrar como a vida cotidiana registrou o que a política não escreveu.',
  ],
  3: [
    'O texto apresenta os conceitos a partir de observações que qualquer leitor pode repetir em casa ou no quintal.',
    'Com linguagem direta e figuras próprias, a obra sai da fórmula para o fenômeno e volta com a fórmula explicada.',
  ],
  4: [
    'Um guia prático que sai do jargão e mostra as decisões de projeto por trás das ferramentas que já usamos todos os dias.',
    'A obra combina fundamentos e estudos de caso reais, com exercícios que cabem em uma máquina modesta.',
  ],
  5: [
    'Um ensaio visual com reproduções em papel couché e notas técnicas sobre materiais, gestos e ateliês.',
    'A obra percorre autores, oficinas e periferias para mostrar como a imagem se produz antes de ser assinada.',
  ],
  6: [
    'Seis ensaios curtos que preferem a pergunta bem posta à resposta apressada.',
    'O argumento avança devagar, revisitando exemplos triviais até que eles deixem de parecer triviais.',
  ],
  7: [
    'Manual de consulta que reúne jurisprudência recente, modelos comentados e um glossário para não especialistas.',
    'A exposição segue o rito real do procedimento, com quadros que resumem prazos e consequências de cada etapa.',
  ],
  8: [
    'Relatos de sala de aula acompanhados de sequências didáticas prontas para adaptação em qualquer rede.',
    'A obra discute formação docente sem receita pronta, a partir de experiências documentadas em escolas públicas.',
  ],
  9: [
    'História ilustrada para leitores em formação, com frases curtas e imagens que ampliam o texto em vez de repeti-lo.',
    'Uma aventura de leitura fluida, pensada para a leitura em voz alta e para os primeiros livros lidos sozinho.',
  ],
  10: [
    'Guia de referência revisado por especialistas, com quadros de sinais de alerta e orientação sobre quando procurar ajuda.',
    'O livro traduz recomendações clínicas para a linguagem do dia a dia, sem prometer atalhos.',
  ],
}

const SYNOPSIS_CLOSE = [
  'Traz bibliografia comentada e índice remissivo.',
  'Esta edição inclui posfácio inédito e notas da autoria.',
  'Acompanha caderno de imagens e sugestões de leitura.',
  'Texto revisto e ampliado para esta edição.',
  'Com prefácio da equipe de referência da biblioteca.',
]

/** Slug simples, também usado ao cadastrar obra na área do bibliotecário. */
export function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

function isbnFor(n: number): string {
  const body = String(6500000000 + n * 7919).padStart(10, '0')
  return `978-85-${body.slice(0, 3)}-${body.slice(3, 7)}-${body.slice(9, 10)}`
}

function buildWorks(): Work[] {
  return WORK_SEEDS.map((seed, i) => {
    const r = rng('work-' + seed.title)
    const id = i + 1
    // Assunto principal e, em um terço das obras, um assunto secundário.
    const subjectIds = [seed.subject]
    if (r() < 0.34) {
      const extra = between(r, 1, 10)
      if (extra !== seed.subject) subjectIds.push(extra)
    }
    const opens = SYNOPSIS_OPEN[seed.subject]
    return {
      id,
      slug: slugify(seed.title),
      isbn: isbnFor(id),
      title: seed.title,
      subtitle: seed.subtitle,
      authors: seed.authors,
      publisher: pick(PUBLISHERS, r),
      year: between(r, 2005, 2025),
      edition: `${between(r, 1, 6)}ª edição`,
      language: pick(LANGUAGES, r),
      pages: between(r, 96, 624),
      synopsis: `${opens[Math.floor(r() * opens.length)]} ${pick(SYNOPSIS_CLOSE, r)}`,
      subjectIds,
      coverSeed: `capa-${slugify(seed.title)}`,
      replacementValue: between(r, 12, 48) * 5,
      addedAt: dayAt(-between(r, 30, 1500), 9),
    }
  })
}

export const WORKS: Work[] = buildWorks()

// ---- Exemplares ---------------------------------------------------------
// ~140 objetos físicos. O tombo é a identidade do exemplar no balcão; a
// situação aqui é a do objeto — a disponibilidade da obra é derivada depois.

function buildCopies(): Copy[] {
  const out: Copy[] = []
  let seq = 0

  for (let w = 0; w < WORKS.length; w++) {
    const work = WORKS[w]
    const r = rng('copies-' + work.slug)
    const cdd = WORK_SEEDS[w].cdd
    const mark = work.authors[0].split(' ').pop()!.slice(0, 3).toUpperCase()
    // Obras infantis e didáticas circulam mais, então têm mais exemplares.
    const heavy = work.subjectIds.includes(9) || work.subjectIds.includes(8)
    const count = heavy ? between(r, 3, 4) : between(r, 1, 3)

    for (let i = 0; i < count; i++) {
      seq++
      out.push({
        id: seq,
        workId: work.id,
        tombo: `T-${String(seq).padStart(5, '0')}`,
        state: 'acervo',
        shelf: `${cdd} ${mark}${count > 1 ? `/${i + 1}` : ''}`,
        acquiredAt: dayAt(-between(r, 20, 2400), 9),
      })
    }
  }

  return out
}

const COPIES_BASE: Copy[] = buildCopies()

// Alguns exemplares saem de circulação: manutenção e um extravio.
const MAINTENANCE_TOMBOS = ['T-00007', 'T-00031', 'T-00058', 'T-00079', 'T-00104', 'T-00127']
const LOST_TOMBO = 'T-00046'
const MAINTENANCE_NOTES = [
  'Encadernação solta — na oficina',
  'Páginas rasgadas, em restauro',
  'Capa danificada por umidade',
  'Aguardando reposição da folha de rosto',
  'Higienização programada',
  'Em avaliação de descarte',
]

for (const copy of COPIES_BASE) {
  const idx = MAINTENANCE_TOMBOS.indexOf(copy.tombo)
  if (idx >= 0) {
    copy.state = 'manutencao'
    copy.note = MAINTENANCE_NOTES[idx]
  }
  if (copy.tombo === LOST_TOMBO) {
    copy.state = 'extraviado'
    copy.note = 'Não devolvido após 90 dias — baixa por extravio'
  }
}

// ---- Leitores -----------------------------------------------------------

export const VISITOR_READER_ID = 1

interface ReaderSeed {
  name: string
  profile: ReaderProfile
}

const READER_SEEDS: ReaderSeed[] = [
  { name: 'Bruna Salgado', profile: 'aluno' },
  { name: 'Otávio Rezende', profile: 'professor' },
  { name: 'Marina Aguiar', profile: 'aluno' },
  { name: 'Sueli Campos', profile: 'comunidade' },
  { name: 'Denis Vilela', profile: 'aluno' },
  { name: 'Heloísa Furtado', profile: 'professor' },
  { name: 'Caio Belmonte', profile: 'aluno' },
  { name: 'Rita Salamanca', profile: 'comunidade' },
  { name: 'Wagner Estrela', profile: 'aluno' },
  { name: 'Nara Espósito', profile: 'professor' },
  { name: 'Ivo Guimarães', profile: 'aluno' },
  { name: 'Clarice Bonfim', profile: 'comunidade' },
  { name: 'Fabrício Toledo', profile: 'aluno' },
  { name: 'Lúcia Bertoldo', profile: 'professor' },
  { name: 'Tainá Moreira', profile: 'aluno' },
  { name: 'Everaldo Pizzi', profile: 'comunidade' },
  { name: 'Jussara Bandeira', profile: 'aluno' },
  { name: 'Rodrigo Sanches', profile: 'aluno' },
  { name: 'Neusa Portela', profile: 'professor' },
  { name: 'Léo Vasconcelos', profile: 'aluno' },
  { name: 'Amanda Kuroda', profile: 'comunidade' },
  { name: 'Sérgio Tannus', profile: 'professor' },
  { name: 'Bianca Lodi', profile: 'aluno' },
  { name: 'Elias Peçanha', profile: 'aluno' },
  { name: 'Verônica Almeida', profile: 'comunidade' },
  { name: 'Gustavo Frugoli', profile: 'aluno' },
  { name: 'Priscila Damasceno', profile: 'professor' },
  { name: 'Márcio Balbino', profile: 'aluno' },
  { name: 'Cristina Volpi', profile: 'comunidade' },
  { name: 'Anderson Quirino', profile: 'aluno' },
  { name: 'Simone Marim', profile: 'aluno' },
  { name: 'Túlio Barcelos', profile: 'professor' },
  { name: 'Eliane Chaib', profile: 'comunidade' },
  { name: 'Vitor Amarante', profile: 'aluno' },
  { name: 'Regina Poppe', profile: 'professor' },
  { name: 'Sandro Delfino', profile: 'aluno' },
  { name: 'Kelly Tibúrcio', profile: 'comunidade' },
  { name: 'Hugo Mainardi', profile: 'aluno' },
  { name: 'Débora Cerqueira', profile: 'aluno' },
  { name: 'Nelson Padovan', profile: 'professor' },
  { name: 'Aline Buzzi', profile: 'comunidade' },
  { name: 'Renan Sequeira', profile: 'aluno' },
  { name: 'Larissa Antunes', profile: 'aluno' },
  { name: 'Wilson Prado', profile: 'comunidade' },
  { name: 'Yara Bittencourt', profile: 'aluno' },
]

/** Leitores com pendência de cadastro — suspensos no balcão. */
const SUSPENDED = [16, 29, 38]

function registrationFor(profile: ReaderProfile, id: number, r: () => number): string {
  if (profile === 'aluno') return `${between(r, 2021, 2026)}${String(100000 + id * 137).slice(0, 6)}`
  if (profile === 'professor') return `DOC-${String(300 + id).padStart(4, '0')}`
  return `COM-${String(10000 + id * 7).padStart(5, '0')}`
}

function buildReaders(): Reader[] {
  return READER_SEEDS.map((seed, i) => {
    const id = i + 1
    const r = rng('reader-' + seed.name)
    const handle = slugify(seed.name).replace(/-/g, '.')
    return {
      id,
      name: seed.name,
      email: `${handle}@acervo.com`,
      avatar: av(seed.name),
      document: `${between(r, 100, 999)}.${between(r, 100, 999)}.${between(r, 100, 999)}-${between(r, 10, 99)}`,
      profile: seed.profile,
      registration: registrationFor(seed.profile, id, r),
      joinedAt: dayAt(-between(r, 40, 1800), 11),
      active: !SUSPENDED.includes(id),
    }
  })
}

export const READERS: Reader[] = buildReaders()

// ---- Empréstimos --------------------------------------------------------
// ~220 empréstimos cobrindo 120 dias. A geração é cronológica e respeita a
// ocupação de cada exemplar: um exemplar nunca sai duas vezes ao mesmo tempo.

const LIBRARIANS = ['Marina Aguiar', 'Otávio Rezende', 'Sueli Campos', 'Denis Vilela']

/** Vencimento a partir de um instante, pulando domingo (a biblioteca não abre). */
function seedDueDate(fromMs: number, days: number): number {
  const d = new Date(fromMs + days * DAY)
  if (d.getDay() === 0) d.setDate(d.getDate() + 1)
  d.setHours(19, 0, 0, 0)
  return d.getTime()
}

const LOAN_COUNT = 220
const HISTORY_DAYS = 120

function buildLoans(): Loan[] {
  const r = mulberry32(20260905)
  const out: Loan[] = []

  // Exemplares que circulam (o extraviado saiu e não voltou).
  const circulating = COPIES_BASE.filter((c) => c.state === 'acervo' || c.state === 'extraviado')
  const busyUntil = new Map<number, number>()
  const activeByReader = new Map<number, number>()

  // Instantes de empréstimo distribuídos nos 120 dias, em ordem.
  const times: number[] = []
  for (let i = 0; i < LOAN_COUNT; i++) {
    times.push(BASE - HISTORY_DAYS * DAY + Math.floor((HISTORY_DAYS * DAY * (i + r() * 0.9)) / LOAN_COUNT))
  }
  times.sort((a, b) => a - b)

  let id = 0
  for (const t of times) {
    // Exemplar livre naquele instante.
    let copy = circulating[Math.floor(r() * circulating.length)]
    let guard = 0
    while ((busyUntil.get(copy.id) ?? 0) > t && guard < 40) {
      copy = circulating[Math.floor(r() * circulating.length)]
      guard++
    }
    if ((busyUntil.get(copy.id) ?? 0) > t) continue

    const reader = READERS[Math.floor(r() * READERS.length)]
    const term = DEFAULT_RULES.term[reader.profile]
    // Renovações prolongam o prazo — e é assim que o vencimento fica gravado.
    const renewals = r() < 0.26 ? between(r, 1, term.maxRenewals) : 0
    const due = seedDueDate(t, term.days * (1 + renewals))

    const recent = BASE - t < 42 * DAY
    const inHand = activeByReader.get(reader.id) ?? 0
    // Empréstimo antigo já voltou; entre os recentes, parte segue na mão do leitor.
    const stillOut = recent && r() < 0.42 && inHand < term.maxItems

    let returnedAt: string | null = null
    let until: number
    if (stillOut) {
      until = Math.max(due, BASE) + DAY
      activeByReader.set(reader.id, inHand + 1)
    } else {
      // 0,45–1,35 do prazo: gera devolução no prazo e devolução com atraso.
      const factor = 0.45 + r() * 0.9
      const back = Math.min(t + Math.round(term.days * (1 + renewals) * factor * DAY), BASE - 3_600_000)
      returnedAt = iso(Math.max(back, t + 3_600_000))
      until = new Date(returnedAt).getTime()
    }

    busyUntil.set(copy.id, until)

    out.push({
      id: ++id,
      copyId: copy.id,
      readerId: reader.id,
      lentAt: iso(t),
      dueAt: iso(due),
      returnedAt,
      renewals,
      lentBy: LIBRARIANS[Math.floor(r() * LIBRARIANS.length)],
    })
  }

  return out
}

export const LOANS: Loan[] = buildLoans()

// O exemplar com empréstimo ativo fica "emprestado": a situação do objeto e o
// empréstimo contam a mesma história.
export const COPIES: Copy[] = COPIES_BASE.map((copy) => {
  const active = LOANS.some((l) => l.copyId === copy.id && l.returnedAt === null)
  return active && copy.state === 'acervo' ? { ...copy, state: 'emprestado' as const } : { ...copy }
})

// ---- Reservas -----------------------------------------------------------
// 18 reservas nas obras sem exemplar livre, cobrindo os cinco estados.

function buildHolds(): Hold[] {
  const r = mulberry32(778899)
  const out: Hold[] = []

  // Obras disputadas: nenhum exemplar em `acervo` no momento da semente.
  const contested = WORKS.filter((w) => {
    const copies = COPIES.filter((c) => c.workId === w.id)
    return copies.length > 0 && copies.every((c) => c.state !== 'acervo')
  })
  const pool = (contested.length >= 7 ? contested : [...contested, ...WORKS]).slice(0, 7)

  // Cada linha vira uma reserva; a ordem dentro da obra é a ordem da fila.
  const plan: { workIndex: number; status: Hold['status']; ageDays: number; readyDays?: number }[] = [
    { workIndex: 0, status: 'disponivel', ageDays: 9, readyDays: 1 },
    { workIndex: 0, status: 'fila', ageDays: 7 },
    { workIndex: 0, status: 'fila', ageDays: 4 },
    { workIndex: 0, status: 'fila', ageDays: 2 },
    { workIndex: 1, status: 'disponivel', ageDays: 12, readyDays: 5 },
    { workIndex: 1, status: 'fila', ageDays: 8 },
    { workIndex: 1, status: 'fila', ageDays: 3 },
    { workIndex: 2, status: 'expirada', ageDays: 24, readyDays: 12 },
    { workIndex: 2, status: 'fila', ageDays: 10 },
    { workIndex: 2, status: 'fila', ageDays: 6 },
    { workIndex: 3, status: 'retirada', ageDays: 30, readyDays: 22 },
    { workIndex: 3, status: 'fila', ageDays: 5 },
    { workIndex: 4, status: 'cancelada', ageDays: 19 },
    { workIndex: 4, status: 'fila', ageDays: 11 },
    { workIndex: 4, status: 'fila', ageDays: 1 },
    { workIndex: 5, status: 'expirada', ageDays: 33, readyDays: 20 },
    { workIndex: 5, status: 'fila', ageDays: 9 },
    { workIndex: 6, status: 'fila', ageDays: 2 },
  ]

  let id = 0
  const used = new Set<string>()

  for (const entry of plan) {
    const work = pool[entry.workIndex % pool.length]
    if (!work) continue

    // O visitante entra na fila de duas obras — é o que a "Minha estante" mostra.
    let readerId = id === 1 || id === 8 ? VISITOR_READER_ID : READERS[Math.floor(r() * READERS.length)].id
    let guard = 0
    while (used.has(`${work.id}-${readerId}`) && guard < 30) {
      readerId = READERS[Math.floor(r() * READERS.length)].id
      guard++
    }
    used.add(`${work.id}-${readerId}`)

    const readyAt = entry.readyDays != null ? dayAt(-entry.readyDays, 14) : null
    const expiresAt = readyAt != null ? iso(new Date(readyAt).getTime() + DEFAULT_RULES.holdValidDays * DAY) : null

    out.push({
      id: ++id,
      workId: work.id,
      readerId,
      createdAt: dayAt(-entry.ageDays, 10, between(r, 0, 59)),
      status: entry.status,
      readyAt,
      expiresAt,
    })
  }

  return out
}

export const HOLDS: Hold[] = buildHolds()

// ---- Multas -------------------------------------------------------------
// Só o desfecho. O valor sempre sai de `fineFor(loanId, at)`.

const WAIVE_REASONS = [
  'Atestado médico apresentado',
  'Falha no sistema de devolução',
  'Unidade fechada na data prevista',
]

function buildFines(): Fine[] {
  const r = mulberry32(424242)
  const out: Fine[] = []
  let id = 0

  for (const loan of LOANS) {
    const reader = READERS.find((x) => x.id === loan.readerId)!
    const due = new Date(loan.dueAt).getTime()
    const end = loan.returnedAt ? new Date(loan.returnedAt).getTime() : BASE
    if (end <= due) continue

    if (DEFAULT_RULES.fineExempt.includes(reader.profile)) {
      out.push({
        id: ++id,
        loanId: loan.id,
        status: 'isenta',
        settledAt: loan.returnedAt,
        waivedReason: 'Perfil isento de multa pelo regulamento',
      })
      continue
    }

    if (loan.returnedAt === null) {
      // Atraso em aberto: a multa cresce enquanto o exemplar não volta.
      out.push({ id: ++id, loanId: loan.id, status: 'aberta', settledAt: null })
      continue
    }

    // Devolvido com atraso: quase sempre pago no balcão; parte fica em aberto
    // e algumas poucas viram isenção justificada.
    const roll = r()
    if (roll < 0.72) {
      out.push({ id: ++id, loanId: loan.id, status: 'paga', settledAt: loan.returnedAt })
    } else if (roll < 0.9) {
      out.push({ id: ++id, loanId: loan.id, status: 'aberta', settledAt: null })
    } else {
      out.push({
        id: ++id,
        loanId: loan.id,
        status: 'isenta',
        settledAt: loan.returnedAt,
        waivedReason: pick(WAIVE_REASONS, r),
      })
    }
  }

  return out
}

export const FINES: Fine[] = buildFines()

/** Cópia nova da semente — usada na criação da store e no botão "restaurar". */
export function seedData() {
  return {
    subjects: SUBJECTS.map((s) => ({ ...s })),
    branches: BRANCHES.map((b) => ({ ...b })),
    works: WORKS.map((w) => ({ ...w, authors: [...w.authors], subjectIds: [...w.subjectIds] })),
    copies: COPIES.map((c) => ({ ...c })),
    readers: READERS.map((x) => ({ ...x })),
    loans: LOANS.map((l) => ({ ...l })),
    holds: HOLDS.map((h) => ({ ...h })),
    fines: FINES.map((f) => ({ ...f })),
    rules: {
      ...DEFAULT_RULES,
      term: {
        aluno: { ...DEFAULT_RULES.term.aluno },
        professor: { ...DEFAULT_RULES.term.professor },
        comunidade: { ...DEFAULT_RULES.term.comunidade },
      },
      fineExempt: [...DEFAULT_RULES.fineExempt],
    } as Rules,
    seededAt: BASE,
  }
}
