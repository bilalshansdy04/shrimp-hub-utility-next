import crypto from 'node:crypto';

const CHARACTERS = [
  'Teddy Bear',
  'Udang',
  'Kapibara',
  'Kucing Oren',
  'Panda',
  'Bebek',
  'Penguin',
  'Alpaka',
  'Koala',
  'Berang-berang',
  'Rubah',
  'Kelinci',
  'Hamster',
  'Tupai',
  'Lumba-lumba',
  'Rusa',
  'Burung Hantu',
  'Kura-kura',
  'Bunglon',
  'Marmut',
  'Musang',
  'Anjing Laut',
  'Flamingo',
  'Gajah Mini',
  'Landak',
  'Jerapah',
  'Rakun',
  'Shiba',
  'Naga Mini',
  'Gurita',
  'Paus Biru',
  'Kepiting',
  'Kuda Nil',
  'Kangguru',
  'Capy',
  'Kucing Abu',
] as const;

const ADJECTIVES = [
  'Santai',
  'Ngantuk',
  'Rebahan',
  'Gemoy',
  'Kepo',
  'Rajin',
  'Melamun',
  'Ceria',
  'Lincah',
  'Kalem',
  'Kocak',
  'Ngebut',
  'Sabar',
  'Lapar',
  'Semangat',
  'Mager',
  'Pintar',
  'Unik',
  'Ramah',
  'Kreatif',
  'Penasaran',
  'Sopan',
  'Gesit',
  'Cekatan',
  'Hangat',
  'Lucu',
  'Asik',
  'Woles',
  'Keren',
  'Manis',
  'Berani',
  'Teliti',
  'Rapi',
  'Juara',
  'Hemat',
  'Gembira',
] as const;

export function generateUniqueFunnyName(existingNames?: Iterable<string>): string {
  const taken = new Set<string>();
  if (existingNames) {
    for (const name of existingNames) {
      taken.add(name.toLowerCase());
    }
  }

  for (let attempt = 0; attempt < 25; attempt++) {
    const character = CHARACTERS[crypto.randomInt(0, CHARACTERS.length)];
    const adjective = ADJECTIVES[crypto.randomInt(0, ADJECTIVES.length)];
    const tag = crypto.randomInt(1000, 10000);
    const candidate = `${character} ${adjective} #${tag}`;
    if (!taken.has(candidate.toLowerCase())) {
      return candidate;
    }
  }

  const fallbackTag = `${Date.now().toString(36).slice(-4)}${crypto.randomInt(10, 99)}`.toUpperCase();
  return `Udang Spesial #${fallbackTag}`;
}
