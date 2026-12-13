export function parseId(value: string) {
  const id = Number(value);
  return /^[1-9]\d*$/.test(value) && Number.isSafeInteger(id) ? id : undefined;
}

export function formatPrice(paise: number) {
  const digits = String(paise).padStart(3, "0");
  return digits.slice(0, -2) + "." + digits.slice(-2);
}
