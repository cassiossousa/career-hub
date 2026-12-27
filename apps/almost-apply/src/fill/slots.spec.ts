import { matchSlot } from './slots';

describe('matchSlot - slot mapping', () => {
  it.each([
    ['E-mail', 'email'],
    ['Telefone', 'phone'],
    ['Celular', 'phone'],
    ['Cidade', 'location'],
    ['LinkedIn', 'linkedin'],
    ['GitHub', 'github'],
    ['Site pessoal', 'website'],
    ['Portfolio', 'website'],
    ['Autorização para trabalhar', 'work_authorization'],
    ['Precisa de visto?', 'sponsorship'],
    ['Pretensão salarial', 'salary_expectation'],
    ['Disponibilidade', 'start_date'],
    ['Pronome', 'pronouns'],
    ['Gênero', 'gender'],
    ['Raça', 'ethnicity'],
    ['Veterano', 'veteran_status'],
    ['Deficiência', 'disability_status'],
    ['Primeiro nome', 'first_name'],
    ['Sobrenome', 'last_name'],
    ['Nome completo', 'full_name'],
    ['CPF', 'cpf'],
    ['Data de nascimento', 'birth_date'],
    ['Sexo', 'sex_at_birth'],
    ['Orientação sexual', 'sexual_orientation'],
    ['Raça/cor', 'ethnicity'],
    ['Gender', 'gender'],
    ['RG', 'rg'],
    ['Estado', 'address_state'],
    ['CEP', 'postal_code'],
    ['Bairro', 'address_neighborhood'],
    ['Número', 'address_number'],
    ['Complemento', 'address_complement'],
    ['Você foi indicado(a)?', 'referral'],
    ['Email secundário', 'secondary_email'],
  ])('maps %j to slot %s', (text, slot) => {
    expect(matchSlot(text)).toBe(slot);
  });

  it('returns null for unrelated labels', () => {
    expect(matchSlot('Cor favorita')).toBeNull();
    expect(matchSlot('')).toBeNull();
  });
});

describe('matchSlot - word-boundary matching', () => {
  it('ethnicity never claims the location slot via "city"', () => {
    expect(matchSlot('Hispanic or Latino ethnicity')).toBe('ethnicity');
    expect(matchSlot('Ethnicity')).toBe('ethnicity');
  });

  it.each(['Capacity', 'Electricity', 'Simplicity'])(
    'rejects "city" inside %j',
    (text) => {
      expect(matchSlot(text)).toBeNull();
    },
  );

  it('rejects "phone" inside longer words', () => {
    expect(matchSlot('Microphone')).toBeNull();
    expect(matchSlot('Headphones')).toBeNull();
  });

  it('still resolves whole-word and prefixed forms', () => {
    expect(matchSlot('Current city')).toBe('location');
    expect(matchSlot('City')).toBe('location');
    expect(matchSlot('Telefones')).toBe('phone');
    expect(matchSlot('E-mails')).toBe('email');
    expect(matchSlot('Sexo')).toBe('sex_at_birth');
  });
});

describe('matchSlot - ordering edge cases', () => {
  it('secondary_email beats the generic email pattern', () => {
    expect(matchSlot('E-mail secundário')).toBe('secondary_email');
    expect(matchSlot('Secondary email')).toBe('secondary_email');
  });

  it('pronome resolves pronouns, never full_name', () => {
    expect(matchSlot('Qual seu pronome?')).toBe('pronouns');
    expect(matchSlot('Pronouns')).toBe('pronouns');
  });

  it('orientacao resolves sexual_orientation, never sex_at_birth', () => {
    expect(matchSlot('Orientação sexual')).toBe('sexual_orientation');
    expect(matchSlot('Sexual orientation')).toBe('sexual_orientation');
    expect(matchSlot('Sexo')).toBe('sex_at_birth');
  });

  it('pt-BR contract patterns resolve their slots', () => {
    expect(matchSlot('Localização')).toBe('location');
    expect(matchSlot('Disponibilidade para início')).toBe('start_date');
    expect(matchSlot('Estado civil')).toBe('marital_status');
    expect(matchSlot('Município')).toBeNull();
  });

  it('Sólides about.* machine keys resolve their slots', () => {
    expect(matchSlot('about.birthday')).toBe('birth_date');
    expect(matchSlot('about.isDisabledPerson')).toBe('disability_status');
    expect(matchSlot('Possui PCD?')).toBe('disability_status');
  });
});

describe('matchSlot - denylists', () => {
  it.each([
    'Link do Instagram',
    'Instagram',
    'Facebook',
    'Perfil no facebook.com',
  ])('never matches social links like %j', (text) => {
    expect(matchSlot(text)).toBeNull();
  });

  it.each([
    'Company name',
    'User name',
    'File upload',
    'Nome da empresa',
    'Nome do produto',
    'Nome do projeto',
    'Nome do curso',
    'Nome do usuário',
  ])('rejects full_name false positives like %j', (text) => {
    expect(matchSlot(text)).toBeNull();
  });

  it.each(['Cargo', 'Monthly charge', 'Billing encargo'])(
    'never maps %j to the rg slot',
    (text) => {
      expect(matchSlot(text)).toBeNull();
    },
  );

  it('never maps the CNH category question to the cnh yes/no slot', () => {
    expect(matchSlot('Qual a categoria da sua CNH?')).toBeNull();
    expect(matchSlot('Você possui CNH?')).toBe('cnh');
  });
});
