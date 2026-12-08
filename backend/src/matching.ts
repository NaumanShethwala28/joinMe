export const Gender = {
  MALE: "MALE",
  FEMALE: "FEMALE",
  OTHER: "OTHER",
} as const;

export type Gender = (typeof Gender)[keyof typeof Gender];

export const GenderPreference = {
  MALE: "MALE",
  FEMALE: "FEMALE",
  ANY: "ANY",
} as const;

export type GenderPreference = (typeof GenderPreference)[keyof typeof GenderPreference];

export function acceptsGender(preference: GenderPreference, gender: Gender): boolean {
  return preference === "ANY" || preference === gender;
}

export function areCompanionsCompatible(
  hostGender: Gender,
  hostPreference: GenderPreference,
  companionGender: Gender,
  companionPreference: GenderPreference,
): boolean {
  return acceptsGender(hostPreference, companionGender) && acceptsGender(companionPreference, hostGender);
}
