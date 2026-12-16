import type { QuestionType, QuizSettingsConfig, QuizThemeConfig } from "./types";
import { DEFAULT_SETTINGS_CONFIG, DEFAULT_THEME_CONFIG, THEME_PRESETS } from "./themes";

export interface QuizTemplateQuestion {
  type: QuestionType;
  title: string;
  description?: string;
  required: boolean;
  options?: { label: string; value: string; score?: number }[];
}

export interface QuizTemplate {
  id: string;
  name: string;
  category: string;
  description: string;
  estimatedMinutes: number;
  theme: QuizThemeConfig;
  settings: QuizSettingsConfig;
  questions: QuizTemplateQuestion[];
}

export const QUIZ_TEMPLATES: QuizTemplate[] = [
  {
    id: "blank",
    name: "Começar do zero",
    category: "Personalizado",
    description: "Um quiz limpo com uma pergunta inicial para você moldar do seu jeito.",
    estimatedMinutes: 2,
    theme: DEFAULT_THEME_CONFIG,
    settings: DEFAULT_SETTINGS_CONFIG,
    questions: [
      {
        type: "single_choice",
        title: "Qual é o seu principal objetivo hoje?",
        description: "Escolha a opção que melhor representa seu momento atual.",
        required: true,
        options: [
          { label: "Aumentar minhas vendas", value: "aumentar_vendas" },
          { label: "Captar mais leads qualificados", value: "captar_leads" },
          { label: "Automatizar meu atendimento", value: "automatizar" },
        ],
      },
    ],
  },
  {
    id: "lead-qualification",
    name: "Captação e Qualificação de Leads",
    category: "Funil & Vendas",
    description: "Qualifique potenciais clientes e capture nome, e-mail e WhatsApp antes do checkout.",
    estimatedMinutes: 3,
    theme: THEME_PRESETS[1].theme,
    settings: {
      ...DEFAULT_SETTINGS_CONFIG,
      autoAdvance: true,
      welcome: {
        ...DEFAULT_SETTINGS_CONFIG.welcome,
        title: "Diagnóstico Gratuito: Descubra o plano ideal para o seu negócio",
        description: "Leva apenas 45 segundos e você recebe um plano personalizado ao final.",
        buttonText: "Iniciar diagnóstico",
      },
      ending: {
        ...DEFAULT_SETTINGS_CONFIG.ending,
        title: "Seu diagnóstico está pronto!",
        description: "Clique abaixo para acessar a oferta recomendada para o seu perfil.",
        buttonText: "Ver minha recomendação",
        showButton: true,
      },
    },
    questions: [
      {
        type: "single_choice",
        title: "Em qual estágio está o seu projeto hoje?",
        required: true,
        options: [
          { label: "Estou começando do zero", value: "iniciante", score: 1 },
          { label: "Já tenho clientes, mas quero escalar", value: "crescimento", score: 2 },
          { label: "Operação consolidada buscando otimização", value: "escala", score: 3 },
        ],
      },
      {
        type: "multiple_choice",
        title: "Quais são os maiores gargalos atualmente?",
        description: "Você pode marcar mais de uma opção.",
        required: true,
        options: [
          { label: "Poucos leads entrando todos os dias", value: "poucos_leads" },
          { label: "Baixa conversão na página de vendas", value: "baixa_conversao" },
          { label: "Falta de acompanhamento de leads parciais", value: "leads_parciais" },
        ],
      },
      {
        type: "name",
        title: "Como podemos chamar você?",
        required: true,
      },
      {
        type: "email",
        title: "Qual o seu melhor e-mail?",
        description: "Enviaremos o resumo do seu diagnóstico por lá.",
        required: true,
      },
      {
        type: "phone",
        title: "Qual o seu WhatsApp com DDD?",
        required: false,
      },
    ],
  },
  {
    id: "nps-feedback",
    name: "Pesquisa de Satisfação (NPS)",
    category: "Feedback",
    description: "Avalie a experiência dos seus clientes com escala e pergunta aberta.",
    estimatedMinutes: 2,
    theme: THEME_PRESETS[2].theme,
    settings: {
      ...DEFAULT_SETTINGS_CONFIG,
      autoAdvance: true,
      welcome: {
        ...DEFAULT_SETTINGS_CONFIG.welcome,
        title: "Sua opinião nos ajuda a melhorar",
        description: "Responda 3 perguntas rápidas sobre sua experiência.",
        buttonText: "Avaliar agora",
      },
    },
    questions: [
      {
        type: "rating",
        title: "De 1 a 5, qual é o seu nível de satisfação geral?",
        required: true,
      },
      {
        type: "long_text",
        title: "O que poderíamos fazer para tornar sua experiência ainda melhor?",
        required: false,
      },
      {
        type: "email",
        title: "Se quiser retorno da nossa equipe, deixe seu e-mail:",
        required: false,
      },
    ],
  },
  {
    id: "product-match",
    name: "Quiz de recomendação",
    category: "Produtos",
    description: "Descubra o que combina com cada pessoa usando escolhas visuais e preferências.",
    estimatedMinutes: 2,
    theme: THEME_PRESETS[4].theme,
    settings: {
      ...DEFAULT_SETTINGS_CONFIG,
      welcome: { ...DEFAULT_SETTINGS_CONFIG.welcome, title: "Encontre a opção ideal para você", description: "Responda algumas perguntas e receba uma recomendação personalizada.", buttonText: "Encontrar minha opção" },
      ending: { ...DEFAULT_SETTINGS_CONFIG.ending, title: "Sua recomendação está pronta", description: "Veja a seleção que combina com suas respostas.", showButton: true, buttonText: "Ver recomendação" },
    },
    questions: [
      { type: "image_choice", title: "Qual estilo chama mais sua atenção?", description: "Escolha uma imagem para começar.", required: true, options: [{ label: "Natural", value: "natural" }, { label: "Moderno", value: "moderno" }, { label: "Clássico", value: "classico" }] },
      { type: "single_choice", title: "O que é mais importante para você?", required: true, options: [{ label: "Praticidade", value: "praticidade" }, { label: "Custo-benefício", value: "valor" }, { label: "Personalização", value: "personalizacao" }] },
      { type: "email", title: "Onde podemos enviar sua recomendação?", required: true },
    ],
  },
  {
    id: "consultation-booking",
    name: "Agendamento de consultoria",
    category: "Serviços",
    description: "Entenda o objetivo do contato e colete as informações para agendar.",
    estimatedMinutes: 2,
    theme: THEME_PRESETS[1].theme,
    settings: {
      ...DEFAULT_SETTINGS_CONFIG,
      welcome: { ...DEFAULT_SETTINGS_CONFIG.welcome, title: "Vamos conversar sobre seu projeto?", description: "Conte um pouco do que você precisa para encontrarmos o melhor horário.", buttonText: "Solicitar conversa" },
      ending: { ...DEFAULT_SETTINGS_CONFIG.ending, title: "Pedido recebido", description: "Nossa equipe vai entrar em contato para combinar o próximo passo." },
    },
    questions: [
      { type: "single_choice", title: "Sobre qual assunto você quer conversar?", required: true, options: [{ label: "Estratégia", value: "estrategia" }, { label: "Implementação", value: "implementacao" }, { label: "Quero conhecer as opções", value: "opcoes" }] },
      { type: "name", title: "Como podemos chamar você?", required: true },
      { type: "phone", title: "Qual seu WhatsApp?", required: true },
      { type: "date", title: "Qual dia funciona melhor?", required: false },
    ],
  },
  {
    id: "business-diagnosis",
    name: "Diagnóstico do negócio",
    category: "Funil & Vendas",
    description: "Qualifique o momento do negócio, os desafios e o objetivo de crescimento.",
    estimatedMinutes: 3,
    theme: THEME_PRESETS[3].theme,
    settings: {
      ...DEFAULT_SETTINGS_CONFIG,
      welcome: { ...DEFAULT_SETTINGS_CONFIG.welcome, title: "Em que ponto está o seu negócio?", description: "Faça um diagnóstico rápido e descubra por onde começar.", buttonText: "Começar diagnóstico" },
    },
    questions: [
      { type: "single_choice", title: "Qual é o seu principal objetivo agora?", required: true, options: [{ label: "Atrair mais clientes", value: "atracao", score: 1 }, { label: "Vender mais", value: "vendas", score: 2 }, { label: "Organizar a operação", value: "operacao", score: 3 }] },
      { type: "multiple_choice", title: "Quais desafios mais pesam hoje?", description: "Você pode escolher mais de uma opção.", required: true, options: [{ label: "Poucos contatos qualificados", value: "leads" }, { label: "Baixa conversão", value: "conversao" }, { label: "Falta de tempo", value: "tempo" }] },
      { type: "rating", title: "Quanto você está pronto para colocar uma mudança em prática?", required: true },
      { type: "email", title: "Qual e-mail devemos usar para enviar seu resumo?", required: true },
    ],
  },
  {
    id: "profile-discovery",
    name: "Descubra seu perfil",
    category: "Engajamento",
    description: "Um quiz leve para conhecer preferências e apresentar um resultado personalizado.",
    estimatedMinutes: 2,
    theme: THEME_PRESETS[0].theme,
    settings: {
      ...DEFAULT_SETTINGS_CONFIG,
      welcome: { ...DEFAULT_SETTINGS_CONFIG.welcome, title: "Qual perfil combina com você?", description: "Responda no seu ritmo e descubra seu resultado.", buttonText: "Descobrir meu perfil" },
      report: { enabled: true, categories: [
        { id: "planner", name: "Planejador", minScore: 2, maxScore: 2, title: "Seu perfil é Planejador", summary: "Você gosta de clareza e previsibilidade.", recommendations: "Use seu planejamento para transformar ideias em próximos passos." },
        { id: "explorer", name: "Explorador", minScore: 3, maxScore: 4, title: "Seu perfil é Explorador", summary: "Você aprende testando caminhos e descobrindo possibilidades.", recommendations: "Escolha um experimento pequeno e avalie o que funciona." },
        { id: "connector", name: "Conector", minScore: 5, maxScore: 6, title: "Seu perfil é Conector", summary: "Você ganha energia ao trocar ideias e construir junto.", recommendations: "Convide alguém de confiança para dar o próximo passo com você." },
      ] },
    },
    questions: [
      { type: "single_choice", title: "Como você prefere começar algo novo?", required: true, options: [{ label: "Planejo cada detalhe", value: "planejador", score: 1 }, { label: "Experimento e ajusto", value: "explorador", score: 2 }, { label: "Converso com outras pessoas", value: "colaborador", score: 3 }] },
      { type: "image_choice", title: "Escolha a imagem que mais representa seu momento", required: true, options: [{ label: "Energia", value: "energia", score: 1 }, { label: "Equilíbrio", value: "equilibrio", score: 2 }, { label: "Foco", value: "foco", score: 3 }] },
      { type: "short_text", title: "Quer acrescentar alguma coisa?", required: false },
    ],
  },
];
