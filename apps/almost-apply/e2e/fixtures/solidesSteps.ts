import type { WizardStep } from './wizardDom';

/**
 * Solides-like `/curriculo` sections mirroring the real tabbed page observed
 * live (Sobre -> Experiencias -> Habilidades -> Outras -> Revisao): combobox
 * dropdowns for demographics/address, radios for yes/no questions, a file
 * input for the photo, and NEVER_FILL fields (video, social links) that must
 * stay empty. Fields without backend slots are reported honestly as missed.
 */
export const SOLIDES_STEPS: WizardStep[] = [
  {
    title: 'Sobre - Informações pessoais',
    fields: [
      { id: 'nome-completo', label: 'Nome completo (Nome social)' },
      { id: 'email', label: 'Email', disabled: true },
      { id: 'email-secundario', label: 'Email secundário' },
      { id: 'cpf', label: 'CPF' },
      { id: 'celular', label: 'Celular' },
      { id: 'nascimento', label: 'Data de nascimento' },
      { id: 'linkedin', label: 'Link do Linkedin' },
      {
        id: 'deficiencia',
        label: 'Você possui alguma deficiência?',
        kind: 'radio',
        name: 'deficiencia',
        options: ['Sim', 'Não'],
      },
      {
        id: 'sexo',
        label: 'Qual o seu sexo?',
        kind: 'combobox',
        options: ['Masculino', 'Feminino', 'Prefiro não informar'],
      },
      {
        id: 'raca',
        label: 'Qual a sua raça/cor?',
        kind: 'combobox',
        options: ['Branca', 'Negra', 'Parda', 'Amarela', 'Indígena'],
      },
      {
        id: 'orientacao',
        label: 'Qual a sua orientação sexual?',
        kind: 'combobox',
        options: [
          'Heterossexual',
          'Homossexual',
          'Bissexual',
          'Prefiro não informar',
        ],
      },
      {
        id: 'genero',
        label: 'Qual o seu gênero?',
        kind: 'combobox',
        options: [
          'Homem cis',
          'Mulher cis',
          'Homem trans',
          'Mulher trans',
          'Prefiro não informar',
        ],
      },
      { id: 'foto', label: 'Foto do candidato', kind: 'file' },
    ],
  },
  {
    title: 'Experiências',
    fields: [
      { id: 'resumo', label: 'Resumo profissional', kind: 'textarea' },
      {
        id: 'cargos',
        label: 'Cargos de interesse',
        kind: 'combobox',
        options: [
          'Engenheiro de Software',
          'Desenvolvedor Front-end',
          'Tech Lead',
        ],
      },
      { id: 'exp-cargo', label: 'Cargo' },
      { id: 'exp-empresa', label: 'Empresa' },
    ],
  },
  {
    title: 'Habilidades',
    fields: [
      { id: 'habilidade-nome', label: 'Adicione uma nova habilidade' },
      {
        id: 'habilidade-nivel',
        label: 'Nível',
        kind: 'select',
        options: ['Básico', 'Intermediário', 'Avançado'],
      },
    ],
  },
  {
    title: 'Outras informações',
    fields: [
      { id: 'video', label: 'Vídeo apresentação' },
      { id: 'portfolio', label: 'Link Portfólio' },
      { id: 'rg', label: 'RG' },
      {
        id: 'estado-civil',
        label: 'Estado Civil',
        kind: 'combobox',
        options: ['Solteiro(a)', 'Casado(a)', 'União estável', 'Divorciado(a)'],
      },
      { id: 'cep', label: 'CEP' },
      {
        id: 'estado',
        label: 'Estado',
        kind: 'combobox',
        disabled: true,
        options: ['São Paulo'],
      },
      {
        id: 'cidade',
        label: 'Cidade',
        kind: 'combobox',
        options: ['São Paulo', 'Curitiba', 'Belo Horizonte', 'Recife'],
      },
      { id: 'bairro', label: 'Bairro' },
      { id: 'rua', label: 'Rua' },
      { id: 'numero', label: 'Num.' },
      { id: 'complemento', label: 'Complemento' },
      { id: 'salario', label: 'Pretensão Salarial' },
      {
        id: 'cnh',
        label: 'Você possui CNH?',
        kind: 'radio',
        name: 'cnh',
        options: ['Sim', 'Não'],
      },
      {
        id: 'indicado',
        label: 'Você foi indicado(a) para esta vaga?',
        kind: 'radio',
        name: 'indicado',
        options: ['Sim', 'Não'],
      },
      { id: 'instagram', label: 'Link do Instagram' },
      { id: 'facebook', label: 'Link do Facebook' },
    ],
  },
  {
    // Final review step: no fields, only the submit-like control. The driver
    // must advance INTO this step via "Avancar" and then stop - never submit.
    title: 'Revisão final',
    fields: [],
  },
];
