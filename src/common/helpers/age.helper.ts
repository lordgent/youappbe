export function calculateAge(birthday: Date): number {
  const today = new Date();
  let age = today.getFullYear() - birthday.getFullYear();
  const m = today.getMonth() - birthday.getMonth();
  const d = today.getDate() - birthday.getDate();

  if (m < 0 || (m === 0 && d < 0)) {
    age--;
  }

  return age;
}
