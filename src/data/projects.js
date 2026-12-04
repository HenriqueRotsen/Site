// Projetos exibidos na vitrine da Home.
// As telas ficam em src/components/images/projects/<slug>/ (arquivos numerados: 01-..., 02-...).
// Arquivos com "mobile" no nome aparecem no mockup de celular.
// Legendas: shots.json na pasta projects/ ({ slug: [{ file, title_pt, title_en }] }); se faltar,
// a legenda sai do nome do arquivo.

export const PROJECTS = [
  {
    slug: 'max-cultural',
    name: 'MAX Cultural',
    address: 'maxcultural.com.br',
    accent: '#e0a458',
    client: { pt: 'MAX Cultural', en: 'MAX Cultural' },
    category: { pt: 'Suíte de gestão cultural', en: 'Cultural management suite' },
    tagline: { pt: 'Quatro sistemas, um só login.', en: 'Four systems, one login.' },
    description: {
      pt: 'Suíte para gestão de projetos culturais incentivados: um hub com login único conecta o financeiro, os indicadores de execução e a auditoria espelhada no SALIC.',
      en: 'A suite for managing incentivized cultural projects: a single sign-on hub connects finance, execution metrics and an audit module that mirrors SALIC.',
    },
    features: {
      pt: [
        'Login único entre os quatro apps, com papéis, permissões e logs',
        'Planejamento financeiro, pedidos, contas a pagar e fornecedores',
        'Inscrições, acompanhamento e prestação de contas das ações',
        'Auditoria de conformidade com sincronização do SALIC',
      ],
      en: [
        'Single sign-on across four apps, with roles, permissions and logs',
        'Financial planning, purchase orders, payables and suppliers',
        'Registrations, monitoring and accountability reports',
        'Compliance auditing synced with SALIC',
      ],
    },
    stack: ['Next.js', 'Prisma', 'PostgreSQL', 'Supabase', 'Vercel'],
  },
  {
    slug: 'aika-core',
    name: 'Aika Core',
    address: 'Aika Core · ERP',
    accent: '#ea580c',
    client: { pt: 'Aika Editora', en: 'Aika Editora' },
    category: { pt: 'ERP editorial', en: 'Publishing ERP' },
    tagline: { pt: 'A editora inteira em um só sistema.', en: 'The whole publishing house in one system.' },
    description: {
      pt: 'Plataforma integrada de gestão editorial: do acervo e do CRM à produção, contratos, financeiro, logística e um portal próprio para os autores.',
      en: 'An integrated publishing platform: from catalog and CRM to production, contracts, finance, logistics and a dedicated author portal.',
    },
    features: {
      pt: [
        'CRM com funil de oportunidades e atividades',
        'Kanban do ciclo editorial, da submissão à gráfica',
        'Contratos, pagamentos, notas fiscais e remessas',
        'Portal do autor com relatório de circulação',
        'MFA, controle de acesso por papel e trilha de auditoria',
      ],
      en: [
        'CRM with opportunity pipeline and activities',
        'Kanban for the editorial cycle, from submission to print',
        'Contracts, payments, invoices and shipments',
        'Author portal with circulation reports',
        'MFA, role-based access control and audit trail',
      ],
    },
    stack: ['Next.js 15', 'React 19', 'TypeScript', 'Prisma', 'PostgreSQL'],
  },
  {
    slug: 'aika-loja',
    name: 'Loja Aika',
    address: 'aikaeditora.com.br',
    accent: '#c2410c',
    client: { pt: 'Aika Editora', en: 'Aika Editora' },
    category: { pt: 'Loja virtual de livros', en: 'Online bookstore' },
    tagline: { pt: 'Livro físico ou ebook, no mesmo carrinho.', en: 'Print or ebook, in the same cart.' },
    description: {
      pt: 'Marketplace da editora com catálogo, carrinho, checkout integrado ao PagBank e uma biblioteca onde o leitor abre os ebooks comprados direto no navegador.',
      en: "The publisher's marketplace with catalog, cart, PagBank checkout and a library where readers open purchased ebooks right in the browser.",
    },
    features: {
      pt: [
        'Catálogo com destaques, novidades e mais vendidos',
        'Carrinho lateral e checkout com entrega e pagamento',
        'Biblioteca com leitor de EPUB integrado e protegido',
        'Cadastro com verificação de e-mail e recuperação de senha',
      ],
      en: [
        'Catalog with highlights, new releases and best sellers',
        'Side cart and checkout with shipping and payment',
        'Library with a built-in, protected EPUB reader',
        'Sign-up with e-mail verification and password recovery',
      ],
    },
    stack: ['Next.js', 'TypeScript', 'Prisma', 'Tailwind', 'PagBank'],
  },
  {
    slug: 'leticia',
    name: 'Letícia Cunha',
    address: 'Letícia Cunha · Nutricionista',
    accent: '#c8a46a',
    client: { pt: 'Letícia Cunha · Nutricionista', en: 'Letícia Cunha · Nutritionist' },
    category: { pt: 'Site + plataforma do paciente', en: 'Website + patient platform' },
    tagline: { pt: 'Do primeiro contato ao acompanhamento.', en: 'From first contact to follow-up.' },
    description: {
      pt: 'Site institucional e plataforma completa de atendimento: lista de espera, agenda, consultas on-line e uma área do paciente com dieta, exames e evolução.',
      en: 'Website and full care platform: waitlist, scheduling, online appointments and a patient area with meal plan, lab tests and progress.',
    },
    features: {
      pt: [
        'Lista de espera e questionário de pré-consulta',
        'Agenda, consulta on-line e pagamento por PIX ou cartão',
        'Plano alimentar, exames, fotos e gráficos de evolução',
        'Área de membros e contratos com assinatura digital',
        'Painel da nutricionista para pacientes, agenda e financeiro',
      ],
      en: [
        'Waitlist and pre-appointment questionnaire',
        'Scheduling, online appointments and PIX or card payment',
        'Meal plan, lab tests, photos and progress charts',
        'Members area and digitally signed contracts',
        'Practitioner dashboard for patients, schedule and finance',
      ],
    },
    stack: ['Next.js', 'Tailwind', 'Supabase', 'PWA'],
  },
  {
    slug: 'nina',
    name: 'Dra. Nina Rotsen',
    address: 'draninarotsen.com.br',
    accent: '#a0615a',
    client: { pt: 'Dra. Nina Rotsen · Ginecologia', en: 'Dr. Nina Rotsen · Gynecology' },
    category: { pt: 'Site + app da paciente', en: 'Website + patient app' },
    tagline: { pt: 'A jornada do tratamento, passo a passo.', en: 'The treatment journey, step by step.' },
    description: {
      pt: 'Site institucional e aplicativo para pacientes de reprodução assistida: cada etapa do tratamento, medicações, exames e orientações em um só lugar.',
      en: 'Website and app for assisted-reproduction patients: every treatment step, medication, lab test and guideline in one place.',
    },
    features: {
      pt: [
        'Jornada do tratamento com as próximas etapas',
        'Medicações, exames e consultas organizados',
        'Formulário pré-consulta e orientações',
        'Área da médica para acompanhar cada paciente',
        'Instalável no celular (PWA)',
      ],
      en: [
        'Treatment journey with upcoming steps',
        'Medications, lab tests and appointments in order',
        'Pre-appointment form and guidelines',
        'Doctor area to follow up on each patient',
        'Installable on the phone (PWA)',
      ],
    },
    stack: ['Next.js 15', 'Tailwind 4', 'Supabase', 'PWA'],
  },
];

// ---- Telas ----

const imageContext = require.context('../components/images/projects', true, /\/[^/]+\/[^/]+\.(jpe?g|png|webp)$/);
const manifestContext = require.context('../components/images/projects', false, /shots\.json$/);
const manifest = manifestContext.keys().length ? manifestContext(manifestContext.keys()[0]) : {};

function titleFromFile(file) {
  const base = file
    .replace(/\.[a-z]+$/i, '')
    .replace(/^\d+[-_]?/, '')
    .replace(/(^|[-_])mobile([-_]|$)/i, '$1')
    .replace(/[-_]+/g, ' ')
    .trim();
  return base ? base.charAt(0).toUpperCase() + base.slice(1) : '';
}

export function getScreens(slug) {
  const meta = manifest[slug] || [];
  return imageContext
    .keys()
    .filter((key) => key.startsWith(`./${slug}/`))
    .sort()
    .map((key) => {
      const file = key.split('/').pop();
      const info = meta.find((m) => m.file === file || (m.file || '').endsWith(`/${file}`)) || {};
      const mod = imageContext(key);
      const fallback = titleFromFile(file);
      return {
        src: mod.default || mod,
        file,
        mobile: info.kind ? info.kind === 'mobile' : /mobile/i.test(file),
        title: { pt: info.title_pt || fallback, en: info.title_en || info.title_pt || fallback },
      };
    });
}
