const chineseZodiacs = [
  'Rat', 'Ox', 'Tiger', 'Rabbit', 'Dragon', 'Snake',
  'Horse', 'Goat', 'Monkey', 'Rooster', 'Dog', 'Pig',
];

export function getChineseZodiac(birthday: Date): string {
  const year = birthday.getFullYear();
  const baseYear = 1900;
  const index = (year - baseYear) % 12;
  return chineseZodiacs[index];
}
