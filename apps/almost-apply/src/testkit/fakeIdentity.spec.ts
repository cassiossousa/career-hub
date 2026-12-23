import {
  BRAZILIAN_DDDS,
  FAKE_ADDRESSES,
  fakeAddress,
  fakeAddressFor,
  fakeBirthDate,
  fakeCpf,
  fakeFirstName,
  fakeLastName,
  fakePhone,
  randomDigits,
  randomPick,
} from './fakeIdentity';

afterEach(() => {
  jest.restoreAllMocks();
});

/** Independent CPF mod-11 validator (not the generator's own math). */
function isValidCpf(cpf: string): boolean {
  const digits = cpf.replace(/\D/g, '');
  if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) return false;
  const check = (len: number): number => {
    const sum = digits
      .slice(0, len)
      .split('')
      .reduce((acc, d, i) => acc + Number(d) * (len + 1 - i), 0);
    const mod = (sum * 10) % 11;
    return mod === 10 ? 0 : mod;
  };
  return check(9) === Number(digits[9]) && check(10) === Number(digits[10]);
}

describe('randomPick', () => {
  it('always returns a member of the input', () => {
    const items = ['a', 'b', 'c'] as const;
    for (let i = 0; i < 50; i += 1) {
      expect(items).toContain(randomPick(items));
    }
  });
});

describe('randomDigits', () => {
  it('returns exactly `length` digits', () => {
    for (const len of [1, 4, 9, 11]) {
      expect(randomDigits(len)).toMatch(new RegExp(`^\\d{${len}}$`));
    }
  });
});

describe('fakeFirstName / fakeLastName', () => {
  it('always yields a capitalized single-token name', () => {
    for (let i = 0; i < 50; i += 1) {
      expect(fakeFirstName()).toMatch(/^[A-Z][a-z]+$/);
      expect(fakeLastName()).toMatch(/^[A-Z][a-z]+$/);
    }
  });

  it('draws from a pool larger than one value', () => {
    const firsts = new Set(Array.from({ length: 50 }, fakeFirstName));
    const lasts = new Set(Array.from({ length: 50 }, fakeLastName));
    expect(firsts.size).toBeGreaterThan(1);
    expect(lasts.size).toBeGreaterThan(1);
  });
});

describe('fakeCpf', () => {
  it('produces formatted CPFs that pass mod-11 validation', () => {
    for (let i = 0; i < 100; i += 1) {
      const cpf = fakeCpf();
      const digits = cpf.replace(/\D/g, '');
      expect(cpf).toMatch(/^\d{3}\.\d{3}\.\d{3}-\d{2}$/);
      expect(isValidCpf(cpf)).toBe(true);
      expect(new Set(digits).size).toBeGreaterThanOrEqual(4);
    }
  });

  it('redraws a CPF whose digits are all the same', () => {
    const queue = [
      ...Array.from({ length: 9 }, () => 0.15),
      0.15,
      0.35,
      0.55,
      0.75,
      0.25,
      0.45,
      0.65,
      0.85,
      0.95,
    ];
    jest.spyOn(Math, 'random').mockImplementation(() => queue.shift() ?? 0.42);

    const cpf = fakeCpf();
    expect(isValidCpf(cpf)).toBe(true);
    expect(cpf.replace(/\D/g, '')).not.toMatch(/^(\d)\1{10}$/);
  });
});

describe('fakeBirthDate', () => {
  it('always yields an adult between 18 and 70 years old', () => {
    const now = new Date();
    for (let i = 0; i < 100; i += 1) {
      const [day, month, year] = fakeBirthDate().split('/').map(Number);
      expect(day).toBeGreaterThanOrEqual(1);
      expect(day).toBeLessThanOrEqual(28);
      expect(month).toBeGreaterThanOrEqual(1);
      expect(month).toBeLessThanOrEqual(12);
      const age = now.getFullYear() - (year ?? 0);
      expect(age).toBeGreaterThanOrEqual(18);
      expect(age).toBeLessThanOrEqual(70);
    }
  });
});

describe('fakePhone', () => {
  it('produces BR mobile shape +55 DDD 9XXXX-XXXX', () => {
    for (let i = 0; i < 50; i += 1) {
      expect(fakePhone()).toMatch(/^\+55 \d{2} 9\d{4}-\d{4}$/);
    }
  });

  it('only emits ANATEL area codes', () => {
    expect(BRAZILIAN_DDDS).toHaveLength(67);
    for (let i = 0; i < 200; i += 1) {
      const ddd = Number(fakePhone().split(' ')[1]);
      expect(BRAZILIAN_DDDS).toContain(ddd);
    }
  });

  it('redraws a subscriber number whose digits are all the same', () => {
    const queue = [
      0,
      ...Array.from({ length: 8 }, () => 0.15),
      0,
      0.15,
      0.35,
      0.55,
      0.75,
      0.25,
      0.45,
      0.65,
      0.85,
    ];
    jest.spyOn(Math, 'random').mockImplementation(() => queue.shift() ?? 0.42);

    const phone = fakePhone();
    expect(phone).toMatch(/^\+55 \d{2} 91357-2468$/);
    expect(phone).not.toMatch(/9(\d)\1{7}-\1{4}$/);
  });
});

describe('fakeAddress', () => {
  it('keeps a small set of coherent city/state/CEP bundles', () => {
    expect(FAKE_ADDRESSES.length).toBeGreaterThanOrEqual(4);
    expect(FAKE_ADDRESSES.length).toBeLessThanOrEqual(10);
    for (const address of FAKE_ADDRESSES) {
      expect(address.postalCode).toMatch(/^\d{5}-\d{3}$/);
      expect(address.city.length).toBeGreaterThan(0);
      expect(address.state).toMatch(/^[A-Z]{2}$/);
      expect(address.street.length).toBeGreaterThan(0);
      expect(address.number.length).toBeGreaterThan(0);
    }
  });

  it('returns one of the kept addresses', () => {
    expect(FAKE_ADDRESSES).toContain(fakeAddress());
  });

  it('finds the address for a requested city/state', () => {
    const address = fakeAddressFor('São Paulo, SP');
    expect(address?.city).toBe('São Paulo');
    expect(address?.state).toBe('SP');
    expect(address?.postalCode).toMatch(/^0/);
    expect(fakeAddressFor('Cidade Inexistente, ZZ')).toBeNull();
  });
});
