/** Age answer stored on the device before ads and account creation. */
export const AGE_STORAGE_KEY = 'meitian-age-cohort';

export type AgeCohort = 'under13' | '13plus';

export function readAgeCohort(): AgeCohort | null {
  try {
    const value = localStorage.getItem(AGE_STORAGE_KEY);
    return value === 'under13' || value === '13plus' ? value : null;
  } catch {
    return null;
  }
}

export function writeAgeCohort(cohort: AgeCohort): void {
  localStorage.setItem(AGE_STORAGE_KEY, cohort);
}

/** Under 13: no account, and ads are child-directed / non-personalized. */
export function isChildDirected(): boolean {
  return readAgeCohort() === 'under13';
}
