// ============================================================================
//  LINKS DO PORTFÓLIO — EDITE TUDO AQUI, NUM LUGAR SÓ
// ============================================================================
//  Daniel, este é o arquivo para trocar qualquer link do site. Cada link tem
//  um comentário acima dizendo O QUE ele é e ONDE ele aparece. É só colar a
//  URL nova entre as aspas, salvar, rodar `npm run build` e publicar de novo.
//  Não precisa mexer em nenhum outro arquivo para trocar link.
// ============================================================================

// ----------------------------------------------------------------------------
//  ARQUIVOS (foto e currículo)
//  Para trocar, substitua o arquivo dentro de src/dados/arquivos/ mantendo o nome,
//  ou aponte a importação abaixo para o arquivo novo.
// ----------------------------------------------------------------------------

// Foto do Daniel (versão editada, mais limpa, com qualidade melhor e sem
// brinco, em WebP para carregar rápido) — aparece no hero (canto inferior
// esquerdo no computador, redonda no celular) e na página "Contato".
import fotoDoDaniel from "./arquivos/daniel-william.webp";

// Foto final do Daniel SÓ para a seção "Sobre" no tema BRANCO (fundo branco,
// sério, boca pequena natural com sombra de bigode/barba rala, sem
// celular/brinco, em WebP para carregar rápido). Não usar no hero.
import fotoDoDanielSobre from "./arquivos/daniel-william-sobre.webp";

// Mesma foto do "Sobre" para o tema PRETO/escuro: fundo escuro com uma
// luzinha laranja atrás dele (ideia do Daniel). Troca junto com o tema,
// só na seção "Sobre"; hero e contato não mudam.
import fotoDoDanielSobreEscuro from "./arquivos/daniel-william-sobre-escuro.webp";

// Currículo em PDF — aparece nos botões "Ver currículo" e "Baixar currículo"
// e abre na janelinha de visualização do PDF.
import curriculoPdf from "./arquivos/Curriculo_Daniel_William.pdf";

export const photoUrl = fotoDoDaniel;
export const aboutPhotoUrl = fotoDoDanielSobre;
export const aboutPhotoDarkUrl = fotoDoDanielSobreEscuro;
export const resumeUrl = curriculoPdf;

// ----------------------------------------------------------------------------
//  LINKS PRINCIPAIS (perfil e contato)
// ----------------------------------------------------------------------------
export const LINKS = {
  // E-mail de contato — aparece na página "Contato" (botões "Enviar e-mail"
  // e "Copiar e-mail"). Também pode ser trocado pelo painel de modificação.
  email: "danielwilliandasilva@gmail.com",

  // LinkedIn do Daniel — aparece no hero e no cartão do LinkedIn na página
  // "Contato".
  linkedin: "https://www.linkedin.com/in/daniel-william-dev/",

  // GitHub do Daniel (perfil geral) — aparece no hero, no botão "Ver todos os
  // repositórios" da página "Projetos" e no cartão do GitHub em "Contato".
  github: "https://github.com/Daniel-Willian-Silva",

  // --------------------------------------------------------------------------
  //  LINKS DOS PROJETOS (um por projeto)
  //  Cada link aparece no botão "Ver no GitHub" dentro do estudo de caso do
  //  projeto (ao clicar no card do projeto). Hoje todos apontam para o seu
  //  perfil; cole aqui a URL do repositório de cada projeto quando quiser.
  // --------------------------------------------------------------------------
  projects: {
    // Projeto 01 — Humanizy Med (facilita o acesso à saúde)
    humanizy: "https://github.com/Daniel-Willian-Silva",

    // Projeto 02 — Note Core (documentos organizados em blocos)
    notecore: "https://github.com/Daniel-Willian-Silva",

    // Projeto 03 — Alfabetiza IA (tecnologia que apoia a aprendizagem)
    alfabetiza: "https://github.com/Daniel-Willian-Silva",

    // Projeto 04 — Chatbot para WhatsApp (atendimento automatizado)
    "whatsapp-bot": "https://github.com/Daniel-Willian-Silva",

    // Projeto 05 — Análise da qualidade do ar (dados ambientais)
    "air-quality": "https://github.com/Daniel-Willian-Silva",

    // Projeto 06 — Análise de preços (precisão em cálculos e valores)
    "price-analysis": "https://github.com/Daniel-Willian-Silva",
  } as Record<string, string>,

  // --------------------------------------------------------------------------
  //  LINKS DOS CERTIFICADOS (um por certificado)
  //  Cole a URL do certificado (página de verificação, PDF etc.) entre as
  //  aspas e o botão "Ver certificado" aparece sozinho no card dele, na
  //  página "Habilidades". Vazio ("") = sem botão, só o card normal.
  // --------------------------------------------------------------------------
  certificates: {
    // Certificado — REC'n'Play 2026 (participação, 4h)
    "recnplay-2026": "",

    // Certificado — Profissional do Futuro (Sebrae, 2h)
    "profissional-futuro": "",

    // Certificado — Jornada Python (Hashtag Treinamentos, 8h)
    "jornada-python": "",

    // Certificado — Imersão Inteligência Artificial na Prática (Daxus, 8h)
    "imersao-ia": "",

    // Certificado — Acelerador de Carreira com Power BI (Empowerdata, 8h)
    "power-bi": "",

    // Certificado — Informática Profissional (UPinfor)
    "informatica-profissional": "",

    // Certificado — Inglês (UPinfor)
    "ingles-upinfor": "",
  } as Record<string, string>,
};
