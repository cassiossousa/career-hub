/**
 * Synthetic identity generators for unit tests and e2e fixtures.
 *
 * Plausibility mirrors the checks Brazilian forms actually run: CPF mod-11
 * plus Receita Federal's all-same-digit reserved numbers, ANATEL's 67 DDDs and
 * SMP mobile shape, and Correios CEP state ranges. The +55 DD 9XXXX-XXXX mask
 * cannot emit non-geographic numbers (0800/0300/4003/SUP), so phone rejection
 * only targets degenerate subscriber digits. Real personal data must never
 * appear in versioned files - see AGENTS.md "NO PERSONAL/SENSITIVE DATA VERSIONED".
 */

export function randomPick<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)] as T;
}

export function randomDigits(length: number): string {
  return Array.from({ length }, () => Math.floor(Math.random() * 10)).join('');
}

// ANATEL Plano de Numeracao: the 67 Codigos Nacionais in use (Res. 749/2022).
export const BRAZILIAN_DDDS = [
  11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 24, 27, 28, 31, 32, 33, 34, 35,
  37, 38, 41, 42, 43, 44, 45, 46, 47, 48, 49, 51, 53, 54, 55, 61, 62, 63, 64,
  65, 66, 67, 68, 69, 71, 73, 74, 75, 77, 79, 81, 82, 83, 84, 85, 86, 87, 88,
  89, 91, 92, 93, 94, 95, 96, 97, 98, 99,
] as const;

export interface FakeAddress {
  city: string;
  state: string;
  postalCode: string;
  neighborhood: string;
  street: string;
  number: string;
  complement: string | null;
}

// Synthetic name pools for fixtures - plausible BR names, never real
// people (see the PII rule in AGENTS.md).
const FAKE_FIRST_NAMES = [
  'Ana',
  'Bruno',
  'Carla',
  'Diego',
  'Elisa',
  'Felipe',
  'Gabi',
  'Hugo',
  'Iris',
  'Joao',
  'Lara',
  'Marcos',
  'Nina',
  'Otto',
  'Paula',
  'Rafael',
  'Sofia',
  'Tiago',
  'Vera',
  'Wesley',
] as const;

const FAKE_LAST_NAMES = [
  'Almeida',
  'Barbosa',
  'Cardoso',
  'Duarte',
  'Esteves',
  'Fontes',
  'Gomes',
  'Henrique',
  'Iglesias',
  'Jaques',
  'Klein',
  'Lopes',
  'Mendes',
  'Nogueira',
  'Oliveira',
  'Pereira',
  'Queiroz',
  'Ramos',
  'Teixeira',
  'Vieira',
] as const;

/** Random synthetic first name for fixtures. */
export function fakeFirstName(): string {
  return randomPick(FAKE_FIRST_NAMES);
}

/** Random synthetic last name for fixtures. */
export function fakeLastName(): string {
  return randomPick(FAKE_LAST_NAMES);
}

// A few coherent bundles are enough for fixtures; CEPs stay inside the
// Correios capital ranges so city/state/ZIP never disagree.
export const FAKE_ADDRESSES: readonly FakeAddress[] = [
  {
    city: 'São Paulo',
    state: 'SP',
    postalCode: '01310-100',
    neighborhood: 'Sé',
    street: 'Rua das Palmeiras',
    number: '123',
    complement: 'Apto 42',
  },
  {
    city: 'Curitiba',
    state: 'PR',
    postalCode: '80410-100',
    neighborhood: 'Centro',
    street: 'Rua do Cedro',
    number: '456',
    complement: null,
  },
  {
    city: 'Belo Horizonte',
    state: 'MG',
    postalCode: '30130-100',
    neighborhood: 'Savassi',
    street: 'Alameda dos Ipês',
    number: '789',
    complement: 'Sala 12',
  },
  {
    city: 'Porto Alegre',
    state: 'RS',
    postalCode: '90010-000',
    neighborhood: 'Cidade Baixa',
    street: 'Rua das Oliveiras',
    number: '321',
    complement: null,
  },
  {
    city: 'Recife',
    state: 'PE',
    postalCode: '50030-000',
    neighborhood: 'Boa Vista',
    street: 'Rua das Acácias',
    number: '654',
    complement: 'Apto 78',
  },
  {
    city: 'Salvador',
    state: 'BA',
    postalCode: '40010-000',
    neighborhood: 'Pelourinho',
    street: 'Rua do Comércio',
    number: '987',
    complement: null,
  },
  {
    city: 'Fortaleza',
    state: 'CE',
    postalCode: '60130-100',
    neighborhood: 'Meireles',
    street: 'Rua do Seminário',
    number: '147',
    complement: 'Casa',
  },
  {
    city: 'Manaus',
    state: 'AM',
    postalCode: '69020-000',
    neighborhood: 'Centro',
    street: 'Travessa dos Jacarandás',
    number: '258',
    complement: 'Bloco B',
  },
];

function normalizeLocation(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function fakeAddress(): FakeAddress {
  return randomPick(FAKE_ADDRESSES);
}

export function fakeAddressFor(location: string): FakeAddress | null {
  const wanted = normalizeLocation(location);
  return (
    FAKE_ADDRESSES.find((address) => {
      return (
        wanted === normalizeLocation(`${address.city}, ${address.state}`) ||
        wanted === normalizeLocation(address.city) ||
        wanted === normalizeLocation(address.state)
      );
    }) ?? null
  );
}

function isPeriodic(digits: string, period: number): boolean {
  for (let i = period; i < digits.length; i += 1) {
    if (digits.charAt(i) !== digits.charAt(i - period)) return false;
  }
  return true;
}

function isMonotonicSequence(digits: string): boolean {
  let ascending = true;
  let descending = true;
  for (let i = 1; i < digits.length; i += 1) {
    const diff = Number(digits.charAt(i)) - Number(digits.charAt(i - 1));
    if (diff !== 1) ascending = false;
    if (diff !== -1) descending = false;
  }
  return ascending || descending;
}

function hasPlausibleCpfDigits(digits: string): boolean {
  if (/^(\d)\1{10}$/.test(digits)) return false;
  if (new Set(digits).size < 4) return false;
  const base = digits.slice(0, 9);
  return !isMonotonicSequence(base) && !isPeriodic(base, 3);
}

function cpfCheckDigit(nums: readonly number[], factor: number): number {
  const sum = nums.reduce((acc, n, i) => acc + n * (factor - i), 0);
  const mod = (sum * 10) % 11;
  return mod === 10 ? 0 : mod;
}

/** Random CPF that passes mod-11 and avoids reserved/low-entropy shapes. */
export function fakeCpf(): string {
  let digits = '';
  do {
    const base = randomDigits(9).split('').map(Number);
    const firstDigit = cpfCheckDigit(base, 10);
    const secondDigit = cpfCheckDigit([...base, firstDigit], 11);
    digits = [...base, firstDigit, secondDigit].join('');
  } while (!hasPlausibleCpfDigits(digits));
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

/** Random birth date (DD/MM/YYYY) for an adult aged 18-70. */
export function fakeBirthDate(): string {
  const year = new Date().getFullYear() - (18 + Math.floor(Math.random() * 53));
  const month = String(1 + Math.floor(Math.random() * 12)).padStart(2, '0');
  const day = String(1 + Math.floor(Math.random() * 28)).padStart(2, '0');
  return `${day}/${month}/${year}`;
}

function hasPlausibleSubscriberDigits(digits: string): boolean {
  if (new Set(digits).size < 3) return false;
  if ([1, 2, 4].some((period) => isPeriodic(digits, period))) return false;
  return !isMonotonicSequence(digits);
}

/** Random BR mobile: +55 DDD 9XXXX-XXXX with a valid ANATEL DDD. */
export function fakePhone(): string {
  let ddd = '';
  let subscriber = '';
  do {
    ddd = String(randomPick(BRAZILIAN_DDDS)).padStart(2, '0');
    subscriber = randomDigits(8);
  } while (!hasPlausibleSubscriberDigits(subscriber));
  return `+55 ${ddd} 9${subscriber.slice(0, 4)}-${subscriber.slice(4)}`;
}
