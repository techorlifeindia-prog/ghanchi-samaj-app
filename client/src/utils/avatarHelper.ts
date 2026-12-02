// [GSA-COM-F-UT-02: Cultural Marwadi Avatar Resolver]
export const CULTURAL_AVATARS = {
  MALE_SAFA: '/avatars/marwadi-male.jpg',
  FEMALE_ODHNI: '/avatars/marwadi-female.jpg',
} as const;

/**
 * Returns user's uploaded real photo if present.
 * If photo is blank, null, or dummy Unsplash stock photo, returns traditional Marwadi cultural avatar.
 */
export function getMemberAvatar(
  avatarUrl?: string | null,
  gender?: 'M' | 'F' | 'male' | 'female' | string,
  role?: string
): string {
  // If user has uploaded a custom real photo (data URL, uploaded file, or non-unsplash link)
  if (avatarUrl && !avatarUrl.includes('images.unsplash.com') && avatarUrl.trim() !== '') {
    return avatarUrl;
  }

  // Determine gender from explicit gender or relationship role
  const roleStr = (role || '').toLowerCase();
  const isFemale =
    gender === 'F' ||
    gender === 'female' ||
    ['mother', 'माता', 'grandmother', 'दादीजी', 'daughter', 'बेटी', 'sister', 'बहन', 'पत्नी', 'वधु', 'महिला'].some(
      r => roleStr.includes(r.toLowerCase())
    );

  return isFemale ? CULTURAL_AVATARS.FEMALE_ODHNI : CULTURAL_AVATARS.MALE_SAFA;
}
