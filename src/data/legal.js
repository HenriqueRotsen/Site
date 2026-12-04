// Textos das páginas legais (Termos de uso, Política de privacidade e Política de cookies).
// Ao mudar o que o site coleta ou os cookies que grava, atualize aqui e a data de atualização.

export const LEGAL_UPDATED = { pt: '3 de dezembro de 2026', en: 'December 3, 2026' };

const CONTROLLER = 'Henrique Rotsen Santos Ferreira';
const EMAIL = 'contato@henriquerotsen.com.br';

export const LEGAL_EMAIL = EMAIL;

export const COOKIE_TABLE = {
  pt: [
    {
      name: 'billing_session',
      type: 'Essencial',
      purpose: 'Mantém você conectado ao Portal com segurança (cookie HttpOnly, inacessível a scripts).',
      duration: '30 dias, renovados a cada uso',
    },
    {
      name: 'hr_cookie_consent',
      type: 'Essencial',
      purpose: 'Guarda a sua escolha sobre cookies.',
      duration: '12 meses',
    },
    {
      name: 'i18nextLng',
      type: 'Essencial (armazenamento local)',
      purpose: 'Lembra o idioma escolhido (português ou inglês).',
      duration: 'Até você limpar o navegador',
    },
    {
      name: 'billing_client_cnpj_digits',
      type: 'Essencial (armazenamento da sessão)',
      purpose: 'Guarda o CNPJ informado só enquanto você digita o código de acesso.',
      duration: 'Apagado ao entrar ou fechar a aba',
    },
    {
      name: '_ga, _ga_*',
      type: 'Análise (opcional)',
      purpose: 'Google Analytics: estatísticas anônimas de visitas, como páginas vistas e tipo de dispositivo.',
      duration: 'Até 2 anos',
    },
  ],
  en: [
    {
      name: 'billing_session',
      type: 'Essential',
      purpose: 'Keeps you securely signed in to the Portal (HttpOnly cookie, not readable by scripts).',
      duration: '30 days, renewed on each use',
    },
    {
      name: 'hr_cookie_consent',
      type: 'Essential',
      purpose: 'Stores your cookie choice.',
      duration: '12 months',
    },
    {
      name: 'i18nextLng',
      type: 'Essential (local storage)',
      purpose: 'Remembers your language (Portuguese or English).',
      duration: 'Until you clear your browser',
    },
    {
      name: 'billing_client_cnpj_digits',
      type: 'Essential (session storage)',
      purpose: 'Keeps the CNPJ you entered only while you type the access code.',
      duration: 'Deleted when you sign in or close the tab',
    },
    {
      name: '_ga, _ga_*',
      type: 'Analytics (optional)',
      purpose: 'Google Analytics: anonymous visit statistics, such as pages viewed and device type.',
      duration: 'Up to 2 years',
    },
  ],
};

export const LEGAL = {
  termos: {
    pt: {
      eyebrow: 'Termos de uso',
      title: 'Termos de uso',
      intro: `Estes termos regem o uso do site henriquerotsen.com.br e do Portal (área restrita), mantidos por ${CONTROLLER}, microempreendedor individual. Ao usar o site ou o Portal, você concorda com eles.`,
      sections: [
        {
          title: 'O site',
          paragraphs: [
            'O site apresenta o meu trabalho, projetos, trajetória e formas de contato. As informações têm caráter informativo e não constituem proposta comercial. Propostas e preços são enviados individualmente.',
          ],
        },
        {
          title: 'O Portal',
          paragraphs: [
            'O Portal é exclusivo para clientes com contrato ativo e para a administração. Nele ficam faturas, notas fiscais e contratos.',
          ],
          list: [
            'O acesso é feito com um código de verificação enviado ao e-mail cadastrado. Esse código é pessoal e não deve ser compartilhado.',
            'Você é responsável por manter seguro o e-mail que recebe os códigos.',
            'A sessão fica salva no navegador por 30 dias e é renovada a cada uso. Em computadores compartilhados, use sempre o botão Sair.',
            'Se notar qualquer acesso que não reconhece, avise imediatamente pelo e-mail de contato.',
          ],
        },
        {
          title: 'Uso adequado',
          paragraphs: ['Ao usar o site e o Portal, você se compromete a não:'],
          list: [
            'tentar acessar áreas, dados ou contas de outras pessoas;',
            'testar, explorar ou contornar mecanismos de segurança sem autorização por escrito;',
            'sobrecarregar o serviço com requisições automatizadas;',
            'enviar conteúdo ilegal, ofensivo ou com código malicioso pelo formulário de contato.',
          ],
        },
        {
          title: 'Propriedade intelectual',
          paragraphs: [
            'Os textos, o design e a marca HR deste site são de minha autoria. Não podem ser copiados para fins comerciais sem autorização.',
            'As telas dos projetos são exibidas como portfólio, com dados fictícios de demonstração. Nomes e marcas dos clientes pertencem aos respectivos titulares.',
          ],
        },
        {
          title: 'Serviços contratados',
          paragraphs: [
            'O desenvolvimento de sistemas e demais serviços são regidos por contrato próprio, assinado entre as partes. Em caso de conflito, o contrato prevalece sobre estes termos.',
          ],
        },
        {
          title: 'Responsabilidade',
          paragraphs: [
            'Trabalho para manter o site e o Portal disponíveis e seguros, mas não posso garantir funcionamento ininterrupto. Interrupções para manutenção ou por falhas de provedores podem acontecer.',
            'O site pode ter links para sites de terceiros (como artigos e repositórios). Não respondo pelo conteúdo nem pelas práticas desses sites.',
          ],
        },
        {
          title: 'Privacidade',
          paragraphs: [
            'O tratamento de dados pessoais está descrito na Política de privacidade, e o uso de cookies na Política de cookies.',
          ],
        },
        {
          title: 'Alterações e legislação',
          paragraphs: [
            'Estes termos podem ser atualizados. A data da última atualização fica no topo desta página.',
            'Aplica-se a legislação brasileira. Fica eleito o foro da comarca de Belo Horizonte/MG, salvo disposição legal em contrário, como nas relações de consumo.',
          ],
        },
      ],
    },
    en: {
      eyebrow: 'Terms of use',
      title: 'Terms of use',
      intro: `These terms govern the use of henriquerotsen.com.br and its Portal (restricted area), run by ${CONTROLLER}, a Brazilian sole proprietor (MEI). By using the site or the Portal, you agree to them.`,
      sections: [
        {
          title: 'The website',
          paragraphs: [
            'The website presents my work, projects, background and contact options. Its content is informational and is not a commercial offer. Proposals and prices are sent individually.',
          ],
        },
        {
          title: 'The Portal',
          paragraphs: [
            'The Portal is exclusive to clients with an active contract and to the administration. It holds invoices, tax invoices and contracts.',
          ],
          list: [
            'Access uses a verification code sent to the registered e-mail. The code is personal and must not be shared.',
            'You are responsible for keeping the e-mail account that receives the codes secure.',
            'Your session is kept in the browser for 30 days and renewed on each use. On shared computers, always use the Sign out button.',
            'If you notice any access you do not recognize, let me know right away at the contact e-mail.',
          ],
        },
        {
          title: 'Acceptable use',
          paragraphs: ['When using the website and the Portal, you agree not to:'],
          list: [
            "try to access other people's areas, data or accounts;",
            'test, exploit or bypass security mechanisms without written authorization;',
            'overload the service with automated requests;',
            'send illegal, offensive or malicious content through the contact form.',
          ],
        },
        {
          title: 'Intellectual property',
          paragraphs: [
            'The texts, design and HR brand of this website are my own and may not be copied for commercial purposes without permission.',
            "Project screens are shown as a portfolio, with fictitious demo data. Client names and brands belong to their respective owners.",
          ],
        },
        {
          title: 'Contracted services',
          paragraphs: [
            'Software development and other services are governed by a separate contract signed by the parties. In case of conflict, the contract prevails over these terms.',
          ],
        },
        {
          title: 'Liability',
          paragraphs: [
            'I work to keep the website and the Portal available and secure, but cannot guarantee uninterrupted operation. Downtime for maintenance or provider failures may happen.',
            'The website may link to third-party sites (such as papers and repositories). I am not responsible for their content or practices.',
          ],
        },
        {
          title: 'Privacy',
          paragraphs: ['Personal data processing is described in the Privacy policy, and cookie use in the Cookie policy.'],
        },
        {
          title: 'Changes and governing law',
          paragraphs: [
            'These terms may be updated. The date of the last update is shown at the top of this page.',
            'Brazilian law applies. The courts of Belo Horizonte/MG have jurisdiction, unless the law provides otherwise, as in consumer relations.',
          ],
        },
      ],
    },
  },

  privacidade: {
    pt: {
      eyebrow: 'Privacidade',
      title: 'Política de privacidade',
      intro: `Esta política explica como ${CONTROLLER} (o controlador) trata dados pessoais no site henriquerotsen.com.br e no Portal, de acordo com a Lei Geral de Proteção de Dados (Lei 13.709/2018).`,
      sections: [
        {
          title: 'Dados que coletamos',
          list: [
            'Formulário de contato: nome, e-mail, mensagem, tipo de projeto escolhido e idioma do site.',
            'Contato direto: os dados que você enviar por e-mail ou WhatsApp.',
            'Portal do cliente: razão social, CNPJ, e-mail de faturamento, nome e telefone do responsável, endereço, além de faturas, notas fiscais e contratos.',
            'Segurança e acesso: endereço IP, data e hora de login e de ações no Portal, e códigos de verificação. O CNPJ usado no login e os códigos são guardados de forma cifrada (hash), e os códigos expiram em minutos.',
            'Navegação, apenas com o seu consentimento: estatísticas do Google Analytics, como páginas visitadas, tipo de dispositivo e localização aproximada.',
          ],
        },
        {
          title: 'Para que usamos e com qual base legal',
          list: [
            'Responder a contatos e preparar propostas: procedimentos preliminares a contrato e legítimo interesse.',
            'Prestar os serviços contratados, emitir faturas, notas fiscais e contratos: execução de contrato.',
            'Guardar documentos fiscais e contábeis: cumprimento de obrigação legal.',
            'Proteger o Portal contra acessos indevidos e fraudes: legítimo interesse e obrigação legal.',
            'Gerar estatísticas de visitas: consentimento, que pode ser retirado a qualquer momento.',
          ],
        },
        {
          title: 'Com quem compartilhamos',
          paragraphs: [
            'Não vendemos dados pessoais. Eles são compartilhados apenas com provedores que operam o site e o Portal, sob as nossas instruções:',
          ],
          list: [
            'Cloudflare: hospedagem da API, banco de dados e arquivos do Portal.',
            'Resend: envio de e-mails (respostas de contato, códigos de acesso e faturas).',
            'GitHub Pages: hospedagem do site.',
            'Google Analytics: estatísticas de visitas, somente se você aceitar.',
            'Autoridades públicas, quando houver obrigação legal ou ordem judicial.',
          ],
        },
        {
          title: 'Transferência internacional',
          paragraphs: [
            'Alguns provedores podem processar dados fora do Brasil. Nesses casos, adotamos provedores com garantias adequadas de proteção, como cláusulas contratuais e padrões reconhecidos de segurança.',
          ],
        },
        {
          title: 'Por quanto tempo guardamos',
          list: [
            'Mensagens de contato: pelo tempo necessário para responder e acompanhar a conversa.',
            'Dados de clientes, faturas, notas e contratos: durante a relação comercial e pelos prazos exigidos pela legislação fiscal e civil.',
            'Registros de acesso: pelo prazo exigido pelo Marco Civil da Internet e pelo tempo necessário para a segurança do Portal.',
            'Sessões e códigos de verificação: apagados automaticamente ao expirar.',
          ],
        },
        {
          title: 'Segurança',
          paragraphs: [
            'Usamos conexão criptografada (HTTPS), cookies de sessão inacessíveis a scripts, verificação em duas etapas por e-mail, dados sensíveis cifrados, limite de tentativas de login e registro de auditoria. Nenhum sistema é totalmente imune a incidentes; se algum afetar os seus dados, você será avisado.',
          ],
        },
        {
          title: 'Seus direitos',
          paragraphs: ['Pela LGPD, você pode, a qualquer momento:'],
          list: [
            'confirmar se tratamos seus dados e acessá-los;',
            'corrigir dados incompletos ou desatualizados;',
            'pedir anonimização, bloqueio ou eliminação de dados desnecessários;',
            'pedir a portabilidade dos dados;',
            'saber com quem os compartilhamos;',
            'retirar o consentimento, quando ele for a base legal;',
            'reclamar à Autoridade Nacional de Proteção de Dados (ANPD).',
          ],
          after: `Para exercer qualquer direito, escreva para ${EMAIL}. Respondemos em até 15 dias.`,
        },
        {
          title: 'Cookies',
          paragraphs: ['Os cookies e o armazenamento local usados pelo site estão descritos na Política de cookies.'],
        },
        {
          title: 'Contato e alterações',
          paragraphs: [
            `O controlador e encarregado pelo tratamento de dados é ${CONTROLLER}, pelo e-mail ${EMAIL}.`,
            'Esta política pode ser atualizada. A data da última atualização fica no topo desta página.',
          ],
        },
      ],
    },
    en: {
      eyebrow: 'Privacy',
      title: 'Privacy policy',
      intro: `This policy explains how ${CONTROLLER} (the controller) processes personal data on henriquerotsen.com.br and its Portal, under Brazil's General Data Protection Law (LGPD, Law 13,709/2018).`,
      sections: [
        {
          title: 'Data we collect',
          list: [
            'Contact form: name, e-mail, message, selected project type and site language.',
            'Direct contact: whatever you send by e-mail or WhatsApp.',
            "Client Portal: company name, CNPJ (Brazilian company ID), billing e-mail, contact person's name and phone, address, plus invoices, tax invoices and contracts.",
            'Security and access: IP address, date and time of sign-ins and Portal actions, and verification codes. The CNPJ used to sign in and the codes are stored hashed, and codes expire within minutes.',
            'Browsing, only with your consent: Google Analytics statistics such as pages visited, device type and approximate location.',
          ],
        },
        {
          title: 'Why we use it and on which legal basis',
          list: [
            'Replying to messages and preparing proposals: pre-contractual steps and legitimate interest.',
            'Providing contracted services and issuing invoices, tax invoices and contracts: performance of a contract.',
            'Keeping tax and accounting records: legal obligation.',
            'Protecting the Portal against unauthorized access and fraud: legitimate interest and legal obligation.',
            'Visit statistics: consent, which you can withdraw at any time.',
          ],
        },
        {
          title: 'Who we share it with',
          paragraphs: [
            'We do not sell personal data. It is shared only with providers that operate the website and the Portal on our instructions:',
          ],
          list: [
            'Cloudflare: hosting for the Portal API, database and files.',
            'Resend: e-mail delivery (contact replies, access codes and invoices).',
            'GitHub Pages: website hosting.',
            'Google Analytics: visit statistics, only if you accept.',
            'Public authorities, when required by law or court order.',
          ],
        },
        {
          title: 'International transfers',
          paragraphs: [
            'Some providers may process data outside Brazil. In those cases we use providers with adequate safeguards, such as contractual clauses and recognized security standards.',
          ],
        },
        {
          title: 'How long we keep it',
          list: [
            'Contact messages: as long as needed to reply and follow up.',
            'Client data, invoices, tax invoices and contracts: during the business relationship and for the periods required by tax and civil law.',
            "Access logs: for the period required by Brazil's Internet Civil Framework and as long as needed for Portal security.",
            'Sessions and verification codes: deleted automatically when they expire.',
          ],
        },
        {
          title: 'Security',
          paragraphs: [
            'We use encrypted connections (HTTPS), session cookies unreadable by scripts, two-step verification by e-mail, hashed sensitive data, sign-in attempt limits and an audit log. No system is fully immune to incidents; if one affects your data, you will be notified.',
          ],
        },
        {
          title: 'Your rights',
          paragraphs: ['Under the LGPD, you may at any time:'],
          list: [
            'confirm whether we process your data and access it;',
            'correct incomplete or outdated data;',
            'request anonymization, blocking or deletion of unnecessary data;',
            'request data portability;',
            'know who we share it with;',
            'withdraw consent where consent is the legal basis;',
            'file a complaint with the Brazilian Data Protection Authority (ANPD).',
          ],
          after: `To exercise any right, write to ${EMAIL}. We reply within 15 days.`,
        },
        {
          title: 'Cookies',
          paragraphs: ['Cookies and local storage used by the website are described in the Cookie policy.'],
        },
        {
          title: 'Contact and changes',
          paragraphs: [
            `The controller and data protection officer is ${CONTROLLER}, at ${EMAIL}.`,
            'This policy may be updated. The date of the last update is shown at the top of this page.',
          ],
        },
      ],
    },
  },

  cookies: {
    pt: {
      eyebrow: 'Cookies',
      title: 'Política de cookies',
      intro:
        'Cookies são pequenos arquivos que o site guarda no seu navegador. Usamos apenas o necessário para o site e o Portal funcionarem com segurança. Estatísticas de visita só são ativadas se você aceitar. Não usamos cookies de propaganda.',
      sections: [
        {
          title: 'Categorias',
          list: [
            'Essenciais: login no Portal, segurança, idioma e a sua escolha de cookies. Estão sempre ativos, porque sem eles o site não funciona.',
            'Análise (opcional): Google Analytics, para entendermos quais páginas são mais visitadas. Só é carregado depois do seu aceite.',
          ],
        },
        { title: 'O que guardamos no seu navegador', table: true },
        {
          title: 'Recursos de terceiros',
          paragraphs: [
            'Fontes (Google Fonts), ícones (Font Awesome) e estilos (jsDelivr) são carregados de servidores de terceiros. Eles não gravam cookies neste site, mas recebem o seu endereço IP como parte de qualquer requisição na internet.',
          ],
        },
        {
          title: 'Como mudar a sua escolha',
          paragraphs: [
            'Use o link "Preferências de cookies" no rodapé de qualquer página para rever a sua escolha. Você também pode apagar ou bloquear cookies nas configurações do navegador; bloquear os essenciais impede o login no Portal.',
          ],
        },
      ],
    },
    en: {
      eyebrow: 'Cookies',
      title: 'Cookie policy',
      intro:
        'Cookies are small files a website stores in your browser. We only use what is needed for the website and the Portal to work securely. Visit statistics are enabled only if you accept. We do not use advertising cookies.',
      sections: [
        {
          title: 'Categories',
          list: [
            'Essential: Portal sign-in, security, language and your cookie choice. Always on, because the site does not work without them.',
            'Analytics (optional): Google Analytics, to learn which pages are visited most. Loaded only after you accept.',
          ],
        },
        { title: 'What we store in your browser', table: true },
        {
          title: 'Third-party resources',
          paragraphs: [
            'Fonts (Google Fonts), icons (Font Awesome) and styles (jsDelivr) load from third-party servers. They do not set cookies on this site, but receive your IP address as part of any request on the internet.',
          ],
        },
        {
          title: 'Changing your choice',
          paragraphs: [
            'Use the "Cookie preferences" link in the footer of any page to review your choice. You can also delete or block cookies in your browser settings; blocking essential ones prevents signing in to the Portal.',
          ],
        },
      ],
    },
  },
};
