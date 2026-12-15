export function isFormerSeller(name: string) {
  return /^(?:paulo(?:\s+penna)?|carlos\s+ce[sz][aá]rio)$/i.test(name.trim());
}

export function crmDisplayName(name: string) {
  return isFormerSeller(name) ? "Ex-vendedor" : name;
}
