import { isoDate } from '../../../../../common-service/http/utils/index.js'
import { CHILDREN_FOLDER } from '../../../../../common-service/storage/constants/index.js'
import { mediaUrl } from '../../../../../common-service/storage/service/index.js'
import { sha256Hex } from '../../../../../common-service/storage/utils/index.js'
import { playerOf } from '../../../../../common-service/lesson-play/utils/index.js'

export function childView(
  {
    pin_hash: pinHash,
    avatar_key: avatarKey,
    parent,
    mentor,
    date_of_birth: dateOfBirth,
    consent_version: consentVersion,
    consent_at: consentAt,
    ...child
  },
  role
) {
  return {
    ...child,
    ...(role === 'mentor' ? {} : { consent_version: consentVersion, consent_at: consentAt }),
    date_of_birth: isoDate(dateOfBirth),
    has_pin: Boolean(pinHash),
    photo_url: photoUrl(avatarKey),
    parent_name: parent.full_name,
    parent_email: role === 'mentor' ? null : parent.email,
    mentor_name: mentor?.full_name ?? null
  }
}

export const assignedLessonView = ({ content, ...lesson }) => ({
  ...lesson,
  player: playerOf(content),
  tag: content?.tag ?? null
})

export const photoUrl = (key) => (key ? mediaUrl(key) : null)

export const isJpeg = (bytes) =>
  bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff

export const photoKey = (childId, bytes) =>
  `${CHILDREN_FOLDER}/${childId}/photo-${sha256Hex(bytes).slice(0, 16)}.jpg`
