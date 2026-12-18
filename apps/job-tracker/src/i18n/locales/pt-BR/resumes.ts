import type { LinkKind } from '@/services/types/portfolio';
import type { TailoringGuidance } from '@/services/types/tailoring';

export const resumes = {
  resumes: {
    title: 'Currículo Personalizado',
    locale: 'Idioma do documento',
    seededNotice:
      'Este currículo foi preenchido a partir do seu portfólio. Revise e salve para mantê-lo.',
    locked:
      'Este currículo está bloqueado porque a candidatura já foi enviada.',
    lockedError:
      'Este currículo não pode mais ser editado - a candidatura já foi enviada.',
    addItem: 'Adicionar item',
    preview: {
      title: 'Pré-visualização',
      repository: 'Repositório',
      demo: 'Demo',
      downloadPdf: 'Baixar PDF',
      projectLayout: {
        group: 'Layout da seção de projetos',
        single: 'Coluna única',
        columns: 'Duas colunas',
      },
      outputMode: {
        group: 'Saída',
        pdf: 'PDF',
        print: 'Imprimir',
      },
      zoom: {
        group: 'Zoom',
        zoomIn: 'Ampliar',
        zoomOut: 'Reduzir',
        fit: 'Ajustar',
      },
      margins: {
        group: 'Margens da página',
        leftMargin: 'Margem esquerda',
        rightMargin: 'Margem direita',
        reset: 'Redefinir margens',
      },
    },
    sections: {
      basics: 'Dados básicos',
      summary: 'Resumo',
      experience: 'Experiência',
      projects: 'Projetos',
      skillGroups: 'Habilidades Técnicas',
      education: 'Formação',
      certifications: 'Certificações',
      languages: 'Idiomas',
    },
    basics: {
      fullName: 'Nome Completo',
      headline: 'Título',
      subtitle: 'Subtítulo',
      location: 'Localização',
      links: 'Links',
      linkKind: 'Tipo',
      linkUrl: 'URL',
      linkLabel: 'Rótulo',
      addLink: 'Adicionar link',
      reorderLink: 'Reordenar link',
      linkKinds: {
        github: 'GitHub',
        linkedin: 'LinkedIn',
        website: 'Site',
        email: 'E-mail',
        other: 'Outro',
      } satisfies Record<LinkKind, string>,
    },
    experience: {
      add: 'Adicionar experiência',
      addBullet: 'Adicionar tópico',
      company: 'Empresa',
      role: 'Cargo',
      location: 'Localização',
      start: 'Início (AAAA-MM)',
      end: 'Fim (AAAA-MM)',
      present: 'Atual',
      bullets: 'Tópicos',
      bulletText: 'Texto do tópico',
    },
    education: {
      add: 'Adicionar formação',
      institution: 'Instituição',
      degree: 'Diploma',
      fieldOfStudy: 'Área de estudo',
      start: 'Início (AAAA-MM)',
      end: 'Fim (AAAA-MM)',
      details: 'Detalhes',
    },
    certifications: {
      add: 'Adicionar certificação',
      name: 'Nome',
      issuer: 'Emissor',
      url: 'URL',
      year: 'Ano',
    },
    languages: {
      add: 'Adicionar idioma',
      name: 'Idioma',
      proficiency: 'Nível',
    },
    projects: {
      add: 'Adicionar projeto',
      slug: 'Slug',
      title: 'Título',
      summary: 'Resumo',
      highlights: 'Destaques',
      addHighlight: 'Adicionar destaque',
      reorderHighlight: 'Reordenar destaque',
      repoUrl: 'URL do repositório',
      demoUrl: 'URL da demo',
      technologies: 'Tecnologias',
    },
    tailoring: {
      title: 'Sugestões de adaptação',
      guidance: {
        emphasize_matched_terms:
          'Destaque os termos que já combinam com a vaga',
        address_missing_terms: 'Aborde os termos faltantes com veracidade',
        strengthen_summary: 'Alinhe o resumo à função',
        keep_facts_unchanged:
          'Mantenha datas, empregadores e fatos inalterados',
        review_before_submit: 'Revise o rascunho antes de enviar',
      } satisfies Record<TailoringGuidance, string>,
      missingTerms: 'Termos faltantes',
      suggestedSkillTerms: 'Termos de habilidade sugeridos',
      unmetRequirements: 'Requisitos não atendidos',
      tailorButton: 'Pré-visualizar rascunho de IA',
      draftTitle: 'Rascunho adaptado por IA (não salvo)',
      draftNote:
        'Esta é uma pré-visualização - nada é salvo até você pressionar Salvar. Carregar o rascunho substitui o conteúdo do editor.',
      guardPassed: 'Rascunho passou nas verificações de fabricação',
      guardFailed: 'Rascunho falhou nas verificações de fabricação',
      violations: 'Violações',
      useDraft: 'Carregar rascunho no editor',
      discardDraft: 'Descartar',
    },
  },

  portfolio: {
    title: 'Portfólio',
    noDocumentForLocale:
      'Ainda não há documento em {locale} - preencha os dados básicos abaixo para criá-lo.',
    locale: 'Idioma do documento',
    sections: {
      basics: 'Dados básicos',
      summary: 'Resumo',
      experience: 'Experiência',
      languages: 'Idiomas',
    },
    languages: {
      add: 'Adicionar idioma',
      language: 'Idioma',
      proficiency: 'Nível',
      nameFor: 'Nome em {locale}',
      proficiencyFor: 'Nível em {locale}',
    },
    save: 'Salvar Portfólio',
  },
};
